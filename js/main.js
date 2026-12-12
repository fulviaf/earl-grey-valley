(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  let state = null;
  let lastFrameTime = 0;
  let uiRefreshAccum = 0;
  let autosaveAccum = 0;

  function getState() {
    return state;
  }

  function replaceState(nextState) {
    state = nextState;
    EGV.SIM.ensureOrdersAndVillagers(state);
    EGV.UI.updateHud();
    EGV.UI.refreshActiveModal();
  }

  function bootstrap() {
    EGV.ASSETS.init();

    // Always pre-initialize either the saved valley or a complete scenic starter valley
    // BEFORE activating the Splash Screen so the background panorama is never blank!
    const saved = EGV.STORAGE.load();
    state = saved || EGV.STATE.createInitialState();
    EGV.SIM.ensureOrdersAndVillagers(state);

    const canvas = document.getElementById('game-canvas');
    EGV.RENDERER.init(canvas);

    EGV.UI.init(getState, replaceState);
    EGV.JUICE.init();
    EGV.FTUE.init(getState);
    EGV.DEV.init(getState, replaceState);

    EGV.SIM.setCallbacks({
      onNotify: function (msg, tone) {
        if (!EGV.SPLASH.isActive()) {
          EGV.UI.showToast(msg, tone);
        }
      },
      onStateChange: function () {
        EGV.UI.updateHud();
        EGV.UI.refreshActiveModal();
      },
      onVillagerQuote: function (name, quote, rewardText) {
        EGV.UI.showVillagerQuote(name, quote, rewardText);
      },
      onCarnivalComplete: function () {
        EGV.UI.openModal('carnival-win');
      },
      onGameEvent: function (name, payload) {
        EGV.FTUE.onGameEvent(name, payload);
      },
    });

    EGV.INPUT.init(canvas, getState, {
      onModeChange: function (interaction) {
        EGV.UI.updateModeBanner(interaction);
      },
      onOpenWorkshop: function (building) {
        EGV.UI.openModal('workshop', building.uid);
      },
      onOpenTrain: function () {
        EGV.UI.openModal('train');
      },
      onOpenTruck: function () {
        EGV.UI.openModal('truck');
      },
      onOpenZone: function (zone) {
        EGV.UI.openModal('zone', zone);
      },
      onOpenVip: function () {
        EGV.UI.openModal('vip');
      },
      onBuildingInfo: function (def) {
        EGV.UI.showToast(def.name + '：' + def.desc);
      },
      onCropBarContext: function (show) {
        if (EGV.UI && EGV.UI.setCropBarOpen) {
          EGV.UI.setCropBarOpen(show);
        }
      },
    });

    // Initialize Title / Splash Screen with live scenic valley drift
    EGV.SPLASH.init({
      onContinue: function () {
        const loaded = EGV.STORAGE.load();
        if (loaded) {
          replaceState(loaded);
        }
        EGV.UI.updateHud();
        if (state.ftue && state.ftue.active && !state.ftue.completed) {
          EGV.FTUE.start(false);
        } else {
          EGV.UI.showToast('歡迎回到《伯爵茶山谷》！', 'accent');
        }
      },
      onNewValley: function () {
        EGV.STORAGE.clear();
        const fresh = EGV.STATE.createInitialState();
        replaceState(fresh);
        EGV.STORAGE.save(fresh);
        EGV.UI.updateHud();
        EGV.FTUE.start(true);
      },
      onOpenSettings: function () {
        EGV.UI.openModal('settings');
      },
    });

    global.addEventListener('resize', function () {
      EGV.RENDERER.resize();
      EGV.FTUE.updateSpotlightPosition();
    });

    global.addEventListener('beforeunload', function () {
      if (!EGV.SPLASH.isActive()) {
        EGV.STORAGE.save(state);
      }
    });

    // Render initial frame synchronously so splash backdrop is live on frame 0
    EGV.RENDERER.render(state, EGV.INPUT.interaction, 0.016);

    lastFrameTime = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    const dt = Math.min(0.1, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const paused = EGV.DEV && EGV.DEV.isPaused && EGV.DEV.isPaused();

    if (!paused) {
      EGV.SIM.step(state, dt);
      if (EGV.VIP) EGV.VIP.step(state, dt);
      if (EGV.JUICE) EGV.JUICE.step(state, dt);
    }
    EGV.RENDERER.render(state, EGV.INPUT.interaction, paused ? 0 : dt);

    if (EGV.FTUE.isActive()) {
      EGV.FTUE.updateSpotlightPosition();
    }

    uiRefreshAccum += dt;
    if (uiRefreshAccum >= 0.45) {
      uiRefreshAccum = 0;
      EGV.UI.updateHud();
      EGV.UI.refreshActiveModal();
    }

    autosaveAccum += dt;
    if (autosaveAccum >= 10) {
      autosaveAccum = 0;
      if (!EGV.SPLASH.isActive()) {
        EGV.STORAGE.save(state);
      }
    }

    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
