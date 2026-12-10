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

  function flyIconFromScreen(sx, sy, iconName, targetSelector, colorClass) {
    if (!layerEl) return;
    const targetEl = document.querySelector(targetSelector || '#stat-chip-coins');
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const tx = rect.left + rect.width * 0.5;
    const ty = rect.top + rect.height * 0.5;

    const el = document.createElement('div');
    el.className = 'juice-flyer' + (colorClass ? ' ' + colorClass : '');
    el.innerHTML = EGV.ICONS.get(iconName || 'coin');
    layerEl.appendChild(el);

    // Control point lifted upward for juicy quadratic Bezier parabola
    const cx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 44;
    const cy = Math.min(sy, ty) - 70 - Math.random() * 35;

    const duration = 640;
    const startTime = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      // Smooth ease-in-out cubic
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const inv = 1 - e;
      const x = inv * inv * sx + 2 * inv * e * cx + e * e * tx;
      const y = inv * inv * sy + 2 * inv * e * cy + e * e * ty;
      const scale = t < 0.2 ? 0.75 + t * 2.2 : 1.18 - t * 0.42;

      el.style.transform = 'translate(' + (x - 16).toFixed(1) + 'px,' + (y - 16).toFixed(1) + 'px) scale(' + scale.toFixed(2) + ')';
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

  function triggerBuildingPop(building) {
    if (!building) return;
    building.popAnim = 1.0;
  }

  function spawnBurst(gx, gy, paletteColors, count) {
    const colors = paletteColors || ['#D4AF37', '#66CCCC', '#FAF8F5', '#7A9A82'];
    const n = count || 12;
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
      const speed = 26 + Math.random() * 44;
      particles.push({
        gx: gx,
        gy: gy,
        ox: 0,
        oy: -6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 36,
        size: 2.4 + Math.random() * 2.6,
        color: colors[i % colors.length],
        age: 0,
        life: 0.65 + Math.random() * 0.35,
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
      if (!p.isCloud) {
        p.vy += 110 * dt;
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
    step: step,
    getParticles: getParticles,
  };
})(window);
