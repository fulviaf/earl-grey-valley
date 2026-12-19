(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  const TILE_W = 68;
  const TILE_H = 34;

  const camera = {
    x: 0,
    y: 0,
    zoom: 1.38,
    minZoom: 1.28,
    maxZoom: 2.15,
  };

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raindrops = [];
  let animTime = 0;
  let splashDrift = false;
  let cameraTarget = null; // { x, y, zoom }
  let deferredTags = []; // Drawn after all 3D buildings so labels are never clipped by roofs
  let cropHarvestAnims = []; // Transient visual-only tactile harvest shake/pop animations + leaf/petal particles

  // Hitboxes refreshed each frame for crisp canvas click interactions
  const hitRegions = {
    bubbles: [],       // workshop ready bubbles
    villagers: [],     // villager speech bubbles
    zones: [],         // locked expansion zone crests
    buildings: [],     // 2.5D visual building hitboxes in back-to-front painter's draw order
    trainStation: null,
    truckDepot: null,
    vipBalloon: null,
  };

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    centerCamera();
    initRain();
  }

  function initRain() {
    raindrops = [];
    for (let i = 0; i < 85; i++) {
      raindrops.push({
        x: Math.random(),
        y: Math.random(),
        len: 10 + Math.random() * 12,
        speed: 0.65 + Math.random() * 0.45,
      });
    }
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || global.innerWidth;
    height = canvas.clientHeight || global.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  function getEffectiveMinZoom() {
    const tCam = (global.EGV_TUNING && global.EGV_TUNING.camera) || {};
    const cfgMin = tCam.minZoom != null ? tCam.minZoom : camera.minZoom;
    camera.minZoom = cfgMin;
    if (tCam.maxZoom != null) camera.maxZoom = tCam.maxZoom;
    // Guarantee viewport stays 100% inside the seamless extended valley apron even on wide monitors
    return Math.max(cfgMin, (width || 1280) / 1860, (height || 720) / 1060);
  }

  function clampCamera() {
    const minZ = getEffectiveMinZoom();
    camera.zoom = Math.min(camera.maxZoom, Math.max(minZ, camera.zoom));

    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
    const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
    const padX = Math.max(120, (width * 0.5) / camera.zoom);
    const padY = Math.max(90, (height * 0.5) / camera.zoom);

    const worldMinX = isoRaw(-6, gh + 5).x + padX;
    const worldMaxX = isoRaw(gw + 6, -5).x - padX;
    const worldMinY = isoRaw(-5, -5).y + padY;
    const worldMaxY = isoRaw(gw + 5, gh + 5).y - padY;

    const minCamX = -worldMaxX;
    const maxCamX = -worldMinX;
    const minCamY = -worldMaxY;
    const maxCamY = -worldMinY;

    if (minCamX <= maxCamX) {
      camera.x = Math.min(maxCamX, Math.max(minCamX, camera.x));
    } else {
      camera.x = (minCamX + maxCamX) * 0.5;
    }
    if (minCamY <= maxCamY) {
      camera.y = Math.min(maxCamY, Math.max(minCamY, camera.y));
    } else {
      camera.y = (minCamY + maxCamY) * 0.5;
    }
  }

  function centerCamera() {
    // Center around middle of starting 12x12 clearing (gx=9.5, gy=9.5)
    const pt = isoRaw(9.5, 9.5);
    camera.x = -pt.x;
    camera.y = -pt.y + 18;
    camera.zoom = Math.max(getEffectiveMinZoom(), width < 760 ? 0.82 : 1.04);
    clampCamera();
    cameraTarget = null;
  }

  function setSplashDrift(active) {
    splashDrift = !!active;
    if (splashDrift) {
      cameraTarget = null;
    }
  }

  function panToGrid(gx, gy, targetZoom) {
    const pt = isoRaw(gx, gy);
    cameraTarget = {
      x: -pt.x,
      y: -pt.y + 18,
      zoom: targetZoom || Math.max(camera.zoom, width < 760 ? 0.88 : 1.05),
    };
  }

  function cancelPan() {
    cameraTarget = null;
  }

  function getTileScreenCenter(gx, gy, size) {
    const s = size || 1;
    const top = gridToScreen(gx, gy);
    const bot = gridToScreen(gx + s, gy + s);
    return {
      x: (top.x + bot.x) * 0.5,
      y: (top.y + bot.y) * 0.5,
    };
  }

  function isoRaw(gx, gy) {
    return {
      x: (gx - gy) * (TILE_W * 0.5),
      y: (gx + gy) * (TILE_H * 0.5),
    };
  }

  function gridToScreen(gx, gy) {
    const p = isoRaw(gx, gy);
    return {
      x: width * 0.5 + (p.x + camera.x) * camera.zoom,
      y: height * 0.5 + (p.y + camera.y) * camera.zoom,
    };
  }

  function screenToGrid(sx, sy) {
    const wx = (sx - width * 0.5) / camera.zoom - camera.x;
    const wy = (sy - height * 0.5) / camera.zoom - camera.y;
    const halfW = TILE_W * 0.5;
    const halfH = TILE_H * 0.5;
    const gx = (wx / halfW + wy / halfH) * 0.5;
    const gy = (wy / halfH - wx / halfW) * 0.5;
    return {
      gx: Math.floor(gx),
      gy: Math.floor(gy),
      fx: gx,
      fy: gy,
    };
  }

  function drawDiamond(cx, cy, w, h, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
    ctx.lineTo(cx, cy + h);
    ctx.lineTo(cx - w * 0.5, cy + h * 0.5);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 1;
      ctx.stroke();
    }
  }

  function drawIsoBox(cx, baseY, bw, bh, heightPx, topColor, leftColor, rightColor) {
    const hw = bw * 0.5;
    const hh = bh * 0.5;
    // Left face
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY - hh);
    ctx.lineTo(cx, baseY);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx - hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(cx + hw, baseY - hh);
    ctx.lineTo(cx, baseY);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx + hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();

    // Top face
    ctx.beginPath();
    ctx.moveTo(cx, baseY - bh - heightPx);
    ctx.lineTo(cx + hw, baseY - hh - heightPx);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx - hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
  }

  function drawPitchedRoof(cx, baseY, bw, bh, roofH, leftColor, rightColor, ridgeColor) {
    const hw = bw * 0.54;
    const hh = bh * 0.54;
    const ridgeOffset = hw * 0.25;

    // Left slope
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY - hh);
    ctx.lineTo(cx, baseY + 2);
    ctx.lineTo(cx + ridgeOffset, baseY - hh - roofH);
    ctx.lineTo(cx - hw + ridgeOffset, baseY - bh - roofH * 0.85);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right slope
    ctx.beginPath();
    ctx.moveTo(cx + hw, baseY - hh);
    ctx.lineTo(cx, baseY + 2);
    ctx.lineTo(cx + ridgeOffset, baseY - hh - roofH);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();

    // Subtle ridge highlight
    if (ridgeColor) {
      ctx.beginPath();
      ctx.moveTo(cx + ridgeOffset, baseY - hh - roofH);
      ctx.lineTo(cx - hw + ridgeOffset, baseY - bh - roofH * 0.85);
      ctx.strokeStyle = ridgeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  function shade(hex, delta) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + delta));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + delta));
    const b = Math.min(255, Math.max(0, (num & 255) + delta));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawBackdrop(weatherId) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    if (weatherId === 'dusk') {
      grad.addColorStop(0, '#DFC7B0');
      grad.addColorStop(0.45, '#CFD8CE');
      grad.addColorStop(1, '#AFC4B8');
    } else if (weatherId === 'rainy') {
      grad.addColorStop(0, '#B9CACD');
      grad.addColorStop(0.45, '#B7CBC8');
      grad.addColorStop(1, '#9EB8B4');
    } else {
      grad.addColorStop(0, '#DCEAE4');
      grad.addColorStop(0.42, '#CAE0D4');
      grad.addColorStop(1, '#ADC9BA');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Distant rolling Cotswold valley hills for atmospheric depth (removes flat empty backdrop feel)
    ctx.save();
    ctx.fillStyle = weatherId === 'dusk' ? 'rgba(155, 168, 150, 0.28)' : 'rgba(128, 162, 142, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.34);
    ctx.bezierCurveTo(width * 0.22, height * 0.16, width * 0.48, height * 0.36, width * 0.72, height * 0.22);
    ctx.bezierCurveTo(width * 0.86, height * 0.14, width * 0.94, height * 0.24, width, height * 0.2);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = weatherId === 'dusk' ? 'rgba(136, 152, 134, 0.22)' : 'rgba(110, 146, 126, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.56);
    ctx.bezierCurveTo(width * 0.28, height * 0.42, width * 0.58, height * 0.62, width, height * 0.46);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function getVisibleGridBounds(padTiles) {
    const pad = padTiles || 2;
    const c0 = screenToGrid(0, 0);
    const c1 = screenToGrid(width, 0);
    const c2 = screenToGrid(0, height);
    const c3 = screenToGrid(width, height);
    return {
      minX: Math.floor(Math.min(c0.gx, c1.gx, c2.gx, c3.gx)) - pad,
      maxX: Math.ceil(Math.max(c0.gx, c1.gx, c2.gx, c3.gx)) + pad,
      minY: Math.floor(Math.min(c0.gy, c1.gy, c2.gy, c3.gy)) - pad,
      maxY: Math.ceil(Math.max(c0.gy, c1.gy, c2.gy, c3.gy)) + pad,
    };
  }

  function collectOuterWoodlandProps(elevated) {
    // #3: Breathable, naturally clumped Cotswold pine groves on the endless outer meadow (zero cluttered polka-dot spam!)
    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
    const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
    const vis = getVisibleGridBounds(2);
    const z = camera.zoom;
    const cullPad = TILE_W * 2.2 * z;

    for (let gy = vis.minY; gy <= vis.maxY; gy++) {
      for (let gx = vis.minX; gx <= vis.maxX; gx++) {
        const insidePlayable = gx >= 0 && gx < gw && gy >= 4 && gy < gh;
        if (insidePlayable) continue;
        // Keep railway corridor, shifted station/depot footprint, tunnel hill, and full north-south creek clear of trees
        if (gy >= 1 && gy <= 3) continue;
        if (gx >= 5 && gx <= 16 && gy >= -2 && gy <= 3) continue;
        if (gx >= -4 && gx <= 1 && gy >= 0 && gy <= 4) continue;
        if (gx === EGV.DATA.RIVER_X) continue;

        const pt = gridToScreen(gx, gy);
        if (!isPointVisible(pt.x, pt.y, cullPad)) continue;

        // Low-frequency clumped grove mask -> natural spacious Cotswold woodland clusters + open meadows!
        const grove = 0.5 + 0.5 * Math.sin(gx * 0.45 + 0.7) * Math.cos(gy * 0.45 - 0.5);
        const h1 = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
        const rnd = h1 - Math.floor(h1);
        const density = grove > 0.56 ? 0.24 : 0.08;
        if (rnd > density) continue;

        const h2 = Math.sin(gx * 269.5 + gy * 183.3) * 43758.5453;
        const rnd2 = h2 - Math.floor(h2);
        // Authentic British Cotswold mix: oak+birch cluster (22%), oak+pine cluster (20%), broad oaks (24%), woodland bushes (18%), wildflowers (16%)!
        const propType = rnd2 < 0.22
          ? 'forest-cluster'
          : (rnd2 < 0.42 ? 'forest-cluster-pine' : (rnd2 < 0.66 ? 'oak-tree' : (rnd2 < 0.84 ? 'woodland-bush' : 'wildflower-meadow')));

        // Sub-tile organic jitter + deterministic mirror so woodland feels 100% hand-painted & natural
        const jx = (rnd - 0.5) * 0.46;
        const jy = (rnd2 - 0.5) * 0.46;
        elevated.push({
          kind: 'wild-prop',
          propType: propType,
          gx: gx + jx,
          gy: gy + jy,
          flip: rnd2 > 0.5,
          scale: 0.88 + (rnd / density) * 0.24,
          depth: gx + gy + jx + jy + 0.1,
        });
      }
    }
  }

  // #3: Soft translucent isometric river shimmer & micro sunlight sparkles (replaces harsh solid white lines)
  function drawSoftRiverShimmer(cx, cy, w, h, z, seed) {
    ctx.save();
    const drift = ((animTime * 0.42 + seed * 0.37) % 1);
    const sx = cx + (0.28 - drift * 0.56) * w * 0.38;
    const sy = cy + h * (0.28 + drift * 0.44);
    const fade = Math.sin(drift * Math.PI);
    const alpha = 0.22 * fade;
    if (alpha > 0.02) {
      const len = 13 * z;
      const g = ctx.createLinearGradient(sx - len * 0.5, sy + len * 0.25, sx + len * 0.5, sy - len * 0.25);
      g.addColorStop(0, 'rgba(244, 253, 253, 0)');
      g.addColorStop(0.5, 'rgba(244, 253, 253, ' + alpha.toFixed(3) + ')');
      g.addColorStop(1, 'rgba(244, 253, 253, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.1 * z;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - len * 0.5, sy + len * 0.25);
      ctx.lineTo(sx + len * 0.5, sy - len * 0.25);
      ctx.stroke();
    }
    // Delicate occasional sunlit sparkle mote
    const spark = Math.pow(0.5 + 0.5 * Math.sin(animTime * 3.1 + seed * 4.3), 4);
    if (spark > 0.25) {
      const spX = cx + Math.sin(seed * 7.1) * w * 0.14;
      const spY = cy + h * (0.42 + Math.cos(seed * 5.3) * 0.14);
      ctx.fillStyle = 'rgba(255, 253, 245, ' + (spark * 0.42).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(spX, spY, 1.35 * z, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNorthernLandmarks(state) {
    const z = camera.zoom;
    const grassTex = EGV.ASSETS.getTerrainImage('grass-tile');
    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;

    // #1: True 100% Full-Screen Endless Meadow (dynamically covers all 4 screen corners at ANY aspect ratio!)
    const vis = getVisibleGridBounds(2);
    const cullPad = TILE_W * 1.5 * z;
    for (let gy = vis.minY; gy < 4; gy++) {
      for (let gx = vis.minX; gx <= vis.maxX; gx++) {
        const pt = gridToScreen(gx, gy);
        const w = TILE_W * z;
        const h = TILE_H * z;
        if (!isPointVisible(pt.x, pt.y + h * 0.5, cullPad)) continue;
        const outerDist = Math.max(0, -gx, gx - (gw - 1), -gy);
        if (grassTex) {
          drawClippedDiamondTile(pt.x, pt.y, w + 1.4, h + 1.4, grassTex);
          if (outerDist > 0) {
            const veil = Math.min(0.18, 0.04 + outerDist * 0.016);
            drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, 'rgba(48, 76, 56, ' + veil.toFixed(3) + ')', null);
          } else if ((gx + gy) % 2 === 1) {
            drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, 'rgba(47, 74, 54, 0.045)', null);
          }
        } else {
          const fill = outerDist > 0
            ? ((gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82')
            : ((gx + gy) % 2 === 0 ? '#9AB69F' : '#91AE96');
          drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, fill, null);
        }
      }
    }

    // 0b. Continuous North-South Creek flowing smoothly from northern horizon (vis.minY) under the railway bridge into gy >= 4
    const riverTex = EGV.ASSETS.getTerrainImage('river-tile');
    const cTileW = TILE_W * z;
    const cTileH = TILE_H * z;
    const northStartY = Math.min(2, Math.floor(vis.minY) - 1);
    for (let rgy = northStartY; rgy <= 3; rgy++) {
      const rpt = gridToScreen(EGV.DATA.RIVER_X, rgy);
      if (!isPointVisible(rpt.x, rpt.y + cTileH * 0.5, cullPad)) continue;
      if (riverTex) {
        drawClippedDiamondTile(rpt.x, rpt.y, cTileW + 1.2, cTileH + 1.2, riverTex);
      } else {
        drawDiamond(rpt.x, rpt.y, cTileW + 0.8, cTileH + 0.8, '#6EBABA', null);
      }
      drawSoftRiverShimmer(rpt.x, rpt.y, cTileW, cTileH, z, rgy * 2.1);
    }

    // #2: Continuous 3D Miniature Railway emerging from the NW stone tunnel portal & crossing the low stone bridge!
    const T = global.EGV_TUNING || {};
    const tRls = T.rails || {};
    const trackY = tRls.trackY != null ? tRls.trackY : 2.42;
    const tunnelImg = EGV.ASSETS && EGV.ASSETS.getTerrainImage ? EGV.ASSETS.getTerrainImage('railway-tunnel') : null;
    const tunnelMasked = tunnelImg ? getTunnelGrassMasked(tunnelImg) : null;
    const railBridgeImg = EGV.ASSETS && EGV.ASSETS.getTerrainImage ? EGV.ASSETS.getTerrainImage('railway-bridge') : null;
    const railBedImg = EGV.ASSETS && EGV.ASSETS.getTerrainImage ? EGV.ASSETS.getTerrainImage('railway-bed') : null;
    // Extend tracks cleanly inside the dark tunnel mouth (live-tuned via EGV_TUNING.rails.minGx)
    const railMinX = tunnelMasked ? (tRls.minGx != null ? tRls.minGx : -0.55) : (Math.floor(vis.minX) - 2);
    const railMaxX = Math.ceil(vis.maxX) + 2;
    const rx = EGV.DATA.RIVER_X;
    const bridgeStartGx = rx - 0.45;
    const bridgeEndGx = rx + 0.84;

    const tTun = T.tunnel || {};
    const tBrg = T.bridge || {};
    const tBed = T.railBed || {};
    const tTrn = T.train || {};
    const tSta = T.stations || {};
    const tChm = T.chimneys || {};

    // Draw NW Stone Hillside Railway Tunnel ONCE below the tracks & train (grass-feathered bottom edges)
    let tunnelRect = null;
    if (tunnelMasked) {
      const exitPt = gridToScreen(tTun.exitGx != null ? tTun.exitGx : 0.25, trackY);
      const tnw = TILE_W * (tTun.scale != null ? tTun.scale : 4.44) * z;
      const tnh = tnw * (tunnelImg.naturalHeight / tunnelImg.naturalWidth);
      tunnelRect = {
        x: exitPt.x - tnw * (tTun.anchorX != null ? tTun.anchorX : 0.72),
        y: exitPt.y - tnh * (tTun.anchorY != null ? tTun.anchorY : 0.73),
        w: tnw,
        h: tnh,
      };
      ctx.drawImage(tunnelMasked, tunnelRect.x, tunnelRect.y, tunnelRect.w, tunnelRect.h);
    }

    ctx.save();
    ctx.lineCap = 'butt';

    function makeTrackFadeGrad(r, g, b, maxA) {
      return 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')';
    }

    function makeSegmentFadeGrad(sPt, ePt, r, g, b, maxA, fadeStart, fadeEnd) {
      if (!fadeStart && !fadeEnd) return 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')';
      const grad = ctx.createLinearGradient(sPt.x, sPt.y, ePt.x, ePt.y);
      const dist = Math.hypot(ePt.x - sPt.x, ePt.y - sPt.y) || 1;
      const fLen = Math.min(0.42, (30 * z) / dist);
      if (fadeStart) {
        grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
        grad.addColorStop(fLen, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
      } else {
        grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
      }
      if (fadeEnd) {
        grad.addColorStop(1 - fLen, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
        grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      } else {
        grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
      }
      return grad;
    }

    if (railBedImg) {
      // 3D Stone-Walled Gravel Railway Bed tiled seamlessly pillar-to-pillar from tunnel portal to SE edge!
      const bridgeCenterGx = rx + (tBrg.centerOffsetGx != null ? tBrg.centerOffsetGx : 0.06);
      const bedW = (tBed.width != null ? tBed.width : 94) * z;
      const bedH = bedW * (railBedImg.naturalHeight / railBedImg.naturalWidth) * (tBed.scaleY != null ? tBed.scaleY : 0.9166);
      const bedStepGx = tBed.stepGx != null ? tBed.stepGx : 1.686;
      const bedAx = tBed.anchorX != null ? tBed.anchorX : 0.465;
      const bedAy = tBed.anchorY != null ? tBed.anchorY : 0.415;
      const minBedGx = tunnelMasked ? 0.08 : (railMinX - 1);
      const kMin = Math.ceil((minBedGx - bridgeCenterGx) / bedStepGx);
      const kMax = Math.ceil((railMaxX + 1.5 - bridgeCenterGx) / bedStepGx);

      for (let k = kMin; k <= kMax; k++) {
        if (k === 0 && railBridgeImg) {
          // Draw the 3D Stone Arch Bridge in its exact calibrated slot spanning the creek!
          const deckPt = gridToScreen(bridgeCenterGx, trackY);
          const bw = (tBrg.width != null ? tBrg.width : 104) * z;
          const bh = bw * (railBridgeImg.naturalHeight / railBridgeImg.naturalWidth) * (tBrg.scaleY != null ? tBrg.scaleY : 0.9524);
          const bx = deckPt.x - bw * (tBrg.anchorX != null ? tBrg.anchorX : 0.420);
          const by = deckPt.y - bh * (tBrg.anchorY != null ? tBrg.anchorY : 0.425);

          const waterPt = gridToScreen(rx + 0.5, trackY + 0.52);
          const shGrad = ctx.createRadialGradient(waterPt.x, waterPt.y, 2 * z, waterPt.x, waterPt.y, 19 * z);
          shGrad.addColorStop(0, 'rgba(18, 34, 38, 0.30)');
          shGrad.addColorStop(1, 'rgba(18, 34, 38, 0)');
          ctx.fillStyle = shGrad;
          ctx.beginPath();
          ctx.ellipse(waterPt.x, waterPt.y, 19 * z, 8.5 * z, -0.45, 0, Math.PI * 2);
          ctx.fill();

          ctx.drawImage(railBridgeImg, bx, by, bw, bh);
          continue;
        }
        const segGx = bridgeCenterGx + k * bedStepGx;
        const segPt = gridToScreen(segGx, trackY);
        if (!isPointVisible(segPt.x, segPt.y, bedW * 1.2)) continue;
        ctx.drawImage(railBedImg, segPt.x - bedW * bedAx, segPt.y - bedH * bedAy, bedW, bedH);
      }
    } else {
      // Split ballast segments with soft alpha fade at tunnel entry AND both stone bridge approaches (2D fallback)
      const ballastSegments = railBridgeImg
        ? [
            { a: railMinX, b: bridgeStartGx + 0.25, fadeStart: !!tunnelMasked, fadeEnd: true },
            { a: bridgeEndGx - 0.25, b: railMaxX, fadeStart: true, fadeEnd: false },
          ]
        : [{ a: railMinX, b: railMaxX, fadeStart: !!tunnelMasked, fadeEnd: false }];

      ballastSegments.forEach(function (seg) {
        if (seg.b <= seg.a) return;
        const sPt = gridToScreen(seg.a, trackY);
        const ePt = gridToScreen(seg.b, trackY);

        ctx.strokeStyle = makeSegmentFadeGrad(sPt, ePt, 122, 134, 108, 0.42, seg.fadeStart, seg.fadeEnd);
        ctx.lineWidth = 25 * z;
        ctx.beginPath();
        ctx.moveTo(sPt.x, sPt.y + 0.5 * z);
        ctx.lineTo(ePt.x, ePt.y + 0.5 * z);
        ctx.stroke();

        ctx.strokeStyle = makeSegmentFadeGrad(sPt, ePt, 116, 104, 88, 0.65, seg.fadeStart, seg.fadeEnd);
        ctx.lineWidth = 19 * z;
        ctx.beginPath();
        ctx.moveTo(sPt.x - 1.2 * z, sPt.y + 1.8 * z);
        ctx.lineTo(ePt.x - 1.2 * z, ePt.y + 1.8 * z);
        ctx.stroke();

        ctx.strokeStyle = makeSegmentFadeGrad(sPt, ePt, 183, 173, 160, 1.0, seg.fadeStart, seg.fadeEnd);
        ctx.lineWidth = 15.5 * z;
        ctx.beginPath();
        ctx.moveTo(sPt.x, sPt.y);
        ctx.lineTo(ePt.x, ePt.y);
        ctx.stroke();

        ctx.strokeStyle = makeSegmentFadeGrad(sPt, ePt, 218, 210, 198, 0.52, seg.fadeStart, seg.fadeEnd);
        ctx.lineWidth = 6.5 * z;
        ctx.beginPath();
        ctx.moveTo(sPt.x + 2.2 * z, sPt.y - 3.6 * z);
        ctx.lineTo(ePt.x + 2.2 * z, ePt.y - 3.6 * z);
        ctx.stroke();
      });

      const gravelStart = Math.floor(railMinX * 6);
      const gravelEnd = Math.ceil(railMaxX * 6);
      for (let gIdx = gravelStart; gIdx <= gravelEnd; gIdx++) {
        const gt = gIdx / 6;
        if (tunnelMasked && gt < 0.05) continue;
        if (railBridgeImg && gt > bridgeStartGx - 0.1 && gt < bridgeEndGx + 0.1) continue;
        const hash = Math.sin(gIdx * 127.1 + 311.7) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const hash2 = Math.sin(gIdx * 269.5 + 183.3) * 43758.5453;
        const frac2 = hash2 - Math.floor(hash2);
        const gyOff = (frac - 0.5) * 0.44;
        const gp = gridToScreen(gt, trackY + gyOff);
        ctx.fillStyle = frac2 > 0.5
          ? 'rgba(235, 228, 216, 0.58)'
          : 'rgba(98, 88, 76, 0.45)';
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, (1.1 + frac2 * 1.1) * z, (0.65 + frac * 0.55) * z, 0.46, 0, Math.PI * 2);
        ctx.fill();
      }

      if (railBridgeImg) {
        const deckPt = gridToScreen(rx + 0.06, trackY);
        const bw = 104 * z;
        const bh = bw * (railBridgeImg.naturalHeight / railBridgeImg.naturalWidth) * 0.9524;
        const bx = deckPt.x - bw * 0.420;
        const by = deckPt.y - bh * 0.425;

        ctx.save();
        const waterPt = gridToScreen(rx + 0.5, trackY + 0.52);
        const shGrad = ctx.createRadialGradient(waterPt.x, waterPt.y, 2 * z, waterPt.x, waterPt.y, 19 * z);
        shGrad.addColorStop(0, 'rgba(18, 34, 38, 0.30)');
        shGrad.addColorStop(1, 'rgba(18, 34, 38, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(waterPt.x, waterPt.y, 19 * z, 8.5 * z, -0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.drawImage(railBridgeImg, bx, by, bw, bh);
        ctx.restore();
      }
    }

    // 1f. 3D Wooden Sleepers (ties) continuously aligned across the entire visible railway span!
    const tieStep = Math.max(0.14, tRls.tieStep != null ? tRls.tieStep : 0.36);
    const tieHalfLen = tRls.tieHalfLen != null ? tRls.tieHalfLen : 0.22;
    const tieW = tRls.tieWidth != null ? tRls.tieWidth : 2.4;
    const tieStart = Math.floor(railMinX / tieStep) * tieStep;
    for (let t = tieStart; t <= railMaxX; t += tieStep) {
      const p1 = gridToScreen(t, trackY - tieHalfLen);
      const p2 = gridToScreen(t, trackY + tieHalfLen);
      // Grounded sleeper contact shadow
      ctx.strokeStyle = 'rgba(34, 28, 22, 0.30)';
      ctx.lineWidth = (tieW + 0.8) * z;
      ctx.beginPath();
      ctx.moveTo(p1.x + 0.6 * z, p1.y + 2.1 * z);
      ctx.lineTo(p2.x + 0.6 * z, p2.y + 2.1 * z);
      ctx.stroke();
      // Shaded 3D wood side thickness
      ctx.strokeStyle = '#564232';
      ctx.lineWidth = (tieW + 0.4) * z;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y + 1.25 * z);
      ctx.lineTo(p2.x, p2.y + 1.25 * z);
      ctx.stroke();
      // Sunlit weathered oak top face
      ctx.strokeStyle = '#7E644F';
      ctx.lineWidth = tieW * z;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      // Subtle top-edge wood highlight
      ctx.strokeStyle = 'rgba(182, 156, 130, 0.42)';
      ctx.lineWidth = Math.max(0.5, tieW * 0.33) * z;
      ctx.beginPath();
      ctx.moveTo(p1.x + 0.3 * z, p1.y - 0.5 * z);
      ctx.lineTo(p2.x + 0.3 * z, p2.y - 0.5 * z);
      ctx.stroke();
    }

    // 1g. Twin 3D Steel Rails spanning continuously edge-to-edge
    const railGauge = tRls.gauge != null ? tRls.gauge : 0.12;
    const railW = tRls.railWidth != null ? tRls.railWidth : 2.1;
    [trackY - railGauge, trackY + railGauge].forEach(function (ry) {
      const a = gridToScreen(railMinX, ry);
      const b = gridToScreen(railMaxX, ry);
      // Rail base / web shadow onto sleepers
      ctx.strokeStyle = makeTrackFadeGrad(28, 34, 36, 0.46);
      ctx.lineWidth = (railW + 0.3) * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 1.15 * z);
      ctx.lineTo(b.x, b.y + 1.15 * z);
      ctx.stroke();
      // Steel rail profile body
      ctx.strokeStyle = makeTrackFadeGrad(82, 94, 98, 1.0);
      ctx.lineWidth = railW * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Top sunlit brushed-steel specular glint
      ctx.strokeStyle = makeTrackFadeGrad(208, 218, 222, 0.78);
      ctx.lineWidth = Math.max(0.45, railW * 0.4) * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 0.65 * z);
      ctx.lineTo(b.x, b.y - 0.65 * z);
      ctx.stroke();
    });

    // 1h. Fallback procedural Stone Railway Culvert Arch (only if 3D railway-bridge.png is not loaded)
    if (!railBridgeImg) (function drawRailwayCulvert() {
      const rx = EGV.DATA.RIVER_X;
      const baseGy = 2.98;
      const railEdgeGy = trackY + 0.16; // top stone parapet meets south ballast edge cleanly
      const wallH = 11.0 * z;

      // Exact water-level bank & pier base points
      const pL = gridToScreen(rx - 0.34, baseGy); // left pier outer corner on grass
      const bL = gridToScreen(rx + 0.00, baseGy); // exact left river bank
      const bR = gridToScreen(rx + 1.00, baseGy); // exact right river bank
      const pR = gridToScreen(rx + 1.34, baseGy); // right pier outer corner on grass

      // Top of vertical masonry headwall
      const tL = { x: pL.x, y: pL.y - wallH };
      const tR = { x: pR.x, y: pR.y - wallH };

      // Back edge of top stone coping meeting the railway ballast shoulder
      const cL = gridToScreen(rx - 0.34, railEdgeGy);
      const cR = gridToScreen(rx + 1.34, railEdgeGy);

      // Arch crown (centered strictly at midpoint between exact left & right banks!)
      const crownX = (bL.x + bR.x) * 0.5;
      const crownY = (bL.y + bR.y) * 0.5 - wallH * 0.96;

      ctx.save();
      // 1. Soft feathered water shadow cast by the stone viaduct onto the emerging creek
      const shGrad = ctx.createLinearGradient(crownX, (bL.y + bR.y) * 0.5, crownX - 14 * z, (bL.y + bR.y) * 0.5 + 9 * z);
      shGrad.addColorStop(0, 'rgba(18, 36, 42, 0.36)');
      shGrad.addColorStop(1, 'rgba(18, 36, 42, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.lineTo(bR.x - 13 * z, bR.y + 8 * z);
      ctx.lineTo(bL.x - 13 * z, bL.y + 8 * z);
      ctx.closePath();
      ctx.fill();

      // 2. Deep shaded barrel-vault culvert tunnel opening
      const tunnelGrad = ctx.createLinearGradient(crownX, crownY - 4 * z, crownX, (bL.y + bR.y) * 0.5 + 2 * z);
      tunnelGrad.addColorStop(0, '#101A1D');
      tunnelGrad.addColorStop(0.65, '#1D2D32');
      tunnelGrad.addColorStop(1, '#283E44');
      ctx.fillStyle = tunnelGrad;
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y + 0.8 * z);
      ctx.quadraticCurveTo(crownX, crownY - 4.4 * z, bR.x, bR.y + 0.8 * z);
      ctx.closePath();
      ctx.fill();

      // 3. Sculpted weathered limestone masonry headwall with warm sunlit gradient
      const wallGrad = ctx.createLinearGradient(tL.x, tL.y, pR.x, pR.y);
      wallGrad.addColorStop(0, '#D4C8B4');
      wallGrad.addColorStop(0.55, '#BEB099');
      wallGrad.addColorStop(1, '#9B8D76');
      ctx.fillStyle = wallGrad;
      ctx.strokeStyle = '#6E6250';
      ctx.lineWidth = 0.9 * z;
      ctx.beginPath();
      ctx.moveTo(tL.x, tL.y);
      ctx.lineTo(tR.x, tR.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.quadraticCurveTo(crownX, crownY - 4.2 * z, bL.x, bL.y);
      ctx.lineTo(pL.x, pL.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ashlar stone block courses & vertical mortar joints on both piers
      ctx.strokeStyle = 'rgba(92, 80, 64, 0.34)';
      ctx.lineWidth = 0.75 * z;
      ctx.beginPath();
      for (let row = 1; row <= 2; row++) {
        const f = row * 0.33;
        ctx.moveTo(pL.x, pL.y - wallH * f);
        ctx.lineTo(bL.x, bL.y - wallH * f);
        ctx.moveTo(bR.x, bR.y - wallH * f);
        ctx.lineTo(pR.x, pR.y - wallH * f);
      }
      const midLX = (pL.x + bL.x) * 0.5, midLY = (pL.y + bL.y) * 0.5;
      const midRX = (bR.x + pR.x) * 0.5, midRY = (bR.y + pR.y) * 0.5;
      ctx.moveTo(midLX, midLY - wallH * 0.33);
      ctx.lineTo(midLX, midLY - wallH * 0.66);
      ctx.moveTo(midRX, midRY - wallH * 0.33);
      ctx.lineTo(midRX, midRY - wallH * 0.66);
      ctx.stroke();

      // Soft grounded contact shadow beneath left & right stone piers
      ctx.fillStyle = 'rgba(26, 38, 28, 0.30)';
      ctx.beginPath();
      ctx.moveTo(pL.x - 2 * z, pL.y + 1.5 * z);
      ctx.lineTo(bL.x, bL.y + 1.2 * z);
      ctx.lineTo(bL.x, bL.y - 0.4 * z);
      ctx.lineTo(pL.x, pL.y - 0.4 * z);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bR.x, bR.y + 1.2 * z);
      ctx.lineTo(pR.x + 2 * z, pR.y + 1.5 * z);
      ctx.lineTo(pR.x, pR.y - 0.4 * z);
      ctx.lineTo(bR.x, bR.y - 0.4 * z);
      ctx.closePath();
      ctx.fill();

      // 4. Sculpted cream limestone voussoir arch ring with radial stone joints
      ctx.strokeStyle = '#DFD5C3';
      ctx.lineWidth = 2.6 * z;
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y - 0.4 * z);
      ctx.quadraticCurveTo(crownX, crownY - 4.8 * z, bR.x, bR.y - 0.4 * z);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(98, 86, 70, 0.48)';
      ctx.lineWidth = 0.75 * z;
      for (let v = 1; v <= 6; v++) {
        const t = v / 7;
        const it = 1 - t;
        const ax = it * it * bL.x + 2 * it * t * crownX + t * t * bR.x;
        const ay = it * it * (bL.y - 0.4 * z) + 2 * it * t * (crownY - 4.8 * z) + t * t * (bR.y - 0.4 * z);
        ctx.beginPath();
        ctx.moveTo(ax, ay - 1.3 * z);
        ctx.lineTo(ax, ay + 1.3 * z);
        ctx.stroke();
      }

      // 5. Sunlit cream limestone top coping deck connecting headwall cleanly to south railway ballast
      const deckGrad = ctx.createLinearGradient(cL.x, cL.y, tR.x, tR.y);
      deckGrad.addColorStop(0, '#EBE2D2');
      deckGrad.addColorStop(1, '#D2C5AE');
      ctx.fillStyle = deckGrad;
      ctx.strokeStyle = '#8C7F6B';
      ctx.lineWidth = 0.9 * z;
      ctx.beginPath();
      ctx.moveTo(cL.x, cL.y);
      ctx.lineTo(cR.x, cR.y);
      ctx.lineTo(tR.x, tR.y + 0.5 * z);
      ctx.lineTo(tL.x, tL.y + 0.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    })();
    ctx.restore();

    // 2. Vintage British Train Station (live-tuned via EGV_TUNING.stations)
    const stationImg = EGV.ASSETS.getBuildingImage('train-station');
    const stGx = tSta.stationGx != null ? tSta.stationGx : 7.85;
    const stGy = tSta.stationGy != null ? tSta.stationGy : 1.33;
    const stSc = tSta.stationScale != null ? tSta.stationScale : 1.0;
    const stDy = stGy - 1.33;
    const stCenter = gridToScreen(stGx, stGy);

    // Unified two-layer grounded contact shadow beneath the station's 1:1 isometric stone platform
    const stBaseTop = gridToScreen(stGx - 1.25 * stSc, -0.33 + stDy);
    drawDiamond(stBaseTop.x + 8 * z, stBaseTop.y + 4 * z, TILE_W * 2.50 * stSc * z, TILE_H * 2.50 * stSc * z, 'rgba(26, 38, 30, 0.15)', null);
    drawDiamond(stBaseTop.x, stBaseTop.y + 1.5 * z, TILE_W * 2.42 * stSc * z, TILE_H * 2.42 * stSc * z, 'rgba(22, 32, 25, 0.28)', null);

    if (stationImg) {
      const tw = TILE_W * 2.50 * stSc * z;
      const th = tw * (stationImg.naturalHeight / stationImg.naturalWidth);
      const stTip = gridToScreen(stGx + 1.25 * stSc, 2.13 + stDy);
      const stX = stTip.x - tw * 0.50;
      const stY = stTip.y - th + 3 * z;
      ctx.drawImage(stationImg, stX, stY, tw, th);

      // Live-tuned train-station.png brick chimney
      drawChimneySmoke(
        stX + tw * (tChm.trainStationX != null ? tChm.trainStationX : 0.675),
        stY + th * (tChm.trainStationY != null ? tChm.trainStationY : 0.035),
        3, z, '250, 248, 245'
      );
    } else {
      const stW = TILE_W * 2.1 * stSc * z;
      const stH = TILE_H * 1.05 * stSc * z;
      drawIsoBox(stCenter.x, stCenter.y + 8 * z, stW, stH, 16 * z, '#FAF8F5', '#EDE6DB', '#DDD4C6');
      drawPitchedRoof(stCenter.x, stCenter.y - 8 * z, stW * 1.05, stH * 1.05, 16 * z, '#66CCCC', '#4E9E9E', '#D4AF37');
    }

    // 3. Valley Express Truck Depot (live-tuned via EGV_TUNING.stations)
    const trGx = tSta.truckGx != null ? tSta.truckGx : 12.35;
    const trGy = tSta.truckGy != null ? tSta.truckGy : 0.86;
    const trSc = tSta.truckScale != null ? tSta.truckScale : 1.0;
    const trDy = trGy - 0.86;
    const trPt = gridToScreen(trGx, trGy);
    const truckImg = EGV.ASSETS.getBuildingImage('truck-depot');
    if (truckImg) {
      const tw = TILE_W * 2.24 * trSc * z;
      const th = tw * (truckImg.naturalHeight / truckImg.naturalWidth);
      const trBaseTop = gridToScreen(trGx - 1.10 * trSc, -0.14 + trDy);
      const trTip = gridToScreen(trGx + 1.10 * trSc, 2.06 + trDy);

      // Soft two-layer isometric diamond ground shadow hugging the timber-framed courtyard
      drawDiamond(trBaseTop.x + 8 * z, trBaseTop.y + 4 * z, TILE_W * 2.24 * trSc * z, TILE_H * 2.24 * trSc * z, 'rgba(24, 34, 26, 0.15)', null);
      drawDiamond(trBaseTop.x, trBaseTop.y + 1.5 * z, TILE_W * 2.16 * trSc * z, TILE_H * 2.16 * trSc * z, 'rgba(20, 30, 22, 0.26)', null);

      const trX = trTip.x - tw * 0.50;
      const trY = trTip.y - th + 3 * z;
      ctx.drawImage(truckImg, trX, trY, tw, th);

      // Live-tuned truck-depot.png brick chimney
      drawChimneySmoke(
        trX + tw * (tChm.truckDepotX != null ? tChm.truckDepotX : 0.405),
        trY + th * (tChm.truckDepotY != null ? tChm.truckDepotY : 0.045),
        2, z, '250, 248, 245'
      );
    } else {
      ctx.fillStyle = 'rgba(28, 40, 32, 0.26)';
      ctx.beginPath();
      ctx.ellipse(trPt.x + 2 * z, trPt.y + 8 * z, 40 * z, 18 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(trPt.x, trPt.y + 4 * z, TILE_W * 1.2 * z, TILE_H * 0.9 * z, 14 * z, '#FAF8F5', '#E8DFD1', '#D6CBB9');
      drawPitchedRoof(trPt.x, trPt.y - 10 * z, TILE_W * 1.25 * z, TILE_H * 0.95 * z, 11 * z, '#C87D65', '#A55E49', '#FAF8F5');
      drawIsoBox(trPt.x - 14 * z, trPt.y + 18 * z, 28 * z, 14 * z, 11 * z, '#FAF8F5', '#66CCCC', '#45A9A9');
    }
    const tTag = (global.EGV_TUNING && global.EGV_TUNING.tags) || {};
    const truckTagOffY = tTag.truckTagOffY != null ? tTag.truckTagOffY : 86;
    const trainTagOffY = tTag.trainTagOffY != null ? tTag.trainTagOffY : 108;

    // Restrained Royal Parchment floating tag positioned proportionally right above the depot roof peak (#2)
    deferredTags.push({
      x: trPt.x + 4 * z,
      y: trPt.y - truckTagOffY * z,
      label: '山谷快遞貨車',
      accent: '#C87D65',
      iconKind: 'truck',
      hasAlert: state.truckOrders.some(function (o) { return o.cooldown <= 0 && EGV.STATE.hasIngredients(state, o.items); }),
    });
    hitRegions.truckDepot = { x: trPt.x, y: trPt.y - 12 * z, r: Math.max(40, 50 * z) };

    // 4. Animated Vintage Steam Train gliding smoothly OUT of the NW stone tunnel portal along trackY = 2.42
    //    Left-Arch Open-Top Clip: traces ONLY the front-facing left stone jamb & arch crown (~12:30),
    //    then opens diagonally up-right to y=0 so the rear right jamb NEVER clips exiting carriage roofs!
    const trainOffset = state.train.status === 'arrived'
      ? (1 - state.train.progress) * -11.5
      : (1 - state.train.progress) * 15;
    const trainGx = (tTrn.stopGx != null ? tTrn.stopGx : 9.15) + trainOffset;
    if (trainGx > -5 && trainGx < 25) {
      if (tunnelRect) {
        const tx = tunnelRect.x;
        const ty = tunnelRect.y;
        const tw = tunnelRect.w;
        const th = tunnelRect.h;
        const leftX = tx + tw * (tTun.clipLeftX != null ? tTun.clipLeftX : 0.548);
        const crownX = tx + tw * (tTun.clipCrownX != null ? tTun.clipCrownX : 0.625);
        const crownY = ty + th * (tTun.clipCrownY != null ? tTun.clipCrownY : 0.415);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(leftX, ty + th * 0.72);
        ctx.quadraticCurveTo(leftX - tw * 0.003, ty + th * 0.435, crownX, crownY);
        ctx.lineTo(crownX + Math.max(0, crownY) * 0.55 + tw * 0.08, -200);
        ctx.lineTo(width + 4000, -200);
        ctx.lineTo(width + 4000, height + 4000);
        ctx.lineTo(tx + tw * 0.52, height + 4000);
        ctx.lineTo(tx + tw * 0.52, ty + th * 0.88);
        ctx.closePath();
        ctx.clip();
        drawSteamTrain(state, trainGx, trackY, z, state.train.isCarnival);
        ctx.restore();
      } else {
        drawSteamTrain(state, trainGx, trackY, z, state.train.isCarnival);
      }
    }

    deferredTags.push({
      x: stCenter.x + 4 * z,
      y: stCenter.y - trainTagOffY * z,
      label: state.train.isCarnival ? '嘉年華專列站' : '蒸汽火車站',
      accent: '#45A9A9',
      iconKind: 'train',
      hasAlert: state.train.status === 'arrived',
    });
    hitRegions.trainStation = { x: stCenter.x, y: stCenter.y - 10 * z, r: Math.max(42, 54 * z) };
  }

  function drawSteamTrain(state, headGx, gy, z, isCarnival) {
    const isMoving = state.train.status === 'away' || state.train.progress < 0.99;
    const wheelSpin = isMoving ? animTime * 8 : 0;

    const locoImg = EGV.ASSETS.getTrainImage('steam-locomotive');
    const carImg = EGV.ASSETS.getTrainImage('train-carriage');
    const carLoadedImg = EGV.ASSETS.getTrainImage('train-carriage-loaded');

    // 3 cargo carriages behind + 1 vintage British racing-green & gold locomotive in front
    // Use calibrated buffer-to-buffer spacing when 3D train sprites are loaded (falls back to 1.42 for procedural boxes)
    const tTrn = (global.EGV_TUNING && global.EGV_TUNING.train) || {};
    const gap1 = tTrn.gap1 != null ? tTrn.gap1 : 1.72;
    const gapN = tTrn.gapN != null ? tTrn.gapN : 1.51;
    const locoBaseW = tTrn.locoW != null ? tTrn.locoW : 74.8;
    const carBaseW = tTrn.carW != null ? tTrn.carW : 66.3;
    const rOffX = tTrn.railOffX != null ? tTrn.railOffX : -3.0;
    const rOffY = tTrn.railOffY != null ? tTrn.railOffY : 1.4;

    const has3dTrain = !!(locoImg && carImg);
    for (let i = 3; i >= 0; i--) {
      const cxGx = has3dTrain
        ? (i === 0 ? headGx : headGx - (gap1 + (i - 1) * gapN))
        : (headGx - i * 1.42);
      if (cxGx < -3 || cxGx > 23) continue;
      const p = gridToScreen(cxGx, gy);
      const isLoco = i === 0;

      if (isLoco && locoImg) {
        const sRat = locoBaseW / 74.8;
        ctx.save();
        ctx.fillStyle = 'rgba(24, 34, 28, 0.13)';
        ctx.beginPath();
        ctx.ellipse(p.x + 2.0 * z, p.y + 3.0 * z, 34 * sRat * z, 12 * sRat * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 28, 25, 0.26)';
        ctx.beginPath();
        ctx.ellipse(p.x - 0.8 * z, p.y + 1.8 * z, 26.5 * sRat * z, 6.8 * sRat * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const tw = locoBaseW * z;
        const th = tw * (locoImg.naturalHeight / locoImg.naturalWidth);
        const railFrontX = p.x + rOffX * z;
        const railFrontY = p.y + rOffY * z;
        const imgX = railFrontX - tw * 0.474;
        const imgY = railFrontY - th * 0.853;
        ctx.drawImage(locoImg, imgX, imgY, tw, th);
        drawChimneySmoke(imgX + tw * 0.721, imgY + th * 0.251, isMoving ? 5 : 3, z, '252, 250, 246');
        continue;
      }

      if (!isLoco && carImg) {
        const sRat = carBaseW / 66.3;
        ctx.save();
        ctx.fillStyle = 'rgba(24, 34, 28, 0.12)';
        ctx.beginPath();
        ctx.ellipse(p.x + 1.8 * z, p.y + 2.6 * z, 30 * sRat * z, 10.6 * sRat * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 28, 25, 0.25)';
        ctx.beginPath();
        ctx.ellipse(p.x - 0.8 * z, p.y + 1.6 * z, 23 * sRat * z, 6.1 * sRat * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const crate = state.train.crates && state.train.crates[i - 1];
        const spr = crate && crate.loaded && carLoadedImg ? carLoadedImg : carImg;
        const tw = carBaseW * z;
        const th = tw * (spr.naturalHeight / spr.naturalWidth);
        const railFrontX = p.x + rOffX * z;
        const railFrontY = p.y + rOffY * z;
        const imgX = railFrontX - tw * 0.407;
        const imgY = railFrontY - th * 0.860;
        ctx.drawImage(spr, imgX, imgY, tw, th);
        continue;
      }

      // Grounded railbed under-shadow directly on the sleepers (procedural fallback)
      ctx.fillStyle = 'rgba(22, 30, 32, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4 * z, 24 * z, 9.5 * z, 0.45, 0, Math.PI * 2);
      ctx.fill();

      // Iron bogie wheels seated directly on top of the twin rails
      [-10, 8].forEach(function (wx) {
        const wy = wx * 0.5;
        ctx.fillStyle = '#2B3336';
        ctx.beginPath();
        ctx.arc(p.x + wx * z, p.y + (2 + wy) * z, 4.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D4AF37';
        ctx.beginPath();
        ctx.arc(p.x + (wx + Math.cos(wheelSpin) * 1.2) * z, p.y + (2 + wy + Math.sin(wheelSpin) * 0.8) * z, 1.6 * z, 0, Math.PI * 2);
        ctx.fill();
      });

      if (isLoco) {
        // Vintage British Racing Green & Burnished Gold Steam Locomotive
        const cabTop = isCarnival ? '#E4C15A' : '#3C6550';
        const cabL = isCarnival ? '#C99F2D' : '#2C4F3E';
        const cabR = isCarnival ? '#9D7B1A' : '#1F3A2D';
        const boilerTop = isCarnival ? '#D4AF37' : '#335946';
        const boilerL = isCarnival ? '#B79124' : '#264436';
        const boilerR = isCarnival ? '#8C6C15' : '#1B3328';

        // Rear engineer cab
        drawIsoBox(p.x - 7 * z, p.y + 1 * z, 22 * z, 11 * z, 22 * z, cabTop, cabL, cabR);
        // Warm golden cab window
        ctx.fillStyle = '#FBE8B0';
        ctx.fillRect(p.x - 14 * z, p.y - 16 * z, 6 * z, 6 * z);
        // Cab champagne-gold roof trim
        drawIsoBox(p.x - 7 * z, p.y - 21 * z, 24 * z, 12 * z, 2.5 * z, '#D4AF37', '#B69024', '#8F6F16');

        // Front cylindrical boiler body
        drawIsoBox(p.x + 8 * z, p.y + 7 * z, 24 * z, 12 * z, 15 * z, boilerTop, boilerL, boilerR);
        // Brass boiler trim rings
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.6 * z;
        ctx.beginPath();
        ctx.moveTo(p.x + 1 * z, p.y - 7 * z);
        ctx.lineTo(p.x + 11 * z, p.y - 2 * z);
        ctx.stroke();

        // Warm glowing front headlamp
        ctx.fillStyle = '#FFF3C4';
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.2 * z;
        ctx.beginPath();
        ctx.arc(p.x + 18 * z, p.y + 2 * z, 3.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tall brass-crowned smokestack funnel
        drawIsoBox(p.x + 12 * z, p.y - 8 * z, 8 * z, 4.5 * z, 12 * z, '#D4AF37', '#353F42', '#232B2E');

        // Billowing white steam puffs drifting back from chimney
        const puffCount = isMoving ? 5 : 3;
        const steamRate = isMoving ? 1.55 : 0.85;
        for (let s = 0; s < puffCount; s++) {
          const phase = (animTime * steamRate + s / puffCount) % 1;
          ctx.beginPath();
          ctx.arc(
            p.x + (11 - phase * (isMoving ? 34 : 20)) * z,
            p.y - (22 + phase * 26) * z,
            (4 + phase * 8.5) * z,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = 'rgba(252, 250, 246, ' + (0.72 * (1 - phase)).toFixed(2) + ')';
          ctx.fill();
        }
      } else {
        // Coupling bar to next car
        ctx.strokeStyle = '#536064';
        ctx.lineWidth = 2 * z;
        ctx.beginPath();
        ctx.moveTo(p.x + 14 * z, p.y + 4 * z);
        ctx.lineTo(p.x + 22 * z, p.y + 8 * z);
        ctx.stroke();

        // Vintage British cream & green/gold cargo carriage
        const bodyTop = isCarnival ? '#EFE4C3' : '#FAF6EC';
        const bodyL = isCarnival ? '#D4AF37' : '#4E755F';
        const bodyR = isCarnival ? '#A7841E' : '#395948';
        drawIsoBox(p.x, p.y + 4 * z, 38 * z, 19 * z, 13 * z, bodyTop, bodyL, bodyR);

        // Champagne-gold side stripe
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.6 * z;
        ctx.beginPath();
        ctx.moveTo(p.x - 18 * z, p.y - 5 * z);
        ctx.lineTo(p.x, p.y + 4 * z);
        ctx.lineTo(p.x + 18 * z, p.y - 5 * z);
        ctx.stroke();

        // Show loaded golden tea crate sitting inside carriage if that crate is filled!
        const crate = state.train.crates && state.train.crates[i - 1];
        if (crate && crate.loaded) {
          drawIsoBox(p.x, p.y - 8 * z, 18 * z, 9 * z, 8 * z, '#E8C96A', '#C87D65', '#A55E49');
        }
      }
    }
  }

  function drawPineTree(x, y, z) {
    const pineImg = EGV.ASSETS.getNatureImage('pine-tree');
    // Soft two-layer grounded shadow (directional cast + tight trunk contact AO)
    ctx.fillStyle = 'rgba(30, 44, 34, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x + 4 * z, y + 3.5 * z, 18 * z, 7.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(24, 36, 28, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x + 1 * z, y + 2.5 * z, 11 * z, 4.6 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pineImg) {
      const tw = 44 * z;
      const th = tw * (pineImg.naturalHeight / pineImg.naturalWidth);
      ctx.drawImage(pineImg, x - tw * 0.5, y + 4.5 * z - th, tw, th);
      return;
    }

    ctx.fillStyle = '#735C4B';
    ctx.fillRect(x - 2.2 * z, y - 6 * z, 4.4 * z, 8 * z);

    // Sculpted layered Morandi British pine foliage (left sunlit / right shaded)
    const layers = [
      { dy: -7, r: 13, c: '#4E6E57', hi: '#64876D' },
      { dy: -15, r: 10.5, c: '#5B7E64', hi: '#74987D' },
      { dy: -22, r: 7.5, c: '#6B8F74', hi: '#87AA90' },
    ];
    layers.forEach(function (l) {
      ctx.beginPath();
      ctx.moveTo(x, y + (l.dy - l.r * 1.15) * z);
      ctx.lineTo(x + l.r * z, y + l.dy * z);
      ctx.lineTo(x - l.r * z, y + l.dy * z);
      ctx.closePath();
      ctx.fillStyle = l.c;
      ctx.fill();
      // Left sunlit facet
      ctx.beginPath();
      ctx.moveTo(x, y + (l.dy - l.r * 1.15) * z);
      ctx.lineTo(x - l.r * z, y + l.dy * z);
      ctx.lineTo(x, y + (l.dy + 1.5) * z);
      ctx.closePath();
      ctx.fillStyle = l.hi;
      ctx.fill();
    });
  }

  function drawClippedDiamondTile(cx, cy, w, h, img) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
    ctx.lineTo(cx, cy + h);
    ctx.lineTo(cx - w * 0.5, cy + h * 0.5);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, cx - w * 0.52, cy - h * 0.04, w * 1.04, h * 1.08);
    ctx.restore();
  }

  function isPointVisible(sx, sy, pad) {
    return sx >= -pad && sx <= width + pad && sy >= -pad && sy <= height + pad;
  }

  function drawGroundGrid(state) {
    const z = camera.zoom;
    const w = TILE_W * z;
    const h = TILE_H * z;
    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
    const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
    const vis = getVisibleGridBounds(2);
    const grassTex = EGV.ASSETS.getTerrainImage('grass-tile');
    const riverTex = EGV.ASSETS.getTerrainImage('river-tile');
    const cullPad = TILE_W * 1.5 * z;

    for (let gy = Math.max(4, vis.minY); gy <= vis.maxY; gy++) {
      for (let gx = vis.minX; gx <= vis.maxX; gx++) {
        const pt = gridToScreen(gx, gy);
        if (!isPointVisible(pt.x, pt.y + h * 0.5, cullPad)) continue;
        const inPlayable = gx >= 0 && gx < gw && gy >= 4 && gy < gh;

        // #1: Endless Full-Screen Textured Meadow & South-East Creek (ZERO empty corner triangles!)
        if (!inPlayable) {
          if (gx === EGV.DATA.RIVER_X && gy >= gh) {
            if (riverTex) {
              drawClippedDiamondTile(pt.x, pt.y, w + 1.4, h + 1.4, riverTex);
            } else {
              drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, '#6EBABA', null);
            }
            drawSoftRiverShimmer(pt.x, pt.y, w, h, z, gy);
          } else {
            const outerDist = Math.max(0, -gx, gx - (gw - 1), gy - (gh - 1));
            if (grassTex) {
              drawClippedDiamondTile(pt.x, pt.y, w + 1.4, h + 1.4, grassTex);
              const veil = Math.min(0.18, 0.04 + outerDist * 0.016);
              drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, 'rgba(38, 64, 46, ' + veil.toFixed(3) + ')', null);
            } else {
              const wildGrass = (gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82';
              drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, wildGrass, null);
            }
          }
          continue;
        }

        const unlocked = EGV.STATE.isTileUnlocked(state, gx, gy);

        if (EGV.STATE.isRiverTile(gx, gy)) {
          if (riverTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, riverTex);
          } else {
            const wave = Math.sin(animTime * 2.2 + gy * 0.85) * 0.5 + 0.5;
            const waterFill = wave > 0.5 ? '#79C4C4' : '#6EBABA';
            drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, waterFill, 'rgba(255,255,255,0.22)', 0.8);
          }
          drawSoftRiverShimmer(pt.x, pt.y, w, h, z, gy);
        } else if (EGV.STATE.isBridgeTile(gx, gy)) {
          if (riverTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, riverTex);
          } else {
            drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, '#6EBABA', null);
          }
          drawSoftRiverShimmer(pt.x, pt.y, w, h, z, gy + 0.5);

          // 3D bridge sprite itself is drawn in drawRiverBridges() right after cobblestone-path so neither end is ever clipped!
        } else if (unlocked) {
          if (grassTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, grassTex);
            if ((gx + gy) % 2 === 1) {
              drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, 'rgba(47, 74, 54, 0.045)', 'rgba(250, 248, 245, 0.1)', 0.5);
            }
          } else {
            const isAlt = (gx + gy) % 2 === 0;
            const grass = isAlt ? '#9AB69F' : '#91AE96';
            drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, grass, 'rgba(250, 248, 245, 0.15)', 0.7);
          }
        } else {
          // Locked wild British woodland meadow — continuous grass-tile.png with soft natural forest shade (ZERO grey boxes!)
          if (grassTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, grassTex);
            drawDiamond(pt.x, pt.y, w + 0.9, h + 0.9, 'rgba(30, 54, 36, 0.14)', null);
          } else {
            const wildGrass = (gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82';
            drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, wildGrass, null);
          }
        }
      }
    }
  }

  function drawSingleRiverBridge(rx, by, z) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    const bridgeImg = EGV.ASSETS.getTerrainImage('stone-bridge');
    const pt = gridToScreen(rx, by);
    if (bridgeImg) {
      // Soft grounded water shadow beneath the arched bridge span
      drawDiamond(pt.x + 1.5 * z, pt.y + 3 * z, w * 0.96, h * 0.92, 'rgba(20, 44, 50, 0.32)', null);
      // Exact arch-base calibration (measured on 512x377 new stone-bridge.png: left inner arch foot = 21.5%, right = 53.0% -> span = 31.5% of bw, arch mid = 37.25% X, 71.5% Y)
      const tFb = (global.EGV_TUNING && global.EGV_TUNING.footbridge) || {};
      const fbScale = tFb.widthScale != null ? tFb.widthScale : 1.0;
      const fbOffX = (tFb.offX != null ? tFb.offX : 0) * z;
      const fbOffY = (tFb.offY != null ? tFb.offY : 0) * z;
      const bankL = gridToScreen(rx, by + 1);
      const bankR = gridToScreen(rx + 1, by + 1);
      const bankMidX = (bankL.x + bankR.x) * 0.5;
      const bankMidY = (bankL.y + bankR.y) * 0.5;
      const bw = ((TILE_W * 0.52 * z) / 0.315) * fbScale;
      const bh = bw * (bridgeImg.naturalHeight / bridgeImg.naturalWidth);
      ctx.drawImage(bridgeImg, bankMidX - bw * 0.3725 + fbOffX, bankMidY - bh * 0.715 + fbOffY, bw, bh);
    } else {
      const deckLift = 5.5 * z;
      drawDiamond(pt.x + 2 * z, pt.y + 3 * z, w * 0.98, h * 0.94, 'rgba(22, 46, 52, 0.40)', null);
      drawDiamond(pt.x, pt.y - deckLift, w * 0.98, h * 0.98, '#D2B998', '#A69072', 1.1 * z);
    }
  }

  function drawWoodenFenceSegment(x1, y1, x2, y2, z) {
    ctx.save();
    // Soft ground contact shadow along fence line
    ctx.strokeStyle = 'rgba(26, 40, 28, 0.22)';
    ctx.lineWidth = 2.6 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 + 1.2 * z, y1 + 1.2 * z);
    ctx.lineTo(x2 + 1.2 * z, y2 + 1.2 * z);
    ctx.stroke();

    // Two horizontal British cream-white wooden rails (shaded underside + sunlit top)
    [4.2, 8.2].forEach(function (rh) {
      ctx.strokeStyle = '#C9BDA6';
      ctx.lineWidth = 2.1 * z;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh * z + 0.9 * z);
      ctx.lineTo(x2, y2 - rh * z + 0.9 * z);
      ctx.stroke();

      ctx.strokeStyle = '#FAF5E8';
      ctx.lineWidth = 1.65 * z;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh * z);
      ctx.lineTo(x2, y2 - rh * z);
      ctx.stroke();
    });

    // Three vertical cream-white fence posts (endpoints + midpoint)
    const posts = [0, 0.5, 1];
    for (let i = 0; i < posts.length; i++) {
      const t = posts[i];
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      // Post shaded side
      ctx.fillStyle = '#CFC3AC';
      ctx.fillRect(px - 1.1 * z, py - 10.5 * z, 2.6 * z, 10.5 * z);
      // Post sunlit face
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(px - 1.3 * z, py - 10.5 * z, 1.5 * z, 10.5 * z);
      // Warm cap finial
      ctx.fillStyle = '#E5DAC4';
      ctx.fillRect(px - 1.5 * z, py - 11.4 * z, 3.0 * z, 1.2 * z);
    }
    ctx.restore();
  }

  function collectEstateBoundaryFences(state, elevated) {
    const gw = EGV.DATA.GRID_W || EGV.DATA.GRID_SIZE;
    const gh = EGV.DATA.GRID_H || EGV.DATA.GRID_SIZE;
    const z = camera.zoom;
    const cullPad = TILE_W * 1.6 * z;

    for (let gy = 4; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        if (!EGV.STATE.isTileUnlocked(state, gx, gy)) continue;
        if (EGV.STATE.isRiverTile(gx, gy) || EGV.STATE.isBridgeTile(gx, gy)) continue;

        const pt = gridToScreen(gx, gy);
        if (!isPointVisible(pt.x, pt.y, cullPad)) continue;

        // Check 4 neighbors: whenever a playable dry neighbor is LOCKED, place a cream-white fence along the shared edge!
        const edges = [
          // West neighbor (gx - 1, gy): shared edge is (gx, gy) -> (gx, gy + 1)
          { nx: gx - 1, ny: gy, a: [gx, gy], b: [gx, gy + 1], d: gx + gy - 0.12 },
          // East neighbor (gx + 1, gy): shared edge is (gx + 1, gy) -> (gx + 1, gy + 1)
          { nx: gx + 1, ny: gy, a: [gx + 1, gy], b: [gx + 1, gy + 1], d: gx + gy + 0.88 },
          // North neighbor (gx, gy - 1): shared edge is (gx, gy) -> (gx + 1, gy)
          { nx: gx, ny: gy - 1, a: [gx, gy], b: [gx + 1, gy], d: gx + gy - 0.12 },
          // South neighbor (gx, gy + 1): shared edge is (gx, gy + 1) -> (gx + 1, gy + 1)
          { nx: gx, ny: gy + 1, a: [gx, gy + 1], b: [gx + 1, gy + 1], d: gx + gy + 0.88 },
        ];
        for (let e = 0; e < edges.length; e++) {
          const ed = edges[e];
          if (ed.nx < 0 || ed.nx >= gw || ed.ny < 4 || ed.ny >= gh) continue;
          if (EGV.STATE.isRiverTile(ed.nx, ed.ny) || EGV.STATE.isBridgeTile(ed.nx, ed.ny)) continue;
          if (!EGV.STATE.isTileUnlocked(state, ed.nx, ed.ny)) {
            elevated.push({
              kind: 'fence',
              a: ed.a,
              b: ed.b,
              depth: ed.d,
            });
          }
        }
      }
    }
  }

  function drawDeedSignpost(gx, gy, zone, isHovered, z) {
    const pt = gridToScreen(gx, gy);
    const lift = isHovered ? 3.5 * z : 0;
    const bob = isHovered ? Math.sin(animTime * 5) * 1.5 * z : 0;
    const baseY = pt.y + TILE_H * 0.55 * z;

    ctx.save();
    // Soft grounded shadow
    ctx.fillStyle = 'rgba(26, 38, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(pt.x + 2 * z, baseY + 1 * z, 11 * z, 4.8 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle golden hover aura
    if (isHovered) {
      ctx.fillStyle = 'rgba(212, 175, 55, 0.24)';
      ctx.beginPath();
      ctx.arc(pt.x, baseY - 22 * z - lift, 22 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    const signImg = EGV.ASSETS && EGV.ASSETS.getTerrainImage ? EGV.ASSETS.getTerrainImage('deed-signpost') : null;
    if (signImg) {
      const sh = 46 * z;
      const sw = sh * (signImg.naturalWidth / signImg.naturalHeight);
      ctx.drawImage(signImg, pt.x - sw * 0.5, baseY + 2.5 * z - sh - lift + bob, sw, sh);
      ctx.restore();
      return;
    }

    // Weathered oak vertical post
    ctx.fillStyle = '#6B4F37';
    ctx.fillRect(pt.x - 2.2 * z, baseY - 22 * z - lift + bob, 4.4 * z, 22 * z);
    ctx.fillStyle = '#8A6A4E';
    ctx.fillRect(pt.x - 2.2 * z, baseY - 22 * z - lift + bob, 1.8 * z, 22 * z);

    // Tiny grass tuft hugging signpost base
    ctx.fillStyle = '#6A8B70';
    ctx.beginPath();
    ctx.arc(pt.x - 3.2 * z, baseY, 2.5 * z, 0, Math.PI * 2);
    ctx.arc(pt.x + 3.4 * z, baseY + 0.5 * z, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();

    // Miniature framed wooden deed signboard
    const bw = 28 * z;
    const bh = 20 * z;
    const bx = pt.x - bw * 0.5;
    const by = baseY - 34 * z - lift + bob;

    // Outer walnut frame
    ctx.fillStyle = '#75563B';
    roundRect(bx - 1.5 * z, by - 1.5 * z, bw + 3 * z, bh + 3 * z, 5 * z);
    ctx.fill();

    // Cream parchment signboard face
    ctx.fillStyle = isHovered ? '#FFFDF5' : '#FAF3E1';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.4 * z;
    roundRect(bx, by, bw, bh, 4 * z);
    ctx.fill();
    ctx.stroke();

    // Miniature golden deed scroll + wax seal emblem inside the sign (clean iconic visual, zero text clutter!)
    ctx.fillStyle = '#EBD7A0';
    ctx.strokeStyle = '#A88226';
    ctx.lineWidth = 1.1 * z;
    roundRect(pt.x - 6.5 * z, by + 4 * z, 13 * z, 12 * z, 2 * z);
    ctx.fill();
    ctx.stroke();
    // Scroll lines
    ctx.strokeStyle = '#9C7830';
    ctx.lineWidth = 1 * z;
    ctx.beginPath();
    ctx.moveTo(pt.x - 3.8 * z, by + 7.8 * z);
    ctx.lineTo(pt.x + 3.8 * z, by + 7.8 * z);
    ctx.moveTo(pt.x - 3.8 * z, by + 10.8 * z);
    ctx.lineTo(pt.x + 2.2 * z, by + 10.8 * z);
    ctx.stroke();
    // Terracotta royal wax seal dot
    ctx.fillStyle = '#C87D65';
    ctx.beginPath();
    ctx.arc(pt.x + 3.6 * z, by + 13.2 * z, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function collectLockedZoneProps(state, interaction, elevated) {
    const z = camera.zoom;
    const hoveredId = interaction && interaction.hoveredZone ? interaction.hoveredZone.id : null;
    const cullPad = TILE_W * 2.2 * z;

    EGV.DATA.EXPANSION_ZONES.forEach(function (zone) {
      if (state.unlockedZones.indexOf(zone.id) !== -1) return;
      const isHovered = hoveredId === zone.id;

      const cx = (zone.minX + zone.maxX + 1) * 0.5;
      const cy = (zone.minY + zone.maxY + 1) * 0.5;
      const centerPt = gridToScreen(cx, cy);
      const signGx = Math.floor(cx);
      const signGy = Math.floor(cy);

      // Subtle dashed golden boundary + unlock details ONLY when hovered!
      if (isHovered) {
        const vTop = gridToScreen(zone.minX, zone.minY);
        const vRight = gridToScreen(zone.maxX + 1, zone.minY);
        const vBot = gridToScreen(zone.maxX + 1, zone.maxY + 1);
        const vLeft = gridToScreen(zone.minX, zone.maxY + 1);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(vTop.x, vTop.y);
        ctx.lineTo(vRight.x, vRight.y);
        ctx.lineTo(vBot.x, vBot.y);
        ctx.lineTo(vLeft.x, vLeft.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(212, 175, 55, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.92)';
        ctx.lineWidth = 2.2 * z;
        ctx.setLineDash([6 * z, 4 * z]);
        ctx.stroke();
        ctx.restore();

        deferredTags.push({
          x: centerPt.x,
          y: centerPt.y - 44 * z,
          label: zone.name + ' · ' + zone.coins + '幣 + ' + zone.deeds + '契約',
          accent: '#D4AF37',
        });
      }

      // Clickable hitbox centered on the zone's persistent deed signpost
      hitRegions.zones.push({ zone: zone, x: centerPt.x, y: centerPt.y - 10 * z, r: Math.max(40, 52 * z) });

      // Push persistent miniature wooden deed signpost into global depth sort
      elevated.push({
        kind: 'signpost',
        gx: signGx,
        gy: signGy,
        zone: zone,
        isHovered: isHovered,
        depth: signGx + signGy + 0.35,
      });

      // Deterministic themed wild 3D British woodland trees & bushes (100% cloud-free!)
      for (let gy = zone.minY; gy <= zone.maxY; gy++) {
        for (let gx = zone.minX; gx <= zone.maxX; gx++) {
          if (EGV.STATE.isRiverTile(gx, gy) || EGV.STATE.isBridgeTile(gx, gy)) continue;
          // Keep east bridge exit clear so woodland pines never block the footbridge landing
          if (gx === EGV.DATA.RIVER_X + 1 && (gy === 9 || gy === 10)) continue;
          // Keep a clean little forest clearing around & directly in front of the central deed signpost so it's 100% readable!
          if (gx >= signGx && gx <= signGx + 1 && gy >= signGy && gy <= signGy + 1) continue;

          const hVal = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
          const rnd = hVal - Math.floor(hVal);
          // Balanced breathable woodland density (~34% populated -> generous green grass breathing room!)
          if (rnd > 0.34) continue;

          const p = gridToScreen(gx, gy);
          if (!isPointVisible(p.x, p.y, cullPad)) continue;

          const hVal2 = Math.sin(gx * 269.5 + gy * 183.3) * 43758.5453;
          const rnd2 = hVal2 - Math.floor(hVal2);

          let propType = 'oak-tree';
          if (zone.id === 'zone-nw') {
            propType = rnd2 < 0.32 ? 'blossom-tree' : (rnd2 < 0.62 ? 'oak-tree' : (rnd2 < 0.82 ? 'woodland-bush' : 'wildflower-meadow'));
          } else if (zone.id === 'zone-sw') {
            propType = rnd2 < 0.38 ? 'forest-cluster' : (rnd2 < 0.68 ? 'oak-tree' : (rnd2 < 0.86 ? 'woodland-bush' : 'wildflower-meadow'));
          } else if (zone.id === 'zone-ne') {
            propType = rnd2 < 0.24 ? 'blossom-tree' : (rnd2 < 0.64 ? 'oak-tree' : (rnd2 < 0.84 ? 'woodland-bush' : 'wildflower-meadow'));
          } else {
            propType = rnd2 < 0.34 ? 'forest-cluster' : (rnd2 < 0.64 ? 'oak-tree' : (rnd2 < 0.84 ? 'woodland-bush' : 'wildflower-meadow'));
          }

          elevated.push({
            kind: 'wild-prop',
            propType: propType,
            gx: gx,
            gy: gy,
            scale: 0.86 + (rnd / 0.34) * 0.22,
            depth: gx + gy + 0.1,
          });
        }
      }
    });
  }

  function drawVipBalloon(state) {
    hitRegions.vipBalloon = null;
    if (!state.vip || !state.vip.active) return;
    const z = camera.zoom;
    const tVip = (global.EGV_TUNING && global.EGV_TUNING.vip) || {};
    const anchor = gridToScreen(tVip.gx != null ? tVip.gx : 2.5, tVip.gy != null ? tVip.gy : 7.6);
    const bob = Math.sin(animTime * 2.1) * 9 * z;
    const bx = anchor.x;
    const by = anchor.y - 54 * z + bob;

    // Ground drop shadow (shrinks subtly as balloon bobs higher)
    const shadowScale = 1 - Math.sin(animTime * 2.1) * 0.08;
    ctx.fillStyle = 'rgba(34, 46, 38, 0.17)';
    ctx.beginPath();
    ctx.ellipse(anchor.x, anchor.y + 12 * z, 24 * shadowScale * z, 11 * shadowScale * z, 0, 0, Math.PI * 2);
    ctx.fill();

    const balloonImg = EGV.ASSETS.getBuildingImage('vip-balloon');
    if (balloonImg) {
      const bh = (tVip.height != null ? tVip.height : 118) * z;
      const bw = bh * (balloonImg.naturalWidth / balloonImg.naturalHeight);
      const sway = Math.sin(animTime * 1.15) * 0.032;
      ctx.save();
      ctx.translate(bx, by + 12 * z);
      ctx.rotate(sway);
      ctx.drawImage(balloonImg, -bw * 0.5, -bh * 0.62, bw, bh);
      ctx.restore();

      const rem = Math.max(0, Math.ceil(state.vip.timeLeft));
      deferredTags.push({
        x: bx,
        y: by - bh * 0.56,
        label: '皇家 VIP 熱氣球 · ' + rem + 's',
        accent: '#D4AF37',
        iconKind: 'vip',
      });
      hitRegions.vipBalloon = { x: bx, y: by - 4 * z, r: Math.max(38, 46 * z) };
      return;
    }

    // Ropes & wicker basket
    ctx.strokeStyle = '#8C6E52';
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.moveTo(bx - 7 * z, by + 22 * z);
    ctx.lineTo(bx - 5 * z, by + 35 * z);
    ctx.moveTo(bx + 7 * z, by + 22 * z);
    ctx.lineTo(bx + 5 * z, by + 35 * z);
    ctx.stroke();

    drawIsoBox(bx, by + 44 * z, 16 * z, 8 * z, 9 * z, '#D7B385', '#B98D5A', '#9A7243');

    // Striped Royal Morandi Balloon Envelope
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, 26 * z, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF8F5';
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2 * z;
    ctx.stroke();

    ctx.clip();
    // Aqua & Gold vertical stripes
    ctx.fillStyle = '#66CCCC';
    ctx.fillRect(bx - 28 * z, by - 28 * z, 14 * z, 56 * z);
    ctx.fillRect(bx + 14 * z, by - 28 * z, 14 * z, 56 * z);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(bx - 5 * z, by - 28 * z, 10 * z, 56 * z);
    // Warm sunlit left-top gloss
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(bx - 9 * z, by - 9 * z, 13 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const rem = Math.max(0, Math.ceil(state.vip.timeLeft));
    deferredTags.push({
      x: bx,
      y: by - 36 * z,
      label: '皇家 VIP 熱氣球 · ' + rem + 's',
      accent: '#D4AF37',
      iconKind: 'vip',
    });
    hitRegions.vipBalloon = { x: bx, y: by, r: Math.max(36, 40 * z) };
  }

  function drawJuiceParticles() {
    if (!EGV.JUICE) return;
    const list = EGV.JUICE.getParticles();
    if (!list.length) return;
    const z = camera.zoom;
    ctx.save();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const base = gridToScreen(p.gx, p.gy);
      const alpha = Math.max(0, 1 - p.age / p.life);
      const px = base.x + p.ox * z;
      const py = base.y + p.oy * z;
      const sz = p.size * z;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'heart') {
        ctx.save();
        ctx.translate(px, py);
        ctx.beginPath();
        ctx.moveTo(0, sz * 0.35);
        ctx.bezierCurveTo(-sz * 0.95, -sz * 0.35, -sz * 0.55, -sz * 1.15, 0, -sz * 0.45);
        ctx.bezierCurveTo(sz * 0.55, -sz * 1.15, sz * 0.95, -sz * 0.35, 0, sz * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 252, 248, 0.55)';
        ctx.beginPath();
        ctx.arc(-sz * 0.28, -sz * 0.38, sz * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'star4') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.age * 2.4 + (p.swayPhase || 0));
        ctx.beginPath();
        const inner = sz * 0.28;
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? sz : inner;
          const a = (Math.PI * k) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'dust') {
        const g = ctx.createRadialGradient(px, py, 0, px, py, sz);
        g.addColorStop(0, 'rgba(' + p.color + ', ' + (0.34 * alpha).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + p.color + ', 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFloatingTag(x, y, label, accentColor, iconKind, hasAlert) {
    const tTag = (global.EGV_TUNING && global.EGV_TUNING.tags) || {};
    const tagSc = tTag.scale != null ? tTag.scale : 1.0;
    ctx.save();
    if (tagSc !== 1.0) {
      ctx.translate(x, y);
      ctx.scale(tagSc, tagSc);
      ctx.translate(-x, -y);
    }
    ctx.font = '700 ' + Math.max(9.5, Math.round(10.5 * Math.min(camera.zoom, 1.1))) + 'px "PingFang TC", "Noto Sans TC", sans-serif';
    const hasIcon = iconKind === 'train' || iconKind === 'truck' || iconKind === 'vip';
    const padX = hasIcon ? 10 : 9;
    const iconW = hasIcon ? 14 : 0;
    const textW = ctx.measureText(label).width;
    const boxW = textW + padX * 2 + iconW;
    const boxH = hasIcon ? 23 : 20;
    const rx = x - boxW * 0.5;
    const ry = y - boxH * 0.5;

    if (hasIcon) {
      const signImg = EGV.ASSETS && EGV.ASSETS.getUiIconImage ? EGV.ASSETS.getUiIconImage('sign-ribbon') : null;
      if (signImg) {
        const sw = Math.max(textW + 58, 108);
        const sh = Math.max(boxH + 10, 32);
        ctx.drawImage(signImg, x - sw * 0.5, y - sh * 0.5, sw, sh);
        ctx.fillStyle = '#3B2B18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + 0.5);
        ctx.restore();
        return;
      }
    }

    // #2: Royal Cream Parchment double-gold-bordered nameplate matching the estate theme
    ctx.shadowColor = 'rgba(54, 42, 22, 0.22)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;

    const grad = ctx.createLinearGradient(x, ry, x, ry + boxH);
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(1, '#F3E8D2');

    ctx.fillStyle = grad;
    ctx.strokeStyle = hasIcon ? '#D4AF37' : (accentColor || '#D4AF37');
    ctx.lineWidth = 1.4;
    roundRect(rx, ry, boxW, boxH, boxH * 0.5);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
    ctx.lineWidth = 0.8;
    roundRect(rx + 2, ry + 2, boxW - 4, boxH - 4, (boxH - 4) * 0.5);
    ctx.stroke();

    if (hasIcon) {
      const ix = rx + 12.5;
      ctx.fillStyle = accentColor || '#45A9A9';
      if (iconKind === 'train') {
        roundRect(ix - 5, y - 3.5, 9.5, 6.2, 1.8);
        ctx.fill();
        ctx.fillStyle = '#D4AF37';
        ctx.fillRect(ix + 1.5, y - 6, 2.2, 3);
      } else {
        roundRect(ix - 5.5, y - 3.2, 7.2, 5.6, 1.4);
        ctx.fill();
        roundRect(ix + 1.5, y - 1.6, 3.8, 4.0, 1.2);
        ctx.fill();
      }
      if (hasAlert) {
        const pulse = 0.6 + 0.4 * Math.sin(animTime * 4.2);
        ctx.fillStyle = 'rgba(212, 175, 55, ' + pulse.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(rx + boxW - 4, ry + 3, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = '#3B3022';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + iconW * 0.45, y + 0.5);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawFarmland(b, pt, z) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    // 3D miniature tilled fertile garden soil tile (fallback to flat diamond if unavailable)
    const farmTex = EGV.ASSETS.getTerrainImage('farmland-tile');
    if (farmTex) {
      // Subtle grounded rim shadow so the timber-framed soil bed hugs the grass seamlessly
      drawDiamond(pt.x + 1.2 * z, pt.y + 1.6 * z, w * 0.96, h * 0.96, 'rgba(34, 46, 30, 0.22)', null);
      ctx.drawImage(farmTex, pt.x - w * 0.49, pt.y + h * 0.01, w * 0.98, h * 0.98);
    } else {
      drawDiamond(pt.x, pt.y + 1 * z, w * 0.9, h * 0.9, '#91765D', '#735B46', 1.2 * z);
      ctx.strokeStyle = 'rgba(92, 70, 52, 0.45)';
      ctx.lineWidth = 1.2 * z;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(pt.x - w * 0.2 + i * 7 * z, pt.y + h * 0.42 + i * 3.5 * z);
        ctx.lineTo(pt.x + w * 0.16 + i * 7 * z, pt.y + h * 0.62 + i * 3.5 * z);
        ctx.stroke();
      }
    }

    if (!b.cropId) return;

    const crop = EGV.DATA.CROPS[b.cropId];
    if (!crop) return;
    const ratio = Math.min(1, b.growElapsed / crop.growTime);
    const ripe = ratio >= 1;
    const sway = Math.sin(animTime * 2.8 + b.gx * 1.3 + b.gy) * (ripe ? 2.2 : 0.9) * z;

    // #9: Removed harsh yellow diamond border! Ripe crops now float a delicate 3D crop icon medallion above the plant.

    // Use 3D crop PNG sprite if registered in manifest (scales smoothly from sprout to ripe with grounded shadow!)
    const cropImg = EGV.ASSETS.getCropImage(b.cropId);
    if (cropImg) {
      const sc = 0.42 + ratio * 0.48;
      const cw = TILE_W * 0.72 * sc * z;
      const ch = cw * (cropImg.naturalHeight / cropImg.naturalWidth);
      const rootX = pt.x;
      const rootY = pt.y + h * 0.66;

      // Soft soil-contact grounded shadow beneath the plant
      ctx.fillStyle = 'rgba(42, 32, 22, 0.24)';
      ctx.beginPath();
      ctx.ellipse(rootX + 1.2 * z, rootY + 0.8 * z, cw * 0.38, cw * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle breeze sway anchored at the plant's root base
      const rot = Math.sin(animTime * 2.6 + b.gx * 1.3 + b.gy) * (ripe ? 0.032 : 0.014);
      ctx.save();
      ctx.translate(rootX, rootY);
      ctx.rotate(rot);
      ctx.drawImage(cropImg, -cw * 0.5, -ch + 2.5 * z, cw, ch);
      ctx.restore();
    } else {
      // Draw 5 neat botanical tufts across the plot
      const offsets = [
        [-10, 0.42], [0, 0.34], [10, 0.42], [-4, 0.58], [6, 0.56],
      ];
      const scale = 0.35 + ratio * 0.72;
      offsets.forEach(function (o, idx) {
        const px = pt.x + o[0] * z;
        const py = pt.y + h * o[1];

        if (b.cropId === 'golden-wheat') {
          ctx.strokeStyle = ratio > 0.65 ? crop.color : '#7A9A82';
          ctx.lineWidth = 2.1 * z;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + sway, py - 12 * scale * z);
          ctx.stroke();
          if (ratio > 0.55) {
            ctx.fillStyle = ripe ? '#E8C55A' : crop.color;
            ctx.beginPath();
            ctx.ellipse(px + sway, py - 13 * scale * z, 2.5 * z, 4.2 * z, 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = crop.accent;
          ctx.beginPath();
          ctx.arc(px + sway * 0.4, py - 4 * scale * z, 5.5 * scale * z, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = crop.color;
          ctx.beginPath();
          ctx.arc(px + sway * 0.6 - 1 * z, py - 6 * scale * z, 4.2 * scale * z, 0, Math.PI * 2);
          ctx.fill();

          if (ripe && idx % 2 === 0) {
            ctx.fillStyle = b.cropId === 'wild-strawberry'
              ? '#E05A5A'
              : (b.cropId === 'bergamot' ? '#E4DF68' : (b.cropId === 'lavender-chamomile' ? '#CFC3E8' : '#FAF8F5'));
            ctx.beginPath();
            ctx.arc(px + sway, py - 8 * scale * z, 2.2 * z, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }

    // #9: Floating delicate 3D crop harvest badge above ripe plants (zero harsh yellow boxes!)
    if (ripe && cropImg) {
      const tBub = (global.EGV_TUNING && global.EGV_TUNING.bubbles) || {};
      const bob = Math.sin(animTime * 3.4 + b.gx * 1.1 + b.gy * 0.7) * 2.2 * z;
      const bx = pt.x;
      const by = pt.y - (tBub.cropBubbleOffY != null ? tBub.cropBubbleOffY : 10) * z + bob;
      const r = (tBub.cropBubbleSize != null ? tBub.cropBubbleSize : 10.2) * z;
      ctx.save();
      ctx.shadowColor = 'rgba(72, 54, 24, 0.22)';
      ctx.shadowBlur = 4 * z;
      ctx.shadowOffsetY = 1.5 * z;
      ctx.fillStyle = 'rgba(255, 253, 247, 0.92)';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = Math.max(1.0, 1.3 * z);
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      const iconDim = r * 1.52;
      ctx.drawImage(cropImg, bx - iconDim * 0.5, by - iconDim * 0.5, iconDim, iconDim);
      ctx.restore();
    }

    // Subtle growth progress bar while growing
    if (!ripe) {
      const barW = 28 * z;
      const barH = 3.5 * z;
      const bx = pt.x - barW * 0.5;
      const by = pt.y + h * 0.78;
      ctx.fillStyle = 'rgba(47, 58, 61, 0.25)';
      roundRect(bx, by, barW, barH, 2);
      ctx.fill();
      ctx.fillStyle = '#66CCCC';
      roundRect(bx, by, barW * ratio, barH, 2);
      ctx.fill();
    }
  }

  // 16-state pre-baked offscreen cache for Terrain Splatting high-frequency grass-blade alpha masks
  // Uses pure procedural ImageData + destination-out compositing (100% CORS-safe on file:// and GitHub Pages, zero per-frame cost!)
  const cobSplatCache = {};
  let cobSplatTexRef = null;

  // Offscreen pre-baked NW Railway Tunnel with natural grass-blade Terrain Splatting along the two bottom ground edges ONLY
  let tunnelMaskedCache = null;
  let tunnelTexRef = null;

  function getTunnelGrassMasked(tunnelImg) {
    if (tunnelTexRef === tunnelImg && tunnelMaskedCache) return tunnelMaskedCache;
    if (typeof document === 'undefined') return tunnelImg;

    const W = 512;
    const H = Math.round(512 * (tunnelImg.naturalHeight / tunnelImg.naturalWidth));

    const fullCan = document.createElement('canvas');
    fullCan.width = W;
    fullCan.height = H;
    const fctx = fullCan.getContext('2d');
    fctx.drawImage(tunnelImg, 0, 0, W, H);

    const maskCan = document.createElement('canvas');
    maskCan.width = W;
    maskCan.height = H;
    const mctx = maskCan.getContext('2d');
    const imgData = mctx.createImageData(W, H);
    const data = imgData.data;

    // Exact bottom ground edges of railway-tunnel.png (512x310):
    //   Left edge:  (5, 172) -> (254, 296)  (slope +0.498)
    //   Right edge: (254, 296) -> (506, 171) (slope -0.496)
    const lx0 = 5, ly0 = H * (172 / 310);
    const bx0 = W * (254 / 512), by0 = H * (296 / 310);
    const rx0 = W * (506 / 512), ry0 = H * (171 / 310);

    function grassBladeKeep(distPx, along, seed, isLeft) {
      // Bottom-left shaded hillside edge uses a wider 12%-14% (~46px) erosion band + richer high-frequency grass-blade noise!
      const band = isLeft ? 46 : 26;
      if (distPx >= band) return 1;
      const low = isLeft
        ? (10.5 + 8.5 * (0.5 + 0.5 * Math.sin(along * 12.3 + seed)) +
           4.2 * (0.5 + 0.5 * Math.sin(along * 27.7 + seed * 1.9)))
        : (5.5 + 4.8 * (0.5 + 0.5 * Math.sin(along * 13.7 + seed)) +
           2.4 * (0.5 + 0.5 * Math.sin(along * 29.1 + seed * 1.9)));
      const bc = along * (isLeft ? 136.0 : 118.0) + distPx * 0.52;
      const b1 = Math.pow(0.5 + 0.5 * Math.sin(bc + seed * 3.7), 1.85);
      const b2 = Math.pow(0.5 + 0.5 * Math.sin(bc * 2.27 + seed * 7.1), 2.15);
      const b3 = Math.pow(0.5 + 0.5 * Math.sin(bc * 3.93 + seed * 2.3), 1.95);
      const blades = (b1 * 0.48 + b2 * 0.34 + b3 * 0.18) * (isLeft ? 19.5 : 11.5);
      const limit = low + blades;
      const soft = isLeft ? 4.2 : 3.0;
      if (distPx <= limit - soft) return 0;
      if (distPx >= limit + 2.6) return 1;
      const t = (distPx - (limit - soft)) / (soft + 2.6);
      return t * t * (3 - 2 * t);
    }

    for (let y = Math.floor(H * 0.40); y < H; y++) {
      for (let x = 0; x < W; x++) {
        let keep = 1;
        if (x <= bx0) {
          const t = (x - lx0) / Math.max(1, bx0 - lx0);
          const edgeY = ly0 + t * (by0 - ly0);
          const distUp = (edgeY - y) * 0.894;
          if (distUp < 46) keep *= grassBladeKeep(distUp, t, 1.7, true);
        } else {
          const t = (x - bx0) / Math.max(1, rx0 - bx0);
          const edgeY = by0 + t * (ry0 - by0);
          const distUp = (edgeY - y) * 0.894;
          if (distUp < 26) keep *= grassBladeKeep(distUp, t, 4.3, false);
        }
        if (keep < 0.999) {
          data[(y * W + x) * 4 + 3] = Math.round((1 - keep) * 255);
        }
      }
    }
    mctx.putImageData(imgData, 0, 0);
    fctx.globalCompositeOperation = 'destination-out';
    fctx.drawImage(maskCan, 0, 0);
    fctx.globalCompositeOperation = 'source-over';

    tunnelTexRef = tunnelImg;
    tunnelMaskedCache = fullCan;
    return tunnelMaskedCache;
  }

  function getCobblestoneMaskedTile(cobTex, mask4Bit) {
    if (cobSplatTexRef !== cobTex) {
      for (const k in cobSplatCache) delete cobSplatCache[k];
      cobSplatTexRef = cobTex;
    }
    if (cobSplatCache[mask4Bit]) return cobSplatCache[mask4Bit];
    if (typeof document === 'undefined') return cobTex;

    const S = 256;
    const tileCan = document.createElement('canvas');
    tileCan.width = S;
    tileCan.height = S;
    const tctx = tileCan.getContext('2d');
    tctx.drawImage(cobTex, 0, 0, S, S);

    // Build untainted procedural alpha-erosion mask (low-freq organic creep + high-freq 1–3px tilted grass-blade tips)
    const maskCan = document.createElement('canvas');
    maskCan.width = S;
    maskCan.height = S;
    const mctx = maskCan.getContext('2d');
    const imgData = mctx.createImageData(S, S);
    const data = imgData.data;

    const expNE = (mask4Bit & 1) === 0;
    const expSE = (mask4Bit & 2) === 0;
    const expSW = (mask4Bit & 4) === 0;
    const expNW = (mask4Bit & 8) === 0;

    function edgeKeep(d, along, seed) {
      if (d >= 0.19) return 1;
      // Low-frequency organic meadow creep (varies depth smoothly along the edge)
      const low = 0.042 + 0.036 * (0.5 + 0.5 * Math.sin(along * 11.3 + seed)) +
                  0.018 * (0.5 + 0.5 * Math.sin(along * 23.7 + seed * 2.1));
      // High-frequency fine 1–3px slightly tilted grass-blade tips invading the stone edge
      const bc = along * 76.0 + d * 22.0;
      const b1 = Math.pow(0.5 + 0.5 * Math.sin(bc + seed * 4.7), 1.8);
      const b2 = Math.pow(0.5 + 0.5 * Math.sin(bc * 2.17 + seed * 8.3), 2.2);
      const b3 = Math.pow(0.5 + 0.5 * Math.sin(bc * 3.71 + seed * 1.9), 2.0);
      const blades = (b1 * 0.48 + b2 * 0.34 + b3 * 0.18) * 0.072;
      const limit = low + blades;
      if (d <= limit - 0.022) return 0;
      if (d >= limit + 0.014) return 1;
      const t = (d - (limit - 0.022)) / 0.036;
      return t * t * (3 - 2 * t); // Smoothstep anti-aliased tip
    }

    for (let y = 0; y < S; y++) {
      const v = (y + 0.5) / S;
      const dv = (v - 0.5) / 0.463;
      for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S;
        const du = (u - 0.5) / 0.481;
        let keep = 1;
        if (expNE) {
          const d = (1 - du + dv) * 0.5;
          if (d < 0.19) keep *= edgeKeep(d, (du + dv + 1) * 0.5, 1.3);
        }
        if (expSE && keep > 0.01) {
          const d = (1 - du - dv) * 0.5;
          if (d < 0.19) keep *= edgeKeep(d, (du - dv + 1) * 0.5, 2.9);
        }
        if (expSW && keep > 0.01) {
          const d = (1 + du - dv) * 0.5;
          if (d < 0.19) keep *= edgeKeep(d, (-du - dv + 1) * 0.5, 4.7);
        }
        if (expNW && keep > 0.01) {
          const d = (1 + du + dv) * 0.5;
          if (d < 0.19) keep *= edgeKeep(d, (-du + dv + 1) * 0.5, 6.1);
        }
        if (keep < 0.999) {
          const idx = (y * S + x) * 4;
          data[idx + 3] = Math.round((1 - keep) * 255);
        }
      }
    }
    mctx.putImageData(imgData, 0, 0);

    tctx.save();
    tctx.globalCompositeOperation = 'destination-out';
    tctx.drawImage(maskCan, 0, 0);
    tctx.restore();

    cobSplatCache[mask4Bit] = tileCan;
    return tileCan;
  }

  function drawCobblestone(pt, z, gx, gy, cobSet) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    const cobTex = EGV.ASSETS.getTerrainImage('cobblestone-tile');
    if (cobTex) {
      if (!cobSet) {
        drawClippedDiamondTile(pt.x, pt.y, w + 0.8, h + 0.8, cobTex);
        return;
      }
      const mask =
        (cobSet[gx + ',' + (gy - 1)] ? 1 : 0) |
        (cobSet[(gx + 1) + ',' + gy] ? 2 : 0) |
        (cobSet[gx + ',' + (gy + 1)] ? 4 : 0) |
        (cobSet[(gx - 1) + ',' + gy] ? 8 : 0);

      if (mask === 15) {
        drawClippedDiamondTile(pt.x, pt.y, w + 0.8, h + 0.8, cobTex);
      } else {
        const maskedTile = getCobblestoneMaskedTile(cobTex, mask);
        drawClippedDiamondTile(pt.x, pt.y, w + 0.8, h + 0.8, maskedTile);
      }
      return;
    }
    drawDiamond(pt.x, pt.y + 0.5 * z, w * 0.96, h * 0.96, '#DED8CD', '#C7BFB1', 1 * z);
    // Subtle flagstone joints
    ctx.fillStyle = '#EAE4D9';
    const stones = [
      [-10, 0.42, 8, 4], [4, 0.36, 9, 4], [-2, 0.58, 10, 4.5], [11, 0.52, 7, 3.8],
    ];
    stones.forEach(function (s) {
      ctx.beginPath();
      ctx.ellipse(pt.x + s[0] * z, pt.y + h * s[1], s[2] * 0.5 * z, s[3] * 0.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawDecorSmall(b, pt, z) {
    const h = TILE_H * z;
    if (b.typeId === 'tea-hedge') {
      const hedgeImg = EGV.ASSETS.getNatureImage('tea-hedge') || EGV.ASSETS.getBuildingImage('tea-hedge');
      if (hedgeImg) {
        // Subtle 1x1 diamond contact shadow beneath the limestone kerb
        drawDiamond(pt.x + 1.4 * z, pt.y + 1.8 * z, TILE_W * 0.96 * z, TILE_H * 0.96 * z, 'rgba(26, 38, 28, 0.22)', null);
        const tw = TILE_W * 0.98 * z;
        // Compress Y by 0.87 so ±30° isometric kerb edges align exactly with 2:1 grid ±26.57°
        const th = tw * (hedgeImg.naturalHeight / hedgeImg.naturalWidth) * 0.87;
        ctx.drawImage(hedgeImg, pt.x - tw * 0.5, pt.y + h * 0.99 - th, tw, th);
        return;
      }
      drawIsoBox(pt.x, pt.y + h * 0.88, 34 * z, 17 * z, 11 * z, '#88AA8E', '#6E9175', '#58785F');
      return;
    }
    if (b.typeId === 'oak-tree') {
      const oakImg = EGV.ASSETS.getNatureImage('oak-tree');
      if (oakImg) {
        ctx.fillStyle = 'rgba(26, 40, 30, 0.16)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 3 * z, pt.y + h * 0.66, 26 * z, 11.5 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 34, 26, 0.26)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + h * 0.64, 15 * z, 6.8 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 1.18 * z;
        const th = tw * (oakImg.naturalHeight / oakImg.naturalWidth);
        ctx.drawImage(oakImg, pt.x - tw * 0.5, pt.y + h * 0.74 - th, tw, th);
        return;
      }
    }
    if (b.typeId === 'forest-cluster' || b.typeId === 'forest-cluster-pine') {
      const clImg = EGV.ASSETS.getNatureImage(b.typeId);
      if (clImg) {
        ctx.fillStyle = 'rgba(24, 38, 28, 0.18)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 3 * z, pt.y + h * 0.68, 36 * z, 15 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 1.56 * z;
        const th = tw * (clImg.naturalHeight / clImg.naturalWidth);
        ctx.drawImage(clImg, pt.x - tw * 0.5, pt.y + h * 0.80 - th, tw, th);
        return;
      }
    }
    if (b.typeId === 'woodland-bush') {
      const wbImg = EGV.ASSETS.getNatureImage('woodland-bush');
      if (wbImg) {
        ctx.fillStyle = 'rgba(26, 40, 30, 0.16)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 2 * z, pt.y + h * 0.65, 20 * z, 9 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 0.80 * z;
        const th = tw * (wbImg.naturalHeight / wbImg.naturalWidth);
        ctx.drawImage(wbImg, pt.x - tw * 0.5, pt.y + h * 0.74 - th, tw, th);
        return;
      }
    }
    if (b.typeId === 'wildflower-meadow') {
      const wfImg = EGV.ASSETS.getNatureImage('wildflower-meadow');
      if (wfImg) {
        const tw = TILE_W * 0.68 * z;
        const th = tw * (wfImg.naturalHeight / wfImg.naturalWidth);
        ctx.drawImage(wfImg, pt.x - tw * 0.5, pt.y + h * 0.74 - th, tw, th);
        return;
      }
    }
    if (b.typeId === 'hydrangea-bush') {
      const bushImg = EGV.ASSETS.getNatureImage('hydrangea-bush');
      if (bushImg) {
        ctx.fillStyle = 'rgba(28, 42, 32, 0.13)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 2.5 * z, pt.y + h * 0.65, 22 * z, 10 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 34, 26, 0.25)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + h * 0.63, 16 * z, 7.2 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 0.78 * z;
        const th = tw * (bushImg.naturalHeight / bushImg.naturalWidth) * 0.84;
        ctx.drawImage(bushImg, pt.x - tw * 0.5, pt.y + h * 0.74 - th, tw, th);
        return;
      }
      drawIsoBox(pt.x, pt.y + h * 0.88, 34 * z, 17 * z, 11 * z, '#88AA8E', '#6E9175', '#58785F');
      return;
    }
    if (b.typeId === 'blossom-tree') {
      const treeImg = EGV.ASSETS.getNatureImage('blossom-tree') || EGV.ASSETS.getBuildingImage('blossom-tree');
      if (treeImg) {
        // Two-layer soft grounded shadow hugging tree base
        ctx.fillStyle = 'rgba(28, 42, 32, 0.13)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 4 * z, pt.y + h * 0.66, 22 * z, 9.5 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 34, 26, 0.24)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 0.5 * z, pt.y + h * 0.64, 13 * z, 5.8 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 1.04 * z;
        const th = tw * (treeImg.naturalHeight / treeImg.naturalWidth);
        ctx.drawImage(treeImg, pt.x - tw * 0.5, pt.y + h * 0.73 - th, tw, th);
        return;
      }
      const sway = Math.sin(animTime * 1.8 + b.gx) * 1.4 * z;
      ctx.fillStyle = 'rgba(32, 44, 36, 0.20)';
      ctx.beginPath();
      ctx.ellipse(pt.x + 2 * z, pt.y + h * 0.64, 15 * z, 7 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7E6450';
      ctx.fillRect(pt.x - 2.6 * z, pt.y + h * 0.2, 5.2 * z, 15 * z);

      const puffs = [
        [-9, -3, 10.5, '#D29EA5'],
        [8, -2, 10, '#C78E97'],
        [0, -12, 12, '#EBC9CE'],
        [-3, -7, 8.5, '#F8E7E9'],
        [4, -8, 6.5, '#F3D6DA'],
      ];
      puffs.forEach(function (p) {
        ctx.beginPath();
        ctx.arc(pt.x + p[0] * z + sway, pt.y + h * 0.2 + p[1] * z, p[2] * z, 0, Math.PI * 2);
        ctx.fillStyle = p[3];
        ctx.fill();
      });
    }
  }

  function drawIdleWorkshopBadge(x, y, z) {
    const craftImg = EGV.ASSETS && EGV.ASSETS.getUiIconImage ? EGV.ASSETS.getUiIconImage('bubble-craft') : null;
    if (craftImg) {
      const tBub = (global.EGV_TUNING && global.EGV_TUNING.bubbles) || {};
      const dim = (tBub.workshopIdleSize != null ? tBub.workshopIdleSize : 32) * z;
      ctx.drawImage(craftImg, x - dim * 0.5, y - dim * 0.5, dim, dim);
      return;
    }
    const r = 11.5 * z;
    ctx.save();
    ctx.shadowColor = 'rgba(46, 56, 48, 0.20)';
    ctx.shadowBlur = 4 * z;
    ctx.shadowOffsetY = 1.5 * z;
    ctx.fillStyle = 'rgba(255, 253, 247, 0.92)';
    ctx.strokeStyle = '#66CCCC';
    ctx.lineWidth = Math.max(1.1, 1.35 * z);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    // Crisp aqua-gold "+" craft-ready icon inside badge
    ctx.strokeStyle = '#3F9A9A';
    ctx.lineWidth = Math.max(1.6, 2.0 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4.2 * z, y);
    ctx.lineTo(x + 4.2 * z, y);
    ctx.moveTo(x, y - 4.2 * z);
    ctx.lineTo(x, y + 4.2 * z);
    ctx.stroke();
    ctx.restore();
  }

  function drawBuilding2x2(b, z, isSelected, isXray, state) {
    const def = EGV.DATA.BUILDINGS[b.typeId];
    // Anchor center of 2x2 diamond
    const topPt = gridToScreen(b.gx, b.gy);
    const botPt = gridToScreen(b.gx + 2, b.gy + 2);
    const cx = topPt.x;
    const baseY = botPt.y;
    const bw = TILE_W * 1.72 * z;
    const bh = TILE_H * 1.72 * z;

    if (isXray) {
      ctx.save();
      ctx.globalAlpha = 0.28;
    }

    // Selection highlight on ground
    if (isSelected) {
      drawDiamond(topPt.x, topPt.y, TILE_W * 2 * z, TILE_H * 2 * z, 'rgba(102, 204, 204, 0.24)', '#66CCCC', 2 * z);
    }

    // Unified two-layer grounded contact shadow (tight footprint AO + directional morning sun cast)
    // Eliminates any "floating sticker" feeling on grass
    drawDiamond(topPt.x + 8 * z, topPt.y + 4 * z, TILE_W * 2.02 * z, TILE_H * 2.02 * z, 'rgba(34, 48, 38, 0.14)', null);
    drawDiamond(topPt.x, topPt.y + 1 * z, TILE_W * 1.92 * z, TILE_H * 1.92 * z, 'rgba(30, 42, 34, 0.22)', null);

    // Elastic Q-bounce squash & stretch when newly placed/moved/collected OR lively workshop chug when crafting!
    ctx.save();
    let sx = 1;
    let sy = 1;
    if (b.popAnim && b.popAnim > 0) {
      const wave = Math.sin(b.popAnim * Math.PI * 2.5) * b.popAnim * 0.14;
      sx *= 1 - wave * 0.7;
      sy *= 1 + wave;
    } else if (def && def.category === 'workshop' && b.queue && b.queue.length > 0) {
      const chug = Math.sin(animTime * 5.8 + b.gx * 1.7) * 0.022;
      sx *= 1 - chug * 0.7;
      sy *= 1 + chug;
    }
    if (sx !== 1 || sy !== 1) {
      ctx.translate(cx, baseY - 4 * z);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -(baseY - 4 * z));
    }

    // Support 90° isometric horizontal flip (b.flipped) cleanly around the building's center axis!
    if (b.flipped) {
      ctx.translate(cx, 0);
      ctx.scale(-1, 1);
      ctx.translate(-cx, 0);
    }

    // Route B + Phase 3: Supports single static PNGs, horizontal Sprite Sheets, composable animated parts & transparent overlay sheets!
    const buildingMeta = EGV.ASSETS.getBuildingMeta ? EGV.ASSETS.getBuildingMeta(b.typeId) : null;
    if (buildingMeta) {
      const customImg = buildingMeta.img;
      const frames = buildingMeta.frames || 1;
      const frameW = customImg.naturalWidth / frames;
      const frameH = customImg.naturalHeight;
      const frameIdx = frames > 1 ? Math.floor(animTime * (buildingMeta.fps || 10)) % frames : 0;

      const spScale = buildingMeta.spriteScale || 1;
      const isoScaleY = buildingMeta.scaleY || 1;
      const maxW = TILE_W * 2.18 * spScale * z;
      const maxH = TILE_W * 2.45 * spScale * z;
      const scale = Math.min(maxW / frameW, maxH / frameH);
      const targetW = frameW * scale;
      const targetH = frameH * scale * isoScaleY;
      const imgX = cx - targetW * 0.5;
      const imgY = baseY - targetH + (4 + (buildingMeta.baseOffsetY || 0)) * z;

      // Record 2.5D visual hitbox (roof, chimney, walls, waterwheel) in exact painter's draw order
      hitRegions.buildings.push({
        uid: b.uid,
        building: b,
        x: imgX + targetW * 0.08,
        y: imgY + targetH * 0.04,
        w: targetW * 0.84,
        h: targetH * 0.93,
      });
      ctx.drawImage(customImg, frameIdx * frameW, 0, frameW, frameH, imgX, imgY, targetW, targetH);

      // Phase 3A: Composable animated sub-parts (with true 3D extruded thickness, wall cast shadow & front hub cap!)
      if (buildingMeta.parts && buildingMeta.parts.length) {
        const isBusy = b.queue && b.queue.length > 0;
        for (let pi = 0; pi < buildingMeta.parts.length; pi++) {
          const part = buildingMeta.parts[pi];
          if (!part.ready) continue;
          const px = imgX + targetW * (part.anchorX || 0.5);
          const py = imgY + targetH * (part.anchorY || 0.5);
          const pw = targetW * (part.scale || 0.35);
          const ph = pw * (part.img.naturalHeight / part.img.naturalWidth);
          const spd = (part.speed || 1.0) * (isBusy ? 1.85 : 0.72);
          const rotAng = part.anim === 'rotate' ? animTime * spd : 0;
          const bobY = part.anim === 'bob' ? Math.sin(animTime * (part.speed || 2.4)) * 3 * z : 0;

          const drawSlice = function (imgSrc, dx, dy, alpha) {
            ctx.save();
            if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
            ctx.translate(px + dx, py + dy + bobY);
            if (part.isoSkew || part.isoScaleX) {
              ctx.transform(part.isoScaleX || 1, part.isoSkew || 0, 0, 1, 0, 0);
            }
            if (rotAng) ctx.rotate(rotAng);
            ctx.drawImage(imgSrc, -pw * 0.5, -ph * 0.5, pw, ph);
            ctx.restore();
          };

          if (part.extrudeDepth && part.extrudeDepth > 1) {
            const steps = part.extrudeDepth;
            const stX = (part.extrudeStepX !== undefined ? part.extrudeStepX : 1.5) * z;
            const stY = (part.extrudeStepY !== undefined ? part.extrudeStepY : 0.75) * z;
            // 1. Soft wall cast shadow hugging the right stone wall behind the inner wheel face
            if (part.shadowCanvas) {
              drawSlice(part.shadowCanvas, (part.wallShadowX || -2.6) * z, (part.wallShadowY || -1.1) * z, 0.22);
            }
            // 2. Back-to-front 3D extruded wooden rim & paddle thickness stack
            const dImg = part.depthCanvas || part.img;
            for (let si = 0; si < steps; si++) {
              drawSlice(dImg, si * stX, si * stY, 1);
            }
            // 3. Crisp sunlit outer wheel face
            const frontX = steps * stX;
            const frontY = steps * stY;
            drawSlice(part.img, frontX, frontY, 1);

            // 4. Protruding 3D wooden & brass axle hub cap locking wheel onto shaft
            if (part.hubCap) {
              const hx = px + frontX + 1.2 * z;
              const hy = py + frontY + 0.6 * z + bobY;
              ctx.save();
              ctx.fillStyle = '#4A311D';
              ctx.beginPath();
              ctx.ellipse(hx + 1.4 * z, hy + 0.8 * z, 4.4 * z, 5.2 * z, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#9C734B';
              ctx.beginPath();
              ctx.ellipse(hx, hy, 4.0 * z, 4.8 * z, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#D4AF37';
              ctx.beginPath();
              ctx.ellipse(hx - 0.5 * z, hy - 0.3 * z, 2.0 * z, 2.4 * z, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          } else {
            drawSlice(part.img, 0, 0, 1);
          }
        }
      }

      // Phase 3B: Transparent animated overlay sprite sheet (e.g. fountain water spray)
      if (buildingMeta.overlaySheet && buildingMeta.overlaySheet.ready) {
        const os = buildingMeta.overlaySheet;
        const oW = os.img.naturalWidth / os.frames;
        const oH = os.img.naturalHeight;
        const oIdx = Math.floor(animTime * os.fps) % os.frames;
        const ow = targetW * (os.scaleW || 1);
        const oh = targetH * (os.scaleH || 1);
        const ox = imgX + targetW * (os.offsetX || 0);
        const oy = imgY + targetH * (os.offsetY || 0);
        ctx.save();
        if (os.alpha !== undefined && os.alpha < 1) ctx.globalAlpha = os.alpha;
        ctx.drawImage(os.img, oIdx * oW, 0, oW, oH, ox, oy, ow, oh);
        ctx.restore();
      }

      drawBuildingSpriteAnimations(b, imgX, imgY, targetW, targetH, z);
    } else {
      hitRegions.buildings.push({
        uid: b.uid,
        building: b,
        x: cx - bw * 0.5,
        y: baseY - 72 * z,
        w: bw,
        h: 76 * z,
      });
      drawProceduralArchitecture(b, def, cx, baseY - 4 * z, bw, bh, z);
    }
    ctx.restore();

    // Workshop queue progress & floating collect bubble
    if (def && def.category === 'workshop') {
      if (b.queue && b.queue.length > 0) {
        const job = b.queue[0];
        const ratio = Math.min(1, job.elapsed / job.duration);
        const barW = 48 * z;
        const barH = 5 * z;
        const bx = cx - barW * 0.5;
        const by = baseY - 2 * z;
        ctx.fillStyle = 'rgba(47, 58, 61, 0.32)';
        roundRect(bx, by, barW, barH, 3);
        ctx.fill();
        ctx.fillStyle = '#66CCCC';
        roundRect(bx, by, barW * ratio, barH, 3);
        ctx.fill();
      }

      const tBub = (global.EGV_TUNING && global.EGV_TUNING.bubbles) || {};
      if (b.readyItems && b.readyItems.length > 0) {
        const bob = Math.sin(animTime * 3.5 + b.gx) * 3.5 * z;
        const bx = cx;
        const by = baseY - (tBub.workshopReadyOffY != null ? tBub.workshopReadyOffY : 94) * z + bob;
        drawReadyBubble(bx, by, b.readyItems[0], b.readyItems.length, z);
        hitRegions.bubbles.push({ uid: b.uid, x: bx, y: by, r: Math.max(26, 26 * z) });
      } else if ((!b.queue || b.queue.length === 0) && state && EGV.STATE.canWorkshopCraftAny && EGV.STATE.canWorkshopCraftAny(state, b)) {
        // #3 & #16: Floating 3D teapot craft-ready badge clearly ABOVE the workshop roof peak!
        const bob = Math.sin(animTime * 2.6 + b.gx) * 2.2 * z;
        drawIdleWorkshopBadge(cx, baseY - (tBub.workshopIdleOffY != null ? tBub.workshopIdleOffY : 104) * z + bob, z);
      }
    }
    if (isXray) {
      ctx.restore();
    }
  }

  /**
   * Live miniature diorama motion overlays on top of 3D PNG sprites:
   * spinning waterwheel + splashes, rising chimney steam, orbiting honeybees,
   * ticking clock hands, sparkling fountain arcs & sunlit conservatory glints.
   */
  function drawBuildingSpriteAnimations(b, imgX, imgY, tw, th, z) {
    const busy = b.queue && b.queue.length > 0;
    const tChm = (global.EGV_TUNING && global.EGV_TUNING.chimneys) || {};
    const tClk = (global.EGV_TUNING && global.EGV_TUNING.clock) || {};

    if (b.typeId === 'watermill') {
      // #13: Organic feathered radial-gradient foam & mist + delicate curved spray filaments (ZERO solid geometric circles!)
      const splashX = imgX + tw * 0.78;
      const splashY = imgY + th * 0.89;
      const rate = busy ? 1.65 : 1.15;

      ctx.save();
      // Multi-layered soft foaming mist hugging the submerged lower paddles
      for (let m = 0; m < 3; m++) {
        const mp = (animTime * rate * 0.55 + m * 0.33) % 1;
        const fade = Math.sin(mp * Math.PI);
        const mx = splashX + (m - 1) * 5.5 * z - mp * 4.5 * z;
        const my = splashY + (m - 1) * 2.2 * z + mp * 3.0 * z;
        const mr = ((busy ? 13 : 10.5) + mp * 7.5) * z;
        const mGrad = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
        mGrad.addColorStop(0, 'rgba(246, 254, 255, ' + ((busy ? 0.42 : 0.34) * fade).toFixed(3) + ')');
        mGrad.addColorStop(0.5, 'rgba(222, 246, 250, ' + ((busy ? 0.22 : 0.16) * fade).toFixed(3) + ')');
        mGrad.addColorStop(1, 'rgba(222, 246, 250, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.ellipse(mx, my, mr, mr * 0.42, -0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate translucent rising spray filaments flung off the turning wooden paddles
      ctx.lineCap = 'round';
      for (let s = 0; s < 4; s++) {
        const sp = (animTime * rate * 0.95 + s * 0.25) % 1;
        const sa = Math.sin(sp * Math.PI) * (busy ? 0.48 : 0.36);
        if (sa > 0.03) {
          const sx0 = splashX + (s - 1.5) * 4.2 * z;
          const sy0 = splashY - 1.5 * z;
          const sx1 = sx0 + (s < 2 ? -1 : 1) * (3.5 + sp * 6.5) * z;
          const sy1 = sy0 - Math.sin(sp * Math.PI) * (7.5 + s * 1.4) * z;
          const sGrad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
          sGrad.addColorStop(0, 'rgba(244, 253, 255, 0)');
          sGrad.addColorStop(0.55, 'rgba(248, 254, 255, ' + sa.toFixed(3) + ')');
          sGrad.addColorStop(1, 'rgba(244, 253, 255, 0)');
          ctx.strokeStyle = sGrad;
          ctx.lineWidth = (1.0 + (1 - sp) * 0.5) * z;
          ctx.beginPath();
          ctx.moveTo(sx0, sy0);
          ctx.quadraticCurveTo((sx0 + sx1) * 0.5, sy1 - 2.2 * z, sx1, sy1);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Live-tuned watermill-body.png stone chimney
      drawChimneySmoke(
        imgX + tw * (tChm.watermillX != null ? tChm.watermillX : 0.435),
        imgY + th * (tChm.watermillY != null ? tChm.watermillY : 0.030),
        busy ? 4 : 3, z, '250, 248, 245'
      );
    } else if (b.typeId === 'tea-workshop') {
      drawChimneySmoke(
        imgX + tw * (tChm.teaWorkshopX != null ? tChm.teaWorkshopX : 0.545),
        imgY + th * (tChm.teaWorkshopY != null ? tChm.teaWorkshopY : 0.030),
        busy ? 4 : 2, z, '246, 252, 250'
      );
    } else if (b.typeId === 'corner-bakery') {
      drawChimneySmoke(
        imgX + tw * (tChm.cornerBakeryX != null ? tChm.cornerBakeryX : 0.410),
        imgY + th * (tChm.cornerBakeryY != null ? tChm.cornerBakeryY : 0.100),
        busy ? 4 : 2, z, '255, 246, 234'
      );
    } else if (b.typeId === 'red-brick-cottage') {
      drawChimneySmoke(
        imgX + tw * (tChm.redBrickCottageX != null ? tChm.redBrickCottageX : 0.570),
        imgY + th * (tChm.redBrickCottageY != null ? tChm.redBrickCottageY : 0.035),
        2, z, '250, 248, 245'
      );
    } else if (b.typeId === 'lakeside-villa') {
      drawChimneySmoke(
        imgX + tw * (tChm.lakesideVillaX != null ? tChm.lakesideVillaX : 0.565),
        imgY + th * (tChm.lakesideVillaY != null ? tChm.lakesideVillaY : 0.035),
        2, z, '250, 248, 245'
      );
    } else if (b.typeId === 'riverside-dairy-apiary') {
      // #6: Subtle warm golden nectar shimmer motes (replaces 2D geometric bee dots)
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = animTime * (1.4 + i * 0.35) + i * 2.1;
        const bx = imgX + tw * 0.76 + Math.cos(a) * 9 * z;
        const by = imgY + th * 0.66 + Math.sin(a * 1.5) * 4.5 * z;
        const r = 3.2 * z;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, 'rgba(255, 240, 178, 0.55)');
        g.addColorStop(1, 'rgba(255, 240, 178, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (b.typeId === 'clock-tower') {
      // Live-tuned slender foreshortened clock hands centered on left dial
      const dx = imgX + tw * (tClk.x != null ? tClk.x : 0.432);
      const dy = imgY + th * (tClk.y != null ? tClk.y : 0.418);
      const hs = tClk.handScale != null ? tClk.handScale : 1.0;
      const minA = animTime * 0.85;
      const hrA = animTime * 0.08;
      const mx = Math.cos(minA) * 2.8 * hs * z;
      const my = Math.sin(minA) * 4.0 * hs * z + mx * 0.48;
      const hx = Math.cos(hrA) * 1.9 * hs * z;
      const hy = Math.sin(hrA) * 2.7 * hs * z + hx * 0.48;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#3A2E22';
      ctx.lineWidth = Math.max(0.65, 0.78 * z);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + mx, dy + my);
      ctx.stroke();
      ctx.lineWidth = Math.max(0.8, 0.95 * z);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + hx, dy + hy);
      ctx.stroke();
      ctx.restore();
    } else if (b.typeId === 'stone-fountain') {
      // Subtle realistic water-glint overlay calibrated to original 3D stone-fountain.png streams
      // (Zero thick painted lines or oversized dots — preserves original 3D translucent water!)
      const evalQuad = function (t, x0, y0, cx, cy, x1, y1) {
        const it = 1 - t;
        return {
          x: it * it * x0 + 2 * it * t * cx + t * t * x1,
          y: it * it * y0 + 2 * it * t * cy + t * t * y1,
        };
      };

      const drawStreamGlint = function (s, isTop) {
        const x0 = imgX + tw * s[0], y0 = imgY + th * s[1];
        const cx = imgX + tw * s[2], cy = imgY + th * s[3];
        const x1 = imgX + tw * s[4], y1 = imgY + th * s[5];
        const phase = s[6];
        const speed = isTop ? 1.15 : 1.35;

        // 1. Delicate moving water-glint filaments sliding along the original 3D stream (1–1.4px, alpha 0.25–0.50)
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 0; k < 2; k++) {
          const t0 = (animTime * speed + phase + k * 0.5) % 1;
          const segLen = isTop ? 0.16 : 0.18;
          const t1 = Math.min(1, t0 + segLen);
          const tm = (t0 + t1) * 0.5;
          const p0 = evalQuad(t0, x0, y0, cx, cy, x1, y1);
          const pm = evalQuad(tm, x0, y0, cx, cy, x1, y1);
          const p1 = evalQuad(t1, x0, y0, cx, cy, x1, y1);
          const fade = Math.sin(tm * Math.PI);
          const alpha = (isTop ? 0.44 : 0.50) * fade;
          if (alpha > 0.03) {
            const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
            grad.addColorStop(0, 'rgba(244, 252, 255, 0)');
            grad.addColorStop(0.5, 'rgba(248, 254, 255, ' + alpha.toFixed(3) + ')');
            grad.addColorStop(1, 'rgba(244, 252, 255, 0)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = (isTop ? 1.05 : 1.35) * z;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.quadraticCurveTo(pm.x, pm.y, p1.x, p1.y);
            ctx.stroke();
          }
        }

        // 2. Soft mist glow (radialGradient) at exact landing point
        const mistR = (isTop ? 4.2 : 6.2) * z;
        const mistPulse = 0.82 + Math.sin(animTime * 4.4 + phase * 6.28) * 0.18;
        const mGrad = ctx.createRadialGradient(x1, y1, 0, x1, y1, mistR);
        mGrad.addColorStop(0, 'rgba(246, 253, 255, ' + ((isTop ? 0.24 : 0.30) * mistPulse).toFixed(3) + ')');
        mGrad.addColorStop(0.55, 'rgba(220, 246, 248, ' + ((isTop ? 0.10 : 0.14) * mistPulse).toFixed(3) + ')');
        mGrad.addColorStop(1, 'rgba(220, 246, 248, 0)');
        ctx.fillStyle = mGrad;
        ctx.beginPath();
        ctx.ellipse(x1, y1, mistR, mistR * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3. Soft feathered spray mist wisps (ZERO solid geometric circles!)
        for (let d = 0; d < 2; d++) {
          const dp = (animTime * 1.65 + phase * 1.7 + d * 0.53) % 1;
          const dir = d === 0 ? -1 : 1;
          const dx = x1 + dir * dp * (isTop ? 3.4 : 4.8) * z;
          const dy = y1 - Math.sin(dp * Math.PI) * (isTop ? 3.0 : 4.2) * z;
          const mr = (2.2 + dp * 1.8) * z;
          const sa = 0.28 * Math.sin(dp * Math.PI);
          if (sa > 0.02) {
            const sg = ctx.createRadialGradient(dx, dy, 0, dx, dy, mr);
            sg.addColorStop(0, 'rgba(248, 254, 255, ' + sa.toFixed(3) + ')');
            sg.addColorStop(1, 'rgba(248, 254, 255, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.ellipse(dx, dy, mr, mr * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 4. Delicate 2:1 isometric expanding water surface ripple fading cleanly to 0
        const rp = (animTime * (isTop ? 0.95 : 0.85) + phase) % 1;
        const rAlpha = (isTop ? 0.34 : 0.42) * (1 - rp) * (1 - rp * 0.35);
        if (rAlpha > 0.02) {
          const rx = ((isTop ? 2.0 : 3.0) + rp * (isTop ? 5.5 : 8.5)) * z;
          ctx.strokeStyle = 'rgba(236, 252, 255, ' + rAlpha.toFixed(3) + ')';
          ctx.lineWidth = 0.85 * z;
          ctx.beginPath();
          ctx.ellipse(x1, y1, rx, rx * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      };

      // Top golden finial 4 fine arcs -> middle stone bowl water
      const topArcs = [
        [0.480, 0.080, 0.395, 0.032, 0.340, 0.305, 0.04],
        [0.488, 0.085, 0.448, 0.058, 0.425, 0.335, 0.31],
        [0.512, 0.085, 0.552, 0.058, 0.575, 0.335, 0.58],
        [0.520, 0.080, 0.605, 0.032, 0.660, 0.305, 0.83],
      ];
      for (let i = 0; i < topArcs.length; i++) {
        drawStreamGlint(topArcs[i], true);
      }

      // Middle bowl 6 carved notch cascades -> wide lower turquoise pool
      const lowerCascades = [
        [0.245, 0.335, 0.220, 0.455, 0.202, 0.635, 0.08],
        [0.305, 0.375, 0.285, 0.515, 0.270, 0.705, 0.24],
        [0.415, 0.400, 0.412, 0.560, 0.408, 0.755, 0.45],
        [0.575, 0.400, 0.585, 0.560, 0.592, 0.755, 0.62],
        [0.695, 0.375, 0.715, 0.515, 0.732, 0.705, 0.79],
        [0.755, 0.335, 0.780, 0.455, 0.798, 0.635, 0.93],
      ];
      for (let i = 0; i < lowerCascades.length; i++) {
        drawStreamGlint(lowerCascades[i], false);
      }

      // 5. Occasional sunlit micro-sparkles on middle & lower turquoise basin surfaces
      const glints = [
        [0.46, 0.34, 0.1], [0.55, 0.31, 1.4],
        [0.34, 0.66, 2.3], [0.51, 0.76, 3.6], [0.67, 0.64, 4.9],
      ];
      ctx.save();
      for (let g = 0; g < glints.length; g++) {
        const gp = Math.sin(animTime * 2.2 + glints[g][2]);
        if (gp > 0.62) {
          const sa = ((gp - 0.62) / 0.38) * 0.68;
          const sx = imgX + tw * glints[g][0];
          const sy = imgY + th * glints[g][1];
          const sl = (1.6 + sa * 1.4) * z;
          ctx.strokeStyle = 'rgba(255, 255, 250, ' + sa.toFixed(3) + ')';
          ctx.lineWidth = 0.85 * z;
          ctx.beginPath();
          ctx.moveTo(sx - sl, sy); ctx.lineTo(sx + sl, sy);
          ctx.moveTo(sx, sy - sl * 0.7); ctx.lineTo(sx, sy + sl * 0.7);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (b.typeId === 'chocolatier-gelateria') {
      drawChimneySmoke(
        imgX + tw * (tChm.chocolatierX != null ? tChm.chocolatierX : 0.700),
        imgY + th * (tChm.chocolatierY != null ? tChm.chocolatierY : 0.090),
        busy ? 4 : 2, z, '255, 246, 236'
      );
    } else if (b.typeId === 'victorian-conservatory') {
      // Delicate sunlit glass 4-point star glints (ZERO flat geometric circles!)
      ctx.save();
      const glassPts = [[0.38, 0.24, 0.2], [0.56, 0.18, 1.8], [0.64, 0.34, 3.5]];
      for (let i = 0; i < glassPts.length; i++) {
        const gp = Math.sin(animTime * 1.8 + glassPts[i][2]);
        if (gp > 0.58) {
          const sa = ((gp - 0.58) / 0.42) * 0.65;
          const gx = imgX + tw * glassPts[i][0];
          const gy = imgY + th * glassPts[i][1];
          const sl = (2.0 + sa * 1.8) * z;
          ctx.strokeStyle = 'rgba(255, 253, 240, ' + sa.toFixed(3) + ')';
          ctx.lineWidth = 0.9 * z;
          ctx.beginPath();
          ctx.moveTo(gx - sl, gy); ctx.lineTo(gx + sl, gy);
          ctx.moveTo(gx, gy - sl); ctx.lineTo(gx, gy + sl);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawChimneySmoke(cx, cy, puffs, z, rgb) {
    ctx.save();
    for (let s = 0; s < puffs; s++) {
      const p = (animTime * 0.48 + s / puffs) % 1;
      const sx = cx + Math.sin(p * 4.2 + s * 1.9) * (3.5 + p * 3.2) * z + p * 4.0 * z;
      const sy = cy - (2.5 + p * 24) * z;
      const sr = (4.2 + p * 8.5) * z;
      const fade = Math.sin(Math.min(1, p * 1.25) * Math.PI) * (1 - p * 0.65);
      const peakA = 0.32 * Math.max(0, fade);
      if (peakA > 0.015) {
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
        grad.addColorStop(0, 'rgba(' + rgb + ', ' + peakA.toFixed(3) + ')');
        grad.addColorStop(0.5, 'rgba(' + rgb + ', ' + (peakA * 0.45).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + rgb + ', 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawProceduralArchitecture(b, def, cx, baseY, bw, bh, z) {
    const colors = (def && def.colors) || { wall: '#FAF8F5', roof: '#7A9A82', trim: '#D4AF37' };
    const leftWall = shade(colors.wall, -8);
    const rightWall = shade(colors.wall, -24);

    if (b.typeId === 'victorian-conservatory') {
      // Ornate Victorian glass dome conservatory with golden ribs & lush interior botanicals
      drawIsoBox(cx, baseY, bw * 0.82, bh * 0.82, 16 * z, '#F6F2E9', '#E6DFD2', '#D4CBB9');
      drawIsoBox(cx, baseY - 16 * z, bw * 0.72, bh * 0.72, 22 * z, 'rgba(182, 232, 232, 0.72)', 'rgba(155, 218, 218, 0.65)', 'rgba(122, 194, 196, 0.68)');
      // Interior greenery peek
      ctx.fillStyle = '#7A9A82';
      ctx.beginPath();
      ctx.arc(cx - 8 * z, baseY - 24 * z, 9 * z, 0, Math.PI * 2);
      ctx.arc(cx + 9 * z, baseY - 22 * z, 8 * z, 0, Math.PI * 2);
      ctx.fill();
      // Glass dome with champagne-gold arched ribs
      ctx.fillStyle = 'rgba(196, 238, 238, 0.78)';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.arc(cx, baseY - 42 * z, 24 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 66 * z);
      ctx.lineTo(cx, baseY - 42 * z);
      ctx.stroke();
      // Golden finial spire
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(cx, baseY - 68 * z, 2.8 * z, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (b.typeId === 'stone-fountain') {
      // Marble basin + animated aqua jets
      drawIsoBox(cx, baseY, bw * 0.78, bh * 0.78, 10 * z, '#EAE4DA', '#DCD5C8', '#C8C0B2');
      drawDiamond(cx, baseY - bh * 0.78 - 10 * z, bw * 0.64, bh * 0.64, '#66CCCC', '#FAF8F5', 1.2 * z);
      drawIsoBox(cx, baseY - bh * 0.25 - 10 * z, bw * 0.24, bh * 0.24, 18 * z, '#FAF8F5', '#E5DFD5', '#CFC8BC');
      const pulse = Math.sin(animTime * 4) * 3 * z;
      ctx.strokeStyle = 'rgba(250, 248, 245, 0.85)';
      ctx.lineWidth = 1.6 * z;
      [-1, 1].forEach(function (dir) {
        ctx.beginPath();
        ctx.moveTo(cx, baseY - bh * 0.36 - 28 * z);
        ctx.quadraticCurveTo(cx + dir * 12 * z, baseY - bh * 0.4 - 38 * z - pulse, cx + dir * 18 * z, baseY - bh * 0.36 - 14 * z);
        ctx.stroke();
      });
      return;
    }

    if (b.typeId === 'clock-tower') {
      drawIsoBox(cx, baseY, bw * 0.62, bh * 0.62, 22 * z, colors.wall, leftWall, rightWall);
      drawIsoBox(cx, baseY - 22 * z, bw * 0.44, bh * 0.44, 48 * z, colors.wall, leftWall, rightWall);
      // Spire roof
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 108 * z);
      ctx.lineTo(cx + bw * 0.24, baseY - 70 * z - bh * 0.22);
      ctx.lineTo(cx, baseY - 70 * z);
      ctx.lineTo(cx - bw * 0.24, baseY - 70 * z - bh * 0.22);
      ctx.closePath();
      ctx.fillStyle = colors.roof;
      ctx.fill();
      // Golden clock dial
      const dialX = cx - 9 * z;
      const dialY = baseY - 56 * z;
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.arc(dialX, dialY, 6.5 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Moving hands
      ctx.strokeStyle = '#2F3A3D';
      ctx.lineWidth = 1.1 * z;
      ctx.beginPath();
      ctx.moveTo(dialX, dialY);
      ctx.lineTo(dialX + Math.cos(animTime * 0.8) * 4.5 * z, dialY + Math.sin(animTime * 0.8) * 4.5 * z);
      ctx.stroke();
      return;
    }

    // Standard charming British cottage / workshop body
    const wallH = (b.typeId === 'lakeside-villa' || b.typeId === 'valley-library' ? 34 : 28) * z;
    drawIsoBox(cx, baseY, bw * 0.78, bh * 0.78, wallH, colors.wall, leftWall, rightWall);

    // Subtle timber framing & glowing windows
    ctx.fillStyle = '#F7E7B8';
    ctx.strokeStyle = '#8C7A68';
    ctx.lineWidth = 1 * z;
    // Left wall windows
    ctx.fillRect(cx - 24 * z, baseY - wallH * 0.65 - 8 * z, 8 * z, 9 * z);
    ctx.strokeRect(cx - 24 * z, baseY - wallH * 0.65 - 8 * z, 8 * z, 9 * z);
    // Right wall door + window
    ctx.fillStyle = colors.trim;
    ctx.fillRect(cx + 9 * z, baseY - 19 * z, 9 * z, 13 * z);
    ctx.fillStyle = '#F7E7B8';
    ctx.fillRect(cx + 22 * z, baseY - wallH * 0.62 - 7 * z, 7 * z, 8 * z);

    // Roof
    const roofH = (b.typeId === 'tea-workshop' ? 24 : 20) * z;
    drawPitchedRoof(
      cx,
      baseY - wallH,
      bw * 0.84,
      bh * 0.84,
      roofH,
      colors.roof,
      shade(colors.roof, -24),
      colors.trim
    );

    // Building-specific animated signature details
    if (b.typeId === 'watermill') {
      // Rotating wooden waterwheel on right side facing the brook!
      const wx = cx + bw * 0.38;
      const wy = baseY - 16 * z;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(animTime * 1.4);
      ctx.strokeStyle = '#7D5C43';
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * z, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 12 * z, Math.sin(a) * 12 * z);
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.typeId === 'tea-workshop' || b.typeId === 'corner-bakery') {
      // Chimney + gentle aromatic steam when crafting or idle
      const chX = cx - 10 * z;
      const chY = baseY - wallH - roofH - 2 * z;
      drawIsoBox(chX, chY + 8 * z, 9 * z, 5 * z, 11 * z, '#D7C8BA', '#C87D65', '#A55E49');
      const active = b.queue && b.queue.length > 0;
      const puffs = active ? 3 : 1;
      for (let s = 0; s < puffs; s++) {
        const p = (animTime * 0.65 + s * 0.33) % 1;
        ctx.beginPath();
        ctx.arc(chX + Math.sin(p * 4) * 4 * z, chY - (6 + p * 18) * z, (3 + p * 4.5) * z, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 248, 245, ' + (0.58 * (1 - p)).toFixed(2) + ')';
        ctx.fill();
      }
    } else if (b.typeId === 'garden-tearoom') {
      // Glass conservatory trim highlight
      ctx.strokeStyle = '#FAF8F5';
      ctx.lineWidth = 1.4 * z;
      ctx.strokeRect(cx - 22 * z, baseY - wallH + 2 * z, 44 * z, wallH * 0.45);
    }
  }

  function drawProductGlyph(x, y, productId, r) {
    ctx.save();
    ctx.translate(x, y);
    const s = r * 0.62;
    if (productId === 'fine-flour') {
      // Warm cream flour sack tied with twine
      ctx.fillStyle = '#EBD9B7';
      ctx.strokeStyle = '#9C7C54';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.7, -s * 0.45, s * 1.4, s * 1.25, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(-s * 0.45, -s * 0.72, s * 0.9, s * 0.28);
    } else if (productId === 'black-tea-blend' || productId === 'earl-grey-tin') {
      // Iconic aqua & champagne-gold Earl Grey tea canister
      ctx.fillStyle = productId === 'earl-grey-tin' ? '#58B4B4' : '#6A8F6B';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-s * 0.65, -s * 0.55, s * 1.3, s * 1.3, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(-s * 0.5, -s * 0.82, s, s * 0.28);
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.24, 0, Math.PI * 2); ctx.fill();
    } else if (productId === 'fresh-milk') {
      // Cream glass milk bottle
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#5BA9AD';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.48, -s * 0.35, s * 0.96, s * 1.15, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#66CCCC';
      ctx.fillRect(-s * 0.32, -s * 0.8, s * 0.64, s * 0.45);
    } else if (productId === 'valley-honey') {
      // Golden honey jar
      ctx.fillStyle = '#E6B442';
      ctx.strokeStyle = '#9E7320';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, -s * 0.45, s * 1.24, s * 1.2, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FAF6EB';
      ctx.fillRect(-s * 0.52, -s * 0.72, s * 1.04, s * 0.26);
    } else if (productId === 'butter-scone' || productId === 'strawberry-tart') {
      // Warm golden baked pastry with jam dollop
      ctx.fillStyle = '#DCA562';
      ctx.strokeStyle = '#946332';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.75, Math.PI, 0);
      ctx.lineTo(s * 0.75, s * 0.55);
      ctx.lineTo(-s * 0.75, s * 0.55);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = productId === 'strawberry-tart' ? '#C95A55' : '#FFFDF5';
      ctx.beginPath(); ctx.arc(0, -s * 0.15, s * 0.34, 0, Math.PI * 2); ctx.fill();
    } else if (productId === 'earl-grey-chocolate') {
      ctx.fillStyle = '#6B493C';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.55, -s * 0.75, s * 1.1, s * 1.5, 2.5);
      ctx.fill(); ctx.stroke();
    } else {
      // Elegant teacup / afternoon tea emblem
      ctx.fillStyle = '#FAF6EC';
      ctx.strokeStyle = '#45A9A9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.68, 0, Math.PI);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawReadyBubble(x, y, productId, count, z) {
    ctx.save();
    const r = 19 * Math.min(z, 1.15);
    // Subtle breathing aura
    const auraR = r + 3 + (Math.sin(animTime * 4.5) * 0.5 + 0.5) * 5;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.24)';
    ctx.fill();

    // Cream & antique-brass circular medallion
    ctx.fillStyle = 'rgba(255, 252, 244, 0.98)';
    ctx.strokeStyle = '#C99E30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(x - 5, y + r - 1);
    ctx.lineTo(x + 5, y + r - 1);
    ctx.lineTo(x, y + r + 6);
    ctx.closePath();
    ctx.fillStyle = '#C99E30';
    ctx.fill();

    // Product 3D PNG thumbnail if registered, otherwise illustrated miniature product glyph (zero plain text!)
    const prodImg = EGV.ASSETS && EGV.ASSETS.getProductImage ? EGV.ASSETS.getProductImage(productId) : null;
    if (prodImg) {
      const dim = r * 1.42;
      ctx.drawImage(prodImg, x - dim * 0.5, y - dim * 0.5, dim, dim);
    } else {
      drawProductGlyph(x, y, productId, r);
    }

    // Crisp corner count badge when count > 1
    if (count > 1) {
      const bx = x + r * 0.68;
      const by = y + r * 0.62;
      ctx.fillStyle = '#C87D65';
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '700 9.5px "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×' + count, bx, by + 0.5);
    }
    ctx.restore();
  }

  const VILLAGER_SPRITE_IDS = [
    'villager-gentleman',
    'villager-lady',
    'villager-baker',
    'villager-gardener',
  ];

  function drawRoyalTeaBubble(bx, by, z, phase) {
    const teaBubbleImg = EGV.ASSETS && EGV.ASSETS.getUiIconImage ? EGV.ASSETS.getUiIconImage('bubble-tea') : null;
    if (teaBubbleImg) {
      const tVil = (global.EGV_TUNING && global.EGV_TUNING.villagers) || {};
      const dim = (tVil.bubbleSize != null ? tVil.bubbleSize : 23) * z;
      ctx.drawImage(teaBubbleImg, bx - dim * 0.5, by - dim * 0.5, dim, dim);
      return;
    }
    const bw = 28 * z;
    const bh = 23 * z;
    const rx = bx - bw * 0.5;
    const ry = by - bh * 0.5;
    const glow = 0.22 + (Math.sin(animTime * 3.4 + phase) * 0.5 + 0.5) * 0.16;

    ctx.save();
    // Soft warm breathing golden aura behind badge
    ctx.fillStyle = 'rgba(212, 175, 55, ' + glow.toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(bx, by, bw * 0.68, bh * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream parchment pill body with subtle drop shadow & bottom pointer tail
    ctx.shadowColor = 'rgba(66, 52, 28, 0.24)';
    ctx.shadowBlur = 6 * z;
    ctx.shadowOffsetY = 2 * z;

    const grad = ctx.createLinearGradient(bx, ry, bx, ry + bh);
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(1, '#F5ECD9');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = Math.max(1.2, 1.5 * z);

    roundRect(rx, ry, bw, bh, 9 * z);
    ctx.fill();
    ctx.stroke();

    // Pointer tail at bottom center
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.moveTo(bx - 3.6 * z, ry + bh - 0.8 * z);
    ctx.lineTo(bx, ry + bh + 4.4 * z);
    ctx.lineTo(bx + 3.6 * z, ry + bh - 0.8 * z);
    ctx.closePath();
    ctx.fillStyle = '#F5ECD9';
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = Math.max(1.0, 1.2 * z);
    ctx.beginPath();
    ctx.moveTo(bx - 3.6 * z, ry + bh - 0.4 * z);
    ctx.lineTo(bx, ry + bh + 4.4 * z);
    ctx.lineTo(bx + 3.6 * z, ry + bh - 0.4 * z);
    ctx.stroke();

    // Inner delicate champagne-gold hairline frame
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
    ctx.lineWidth = Math.max(0.7, 0.85 * z);
    roundRect(rx + 2.2 * z, ry + 2.2 * z, bw - 4.4 * z, bh - 4.4 * z, 6.8 * z);
    ctx.stroke();

    // Miniature Lake-Aqua & Gold English Teacup inside the badge
    const cy = by + 3.2 * z;
    // Saucer
    ctx.fillStyle = '#D4AF37';
    ctx.beginPath();
    ctx.ellipse(bx - 0.5 * z, cy + 3.2 * z, 7.2 * z, 1.7 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cup handle
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = Math.max(1.0, 1.3 * z);
    ctx.beginPath();
    ctx.arc(bx + 4.8 * z, cy - 0.6 * z, 2.5 * z, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Aqua teacup bowl
    ctx.fillStyle = '#66CCCC';
    ctx.strokeStyle = '#3F9A9A';
    ctx.lineWidth = Math.max(0.7, 0.85 * z);
    ctx.beginPath();
    ctx.moveTo(bx - 5.2 * z, cy - 3.2 * z);
    ctx.lineTo(bx + 4.4 * z, cy - 3.2 * z);
    ctx.quadraticCurveTo(bx + 4.0 * z, cy + 2.6 * z, bx - 0.4 * z, cy + 2.6 * z);
    ctx.quadraticCurveTo(bx - 4.8 * z, cy + 2.6 * z, bx - 5.2 * z, cy - 3.2 * z);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold teacup rim highlight
    ctx.strokeStyle = '#E6C65C';
    ctx.lineWidth = Math.max(0.9, 1.1 * z);
    ctx.beginPath();
    ctx.moveTo(bx - 5.0 * z, cy - 3.1 * z);
    ctx.lineTo(bx + 4.2 * z, cy - 3.1 * z);
    ctx.stroke();

    // Two gentle animated golden steam curls rising from the teacup
    const steamShift = Math.sin(animTime * 4.2 + phase) * 1.1 * z;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
    ctx.lineWidth = Math.max(0.85, 1.05 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 2.2 * z, cy - 5.2 * z);
    ctx.quadraticCurveTo(bx - 3.4 * z + steamShift, cy - 7.4 * z, bx - 1.8 * z, cy - 9.4 * z);
    ctx.moveTo(bx + 1.4 * z, cy - 5.4 * z);
    ctx.quadraticCurveTo(bx + 2.6 * z - steamShift, cy - 7.6 * z, bx + 1.2 * z, cy - 9.6 * z);
    ctx.stroke();

    // Tiny twinkling champagne-gold 4-point star accent
    const starAlpha = 0.55 + 0.45 * Math.sin(animTime * 5.2 + phase);
    ctx.fillStyle = 'rgba(212, 175, 55, ' + starAlpha.toFixed(2) + ')';
    const sx = bx + 7.8 * z;
    const sy = by - 5.4 * z;
    const sr = 2.4 * z;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
    ctx.lineTo(sx + sr, sy);
    ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
    ctx.lineTo(sx, sy + sr);
    ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
    ctx.lineTo(sx - sr, sy);
    ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawVillager(v, z, isRainy) {
    const pt = gridToScreen(v.gx, v.gy);
    const isStepping = v.visitState === 'entering' || v.visitState === 'leaving' || v.mode === 'walk';
    const cycle = v.walkCycle || 0;
    const facing = v.facing || 1;
    const footY = pt.y + TILE_H * 0.5 * z;
    const alpha = v.alpha !== undefined ? v.alpha : 1;
    if (alpha <= 0.01) return;

    const idNum = parseInt(String(v.id || '0').replace(/\D/g, ''), 10) || 0;
    const spriteId = v.spriteId || VILLAGER_SPRITE_IDS[idNum % VILLAGER_SPRITE_IDS.length];
    const vImg = EGV.ASSETS && EGV.ASSETS.getCharacterImage ? EGV.ASSETS.getCharacterImage(spriteId) : null;

    if (vImg) {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Happy Q-bounce jump & elastic squash/stretch when rewarded
      let jumpY = 0;
      let sx = 1;
      let sy = 1;
      if (v.visitState === 'happy' && v.happyJump > 0) {
        const ht = v.happyJump;
        jumpY = Math.sin(ht * Math.PI) * 11.5 * z;
        const sq = Math.sin(ht * Math.PI * 2) * 0.10;
        sx = 1 - sq;
        sy = 1 + sq;
      }

      // Soft grounded contact shadow beneath shoes (shrinks subtly during happy jump)
      const shScale = Math.max(0.65, 1 - jumpY / (30 * z));
      ctx.fillStyle = 'rgba(26, 38, 30, 0.27)';
      ctx.beginPath();
      ctx.ellipse(pt.x + 1.2 * z, footY + 0.6 * z, 7.0 * shScale * z, 3.0 * shScale * z, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Gentle stepping sway when entering/leaving, ultra-subtle breathing micro-float when waiting at doorstep
      const stepLift = isStepping
        ? Math.abs(Math.sin(cycle)) * 1.15 * z
        : Math.sin(animTime * 2.2 + (v.phase || 0)) * 0.55 * z;
      const swayRad = isStepping ? Math.sin(cycle) * 0.048 : 0;
      const tVil = (global.EGV_TUNING && global.EGV_TUNING.villagers) || {};
      const vh = (tVil.height != null ? tVil.height : 23.5) * z;
      const vw = vh * (vImg.naturalWidth / vImg.naturalHeight);

      ctx.save();
      ctx.translate(pt.x, footY + 1.2 * z - stepLift - jumpY);
      ctx.rotate(swayRad);
      ctx.scale((facing < 0 ? -1 : 1) * sx, sy);
      ctx.drawImage(vImg, -vw * 0.5, -vh, vw, vh);
      ctx.restore();

      // Upgraded Royal Cream Parchment Tea-Cup Speech Bubble Badge above the villager's hat
      if (v.hasBubble) {
        const bx = pt.x;
        const by = footY - vh - (tVil.bubbleOffY != null ? tVil.bubbleOffY : 11.5) * z + Math.sin(animTime * 3.2 + (v.phase || 0)) * 1.5 * z;
        drawRoyalTeaBubble(bx, by, z, v.phase || 0);
        hitRegions.villagers.push({ villager: v, x: bx, y: by, r: Math.max(24, 20 * z) });
      }
      ctx.restore();
      return;
    }

    const strideShift = isStepping ? Math.sin(cycle) * 2.2 * z : 0;
    const subtleStepLift = isStepping ? Math.abs(Math.sin(cycle)) * 0.55 * z : 0;
    const isLady = idNum % 2 === 1;
    const coatColor = v.coatColor || '#5D8B8E';
    const hatColor = v.hatColor || '#424B4F';

    // Grounded directional contact shadow beneath feet
    ctx.fillStyle = 'rgba(28, 40, 32, 0.26)';
    ctx.beginPath();
    ctx.ellipse(pt.x + 1.5 * z, footY + 0.5 * z, 6.2 * z, 2.8 * z, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Alternating stepping shoes/boots (planted firmly when idle)
    ctx.strokeStyle = '#3B322C';
    ctx.lineWidth = Math.max(1.4, 1.9 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x - 1.6 * z, footY - 4.8 * z);
    ctx.lineTo(pt.x - 1.6 * z + strideShift, footY - 0.4 * z);
    ctx.moveTo(pt.x + 1.6 * z, footY - 4.8 * z);
    ctx.lineTo(pt.x + 1.6 * z - strideShift, footY - 0.4 * z);
    ctx.stroke();

    const baseY = footY - 2.6 * z - subtleStepLift;

    if (isLady) {
      // Graceful flared British A-line dress & capelet
      ctx.fillStyle = coatColor;
      ctx.strokeStyle = 'rgba(42, 40, 38, 0.45)';
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2.8 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 2.8 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 6.2 * z, baseY - 1.2 * z);
      ctx.quadraticCurveTo(pt.x, baseY + 0.4 * z, pt.x - 6.2 * z, baseY - 1.2 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream lace apron / collar highlight
      ctx.fillStyle = '#FAF4E6';
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.6 * z, baseY - 10.6 * z, 3.2 * z, 1.8 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tailored British gentleman tweed overcoat with lapel & scarf
      ctx.fillStyle = coatColor;
      ctx.strokeStyle = 'rgba(42, 44, 46, 0.45)';
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 4.4 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 4.4 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 4.8 * z, baseY - 2.2 * z);
      ctx.lineTo(pt.x - 4.8 * z, baseY - 2.2 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream scarf + golden coat buttons
      ctx.fillStyle = '#FAF4E6';
      ctx.fillRect(pt.x - 2.2 * z + facing * 0.5 * z, baseY - 12.2 * z, 4.4 * z, 2.2 * z);
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.6 * z, baseY - 8.2 * z, 0.85 * z, 0, Math.PI * 2);
      ctx.arc(pt.x + facing * 0.6 * z, baseY - 5.6 * z, 0.85 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm sculpted head with subtle hair back
    ctx.fillStyle = '#6B5240';
    ctx.beginPath();
    ctx.arc(pt.x - facing * 0.6 * z, baseY - 14.8 * z, 3.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5DFCA';
    ctx.beginPath();
    ctx.arc(pt.x + facing * 0.5 * z, baseY - 15 * z, 3.6 * z, 0, Math.PI * 2);
    ctx.fill();

    // British Hats or Pastel Rain Umbrella
    if (isRainy) {
      // Delicate parasol/umbrella canopy + handle
      ctx.strokeStyle = '#6E5644';
      ctx.lineWidth = 1.1 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x + facing * 2 * z, baseY - 9 * z);
      ctx.lineTo(pt.x + facing * 1 * z, baseY - 20 * z);
      ctx.stroke();
      ctx.fillStyle = coatColor;
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.8 * z, baseY - 18.8 * z, 7.8 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FAF6EB';
      ctx.lineWidth = 0.9 * z;
      ctx.stroke();
    } else if (isLady) {
      // Wide-brim English garden tea hat with champagne-gold ribbon
      ctx.fillStyle = '#F4ECDC';
      ctx.strokeStyle = '#9C8A6B';
      ctx.lineWidth = 0.75 * z;
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.4 * z, baseY - 18 * z, 6.2 * z, 2.0 * z, facing * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.4 * z, baseY - 19 * z, 2.7 * z, Math.PI, 0);
      ctx.fill();
    } else {
      // Classic British bowler / derby hat with ribbon
      ctx.fillStyle = hatColor;
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.4 * z, baseY - 17.8 * z, 4.8 * z, 1.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.4 * z, baseY - 18.2 * z, 3.2 * z, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 0.8 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2.4 * z + facing * 0.4 * z, baseY - 18.4 * z);
      ctx.lineTo(pt.x + 2.4 * z + facing * 0.4 * z, baseY - 18.4 * z);
      ctx.stroke();
    }

    // Clickable speech bubble easter egg!
    if (v.hasBubble) {
      const bx = pt.x;
      const by = baseY - 30 * z + Math.sin(animTime * 4 + v.phase) * 2 * z;
      ctx.fillStyle = 'rgba(250, 248, 245, 0.94)';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.5;
      roundRect(bx - 12 * z, by - 9 * z, 24 * z, 18 * z, 8 * z);
      ctx.fill();
      ctx.stroke();

      // Three minimal gold dots
      ctx.fillStyle = '#C87D65';
      [-4, 0, 4].forEach(function (dx) {
        ctx.beginPath();
        ctx.arc(bx + dx * z, by, 1.5 * z, 0, Math.PI * 2);
        ctx.fill();
      });

      hitRegions.villagers.push({ villager: v, x: bx, y: by, r: Math.max(26, 22 * z) });
    }
  }

  function drawSoftZoneGuide(typeId, z) {
    const def = EGV.DATA.BUILDINGS[typeId];
    if (!def) return;
    const zoneMap = {
      farm: { minX: 4, maxX: 8, minY: 10, maxY: 15, label: '推薦分區：種植農業區', fill: 'rgba(138, 178, 122, 0.14)', stroke: '#6E9A62' },
      housing: { minX: 4, maxX: 8, minY: 4, maxY: 8, label: '推薦分區：住宅生活區', fill: 'rgba(200, 125, 101, 0.13)', stroke: '#C87D65' },
      workshop: { minX: 10, maxX: 14, minY: 4, maxY: 8, label: '推薦分區：溪畔工坊區', fill: 'rgba(102, 204, 204, 0.14)', stroke: '#45A9A9' },
      community: { minX: 10, maxX: 13, minY: 10, maxY: 13, label: '推薦分區：中央廣場地標區', fill: 'rgba(212, 175, 55, 0.14)', stroke: '#C49A28' },
    };
    const cfg = zoneMap[def.category];
    if (!cfg) return;

    const vTop = gridToScreen(cfg.minX, cfg.minY);
    const vRight = gridToScreen(cfg.maxX + 1, cfg.minY);
    const vBot = gridToScreen(cfg.maxX + 1, cfg.maxY + 1);
    const vLeft = gridToScreen(cfg.minX, cfg.maxY + 1);
    const mid = gridToScreen((cfg.minX + cfg.maxX + 1) * 0.5, cfg.minY + 0.35);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(vTop.x, vTop.y);
    ctx.lineTo(vRight.x, vRight.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.lineTo(vLeft.x, vLeft.y);
    ctx.closePath();
    ctx.fillStyle = cfg.fill;
    ctx.fill();
    ctx.strokeStyle = cfg.stroke;
    ctx.lineWidth = 1.6 * z;
    ctx.setLineDash([6 * z, 4 * z]);
    ctx.stroke();
    ctx.restore();

    deferredTags.push({
      x: mid.x,
      y: mid.y - 6 * z,
      label: cfg.label,
      accent: cfg.stroke,
    });
  }

  function drawPlacementPreview(state, interaction) {
    if (!interaction) return;
    const z = camera.zoom;

    // Phase 2: Highlight all currently selected buildings in Multi-Select Edit Mode
    if (interaction.mode === 'edit' && interaction.multiSelect && interaction.selectedUids && interaction.selectedUids.length) {
      const selectedObjs = state.buildings.filter(function (b) {
        return interaction.selectedUids.indexOf(b.uid) !== -1;
      });
      selectedObjs.forEach(function (b) {
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const sz = def ? def.size : 1;
        const bp = gridToScreen(b.gx, b.gy);
        drawDiamond(bp.x, bp.y, TILE_W * sz * z, TILE_H * sz * z, 'rgba(102, 204, 204, 0.28)', '#D4AF37', 2.2 * z);
      });

      // Draw full batch destination footprint preview when moving multiple items together
      if (interaction.batchMoving && interaction.previewTile && selectedObjs.length) {
        const tile = interaction.previewTile;
        const anchor = EGV.STATE.getBatchAnchor(selectedObjs);
        const valid = EGV.STATE.canPlaceBatch(state, selectedObjs, tile.gx, tile.gy);
        const fill = valid ? 'rgba(102, 204, 204, 0.42)' : 'rgba(200, 125, 101, 0.45)';
        const stroke = valid ? '#3FA6A6' : '#A65E48';
        selectedObjs.forEach(function (b) {
          const def = EGV.DATA.BUILDINGS[b.typeId];
          const sz = def ? def.size : 1;
          const tp = gridToScreen(tile.gx + (b.gx - anchor.gx), tile.gy + (b.gy - anchor.gy));
          drawDiamond(tp.x, tp.y, TILE_W * sz * z, TILE_H * sz * z, fill, stroke, 2.2 * z);
        });
        if (interaction.pendingConfirm) {
          const hp = gridToScreen(tile.gx, tile.gy);
          drawFloatingTag(
            hp.x,
            hp.y - 16 * z,
            valid ? '再次點擊或按「確認整批搬移」' : '部分格位不可放置',
            valid ? '#3FA6A6' : '#A65E48'
          );
        }
      }
      return;
    }

    let typeId = null;
    let ignoreUid = null;
    if (interaction.mode === 'place' && interaction.placingType) {
      typeId = interaction.placingType;
    } else if (interaction.mode === 'edit' && interaction.movingBuilding) {
      typeId = interaction.movingBuilding.typeId;
      ignoreUid = interaction.movingBuilding.uid;
    }
    if (!typeId) return;

    // Soft non-restrictive zone recommendation overlay (ONLY visible while placing/moving a building!)
    drawSoftZoneGuide(typeId, z);

    if (!interaction.previewTile) return;
    const tile = interaction.previewTile;
    const def = EGV.DATA.BUILDINGS[typeId];
    const size = def ? def.size : 1;
    const valid = EGV.STATE.canPlaceBuilding(state, typeId, tile.gx, tile.gy, ignoreUid);
    const pt = gridToScreen(tile.gx, tile.gy);
    const fill = valid ? 'rgba(102, 204, 204, 0.38)' : 'rgba(200, 125, 101, 0.42)';
    const stroke = valid ? '#3FA6A6' : '#A65E48';
    drawDiamond(pt.x, pt.y, TILE_W * size * z, TILE_H * size * z, fill, stroke, (interaction.pendingConfirm ? 3 : 2.2) * z);
    if (interaction.pendingConfirm) {
      drawFloatingTag(
        pt.x,
        pt.y - 14 * z,
        valid ? '再次點擊或按「確認放置」' : '此格不可放置',
        valid ? '#3FA6A6' : '#A65E48'
      );
    }
  }

  function drawWeatherEffects(weatherId, dt) {
    if (weatherId === 'dusk') {
      ctx.fillStyle = 'rgba(228, 165, 96, 0.14)';
      ctx.fillRect(0, 0, width, height);
    } else if (weatherId === 'rainy') {
      ctx.fillStyle = 'rgba(98, 145, 152, 0.12)';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(240, 249, 250, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const d = raindrops[i];
        d.y += d.speed * dt;
        d.x -= d.speed * 0.22 * dt;
        if (d.y > 1) {
          d.y = -0.05;
          d.x = Math.random() * 1.15;
        }
        const rx = d.x * width;
        const ry = d.y * height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - d.len * 0.24, ry + d.len);
      }
      ctx.stroke();
    }
  }

  function drawFloatingTexts(state) {
    ctx.save();
    ctx.font = '700 13px "PingFang TC", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < state.floatingTexts.length; i++) {
      const f = state.floatingTexts[i];
      const pt = gridToScreen(f.gx, f.gy);
      const alpha = Math.max(0, 1 - f.age / f.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(250, 248, 245, 0.9)';
      const w = ctx.measureText(f.text).width + 14;
      roundRect(pt.x - w * 0.5, pt.y - 24 - f.age * 36, w, 21, 10);
      ctx.fill();
      ctx.fillStyle = f.color || '#3FA6A6';
      ctx.fillText(f.text, pt.x, pt.y - 10 - f.age * 36);
    }
    ctx.restore();
  }

  function drawFireworks(state) {
    if (!state.fireworks || state.fireworks.length === 0) return;
    ctx.save();
    for (let i = 0; i < state.fireworks.length; i++) {
      const p = state.fireworks[i];
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function triggerCropHarvestAnim(gx, gy, cropId) {
    const paletteMap = {
      'assam-tea': ['#6C9470', '#8CC082', '#FAF6E8'],
      'golden-wheat': ['#E6C465', '#F6E198', '#C6993B'],
      bergamot: ['#C9C652', '#7BA56E', '#F4E98C'],
      'wild-strawberry': ['#D45E56', '#7DA478', '#FFF8F2'],
      'lavender-chamomile': ['#A18EC6', '#FFFDF7', '#E6C15A'],
    };
    const colors = paletteMap[cropId] || ['#7A9A82', '#D4AF37', '#FAF8F5'];
    const bits = [];
    for (let i = 0; i < 8; i++) {
      const angle = -Math.PI * 0.88 + (i / 7) * Math.PI * 0.76 + (Math.random() - 0.5) * 0.25;
      const speed = 28 + Math.random() * 34;
      bits.push({
        ox: (Math.random() - 0.5) * 10,
        oy: -6 - Math.random() * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        w: 3.2 + Math.random() * 2.4,
        h: 1.8 + Math.random() * 1.4,
        color: colors[i % colors.length],
        isSparkle: i >= 6,
      });
    }
    cropHarvestAnims.push({
      gx: gx,
      gy: gy,
      cropId: cropId,
      age: 0,
      duration: 0.32,
      bits: bits,
    });
  }

  function drawCropHarvestAnims(dt) {
    if (!cropHarvestAnims.length) return;
    const z = camera.zoom;
    const h = TILE_H * z;
    for (let i = cropHarvestAnims.length - 1; i >= 0; i--) {
      const a = cropHarvestAnims[i];
      a.age += dt;
      if (a.age >= a.duration + 0.18) {
        cropHarvestAnims.splice(i, 1);
        continue;
      }
      const pt = gridToScreen(a.gx, a.gy);
      const rootX = pt.x;
      const rootY = pt.y + h * 0.66;

      // 1. Tactile plant body: 0..0.22 squash charge -> 0.22..0.68 root-pivot wobble (-8deg..+6deg) -> 0.68..1.0 spring pop-up
      if (a.age < a.duration) {
        const u = a.age / a.duration;
        const cropImg = EGV.ASSETS.getCropImage(a.cropId);
        if (cropImg) {
          let sx = 1;
          let sy = 1;
          let rotRad = 0;
          let liftY = 0;
          let alpha = 1;
          if (u < 0.22) {
            const p = Math.sin((u / 0.22) * Math.PI * 0.5);
            sx = 1 + 0.16 * p;
            sy = 1 - 0.18 * p;
          } else if (u < 0.68) {
            const p = (u - 0.22) / 0.46;
            // Snappy damped wobble hitting approx -8 deg -> +6 deg -> -2.5 deg
            const deg = -8.5 * Math.sin(p * Math.PI * 2.35) * Math.exp(-p * 0.85);
            rotRad = (deg * Math.PI) / 180;
            const spring = Math.exp(-p * 3.5);
            sx = 1 + 0.08 * spring;
            sy = 1 - 0.08 * spring;
          } else {
            const p = (u - 0.68) / 0.32;
            const easeOut = 1 - Math.pow(1 - p, 2);
            liftY = -22 * easeOut * z;
            sx = 0.92 - 0.32 * p;
            sy = 1.14 - 0.52 * p;
            alpha = Math.max(0, 1 - p * p);
          }

          const cw = TILE_W * 0.72 * 0.90 * z;
          const ch = cw * (cropImg.naturalHeight / cropImg.naturalWidth);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(rootX, rootY + liftY);
          ctx.rotate(rotRad);
          ctx.scale(sx, sy);
          ctx.drawImage(cropImg, -cw * 0.5, -ch + 2.5 * z, cw, ch);
          ctx.restore();
        }
      }

      // 2. Micro leaf / petal / sparkle burst particles drifting off the shaken plant
      const pLife = a.duration + 0.18;
      const pAlpha = Math.max(0, 1 - Math.pow(a.age / pLife, 1.4));
      ctx.save();
      ctx.globalAlpha = pAlpha;
      for (let j = 0; j < a.bits.length; j++) {
        const bit = a.bits[j];
        bit.ox += bit.vx * dt;
        bit.oy += bit.vy * dt;
        bit.vy += 125 * dt;
        bit.rot += bit.vrot * dt;
        const bx = rootX + bit.ox * z;
        const by = rootY + bit.oy * z;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(bit.rot);
        ctx.fillStyle = bit.color;
        if (bit.isSparkle) {
          ctx.beginPath();
          ctx.arc(0, 0, bit.h * z, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, bit.w * 0.5 * z, bit.h * 0.5 * z, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function render(state, interaction, dt) {
    if (!ctx) return;
    animTime += dt;

    // Gentle scenic camera drift while on Title/Splash Screen
    if (splashDrift) {
      const basePt = isoRaw(9.5, 8.8);
      camera.x = -basePt.x + Math.sin(animTime * 0.22) * 54;
      camera.y = -basePt.y + 18 + Math.cos(animTime * 0.17) * 24;
      camera.zoom = width < 760 ? 0.8 : 1.02;
    } else if (cameraTarget) {
      const ease = Math.min(1, dt * 6.5);
      camera.x += (cameraTarget.x - camera.x) * ease;
      camera.y += (cameraTarget.y - camera.y) * ease;
      camera.zoom += (cameraTarget.zoom - camera.zoom) * ease;
      if (
        Math.abs(cameraTarget.x - camera.x) < 1 &&
        Math.abs(cameraTarget.y - camera.y) < 1 &&
        Math.abs(cameraTarget.zoom - camera.zoom) < 0.01
      ) {
        cameraTarget = null;
      }
    }
    clampCamera();

    // Reset dynamic hit regions & top-layer tags
    hitRegions.bubbles.length = 0;
    hitRegions.villagers.length = 0;
    hitRegions.zones.length = 0;
    hitRegions.buildings.length = 0;
    deferredTags.length = 0;

    ctx.save();
    ctx.scale(dpr, dpr);

    const weather = EGV.STATE.getCurrentWeather(state);
    drawBackdrop(weather.id);
    drawNorthernLandmarks(state);
    drawGroundGrid(state);

    // Draw flat ground-level paths first so villagers, fences & structures cleanly overlap
    const z = camera.zoom;
    const elevated = [];
    // Collect grounded outer Cotswold pine woodland, locked zone props & dynamic cream-white estate fences!
    collectOuterWoodlandProps(elevated);
    collectLockedZoneProps(state, interaction, elevated);
    collectEstateBoundaryFences(state, elevated);

    const cobSet = {};
    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i];
      if (b.typeId === 'cobblestone-path') {
        cobSet[b.gx + ',' + b.gy] = true;
      }
    }
    // Treat river bridge approaches as connected so cobblestone joins the bridge abutments cleanly
    for (let bi = 0; bi < EGV.DATA.BRIDGE_YS.length; bi++) {
      cobSet[EGV.DATA.RIVER_X + ',' + EGV.DATA.BRIDGE_YS[bi]] = true;
    }

    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i];
      if (b.typeId === 'cobblestone-path') {
        drawCobblestone(gridToScreen(b.gx, b.gy), z, b.gx, b.gy, cobSet);
      } else {
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const size = def ? def.size : 1;
        elevated.push({
          kind: 'building',
          ref: b,
          depth: b.gx + b.gy + (size - 1) * 1.1,
        });
      }
    }

    // Depth-sort 3D stone-and-oak river bridges alongside buildings & villagers so buildings behind the bridge never step onto it, while villagers walk cleanly on top!
    const riverX = EGV.DATA.RIVER_X;
    for (let bi = 0; bi < EGV.DATA.BRIDGE_YS.length; bi++) {
      const by = EGV.DATA.BRIDGE_YS[bi];
      elevated.push({
        kind: 'bridge',
        rx: riverX,
        by: by,
        depth: riverX + by - 0.5,
      });
    }

    const hideVillagers = EGV.DEV && EGV.DEV.areVillagersHidden && EGV.DEV.areVillagersHidden();
    if (!hideVillagers) {
      for (let i = 0; i < state.villagers.length; i++) {
        const v = state.villagers[i];
        elevated.push({
          kind: 'villager',
          ref: v,
          depth: v.gx + v.gy + 0.15,
        });
      }
    }

    elevated.sort(function (a, b) {
      return a.depth - b.depth;
    });

    const movingUid = interaction && interaction.movingBuilding ? interaction.movingBuilding.uid : null;
    const isRainy = weather.id === 'rainy';
    for (let i = 0; i < elevated.length; i++) {
      const item = elevated[i];
      if (item.kind === 'bridge') {
        drawSingleRiverBridge(item.rx, item.by, z);
      } else if (item.kind === 'villager') {
        drawVillager(item.ref, z, isRainy);
      } else if (item.kind === 'fence') {
        const pA = gridToScreen(item.a[0], item.a[1]);
        const pB = gridToScreen(item.b[0], item.b[1]);
        drawWoodenFenceSegment(pA.x, pA.y, pB.x, pB.y, z);
      } else if (item.kind === 'signpost') {
        drawDeedSignpost(item.gx, item.gy, item.zone, item.isHovered, z);
      } else if (item.kind === 'wild-prop') {
        const pt = gridToScreen(item.gx, item.gy);
        ctx.save();
        if (item.flip) {
          ctx.translate(pt.x, 0);
          ctx.scale(-1, 1);
          ctx.translate(-pt.x, 0);
        }
        if (item.propType === 'pine-tree') {
          drawPineTree(pt.x, pt.y + TILE_H * 0.55 * z, z * item.scale);
        } else {
          drawDecorSmall({ typeId: item.propType, gx: item.gx, gy: item.gy }, pt, z * item.scale);
        }
        ctx.restore();
      } else {
        const b = item.ref;
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const isSel = movingUid === b.uid;
        if (b.typeId === 'farmland') {
          drawFarmland(b, gridToScreen(b.gx, b.gy), z);
        } else if (def && def.size === 1) {
          drawDecorSmall(b, gridToScreen(b.gx, b.gy), z);
        } else {
          const isXray = !!(interaction && interaction.mode === 'edit' && interaction.xray);
          drawBuilding2x2(b, z, isSel, isXray, state);
        }
      }
    }

    drawCropHarvestAnims(dt);
    drawVipBalloon(state);
    drawPlacementPreview(state, interaction);
    drawJuiceParticles();
    drawWeatherEffects(weather.id, dt);
    // Soft valley mist rim vignette uniting the endless countryside horizon
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.36, width * 0.5, height * 0.5, Math.max(width, height) * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.75, 'rgba(218, 232, 224, 0.08)');
    vig.addColorStop(1, 'rgba(182, 206, 194, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    // Draw all floating nameplates on the topmost world layer so no roof or chimney ever clips them
    for (let i = 0; i < deferredTags.length; i++) {
      const t = deferredTags[i];
      drawFloatingTag(t.x, t.y, t.label, t.accent, t.iconKind, t.hasAlert);
    }
    drawFloatingTexts(state);
    drawFireworks(state);

    ctx.restore();
  }

  EGV.RENDERER = {
    camera: camera,
    hitRegions: hitRegions,
    init: init,
    resize: resize,
    centerCamera: centerCamera,
    clampCamera: clampCamera,
    setSplashDrift: setSplashDrift,
    panToGrid: panToGrid,
    cancelPan: cancelPan,
    getTileScreenCenter: getTileScreenCenter,
    gridToScreen: gridToScreen,
    screenToGrid: screenToGrid,
    triggerCropHarvestAnim: triggerCropHarvestAnim,
    render: render,
  };
})(window);
