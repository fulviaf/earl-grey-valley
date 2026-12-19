(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});
  const SAVE_KEY = 'earl_grey_valley_save_v1';

  function serialize(state) {
    const clean = {
      version: 1,
      coins: state.coins,
      xp: state.xp,
      level: state.level,
      ordersCompleted: state.ordersCompleted,
      speedupTickets: state.speedupTickets,
      endlessMode: !!state.endlessMode,
      carnivalCompleted: !!state.carnivalCompleted,
      siloLevel: state.siloLevel,
      barnLevel: state.barnLevel,
      silo: state.silo,
      unlockedCrops: state.unlockedCrops || ['assam-tea', 'golden-wheat'],
      barn: state.barn,
      materials: state.materials,
      unlockedZones: state.unlockedZones,
      buildings: state.buildings,
      nextBuildingUid: state.nextBuildingUid,
      selectedCrop: state.selectedCrop,
      avatarId: state.avatarId || 'butler-alfred',
      weatherIndex: state.weatherIndex,
      weatherTimer: state.weatherTimer,
      truckOrders: state.truckOrders,
      train: state.train,
      carnivalCrates: state.carnivalCrates,
      ftue: state.ftue,
      vip: state.vip,
      lastSavedAt: Date.now(),
    };
    return JSON.stringify(clean);
  }

  function hydrate(rawJson) {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.buildings)) {
      throw new Error('存檔格式不正確，請確認為《伯爵茶山谷》匯出的 JSON 備份。');
    }
    const base = EGV.STATE.createInitialState();
    const merged = Object.assign({}, base, parsed);
    merged.silo = Object.assign({}, base.silo, parsed.silo || {});
    if (Array.isArray(parsed.unlockedCrops)) {
      merged.unlockedCrops = parsed.unlockedCrops.slice();
    } else {
      // Backward compatibility for older saves without unlockedCrops
      const inferred = ['assam-tea', 'golden-wheat'];
      Object.keys(merged.silo).forEach(function (cid) {
        if ((merged.silo[cid] || 0) > 0 && inferred.indexOf(cid) === -1) inferred.push(cid);
      });
      merged.unlockedCrops = inferred;
    }
    merged.barn = Object.assign({}, base.barn, parsed.barn || {});
    merged.materials = Object.assign({}, base.materials, parsed.materials || {});
    merged.train = Object.assign({}, base.train, parsed.train || {});
    // Backward compatibility: older saves without `ftue` default to completed so returning players aren't interrupted
    merged.ftue = parsed.ftue
      ? Object.assign({}, base.ftue, parsed.ftue)
      : { active: false, step: 4, substage: 0, completed: true, fastGrowUid: null };
    merged.vip = Object.assign({}, base.vip, parsed.vip || {});
    merged.villagers = [];
    merged.floatingTexts = [];
    merged.fireworks = [];
    merged.speedMultiplier = 1;
    // Always start with no seed pre-selected so tapping empty farmland opens the 3D seed selector first
    merged.selectedCrop = null;

    // Gentle offline catch-up (up to 10 minutes) for crops & active workshop jobs
    if (parsed.lastSavedAt) {
      const elapsedSec = Math.min(600, Math.max(0, (Date.now() - parsed.lastSavedAt) / 1000));
      if (elapsedSec > 1) {
        merged.buildings.forEach(function (b) {
          if (b.typeId === 'farmland' && b.cropId) {
            const crop = EGV.DATA.CROPS[b.cropId];
            if (crop) {
              b.growElapsed = Math.min(crop.growTime, (b.growElapsed || 0) + elapsedSec);
            }
          } else if (b.queue && b.queue.length > 0) {
            let rem = elapsedSec;
            while (b.queue.length > 0 && rem > 0) {
              const job = b.queue[0];
              const need = job.duration - job.elapsed;
              if (rem >= need) {
                rem -= need;
                b.queue.shift();
                b.readyItems = b.readyItems || [];
                b.readyItems.push(job.productId);
              } else {
                job.elapsed += rem;
                rem = 0;
              }
            }
          }
        });
      }
    }

    return merged;
  }

  function save(state) {
    try {
      global.localStorage.setItem(SAVE_KEY, serialize(state));
      state.lastSavedAt = Date.now();
      return true;
    } catch (e) {
      return false;
    }
  }

  function load() {
    try {
      const raw = global.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return hydrate(raw);
    } catch (e) {
      return null;
    }
  }

  function clear() {
    try {
      global.localStorage.removeItem(SAVE_KEY);
    } catch (e) {
      // ignore storage errors in restricted contexts
    }
  }

  function downloadBackup(state) {
    const json = serialize(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'earl-grey-valley-save.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
  }

  function peekSaveMeta() {
    try {
      const raw = global.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.buildings)) return null;
      const lvIdx = Math.max(0, Math.min(EGV.DATA.LEVELS.length - 1, (parsed.level || 1) - 1));
      const lvDef = EGV.DATA.LEVELS[lvIdx];
      const stats = EGV.STATE.getPopulationStats(parsed);
      return {
        level: parsed.level || 1,
        title: lvDef ? lvDef.title : '河畔小茶園',
        pop: stats.pop,
        maxPop: stats.maxPop,
        coins: parsed.coins || 0,
        lastSavedAt: parsed.lastSavedAt || Date.now(),
      };
    } catch (e) {
      return null;
    }
  }

  EGV.STORAGE = {
    SAVE_KEY: SAVE_KEY,
    serialize: serialize,
    hydrate: hydrate,
    save: save,
    load: load,
    peekSaveMeta: peekSaveMeta,
    clear: clear,
    downloadBackup: downloadBackup,
  };
})(window);
