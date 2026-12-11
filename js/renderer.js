(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  const TILE_W = 68;
  const TILE_H = 34;

  const camera = {
    x: 0,
    y: 0,
    zoom: 1,
    minZoom: 0.58,
    maxZoom: 1.65,
  };

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let raindrops = [];
  let animTime = 0;
  let splashDrift = false;
  let cameraTarget = null; // { x, y, zoom }
  let deferredTags = []; // Drawn after all 3D buildings so labels are never clipped by roofs
  let cropHarvestAnims = []; // Transient visual-only tactile harvest shake/pop animations + leaf/petal particles

  // Hitboxes refreshed each frame for crisp canvas click interactions
  const hitRegions = {
    bubbles: [],       // workshop ready bubbles
    villagers: [],     // villager speech bubbles
    zones: [],         // locked expansion zone crests
    trainStation: null,
    truckDepot: null,
    vipBalloon: null,
  };

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    centerCamera();
    initRain();
  }

  function initRain() {
    raindrops = [];
    for (let i = 0; i < 85; i++) {
      raindrops.push({
        x: Math.random(),
        y: Math.random(),
        len: 10 + Math.random() * 12,
        speed: 0.65 + Math.random() * 0.45,
      });
    }
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || global.innerWidth;
    height = canvas.clientHeight || global.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  function centerCamera() {
    // Center around middle of starting 12x12 clearing (gx=9.5, gy=9.5)
    const pt = isoRaw(9.5, 9.5);
    camera.x = -pt.x;
    camera.y = -pt.y + 18;
    camera.zoom = width < 760 ? 0.78 : 1.02;
    cameraTarget = null;
  }

  function setSplashDrift(active) {
    splashDrift = !!active;
    if (splashDrift) {
      cameraTarget = null;
    }
  }

  function panToGrid(gx, gy, targetZoom) {
    const pt = isoRaw(gx, gy);
    cameraTarget = {
      x: -pt.x,
      y: -pt.y + 18,
      zoom: targetZoom || Math.max(camera.zoom, width < 760 ? 0.88 : 1.05),
    };
  }

  function cancelPan() {
    cameraTarget = null;
  }

  function getTileScreenCenter(gx, gy, size) {
    const s = size || 1;
    const top = gridToScreen(gx, gy);
    const bot = gridToScreen(gx + s, gy + s);
    return {
      x: (top.x + bot.x) * 0.5,
      y: (top.y + bot.y) * 0.5,
    };
  }

  function isoRaw(gx, gy) {
    return {
      x: (gx - gy) * (TILE_W * 0.5),
      y: (gx + gy) * (TILE_H * 0.5),
    };
  }

  function gridToScreen(gx, gy) {
    const p = isoRaw(gx, gy);
    return {
      x: width * 0.5 + (p.x + camera.x) * camera.zoom,
      y: height * 0.5 + (p.y + camera.y) * camera.zoom,
    };
  }

  function screenToGrid(sx, sy) {
    const wx = (sx - width * 0.5) / camera.zoom - camera.x;
    const wy = (sy - height * 0.5) / camera.zoom - camera.y;
    const halfW = TILE_W * 0.5;
    const halfH = TILE_H * 0.5;
    const gx = (wx / halfW + wy / halfH) * 0.5;
    const gy = (wy / halfH - wx / halfW) * 0.5;
    return {
      gx: Math.floor(gx),
      gy: Math.floor(gy),
      fx: gx,
      fy: gy,
    };
  }

  function drawDiamond(cx, cy, w, h, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
    ctx.lineTo(cx, cy + h);
    ctx.lineTo(cx - w * 0.5, cy + h * 0.5);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 1;
      ctx.stroke();
    }
  }

  function drawIsoBox(cx, baseY, bw, bh, heightPx, topColor, leftColor, rightColor) {
    const hw = bw * 0.5;
    const hh = bh * 0.5;
    // Left face
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY - hh);
    ctx.lineTo(cx, baseY);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx - hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(cx + hw, baseY - hh);
    ctx.lineTo(cx, baseY);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx + hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();

    // Top face
    ctx.beginPath();
    ctx.moveTo(cx, baseY - bh - heightPx);
    ctx.lineTo(cx + hw, baseY - hh - heightPx);
    ctx.lineTo(cx, baseY - heightPx);
    ctx.lineTo(cx - hw, baseY - hh - heightPx);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
  }

  function drawPitchedRoof(cx, baseY, bw, bh, roofH, leftColor, rightColor, ridgeColor) {
    const hw = bw * 0.54;
    const hh = bh * 0.54;
    const ridgeOffset = hw * 0.25;

    // Left slope
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY - hh);
    ctx.lineTo(cx, baseY + 2);
    ctx.lineTo(cx + ridgeOffset, baseY - hh - roofH);
    ctx.lineTo(cx - hw + ridgeOffset, baseY - bh - roofH * 0.85);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right slope
    ctx.beginPath();
    ctx.moveTo(cx + hw, baseY - hh);
    ctx.lineTo(cx, baseY + 2);
    ctx.lineTo(cx + ridgeOffset, baseY - hh - roofH);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();

    // Subtle ridge highlight
    if (ridgeColor) {
      ctx.beginPath();
      ctx.moveTo(cx + ridgeOffset, baseY - hh - roofH);
      ctx.lineTo(cx - hw + ridgeOffset, baseY - bh - roofH * 0.85);
      ctx.strokeStyle = ridgeColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  function shade(hex, delta) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + delta));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + delta));
    const b = Math.min(255, Math.max(0, (num & 255) + delta));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawBackdrop(weatherId) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    if (weatherId === 'dusk') {
      grad.addColorStop(0, '#DFC7B0');
      grad.addColorStop(0.45, '#CFD8CE');
      grad.addColorStop(1, '#AFC4B8');
    } else if (weatherId === 'rainy') {
      grad.addColorStop(0, '#B9CACD');
      grad.addColorStop(0.45, '#B7CBC8');
      grad.addColorStop(1, '#9EB8B4');
    } else {
      grad.addColorStop(0, '#DCEAE4');
      grad.addColorStop(0.42, '#CAE0D4');
      grad.addColorStop(1, '#ADC9BA');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Distant rolling Cotswold valley hills for atmospheric depth (removes flat empty backdrop feel)
    ctx.save();
    ctx.fillStyle = weatherId === 'dusk' ? 'rgba(155, 168, 150, 0.28)' : 'rgba(128, 162, 142, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.34);
    ctx.bezierCurveTo(width * 0.22, height * 0.16, width * 0.48, height * 0.36, width * 0.72, height * 0.22);
    ctx.bezierCurveTo(width * 0.86, height * 0.14, width * 0.94, height * 0.24, width, height * 0.2);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = weatherId === 'dusk' ? 'rgba(136, 152, 134, 0.22)' : 'rgba(110, 146, 126, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.56);
    ctx.bezierCurveTo(width * 0.28, height * 0.42, width * 0.58, height * 0.62, width, height * 0.46);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSurroundingWoodland(layer) {
    const z = camera.zoom;
    // Split into 'back' (behind northern hills/meadow) and 'front' (south/lower borders)
    // so no outer pine tree is ever sliced in half by ground tiles or mist polygons!
    const backTrees = [
      // Far west hillside (well clear of zone-nw/zone-sw edges)
      [-2.4, 5.2], [-2.8, 8.6], [-2.5, 12.2], [-2.9, 15.6],
      [-3.9, 7.2], [-3.8, 11.4],
      // Far east hillside (well clear of railway & zone-ne/zone-se edges)
      [21.6, 4.4], [22.2, 8.0], [21.8, 11.8], [22.4, 15.2],
      [23.2, 6.2], [23.1, 13.4],
    ];
    const frontTrees = [
      // South foreground hillside framing the valley cleanly outside the 20x20 diamond
      [2.2, 21.6], [6.4, 21.9], [10.4, 21.6], [14.4, 22.0], [18.2, 21.7],
      [4.5, 22.9], [12.5, 22.8], [16.8, 22.9],
      [-1.8, 19.6], [21.4, 19.4],
    ];
    const list = layer === 'front' ? frontTrees : backTrees;
    list.forEach(function (t, i) {
      const p = gridToScreen(t[0], t[1]);
      ctx.save();
      ctx.globalAlpha = layer === 'front' ? (i % 2 === 0 ? 0.88 : 0.78) : (i % 3 === 0 ? 0.62 : 0.76);
      drawPineTree(p.x, p.y, z * (0.86 + (i % 3) * 0.13));
      ctx.restore();
    });
  }

  function drawNorthernLandmarks(state) {
    const z = camera.zoom;
    const grassTex = EGV.ASSETS.getTerrainImage('grass-tile');

    // Extended scenic green hillside meadow (gy = -2..3) using the EXACT SAME grass-tile.png texture as the main valley
    // so Train Station, Truck Depot, and hillside pines sit seamlessly on one unified textured meadow (zero flat checkerboard!)
    for (let gy = -2; gy < 4; gy++) {
      for (let gx = 0; gx < EGV.DATA.GRID_SIZE; gx++) {
        const pt = gridToScreen(gx, gy);
        const w = TILE_W * z;
        const h = TILE_H * z;
        if (grassTex) {
          drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, grassTex);
          if (gy < 0) {
            // Subtle distant hillside atmospheric veil for gentle depth
            drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, 'rgba(130, 156, 138, 0.22)', null);
          } else if ((gx + gy) % 2 === 1) {
            drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, 'rgba(47, 74, 54, 0.045)', null);
          }
        } else {
          const fill = gy < 0
            ? ((gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82')
            : ((gx + gy) % 2 === 0 ? '#9AB69F' : '#91AE96');
          drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, fill, null);
        }

        // Woodland pine ridge along the back hillside (gy = -2 & -1, cleanly framing station & truck depot with breathing room)
        if (gy === -2 && gx % 2 === 0 && gx !== 14 && gx !== 16) {
          drawPineTree(pt.x, pt.y + h * 0.5, z * 0.94);
        } else if (gy === -1 && (gx < 6 || gx > 16) && gx % 2 === 1) {
          drawPineTree(pt.x, pt.y + h * 0.5, z * 0.88);
        }
      }
    }

    // 0b. Option 3A: Extend sparkling creek smoothly north from gy=4 through gy=3 into the railway culvert arch (gx=15)
    const riverTex = EGV.ASSETS.getTerrainImage('river-tile');
    const cTileW = TILE_W * z;
    const cTileH = TILE_H * z;
    [3.0, 2.58].forEach(function (rgy) {
      const rpt = gridToScreen(EGV.DATA.RIVER_X, rgy);
      if (riverTex) {
        drawClippedDiamondTile(rpt.x, rpt.y, cTileW + 1, cTileH + 1, riverTex);
      } else {
        drawDiamond(rpt.x, rpt.y, cTileW + 0.8, cTileH + 0.8, '#6EBABA', null);
      }
      // Subtle animated water shimmer emerging from the railway culvert
      const rx = rpt.x + Math.sin(animTime * 1.7 + rgy) * 4 * z;
      const ry = rpt.y + cTileH * 0.48 + ((animTime * 10 + rgy * 7) % (cTileH * 0.35));
      ctx.strokeStyle = 'rgba(250, 248, 245, 0.52)';
      ctx.lineWidth = 1.15 * z;
      ctx.beginPath();
      ctx.moveTo(rx - 5 * z, ry);
      ctx.lineTo(rx + 5 * z, ry - 1.8 * z);
      ctx.stroke();
    });

    // 1. 3D Miniature Railway Embankment, Crushed-Stone Ballast, 3D Wooden Sleepers & Highlighted Twin Steel Rails
    // Bounded strictly inside the valley meadow (gx = 0.08..19.92) with soft mist/meadow edge fades at both ends!
    const trackY = 2.42;
    const startPt = gridToScreen(0.08, trackY);
    const endPt = gridToScreen(19.92, trackY);
    ctx.save();
    ctx.lineCap = 'butt';

    // Helper: create a gradient along the railway that fades smoothly into the meadow at both ends
    function makeTrackFadeGrad(r, g, b, maxA) {
      const grad = ctx.createLinearGradient(startPt.x, startPt.y, endPt.x, endPt.y);
      grad.addColorStop(0.0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      grad.addColorStop(0.065, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
      grad.addColorStop(0.935, 'rgba(' + r + ',' + g + ',' + b + ',' + maxA + ')');
      grad.addColorStop(1.0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      return grad;
    }

    // 1a. Soft grass-to-ballast feathered earth/moss verge so embankment merges organically into meadow
    ctx.strokeStyle = makeTrackFadeGrad(122, 134, 108, 0.42);
    ctx.lineWidth = 25 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x, startPt.y + 0.5 * z);
    ctx.lineTo(endPt.x, endPt.y + 0.5 * z);
    ctx.stroke();

    // 1b. Shaded lower-left embankment bevel (gives raised 3D ballast bed thickness)
    ctx.strokeStyle = makeTrackFadeGrad(116, 104, 88, 0.65);
    ctx.lineWidth = 19 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x - 1.2 * z, startPt.y + 1.8 * z);
    ctx.lineTo(endPt.x - 1.2 * z, endPt.y + 1.8 * z);
    ctx.stroke();

    // 1c. Main warm British limestone/granite crushed-stone ballast bed
    ctx.strokeStyle = makeTrackFadeGrad(183, 173, 160, 1.0);
    ctx.lineWidth = 15.5 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x, startPt.y);
    ctx.lineTo(endPt.x, endPt.y);
    ctx.stroke();

    // 1d. Sunlit upper-right ballast shoulder highlight
    ctx.strokeStyle = makeTrackFadeGrad(218, 210, 198, 0.52);
    ctx.lineWidth = 6.5 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x + 2.2 * z, startPt.y - 3.6 * z);
    ctx.lineTo(endPt.x + 2.2 * z, endPt.y - 3.6 * z);
    ctx.stroke();

    // 1e. Deterministic crushed-stone gravel pebbles scattered inside the meadow bounds (with end fade)
    for (let gIdx = 0; gIdx < 150; gIdx++) {
      const gt = 0.25 + (gIdx / 150) * 19.5;
      const edgeFade = Math.min(1, Math.min(gt - 0.15, 19.85 - gt) / 1.1);
      if (edgeFade <= 0.05) continue;
      const hash = Math.sin(gIdx * 127.1 + 311.7) * 43758.5453;
      const frac = hash - Math.floor(hash);
      const hash2 = Math.sin(gIdx * 269.5 + 183.3) * 43758.5453;
      const frac2 = hash2 - Math.floor(hash2);
      const gyOff = (frac - 0.5) * 0.44;
      const gp = gridToScreen(gt, trackY + gyOff);
      ctx.fillStyle = frac2 > 0.5
        ? 'rgba(235, 228, 216, ' + (0.58 * edgeFade).toFixed(2) + ')'
        : 'rgba(98, 88, 76, ' + (0.45 * edgeFade).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, (1.1 + frac2 * 1.1) * z, (0.65 + frac * 0.55) * z, 0.46, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1f. 3D Wooden Sleepers (ties) strictly inside meadow bounds with smooth edge fade
    for (let t = 0.30; t <= 19.70; t += 0.36) {
      const edgeFade = Math.min(1, Math.min(t - 0.15, 19.85 - t) / 1.05);
      if (edgeFade <= 0.05) continue;
      const p1 = gridToScreen(t, trackY - 0.22);
      const p2 = gridToScreen(t, trackY + 0.22);
      ctx.globalAlpha = edgeFade;
      // Grounded sleeper contact shadow
      ctx.strokeStyle = 'rgba(34, 28, 22, 0.30)';
      ctx.lineWidth = 3.2 * z;
      ctx.beginPath();
      ctx.moveTo(p1.x + 0.6 * z, p1.y + 2.1 * z);
      ctx.lineTo(p2.x + 0.6 * z, p2.y + 2.1 * z);
      ctx.stroke();
      // Shaded 3D wood side thickness
      ctx.strokeStyle = '#564232';
      ctx.lineWidth = 2.8 * z;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y + 1.25 * z);
      ctx.lineTo(p2.x, p2.y + 1.25 * z);
      ctx.stroke();
      // Sunlit weathered oak top face
      ctx.strokeStyle = '#7E644F';
      ctx.lineWidth = 2.4 * z;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      // Subtle top-edge wood highlight
      ctx.strokeStyle = 'rgba(182, 156, 130, 0.42)';
      ctx.lineWidth = 0.8 * z;
      ctx.beginPath();
      ctx.moveTo(p1.x + 0.3 * z, p1.y - 0.5 * z);
      ctx.lineTo(p2.x + 0.3 * z, p2.y - 0.5 * z);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 1g. Twin 3D Steel Rails with smooth end fade-out at meadow borders
    [trackY - 0.12, trackY + 0.12].forEach(function (ry) {
      const a = gridToScreen(0.08, ry);
      const b = gridToScreen(19.92, ry);
      // Rail base / web shadow onto sleepers
      ctx.strokeStyle = makeTrackFadeGrad(28, 34, 36, 0.46);
      ctx.lineWidth = 2.4 * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 1.15 * z);
      ctx.lineTo(b.x, b.y + 1.15 * z);
      ctx.stroke();
      // Steel rail profile body
      ctx.strokeStyle = makeTrackFadeGrad(82, 94, 98, 1.0);
      ctx.lineWidth = 2.1 * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Top sunlit brushed-steel specular glint
      ctx.strokeStyle = makeTrackFadeGrad(208, 218, 222, 0.78);
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 0.65 * z);
      ctx.lineTo(b.x, b.y - 0.65 * z);
      ctx.stroke();
    });

    // 1h. 3D British Stone Railway Culvert Arch (Option 3A) — exact bank-aligned geometry
    // River spans gx=15.0..16.0; left pier sits solidly on left grass bank (14.66..15.00),
    // right pier sits symmetrically on right grass bank (16.00..16.34), arch spans full water width (15.00..16.00).
    (function drawRailwayCulvert() {
      const rx = EGV.DATA.RIVER_X;
      const baseGy = 2.98;
      const railEdgeGy = trackY + 0.16; // top stone parapet meets south ballast edge cleanly
      const wallH = 11.0 * z;

      // Exact water-level bank & pier base points
      const pL = gridToScreen(rx - 0.34, baseGy); // left pier outer corner on grass
      const bL = gridToScreen(rx + 0.00, baseGy); // exact left river bank
      const bR = gridToScreen(rx + 1.00, baseGy); // exact right river bank
      const pR = gridToScreen(rx + 1.34, baseGy); // right pier outer corner on grass

      // Top of vertical masonry headwall
      const tL = { x: pL.x, y: pL.y - wallH };
      const tR = { x: pR.x, y: pR.y - wallH };

      // Back edge of top stone coping meeting the railway ballast shoulder
      const cL = gridToScreen(rx - 0.34, railEdgeGy);
      const cR = gridToScreen(rx + 1.34, railEdgeGy);

      // Arch crown (centered strictly at midpoint between exact left & right banks!)
      const crownX = (bL.x + bR.x) * 0.5;
      const crownY = (bL.y + bR.y) * 0.5 - wallH * 0.96;

      ctx.save();
      // 1. Soft water shadow cast by the stone culvert onto the emerging creek
      ctx.fillStyle = 'rgba(22, 46, 52, 0.30)';
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.lineTo(bR.x - 11 * z, bR.y + 6.5 * z);
      ctx.lineTo(bL.x - 11 * z, bL.y + 6.5 * z);
      ctx.closePath();
      ctx.fill();

      // 2. Dark recessed stone culvert tunnel opening spanning exact river banks bL -> crown -> bR
      ctx.fillStyle = '#1D2C30';
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y + 0.8 * z);
      ctx.quadraticCurveTo(crownX, crownY - 4.2 * z, bR.x, bR.y + 0.8 * z);
      ctx.closePath();
      ctx.fill();

      // Deeper inner shadow inside tunnel
      ctx.fillStyle = '#121D20';
      ctx.beginPath();
      ctx.moveTo(bL.x + 4 * z, bL.y + 0.4 * z);
      ctx.quadraticCurveTo(crownX + 1.5 * z, crownY - 1.5 * z, bR.x - 4 * z, bR.y + 0.4 * z);
      ctx.closePath();
      ctx.fill();

      // 3. Masonry headwall face WITH the arch cleanly cut out
      ctx.fillStyle = '#BEB3A1';
      ctx.strokeStyle = '#7D7262';
      ctx.lineWidth = 1.0 * z;
      ctx.beginPath();
      ctx.moveTo(tL.x, tL.y);
      ctx.lineTo(tR.x, tR.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.lineTo(bR.x, bR.y);
      ctx.quadraticCurveTo(crownX, crownY - 4.2 * z, bL.x, bL.y);
      ctx.lineTo(pL.x, pL.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle stone block coursing lines on both equal piers
      ctx.strokeStyle = 'rgba(104, 94, 80, 0.36)';
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y - wallH * 0.48);
      ctx.lineTo(bL.x, bL.y - wallH * 0.48);
      ctx.moveTo(bR.x, bR.y - wallH * 0.48);
      ctx.lineTo(pR.x, pR.y - wallH * 0.48);
      ctx.stroke();

      // Grounded grass contact shadow beneath left & right piers
      ctx.fillStyle = 'rgba(30, 42, 32, 0.28)';
      ctx.beginPath();
      ctx.moveTo(pL.x - 2 * z, pL.y + 1.4 * z);
      ctx.lineTo(bL.x, bL.y + 1.2 * z);
      ctx.lineTo(bL.x, bL.y - 0.5 * z);
      ctx.lineTo(pL.x, pL.y - 0.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bR.x, bR.y + 1.2 * z);
      ctx.lineTo(pR.x + 2 * z, pR.y + 1.4 * z);
      ctx.lineTo(pR.x, pR.y - 0.5 * z);
      ctx.lineTo(bR.x, bR.y - 0.5 * z);
      ctx.closePath();
      ctx.fill();

      // 4. Sculpted cream limestone voussoir arch ring framing the opening
      ctx.strokeStyle = '#DDD3C2';
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.moveTo(bL.x, bL.y - 0.5 * z);
      ctx.quadraticCurveTo(crownX, crownY - 4.8 * z, bR.x, bR.y - 0.5 * z);
      ctx.stroke();

      // 5. Sunlit cream limestone top coping deck connecting headwall cleanly to south railway ballast
      ctx.fillStyle = '#E2D8C7';
      ctx.strokeStyle = '#9D917E';
      ctx.lineWidth = 0.95 * z;
      ctx.beginPath();
      ctx.moveTo(cL.x, cL.y);
      ctx.lineTo(cR.x, cR.y);
      ctx.lineTo(tR.x, tR.y + 0.5 * z);
      ctx.lineTo(tL.x, tL.y + 0.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny sage-green moss tufts at the base of both piers
      ctx.fillStyle = 'rgba(104, 134, 92, 0.78)';
      ctx.beginPath();
      ctx.arc(pL.x + 4 * z, pL.y - 1.5 * z, 2.2 * z, 0, Math.PI * 2);
      ctx.arc(pR.x - 4 * z, pR.y - 1.5 * z, 2.2 * z, 0, Math.PI * 2);
      ctx.fill();

      // Gentle sparkling white water foam emerging cleanly out of the culvert arch
      const foamShift = (animTime * 6) % (5 * z);
      ctx.strokeStyle = 'rgba(250, 252, 250, 0.62)';
      ctx.lineWidth = 1.2 * z;
      ctx.beginPath();
      ctx.moveTo(crownX - 7 * z - foamShift * 0.6, (bL.y + bR.y) * 0.5 + 2.5 * z + foamShift * 0.4);
      ctx.quadraticCurveTo(
        crownX - foamShift * 0.6, (bL.y + bR.y) * 0.5 + 4.8 * z + foamShift * 0.4,
        crownX + 7 * z - foamShift * 0.6, (bL.y + bR.y) * 0.5 + 2.5 * z + foamShift * 0.4
      );
      ctx.stroke();
      ctx.restore();
    })();
    ctx.restore();

    // 2. Vintage British Train Station — Mathematically aligned to EXACT 2:1 isometric grid (±0.500 slopes!)
    // Measured raw train-station.png slopes: mL = +0.3838, mR = -0.4078, bottom corner = (229, 285) of 384x286.
    // Vertical-preserving affine transform: x' = x, y' = 1.2633 * y + 0.0151 * x
    // -> Maps BOTH platform edges to EXACTLY +0.500 (parallel to rails) and -0.500 (parallel to grid) while keeping all walls 100% vertical!
    const stationImg = EGV.ASSETS.getBuildingImage('train-station');
    const tipAnchor = gridToScreen(11.42, 2.64); // Exact bottom-front corner of platform/track locked flush onto trackY = 2.42!
    const stCenter = gridToScreen(9.85, 1.55);

    // Tight isometric diamond AO shadow & soft cast shadow tracing the exact aligned stone platform base
    const sA = gridToScreen(8.15, 0.55);
    const sB = gridToScreen(11.45, 0.55);
    const sC = gridToScreen(11.45, 2.66);
    const sD = gridToScreen(8.15, 2.66);
    ctx.save();
    // Soft directional morning cast shadow onto adjacent grass
    ctx.beginPath();
    ctx.moveTo(sA.x + 10 * z, sA.y + 6 * z);
    ctx.lineTo(sB.x + 10 * z, sB.y + 6 * z);
    ctx.lineTo(sC.x + 10 * z, sC.y + 6 * z);
    ctx.lineTo(sD.x + 10 * z, sD.y + 6 * z);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26, 38, 30, 0.16)';
    ctx.fill();

    // Tight dark ground-contact AO shadow directly along the stone platform bottom edges (zero floating gap!)
    ctx.beginPath();
    ctx.moveTo(sA.x, sA.y + 1 * z);
    ctx.lineTo(sB.x + 2 * z, sB.y + 2 * z);
    ctx.lineTo(sC.x + 2 * z, sC.y + 3 * z);
    ctx.lineTo(sD.x - 1 * z, sD.y + 3 * z);
    ctx.closePath();
    ctx.fillStyle = 'rgba(22, 32, 25, 0.34)';
    ctx.fill();
    ctx.restore();

    if (stationImg) {
      const tw = TILE_W * 2.68 * z;
      const sxScale = tw / stationImg.naturalWidth;
      const syFactor = 1.2633;
      const skewY = 0.0151;
      const tipX = 229;
      const tipY = 285;

      // Apply exact vertical-preserving affine transform anchored at bottom tip (229, 285) -> tipAnchor
      ctx.save();
      ctx.translate(tipAnchor.x, tipAnchor.y);
      ctx.transform(sxScale, skewY * sxScale, 0, syFactor * sxScale, 0, 0);
      ctx.drawImage(stationImg, -tipX, -tipY);
      ctx.restore();

      // Grounding grass tufts hugging the right-rear stone foundation corner for natural hillside integration
      const grassCorner = gridToScreen(11.45, 1.55);
      ctx.fillStyle = '#6A8B70';
      ctx.beginPath();
      ctx.arc(grassCorner.x + 4 * z, grassCorner.y + 2 * z, 3.6 * z, 0, Math.PI * 2);
      ctx.arc(grassCorner.x + 8 * z, grassCorner.y + 4 * z, 2.8 * z, 0, Math.PI * 2);
      ctx.fill();

      // Transform station chimney coordinate (x=270, y=18 in raw image) into screen space for exact smoke!
      const chDx = 270 - tipX;
      const chDy = 18 - tipY;
      const chScreenX = tipAnchor.x + chDx * sxScale;
      const chScreenY = tipAnchor.y + (skewY * chDx + syFactor * chDy) * sxScale;
      drawChimneySmoke(chScreenX, chScreenY, 2, z, '250, 248, 245');
    } else {
      const stW = TILE_W * 2.1 * z;
      const stH = TILE_H * 1.05 * z;
      drawIsoBox(stCenter.x, stCenter.y + 8 * z, stW, stH, 16 * z, '#FAF8F5', '#EDE6DB', '#DDD4C6');
      drawPitchedRoof(stCenter.x, stCenter.y - 8 * z, stW * 1.05, stH * 1.05, 16 * z, '#66CCCC', '#4E9E9E', '#D4AF37');
    }

    // 3. Valley Express Truck Depot — Horizontally mirrored + mathematically aligned to EXACT 2:1 isometric grid (±0.500 slopes!)
    // Mirroring aligns the depot's doorway, loading dock & vintage pickup truck in the EXACT SAME direction as Train Station along the railway!
    // Raw slopes (mL=+0.4681, mR=-0.4574) -> after X-flip: mL'=+0.4574, mR'=-0.4681.
    // Vertical-preserving affine transform: x' = -x, y' = 1.0805 * y - 0.0058 * x
    // -> Maps BOTH the flipped pickup truck axis (+0.500) AND the right stone gable wall (-0.500) cleanly to the 2:1 grid!
    const trPt = gridToScreen(14.62, 0.82);
    const truckImg = EGV.ASSETS.getBuildingImage('truck-depot');
    if (truckImg) {
      const tw = TILE_W * 2.12 * z;
      const sxScale = tw / truckImg.naturalWidth;
      const syFactor = 1.0805;
      const skewY = -0.0058;
      // Anchor point in raw image: bottom-center of depot + truck footprint (x=192, y=282)
      const ancX = 192;
      const ancY = 282;
      const anchorX = trPt.x;
      const anchorY = trPt.y + 12 * z;

      // Helper mapping raw truck-depot.png pixel (rx, ry) -> exact mirrored screen coordinate under the affine transform
      const mapDepot = function (rx, ry) {
        const dx = rx - ancX;
        const dy = ry - ancY;
        return {
          x: anchorX - dx * sxScale,
          y: anchorY + (skewY * dx + syFactor * dy) * sxScale,
        };
      };

      ctx.save();
      // 3a. Very subtle feathered countryside packed-earth yard wear beneath flipped dock & truck
      const yardC = mapDepot(220, 260);
      const yardGrad = ctx.createRadialGradient(yardC.x, yardC.y, 10 * z, yardC.x, yardC.y, 68 * z);
      yardGrad.addColorStop(0, 'rgba(156, 142, 118, 0.20)');
      yardGrad.addColorStop(0.6, 'rgba(156, 142, 118, 0.08)');
      yardGrad.addColorStop(1, 'rgba(156, 142, 118, 0)');
      ctx.fillStyle = yardGrad;
      ctx.beginPath();
      ctx.ellipse(yardC.x, yardC.y, 68 * z, 32 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      // Global top-left sun cast vector matching train-station.png & all valley buildings: (+8*z, +4*z)
      const sunDx = 8 * z;
      const sunDy = 4 * z;

      // 3b. Shed stone foundation: directional cast shadow (global sun vector) + tight contact AO
      const shBackL = mapDepot(18, 229);
      const shStoneC = mapDepot(112, 273);
      const shDockF = mapDepot(148, 290);
      const shMidR  = mapDepot(274, 214);
      const shBackR = mapDepot(165, 165);
      // Soft directional cast shadow strictly along (+sunDx, +sunDy)
      ctx.fillStyle = 'rgba(24, 34, 26, 0.15)';
      ctx.beginPath();
      ctx.moveTo(shBackL.x + sunDx, shBackL.y + sunDy);
      ctx.lineTo(shDockF.x + sunDx, shDockF.y + sunDy);
      ctx.lineTo(shMidR.x + sunDx, shMidR.y + sunDy);
      ctx.lineTo(shBackR.x + sunDx, shBackR.y + sunDy);
      ctx.closePath();
      ctx.fill();
      // Tight ground-contact AO directly under stone plinth & dock footprint
      ctx.fillStyle = 'rgba(22, 30, 24, 0.30)';
      ctx.beginPath();
      ctx.moveTo(shBackL.x, shBackL.y + 0.8 * z);
      ctx.lineTo(shStoneC.x, shStoneC.y + 1.2 * z);
      ctx.lineTo(shDockF.x, shDockF.y + 1.2 * z);
      ctx.lineTo(shMidR.x, shMidR.y + 1.0 * z);
      ctx.lineTo(shBackR.x, shBackR.y + 0.6 * z);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(24, 32, 24, 0.34)';
      ctx.lineWidth = 2.4 * z;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shBackL.x, shBackL.y + 0.8 * z);
      ctx.lineTo(shStoneC.x, shStoneC.y + 0.8 * z);
      ctx.lineTo(shDockF.x, shDockF.y + 0.8 * z);
      ctx.stroke();

      // 3c. Physically accurate 4-wheel parallelogram chassis shadow (ZERO detached puddle below tires!)
      const pFR = mapDepot(204, 281); // front-left (inner) tire after flip
      const pFL = mapDepot(255, 306); // front-right (frontmost) tire after flip
      const pRL = mapDepot(346, 260); // rear-right (leftmost) tire after flip
      const pRR = mapDepot(296, 236); // rear-left (inner rear) tire after flip

      // Directional cast shadow shifted along the EXACT same global sun vector (+6.5*z, +3.25*z)
      const cDx = 6.5 * z;
      const cDy = 3.25 * z;
      ctx.fillStyle = 'rgba(24, 34, 26, 0.14)';
      ctx.beginPath();
      ctx.moveTo(pFR.x + cDx, pFR.y + cDy);
      ctx.lineTo(pFL.x + cDx, pFL.y + cDy);
      ctx.lineTo(pRL.x + cDx, pRL.y + cDy);
      ctx.lineTo(pRR.x + cDx, pRR.y + cDy);
      ctx.closePath();
      ctx.fill();

      // Tight under-chassis footprint shadow strictly BETWEEN the 4 wheels (never sticking out below tires!)
      ctx.fillStyle = 'rgba(20, 28, 22, 0.30)';
      ctx.beginPath();
      ctx.moveTo(pFR.x, pFR.y);
      ctx.lineTo(pFL.x, pFL.y);
      ctx.lineTo(pRL.x, pRL.y);
      ctx.lineTo(pRR.x, pRR.y);
      ctx.closePath();
      ctx.fill();

      // Razor-thin tire contact slits aligned along +0.4636 rad (parallel to flipped wheelbase & railway!)
      ctx.fillStyle = 'rgba(18, 24, 20, 0.48)';
      ctx.beginPath();
      ctx.ellipse(pFL.x + 0.5 * z, pFL.y + 0.4 * z, 6.2 * z, 1.9 * z, 0.4636, 0, Math.PI * 2);
      ctx.ellipse(pRL.x + 0.5 * z, pRL.y + 0.4 * z, 6.0 * z, 1.8 * z, 0.4636, 0, Math.PI * 2);
      ctx.ellipse(pFR.x + 0.5 * z, pFR.y + 0.4 * z, 5.2 * z, 1.6 * z, 0.4636, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw truck-depot.png with exact horizontal-mirror + vertical-preserving 2:1 affine transform
      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.transform(-sxScale, skewY * sxScale, 0, syFactor * sxScale, 0, 0);
      ctx.drawImage(truckImg, -ancX, -ancY);
      ctx.restore();

      // 3d. Subtle foreground grass blades kissing the bottom 1-2px of the stone foundation edge
      ctx.save();
      const baseTufts = [
        { rx: 22, ry: 230, r: 2.3, c: '#66876B' },
        { rx: 56, ry: 247, r: 2.0, c: '#709174' },
        { rx: 94, ry: 265, r: 2.2, c: '#628368' },
        { rx: 146, ry: 289, r: 2.0, c: '#6B8C70' },
      ];
      for (let bt = 0; bt < baseTufts.length; bt++) {
        const bItem = baseTufts[bt];
        const bp = mapDepot(bItem.rx, bItem.ry);
        ctx.fillStyle = bItem.c;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y + 0.5 * z, bItem.r * z, 0, Math.PI * 2);
        ctx.arc(bp.x - bItem.r * 0.9 * z, bp.y + 0.8 * z, bItem.r * 0.72 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Transform brick chimney coordinate (x=88, y=18 in raw image) into exact mirrored screen space!
      const chPt = mapDepot(88, 18);
      drawChimneySmoke(chPt.x, chPt.y, 2, z, '250, 248, 245');
    } else {
      ctx.fillStyle = 'rgba(28, 40, 32, 0.26)';
      ctx.beginPath();
      ctx.ellipse(trPt.x + 2 * z, trPt.y + 8 * z, 40 * z, 18 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(trPt.x, trPt.y + 4 * z, TILE_W * 1.2 * z, TILE_H * 0.9 * z, 14 * z, '#FAF8F5', '#E8DFD1', '#D6CBB9');
      drawPitchedRoof(trPt.x, trPt.y - 10 * z, TILE_W * 1.25 * z, TILE_H * 0.95 * z, 11 * z, '#C87D65', '#A55E49', '#FAF8F5');
      drawIsoBox(trPt.x - 14 * z, trPt.y + 18 * z, 28 * z, 14 * z, 11 * z, '#FAF8F5', '#66CCCC', '#45A9A9');
    }
    // Restrained floating tag positioned cleanly ABOVE the red roof & chimney (never covering roof architecture!)
    deferredTags.push({
      x: trPt.x + 4 * z,
      y: trPt.y - 114 * z,
      label: '山谷快遞貨車',
      accent: '#C87D65',
    });
    hitRegions.truckDepot = { x: trPt.x, y: trPt.y - 12 * z, r: Math.max(40, 50 * z) };

    // 4. Animated Vintage Steam Train gliding flush IN FRONT of the aligned station platform along trackY = 2.42
    const trainOffset = state.train.status === 'arrived'
      ? (1 - state.train.progress) * -12
      : (1 - state.train.progress) * 14;
    const trainGx = 11.35 + trainOffset;
    if (trainGx > -4 && trainGx < 25) {
      drawSteamTrain(state, trainGx, trackY, z, state.train.isCarnival);
    }

    deferredTags.push({
      x: stCenter.x + 4 * z,
      y: stCenter.y - 98 * z,
      label: state.train.isCarnival ? '嘉年華專列站' : '蒸汽火車站',
      accent: '#45A9A9',
    });
    hitRegions.trainStation = { x: stCenter.x, y: stCenter.y - 10 * z, r: Math.max(42, 54 * z) };
  }

  function drawSteamTrain(state, headGx, gy, z, isCarnival) {
    const isMoving = state.train.status === 'away' || state.train.progress < 0.99;
    const wheelSpin = isMoving ? animTime * 8 : 0;

    const locoImg = EGV.ASSETS.getTrainImage('steam-locomotive');
    const carImg = EGV.ASSETS.getTrainImage('train-carriage');
    const carLoadedImg = EGV.ASSETS.getTrainImage('train-carriage-loaded');

    // 3 cargo carriages behind + 1 vintage British racing-green & gold locomotive in front
    // Use calibrated buffer-to-buffer spacing when 3D train sprites are loaded (falls back to 1.42 for procedural boxes)
    const has3dTrain = !!(locoImg && carImg);
    for (let i = 3; i >= 0; i--) {
      const cxGx = has3dTrain
        ? (i === 0 ? headGx : headGx - (2.02 + (i - 1) * 1.78))
        : (headGx - i * 1.42);
      if (cxGx < -3 || cxGx > 23) continue;
      const p = gridToScreen(cxGx, gy);
      const isLoco = i === 0;

      if (isLoco && locoImg) {
        // Two-layer soft grounded shadow aligned precisely along the 2:1 rail angle (atan(0.5) ≈ 0.4636 rad)
        ctx.save();
        ctx.fillStyle = 'rgba(24, 34, 28, 0.13)';
        ctx.beginPath();
        ctx.ellipse(p.x + 2.5 * z, p.y + 3.5 * z, 40 * z, 14 * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 28, 25, 0.26)';
        ctx.beginPath();
        ctx.ellipse(p.x - 1 * z, p.y + 2 * z, 31 * z, 8 * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Anchor measured front-wheelbase midpoint (0.474, 0.853) directly onto the front rail (gy + 0.12)
        const tw = 88 * z;
        const th = tw * (locoImg.naturalHeight / locoImg.naturalWidth);
        const railFrontX = p.x - 3.6 * z;
        const railFrontY = p.y + 1.0 * z;
        const imgX = railFrontX - tw * 0.474;
        const imgY = railFrontY - th * 0.853;
        ctx.drawImage(locoImg, imgX, imgY, tw, th);
        drawChimneySmoke(imgX + tw * 0.721, imgY + th * 0.251, isMoving ? 5 : 3, z, '252, 250, 246');
        continue;
      }

      if (!isLoco && carImg) {
        // Two-layer soft grounded shadow aligned precisely along the 2:1 rail angle
        ctx.save();
        ctx.fillStyle = 'rgba(24, 34, 28, 0.12)';
        ctx.beginPath();
        ctx.ellipse(p.x + 2 * z, p.y + 3 * z, 35 * z, 12.5 * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 28, 25, 0.25)';
        ctx.beginPath();
        ctx.ellipse(p.x - 1 * z, p.y + 1.8 * z, 27 * z, 7.2 * z, 0.4636, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Anchor measured front-wheelbase midpoint (0.407, 0.860) directly onto the front rail
        const crate = state.train.crates && state.train.crates[i - 1];
        const spr = crate && crate.loaded && carLoadedImg ? carLoadedImg : carImg;
        const tw = 78 * z;
        const th = tw * (spr.naturalHeight / spr.naturalWidth);
        const railFrontX = p.x - 3.6 * z;
        const railFrontY = p.y + 1.0 * z;
        const imgX = railFrontX - tw * 0.407;
        const imgY = railFrontY - th * 0.860;
        ctx.drawImage(spr, imgX, imgY, tw, th);
        continue;
      }

      // Grounded railbed under-shadow directly on the sleepers (procedural fallback)
      ctx.fillStyle = 'rgba(22, 30, 32, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4 * z, 24 * z, 9.5 * z, 0.45, 0, Math.PI * 2);
      ctx.fill();

      // Iron bogie wheels seated directly on top of the twin rails
      [-10, 8].forEach(function (wx) {
        const wy = wx * 0.5;
        ctx.fillStyle = '#2B3336';
        ctx.beginPath();
        ctx.arc(p.x + wx * z, p.y + (2 + wy) * z, 4.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D4AF37';
        ctx.beginPath();
        ctx.arc(p.x + (wx + Math.cos(wheelSpin) * 1.2) * z, p.y + (2 + wy + Math.sin(wheelSpin) * 0.8) * z, 1.6 * z, 0, Math.PI * 2);
        ctx.fill();
      });

      if (isLoco) {
        // Vintage British Racing Green & Burnished Gold Steam Locomotive
        const cabTop = isCarnival ? '#E4C15A' : '#3C6550';
        const cabL = isCarnival ? '#C99F2D' : '#2C4F3E';
        const cabR = isCarnival ? '#9D7B1A' : '#1F3A2D';
        const boilerTop = isCarnival ? '#D4AF37' : '#335946';
        const boilerL = isCarnival ? '#B79124' : '#264436';
        const boilerR = isCarnival ? '#8C6C15' : '#1B3328';

        // Rear engineer cab
        drawIsoBox(p.x - 7 * z, p.y + 1 * z, 22 * z, 11 * z, 22 * z, cabTop, cabL, cabR);
        // Warm golden cab window
        ctx.fillStyle = '#FBE8B0';
        ctx.fillRect(p.x - 14 * z, p.y - 16 * z, 6 * z, 6 * z);
        // Cab champagne-gold roof trim
        drawIsoBox(p.x - 7 * z, p.y - 21 * z, 24 * z, 12 * z, 2.5 * z, '#D4AF37', '#B69024', '#8F6F16');

        // Front cylindrical boiler body
        drawIsoBox(p.x + 8 * z, p.y + 7 * z, 24 * z, 12 * z, 15 * z, boilerTop, boilerL, boilerR);
        // Brass boiler trim rings
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.6 * z;
        ctx.beginPath();
        ctx.moveTo(p.x + 1 * z, p.y - 7 * z);
        ctx.lineTo(p.x + 11 * z, p.y - 2 * z);
        ctx.stroke();

        // Warm glowing front headlamp
        ctx.fillStyle = '#FFF3C4';
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.2 * z;
        ctx.beginPath();
        ctx.arc(p.x + 18 * z, p.y + 2 * z, 3.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tall brass-crowned smokestack funnel
        drawIsoBox(p.x + 12 * z, p.y - 8 * z, 8 * z, 4.5 * z, 12 * z, '#D4AF37', '#353F42', '#232B2E');

        // Billowing white steam puffs drifting back from chimney
        const puffCount = isMoving ? 5 : 3;
        const steamRate = isMoving ? 1.55 : 0.85;
        for (let s = 0; s < puffCount; s++) {
          const phase = (animTime * steamRate + s / puffCount) % 1;
          ctx.beginPath();
          ctx.arc(
            p.x + (11 - phase * (isMoving ? 34 : 20)) * z,
            p.y - (22 + phase * 26) * z,
            (4 + phase * 8.5) * z,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = 'rgba(252, 250, 246, ' + (0.72 * (1 - phase)).toFixed(2) + ')';
          ctx.fill();
        }
      } else {
        // Coupling bar to next car
        ctx.strokeStyle = '#536064';
        ctx.lineWidth = 2 * z;
        ctx.beginPath();
        ctx.moveTo(p.x + 14 * z, p.y + 4 * z);
        ctx.lineTo(p.x + 22 * z, p.y + 8 * z);
        ctx.stroke();

        // Vintage British cream & green/gold cargo carriage
        const bodyTop = isCarnival ? '#EFE4C3' : '#FAF6EC';
        const bodyL = isCarnival ? '#D4AF37' : '#4E755F';
        const bodyR = isCarnival ? '#A7841E' : '#395948';
        drawIsoBox(p.x, p.y + 4 * z, 38 * z, 19 * z, 13 * z, bodyTop, bodyL, bodyR);

        // Champagne-gold side stripe
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.6 * z;
        ctx.beginPath();
        ctx.moveTo(p.x - 18 * z, p.y - 5 * z);
        ctx.lineTo(p.x, p.y + 4 * z);
        ctx.lineTo(p.x + 18 * z, p.y - 5 * z);
        ctx.stroke();

        // Show loaded golden tea crate sitting inside carriage if that crate is filled!
        const crate = state.train.crates && state.train.crates[i - 1];
        if (crate && crate.loaded) {
          drawIsoBox(p.x, p.y - 8 * z, 18 * z, 9 * z, 8 * z, '#E8C96A', '#C87D65', '#A55E49');
        }
      }
    }
  }

  function drawPineTree(x, y, z) {
    const pineImg = EGV.ASSETS.getNatureImage('pine-tree');
    // Soft two-layer grounded shadow (directional cast + tight trunk contact AO)
    ctx.fillStyle = 'rgba(30, 44, 34, 0.12)';
    ctx.beginPath();
    ctx.ellipse(x + 4 * z, y + 3.5 * z, 18 * z, 7.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(24, 36, 28, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x + 1 * z, y + 2.5 * z, 11 * z, 4.6 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pineImg) {
      const tw = 44 * z;
      const th = tw * (pineImg.naturalHeight / pineImg.naturalWidth);
      ctx.drawImage(pineImg, x - tw * 0.5, y + 4.5 * z - th, tw, th);
      return;
    }

    ctx.fillStyle = '#735C4B';
    ctx.fillRect(x - 2.2 * z, y - 6 * z, 4.4 * z, 8 * z);

    // Sculpted layered Morandi British pine foliage (left sunlit / right shaded)
    const layers = [
      { dy: -7, r: 13, c: '#4E6E57', hi: '#64876D' },
      { dy: -15, r: 10.5, c: '#5B7E64', hi: '#74987D' },
      { dy: -22, r: 7.5, c: '#6B8F74', hi: '#87AA90' },
    ];
    layers.forEach(function (l) {
      ctx.beginPath();
      ctx.moveTo(x, y + (l.dy - l.r * 1.15) * z);
      ctx.lineTo(x + l.r * z, y + l.dy * z);
      ctx.lineTo(x - l.r * z, y + l.dy * z);
      ctx.closePath();
      ctx.fillStyle = l.c;
      ctx.fill();
      // Left sunlit facet
      ctx.beginPath();
      ctx.moveTo(x, y + (l.dy - l.r * 1.15) * z);
      ctx.lineTo(x - l.r * z, y + l.dy * z);
      ctx.lineTo(x, y + (l.dy + 1.5) * z);
      ctx.closePath();
      ctx.fillStyle = l.hi;
      ctx.fill();
    });
  }

  function drawClippedDiamondTile(cx, cy, w, h, img) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.5);
    ctx.lineTo(cx, cy + h);
    ctx.lineTo(cx - w * 0.5, cy + h * 0.5);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, cx - w * 0.52, cy - h * 0.04, w * 1.04, h * 1.08);
    ctx.restore();
  }

  function isPointVisible(sx, sy, pad) {
    return sx >= -pad && sx <= width + pad && sy >= -pad && sy <= height + pad;
  }

  function drawGroundGrid(state) {
    const z = camera.zoom;
    const w = TILE_W * z;
    const h = TILE_H * z;
    const size = EGV.DATA.GRID_SIZE;
    const grassTex = EGV.ASSETS.getTerrainImage('grass-tile');
    const riverTex = EGV.ASSETS.getTerrainImage('river-tile');
    const cullPad = TILE_W * 1.4 * z;

    for (let gy = 4; gy < size; gy++) {
      for (let gx = 0; gx < size; gx++) {
        const pt = gridToScreen(gx, gy);
        if (!isPointVisible(pt.x, pt.y + h * 0.5, cullPad)) continue;
        const unlocked = EGV.STATE.isTileUnlocked(state, gx, gy);

        if (EGV.STATE.isRiverTile(gx, gy)) {
          // Animated sparkling river tile
          if (riverTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, riverTex);
          } else {
            const wave = Math.sin(animTime * 2.2 + gy * 0.85) * 0.5 + 0.5;
            const waterFill = wave > 0.5 ? '#79C4C4' : '#6EBABA';
            drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, waterFill, 'rgba(255,255,255,0.22)', 0.8);
          }

          // Water ripple glint
          const rx = pt.x + Math.sin(animTime * 1.7 + gy) * 6 * z;
          const ry = pt.y + h * 0.45 + ((animTime * 12 + gy * 9) % (h * 0.45));
          ctx.strokeStyle = 'rgba(250, 248, 245, 0.55)';
          ctx.lineWidth = 1.2 * z;
          ctx.beginPath();
          ctx.moveTo(rx - 6 * z, ry);
          ctx.lineTo(rx + 6 * z, ry - 2 * z);
          ctx.stroke();
        } else if (EGV.STATE.isBridgeTile(gx, gy)) {
          // 1. Real sparkling river flowing beneath the 3D miniature British stone-and-oak arched footbridge
          if (riverTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, riverTex);
          } else {
            drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, '#6EBABA', null);
          }

          // Water ripple glint passing under the stone arch
          const rx = pt.x + Math.sin(animTime * 1.7 + gy) * 5 * z;
          const ry = pt.y + h * 0.56 + ((animTime * 11 + gy * 8) % (h * 0.34));
          ctx.strokeStyle = 'rgba(250, 248, 245, 0.52)';
          ctx.lineWidth = 1.15 * z;
          ctx.beginPath();
          ctx.moveTo(rx - 5 * z, ry);
          ctx.lineTo(rx + 5 * z, ry - 1.8 * z);
          ctx.stroke();

          // 3D bridge sprite itself is drawn in drawRiverBridges() right after cobblestone-path so neither end is ever clipped!
        } else if (unlocked) {
          if (grassTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, grassTex);
            if ((gx + gy) % 2 === 1) {
              drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, 'rgba(47, 74, 54, 0.045)', 'rgba(250, 248, 245, 0.1)', 0.5);
            }
          } else {
            const isAlt = (gx + gy) % 2 === 0;
            const grass = isAlt ? '#9AB69F' : '#91AE96';
            drawDiamond(pt.x, pt.y, w + 0.7, h + 0.7, grass, 'rgba(250, 248, 245, 0.15)', 0.7);
          }
        } else {
          // Locked wild British woodland meadow — continuous grass-tile.png with soft natural forest shade (ZERO grey boxes!)
          if (grassTex) {
            drawClippedDiamondTile(pt.x, pt.y, w + 1, h + 1, grassTex);
            drawDiamond(pt.x, pt.y, w + 0.9, h + 0.9, 'rgba(30, 54, 36, 0.14)', null);
          } else {
            const wildGrass = (gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82';
            drawDiamond(pt.x, pt.y, w + 1.0, h + 1.0, wildGrass, null);
          }
        }
      }
    }
  }

  function drawRiverBridges(z) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    const bridgeImg = EGV.ASSETS.getTerrainImage('stone-bridge');
    const rx = EGV.DATA.RIVER_X;
    EGV.DATA.BRIDGE_YS.forEach(function (by) {
      const pt = gridToScreen(rx, by);
      if (bridgeImg) {
        // Soft grounded water shadow beneath the arched bridge span
        drawDiamond(pt.x + 1.5 * z, pt.y + 3 * z, w * 0.96, h * 0.92, 'rgba(20, 44, 50, 0.32)', null);
        // Exact arch-base calibration (measured on 280x193 stone-bridge.png: left inner arch foot = 23.6%, right = 54.3% -> span = 30.7% of bw, arch mid = 38.9% X, 69.9% Y)
        // Locks the stone arch opening 100% onto the exact river banks (rx, by+1) .. (rx+1, by+1) so neither abutment ever steps into the water!
        const bankL = gridToScreen(rx, by + 1);
        const bankR = gridToScreen(rx + 1, by + 1);
        const bankMidX = (bankL.x + bankR.x) * 0.5;
        const bankMidY = (bankL.y + bankR.y) * 0.5;
        const bw = (TILE_W * 0.5 * z) / 0.307;
        const bh = bw * (bridgeImg.naturalHeight / bridgeImg.naturalWidth);
        ctx.drawImage(bridgeImg, bankMidX - bw * 0.389, bankMidY - bh * 0.699, bw, bh);
      } else {
        const deckLift = 5.5 * z;
        drawDiamond(pt.x + 2 * z, pt.y + 3 * z, w * 0.98, h * 0.94, 'rgba(22, 46, 52, 0.40)', null);
        drawDiamond(pt.x, pt.y - deckLift, w * 0.98, h * 0.98, '#D2B998', '#A69072', 1.1 * z);
      }
    });
  }

  function drawWoodenFenceSegment(x1, y1, x2, y2, z) {
    ctx.save();
    // Soft ground contact shadow along fence line
    ctx.strokeStyle = 'rgba(26, 40, 28, 0.22)';
    ctx.lineWidth = 2.6 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 + 1.2 * z, y1 + 1.2 * z);
    ctx.lineTo(x2 + 1.2 * z, y2 + 1.2 * z);
    ctx.stroke();

    // Two horizontal British cream-white wooden rails (shaded underside + sunlit top)
    [4.2, 8.2].forEach(function (rh) {
      ctx.strokeStyle = '#C9BDA6';
      ctx.lineWidth = 2.1 * z;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh * z + 0.9 * z);
      ctx.lineTo(x2, y2 - rh * z + 0.9 * z);
      ctx.stroke();

      ctx.strokeStyle = '#FAF5E8';
      ctx.lineWidth = 1.65 * z;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - rh * z);
      ctx.lineTo(x2, y2 - rh * z);
      ctx.stroke();
    });

    // Three vertical cream-white fence posts (endpoints + midpoint)
    const posts = [0, 0.5, 1];
    for (let i = 0; i < posts.length; i++) {
      const t = posts[i];
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      // Post shaded side
      ctx.fillStyle = '#CFC3AC';
      ctx.fillRect(px - 1.1 * z, py - 10.5 * z, 2.6 * z, 10.5 * z);
      // Post sunlit face
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(px - 1.3 * z, py - 10.5 * z, 1.5 * z, 10.5 * z);
      // Warm cap finial
      ctx.fillStyle = '#E5DAC4';
      ctx.fillRect(px - 1.5 * z, py - 11.4 * z, 3.0 * z, 1.2 * z);
    }
    ctx.restore();
  }

  function collectEstateBoundaryFences(state, elevated) {
    const size = EGV.DATA.GRID_SIZE;
    const z = camera.zoom;
    const cullPad = TILE_W * 1.6 * z;

    for (let gy = 4; gy < size; gy++) {
      for (let gx = 0; gx < size; gx++) {
        if (!EGV.STATE.isTileUnlocked(state, gx, gy)) continue;
        if (EGV.STATE.isRiverTile(gx, gy) || EGV.STATE.isBridgeTile(gx, gy)) continue;

        const pt = gridToScreen(gx, gy);
        if (!isPointVisible(pt.x, pt.y, cullPad)) continue;

        // Check 4 neighbors: whenever a playable dry neighbor is LOCKED, place a cream-white fence along the shared edge!
        const edges = [
          // West neighbor (gx - 1, gy): shared edge is (gx, gy) -> (gx, gy + 1)
          { nx: gx - 1, ny: gy, a: [gx, gy], b: [gx, gy + 1], d: gx + gy - 0.12 },
          // East neighbor (gx + 1, gy): shared edge is (gx + 1, gy) -> (gx + 1, gy + 1)
          { nx: gx + 1, ny: gy, a: [gx + 1, gy], b: [gx + 1, gy + 1], d: gx + gy + 0.88 },
          // North neighbor (gx, gy - 1): shared edge is (gx, gy) -> (gx + 1, gy)
          { nx: gx, ny: gy - 1, a: [gx, gy], b: [gx + 1, gy], d: gx + gy - 0.12 },
          // South neighbor (gx, gy + 1): shared edge is (gx, gy + 1) -> (gx + 1, gy + 1)
          { nx: gx, ny: gy + 1, a: [gx, gy + 1], b: [gx + 1, gy + 1], d: gx + gy + 0.88 },
        ];
        for (let e = 0; e < edges.length; e++) {
          const ed = edges[e];
          if (ed.nx < 0 || ed.nx >= size || ed.ny < 4 || ed.ny >= size) continue;
          if (EGV.STATE.isRiverTile(ed.nx, ed.ny) || EGV.STATE.isBridgeTile(ed.nx, ed.ny)) continue;
          if (!EGV.STATE.isTileUnlocked(state, ed.nx, ed.ny)) {
            elevated.push({
              kind: 'fence',
              a: ed.a,
              b: ed.b,
              depth: ed.d,
            });
          }
        }
      }
    }
  }

  function drawDeedSignpost(gx, gy, zone, isHovered, z) {
    const pt = gridToScreen(gx, gy);
    const lift = isHovered ? 3.5 * z : 0;
    const bob = isHovered ? Math.sin(animTime * 5) * 1.5 * z : 0;
    const baseY = pt.y + TILE_H * 0.55 * z;

    ctx.save();
    // Soft grounded shadow
    ctx.fillStyle = 'rgba(26, 38, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(pt.x + 2 * z, baseY + 1 * z, 11 * z, 4.8 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle golden hover aura
    if (isHovered) {
      ctx.fillStyle = 'rgba(212, 175, 55, 0.24)';
      ctx.beginPath();
      ctx.arc(pt.x, baseY - 19 * z - lift, 20 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Weathered oak vertical post
    ctx.fillStyle = '#6B4F37';
    ctx.fillRect(pt.x - 2.2 * z, baseY - 22 * z - lift + bob, 4.4 * z, 22 * z);
    ctx.fillStyle = '#8A6A4E';
    ctx.fillRect(pt.x - 2.2 * z, baseY - 22 * z - lift + bob, 1.8 * z, 22 * z);

    // Tiny grass tuft hugging signpost base
    ctx.fillStyle = '#6A8B70';
    ctx.beginPath();
    ctx.arc(pt.x - 3.2 * z, baseY, 2.5 * z, 0, Math.PI * 2);
    ctx.arc(pt.x + 3.4 * z, baseY + 0.5 * z, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();

    // Miniature framed wooden deed signboard
    const bw = 28 * z;
    const bh = 20 * z;
    const bx = pt.x - bw * 0.5;
    const by = baseY - 34 * z - lift + bob;

    // Outer walnut frame
    ctx.fillStyle = '#75563B';
    roundRect(bx - 1.5 * z, by - 1.5 * z, bw + 3 * z, bh + 3 * z, 5 * z);
    ctx.fill();

    // Cream parchment signboard face
    ctx.fillStyle = isHovered ? '#FFFDF5' : '#FAF3E1';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.4 * z;
    roundRect(bx, by, bw, bh, 4 * z);
    ctx.fill();
    ctx.stroke();

    // Miniature golden deed scroll + wax seal emblem inside the sign (clean iconic visual, zero text clutter!)
    ctx.fillStyle = '#EBD7A0';
    ctx.strokeStyle = '#A88226';
    ctx.lineWidth = 1.1 * z;
    roundRect(pt.x - 6.5 * z, by + 4 * z, 13 * z, 12 * z, 2 * z);
    ctx.fill();
    ctx.stroke();
    // Scroll lines
    ctx.strokeStyle = '#9C7830';
    ctx.lineWidth = 1 * z;
    ctx.beginPath();
    ctx.moveTo(pt.x - 3.8 * z, by + 7.8 * z);
    ctx.lineTo(pt.x + 3.8 * z, by + 7.8 * z);
    ctx.moveTo(pt.x - 3.8 * z, by + 10.8 * z);
    ctx.lineTo(pt.x + 2.2 * z, by + 10.8 * z);
    ctx.stroke();
    // Terracotta royal wax seal dot
    ctx.fillStyle = '#C87D65';
    ctx.beginPath();
    ctx.arc(pt.x + 3.6 * z, by + 13.2 * z, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function collectLockedZoneProps(state, interaction, elevated) {
    const z = camera.zoom;
    const hoveredId = interaction && interaction.hoveredZone ? interaction.hoveredZone.id : null;
    const cullPad = TILE_W * 2.2 * z;

    EGV.DATA.EXPANSION_ZONES.forEach(function (zone) {
      if (state.unlockedZones.indexOf(zone.id) !== -1) return;
      const isHovered = hoveredId === zone.id;

      const cx = (zone.minX + zone.maxX + 1) * 0.5;
      const cy = (zone.minY + zone.maxY + 1) * 0.5;
      const centerPt = gridToScreen(cx, cy);
      const signGx = Math.floor(cx);
      const signGy = Math.floor(cy);

      // Subtle dashed golden boundary + unlock details ONLY when hovered!
      if (isHovered) {
        const vTop = gridToScreen(zone.minX, zone.minY);
        const vRight = gridToScreen(zone.maxX + 1, zone.minY);
        const vBot = gridToScreen(zone.maxX + 1, zone.maxY + 1);
        const vLeft = gridToScreen(zone.minX, zone.maxY + 1);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(vTop.x, vTop.y);
        ctx.lineTo(vRight.x, vRight.y);
        ctx.lineTo(vBot.x, vBot.y);
        ctx.lineTo(vLeft.x, vLeft.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(212, 175, 55, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.92)';
        ctx.lineWidth = 2.2 * z;
        ctx.setLineDash([6 * z, 4 * z]);
        ctx.stroke();
        ctx.restore();

        deferredTags.push({
          x: centerPt.x,
          y: centerPt.y - 34 * z,
          label: zone.name + ' · ' + zone.coins + '幣 + ' + zone.deeds + '契約',
          accent: '#D4AF37',
        });
      }

      // Clickable hitbox centered on the zone's persistent deed signpost
      hitRegions.zones.push({ zone: zone, x: centerPt.x, y: centerPt.y - 10 * z, r: Math.max(40, 52 * z) });

      // Push persistent miniature wooden deed signpost into global depth sort
      elevated.push({
        kind: 'signpost',
        gx: signGx,
        gy: signGy,
        zone: zone,
        isHovered: isHovered,
        depth: signGx + signGy + 0.35,
      });

      // Deterministic themed wild 3D British woodland trees & bushes (100% cloud-free!)
      for (let gy = zone.minY; gy <= zone.maxY; gy++) {
        for (let gx = zone.minX; gx <= zone.maxX; gx++) {
          if (EGV.STATE.isRiverTile(gx, gy) || EGV.STATE.isBridgeTile(gx, gy)) continue;
          // Keep east bridge exit clear so woodland pines never block the footbridge landing
          if (gx === EGV.DATA.RIVER_X + 1 && (gy === 9 || gy === 10)) continue;
          // Keep a clean little forest clearing around & directly in front of the central deed signpost so it's 100% readable!
          if (gx >= signGx && gx <= signGx + 1 && gy >= signGy && gy <= signGy + 1) continue;

          const hVal = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
          const rnd = hVal - Math.floor(hVal);
          // Balanced breathable woodland density (~34% populated -> generous green grass breathing room!)
          if (rnd > 0.34) continue;

          const p = gridToScreen(gx, gy);
          if (!isPointVisible(p.x, p.y, cullPad)) continue;

          const hVal2 = Math.sin(gx * 269.5 + gy * 183.3) * 43758.5453;
          const rnd2 = hVal2 - Math.floor(hVal2);

          let propType = 'pine-tree';
          if (zone.id === 'zone-nw') {
            // 西北海棠花坡: restrained pink blossom accents framed by British pines & hydrangeas
            propType = rnd2 < 0.30 ? 'blossom-tree' : (rnd2 < 0.60 ? 'tea-hedge' : 'pine-tree');
          } else if (zone.id === 'zone-sw') {
            // 西南霧林草甸: lush British pine forest + hydrangeas
            propType = rnd2 < 0.72 ? 'pine-tree' : 'tea-hedge';
          } else if (zone.id === 'zone-ne') {
            // 溪畔東岸茶田: mostly pine & hydrangea with gentle cherry blossom accents
            propType = rnd2 < 0.22 ? 'blossom-tree' : (rnd2 < 0.72 ? 'pine-tree' : 'tea-hedge');
          } else {
            // South & corner hillsides: lush British conifer & shrub woodland with delicate pink accents
            propType = rnd2 < 0.62 ? 'pine-tree' : (rnd2 < 0.76 ? 'blossom-tree' : 'tea-hedge');
          }

          elevated.push({
            kind: 'wild-prop',
            propType: propType,
            gx: gx,
            gy: gy,
            scale: 0.86 + (rnd / 0.34) * 0.22,
            depth: gx + gy + 0.1,
          });
        }
      }
    });
  }

  function drawVipBalloon(state) {
    hitRegions.vipBalloon = null;
    if (!state.vip || !state.vip.active) return;
    const z = camera.zoom;
    const anchor = gridToScreen(2.5, 7.6);
    const bob = Math.sin(animTime * 2.1) * 9 * z;
    const bx = anchor.x;
    const by = anchor.y - 54 * z + bob;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(47, 58, 61, 0.16)';
    ctx.beginPath();
    ctx.ellipse(anchor.x, anchor.y + 12 * z, 22 * z, 10 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ropes & wicker basket
    ctx.strokeStyle = '#8C6E52';
    ctx.lineWidth = 1.4 * z;
    ctx.beginPath();
    ctx.moveTo(bx - 7 * z, by + 22 * z);
    ctx.lineTo(bx - 5 * z, by + 35 * z);
    ctx.moveTo(bx + 7 * z, by + 22 * z);
    ctx.lineTo(bx + 5 * z, by + 35 * z);
    ctx.stroke();

    drawIsoBox(bx, by + 44 * z, 16 * z, 8 * z, 9 * z, '#D7B385', '#B98D5A', '#9A7243');

    // Striped Royal Morandi Balloon Envelope
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, 26 * z, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF8F5';
    ctx.fill();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 2 * z;
    ctx.stroke();

    ctx.clip();
    // Aqua & Gold vertical stripes
    ctx.fillStyle = '#66CCCC';
    ctx.fillRect(bx - 28 * z, by - 28 * z, 14 * z, 56 * z);
    ctx.fillRect(bx + 14 * z, by - 28 * z, 14 * z, 56 * z);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(bx - 5 * z, by - 28 * z, 10 * z, 56 * z);
    // Warm sunlit left-top gloss
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(bx - 9 * z, by - 9 * z, 13 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const rem = Math.max(0, Math.ceil(state.vip.timeLeft));
    deferredTags.push({
      x: bx,
      y: by - 36 * z,
      label: '皇家 VIP 熱氣球 · ' + rem + 's',
      accent: '#D4AF37',
    });
    hitRegions.vipBalloon = { x: bx, y: by, r: Math.max(36, 40 * z) };
  }

  function drawJuiceParticles() {
    if (!EGV.JUICE) return;
    const list = EGV.JUICE.getParticles();
    if (!list.length) return;
    const z = camera.zoom;
    ctx.save();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const base = gridToScreen(p.gx, p.gy);
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(base.x + p.ox * z, base.y + p.oy * z, p.size * z, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFloatingTag(x, y, label, accentColor) {
    ctx.save();
    ctx.font = '600 ' + Math.max(9.5, Math.round(10.5 * Math.min(camera.zoom, 1.1))) + 'px "PingFang TC", "Noto Sans TC", sans-serif';
    const padX = 8.5;
    const textW = ctx.measureText(label).width;
    const boxW = textW + padX * 2;
    const boxH = 20;

    ctx.fillStyle = 'rgba(250, 248, 245, 0.86)';
    ctx.strokeStyle = accentColor || '#66CCCC';
    ctx.lineWidth = 1.15;
    roundRect(x - boxW * 0.5, y - boxH * 0.5, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2F3A3D';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawFarmland(b, pt, z) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    // 3D miniature tilled fertile garden soil tile (fallback to flat diamond if unavailable)
    const farmTex = EGV.ASSETS.getTerrainImage('farmland-tile');
    if (farmTex) {
      // Subtle grounded rim shadow so the timber-framed soil bed hugs the grass seamlessly
      drawDiamond(pt.x + 1.2 * z, pt.y + 1.6 * z, w * 0.96, h * 0.96, 'rgba(34, 46, 30, 0.22)', null);
      ctx.drawImage(farmTex, pt.x - w * 0.49, pt.y + h * 0.01, w * 0.98, h * 0.98);
    } else {
      drawDiamond(pt.x, pt.y + 1 * z, w * 0.9, h * 0.9, '#91765D', '#735B46', 1.2 * z);
      ctx.strokeStyle = 'rgba(92, 70, 52, 0.45)';
      ctx.lineWidth = 1.2 * z;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(pt.x - w * 0.2 + i * 7 * z, pt.y + h * 0.42 + i * 3.5 * z);
        ctx.lineTo(pt.x + w * 0.16 + i * 7 * z, pt.y + h * 0.62 + i * 3.5 * z);
        ctx.stroke();
      }
    }

    if (!b.cropId) return;

    const crop = EGV.DATA.CROPS[b.cropId];
    if (!crop) return;
    const ratio = Math.min(1, b.growElapsed / crop.growTime);
    const ripe = ratio >= 1;
    const sway = Math.sin(animTime * 2.8 + b.gx * 1.3 + b.gy) * (ripe ? 2.2 : 0.9) * z;

    // Golden breathing harvest halo when ripe
    if (ripe) {
      const pulse = 0.16 + (Math.sin(animTime * 4.2 + b.gx) * 0.5 + 0.5) * 0.18;
      drawDiamond(pt.x, pt.y + 1 * z, w * 0.94, h * 0.94, 'rgba(212, 175, 55, ' + pulse.toFixed(2) + ')', '#D4AF37', 1.8 * z);
    }

    // Use 3D crop PNG sprite if registered in manifest (scales smoothly from sprout to ripe with grounded shadow!)
    const cropImg = EGV.ASSETS.getCropImage(b.cropId);
    if (cropImg) {
      const sc = 0.42 + ratio * 0.48;
      const cw = TILE_W * 0.72 * sc * z;
      const ch = cw * (cropImg.naturalHeight / cropImg.naturalWidth);
      const rootX = pt.x;
      const rootY = pt.y + h * 0.66;

      // Soft soil-contact grounded shadow beneath the plant
      ctx.fillStyle = 'rgba(42, 32, 22, 0.24)';
      ctx.beginPath();
      ctx.ellipse(rootX + 1.2 * z, rootY + 0.8 * z, cw * 0.38, cw * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle breeze sway anchored at the plant's root base
      const rot = Math.sin(animTime * 2.6 + b.gx * 1.3 + b.gy) * (ripe ? 0.032 : 0.014);
      ctx.save();
      ctx.translate(rootX, rootY);
      ctx.rotate(rot);
      ctx.drawImage(cropImg, -cw * 0.5, -ch + 2.5 * z, cw, ch);
      ctx.restore();
    } else {
      // Draw 5 neat botanical tufts across the plot
      const offsets = [
        [-10, 0.42], [0, 0.34], [10, 0.42], [-4, 0.58], [6, 0.56],
      ];
      const scale = 0.35 + ratio * 0.72;
      offsets.forEach(function (o, idx) {
        const px = pt.x + o[0] * z;
        const py = pt.y + h * o[1];

        if (b.cropId === 'golden-wheat') {
          ctx.strokeStyle = ratio > 0.65 ? crop.color : '#7A9A82';
          ctx.lineWidth = 2.1 * z;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + sway, py - 12 * scale * z);
          ctx.stroke();
          if (ratio > 0.55) {
            ctx.fillStyle = ripe ? '#E8C55A' : crop.color;
            ctx.beginPath();
            ctx.ellipse(px + sway, py - 13 * scale * z, 2.5 * z, 4.2 * z, 0.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = crop.accent;
          ctx.beginPath();
          ctx.arc(px + sway * 0.4, py - 4 * scale * z, 5.5 * scale * z, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = crop.color;
          ctx.beginPath();
          ctx.arc(px + sway * 0.6 - 1 * z, py - 6 * scale * z, 4.2 * scale * z, 0, Math.PI * 2);
          ctx.fill();

          if (ripe && idx % 2 === 0) {
            ctx.fillStyle = b.cropId === 'wild-strawberry'
              ? '#E05A5A'
              : (b.cropId === 'bergamot' ? '#E4DF68' : (b.cropId === 'lavender-chamomile' ? '#CFC3E8' : '#FAF8F5'));
            ctx.beginPath();
            ctx.arc(px + sway, py - 8 * scale * z, 2.2 * z, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }

    // Subtle growth progress bar while growing
    if (!ripe) {
      const barW = 28 * z;
      const barH = 3.5 * z;
      const bx = pt.x - barW * 0.5;
      const by = pt.y + h * 0.78;
      ctx.fillStyle = 'rgba(47, 58, 61, 0.25)';
      roundRect(bx, by, barW, barH, 2);
      ctx.fill();
      ctx.fillStyle = '#66CCCC';
      roundRect(bx, by, barW * ratio, barH, 2);
      ctx.fill();
    }
  }

  function drawCobblestone(pt, z) {
    const w = TILE_W * z;
    const h = TILE_H * z;
    const cobTex = EGV.ASSETS.getTerrainImage('cobblestone-tile');
    if (cobTex) {
      drawClippedDiamondTile(pt.x, pt.y, w + 0.8, h + 0.8, cobTex);
      return;
    }
    drawDiamond(pt.x, pt.y + 0.5 * z, w * 0.96, h * 0.96, '#DED8CD', '#C7BFB1', 1 * z);
    // Subtle flagstone joints
    ctx.fillStyle = '#EAE4D9';
    const stones = [
      [-10, 0.42, 8, 4], [4, 0.36, 9, 4], [-2, 0.58, 10, 4.5], [11, 0.52, 7, 3.8],
    ];
    stones.forEach(function (s) {
      ctx.beginPath();
      ctx.ellipse(pt.x + s[0] * z, pt.y + h * s[1], s[2] * 0.5 * z, s[3] * 0.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawDecorSmall(b, pt, z) {
    const h = TILE_H * z;
    if (b.typeId === 'tea-hedge') {
      const bushImg = EGV.ASSETS.getNatureImage('hydrangea-bush');
      if (bushImg) {
        // Two-layer soft grounded shadow + subtle isometric perspective compression for low-profile garden shrub
        ctx.fillStyle = 'rgba(28, 42, 32, 0.13)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 2.5 * z, pt.y + h * 0.65, 22 * z, 10 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 34, 26, 0.25)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + h * 0.63, 16 * z, 7.2 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 0.78 * z;
        const th = tw * (bushImg.naturalHeight / bushImg.naturalWidth) * 0.84;
        ctx.drawImage(bushImg, pt.x - tw * 0.5, pt.y + h * 0.74 - th, tw, th);
        return;
      }
      drawIsoBox(pt.x, pt.y + h * 0.88, 34 * z, 17 * z, 11 * z, '#88AA8E', '#6E9175', '#58785F');
      return;
    }
    if (b.typeId === 'blossom-tree') {
      const treeImg = EGV.ASSETS.getNatureImage('blossom-tree') || EGV.ASSETS.getBuildingImage('blossom-tree');
      if (treeImg) {
        // Two-layer soft grounded shadow hugging tree base
        ctx.fillStyle = 'rgba(28, 42, 32, 0.13)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 4 * z, pt.y + h * 0.66, 22 * z, 9.5 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 34, 26, 0.24)';
        ctx.beginPath();
        ctx.ellipse(pt.x + 0.5 * z, pt.y + h * 0.64, 13 * z, 5.8 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 1.04 * z;
        const th = tw * (treeImg.naturalHeight / treeImg.naturalWidth);
        ctx.drawImage(treeImg, pt.x - tw * 0.5, pt.y + h * 0.73 - th, tw, th);
        return;
      }
      const sway = Math.sin(animTime * 1.8 + b.gx) * 1.4 * z;
      ctx.fillStyle = 'rgba(32, 44, 36, 0.20)';
      ctx.beginPath();
      ctx.ellipse(pt.x + 2 * z, pt.y + h * 0.64, 15 * z, 7 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7E6450';
      ctx.fillRect(pt.x - 2.6 * z, pt.y + h * 0.2, 5.2 * z, 15 * z);

      const puffs = [
        [-9, -3, 10.5, '#D29EA5'],
        [8, -2, 10, '#C78E97'],
        [0, -12, 12, '#EBC9CE'],
        [-3, -7, 8.5, '#F8E7E9'],
        [4, -8, 6.5, '#F3D6DA'],
      ];
      puffs.forEach(function (p) {
        ctx.beginPath();
        ctx.arc(pt.x + p[0] * z + sway, pt.y + h * 0.2 + p[1] * z, p[2] * z, 0, Math.PI * 2);
        ctx.fillStyle = p[3];
        ctx.fill();
      });
    }
  }

  function drawBuilding2x2(b, z, isSelected) {
    const def = EGV.DATA.BUILDINGS[b.typeId];
    // Anchor center of 2x2 diamond
    const topPt = gridToScreen(b.gx, b.gy);
    const botPt = gridToScreen(b.gx + 2, b.gy + 2);
    const cx = topPt.x;
    const baseY = botPt.y;
    const bw = TILE_W * 1.72 * z;
    const bh = TILE_H * 1.72 * z;

    // Selection highlight on ground
    if (isSelected) {
      drawDiamond(topPt.x, topPt.y, TILE_W * 2 * z, TILE_H * 2 * z, 'rgba(102, 204, 204, 0.24)', '#66CCCC', 2 * z);
    }

    // Unified two-layer grounded contact shadow (tight footprint AO + directional morning sun cast)
    // Eliminates any "floating sticker" feeling on grass
    drawDiamond(topPt.x + 8 * z, topPt.y + 4 * z, TILE_W * 2.02 * z, TILE_H * 2.02 * z, 'rgba(34, 48, 38, 0.14)', null);
    drawDiamond(topPt.x, topPt.y + 1 * z, TILE_W * 1.92 * z, TILE_H * 1.92 * z, 'rgba(30, 42, 34, 0.22)', null);

    // Elastic Q-bounce squash & stretch when newly placed/moved/collected OR lively workshop chug when crafting!
    ctx.save();
    let sx = 1;
    let sy = 1;
    if (b.popAnim && b.popAnim > 0) {
      const wave = Math.sin(b.popAnim * Math.PI * 2.5) * b.popAnim * 0.14;
      sx *= 1 - wave * 0.7;
      sy *= 1 + wave;
    } else if (def && def.category === 'workshop' && b.queue && b.queue.length > 0) {
      const chug = Math.sin(animTime * 5.8 + b.gx * 1.7) * 0.022;
      sx *= 1 - chug * 0.7;
      sy *= 1 + chug;
    }
    if (sx !== 1 || sy !== 1) {
      ctx.translate(cx, baseY - 4 * z);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -(baseY - 4 * z));
    }

    // Support 90° isometric horizontal flip (b.flipped) cleanly around the building's center axis!
    if (b.flipped) {
      ctx.translate(cx, 0);
      ctx.scale(-1, 1);
      ctx.translate(-cx, 0);
    }

    // Route B + Phase 3: Supports single static PNGs, horizontal Sprite Sheets, composable animated parts & transparent overlay sheets!
    const buildingMeta = EGV.ASSETS.getBuildingMeta ? EGV.ASSETS.getBuildingMeta(b.typeId) : null;
    if (buildingMeta) {
      const customImg = buildingMeta.img;
      const frames = buildingMeta.frames || 1;
      const frameW = customImg.naturalWidth / frames;
      const frameH = customImg.naturalHeight;
      const frameIdx = frames > 1 ? Math.floor(animTime * (buildingMeta.fps || 10)) % frames : 0;

      const maxW = TILE_W * 2.18 * z;
      const maxH = TILE_W * 2.45 * z;
      const scale = Math.min(maxW / frameW, maxH / frameH);
      const targetW = frameW * scale;
      const targetH = frameH * scale;
      const imgX = cx - targetW * 0.5;
      const imgY = baseY - targetH + 4 * z;
      ctx.drawImage(customImg, frameIdx * frameW, 0, frameW, frameH, imgX, imgY, targetW, targetH);

      // Phase 3A: Composable animated sub-parts (e.g. rotating watermill wheel / windmill sails)
      if (buildingMeta.parts && buildingMeta.parts.length) {
        const isBusy = b.queue && b.queue.length > 0;
        for (let pi = 0; pi < buildingMeta.parts.length; pi++) {
          const part = buildingMeta.parts[pi];
          if (!part.ready) continue;
          const px = imgX + targetW * (part.anchorX || 0.5);
          const py = imgY + targetH * (part.anchorY || 0.5);
          const pw = targetW * (part.scale || 0.35);
          const ph = pw * (part.img.naturalHeight / part.img.naturalWidth);
          ctx.save();
          ctx.translate(px, py);
          if (part.isoSkew) {
            ctx.transform(1, part.isoSkew, 0, 1, 0, 0);
          }
          if (part.anim === 'rotate') {
            const spd = (part.speed || 1.2) * (isBusy ? 1.8 : 0.75);
            ctx.rotate(animTime * spd);
          } else if (part.anim === 'bob') {
            ctx.translate(0, Math.sin(animTime * (part.speed || 2.4)) * 3 * z);
          }
          ctx.drawImage(part.img, -pw * 0.5, -ph * 0.5, pw, ph);
          ctx.restore();
        }
      }

      // Phase 3B: Transparent animated overlay sprite sheet (e.g. fountain water spray)
      if (buildingMeta.overlaySheet && buildingMeta.overlaySheet.ready) {
        const os = buildingMeta.overlaySheet;
        const oW = os.img.naturalWidth / os.frames;
        const oH = os.img.naturalHeight;
        const oIdx = Math.floor(animTime * os.fps) % os.frames;
        ctx.drawImage(os.img, oIdx * oW, 0, oW, oH, imgX, imgY, targetW, targetH);
      }

      drawBuildingSpriteAnimations(b, imgX, imgY, targetW, targetH, z);
    } else {
      drawProceduralArchitecture(b, def, cx, baseY - 4 * z, bw, bh, z);
    }
    ctx.restore();

    // Workshop queue progress & floating collect bubble
    if (def && def.category === 'workshop') {
      if (b.queue && b.queue.length > 0) {
        const job = b.queue[0];
        const ratio = Math.min(1, job.elapsed / job.duration);
        const barW = 48 * z;
        const barH = 5 * z;
        const bx = cx - barW * 0.5;
        const by = baseY - 2 * z;
        ctx.fillStyle = 'rgba(47, 58, 61, 0.32)';
        roundRect(bx, by, barW, barH, 3);
        ctx.fill();
        ctx.fillStyle = '#66CCCC';
        roundRect(bx, by, barW * ratio, barH, 3);
        ctx.fill();
      }

      if (b.readyItems && b.readyItems.length > 0) {
        const bob = Math.sin(animTime * 3.5 + b.gx) * 3.5 * z;
        const bx = cx;
        const by = baseY - 76 * z + bob;
        drawReadyBubble(bx, by, b.readyItems[0], b.readyItems.length, z);
        hitRegions.bubbles.push({ uid: b.uid, x: bx, y: by, r: Math.max(26, 26 * z) });
      }
    }
  }

  /**
   * Live miniature diorama motion overlays on top of 3D PNG sprites:
   * spinning waterwheel + splashes, rising chimney steam, orbiting honeybees,
   * ticking clock hands, sparkling fountain arcs & sunlit conservatory glints.
   */
  function drawBuildingSpriteAnimations(b, imgX, imgY, tw, th, z) {
    const busy = b.queue && b.queue.length > 0;

    if (b.typeId === 'watermill') {
      // Original pristine 3D wooden waterwheel in watermill.png is kept intact (ZERO 2D double-wheel overlap!).
      // Add organic animated white-aqua water splashes, dripping bucket droplets & flowing brook ripples at wheel base!
      const splashX = imgX + tw * 0.78;
      const splashY = imgY + th * 0.90;
      const rate = busy ? 1.85 : 1.15;

      // Concentric expanding brook ripples radiating under the 3D waterwheel
      for (let r = 0; r < 2; r++) {
        const rp = (animTime * rate * 0.65 + r * 0.5) % 1;
        ctx.strokeStyle = 'rgba(238, 252, 252, ' + (0.62 * (1 - rp)).toFixed(2) + ')';
        ctx.lineWidth = Math.max(1.1, 1.6 * z);
        ctx.beginPath();
        ctx.ellipse(splashX + 6 * z, splashY + 3 * z, (8 + rp * 18) * z, (3.5 + rp * 7.5) * z, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Lively arcing white foam splash droplets at the brook contact point
      for (let s = 0; s < 7; s++) {
        const p = (animTime * rate + s / 7) % 1;
        const arcX = splashX + (s - 3) * 3.8 * z + p * 12 * z;
        const arcY = splashY - Math.sin(p * Math.PI) * (7 + (s % 3) * 3.5) * z + p * 4 * z;
        ctx.fillStyle = 'rgba(246, 254, 254, ' + (0.88 * (1 - p)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(arcX, arcY, (2.4 - p * 1.3) * z, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate glistening water droplets dripping off the 3D wooden wheel buckets
      for (let d = 0; d < 3; d++) {
        const dp = (animTime * (rate * 1.1) + d * 0.33) % 1;
        const dx = imgX + tw * (0.72 + d * 0.08);
        const dy = imgY + th * 0.74 + dp * 18 * z;
        ctx.fillStyle = 'rgba(218, 248, 248, ' + (0.75 * (1 - dp)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(dx, dy, 1.3 * z, 2.6 * z, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pixel-verified watermill stone chimney (x = 66%, y = 14%)
      drawChimneySmoke(imgX + tw * 0.66, imgY + th * 0.14, busy ? 3 : 2, z, '250, 248, 245');
    } else if (b.typeId === 'tea-workshop') {
      // Pixel-verified tea-workshop brick chimney (x = 76%, y = 16%)
      drawChimneySmoke(imgX + tw * 0.76, imgY + th * 0.16, busy ? 4 : 2, z, '246, 252, 250');
      const glow = 0.35 + (Math.sin(animTime * 3.2 + b.gx) * 0.5 + 0.5) * 0.5;
      ctx.fillStyle = 'rgba(255, 244, 196, ' + glow.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(imgX + tw * 0.49, imgY + th * 0.12, 3.5 * z, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.typeId === 'corner-bakery') {
      // Pixel-verified corner-bakery twin brick chimney (x = 67%, y = 4%)
      drawChimneySmoke(imgX + tw * 0.67, imgY + th * 0.04, busy ? 4 : 2, z, '255, 246, 234');
    } else if (b.typeId === 'red-brick-cottage') {
      // Pixel-verified red-brick-cottage TOP-LEFT twin brick chimney (x = 25%, y = 14%)!
      drawChimneySmoke(imgX + tw * 0.25, imgY + th * 0.14, 2, z, '250, 248, 245');
    } else if (b.typeId === 'lakeside-villa') {
      // Pixel-verified lakeside-villa left cream chimney (x = 30%, y = 15%)
      drawChimneySmoke(imgX + tw * 0.30, imgY + th * 0.15, 2, z, '250, 248, 245');
    } else if (b.typeId === 'riverside-dairy-apiary') {
      // Tiny golden honeybees orbiting cheerfully beside the beehives!
      for (let i = 0; i < 3; i++) {
        const a = animTime * (2.6 + i * 0.5) + i * 2.1;
        const bx = imgX + tw * 0.78 + Math.cos(a) * 11 * z;
        const by = imgY + th * 0.68 + Math.sin(a * 2) * 5 * z;
        ctx.fillStyle = '#D4AF37';
        ctx.beginPath();
        ctx.arc(bx, by, 2.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(bx - 1.2 * z, by - 1.5 * z, 1.2 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.typeId === 'clock-tower') {
      // Live ticking clock hands on the tower face
      const dx = imgX + tw * 0.42;
      const dy = imgY + th * 0.37;
      ctx.strokeStyle = '#3B3228';
      ctx.lineWidth = Math.max(1.2, 1.5 * z);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(animTime * 1.1) * 5.5 * z, dy + Math.sin(animTime * 1.1) * 5.5 * z);
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(animTime * 0.12) * 3.8 * z, dy + Math.sin(animTime * 0.12) * 3.8 * z);
      ctx.stroke();
    } else if (b.typeId === 'stone-fountain') {
      // Sparkling animated aqua water jets & shimmer droplets
      const fx = imgX + tw * 0.5;
      const fy = imgY + th * 0.28;
      for (let i = 0; i < 6; i++) {
        const p = (animTime * 1.6 + i * 0.16) % 1;
        const side = i % 2 === 0 ? 1 : -1;
        const spread = (8 + (i % 3) * 6) * z;
        const x = fx + side * p * spread;
        const y = fy + (p * p * 26 - p * 12) * z;
        ctx.fillStyle = 'rgba(220, 250, 250, ' + (0.9 * (1 - p)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(x, y, (2.4 - p) * z, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.typeId === 'victorian-conservatory' || b.typeId === 'chocolatier-gelateria') {
      for (let i = 0; i < 3; i++) {
        const phase = (animTime * 0.9 + i * 0.33) % 1;
        const gx = imgX + tw * (0.28 + i * 0.22);
        const gy = imgY + th * (0.34 - phase * 0.14);
        ctx.fillStyle = 'rgba(255, 248, 214, ' + Math.sin(phase * Math.PI).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(gx, gy, 2.5 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawChimneySmoke(cx, cy, puffs, z, rgb) {
    for (let s = 0; s < puffs; s++) {
      const p = (animTime * 0.65 + s / puffs) % 1;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(p * 4.5 + s) * 4.5 * z, cy - (4 + p * 22) * z, (3 + p * 5) * z, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + rgb + ', ' + (0.62 * (1 - p)).toFixed(2) + ')';
      ctx.fill();
    }
  }

  function drawProceduralArchitecture(b, def, cx, baseY, bw, bh, z) {
    const colors = (def && def.colors) || { wall: '#FAF8F5', roof: '#7A9A82', trim: '#D4AF37' };
    const leftWall = shade(colors.wall, -8);
    const rightWall = shade(colors.wall, -24);

    if (b.typeId === 'victorian-conservatory') {
      // Ornate Victorian glass dome conservatory with golden ribs & lush interior botanicals
      drawIsoBox(cx, baseY, bw * 0.82, bh * 0.82, 16 * z, '#F6F2E9', '#E6DFD2', '#D4CBB9');
      drawIsoBox(cx, baseY - 16 * z, bw * 0.72, bh * 0.72, 22 * z, 'rgba(182, 232, 232, 0.72)', 'rgba(155, 218, 218, 0.65)', 'rgba(122, 194, 196, 0.68)');
      // Interior greenery peek
      ctx.fillStyle = '#7A9A82';
      ctx.beginPath();
      ctx.arc(cx - 8 * z, baseY - 24 * z, 9 * z, 0, Math.PI * 2);
      ctx.arc(cx + 9 * z, baseY - 22 * z, 8 * z, 0, Math.PI * 2);
      ctx.fill();
      // Glass dome with champagne-gold arched ribs
      ctx.fillStyle = 'rgba(196, 238, 238, 0.78)';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.arc(cx, baseY - 42 * z, 24 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 66 * z);
      ctx.lineTo(cx, baseY - 42 * z);
      ctx.stroke();
      // Golden finial spire
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(cx, baseY - 68 * z, 2.8 * z, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (b.typeId === 'stone-fountain') {
      // Marble basin + animated aqua jets
      drawIsoBox(cx, baseY, bw * 0.78, bh * 0.78, 10 * z, '#EAE4DA', '#DCD5C8', '#C8C0B2');
      drawDiamond(cx, baseY - bh * 0.78 - 10 * z, bw * 0.64, bh * 0.64, '#66CCCC', '#FAF8F5', 1.2 * z);
      drawIsoBox(cx, baseY - bh * 0.25 - 10 * z, bw * 0.24, bh * 0.24, 18 * z, '#FAF8F5', '#E5DFD5', '#CFC8BC');
      const pulse = Math.sin(animTime * 4) * 3 * z;
      ctx.strokeStyle = 'rgba(250, 248, 245, 0.85)';
      ctx.lineWidth = 1.6 * z;
      [-1, 1].forEach(function (dir) {
        ctx.beginPath();
        ctx.moveTo(cx, baseY - bh * 0.36 - 28 * z);
        ctx.quadraticCurveTo(cx + dir * 12 * z, baseY - bh * 0.4 - 38 * z - pulse, cx + dir * 18 * z, baseY - bh * 0.36 - 14 * z);
        ctx.stroke();
      });
      return;
    }

    if (b.typeId === 'clock-tower') {
      drawIsoBox(cx, baseY, bw * 0.62, bh * 0.62, 22 * z, colors.wall, leftWall, rightWall);
      drawIsoBox(cx, baseY - 22 * z, bw * 0.44, bh * 0.44, 48 * z, colors.wall, leftWall, rightWall);
      // Spire roof
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 108 * z);
      ctx.lineTo(cx + bw * 0.24, baseY - 70 * z - bh * 0.22);
      ctx.lineTo(cx, baseY - 70 * z);
      ctx.lineTo(cx - bw * 0.24, baseY - 70 * z - bh * 0.22);
      ctx.closePath();
      ctx.fillStyle = colors.roof;
      ctx.fill();
      // Golden clock dial
      const dialX = cx - 9 * z;
      const dialY = baseY - 56 * z;
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.arc(dialX, dialY, 6.5 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Moving hands
      ctx.strokeStyle = '#2F3A3D';
      ctx.lineWidth = 1.1 * z;
      ctx.beginPath();
      ctx.moveTo(dialX, dialY);
      ctx.lineTo(dialX + Math.cos(animTime * 0.8) * 4.5 * z, dialY + Math.sin(animTime * 0.8) * 4.5 * z);
      ctx.stroke();
      return;
    }

    // Standard charming British cottage / workshop body
    const wallH = (b.typeId === 'lakeside-villa' || b.typeId === 'valley-library' ? 34 : 28) * z;
    drawIsoBox(cx, baseY, bw * 0.78, bh * 0.78, wallH, colors.wall, leftWall, rightWall);

    // Subtle timber framing & glowing windows
    ctx.fillStyle = '#F7E7B8';
    ctx.strokeStyle = '#8C7A68';
    ctx.lineWidth = 1 * z;
    // Left wall windows
    ctx.fillRect(cx - 24 * z, baseY - wallH * 0.65 - 8 * z, 8 * z, 9 * z);
    ctx.strokeRect(cx - 24 * z, baseY - wallH * 0.65 - 8 * z, 8 * z, 9 * z);
    // Right wall door + window
    ctx.fillStyle = colors.trim;
    ctx.fillRect(cx + 9 * z, baseY - 19 * z, 9 * z, 13 * z);
    ctx.fillStyle = '#F7E7B8';
    ctx.fillRect(cx + 22 * z, baseY - wallH * 0.62 - 7 * z, 7 * z, 8 * z);

    // Roof
    const roofH = (b.typeId === 'tea-workshop' ? 24 : 20) * z;
    drawPitchedRoof(
      cx,
      baseY - wallH,
      bw * 0.84,
      bh * 0.84,
      roofH,
      colors.roof,
      shade(colors.roof, -24),
      colors.trim
    );

    // Building-specific animated signature details
    if (b.typeId === 'watermill') {
      // Rotating wooden waterwheel on right side facing the brook!
      const wx = cx + bw * 0.38;
      const wy = baseY - 16 * z;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(animTime * 1.4);
      ctx.strokeStyle = '#7D5C43';
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.arc(0, 0, 12 * z, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 12 * z, Math.sin(a) * 12 * z);
        ctx.stroke();
      }
      ctx.restore();
    } else if (b.typeId === 'tea-workshop' || b.typeId === 'corner-bakery') {
      // Chimney + gentle aromatic steam when crafting or idle
      const chX = cx - 10 * z;
      const chY = baseY - wallH - roofH - 2 * z;
      drawIsoBox(chX, chY + 8 * z, 9 * z, 5 * z, 11 * z, '#D7C8BA', '#C87D65', '#A55E49');
      const active = b.queue && b.queue.length > 0;
      const puffs = active ? 3 : 1;
      for (let s = 0; s < puffs; s++) {
        const p = (animTime * 0.65 + s * 0.33) % 1;
        ctx.beginPath();
        ctx.arc(chX + Math.sin(p * 4) * 4 * z, chY - (6 + p * 18) * z, (3 + p * 4.5) * z, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 248, 245, ' + (0.58 * (1 - p)).toFixed(2) + ')';
        ctx.fill();
      }
    } else if (b.typeId === 'garden-tearoom') {
      // Glass conservatory trim highlight
      ctx.strokeStyle = '#FAF8F5';
      ctx.lineWidth = 1.4 * z;
      ctx.strokeRect(cx - 22 * z, baseY - wallH + 2 * z, 44 * z, wallH * 0.45);
    }
  }

  function drawProductGlyph(x, y, productId, r) {
    ctx.save();
    ctx.translate(x, y);
    const s = r * 0.62;
    if (productId === 'fine-flour') {
      // Warm cream flour sack tied with twine
      ctx.fillStyle = '#EBD9B7';
      ctx.strokeStyle = '#9C7C54';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.7, -s * 0.45, s * 1.4, s * 1.25, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(-s * 0.45, -s * 0.72, s * 0.9, s * 0.28);
    } else if (productId === 'black-tea-blend' || productId === 'earl-grey-tin') {
      // Iconic aqua & champagne-gold Earl Grey tea canister
      ctx.fillStyle = productId === 'earl-grey-tin' ? '#58B4B4' : '#6A8F6B';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-s * 0.65, -s * 0.55, s * 1.3, s * 1.3, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(-s * 0.5, -s * 0.82, s, s * 0.28);
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.24, 0, Math.PI * 2); ctx.fill();
    } else if (productId === 'fresh-milk') {
      // Cream glass milk bottle
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#5BA9AD';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.48, -s * 0.35, s * 0.96, s * 1.15, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#66CCCC';
      ctx.fillRect(-s * 0.32, -s * 0.8, s * 0.64, s * 0.45);
    } else if (productId === 'valley-honey') {
      // Golden honey jar
      ctx.fillStyle = '#E6B442';
      ctx.strokeStyle = '#9E7320';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, -s * 0.45, s * 1.24, s * 1.2, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FAF6EB';
      ctx.fillRect(-s * 0.52, -s * 0.72, s * 1.04, s * 0.26);
    } else if (productId === 'butter-scone' || productId === 'strawberry-tart') {
      // Warm golden baked pastry with jam dollop
      ctx.fillStyle = '#DCA562';
      ctx.strokeStyle = '#946332';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.75, Math.PI, 0);
      ctx.lineTo(s * 0.75, s * 0.55);
      ctx.lineTo(-s * 0.75, s * 0.55);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = productId === 'strawberry-tart' ? '#C95A55' : '#FFFDF5';
      ctx.beginPath(); ctx.arc(0, -s * 0.15, s * 0.34, 0, Math.PI * 2); ctx.fill();
    } else if (productId === 'earl-grey-chocolate') {
      ctx.fillStyle = '#6B493C';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-s * 0.55, -s * 0.75, s * 1.1, s * 1.5, 2.5);
      ctx.fill(); ctx.stroke();
    } else {
      // Elegant teacup / afternoon tea emblem
      ctx.fillStyle = '#FAF6EC';
      ctx.strokeStyle = '#45A9A9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.68, 0, Math.PI);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawReadyBubble(x, y, productId, count, z) {
    ctx.save();
    const r = 19 * Math.min(z, 1.15);
    // Subtle breathing aura
    const auraR = r + 3 + (Math.sin(animTime * 4.5) * 0.5 + 0.5) * 5;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.24)';
    ctx.fill();

    // Cream & antique-brass circular medallion
    ctx.fillStyle = 'rgba(255, 252, 244, 0.98)';
    ctx.strokeStyle = '#C99E30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(x - 5, y + r - 1);
    ctx.lineTo(x + 5, y + r - 1);
    ctx.lineTo(x, y + r + 6);
    ctx.closePath();
    ctx.fillStyle = '#C99E30';
    ctx.fill();

    // Product 3D PNG thumbnail if registered, otherwise illustrated miniature product glyph (zero plain text!)
    const prodImg = EGV.ASSETS && EGV.ASSETS.getProductImage ? EGV.ASSETS.getProductImage(productId) : null;
    if (prodImg) {
      const dim = r * 1.42;
      ctx.drawImage(prodImg, x - dim * 0.5, y - dim * 0.5, dim, dim);
    } else {
      drawProductGlyph(x, y, productId, r);
    }

    // Crisp corner count badge when count > 1
    if (count > 1) {
      const bx = x + r * 0.68;
      const by = y + r * 0.62;
      ctx.fillStyle = '#C87D65';
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '700 9.5px "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×' + count, bx, by + 0.5);
    }
    ctx.restore();
  }

  function drawVillager(v, z, isRainy) {
    const pt = gridToScreen(v.gx, v.gy);
    const isWalking = v.mode === 'walk';
    const cycle = v.walkCycle || 0;
    const strideShift = isWalking ? Math.sin(cycle) * 2.2 * z : 0;
    const subtleStepLift = isWalking ? Math.abs(Math.sin(cycle)) * 0.55 * z : 0;
    const facing = v.facing || 1;
    const footY = pt.y + TILE_H * 0.5 * z;
    // Deterministically alternate between British Gentleman & British Lady styling
    const idNum = parseInt(String(v.id || '0').replace(/\D/g, ''), 10) || 0;
    const isLady = idNum % 2 === 1;

    // Grounded directional contact shadow beneath feet
    ctx.fillStyle = 'rgba(28, 40, 32, 0.26)';
    ctx.beginPath();
    ctx.ellipse(pt.x + 1.5 * z, footY + 0.5 * z, 6.2 * z, 2.8 * z, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Alternating stepping shoes/boots (planted firmly when idle)
    ctx.strokeStyle = '#3B322C';
    ctx.lineWidth = Math.max(1.4, 1.9 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x - 1.6 * z, footY - 4.8 * z);
    ctx.lineTo(pt.x - 1.6 * z + strideShift, footY - 0.4 * z);
    ctx.moveTo(pt.x + 1.6 * z, footY - 4.8 * z);
    ctx.lineTo(pt.x + 1.6 * z - strideShift, footY - 0.4 * z);
    ctx.stroke();

    const baseY = footY - 2.6 * z - subtleStepLift;

    if (isLady) {
      // Graceful flared British A-line dress & capelet
      ctx.fillStyle = v.coatColor;
      ctx.strokeStyle = 'rgba(42, 40, 38, 0.45)';
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2.8 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 2.8 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 6.2 * z, baseY - 1.2 * z);
      ctx.quadraticCurveTo(pt.x, baseY + 0.4 * z, pt.x - 6.2 * z, baseY - 1.2 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream lace apron / collar highlight
      ctx.fillStyle = '#FAF4E6';
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.6 * z, baseY - 10.6 * z, 3.2 * z, 1.8 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tailored British gentleman tweed overcoat with lapel & scarf
      ctx.fillStyle = v.coatColor;
      ctx.strokeStyle = 'rgba(42, 44, 46, 0.45)';
      ctx.lineWidth = 0.85 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 4.4 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 4.4 * z, baseY - 12 * z);
      ctx.lineTo(pt.x + 4.8 * z, baseY - 2.2 * z);
      ctx.lineTo(pt.x - 4.8 * z, baseY - 2.2 * z);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream scarf + golden coat buttons
      ctx.fillStyle = '#FAF4E6';
      ctx.fillRect(pt.x - 2.2 * z + facing * 0.5 * z, baseY - 12.2 * z, 4.4 * z, 2.2 * z);
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.6 * z, baseY - 8.2 * z, 0.85 * z, 0, Math.PI * 2);
      ctx.arc(pt.x + facing * 0.6 * z, baseY - 5.6 * z, 0.85 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm sculpted head with subtle hair back
    ctx.fillStyle = '#6B5240';
    ctx.beginPath();
    ctx.arc(pt.x - facing * 0.6 * z, baseY - 14.8 * z, 3.8 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5DFCA';
    ctx.beginPath();
    ctx.arc(pt.x + facing * 0.5 * z, baseY - 15 * z, 3.6 * z, 0, Math.PI * 2);
    ctx.fill();

    // British Hats or Pastel Rain Umbrella
    if (isRainy) {
      // Delicate parasol/umbrella canopy + handle
      ctx.strokeStyle = '#6E5644';
      ctx.lineWidth = 1.1 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x + facing * 2 * z, baseY - 9 * z);
      ctx.lineTo(pt.x + facing * 1 * z, baseY - 20 * z);
      ctx.stroke();
      ctx.fillStyle = v.coatColor;
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.8 * z, baseY - 18.8 * z, 7.8 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FAF6EB';
      ctx.lineWidth = 0.9 * z;
      ctx.stroke();
    } else if (isLady) {
      // Wide-brim English garden tea hat with champagne-gold ribbon
      ctx.fillStyle = '#F4ECDC';
      ctx.strokeStyle = '#9C8A6B';
      ctx.lineWidth = 0.75 * z;
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.4 * z, baseY - 18 * z, 6.2 * z, 2.0 * z, facing * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D4AF37';
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.4 * z, baseY - 19 * z, 2.7 * z, Math.PI, 0);
      ctx.fill();
    } else {
      // Classic British bowler / derby hat with ribbon
      ctx.fillStyle = v.hatColor;
      ctx.beginPath();
      ctx.ellipse(pt.x + facing * 0.4 * z, baseY - 17.8 * z, 4.8 * z, 1.5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt.x + facing * 0.4 * z, baseY - 18.2 * z, 3.2 * z, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 0.8 * z;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2.4 * z + facing * 0.4 * z, baseY - 18.4 * z);
      ctx.lineTo(pt.x + 2.4 * z + facing * 0.4 * z, baseY - 18.4 * z);
      ctx.stroke();
    }

    // Clickable speech bubble easter egg!
    if (v.hasBubble) {
      const bx = pt.x;
      const by = baseY - 30 * z + Math.sin(animTime * 4 + v.phase) * 2 * z;
      ctx.fillStyle = 'rgba(250, 248, 245, 0.94)';
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.5;
      roundRect(bx - 12 * z, by - 9 * z, 24 * z, 18 * z, 8 * z);
      ctx.fill();
      ctx.stroke();

      // Three minimal gold dots
      ctx.fillStyle = '#C87D65';
      [-4, 0, 4].forEach(function (dx) {
        ctx.beginPath();
        ctx.arc(bx + dx * z, by, 1.5 * z, 0, Math.PI * 2);
        ctx.fill();
      });

      hitRegions.villagers.push({ villager: v, x: bx, y: by, r: Math.max(26, 22 * z) });
    }
  }

  function drawSoftZoneGuide(typeId, z) {
    const def = EGV.DATA.BUILDINGS[typeId];
    if (!def) return;
    const zoneMap = {
      farm: { minX: 4, maxX: 8, minY: 10, maxY: 15, label: '推薦分區：種植農業區', fill: 'rgba(138, 178, 122, 0.14)', stroke: '#6E9A62' },
      housing: { minX: 4, maxX: 8, minY: 4, maxY: 8, label: '推薦分區：住宅生活區', fill: 'rgba(200, 125, 101, 0.13)', stroke: '#C87D65' },
      workshop: { minX: 10, maxX: 14, minY: 4, maxY: 8, label: '推薦分區：溪畔工坊區', fill: 'rgba(102, 204, 204, 0.14)', stroke: '#45A9A9' },
      community: { minX: 10, maxX: 13, minY: 10, maxY: 13, label: '推薦分區：中央廣場地標區', fill: 'rgba(212, 175, 55, 0.14)', stroke: '#C49A28' },
    };
    const cfg = zoneMap[def.category];
    if (!cfg) return;

    const vTop = gridToScreen(cfg.minX, cfg.minY);
    const vRight = gridToScreen(cfg.maxX + 1, cfg.minY);
    const vBot = gridToScreen(cfg.maxX + 1, cfg.maxY + 1);
    const vLeft = gridToScreen(cfg.minX, cfg.maxY + 1);
    const mid = gridToScreen((cfg.minX + cfg.maxX + 1) * 0.5, cfg.minY + 0.35);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(vTop.x, vTop.y);
    ctx.lineTo(vRight.x, vRight.y);
    ctx.lineTo(vBot.x, vBot.y);
    ctx.lineTo(vLeft.x, vLeft.y);
    ctx.closePath();
    ctx.fillStyle = cfg.fill;
    ctx.fill();
    ctx.strokeStyle = cfg.stroke;
    ctx.lineWidth = 1.6 * z;
    ctx.setLineDash([6 * z, 4 * z]);
    ctx.stroke();
    ctx.restore();

    deferredTags.push({
      x: mid.x,
      y: mid.y - 6 * z,
      label: cfg.label,
      accent: cfg.stroke,
    });
  }

  function drawPlacementPreview(state, interaction) {
    if (!interaction) return;
    const z = camera.zoom;

    // Phase 2: Highlight all currently selected buildings in Multi-Select Edit Mode
    if (interaction.mode === 'edit' && interaction.multiSelect && interaction.selectedUids && interaction.selectedUids.length) {
      const selectedObjs = state.buildings.filter(function (b) {
        return interaction.selectedUids.indexOf(b.uid) !== -1;
      });
      selectedObjs.forEach(function (b) {
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const sz = def ? def.size : 1;
        const bp = gridToScreen(b.gx, b.gy);
        drawDiamond(bp.x, bp.y, TILE_W * sz * z, TILE_H * sz * z, 'rgba(102, 204, 204, 0.28)', '#D4AF37', 2.2 * z);
      });

      // Draw full batch destination footprint preview when moving multiple items together
      if (interaction.batchMoving && interaction.previewTile && selectedObjs.length) {
        const tile = interaction.previewTile;
        const anchor = EGV.STATE.getBatchAnchor(selectedObjs);
        const valid = EGV.STATE.canPlaceBatch(state, selectedObjs, tile.gx, tile.gy);
        const fill = valid ? 'rgba(102, 204, 204, 0.42)' : 'rgba(200, 125, 101, 0.45)';
        const stroke = valid ? '#3FA6A6' : '#A65E48';
        selectedObjs.forEach(function (b) {
          const def = EGV.DATA.BUILDINGS[b.typeId];
          const sz = def ? def.size : 1;
          const tp = gridToScreen(tile.gx + (b.gx - anchor.gx), tile.gy + (b.gy - anchor.gy));
          drawDiamond(tp.x, tp.y, TILE_W * sz * z, TILE_H * sz * z, fill, stroke, 2.2 * z);
        });
        if (interaction.pendingConfirm) {
          const hp = gridToScreen(tile.gx, tile.gy);
          drawFloatingTag(
            hp.x,
            hp.y - 16 * z,
            valid ? '再次點擊或按「確認整批搬移」' : '部分格位不可放置',
            valid ? '#3FA6A6' : '#A65E48'
          );
        }
      }
      return;
    }

    let typeId = null;
    let ignoreUid = null;
    if (interaction.mode === 'place' && interaction.placingType) {
      typeId = interaction.placingType;
    } else if (interaction.mode === 'edit' && interaction.movingBuilding) {
      typeId = interaction.movingBuilding.typeId;
      ignoreUid = interaction.movingBuilding.uid;
    }
    if (!typeId) return;

    // Soft non-restrictive zone recommendation overlay (ONLY visible while placing/moving a building!)
    drawSoftZoneGuide(typeId, z);

    if (!interaction.previewTile) return;
    const tile = interaction.previewTile;
    const def = EGV.DATA.BUILDINGS[typeId];
    const size = def ? def.size : 1;
    const valid = EGV.STATE.canPlaceBuilding(state, typeId, tile.gx, tile.gy, ignoreUid);
    const pt = gridToScreen(tile.gx, tile.gy);
    const fill = valid ? 'rgba(102, 204, 204, 0.38)' : 'rgba(200, 125, 101, 0.42)';
    const stroke = valid ? '#3FA6A6' : '#A65E48';
    drawDiamond(pt.x, pt.y, TILE_W * size * z, TILE_H * size * z, fill, stroke, (interaction.pendingConfirm ? 3 : 2.2) * z);
    if (interaction.pendingConfirm) {
      drawFloatingTag(
        pt.x,
        pt.y - 14 * z,
        valid ? '再次點擊或按「確認放置」' : '此格不可放置',
        valid ? '#3FA6A6' : '#A65E48'
      );
    }
  }

  function drawWeatherEffects(weatherId, dt) {
    if (weatherId === 'dusk') {
      ctx.fillStyle = 'rgba(228, 165, 96, 0.14)';
      ctx.fillRect(0, 0, width, height);
    } else if (weatherId === 'rainy') {
      ctx.fillStyle = 'rgba(98, 145, 152, 0.12)';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(240, 249, 250, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < raindrops.length; i++) {
        const d = raindrops[i];
        d.y += d.speed * dt;
        d.x -= d.speed * 0.22 * dt;
        if (d.y > 1) {
          d.y = -0.05;
          d.x = Math.random() * 1.15;
        }
        const rx = d.x * width;
        const ry = d.y * height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - d.len * 0.24, ry + d.len);
      }
      ctx.stroke();
    }
  }

  function drawFloatingTexts(state) {
    ctx.save();
    ctx.font = '700 13px "PingFang TC", "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < state.floatingTexts.length; i++) {
      const f = state.floatingTexts[i];
      const pt = gridToScreen(f.gx, f.gy);
      const alpha = Math.max(0, 1 - f.age / f.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(250, 248, 245, 0.9)';
      const w = ctx.measureText(f.text).width + 14;
      roundRect(pt.x - w * 0.5, pt.y - 24 - f.age * 36, w, 21, 10);
      ctx.fill();
      ctx.fillStyle = f.color || '#3FA6A6';
      ctx.fillText(f.text, pt.x, pt.y - 10 - f.age * 36);
    }
    ctx.restore();
  }

  function drawFireworks(state) {
    if (!state.fireworks || state.fireworks.length === 0) return;
    ctx.save();
    for (let i = 0; i < state.fireworks.length; i++) {
      const p = state.fireworks[i];
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function triggerCropHarvestAnim(gx, gy, cropId) {
    const paletteMap = {
      'assam-tea': ['#6C9470', '#8CC082', '#FAF6E8'],
      'golden-wheat': ['#E6C465', '#F6E198', '#C6993B'],
      bergamot: ['#C9C652', '#7BA56E', '#F4E98C'],
      'wild-strawberry': ['#D45E56', '#7DA478', '#FFF8F2'],
      'lavender-chamomile': ['#A18EC6', '#FFFDF7', '#E6C15A'],
    };
    const colors = paletteMap[cropId] || ['#7A9A82', '#D4AF37', '#FAF8F5'];
    const bits = [];
    for (let i = 0; i < 8; i++) {
      const angle = -Math.PI * 0.88 + (i / 7) * Math.PI * 0.76 + (Math.random() - 0.5) * 0.25;
      const speed = 28 + Math.random() * 34;
      bits.push({
        ox: (Math.random() - 0.5) * 10,
        oy: -6 - Math.random() * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        w: 3.2 + Math.random() * 2.4,
        h: 1.8 + Math.random() * 1.4,
        color: colors[i % colors.length],
        isSparkle: i >= 6,
      });
    }
    cropHarvestAnims.push({
      gx: gx,
      gy: gy,
      cropId: cropId,
      age: 0,
      duration: 0.32,
      bits: bits,
    });
  }

  function drawCropHarvestAnims(dt) {
    if (!cropHarvestAnims.length) return;
    const z = camera.zoom;
    const h = TILE_H * z;
    for (let i = cropHarvestAnims.length - 1; i >= 0; i--) {
      const a = cropHarvestAnims[i];
      a.age += dt;
      if (a.age >= a.duration + 0.18) {
        cropHarvestAnims.splice(i, 1);
        continue;
      }
      const pt = gridToScreen(a.gx, a.gy);
      const rootX = pt.x;
      const rootY = pt.y + h * 0.66;

      // 1. Tactile plant body: 0..0.22 squash charge -> 0.22..0.68 root-pivot wobble (-8deg..+6deg) -> 0.68..1.0 spring pop-up
      if (a.age < a.duration) {
        const u = a.age / a.duration;
        const cropImg = EGV.ASSETS.getCropImage(a.cropId);
        if (cropImg) {
          let sx = 1;
          let sy = 1;
          let rotRad = 0;
          let liftY = 0;
          let alpha = 1;
          if (u < 0.22) {
            const p = Math.sin((u / 0.22) * Math.PI * 0.5);
            sx = 1 + 0.16 * p;
            sy = 1 - 0.18 * p;
          } else if (u < 0.68) {
            const p = (u - 0.22) / 0.46;
            // Snappy damped wobble hitting approx -8 deg -> +6 deg -> -2.5 deg
            const deg = -8.5 * Math.sin(p * Math.PI * 2.35) * Math.exp(-p * 0.85);
            rotRad = (deg * Math.PI) / 180;
            const spring = Math.exp(-p * 3.5);
            sx = 1 + 0.08 * spring;
            sy = 1 - 0.08 * spring;
          } else {
            const p = (u - 0.68) / 0.32;
            const easeOut = 1 - Math.pow(1 - p, 2);
            liftY = -22 * easeOut * z;
            sx = 0.92 - 0.32 * p;
            sy = 1.14 - 0.52 * p;
            alpha = Math.max(0, 1 - p * p);
          }

          const cw = TILE_W * 0.72 * 0.90 * z;
          const ch = cw * (cropImg.naturalHeight / cropImg.naturalWidth);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(rootX, rootY + liftY);
          ctx.rotate(rotRad);
          ctx.scale(sx, sy);
          ctx.drawImage(cropImg, -cw * 0.5, -ch + 2.5 * z, cw, ch);
          ctx.restore();
        }
      }

      // 2. Micro leaf / petal / sparkle burst particles drifting off the shaken plant
      const pLife = a.duration + 0.18;
      const pAlpha = Math.max(0, 1 - Math.pow(a.age / pLife, 1.4));
      ctx.save();
      ctx.globalAlpha = pAlpha;
      for (let j = 0; j < a.bits.length; j++) {
        const bit = a.bits[j];
        bit.ox += bit.vx * dt;
        bit.oy += bit.vy * dt;
        bit.vy += 125 * dt;
        bit.rot += bit.vrot * dt;
        const bx = rootX + bit.ox * z;
        const by = rootY + bit.oy * z;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(bit.rot);
        ctx.fillStyle = bit.color;
        if (bit.isSparkle) {
          ctx.beginPath();
          ctx.arc(0, 0, bit.h * z, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, bit.w * 0.5 * z, bit.h * 0.5 * z, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function render(state, interaction, dt) {
    if (!ctx) return;
    animTime += dt;

    // Gentle scenic camera drift while on Title/Splash Screen
    if (splashDrift) {
      const basePt = isoRaw(9.5, 8.8);
      camera.x = -basePt.x + Math.sin(animTime * 0.22) * 54;
      camera.y = -basePt.y + 18 + Math.cos(animTime * 0.17) * 24;
      camera.zoom = width < 760 ? 0.8 : 1.02;
    } else if (cameraTarget) {
      const ease = Math.min(1, dt * 6.5);
      camera.x += (cameraTarget.x - camera.x) * ease;
      camera.y += (cameraTarget.y - camera.y) * ease;
      camera.zoom += (cameraTarget.zoom - camera.zoom) * ease;
      if (
        Math.abs(cameraTarget.x - camera.x) < 1 &&
        Math.abs(cameraTarget.y - camera.y) < 1 &&
        Math.abs(cameraTarget.zoom - camera.zoom) < 0.01
      ) {
        cameraTarget = null;
      }
    }

    // Reset dynamic hit regions & top-layer tags
    hitRegions.bubbles.length = 0;
    hitRegions.villagers.length = 0;
    hitRegions.zones.length = 0;
    deferredTags.length = 0;

    ctx.save();
    ctx.scale(dpr, dpr);

    const weather = EGV.STATE.getCurrentWeather(state);
    drawBackdrop(weather.id);
    drawSurroundingWoodland('back');
    drawNorthernLandmarks(state);
    drawGroundGrid(state);

    // Draw flat ground-level paths first so villagers, fences & structures cleanly overlap
    const z = camera.zoom;
    const elevated = [];
    // Collect cloud-free wild woodland trees, persistent deed signposts & dynamic cream-white estate fences!
    collectLockedZoneProps(state, interaction, elevated);
    collectEstateBoundaryFences(state, elevated);

    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i];
      if (b.typeId === 'cobblestone-path') {
        drawCobblestone(gridToScreen(b.gx, b.gy), z);
      } else {
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const size = def ? def.size : 1;
        elevated.push({
          kind: 'building',
          ref: b,
          depth: b.gx + b.gy + (size - 1) * 1.1,
        });
      }
    }

    // Draw 3D stone-and-oak river bridges right above cobblestone roads (below villagers/buildings) so all 4 lanterns & planters sit crisp and unclipped!
    drawRiverBridges(z);

    for (let i = 0; i < state.villagers.length; i++) {
      const v = state.villagers[i];
      elevated.push({
        kind: 'villager',
        ref: v,
        depth: v.gx + v.gy + 0.15,
      });
    }

    elevated.sort(function (a, b) {
      return a.depth - b.depth;
    });

    const movingUid = interaction && interaction.movingBuilding ? interaction.movingBuilding.uid : null;
    const isRainy = weather.id === 'rainy';
    for (let i = 0; i < elevated.length; i++) {
      const item = elevated[i];
      if (item.kind === 'villager') {
        drawVillager(item.ref, z, isRainy);
      } else if (item.kind === 'fence') {
        const pA = gridToScreen(item.a[0], item.a[1]);
        const pB = gridToScreen(item.b[0], item.b[1]);
        drawWoodenFenceSegment(pA.x, pA.y, pB.x, pB.y, z);
      } else if (item.kind === 'signpost') {
        drawDeedSignpost(item.gx, item.gy, item.zone, item.isHovered, z);
      } else if (item.kind === 'wild-prop') {
        const pt = gridToScreen(item.gx, item.gy);
        if (item.propType === 'pine-tree') {
          drawPineTree(pt.x, pt.y + TILE_H * 0.55 * z, z * item.scale);
        } else {
          drawDecorSmall({ typeId: item.propType, gx: item.gx, gy: item.gy }, pt, z * item.scale);
        }
      } else {
        const b = item.ref;
        const def = EGV.DATA.BUILDINGS[b.typeId];
        const isSel = movingUid === b.uid;
        if (b.typeId === 'farmland') {
          drawFarmland(b, gridToScreen(b.gx, b.gy), z);
        } else if (def && def.size === 1) {
          drawDecorSmall(b, gridToScreen(b.gx, b.gy), z);
        } else {
          drawBuilding2x2(b, z, isSel);
        }
      }
    }

    drawCropHarvestAnims(dt);
    drawSurroundingWoodland('front');
    drawVipBalloon(state);
    drawPlacementPreview(state, interaction);
    drawJuiceParticles();
    drawWeatherEffects(weather.id, dt);
    // Subtle warm sunlit edge vignette uniting the countryside frame
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.38, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(34, 48, 40, 0.14)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    // Draw all floating nameplates on the topmost world layer so no roof or chimney ever clips them
    for (let i = 0; i < deferredTags.length; i++) {
      const t = deferredTags[i];
      drawFloatingTag(t.x, t.y, t.label, t.accent);
    }
    drawFloatingTexts(state);
    drawFireworks(state);

    ctx.restore();
  }

  EGV.RENDERER = {
    camera: camera,
    hitRegions: hitRegions,
    init: init,
    resize: resize,
    centerCamera: centerCamera,
    setSplashDrift: setSplashDrift,
    panToGrid: panToGrid,
    cancelPan: cancelPan,
    getTileScreenCenter: getTileScreenCenter,
    gridToScreen: gridToScreen,
    screenToGrid: screenToGrid,
    triggerCropHarvestAnim: triggerCropHarvestAnim,
    render: render,
  };
})(window);
