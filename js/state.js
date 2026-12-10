(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  function createInitialState() {
    const D = EGV.DATA;
    const state = {
      version: 1,
      coins: 320,
      xp: 0,
      level: 1,
      ordersCompleted: 0,
      speedupTickets: 3,
      endlessMode: false,
      carnivalCompleted: false,
      siloLevel: 0,
      barnLevel: 0,
      silo: {
        'assam-tea': 4,
        'golden-wheat': 4,
        bergamot: 0,
        'wild-strawberry': 0,
        'lavender-chamomile': 0,
      },
      unlockedCrops: ['assam-tea', 'golden-wheat'],
      barn: {
        'fine-flour': 1,
        'black-tea-blend': 1,
        'earl-grey-tin': 0,
        'bergamot-fruit-tea': 0,
        'royal-milk-tea': 0,
        'fresh-milk': 0,
        'valley-honey': 0,
        'butter-scone': 0,
        'strawberry-tart': 0,
        'royal-afternoon-tea': 0,
        'earl-grey-chocolate': 0,
        'bergamot-gelato': 0,
      },
      materials: {
        'red-brick': 2,
        'timber-plank': 2,
        'glass-pane': 1,
        'land-deed': 1,
      },
      unlockedZones: [],
      buildings: [],
      nextBuildingUid: 1,
      selectedCrop: 'assam-tea',
      weatherIndex: 0,
      weatherTimer: D.WEATHER_CYCLE[0].duration,
      truckOrders: [],
      train: {
        status: 'arrived', // 'arrived' | 'away'
        timer: 0,
        progress: 1, // 0..1 visual slide-in
        crates: [],
        pendingRewards: null,
        isCarnival: false,
      },
      carnivalCrates: D.CARNIVAL_CRATES.map(function (c) {
        return { itemId: c.itemId, qty: c.qty, label: c.label, loaded: false };
      }),
      ftue: {
        active: false,
        step: 0,
        substage: 0,
        completed: false,
        fastGrowUid: null,
      },
      vip: EGV.VIP ? EGV.VIP.createInitialVipState() : {
        active: false,
        cooldown: 65,
        timeLeft: 0,
        guestName: '',
        greeting: '',
        items: {},
        rewardCoins: 0,
        rewardTickets: 2,
        completedCount: 0,
        conservatoryUnlocked: false,
      },
      villagers: [],
      floatingTexts: [],
      fireworks: [],
      speedMultiplier: 1,
      lastSavedAt: Date.now(),
    };

    // Place scenic initial town layout inside 12x12 clearing (4..15, 4..15)
    function addInit(typeId, gx, gy, extra) {
      const b = createBuildingInstance(state, typeId, gx, gy);
      if (extra) {
        Object.keys(extra).forEach(function (k) {
          b[k] = extra[k];
        });
      }
      state.buildings.push(b);
      return b;
    }

    // Core starter workshops & cottage
    addInit('red-brick-cottage', 5, 5);
    addInit('tea-workshop', 9, 5);
    addInit('watermill', 13, 6);

    // Cobblestone promenade connecting cottage, tea workshop, mill & bridge
    const pathCoords = [
      [7, 6], [8, 6], [8, 7], [8, 8], [9, 8], [10, 8], [11, 8], [12, 8],
      [13, 8], [14, 8], [14, 9], [14, 10], [8, 9], [9, 9], [10, 9],
    ];
    pathCoords.forEach(function (p) {
      addInit('cobblestone-path', p[0], p[1]);
    });

    // Botanical accents
    addInit('blossom-tree', 7, 5);
    addInit('blossom-tree', 12, 5);
    addInit('blossom-tree', 12, 11);
    addInit('tea-hedge', 4, 10);
    addInit('tea-hedge', 4, 11);

    // 8 initial farmland plots — 4 already ripe so player can swipe-harvest immediately!
    const farmCoords = [
      [5, 10, 'assam-tea', 12],
      [6, 10, 'assam-tea', 12],
      [7, 10, 'golden-wheat', 20],
      [8, 10, 'golden-wheat', 20],
      [5, 11, 'golden-wheat', 10],
      [6, 11, 'assam-tea', 6],
      [7, 11, null, 0],
      [8, 11, null, 0],
    ];
    farmCoords.forEach(function (f) {
      addInit('farmland', f[0], f[1], {
        cropId: f[2],
        growElapsed: f[3],
      });
    });

    return state;
  }

  function createBuildingInstance(state, typeId, gx, gy) {
    const def = EGV.DATA.BUILDINGS[typeId];
    const inst = {
      uid: 'b-' + state.nextBuildingUid++,
      typeId: typeId,
      gx: gx,
      gy: gy,
    };
    if (typeId === 'farmland') {
      inst.cropId = null;
      inst.growElapsed = 0;
    }
    if (def && def.category === 'workshop') {
      inst.maxSlots = 3;
      inst.queue = []; // [{ productId, elapsed, duration }]
      inst.readyItems = []; // ['fine-flour', ...]
    }
    return inst;
  }

  function isRiverTile(gx, gy) {
    const D = EGV.DATA;
    return gx === D.RIVER_X && D.BRIDGE_YS.indexOf(gy) === -1;
  }

  function isBridgeTile(gx, gy) {
    const D = EGV.DATA;
    return gx === D.RIVER_X && D.BRIDGE_YS.indexOf(gy) !== -1;
  }

  function getZoneAt(gx, gy) {
    const zones = EGV.DATA.EXPANSION_ZONES;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (gx >= z.minX && gx <= z.maxX && gy >= z.minY && gy <= z.maxY) {
        return z;
      }
    }
    return null;
  }

  function isTileUnlocked(state, gx, gy) {
    const B = EGV.DATA.INITIAL_BOUNDS;
    if (gx < 0 || gy < 4 || gx >= EGV.DATA.GRID_SIZE || gy >= EGV.DATA.GRID_SIZE) {
      return false;
    }
    if (gx >= B.minX && gx <= B.maxX && gy >= B.minY && gy <= B.maxY) {
      return true;
    }
    const zone = getZoneAt(gx, gy);
    if (!zone) return false;
    return state.unlockedZones.indexOf(zone.id) !== -1;
  }

  function getBuildingAt(state, gx, gy, ignoreUid) {
    const list = state.buildings;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (ignoreUid && b.uid === ignoreUid) continue;
      const def = EGV.DATA.BUILDINGS[b.typeId];
      const size = def ? def.size : 1;
      if (gx >= b.gx && gx < b.gx + size && gy >= b.gy && gy < b.gy + size) {
        return b;
      }
    }
    return null;
  }

  function canPlaceBuilding(state, typeId, gx, gy, ignoreUid) {
    const def = EGV.DATA.BUILDINGS[typeId];
    if (!def) return false;
    const size = def.size || 1;
    for (let dx = 0; dx < size; dx++) {
      for (let dy = 0; dy < size; dy++) {
        const tx = gx + dx;
        const ty = gy + dy;
        if (!isTileUnlocked(state, tx, ty)) return false;
        if (isRiverTile(tx, ty) || isBridgeTile(tx, ty)) return false;
        if (getBuildingAt(state, tx, ty, ignoreUid)) return false;
      }
    }
    return true;
  }

  function getSiloUsed(state) {
    let total = 0;
    Object.keys(state.silo).forEach(function (k) {
      total += state.silo[k] || 0;
    });
    return total;
  }

  function getSiloCapacity(state) {
    const B = EGV.DATA.STORAGE_BASE;
    return B.siloInitial + state.siloLevel * B.stepIncrease;
  }

  function getBarnUsed(state) {
    let total = 0;
    Object.keys(state.barn).forEach(function (k) {
      total += state.barn[k] || 0;
    });
    return total;
  }

  function getBarnCapacity(state) {
    const B = EGV.DATA.STORAGE_BASE;
    return B.barnInitial + state.barnLevel * B.stepIncrease;
  }

  function getItemCount(state, itemId) {
    if (EGV.DATA.CROPS[itemId]) return state.silo[itemId] || 0;
    if (EGV.DATA.PRODUCTS[itemId]) return state.barn[itemId] || 0;
    if (EGV.DATA.MATERIALS[itemId]) return state.materials[itemId] || 0;
    return 0;
  }

  function canStoreItem(state, itemId, qty) {
    const add = qty || 1;
    if (EGV.DATA.CROPS[itemId]) {
      return getSiloUsed(state) + add <= getSiloCapacity(state);
    }
    if (EGV.DATA.PRODUCTS[itemId]) {
      return getBarnUsed(state) + add <= getBarnCapacity(state);
    }
    return true;
  }

  function addItem(state, itemId, qty, ignoreLimit) {
    const amount = qty || 1;
    if (!ignoreLimit && !canStoreItem(state, itemId, amount)) {
      return false;
    }
    if (EGV.DATA.CROPS[itemId]) {
      state.silo[itemId] = (state.silo[itemId] || 0) + amount;
      return true;
    }
    if (EGV.DATA.PRODUCTS[itemId]) {
      state.barn[itemId] = (state.barn[itemId] || 0) + amount;
      return true;
    }
    if (EGV.DATA.MATERIALS[itemId]) {
      state.materials[itemId] = (state.materials[itemId] || 0) + amount;
      return true;
    }
    return false;
  }

  function hasIngredients(state, reqMap) {
    const keys = Object.keys(reqMap);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (getItemCount(state, k) < reqMap[k]) return false;
    }
    return true;
  }

  function consumeIngredients(state, reqMap) {
    if (!hasIngredients(state, reqMap)) return false;
    Object.keys(reqMap).forEach(function (k) {
      const amt = reqMap[k];
      if (EGV.DATA.CROPS[k]) state.silo[k] = Math.max(0, (state.silo[k] || 0) - amt);
      else if (EGV.DATA.PRODUCTS[k]) state.barn[k] = Math.max(0, (state.barn[k] || 0) - amt);
      else if (EGV.DATA.MATERIALS[k]) state.materials[k] = Math.max(0, (state.materials[k] || 0) - amt);
    });
    return true;
  }

  function getBuildingCount(state, typeId) {
    let count = 0;
    for (let i = 0; i < state.buildings.length; i++) {
      if (state.buildings[i].typeId === typeId) count++;
    }
    return count;
  }

  function getBuildingCost(state, typeId) {
    const def = EGV.DATA.BUILDINGS[typeId];
    if (!def) return 0;
    const count = getBuildingCount(state, typeId);
    const step = def.costStep || 0;
    return def.cost + count * step;
  }

  function getPopulationStats(state) {
    let maxPop = 4;
    let happiness = 6;
    let farmCount = 0;
    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i];
      const def = EGV.DATA.BUILDINGS[b.typeId];
      if (!def) continue;
      if (def.popBonus) maxPop += def.popBonus;
      if (def.happinessBonus) happiness += def.happinessBonus;
      if (b.typeId === 'farmland') farmCount++;
    }
    const pop = Math.min(maxPop, Math.max(4, Math.round(maxPop * 0.85)));
    return {
      pop: pop,
      maxPop: maxPop,
      happiness: happiness,
      farmCount: farmCount,
      maxFarms: Math.min(EGV.DATA.BUILDINGS.farmland.maxCount, 6 + maxPop),
    };
  }

  function isCropUnlocked(state, cropId) {
    const def = EGV.DATA.CROPS[cropId];
    if (!def) return false;
    if (def.starterSeed) return true;
    const list = state.unlockedCrops || ['assam-tea', 'golden-wheat'];
    return list.indexOf(cropId) !== -1;
  }

  function getCurrentWeather(state) {
    const list = EGV.DATA.WEATHER_CYCLE;
    return list[state.weatherIndex % list.length];
  }

  EGV.STATE = {
    createInitialState: createInitialState,
    createBuildingInstance: createBuildingInstance,
    isRiverTile: isRiverTile,
    isBridgeTile: isBridgeTile,
    getZoneAt: getZoneAt,
    isTileUnlocked: isTileUnlocked,
    getBuildingAt: getBuildingAt,
    canPlaceBuilding: canPlaceBuilding,
    getSiloUsed: getSiloUsed,
    getSiloCapacity: getSiloCapacity,
    getBarnUsed: getBarnUsed,
    getBarnCapacity: getBarnCapacity,
    getItemCount: getItemCount,
    canStoreItem: canStoreItem,
    addItem: addItem,
    hasIngredients: hasIngredients,
    consumeIngredients: consumeIngredients,
    getBuildingCount: getBuildingCount,
    getBuildingCost: getBuildingCost,
    getPopulationStats: getPopulationStats,
    isCropUnlocked: isCropUnlocked,
    getCurrentWeather: getCurrentWeather,
  };
})(window);
