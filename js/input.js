(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  const interaction = {
    mode: 'normal', // 'normal' | 'edit' | 'place'
    placingType: null,
    devFreePlace: false,
    movingBuilding: null,
    multiSelect: false,
    xray: false,
    selectedUids: [],
    batchMoving: false,
    previewTile: null,
    pendingConfirm: false,
    hoveredZone: null,
  };

  let canvas = null;
  let getState = null;
  let callbacks = {};

  // Unified multi-pointer tracking (Mouse + Touch + Pinch-to-Zoom)
  const activePointers = new Map();
  let primaryPointerId = null;
  let pointerKind = null; // 'pan' | 'farm-sweep' | 'pinch'
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let dragged = false;
  let lastPinchDist = 0;
  let lastPinchMid = null;
  let sweptPlots = {};
  let sweepActionMode = null;

  function init(canvasEl, stateGetter, cbs) {
    canvas = canvasEl;
    getState = stateGetter;
    callbacks = cbs || {};

    canvas.addEventListener('pointerdown', onPointerDown);
    global.addEventListener('pointermove', onPointerMove);
    global.addEventListener('pointerup', onPointerUp);
    global.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Prevent iOS Safari native pinch/scroll interference on canvas
    canvas.addEventListener('touchstart', preventNativeTouch, { passive: false });
    canvas.addEventListener('touchmove', preventNativeTouch, { passive: false });
    canvas.addEventListener('gesturestart', preventNativeTouch, { passive: false });
  }

  function preventNativeTouch(e) {
    if (e.cancelable) e.preventDefault();
  }

  function setMode(mode, payload, opts) {
    interaction.mode = mode;
    interaction.placingType = mode === 'place' ? payload : null;
    interaction.devFreePlace = mode === 'place' && !!(opts && opts.devFree);
    interaction.movingBuilding = null;
    interaction.multiSelect = false;
    if (mode !== 'edit') interaction.xray = false;
    interaction.selectedUids = [];
    interaction.batchMoving = false;
    interaction.previewTile = null;
    interaction.pendingConfirm = false;
    canvas.classList.toggle('brush-mode', mode === 'place' || mode === 'edit');
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function toggleXray() {
    interaction.xray = !interaction.xray;
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function toggleMultiSelect() {
    interaction.multiSelect = !interaction.multiSelect;
    interaction.movingBuilding = null;
    interaction.selectedUids = [];
    interaction.batchMoving = false;
    interaction.previewTile = null;
    interaction.pendingConfirm = false;
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function selectAllOfType(typeId) {
    const state = getState();
    if (!state) return;
    const matches = state.buildings.filter(function (b) { return b.typeId === typeId; });
    if (!matches.length) return;
    interaction.mode = 'edit';
    interaction.multiSelect = true;
    interaction.movingBuilding = null;
    interaction.selectedUids = matches.map(function (b) { return b.uid; });
    interaction.batchMoving = true;
    interaction.previewTile = null;
    interaction.pendingConfirm = false;
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function startBatchMove() {
    if (!interaction.selectedUids.length) return;
    interaction.batchMoving = true;
    interaction.previewTile = null;
    interaction.pendingConfirm = false;
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function clearSelection() {
    interaction.selectedUids = [];
    interaction.batchMoving = false;
    interaction.previewTile = null;
    interaction.pendingConfirm = false;
    if (callbacks.onModeChange) callbacks.onModeChange(interaction);
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function getTwoPointers() {
    const arr = Array.from(activePointers.values());
    return arr.length >= 2 ? [arr[0], arr[1]] : null;
  }

  function hitTestCircle(list, x, y) {
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if (Math.hypot(x - h.x, y - h.y) <= h.r) return h;
    }
    return null;
  }

  /**
   * 2.5D Depth-Aware Building Hit-Test:
   * Checks front-to-back visual bounding boxes (roofs, chimneys, upper walls, waterwheels)
   * first so tapping the upper body of any 2.5D building works reliably on mobile & desktop,
   * then falls back to exact isometric ground-tile lookup for 1x1 farmland, paths & decor.
   */
  function hitTestBuilding(state, x, y, tile) {
    // If the tapped ground tile itself is a farmland plot, prioritize it so neighboring 2.5D roofs never steal farm taps!
    const groundB = EGV.STATE.getBuildingAt(state, tile.gx, tile.gy);
    if (groundB && groundB.typeId === 'farmland') {
      return groundB;
    }
    const list = EGV.RENDERER && EGV.RENDERER.hitRegions && EGV.RENDERER.hitRegions.buildings;
    if (list && list.length) {
      for (let i = list.length - 1; i >= 0; i--) {
        const h = list[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          return h.building;
        }
      }
    }
    return groundB;
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const state = getState();
    const pt = getCanvasCoords(e);
    activePointers.set(e.pointerId, { x: pt.x, y: pt.y, type: e.pointerType });

    // Entering two-finger Pinch-to-Zoom gesture on mobile touch
    if (activePointers.size === 2) {
      const pair = getTwoPointers();
      pointerKind = 'pinch';
      dragged = true;
      lastPinchDist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y) || 1;
      lastPinchMid = {
        x: (pair[0].x + pair[1].x) * 0.5,
        y: (pair[0].y + pair[1].y) * 0.5,
      };
      canvas.classList.remove('dragging');
      return;
    }

    if (activePointers.size > 2) return;

    primaryPointerId = e.pointerId;
    startX = lastX = pt.x;
    startY = lastY = pt.y;
    dragged = false;
    sweptPlots = {};
    sweepActionMode = null;

    const tile = EGV.RENDERER.screenToGrid(pt.x, pt.y);
    if (e.pointerType === 'mouse') {
      interaction.previewTile = tile;
    }

    // Pressing directly on a farmland plot:
    // - Ripe plot: instant harvest + swipe-harvest!
    // - Empty plot: ALWAYS require manual seed selection first (selectedCrop !== null && crop bar open)!
    if (interaction.mode === 'normal') {
      const b = EGV.STATE.getBuildingAt(state, tile.gx, tile.gy);
      if (b && b.typeId === 'farmland') {
        const crop = b.cropId ? EGV.DATA.CROPS[b.cropId] : null;
        const isRipe = Boolean(crop && b.growElapsed >= crop.growTime);
        if (!b.cropId) {
          const isBarOpen = EGV.UI && EGV.UI.isCropBarOpen && EGV.UI.isCropBarOpen();
          if (!isBarOpen || !state.selectedCrop) {
            if (callbacks.onCropBarContext) callbacks.onCropBarContext(true);
            EGV.AUDIO.playPop();
            pointerKind = 'open-seed-bar';
            return;
          }
        }
        if (isRipe || (!b.cropId && state.selectedCrop)) {
          pointerKind = 'farm-sweep';
          const res = EGV.SIM.interactFarmland(state, b);
          sweptPlots[b.uid] = true;
          if (res === 'harvested') sweepActionMode = 'harvest-only';
          return;
        }
      }
    }

    pointerKind = 'pan';
    canvas.classList.add('dragging');
  }

  function onPointerMove(e) {
    const state = getState();
    const pt = getCanvasCoords(e);

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: pt.x, y: pt.y, type: e.pointerType });
    }

    // Desktop hover preview & locked fog-zone hover tooltip
    if (e.pointerType === 'mouse' && activePointers.size === 0) {
      const hoverTile = EGV.RENDERER.screenToGrid(pt.x, pt.y);
      interaction.previewTile = hoverTile;
      interaction.pendingConfirm = false;
      const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
      const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
      if (
        hoverTile.gx >= 0 &&
        hoverTile.gx < gw &&
        hoverTile.gy >= 4 &&
        hoverTile.gy < gh &&
        !EGV.STATE.isTileUnlocked(state, hoverTile.gx, hoverTile.gy)
      ) {
        interaction.hoveredZone = EGV.STATE.getZoneAt(hoverTile.gx, hoverTile.gy);
      } else {
        interaction.hoveredZone = null;
      }
      return;
    }

    if (activePointers.size === 0) return;

    // Two-finger Pinch-to-Zoom + midpoint pan
    if (pointerKind === 'pinch' && activePointers.size >= 2) {
      const pair = getTwoPointers();
      const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y) || 1;
      const mid = {
        x: (pair[0].x + pair[1].x) * 0.5,
        y: (pair[0].y + pair[1].y) * 0.5,
      };
      const cam = EGV.RENDERER.camera;
      if (lastPinchDist > 0) {
        const scale = dist / lastPinchDist;
        cam.zoom = Math.min(cam.maxZoom, Math.max(cam.minZoom, cam.zoom * scale));
      }
      if (lastPinchMid) {
        cam.x += (mid.x - lastPinchMid.x) / cam.zoom;
        cam.y += (mid.y - lastPinchMid.y) / cam.zoom;
      }
      if (EGV.RENDERER.clampCamera) EGV.RENDERER.clampCamera();
      lastPinchDist = dist;
      lastPinchMid = mid;
      return;
    }

    if (e.pointerId !== primaryPointerId) return;

    const moveDist = Math.hypot(pt.x - startX, pt.y - startY);
    const dragThresh = e.pointerType === 'touch' ? 14 : 8;
    if (moveDist > dragThresh) dragged = true;

    if (pointerKind === 'farm-sweep') {
      const tile = EGV.RENDERER.screenToGrid(pt.x, pt.y);
      const b = EGV.STATE.getBuildingAt(state, tile.gx, tile.gy);
      if (b && b.typeId === 'farmland' && !sweptPlots[b.uid]) {
        const res = EGV.SIM.interactFarmland(state, b, sweepActionMode);
        if (res) {
          sweptPlots[b.uid] = true;
        }
      }
      return;
    }

    if (pointerKind === 'pan') {
      if (!dragged) return;
      EGV.RENDERER.cancelPan();
      const dx = pt.x - lastX;
      const dy = pt.y - lastY;
      EGV.RENDERER.camera.x += dx / EGV.RENDERER.camera.zoom;
      EGV.RENDERER.camera.y += dy / EGV.RENDERER.camera.zoom;
      if (EGV.RENDERER.clampCamera) EGV.RENDERER.clampCamera();
      lastX = pt.x;
      lastY = pt.y;
    }
  }

  function onPointerUp(e) {
    if (!activePointers.has(e.pointerId)) return;
    const info = activePointers.get(e.pointerId);
    activePointers.delete(e.pointerId);

    if (activePointers.size === 1 && pointerKind === 'pinch') {
      // Gracefully hand off remaining finger to pan without sudden jump
      const remEntry = Array.from(activePointers.entries())[0];
      primaryPointerId = remEntry[0];
      lastX = remEntry[1].x;
      lastY = remEntry[1].y;
      pointerKind = 'pan';
      dragged = true;
      return;
    }

    if (activePointers.size > 0) return;

    canvas.classList.remove('dragging');
    const pt = getCanvasCoords(e);
    const wasSweep = pointerKind === 'farm-sweep';
    const wasPinch = pointerKind === 'pinch';
    const wasOpenedSeedBar = pointerKind === 'open-seed-bar';
    pointerKind = null;
    primaryPointerId = null;

    if (dragged || wasSweep || wasPinch || wasOpenedSeedBar) return;

    handleTap(pt.x, pt.y, (info && info.type) || e.pointerType || 'mouse');
  }

  function confirmPending() {
    if (!interaction.previewTile) return false;
    const state = getState();
    const tile = interaction.previewTile;

    if (interaction.mode === 'place' && interaction.placingType) {
      const placed = EGV.SIM.placeNewBuilding(state, interaction.placingType, tile.gx, tile.gy, {
        devFree: interaction.devFreePlace,
      });
      if (placed) {
        interaction.pendingConfirm = false;
        const continuous =
          interaction.devFreePlace ||
          interaction.placingType === 'cobblestone-path' ||
          interaction.placingType === 'tea-hedge' ||
          interaction.placingType === 'farmland';
        if (!continuous) {
          setMode('normal');
        } else {
          interaction.previewTile = null;
          if (callbacks.onModeChange) callbacks.onModeChange(interaction);
        }
        return true;
      }
      return false;
    }

    if (interaction.mode === 'edit' && interaction.batchMoving && interaction.selectedUids.length) {
      const movedBatch = EGV.SIM.moveBuildingsBatch(state, interaction.selectedUids, tile.gx, tile.gy);
      if (movedBatch) {
        interaction.batchMoving = false;
        interaction.previewTile = null;
        interaction.pendingConfirm = false;
        if (callbacks.onModeChange) callbacks.onModeChange(interaction);
        return true;
      }
      return false;
    }

    if (interaction.mode === 'edit' && interaction.movingBuilding) {
      const moved = EGV.SIM.moveBuilding(state, interaction.movingBuilding.uid, tile.gx, tile.gy);
      if (moved) {
        interaction.movingBuilding = null;
        interaction.previewTile = null;
        interaction.pendingConfirm = false;
        if (callbacks.onModeChange) callbacks.onModeChange(interaction);
        return true;
      }
      return false;
    }
    return false;
  }

  function handleTap(x, y, pointerType) {
    const state = getState();
    const tile = EGV.RENDERER.screenToGrid(x, y);
    const isTouch = pointerType !== 'mouse';

    // 1. Place new building mode
    if (interaction.mode === 'place' && interaction.placingType) {
      if (isTouch) {
        // Touch 2-step: 1st tap previews & shows Confirm button; 2nd tap on same tile confirms immediately
        const sameTile =
          interaction.pendingConfirm &&
          interaction.previewTile &&
          interaction.previewTile.gx === tile.gx &&
          interaction.previewTile.gy === tile.gy;
        if (sameTile) {
          confirmPending();
        } else {
          interaction.previewTile = tile;
          interaction.pendingConfirm = true;
          if (callbacks.onModeChange) callbacks.onModeChange(interaction);
        }
        return;
      }
      interaction.previewTile = tile;
      confirmPending();
      return;
    }

    // 2. Edit Mode (single move/rotate OR multi-select batch move)
    if (interaction.mode === 'edit') {
      if (interaction.multiSelect) {
        if (interaction.batchMoving && interaction.selectedUids.length) {
          if (isTouch) {
            const sameTile =
              interaction.pendingConfirm &&
              interaction.previewTile &&
              interaction.previewTile.gx === tile.gx &&
              interaction.previewTile.gy === tile.gy;
            if (sameTile) {
              confirmPending();
            } else {
              interaction.previewTile = tile;
              interaction.pendingConfirm = true;
              if (callbacks.onModeChange) callbacks.onModeChange(interaction);
            }
            return;
          }
          interaction.previewTile = tile;
          confirmPending();
          return;
        }
        const b = hitTestBuilding(state, x, y, tile);
        if (b) {
          const idx = interaction.selectedUids.indexOf(b.uid);
          if (idx === -1) interaction.selectedUids.push(b.uid);
          else interaction.selectedUids.splice(idx, 1);
          EGV.AUDIO.playPop();
          if (callbacks.onModeChange) callbacks.onModeChange(interaction);
        }
        return;
      }

      if (interaction.movingBuilding) {
        if (isTouch) {
          const sameTile =
            interaction.pendingConfirm &&
            interaction.previewTile &&
            interaction.previewTile.gx === tile.gx &&
            interaction.previewTile.gy === tile.gy;
          if (sameTile) {
            confirmPending();
          } else {
            interaction.previewTile = tile;
            interaction.pendingConfirm = true;
            if (callbacks.onModeChange) callbacks.onModeChange(interaction);
          }
          return;
        }
        interaction.previewTile = tile;
        confirmPending();
        return;
      }
      const b = hitTestBuilding(state, x, y, tile);
      if (b) {
        interaction.movingBuilding = b;
        interaction.previewTile = null;
        interaction.pendingConfirm = false;
        if (callbacks.onModeChange) callbacks.onModeChange(interaction);
      }
      return;
    }

    // 3. Normal mode: prioritize floating interactive bubbles & landmarks
    const hits = EGV.RENDERER.hitRegions;

    const readyBubble = hitTestCircle(hits.bubbles, x, y);
    if (readyBubble) {
      EGV.SIM.collectWorkshopReady(state, readyBubble.uid);
      return;
    }

    const villagerBubble = hitTestCircle(hits.villagers, x, y);
    if (villagerBubble) {
      EGV.SIM.tapVillagerBubble(state, villagerBubble.villager);
      return;
    }

    if (hits.vipBalloon && Math.hypot(x - hits.vipBalloon.x, y - hits.vipBalloon.y) <= hits.vipBalloon.r) {
      if (callbacks.onOpenVip) callbacks.onOpenVip();
      return;
    }

    if (hits.trainStation && Math.hypot(x - hits.trainStation.x, y - hits.trainStation.y) <= hits.trainStation.r) {
      if (callbacks.onOpenTrain) callbacks.onOpenTrain();
      return;
    }

    if (hits.truckDepot && Math.hypot(x - hits.truckDepot.x, y - hits.truckDepot.y) <= hits.truckDepot.r) {
      if (callbacks.onOpenTruck) callbacks.onOpenTruck();
      return;
    }

    const zoneHit = hitTestCircle(hits.zones, x, y);
    if (zoneHit) {
      if (callbacks.onOpenZone) callbacks.onOpenZone(zoneHit.zone);
      return;
    }

    // Check locked tile directly
    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
    const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
    if (tile.gx >= 0 && tile.gx < gw && tile.gy >= 4 && tile.gy < gh) {
      if (!EGV.STATE.isTileUnlocked(state, tile.gx, tile.gy)) {
        const z = EGV.STATE.getZoneAt(tile.gx, tile.gy);
        if (z && callbacks.onOpenZone) {
          callbacks.onOpenZone(z);
          return;
        }
      }
    }

    // Click on building (2.5D front-to-back visual hitbox -> ground tile fallback!)
    const building = hitTestBuilding(state, x, y, tile);
    if (building) {
      const def = EGV.DATA.BUILDINGS[building.typeId];
      if (def && def.category === 'workshop') {
        if (callbacks.onCropBarContext) callbacks.onCropBarContext(false);
        if (callbacks.onOpenWorkshop) callbacks.onOpenWorkshop(building);
        return;
      }
      if (building.typeId === 'farmland') {
        if (!building.cropId) {
          const isBarOpen = EGV.UI && EGV.UI.isCropBarOpen && EGV.UI.isCropBarOpen();
          if (!isBarOpen || !state.selectedCrop) {
            if (callbacks.onCropBarContext) callbacks.onCropBarContext(true);
            return;
          }
        }
        EGV.SIM.interactFarmland(state, building);
        return;
      }
      if (callbacks.onCropBarContext) callbacks.onCropBarContext(false);
      if (def && callbacks.onBuildingInfo) {
        callbacks.onBuildingInfo(def);
      }
    } else if (callbacks.onCropBarContext) {
      callbacks.onCropBarContext(false);
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const cam = EGV.RENDERER.camera;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    cam.zoom = Math.min(cam.maxZoom, Math.max(cam.minZoom, cam.zoom * factor));
    if (EGV.RENDERER.clampCamera) EGV.RENDERER.clampCamera();
  }

  function zoomBy(factor) {
    const cam = EGV.RENDERER.camera;
    cam.zoom = Math.min(cam.maxZoom, Math.max(cam.minZoom, cam.zoom * factor));
    if (EGV.RENDERER.clampCamera) EGV.RENDERER.clampCamera();
  }

  EGV.INPUT = {
    interaction: interaction,
    init: init,
    setMode: setMode,
    toggleXray: toggleXray,
    toggleMultiSelect: toggleMultiSelect,
    selectAllOfType: selectAllOfType,
    startBatchMove: startBatchMove,
    clearSelection: clearSelection,
    confirmPending: confirmPending,
    zoomBy: zoomBy,
  };
})(window);
