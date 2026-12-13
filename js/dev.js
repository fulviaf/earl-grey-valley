(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});
  const DEV_UNLOCK_KEY = 'earl_grey_valley_dev_unlock_v1';
  const DEV_SECRET = 'earlgrey';

  let paused = false;
  let devUnlocked = false;
  let cleanHud = false;
  let hideVillagers = false;

  function isLocalEnvironment() {
    try {
      const proto = global.location.protocol;
      const host = global.location.hostname;
      return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '';
    } catch (e) {
      return true;
    }
  }

  function resolveDevAccess() {
    try {
      const params = new URLSearchParams(global.location.search || '');
      const q = params.get('dev');
      if (q === DEV_SECRET || q === '1' || q === 'true') {
        global.localStorage.setItem(DEV_UNLOCK_KEY, '1');
        return true;
      }
      if (q === '0' || q === 'false' || q === 'off') {
        global.localStorage.removeItem(DEV_UNLOCK_KEY);
        return false;
      }
      if (global.localStorage.getItem(DEV_UNLOCK_KEY) === '1') {
        return true;
      }
    } catch (e) {
      // Ignore storage/URL errors
    }
    return isLocalEnvironment();
  }

  function init(getState, replaceState) {
    const appEl = document.getElementById('app');
    const panel = document.getElementById('dev-panel');
    const toggleBtn = document.getElementById('btn-dev-toggle');
    const closeBtn = document.getElementById('btn-dev-close');
    const pauseBtn = document.getElementById('btn-dev-pause');
    const pausePill = document.getElementById('dev-pause-pill');
    const villagersBtn = document.getElementById('btn-dev-villagers');
    const buildingSelect = document.getElementById('dev-building-select');

    devUnlocked = resolveDevAccess();

    function applyDevVisibility() {
      toggleBtn.classList.toggle('hidden', !devUnlocked);
      if (!devUnlocked) {
        panel.classList.add('hidden');
        toggleBtn.classList.remove('active');
      }
    }

    function applyPauseUI() {
      if (pauseBtn) {
        pauseBtn.classList.toggle('active', paused);
        pauseBtn.textContent = paused ? '▶ 繼續' : '⏸ 暫停';
      }
      if (pausePill) {
        pausePill.classList.toggle('hidden', !paused);
      }
    }

    function setPaused(next) {
      paused = !!next;
      applyPauseUI();
      EGV.UI.showToast(paused ? 'Dev：遊戲已暫停（仍可自由縮放、多選搬移或放置建築）' : 'Dev：遊戲已恢復運行', 'accent');
    }

    function setCleanHud(next) {
      cleanHud = !!next;
      if (appEl) appEl.classList.toggle('clean-hud', cleanHud);
      if (cleanHud) {
        panel.classList.add('hidden');
        toggleBtn.classList.remove('active');
        EGV.UI.showToast('純淨截圖模式已開啟（按 H 或 Esc 恢復介面）', 'accent');
      } else {
        EGV.UI.showToast('已恢復遊戲介面', 'accent');
      }
    }

    // Populate building spawner dropdown with all buildings
    if (buildingSelect && EGV.DATA && EGV.DATA.BUILDING_ORDER) {
      buildingSelect.innerHTML = EGV.DATA.BUILDING_ORDER.map(function (id) {
        const def = EGV.DATA.BUILDINGS[id];
        return '<option value="' + id + '">' + def.name + ' (' + def.size + '×' + def.size + ')</option>';
      }).join('');
    }

    applyDevVisibility();
    applyPauseUI();

    function togglePanel() {
      if (!devUnlocked) return;
      panel.classList.toggle('hidden');
      toggleBtn.classList.toggle('active', !panel.classList.contains('hidden'));
    }

    toggleBtn.addEventListener('click', togglePanel);
    closeBtn.addEventListener('click', togglePanel);
    if (pausePill) {
      pausePill.addEventListener('click', function () { setPaused(false); });
    }

    global.addEventListener('keydown', function (e) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;

      // Owner secret shortcut: Ctrl + Shift + D unlocks/hides Dev Mode even on GitHub Pages!
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        devUnlocked = !devUnlocked;
        try {
          if (devUnlocked) global.localStorage.setItem(DEV_UNLOCK_KEY, '1');
          else global.localStorage.removeItem(DEV_UNLOCK_KEY);
        } catch (err) { /* ignore */ }
        applyDevVisibility();
        EGV.UI.showToast(devUnlocked ? 'Dev 模式已解鎖（快捷鍵 ~ 開關面板）' : 'Dev 模式已隱藏（公開版視角）', 'accent');
        return;
      }

      if (cleanHud && (e.key === 'h' || e.key === 'H' || e.key === 'Escape')) {
        setCleanHud(false);
        return;
      }

      if (!devUnlocked) return;

      if (e.key === '`' || e.key === '~') {
        togglePanel();
      } else if (e.key === 'p' || e.key === 'P') {
        setPaused(!paused);
      } else if (e.key === 'h' || e.key === 'H') {
        setCleanHud(!cleanHud);
      }
    });

    panel.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-dev]');
      if (!btn) return;
      const cmd = btn.getAttribute('data-dev');
      const state = getState();

      if (cmd === 'toggle-pause') {
        setPaused(!paused);
      } else if (cmd === 'open-tuner') {
        panel.classList.add('hidden');
        toggleBtn.classList.remove('active');
        if (EGV.TUNER && EGV.TUNER.open) EGV.TUNER.open();
      } else if (cmd.indexOf('speed:') === 0) {
        const val = parseInt(cmd.split(':')[1], 10);
        state.speedMultiplier = val;
        panel.querySelectorAll('.dev-chip[data-dev^="speed:"]').forEach(function (c) {
          c.classList.toggle('active', c === btn);
        });
        EGV.UI.showToast('Dev：生產與成長速率已設為 ' + val + '×', 'accent');
      } else if (cmd === 'enter-multi') {
        panel.classList.add('hidden');
        toggleBtn.classList.remove('active');
        EGV.INPUT.setMode('edit');
        EGV.INPUT.toggleMultiSelect();
        EGV.UI.showToast('Dev：已進入多選模式，點選多個物件後可「移動已選」或「刪除已選」！', 'accent');
      } else if (cmd === 'free-place') {
        const typeId = buildingSelect ? buildingSelect.value : 'stone-fountain';
        const def = EGV.DATA.BUILDINGS[typeId];
        if (def) {
          panel.classList.add('hidden');
          toggleBtn.classList.remove('active');
          EGV.INPUT.setMode('place', typeId, { devFree: true });
          EGV.UI.showToast('Dev 免費放置：點擊空草地連續放置「' + def.name + '」（無視等級與金幣）', 'accent');
        }
      } else if (cmd === 'unlock-all-zones') {
        let count = 0;
        EGV.DATA.EXPANSION_ZONES.forEach(function (z) {
          if (state.unlockedZones.indexOf(z.id) === -1) {
            state.unlockedZones.push(z.id);
            count++;
          }
        });
        EGV.AUDIO.playLevelUp();
        EGV.UI.showToast(count > 0 ? 'Dev：已一鍵解鎖全部 ' + count + ' 塊擴建地區！' : '全部地區均已解鎖！', 'accent');
      } else if (cmd === 'unlock-all-crops') {
        state.unlockedCrops = EGV.DATA.CROP_ORDER.slice();
        EGV.AUDIO.playPop();
        EGV.UI.showToast('Dev：已一鍵解鎖全部 5 款農作物種子！', 'accent');
      } else if (cmd === 'expand-storage') {
        state.siloLevel = (state.siloLevel || 0) + 20;
        state.barnLevel = (state.barnLevel || 0) + 20;
        EGV.AUDIO.playCoin();
        EGV.UI.showToast('Dev：糧倉與貨倉容量各增加 +500 格！', 'accent');
      } else if (cmd === 'toggle-clean-hud') {
        setCleanHud(!cleanHud);
      } else if (cmd === 'toggle-villagers') {
        hideVillagers = !hideVillagers;
        if (villagersBtn) {
          villagersBtn.classList.toggle('dev-highlight', hideVillagers);
          villagersBtn.textContent = hideVillagers ? '顯示所有居民' : '隱藏所有居民';
        }
        EGV.UI.showToast(hideVillagers ? 'Dev：已隱藏所有山谷居民與氣泡' : 'Dev：已重新顯示所有山谷居民', 'accent');
      } else if (cmd === 'reset-valley') {
        if (global.confirm('確定要重置為全新 Lv.1 開局山谷？（目前進度將被清除）')) {
          EGV.STORAGE.clear();
          const fresh = EGV.STATE.createInitialState();
          if (replaceState) replaceState(fresh);
          EGV.STORAGE.save(fresh);
          setPaused(false);
          EGV.UI.showToast('Dev：已重置為全新開局山谷！', 'accent');
        }
      } else if (cmd === 'hide-dev') {
        devUnlocked = false;
        try { global.localStorage.removeItem(DEV_UNLOCK_KEY); } catch (err) { /* ignore */ }
        applyDevVisibility();
        EGV.UI.showToast('Dev 入口已隱藏（公開版視角）。按 Ctrl+Shift+D 或網址加 ?dev=earlgrey 可隨時恢復！', 'accent');
      } else if (cmd === 'instant-all') {
        state.buildings.forEach(function (b) {
          if (b.typeId === 'farmland' && b.cropId) {
            const crop = EGV.DATA.CROPS[b.cropId];
            if (crop) b.growElapsed = crop.growTime;
          } else if (b.queue && b.queue.length > 0) {
            while (b.queue.length > 0) {
              const job = b.queue.shift();
              b.readyItems.push(job.productId);
            }
          }
        });
        EGV.AUDIO.playCraftDone();
        EGV.UI.showToast('Dev：所有農田作物與工坊排隊已瞬間完成！', 'accent');
      } else if (cmd === 'add-coins') {
        state.coins += 1000;
        EGV.AUDIO.playCoin();
        EGV.UI.showToast('Dev：已增加 +1,000 金幣', 'accent');
      } else if (cmd === 'add-materials') {
        EGV.DATA.MATERIAL_ORDER.forEach(function (m) {
          state.materials[m] = (state.materials[m] || 0) + 5;
        });
        EGV.AUDIO.playPop();
        EGV.UI.showToast('Dev：紅磚、原木板、玻璃窗、擴地契約各 +5！', 'accent');
      } else if (cmd === 'add-tickets') {
        state.speedupTickets += 5;
        EGV.AUDIO.playPop();
        EGV.UI.showToast('Dev：已增加 +5 沙漏加速券', 'accent');
      } else if (cmd === 'summon-train') {
        EGV.SIM.summonTrainNow(state);
      } else if (cmd === 'summon-vip') {
        if (EGV.VIP) {
          EGV.VIP.summonNow(state);
          EGV.RENDERER.panToGrid(3.5, 7.6);
        }
      } else if (cmd === 'cycle-weather') {
        state.weatherIndex = (state.weatherIndex + 1) % EGV.DATA.WEATHER_CYCLE.length;
        const w = EGV.STATE.getCurrentWeather(state);
        state.weatherTimer = w.duration;
        EGV.UI.showToast('Dev：天氣已切換為「' + w.name + '」' + (w.id === 'rainy' ? '（作物 +20%）' : ''), 'accent');
      } else if (cmd === 'stock-items') {
        EGV.DATA.CROP_ORDER.forEach(function (cid) {
          state.silo[cid] = (state.silo[cid] || 0) + 3;
        });
        Object.keys(EGV.DATA.PRODUCTS).forEach(function (pid) {
          state.barn[pid] = (state.barn[pid] || 0) + 2;
        });
        EGV.UI.showToast('Dev：已補充各類農作物與精緻茶點庫存！', 'accent');
      } else if (cmd === 'level-up') {
        if (state.level < 5) {
          const target = EGV.DATA.LEVELS[state.level];
          state.xp = Math.max(state.xp, target.req.xp);
          state.ordersCompleted = Math.max(state.ordersCompleted, target.req.orders);
          state.level = target.level;
          if (state.level === 5) state.train.isCarnival = true;
          EGV.SIM.spawnFireworks(state, 3);
          EGV.UI.showToast('Dev：已跳升至 Lv.' + state.level + '「' + target.title + '」', 'accent');
        } else {
          EGV.UI.showToast('已達最高等級 Lv.5！');
        }
      } else if (cmd === 'jump-lv5') {
        state.level = 5;
        state.xp = Math.max(state.xp, 1100);
        state.ordersCompleted = Math.max(state.ordersCompleted, 16);
        state.train.isCarnival = true;
        state.barn['royal-afternoon-tea'] = Math.max(state.barn['royal-afternoon-tea'] || 0, 2);
        state.barn['earl-grey-chocolate'] = Math.max(state.barn['earl-grey-chocolate'] || 0, 3);
        state.barn['royal-milk-tea'] = Math.max(state.barn['royal-milk-tea'] || 0, 3);
        EGV.SIM.spawnFireworks(state, 4);
        EGV.UI.showToast('Dev：已直達 Lv.5 並備妥嘉年華禮箱茶點，打開「火車」即可體驗嘉年華大考！', 'accent');
      } else if (cmd === 'fireworks') {
        EGV.SIM.spawnFireworks(state, 7);
        EGV.UI.showToast('Dev：綻放山谷慶典煙花！', 'accent');
      }

      EGV.UI.updateHud();
      EGV.UI.refreshActiveModal();
    });
  }

  EGV.DEV = {
    init: init,
    isPaused: function () { return paused; },
    isUnlocked: function () { return devUnlocked; },
    areVillagersHidden: function () { return hideVillagers; },
  };
})(window);
