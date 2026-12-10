(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  let active = true;
  let callbacks = {};
  const els = {};

  function formatLastPlayed(ts) {
    if (!ts) return '剛剛';
    const diffMin = Math.floor((Date.now() - ts) / 60000);
    if (diffMin < 1) return '剛剛';
    if (diffMin < 60) return diffMin + ' 分鐘前';
    const d = new Date(ts);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return mm + '/' + dd + ' ' + hh + ':' + mi;
  }

  function init(cbs) {
    callbacks = cbs || {};
    els.app = document.getElementById('app');
    els.overlay = document.getElementById('splash-overlay');
    els.btnContinue = document.getElementById('btn-splash-continue');
    els.continueMeta = document.getElementById('splash-continue-meta');
    els.btnNew = document.getElementById('btn-splash-new');
    els.btnSettings = document.getElementById('btn-splash-settings');
    els.confirmBox = document.getElementById('splash-confirm-box');
    els.btnConfirmCancel = document.getElementById('btn-splash-confirm-cancel');
    els.btnConfirmOk = document.getElementById('btn-splash-confirm-ok');

    els.btnContinue.addEventListener('click', function () {
      if (els.btnContinue.disabled) return;
      hide();
      if (callbacks.onContinue) callbacks.onContinue();
    });

    els.btnNew.addEventListener('click', function () {
      const meta = EGV.STORAGE.peekSaveMeta();
      if (meta) {
        els.confirmBox.classList.remove('hidden');
      } else {
        hide();
        if (callbacks.onNewValley) callbacks.onNewValley();
      }
    });

    els.btnConfirmCancel.addEventListener('click', function () {
      els.confirmBox.classList.add('hidden');
    });

    els.btnConfirmOk.addEventListener('click', function () {
      els.confirmBox.classList.add('hidden');
      hide();
      if (callbacks.onNewValley) callbacks.onNewValley();
    });

    els.btnSettings.addEventListener('click', function () {
      if (callbacks.onOpenSettings) callbacks.onOpenSettings();
    });

    refreshSavePreview();
    show();
  }

  function refreshSavePreview() {
    const meta = EGV.STORAGE.peekSaveMeta();
    if (meta) {
      els.btnContinue.disabled = false;
      els.btnContinue.classList.add('btn-primary');
      els.btnNew.classList.remove('btn-primary');
      els.continueMeta.textContent =
        'Lv.' +
        meta.level +
        ' ' +
        meta.title +
        ' · 人口 ' +
        meta.pop +
        '/' +
        meta.maxPop +
        ' · 上次遊玩 ' +
        formatLastPlayed(meta.lastSavedAt);
      els.continueMeta.classList.remove('muted');
    } else {
      els.btnContinue.disabled = true;
      els.btnContinue.classList.remove('btn-primary');
      els.btnNew.classList.add('btn-primary');
      els.continueMeta.textContent = '尚無舊山谷存檔，請點擊「開新山谷」展開旅程';
      els.continueMeta.classList.add('muted');
    }
  }

  function show() {
    active = true;
    refreshSavePreview();
    els.confirmBox.classList.add('hidden');
    els.app.classList.add('in-splash');
    els.overlay.classList.remove('hidden');
    EGV.RENDERER.setSplashDrift(true);
  }

  function hide() {
    active = false;
    els.app.classList.remove('in-splash');
    els.overlay.classList.add('hidden');
    EGV.RENDERER.setSplashDrift(false);
    EGV.RENDERER.centerCamera();
  }

  function isActive() {
    return active;
  }

  EGV.SPLASH = {
    init: init,
    show: show,
    hide: hide,
    isActive: isActive,
    refreshSavePreview: refreshSavePreview,
  };
})(window);
