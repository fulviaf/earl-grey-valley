(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  /**
   * 零外部音檔 Web Audio API 合成器：
   * - 英倫八音盒／柔和鋼琴背景旋律（可隨時開關）
   * - 連擊收割漸進五聲音階（C5-D5-E5-G5-A5-C6-D6-E6）
   * - 蒸汽火車低頻雙音汽笛、金幣叮噹、建築放置與煙花音效
   */
  let ctx = null;
  let enabled = false;
  let bgmTimer = null;
  let bgmStep = 0;
  let harvestCombo = 0;
  let lastHarvestTime = 0;

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  // Gentle pastoral music-box melody in C major / A minor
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

  function playTone(freq, duration, type, volume, delay) {
    if (!enabled || !freq) return;
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.08, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (duration || 0.25));

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + (duration || 0.25) + 0.03);
  }

  function startBgmLoop() {
    stopBgmLoop();
    bgmTimer = setInterval(function () {
      if (!enabled) return;
      const m = MELODY[bgmStep % MELODY.length];
      const b = BASS[bgmStep % BASS.length];
      if (m) {
        playTone(m, 0.72, 'triangle', 0.032, 0);
        playTone(m * 2, 0.35, 'sine', 0.01, 0);
      }
      if (b) {
        playTone(b, 1.35, 'sine', 0.025, 0);
      }
      bgmStep++;
    }, 520);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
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
    playTone(392, 0.09, 'sine', 0.055, 0);
    playTone(523.25, 0.08, 'triangle', 0.04, 0.04);
  }

  function playHarvest() {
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
  }

  function playCoin() {
    playTone(987.77, 0.14, 'sine', 0.065, 0);
    playTone(1318.51, 0.28, 'triangle', 0.075, 0.07);
  }

  function playPlace() {
    playTone(220, 0.1, 'triangle', 0.07, 0);
    playTone(330, 0.14, 'sine', 0.055, 0.05);
  }

  function playCraftDone() {
    playTone(659.25, 0.16, 'sine', 0.06, 0);
    playTone(880.0, 0.22, 'triangle', 0.065, 0.08);
    playTone(1046.5, 0.26, 'sine', 0.05, 0.15);
  }

  function playTrainWhistle() {
    if (!enabled) return;
    // Vintage British two-tone steam whistle
    playTone(349.23, 0.42, 'sawtooth', 0.032, 0);
    playTone(440.0, 0.42, 'triangle', 0.042, 0);
    playTone(349.23, 0.55, 'sawtooth', 0.028, 0.48);
    playTone(440.0, 0.55, 'triangle', 0.038, 0.48);
  }

  function playPop() {
    playTone(740, 0.09, 'sine', 0.05, 0);
    playTone(988, 0.12, 'sine', 0.045, 0.045);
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
