(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  /**
   * 混合音訊引擎（支援自訂 MP3/WAV/OGG 音樂與音效，未設定時自動降級回零依賴 Web Audio 英倫八音盒）：
   * - 可透過 Live Visual Tuner 調整 BGM / SFX 音量並即時選檔試播或指定 ./assets/audio/*.mp3
   */
  let ctx = null;
  let enabled = false;
  let bgmTimer = null;
  let bgmStep = 0;
  let harvestCombo = 0;
  let lastHarvestTime = 0;
  let customBgmEl = null;
  let customBgmSrc = '';
  const previewBlobs = {}; // { bgmUrl: 'blob:...', sfxCoinUrl: 'blob:...', ... }

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  const MELODY = [
    659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
    587.33, 659.25, 783.99, 659.25, 587.33, 0, 523.25, 0,
    880.0, 783.99, 659.25, 783.99, 659.25, 587.33, 523.25, 587.33,
    659.25, 587.33, 523.25, 440.0, 523.25, 0, 0, 0,
  ];
  const BASS = [
    261.63, 0, 0, 0, 220.0, 0, 0, 0,
    174.61, 0, 0, 0, 196.0, 0, 0, 0,
    220.0, 0, 0, 0, 174.61, 0, 0, 0,
    196.0, 0, 0, 0, 261.63, 0, 0, 0,
  ];

  function getAudioCfg() {
    return (global.EGV_TUNING && global.EGV_TUNING.audio) || {};
  }

  function getBgmVol() {
    const v = getAudioCfg().bgmVolume;
    return typeof v === 'number' && !isNaN(v) ? Math.max(0, Math.min(1, v)) : 0.6;
  }

  function getSfxVol() {
    const v = getAudioCfg().sfxVolume;
    return typeof v === 'number' && !isNaN(v) ? Math.max(0, Math.min(1, v)) : 0.85;
  }

  function resolveUrl(slotKey) {
    if (previewBlobs[slotKey]) return previewBlobs[slotKey];
    const u = getAudioCfg()[slotKey];
    return typeof u === 'string' ? u.trim() : '';
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, delay, isBgm) {
    if (!enabled || !freq) return;
    const ac = ensureContext();
    if (!ac) return;
    const scale = isBgm ? getBgmVol() : getSfxVol();
    const vol = Math.max(0.0001, (volume || 0.08) * scale);
    const now = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (duration || 0.25));

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + (duration || 0.25) + 0.03);
  }

  function tryPlayCustomSfx(slotKey, fallbackFn) {
    if (!enabled) return;
    const url = resolveUrl(slotKey);
    if (!url) {
      fallbackFn();
      return;
    }
    try {
      const el = new Audio(url);
      el.volume = getSfxVol();
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () { fallbackFn(); });
      }
    } catch (e) {
      fallbackFn();
    }
  }

  function stopCustomBgm() {
    if (customBgmEl) {
      try { customBgmEl.pause(); } catch (e) {}
    }
  }

  function startBgmLoop() {
    stopBgmLoop();
    const customUrl = resolveUrl('bgmUrl');
    if (customUrl) {
      if (!customBgmEl || customBgmSrc !== customUrl) {
        stopCustomBgm();
        customBgmEl = new Audio(customUrl);
        customBgmEl.loop = true;
        customBgmSrc = customUrl;
      }
      customBgmEl.volume = getBgmVol();
      const p = customBgmEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () { startSynthBgm(); });
      }
      return;
    }
    stopCustomBgm();
    startSynthBgm();
  }

  function startSynthBgm() {
    if (bgmTimer) return;
    bgmTimer = setInterval(function () {
      if (!enabled) return;
      const m = MELODY[bgmStep % MELODY.length];
      const b = BASS[bgmStep % BASS.length];
      if (m) {
        playTone(m, 0.72, 'triangle', 0.048, 0, true);
        playTone(m * 2, 0.35, 'sine', 0.015, 0, true);
      }
      if (b) {
        playTone(b, 1.35, 'sine', 0.038, 0, true);
      }
      bgmStep++;
    }, 520);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    stopCustomBgm();
  }

  function applyTuning() {
    if (customBgmEl) {
      customBgmEl.volume = getBgmVol();
    }
    if (enabled) {
      const desired = resolveUrl('bgmUrl');
      if (desired !== customBgmSrc) {
        startBgmLoop();
      }
    }
  }

  function setPreviewBlob(slotKey, blobUrl) {
    if (previewBlobs[slotKey]) {
      try { URL.revokeObjectURL(previewBlobs[slotKey]); } catch (e) {}
    }
    if (blobUrl) previewBlobs[slotKey] = blobUrl;
    else delete previewBlobs[slotKey];
    if (slotKey === 'bgmUrl' && enabled) {
      startBgmLoop();
    }
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      ensureContext();
      startBgmLoop();
      playCoin();
    } else {
      stopBgmLoop();
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function playPlant() {
    tryPlayCustomSfx('sfxPopUrl', function () {
      playTone(392, 0.09, 'sine', 0.055, 0);
      playTone(523.25, 0.08, 'triangle', 0.04, 0.04);
    });
  }

  function playHarvest() {
    tryPlayCustomSfx('sfxHarvestUrl', function () {
      const now = Date.now();
      if (now - lastHarvestTime < 1400) {
        harvestCombo = Math.min(PENTATONIC.length - 1, harvestCombo + 1);
      } else {
        harvestCombo = 0;
      }
      lastHarvestTime = now;
      const freq = PENTATONIC[harvestCombo];
      playTone(freq, 0.22, 'triangle', 0.075, 0);
      playTone(freq * 1.5, 0.14, 'sine', 0.03, 0.03);
    });
  }

  function playCoin() {
    tryPlayCustomSfx('sfxCoinUrl', function () {
      playTone(987.77, 0.14, 'sine', 0.065, 0);
      playTone(1318.51, 0.28, 'triangle', 0.075, 0.07);
    });
  }

  function playPlace() {
    tryPlayCustomSfx('sfxPlaceUrl', function () {
      playTone(220, 0.1, 'triangle', 0.07, 0);
      playTone(330, 0.14, 'sine', 0.055, 0.05);
    });
  }

  function playCraftDone() {
    tryPlayCustomSfx('sfxCraftUrl', function () {
      playTone(659.25, 0.16, 'sine', 0.06, 0);
      playTone(880.0, 0.22, 'triangle', 0.065, 0.08);
      playTone(1046.5, 0.26, 'sine', 0.05, 0.15);
    });
  }

  function playTrainWhistle() {
    if (!enabled) return;
    tryPlayCustomSfx('sfxTrainUrl', function () {
      playTone(349.23, 0.42, 'sawtooth', 0.032, 0);
      playTone(440.0, 0.42, 'triangle', 0.042, 0);
      playTone(349.23, 0.55, 'sawtooth', 0.028, 0.48);
      playTone(440.0, 0.55, 'triangle', 0.038, 0.48);
    });
  }

  function playPop() {
    tryPlayCustomSfx('sfxPopUrl', function () {
      playTone(740, 0.09, 'sine', 0.05, 0);
      playTone(988, 0.12, 'sine', 0.045, 0.045);
    });
  }

  function playFirework() {
    playTone(523.25, 0.18, 'triangle', 0.06, 0);
    playTone(659.25, 0.2, 'triangle', 0.06, 0.08);
    playTone(783.99, 0.25, 'triangle', 0.065, 0.16);
    playTone(1046.5, 0.45, 'sine', 0.07, 0.24);
  }

  EGV.AUDIO = {
    toggle: toggle,
    isEnabled: isEnabled,
    applyTuning: applyTuning,
    setPreviewBlob: setPreviewBlob,
    playPlant: playPlant,
    playHarvest: playHarvest,
    playCoin: playCoin,
    playPlace: playPlace,
    playCraftDone: playCraftDone,
    playTrainWhistle: playTrainWhistle,
    playPop: playPop,
    playFirework: playFirework,
  };
})(window);
