(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  const particles = [];
  let layerEl = null;

  function init() {
    layerEl = document.getElementById('juice-layer');
  }

  function pulseElement(selectorOrEl) {
    const el = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    el.classList.remove('hud-pop');
    // Force reflow for clean re-trigger
    void el.offsetWidth;
    el.classList.add('hud-pop');
  }

  /**
   * Parabolic flying item icon from a 2.5D grid coordinate (or screen xy)
   * into a target HUD element (e.g., #stat-chip-coins, #btn-open-storage, #crop-bar).
   */
  function flyIconFromGrid(gx, gy, iconName, targetSelector, colorClass) {
    if (!layerEl || (EGV.SPLASH && EGV.SPLASH.isActive())) return;
    const startPt = EGV.RENDERER.gridToScreen(gx, gy);
    flyIconFromScreen(startPt.x, startPt.y, iconName, targetSelector, colorClass);
  }

  function flyIconFromScreen(sx, sy, iconName, targetSelector, colorClass, customHtml, delayMs) {
    if (!layerEl) return;
    let targetEl = document.querySelector(targetSelector || '#stat-chip-coins');
    if (targetEl) {
      const probe = targetEl.getBoundingClientRect();
      if (probe.width === 0 && probe.height === 0) {
        if (targetSelector && targetSelector.indexOf('ticket') !== -1) {
          targetEl = document.getElementById('stat-chip-m-tickets') || targetEl;
        } else if (!targetSelector || targetSelector.indexOf('coin') !== -1) {
          targetEl = document.getElementById('stat-chip-m-coins') || targetEl;
        }
      }
    }
    if (!targetEl) return;

    // #8: Automatically fly real 3D crop/product PNG thumbnails when harvesting or collecting!
    let resolvedHtml = customHtml;
    if (!resolvedHtml && EGV.ASSETS && EGV.ASSETS.getPreviewUrl) {
      const cropUrl = EGV.ASSETS.getPreviewUrl('crop', iconName);
      const prodUrl = !cropUrl ? EGV.ASSETS.getPreviewUrl('product', iconName) : null;
      const url = cropUrl || prodUrl;
      if (url) {
        resolvedHtml = '<img class="juice-flyer-img" src="' + url + '" alt="" />';
      }
    }

    function launch() {
      const rect = targetEl.getBoundingClientRect();
      const tx = rect.left + rect.width * 0.5;
      const ty = rect.top + rect.height * 0.5;

      const el = document.createElement('div');
      el.className = 'juice-flyer' + (colorClass ? ' ' + colorClass : '') + (resolvedHtml && resolvedHtml.indexOf('juice-flyer-img') !== -1 ? ' is-3d-img' : '');
      el.innerHTML = resolvedHtml || EGV.ICONS.get(iconName || 'coin');
      layerEl.appendChild(el);

      const cx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 64;
      const cy = Math.min(sy, ty) - 72 - Math.random() * 44;

      const duration = 660;
      const startTime = performance.now();

      function frame(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const inv = 1 - e;
        const x = inv * inv * sx + 2 * inv * e * cx + e * e * tx;
        const y = inv * inv * sy + 2 * inv * e * cy + e * e * ty;
        const scale = t < 0.2 ? 0.72 + t * 2.3 : 1.18 - t * 0.42;

        el.style.transform = 'translate(' + (x - 18).toFixed(1) + 'px,' + (y - 18).toFixed(1) + 'px) scale(' + scale.toFixed(2) + ')';
        el.style.opacity = t > 0.85 ? String(((1 - t) / 0.15).toFixed(2)) : '1';

        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          if (el.parentNode) el.parentNode.removeChild(el);
          pulseElement(targetEl);
        }
      }
      requestAnimationFrame(frame);
    }

    if (delayMs && delayMs > 0) {
      setTimeout(launch, delayMs);
    } else {
      launch();
    }
  }

  const GOLD_COIN_SVG =
    '<svg viewBox="0 0 28 28" width="24" height="24" style="filter:drop-shadow(0 2px 3px rgba(84,60,14,0.38))">' +
    '<defs><radialGradient id="egvCoinG" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#FFF5C3"/><stop offset="45%" stop-color="#E7C252"/><stop offset="100%" stop-color="#B0841F"/></radialGradient></defs>' +
    '<circle cx="14" cy="14" r="11.5" fill="url(#egvCoinG)" stroke="#8F6714" stroke-width="1.6"/>' +
    '<circle cx="14" cy="14" r="8.2" fill="none" stroke="#FFF6CE" stroke-opacity="0.72" stroke-width="1.1"/>' +
    '<path d="M14 8.8l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" fill="#FFF8DA"/>' +
    '</svg>';

  const AQUA_TICKET_SVG =
    '<svg viewBox="0 0 28 28" width="24" height="24" style="filter:drop-shadow(0 2px 3px rgba(32,78,78,0.35))">' +
    '<rect x="3" y="6.5" width="22" height="15" rx="3.5" fill="#66CCCC" stroke="#D4AF37" stroke-width="1.8"/>' +
    '<rect x="6" y="9.2" width="16" height="9.6" rx="1.8" fill="none" stroke="#FFFDF5" stroke-opacity="0.75" stroke-width="1"/>' +
    '<path d="M11.5 11.2h5l-2.5 2.8 2.5 2.8h-5l2.5-2.8z" fill="#FFFDF5"/>' +
    '</svg>';

  function spawnVillagerRewardFX(gx, gy, giveTicket) {
    // 1. Floating Morandi soft-pink hearts & champagne-gold 4-point sparkles
    const heartColors = ['#E59A9F', '#D9828A', '#EEB2B6', '#DF8E94'];
    for (let i = 0; i < 4; i++) {
      particles.push({
        gx: gx,
        gy: gy,
        ox: (Math.random() - 0.5) * 18,
        oy: -24 - Math.random() * 10,
        vx: (Math.random() - 0.5) * 18,
        vy: -28 - Math.random() * 18,
        size: 5.2 + Math.random() * 2.2,
        color: heartColors[i % heartColors.length],
        shape: 'heart',
        noGravity: true,
        swayPhase: Math.random() * Math.PI * 2,
        age: 0,
        life: 1.15 + Math.random() * 0.35,
      });
    }
    const starColors = ['#D4AF37', '#F2D472', '#FFF4C8'];
    for (let j = 0; j < 5; j++) {
      const ang = (Math.PI * 2 * j) / 5 + (Math.random() - 0.5) * 0.4;
      particles.push({
        gx: gx,
        gy: gy,
        ox: Math.cos(ang) * 8,
        oy: -24 + Math.sin(ang) * 5,
        vx: Math.cos(ang) * (16 + Math.random() * 14),
        vy: -24 - Math.random() * 22,
        size: 4.5 + Math.random() * 2.5,
        color: starColors[j % starColors.length],
        shape: 'star4',
        noGravity: true,
        swayPhase: Math.random() * Math.PI * 2,
        age: 0,
        life: 0.95 + Math.random() * 0.35,
      });
    }

    // 2. Parabolic sculpted gold coins (and aqua-gold ticket if dropped) flying to HUD
    if (!layerEl || (EGV.SPLASH && EGV.SPLASH.isActive())) return;
    const startPt = EGV.RENDERER.gridToScreen(gx, gy);
    const coinCount = giveTicket ? 2 : 4;
    for (let c = 0; c < coinCount; c++) {
      flyIconFromScreen(
        startPt.x + (Math.random() - 0.5) * 16,
        startPt.y - 18,
        'coin',
        '#stat-chip-coins',
        'gold',
        GOLD_COIN_SVG,
        c * 80
      );
    }
    if (giveTicket) {
      flyIconFromScreen(
        startPt.x,
        startPt.y - 24,
        'ticket',
        '#hud-tickets',
        'aqua',
        AQUA_TICKET_SVG,
        120
      );
    }
  }

  function triggerBuildingPop(building) {
    if (!building) return;
    building.popAnim = 1.0;
  }

  function spawnBurst(gx, gy, paletteColors, count) {
    // #4: Ultra-soft translucent warm dust mist puffs (replaces harsh 2D colored geometric dots)
    const n = Math.min(5, Math.max(3, Math.round((count || 8) * 0.45)));
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5;
      const speed = 14 + Math.random() * 18;
      particles.push({
        gx: gx,
        gy: gy,
        ox: (Math.random() - 0.5) * 8,
        oy: -2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.45 - 8,
        size: 7.5 + Math.random() * 5.0,
        color: '248, 243, 232',
        shape: 'dust',
        noGravity: true,
        age: 0,
        life: 0.48 + Math.random() * 0.22,
      });
    }
  }

  function spawnCloudDisperse(gx, gy) {
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
      const speed = 34 + Math.random() * 42;
      particles.push({
        gx: gx,
        gy: gy,
        ox: (Math.random() - 0.5) * 30,
        oy: (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5 - 12,
        size: 8 + Math.random() * 8,
        color: 'rgba(252, 250, 245, 0.85)',
        isCloud: true,
        age: 0,
        life: 1.0 + Math.random() * 0.4,
      });
    }
  }

  function step(state, dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      p.ox += p.vx * dt;
      p.oy += p.vy * dt;
      if (!p.isCloud && !p.noGravity) {
        p.vy += 110 * dt;
      }
      if (p.swayPhase !== undefined) {
        p.ox += Math.sin(p.age * 5 + p.swayPhase) * 10 * dt;
      }
      if (p.age >= p.life) {
        particles.splice(i, 1);
      }
    }

    // Decay elastic pop animations on buildings
    if (state && state.buildings) {
      for (let i = 0; i < state.buildings.length; i++) {
        const b = state.buildings[i];
        if (b.popAnim && b.popAnim > 0) {
          b.popAnim = Math.max(0, b.popAnim - dt * 2.6);
        }
      }
    }
  }

  function getParticles() {
    return particles;
  }

  EGV.JUICE = {
    init: init,
    pulseElement: pulseElement,
    flyIconFromGrid: flyIconFromGrid,
    flyIconFromScreen: flyIconFromScreen,
    triggerBuildingPop: triggerBuildingPop,
    spawnBurst: spawnBurst,
    spawnCloudDisperse: spawnCloudDisperse,
    spawnVillagerRewardFX: spawnVillagerRewardFX,
    step: step,
    getParticles: getParticles,
  };
})(window);
