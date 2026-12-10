(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  function init(getState) {
    const panel = document.getElementById('dev-panel');
    const toggleBtn = document.getElementById('btn-dev-toggle');
    const closeBtn = document.getElementById('btn-dev-close');

    function togglePanel() {
      panel.classList.toggle('hidden');
      toggleBtn.classList.toggle('active', !panel.classList.contains('hidden'));
    }

    toggleBtn.addEventListener('click', togglePanel);
    closeBtn.addEventListener('click', togglePanel);

    global.addEventListener('keydown', function (e) {
      if (e.key === '`' || e.key === '~') {
        if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
        togglePanel();
      }
    });

    panel.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-dev]');
      if (!btn) return;
      const cmd = btn.getAttribute('data-dev');
      const state = getState();

      if (cmd.indexOf('speed:') === 0) {
        const val = parseInt(cmd.split(':')[1], 10);
        state.speedMultiplier = val;
        panel.querySelectorAll('.dev-chip').forEach(function (c) {
          c.classList.toggle('active', c === btn);
        });
        EGV.UI.showToast('Dev：生產與成長速率已設為 ' + val + '×', 'accent');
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

  EGV.DEV = { init: init };
})(window);
