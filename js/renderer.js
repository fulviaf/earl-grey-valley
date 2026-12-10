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

  function drawSurroundingWoodland() {
    const z = camera.zoom;
    // Soft lush woodland rim & hills wrapping around all 4 edges of the 20x20 valley diamond
    const rimTrees = [
      // West border
      [-1.5, 5], [-1.8, 8], [-1.4, 11], [-1.7, 14], [-1.5, 17],
      [-2.8, 7], [-2.6, 12], [-2.7, 16],
      // East border
      [20.8, 4], [21.1, 7.5], [20.7, 11], [21.2, 14.5], [20.8, 18],
      [22.1, 6], [22.0, 13], [21.9, 17],
      // South border
      [2, 20.9], [6, 21.1], [10, 20.8], [14, 21.2], [18, 20.9],
      [4, 22.1], [12, 22.0], [16.5, 22.1],
    ];
    rimTrees.forEach(function (t, i) {
      const p = gridToScreen(t[0], t[1]);
      ctx.save();
      ctx.globalAlpha = i % 3 === 0 ? 0.55 : 0.72;
      drawPineTree(p.x, p.y, z * (0.88 + (i % 3) * 0.14));
      ctx.restore();
    });
  }

  function drawNorthernLandmarks(state) {
    const z = camera.zoom;

    // Extended scenic green hillside meadow (gy = -2..3) so Train Station sits 100% INSIDE the map with lush margin!
    for (let gy = -2; gy < 4; gy++) {
      for (let gx = 0; gx < EGV.DATA.GRID_SIZE; gx++) {
        const pt = gridToScreen(gx, gy);
        const w = TILE_W * z;
        const h = TILE_H * z;
        const isTrackBand = gy === 2;
        const fill = isTrackBand
          ? '#A7B9A9'
          : (gy < 0
            ? ((gx + gy) % 2 === 0 ? '#84A088' : '#7E9A82')
            : ((gx + gy) % 2 === 0 ? '#8FA992' : '#87A28B'));
        drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, fill, null);

        // Woodland pine ridge along the back hillside (gy = -2 & -1, avoiding direct center behind station roof)
        if (gy === -2 && gx % 2 === 0) {
          drawPineTree(pt.x, pt.y + h * 0.5, z * 0.95);
        } else if (gy === -1 && (gx < 6 || gx > 13) && gx % 2 === 1) {
          drawPineTree(pt.x, pt.y + h * 0.5, z * 0.88);
        }
      }
    }

    // 1. Vintage Railway Tracks & Compacted Ballast Bed along trackY = 2.42
    // Drawn FIRST so the perspective-aligned Train Station platform blends seamlessly into the railbed!
    const trackY = 2.42;
    const startPt = gridToScreen(-1, trackY);
    const endPt = gridToScreen(21, trackY);
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 122, 110, 0.48)';
    ctx.lineWidth = 17 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x, startPt.y);
    ctx.lineTo(endPt.x, endPt.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(104, 92, 78, 0.58)';
    ctx.lineWidth = 11 * z;
    ctx.beginPath();
    ctx.moveTo(startPt.x, startPt.y);
    ctx.lineTo(endPt.x, endPt.y);
    ctx.stroke();

    ctx.strokeStyle = '#6E5846';
    ctx.lineWidth = 2.4 * z;
    for (let t = 0; t <= 20; t += 0.42) {
      const p1 = gridToScreen(t, trackY - 0.21);
      const p2 = gridToScreen(t, trackY + 0.21);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#4B585C';
    ctx.lineWidth = 1.9 * z;
    [trackY - 0.12, trackY + 0.12].forEach(function (ry) {
      const a = gridToScreen(-1, ry);
      const b = gridToScreen(21, ry);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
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

    // 3. Animated Vintage Steam Train gliding flush IN FRONT of the aligned station platform along trackY = 2.42
    const trainOffset = state.train.status === 'arrived'
      ? (1 - state.train.progress) * -12
      : (1 - state.train.progress) * 14;
    const trainGx = 11.35 + trainOffset;
    if (trainGx > -4 && trainGx < 25) {
      drawSteamTrain(state, trainGx, trackY, z, state.train.isCarnival);
    }

    deferredTags.push({
      x: stCenter.x + 4 * z,
      y: stCenter.y - 86 * z,
      label: state.train.isCarnival ? '嘉年華專列站' : '蒸汽火車站',
      accent: '#45A9A9',
    });
    hitRegions.trainStation = { x: stCenter.x, y: stCenter.y - 10 * z, r: Math.max(42, 54 * z) };

    // 4. Valley Express Truck Depot (uses 3D truck-depot.png when available, grounded with contact shadow)
    const trPt = gridToScreen(4.2, 3.25);
    const truckImg = EGV.ASSETS.getBuildingImage('truck-depot');
    ctx.fillStyle = 'rgba(28, 40, 32, 0.26)';
    ctx.beginPath();
    ctx.ellipse(trPt.x + 2 * z, trPt.y + 8 * z, 40 * z, 18 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    if (truckImg) {
      const tw = TILE_W * 1.95 * z;
      const th = tw * (truckImg.naturalHeight / truckImg.naturalWidth);
      ctx.drawImage(truckImg, trPt.x - tw * 0.5, trPt.y + 18 * z - th, tw, th);
    } else {
      drawIsoBox(trPt.x, trPt.y + 4 * z, TILE_W * 1.2 * z, TILE_H * 0.9 * z, 14 * z, '#FAF8F5', '#E8DFD1', '#D6CBB9');
      drawPitchedRoof(trPt.x, trPt.y - 10 * z, TILE_W * 1.25 * z, TILE_H * 0.95 * z, 11 * z, '#C87D65', '#A55E49', '#FAF8F5');
      drawIsoBox(trPt.x - 14 * z, trPt.y + 18 * z, 28 * z, 14 * z, 11 * z, '#FAF8F5', '#66CCCC', '#45A9A9');
    }
    deferredTags.push({
      x: trPt.x,
      y: trPt.y - 38 * z,
      label: '山谷快遞貨車',
      accent: '#C87D65',
    });
    hitRegions.truckDepot = { x: trPt.x, y: trPt.y, r: Math.max(32, 38 * z) };
  }

  function drawSteamTrain(state, headGx, gy, z, isCarnival) {
    const isMoving = state.train.status === 'away' || state.train.progress < 0.99;
    const wheelSpin = isMoving ? animTime * 8 : 0;

    const locoImg = EGV.ASSETS.getTrainImage('steam-locomotive');
    const carImg = EGV.ASSETS.getTrainImage('train-carriage');
    const carLoadedImg = EGV.ASSETS.getTrainImage('train-carriage-loaded');

    // 3 cargo carriages behind + 1 vintage British racing-green & gold locomotive in front
    for (let i = 3; i >= 0; i--) {
      const cxGx = headGx - i * 1.42;
      if (cxGx < -2 || cxGx > 22) continue;
      const p = gridToScreen(cxGx, gy);
      const isLoco = i === 0;

      // Grounded railbed under-shadow directly on the sleepers
      ctx.fillStyle = 'rgba(22, 30, 32, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4 * z, 24 * z, 9.5 * z, 0.45, 0, Math.PI * 2);
      ctx.fill();

      if (isLoco && locoImg) {
        const tw = 66 * z;
        const th = tw * (locoImg.naturalHeight / locoImg.naturalWidth);
        ctx.drawImage(locoImg, p.x - tw * 0.5, p.y + 10 * z - th, tw, th);
        drawChimneySmoke(p.x + 10 * z, p.y + 10 * z - th + 8 * z, isMoving ? 5 : 3, z, '252, 250, 246');
        continue;
      }
      if (!isLoco && carImg) {
        const crate = state.train.crates && state.train.crates[i - 1];
        const spr = crate && crate.loaded && carLoadedImg ? carLoadedImg : carImg;
        const tw = 58 * z;
        const th = tw * (spr.naturalHeight / spr.naturalWidth);
        ctx.drawImage(spr, p.x - tw * 0.5, p.y + 9 * z - th, tw, th);
        continue;
      }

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
    ctx.fillStyle = 'rgba(32, 44, 36, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x + 2 * z, y + 3 * z, 13 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pineImg) {
      const tw = 42 * z;
      const th = tw * (pineImg.naturalHeight / pineImg.naturalWidth);
      ctx.drawImage(pineImg, x - tw * 0.5, y + 4 * z - th, tw, th);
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

  function drawGroundGrid(state) {
    const z = camera.zoom;
    const w = TILE_W * z;
    const h = TILE_H * z;
    const size = EGV.DATA.GRID_SIZE;
    const grassTex = EGV.ASSETS.getTerrainImage('grass-tile');
    const riverTex = EGV.ASSETS.getTerrainImage('river-tile');

    for (let gy = 4; gy < size; gy++) {
      for (let gx = 0; gx < size; gx++) {
        const pt = gridToScreen(gx, gy);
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
          // River beneath + arched stone bridge
          drawDiamond(pt.x, pt.y, w + 0.8, h + 0.8, '#6EBABA', null);
          drawDiamond(pt.x, pt.y - 2 * z, w * 0.92, h * 0.92, '#EAE2D4', '#C5B8A5', 1.2 * z);
          // Stone parapet stripes
          ctx.strokeStyle = '#C9BEB0';
          ctx.lineWidth = 2.2 * z;
          ctx.beginPath();
          ctx.moveTo(pt.x - w * 0.34, pt.y + h * 0.34);
          ctx.lineTo(pt.x + w * 0.08, pt.y + h * 0.12);
          ctx.moveTo(pt.x - w * 0.08, pt.y + h * 0.78);
          ctx.lineTo(pt.x + w * 0.34, pt.y + h * 0.56);
          ctx.stroke();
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
          // Locked misty meadow — muted soft sage so airy mist drapes gently over real terrain
          const mistTile = (gx + gy) % 2 === 0 ? '#B7CAC0' : '#B3C6BC';
          drawDiamond(pt.x, pt.y, w + 1.2, h + 1.2, mistTile, null);
        }
      }
    }
  }

  function drawExpansionMistOverlays(state, interaction) {
    const z = camera.zoom;
    const hoveredId = interaction && interaction.hoveredZone ? interaction.hoveredZone.id : null;
    const cloudTex = EGV.ASSETS.getTerrainImage('cloud-mist');

    EGV.DATA.EXPANSION_ZONES.forEach(function (zone) {
      if (state.unlockedZones.indexOf(zone.id) !== -1) return;
      const isHovered = hoveredId === zone.id;

      // Exact isometric diamond vertices of this locked zone (strictly clipped so mist NEVER covers unlocked buildings!)
      const vTop = gridToScreen(zone.minX, zone.minY);
      const vRight = gridToScreen(zone.maxX + 1, zone.minY);
      const vBot = gridToScreen(zone.maxX + 1, zone.maxY + 1);
      const vLeft = gridToScreen(zone.minX, zone.maxY + 1);
      const cx = (zone.minX + zone.maxX + 1) * 0.5;
      const cy = (zone.minY + zone.maxY + 1) * 0.5;
      const pt = gridToScreen(cx, cy);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(vTop.x, vTop.y);
      ctx.lineTo(vRight.x, vRight.y);
      ctx.lineTo(vBot.x, vBot.y);
      ctx.lineTo(vLeft.x, vLeft.y);
      ctx.closePath();
      ctx.clip();

      // Rich layered soft translucent white mist covering underlying grid lines smoothly
      const mistRad = 138 * z;
      const mistBed = ctx.createRadialGradient(pt.x, pt.y, 12 * z, pt.x, pt.y, mistRad);
      mistBed.addColorStop(0, isHovered ? 'rgba(252, 254, 253, 0.78)' : 'rgba(250, 253, 252, 0.88)');
      mistBed.addColorStop(0.62, 'rgba(238, 246, 243, 0.68)');
      mistBed.addColorStop(1, 'rgba(226, 238, 234, 0.34)');
      ctx.fillStyle = mistBed;
      ctx.fill();

      // Soft airy layered translucent cloud puffs drifting inside the mist (zero permanent white text cards!)
      const puffs = [
        { ox: -42, oy: -12, s: 1.08, a: 0.52, ph: 0 },
        { ox: 38, oy: 10, s: 1.02, a: 0.48, ph: 1.5 },
        { ox: -4, oy: -18, s: 1.18, a: 0.56, ph: 2.8 },
        { ox: -18, oy: 18, s: 0.96, a: 0.46, ph: 4.1 },
        { ox: 14, oy: 4, s: 1.12, a: 0.54, ph: 5.3 },
      ];
      puffs.forEach(function (cl) {
        const dx = Math.sin(animTime * 0.32 + cl.ph + zone.minX) * 12 * z;
        const dy = Math.cos(animTime * 0.25 + cl.ph + zone.minY) * 4 * z;
        const x = pt.x + cl.ox * z + dx;
        const y = pt.y + cl.oy * z + dy;
        const sc = cl.s * z;

        if (cloudTex) {
          const cw = 112 * sc;
          const ch = cw * (cloudTex.naturalHeight / cloudTex.naturalWidth);
          ctx.save();
          ctx.globalAlpha = cl.a;
          ctx.drawImage(cloudTex, x - cw * 0.5, y - ch * 0.52, cw, ch);
          ctx.restore();
        } else {
          const g = ctx.createRadialGradient(x, y, 4 * sc, x, y, 46 * sc);
          g.addColorStop(0, 'rgba(255, 255, 254, ' + (cl.a + 0.2).toFixed(2) + ')');
          g.addColorStop(1, 'rgba(244, 249, 247, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(x, y, 48 * sc, 22 * sc, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.restore();

      // Subtle dashed golden outline + tooltip ONLY when hovered (zero permanent text clutter!)
      if (isHovered) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(vTop.x, vTop.y);
        ctx.lineTo(vRight.x, vRight.y);
        ctx.lineTo(vBot.x, vBot.y);
        ctx.lineTo(vLeft.x, vLeft.y);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.88)';
        ctx.lineWidth = 2 * z;
        ctx.setLineDash([6 * z, 4 * z]);
        ctx.stroke();
        ctx.restore();

        deferredTags.push({
          x: pt.x,
          y: pt.y - 4 * z,
          label: zone.name + ' · ' + zone.coins + '幣 + ' + zone.deeds + '契約',
          accent: '#D4AF37',
        });
      }

      hitRegions.zones.push({ zone: zone, x: pt.x, y: pt.y, r: Math.max(36, 48 * z) });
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
    ctx.font = '600 ' + Math.max(10, Math.round(11 * Math.min(camera.zoom, 1.15))) + 'px "PingFang TC", "Noto Sans TC", sans-serif';
    const padX = 10;
    const textW = ctx.measureText(label).width;
    const boxW = textW + padX * 2;
    const boxH = 22;

    ctx.fillStyle = 'rgba(250, 248, 245, 0.88)';
    ctx.strokeStyle = accentColor || '#66CCCC';
    ctx.lineWidth = 1.2;
    roundRect(x - boxW * 0.5, y - boxH * 0.5, boxW, boxH, 11);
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
    // Tilled soil bed
    drawDiamond(pt.x, pt.y + 1 * z, w * 0.9, h * 0.9, '#91765D', '#735B46', 1.2 * z);

    // Neat soil furrows
    ctx.strokeStyle = 'rgba(92, 70, 52, 0.45)';
    ctx.lineWidth = 1.2 * z;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(pt.x - w * 0.2 + i * 7 * z, pt.y + h * 0.42 + i * 3.5 * z);
      ctx.lineTo(pt.x + w * 0.16 + i * 7 * z, pt.y + h * 0.62 + i * 3.5 * z);
      ctx.stroke();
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

    // Use 3D crop PNG sprite if registered in manifest (scales smoothly from sprout to ripe!)
    const cropImg = EGV.ASSETS.getCropImage(b.cropId);
    if (cropImg) {
      const sc = 0.45 + ratio * 0.58;
      const cw = TILE_W * 0.92 * sc * z;
      const ch = cw * (cropImg.naturalHeight / cropImg.naturalWidth);
      ctx.drawImage(cropImg, pt.x - cw * 0.5 + sway * 0.35, pt.y + h * 0.72 - ch, cw, ch);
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
        ctx.fillStyle = 'rgba(32, 44, 36, 0.2)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + h * 0.62, 16 * z, 7.5 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 0.86 * z;
        const th = tw * (bushImg.naturalHeight / bushImg.naturalWidth);
        ctx.drawImage(bushImg, pt.x - tw * 0.5, pt.y + h * 0.72 - th, tw, th);
        return;
      }
      drawIsoBox(pt.x, pt.y + h * 0.88, 34 * z, 17 * z, 11 * z, '#88AA8E', '#6E9175', '#58785F');
      return;
    }
    if (b.typeId === 'blossom-tree') {
      const treeImg = EGV.ASSETS.getNatureImage('blossom-tree') || EGV.ASSETS.getBuildingImage('blossom-tree');
      if (treeImg) {
        ctx.fillStyle = 'rgba(32, 44, 36, 0.2)';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + h * 0.64, 15 * z, 7 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        const tw = TILE_W * 0.98 * z;
        const th = tw * (treeImg.naturalHeight / treeImg.naturalWidth);
        ctx.drawImage(treeImg, pt.x - tw * 0.5, pt.y + h * 0.72 - th, tw, th);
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

    // Route B: Supports BOTH single static 3D PNGs AND horizontal multi-frame Sprite Sheet animations!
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
        const prod = EGV.DATA.PRODUCTS[b.readyItems[0]];
        drawReadyBubble(bx, by, prod ? prod.name : '收取成品', b.readyItems.length, z);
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

  function drawReadyBubble(x, y, label, count, z) {
    ctx.save();
    const r = 18 * Math.min(z, 1.15);
    // Subtle breathing aura
    const auraR = r + 3 + (Math.sin(animTime * 4.5) * 0.5 + 0.5) * 5;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(102, 204, 204, 0.24)';
    ctx.fill();

    ctx.fillStyle = 'rgba(250, 248, 245, 0.96)';
    ctx.strokeStyle = '#66CCCC';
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
    ctx.fillStyle = '#66CCCC';
    ctx.fill();

    // Inner aqua sparkle icon
    ctx.fillStyle = '#3FA6A6';
    ctx.font = '700 ' + Math.round(11 * Math.min(z, 1.15)) + 'px "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('收×' + count, x, y + 0.5);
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

  function drawPlacementPreview(state, interaction) {
    if (!interaction || !interaction.previewTile) return;
    const tile = interaction.previewTile;
    let typeId = null;
    let ignoreUid = null;
    if (interaction.mode === 'place' && interaction.placingType) {
      typeId = interaction.placingType;
    } else if (interaction.mode === 'edit' && interaction.movingBuilding) {
      typeId = interaction.movingBuilding.typeId;
      ignoreUid = interaction.movingBuilding.uid;
    }
    if (!typeId) return;

    const def = EGV.DATA.BUILDINGS[typeId];
    const size = def ? def.size : 1;
    const valid = EGV.STATE.canPlaceBuilding(state, typeId, tile.gx, tile.gy, ignoreUid);
    const pt = gridToScreen(tile.gx, tile.gy);
    const z = camera.zoom;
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
    drawSurroundingWoodland();
    drawNorthernLandmarks(state);
    drawGroundGrid(state);

    // Draw flat ground-level paths first so villagers & structures cleanly overlap
    const z = camera.zoom;
    const elevated = [];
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

    drawExpansionMistOverlays(state, interaction);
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
    render: render,
  };
})(window);
