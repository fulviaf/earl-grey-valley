(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  let getState = null;
  const els = {};

  const STEPS = [
    {
      reward: 30,
      title: '步驟 1/4 · 播種與一筆掃過收割',
      prompt0: '歡迎來到伯爵茶山谷！先點擊高亮的空農田，免費播種「阿薩姆紅茶葉」。',
      prompt1: '太棒了！示範茶苗正加速熟成——按住滑鼠（或手指）拖曳掃過發亮的熟成農田，體驗一鍵連擊收割！',
    },
    {
      reward: 50,
      title: '步驟 2/4 · 工坊加工與收取成品',
      prompt0: '茶葉已收進糧倉！點擊「百年水車磨坊」（或伯爵茶工坊）加入第一份製作排隊。',
      prompt1: '正在製作中！稍等數秒（或按「加速完成」），接著點擊成品氣泡或「一鍵收入貨倉」。',
    },
    {
      reward: 60,
      title: '步驟 3/4 · 完成首張山谷訂單',
      prompt0: '茶點香氣四溢！點選下方「貨車」交付第一張居民訂單（或點「火車」裝載貨箱）賺取第一桶金。',
      prompt1: '點選任一張滿足條件的訂單即可一鍵出貨！',
    },
    {
      reward: 80,
      title: '步驟 4/4 · 興建小屋或開墾迷霧',
      prompt0: '最後一步！點擊下方「建造 → 住宅人口」興建一間「英倫紅磚小屋」，或點擊邊緣迷霧解鎖新地皮。',
      prompt1: '點選綠色草地確認落成，即可完成全部新手引導！',
    },
  ];

  function init(stateGetter) {
    getState = stateGetter;
    els.layer = document.getElementById('ftue-layer');
    els.ring = document.getElementById('ftue-spotlight-ring');
    els.bubble = document.getElementById('ftue-bubble');
    els.avatar = document.getElementById('ftue-avatar');
    els.stepLabel = document.getElementById('ftue-step-label');
    els.text = document.getElementById('ftue-text');
    els.rewardTag = document.getElementById('ftue-reward-tag');
    els.skipBtn = document.getElementById('btn-ftue-skip');

    els.skipBtn.addEventListener('click', function () {
      skip();
    });
    refreshPortrait();
  }

  function refreshPortrait() {
    if (!els.avatar || !EGV.ASSETS || !EGV.ASSETS.getCharacterImage) return;
    const img = EGV.ASSETS.getCharacterImage('butler-alfred');
    if (img) {
      els.avatar.innerHTML = '<img src="' + img.src + '" alt="茶園管家阿爾弗雷德" />';
    }
  }

  function start(resetToBeginning) {
    const state = getState();
    if (!state) return;
    if (!state.ftue) {
      state.ftue = { active: true, step: 0, substage: 0, completed: false, fastGrowUid: null };
    }
    if (resetToBeginning) {
      state.ftue.step = 0;
      state.ftue.substage = 0;
      state.ftue.completed = false;
      state.ftue.fastGrowUid = null;
      // Ensure at least one empty farmland plot & selected crop assam-tea for crisp Step 1
      state.selectedCrop = 'assam-tea';
      const emptyFarm = state.buildings.find(function (b) {
        return b.typeId === 'farmland' && !b.cropId;
      });
      if (!emptyFarm) {
        const anyFarm = state.buildings.find(function (b) { return b.typeId === 'farmland'; });
        if (anyFarm) {
          anyFarm.cropId = null;
          anyFarm.growElapsed = 0;
        }
      }
    }
    if (state.ftue.completed) {
      hide();
      return;
    }
    state.ftue.active = true;
    focusCurrentStepTarget();
    syncUI();
  }

  function skip() {
    const state = getState();
    if (!state) return;
    state.ftue = { active: false, step: 4, substage: 0, completed: true, fastGrowUid: null };
    hide();
    EGV.STORAGE.save(state);
    EGV.UI.showToast('已跳過新手教學，可隨時在「設定」中重播！');
    EGV.UI.updateHud();
  }

  function hide() {
    if (els.layer) els.layer.classList.add('hidden');
  }

  function isActive() {
    const state = getState();
    return !!(state && state.ftue && state.ftue.active && !state.ftue.completed && !EGV.SPLASH.isActive());
  }

  function focusCurrentStepTarget() {
    const state = getState();
    if (!state || !state.ftue || !state.ftue.active) return;
    if (state.ftue.step === 0) {
      const farm = findTargetFarm(state, state.ftue.substage === 1);
      if (farm) EGV.RENDERER.panToGrid(farm.gx + 0.5, farm.gy + 0.5);
    } else if (state.ftue.step === 1) {
      const mill = state.buildings.find(function (b) { return b.typeId === 'watermill'; }) ||
        state.buildings.find(function (b) { return b.typeId === 'tea-workshop'; });
      if (mill) EGV.RENDERER.panToGrid(mill.gx + 1, mill.gy + 1);
    }
  }

  function findTargetFarm(state, wantRipe) {
    if (wantRipe) {
      if (state.ftue.fastGrowUid) {
        const fast = state.buildings.find(function (b) { return b.uid === state.ftue.fastGrowUid; });
        if (fast && fast.cropId) return fast;
      }
      const ripe = state.buildings.find(function (b) {
        if (b.typeId !== 'farmland' || !b.cropId) return false;
        const c = EGV.DATA.CROPS[b.cropId];
        return c && b.growElapsed >= c.growTime;
      });
      if (ripe) return ripe;
    } else {
      const empty = state.buildings.find(function (b) { return b.typeId === 'farmland' && !b.cropId; });
      if (empty) return empty;
    }
    return state.buildings.find(function (b) { return b.typeId === 'farmland'; }) || null;
  }

  function completeStep(state) {
    const def = STEPS[state.ftue.step];
    if (def && def.reward) {
      state.coins += def.reward;
      EGV.AUDIO.playCoin();
      EGV.UI.showToast('完成教學步驟！茶園管家送上 +' + def.reward + ' 金幣獎勵！', 'accent');
    }
    state.ftue.step += 1;
    state.ftue.substage = 0;
    state.ftue.fastGrowUid = null;

    if (state.ftue.step >= STEPS.length) {
      state.ftue.active = false;
      state.ftue.completed = true;
      hide();
      EGV.SIM.spawnFireworks(state, 3);
      EGV.UI.showToast('新手引導圓滿完成！現在可依左上角「山谷目標卡」自由經營您的伯爵茶山谷！', 'accent');
    } else {
      focusCurrentStepTarget();
      syncUI();
    }
    EGV.STORAGE.save(state);
    EGV.UI.updateHud();
  }

  function onGameEvent(eventName, payload) {
    if (!isActive()) return;
    const state = getState();
    const f = state.ftue;

    if (f.step === 0) {
      if (eventName === 'planted' && f.substage === 0) {
        f.substage = 1;
        // Accelerate this tutorial demo plot so player doesn't wait idly!
        if (payload && payload.uid) {
          f.fastGrowUid = payload.uid;
        }
        syncUI();
      } else if (eventName === 'harvested') {
        completeStep(state);
      }
    } else if (f.step === 1) {
      if (eventName === 'enqueued' && f.substage === 0) {
        f.substage = 1;
        syncUI();
      } else if (eventName === 'collected') {
        completeStep(state);
      }
    } else if (f.step === 2) {
      if (eventName === 'order-delivered' || eventName === 'train-loaded') {
        completeStep(state);
      }
    } else if (f.step === 3) {
      if (
        (eventName === 'building-placed' && payload && (payload.category === 'housing' || payload.typeId === 'red-brick-cottage')) ||
        eventName === 'zone-unlocked'
      ) {
        completeStep(state);
      }
    }
  }

  function syncUI() {
    if (!els.layer) return;
    if (!isActive()) {
      hide();
      return;
    }
    const state = getState();
    const f = state.ftue;
    const def = STEPS[f.step];
    if (!def) {
      hide();
      return;
    }
    els.layer.classList.remove('hidden');
    els.stepLabel.textContent = def.title;
    els.text.textContent = f.substage === 0 ? def.prompt0 : def.prompt1;
    els.rewardTag.textContent = '獎勵 +' + def.reward + ' 金幣';
    updateSpotlightPosition();
  }

  function updateSpotlightPosition() {
    if (!isActive() || !els.ring) return;
    const state = getState();
    const f = state.ftue;
    let rect = null;

    // Hide canvas spotlight ring when a modal is currently open over the canvas
    const modalOpen = !document.getElementById('modal-overlay').classList.contains('hidden');

    if (f.step === 0 && !modalOpen) {
      const farm = findTargetFarm(state, f.substage === 1);
      if (farm) {
        const c = EGV.RENDERER.getTileScreenCenter(farm.gx, farm.gy, 1);
        const rad = f.substage === 1 ? 66 : 44;
        rect = { x: c.x - rad, y: c.y - rad, w: rad * 2, h: rad * 2 };
      }
    } else if (f.step === 1 && !modalOpen) {
      const mill = state.buildings.find(function (b) { return b.typeId === 'watermill'; }) ||
        state.buildings.find(function (b) { return b.typeId === 'tea-workshop'; });
      if (mill) {
        const c = EGV.RENDERER.getTileScreenCenter(mill.gx, mill.gy, 2);
        rect = { x: c.x - 62, y: c.y - 72, w: 124, h: 112 };
      }
    } else if (f.step === 2 && !modalOpen) {
      const btn = document.getElementById('btn-open-truck');
      if (btn) {
        const b = btn.getBoundingClientRect();
        rect = { x: b.left - 6, y: b.top - 6, w: b.width + 12, h: b.height + 12 };
      }
    } else if (f.step === 3 && !modalOpen) {
      const btn = document.getElementById('btn-open-build');
      if (btn) {
        const b = btn.getBoundingClientRect();
        rect = { x: b.left - 6, y: b.top - 6, w: b.width + 12, h: b.height + 12 };
      }
    }

    if (rect) {
      els.ring.classList.remove('hidden');
      els.ring.style.left = Math.round(rect.x) + 'px';
      els.ring.style.top = Math.round(rect.y) + 'px';
      els.ring.style.width = Math.round(rect.w) + 'px';
      els.ring.style.height = Math.round(rect.h) + 'px';
    } else {
      els.ring.classList.add('hidden');
    }
  }

  EGV.FTUE = {
    init: init,
    start: start,
    skip: skip,
    hide: hide,
    isActive: isActive,
    onGameEvent: onGameEvent,
    syncUI: syncUI,
    updateSpotlightPosition: updateSpotlightPosition,
    refreshPortrait: refreshPortrait,
  };
})(window);
