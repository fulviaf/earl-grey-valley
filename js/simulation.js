(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  let orderUid = 1;
  let villagerUid = 1;
  let onNotify = null;
  let onStateChange = null;
  let onVillagerQuote = null;
  let onCarnivalComplete = null;
  let onGameEvent = null;

  function setCallbacks(cbs) {
    onNotify = cbs.onNotify || null;
    onStateChange = cbs.onStateChange || null;
    onVillagerQuote = cbs.onVillagerQuote || null;
    onCarnivalComplete = cbs.onCarnivalComplete || null;
    onGameEvent = cbs.onGameEvent || null;
  }

  function emitEvent(name, payload) {
    if (onGameEvent) onGameEvent(name, payload);
  }

  function notify(msg, tone) {
    if (onNotify) onNotify(msg, tone);
  }

  function emitChange() {
    if (onStateChange) onStateChange();
  }

  function addFloating(state, gx, gy, text, color) {
    state.floatingTexts.push({
      gx: gx,
      gy: gy,
      text: text,
      color: color || '#3FA6A6',
      age: 0,
      life: 1.35,
    });
  }

  function spawnFireworks(state, bursts) {
    const colors = ['#66CCCC', '#D4AF37', '#C87D65', '#FAF8F5', '#8FB598'];
    const count = bursts || 5;
    for (let b = 0; b < count; b++) {
      const cx = 0.2 + Math.random() * 0.6;
      const cy = 0.18 + Math.random() * 0.36;
      const col = colors[b % colors.length];
      for (let i = 0; i < 26; i++) {
        const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.15;
        const speed = 0.08 + Math.random() * 0.16;
        state.fireworks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: col,
          size: 2.2 + Math.random() * 2.5,
          age: -b * 0.24,
          life: 1.3 + Math.random() * 0.5,
        });
      }
    }
    EGV.AUDIO.playFirework();
  }

  function getAvailableOrderItems(state) {
    const D = EGV.DATA;
    const crops = [];
    const products = [];
    Object.keys(D.CROPS).forEach(function (id) {
      if (D.CROPS[id].unlockLevel <= state.level && EGV.STATE.isCropUnlocked(state, id)) {
        crops.push(id);
      }
    });
    const builtWorkshops = {};
    state.buildings.forEach(function (b) {
      builtWorkshops[b.typeId] = true;
    });
    function canProduceWithUnlocked(pid, depth) {
      if (depth > 4) return true;
      const p = D.PRODUCTS[pid];
      if (!p || p.unlockLevel > state.level || !builtWorkshops[p.workshop]) return false;
      const keys = Object.keys(p.ingredients);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (D.CROPS[k] && !EGV.STATE.isCropUnlocked(state, k)) return false;
        if (D.PRODUCTS[k] && !canProduceWithUnlocked(k, depth + 1)) return false;
      }
      return true;
    }
    Object.keys(D.PRODUCTS).forEach(function (id) {
      if (canProduceWithUnlocked(id, 0)) {
        products.push(id);
      }
    });
    return { crops: crops, products: products };
  }

  function generateTruckOrder(state) {
    const D = EGV.DATA;
    const pool = getAvailableOrderItems(state);
    const items = {};
    const numLines = pool.products.length > 0 ? (Math.random() < 0.65 ? 2 : 3) : 2;
    let totalVal = 0;
    let totalXp = 0;

    for (let i = 0; i < numLines; i++) {
      const pickProd = pool.products.length > 0 && (i === 0 || Math.random() < 0.55);
      const list = pickProd ? pool.products : pool.crops;
      const chosen = list[Math.floor(Math.random() * list.length)];
      if (!chosen || items[chosen]) continue;
      const meta = D.getItemMeta(chosen);
      const qty = pickProd ? (1 + (Math.random() < 0.35 ? 1 : 0)) : (2 + Math.floor(Math.random() * 3));
      items[chosen] = qty;
      totalVal += (meta.value || meta.sellPrice || 10) * qty;
      totalXp += (meta.xp || 4) * qty;
    }

    if (Object.keys(items).length === 0) {
      items['assam-tea'] = 2;
      totalVal = 16;
      totalXp = 6;
    }

    const stats = EGV.STATE.getPopulationStats(state);
    const happyMult = 1 + Math.floor(stats.happiness / 10) * 0.03;
    const coins = Math.max(24, Math.round(totalVal * 1.28 * happyMult));
    const xp = Math.max(10, Math.round(totalXp * 1.2));

    return {
      id: 'ord-' + orderUid++,
      customer: D.CUSTOMER_NAMES[Math.floor(Math.random() * D.CUSTOMER_NAMES.length)],
      items: items,
      coins: coins,
      xp: xp,
      cooldown: 0,
    };
  }

  function generateTrainCrates(state) {
    const pool = getAvailableOrderItems(state);
    const crates = [];
    for (let i = 0; i < 3; i++) {
      const useProd = pool.products.length > 0 && i > 0;
      const list = useProd ? pool.products : pool.crops;
      const itemId = list[Math.floor(Math.random() * list.length)] || 'assam-tea';
      const qty = useProd ? (1 + (Math.random() < 0.3 ? 1 : 0)) : (3 + Math.floor(Math.random() * 2));
      crates.push({ itemId: itemId, qty: qty, loaded: false });
    }
    return crates;
  }

  function rollTrainMaterials() {
    const mats = EGV.DATA.MATERIAL_ORDER;
    const rewards = { 'red-brick': 0, 'timber-plank': 0, 'glass-pane': 0, 'land-deed': 0 };
    const rolls = 4;
    for (let i = 0; i < rolls; i++) {
      const m = mats[Math.floor(Math.random() * mats.length)];
      rewards[m] += 1;
    }
    // Ensure at least 1 land-deed frequently
    if (Math.random() < 0.55) {
      rewards['land-deed'] += 1;
    }
    return rewards;
  }

  function ensureOrdersAndVillagers(state) {
    while (state.truckOrders.length < 6) {
      state.truckOrders.push(generateTruckOrder(state));
    }
    if (!state.train.crates || state.train.crates.length === 0) {
      state.train.crates = generateTrainCrates(state);
    }
    syncVillagers(state);
  }

  let visitorSpawnTimer = 4.5;

  function getAvailableVisitorVariants(state) {
    const all = (EGV.ASSETS && EGV.ASSETS.getVillagerVariantIds)
      ? EGV.ASSETS.getVillagerVariantIds()
      : ['villager-gentleman', 'villager-lady', 'villager-baker', 'villager-gardener'];
    const used = {};
    for (let i = 0; i < state.villagers.length; i++) {
      if (state.villagers[i].spriteId) used[state.villagers[i].spriteId] = true;
    }
    return {
      maxCap: all.length,
      free: all.filter(function (id) { return !used[id]; }),
    };
  }

  function isDoorstepTileClear(state, gx, gy) {
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    if (!EGV.STATE.isTileUnlocked(state, ix, iy)) return false;
    if (EGV.STATE.isRiverTile(ix, iy) || EGV.STATE.isBridgeTile(ix, iy)) return false;
    const occ = EGV.STATE.getBuildingAt(state, ix, iy);
    return !occ || occ.typeId === 'cobblestone-path';
  }

  function pickDoorstepSpot(state, preferBuilding) {
    const busyBldgs = {};
    for (let i = 0; i < state.villagers.length; i++) {
      if (state.villagers[i].buildingUid) busyBldgs[state.villagers[i].buildingUid] = true;
    }
    const candidates = state.buildings.filter(function (b) {
      if (busyBldgs[b.uid]) return false;
      const def = EGV.DATA.BUILDINGS[b.typeId];
      if (!def) return false;
      return def.category === 'housing' || def.category === 'workshop' || def.category === 'community';
    });
    if (!candidates.length) return null;

    // Shuffle candidates (putting preferBuilding first if provided) and pick the first one with a genuinely clear doorstep tile
    const ordered = candidates.slice().sort(function () { return Math.random() - 0.5; });
    if (preferBuilding) {
      const idx = ordered.findIndex(function (b) { return b.gx === preferBuilding.gx && b.gy === preferBuilding.gy; });
      if (idx > 0) {
        const picked = ordered.splice(idx, 1)[0];
        ordered.unshift(picked);
      }
    }

    for (let c = 0; c < ordered.length; c++) {
      const chosen = ordered[c];
      const def = EGV.DATA.BUILDINGS[chosen.typeId];
      const sz = def ? def.size : 2;
      // Check 4 clear doorstep spots around the building (front-south, front-east, south-left, east-top)
      const spots = [
        { doorGx: chosen.gx + sz * 0.52, doorGy: chosen.gy + sz - 0.12, standGx: chosen.gx + sz * 0.58, standGy: chosen.gy + sz + 0.42 },
        { doorGx: chosen.gx + sz - 0.12, doorGy: chosen.gy + sz * 0.52, standGx: chosen.gx + sz + 0.42, standGy: chosen.gy + sz * 0.58 },
        { doorGx: chosen.gx + 0.35, doorGy: chosen.gy + sz - 0.12, standGx: chosen.gx + 0.35, standGy: chosen.gy + sz + 0.42 },
        { doorGx: chosen.gx + sz - 0.12, doorGy: chosen.gy + 0.45, standGx: chosen.gx + sz + 0.42, standGy: chosen.gy + 0.45 },
      ];
      for (let s = 0; s < spots.length; s++) {
        const sp = spots[s];
        if (isDoorstepTileClear(state, sp.standGx, sp.standGy)) {
          return {
            buildingUid: chosen.uid,
            doorGx: sp.doorGx,
            doorGy: sp.doorGy,
            standGx: sp.standGx,
            standGy: sp.standGy,
            facing: (sp.standGx - sp.doorGx) - (sp.standGy - sp.doorGy) >= 0 ? 1 : -1,
          };
        }
      }
    }
    return null;
  }

  function spawnDoorstepVisitor(state, preferBuilding) {
    const info = getAvailableVisitorVariants(state);
    if (state.villagers.length >= info.maxCap || !info.free.length) return false;
    const spot = pickDoorstepSpot(state, preferBuilding);
    if (!spot) return false;

    const idx = villagerUid++;
    const spriteId = info.free[Math.floor(Math.random() * info.free.length)];
    state.villagers.push({
      id: 'v-' + idx,
      spriteId: spriteId,
      name: EGV.DATA.CUSTOMER_NAMES[idx % EGV.DATA.CUSTOMER_NAMES.length],
      buildingUid: spot.buildingUid,
      doorGx: spot.doorGx,
      doorGy: spot.doorGy,
      standGx: spot.standGx,
      standGy: spot.standGy,
      gx: spot.doorGx,
      gy: spot.doorGy,
      facing: spot.facing,
      visitState: 'entering',
      stateTimer: 0,
      waitLimit: 45,
      alpha: 0,
      happyJump: 0,
      walkCycle: 0,
      phase: Math.random() * Math.PI * 2,
      hasBubble: false,
    });
    return true;
  }

  function syncVillagers(state, spawnNear) {
    // Strip any legacy roaming villagers from older saves (no visitState) so streets stay clean
    state.villagers = (state.villagers || []).filter(function (v) {
      return Boolean(v && v.visitState);
    });
    // When a new house/building is placed (or on fresh start with 0 visitors), invite 1 doorstep visitor immediately
    if (spawnNear || state.villagers.length === 0) {
      spawnDoorstepVisitor(state, spawnNear || null);
    }
  }

  function isWalkableForVillager(state, gx, gy) {
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    if (!EGV.STATE.isTileUnlocked(state, ix, iy)) return false;
    if (EGV.STATE.isRiverTile(ix, iy)) return false;
    const b = EGV.STATE.getBuildingAt(state, ix, iy);
    if (!b) return true;
    return b.typeId === 'cobblestone-path' || b.typeId === 'farmland';
  }

  function pickWalkTarget(state) {
    // Prefer cobblestone paths so townsfolk stroll naturally along streets & front yards
    const paths = state.buildings.filter(function (b) {
      return b.typeId === 'cobblestone-path';
    });
    if (paths.length > 0 && Math.random() < 0.78) {
      const p = paths[Math.floor(Math.random() * paths.length)];
      return { gx: p.gx + 0.25 + Math.random() * 0.5, gy: p.gy + 0.25 + Math.random() * 0.5 };
    }
    // Otherwise pick an open walkable unlocked meadow spot (avoiding solid 2x2 buildings)
    for (let attempt = 0; attempt < 12; attempt++) {
      const gx = 4.5 + Math.random() * 10;
      const gy = 4.5 + Math.random() * 10;
      if (isWalkableForVillager(state, gx, gy)) {
        return { gx: gx, gy: gy };
      }
    }
    return { gx: 8.5, gy: 8.5 };
  }

  function interactFarmland(state, b, modeHint) {
    if (!b || b.typeId !== 'farmland') return false;
    const D = EGV.DATA;

    // 1. Harvest if ripe
    if (b.cropId) {
      const crop = D.CROPS[b.cropId];
      if (crop && b.growElapsed >= crop.growTime) {
        if (!EGV.STATE.canStoreItem(state, b.cropId, 1)) {
          notify('農作物糧倉（Silo）已滿！請先升級糧倉或出貨消耗。', 'warn');
          return false;
        }
        EGV.STATE.addItem(state, b.cropId, 1);
        state.xp += crop.xp;
        b.cropId = null;
        b.growElapsed = 0;
        EGV.AUDIO.playHarvest();
        addFloating(state, b.gx + 0.5, b.gy + 0.2, '+1 ' + crop.shortName, '#587660');
        if (EGV.RENDERER && EGV.RENDERER.triggerCropHarvestAnim) {
          EGV.RENDERER.triggerCropHarvestAnim(b.gx, b.gy, crop.id);
        }
        if (EGV.JUICE) {
          EGV.JUICE.triggerBuildingPop(b);
          EGV.JUICE.spawnBurst(b.gx + 0.5, b.gy + 0.5, [crop.color, '#D4AF37', '#FAF8F5'], 9);
          EGV.JUICE.flyIconFromGrid(b.gx + 0.5, b.gy + 0.5, crop.id, '#btn-open-storage', 'sage');
        }
        checkLevelUp(state);
        emitEvent('harvested', { uid: b.uid, cropId: crop.id, gx: b.gx, gy: b.gy });
        emitChange();
        return 'harvested';
      }
      return false;
    }

    // 2. Sow selected crop for free if empty (ONLY when player has explicitly selected a seed!)
    if (modeHint !== 'harvest-only') {
      if (!state.selectedCrop) return false;
      const chosenId = state.selectedCrop;
      const cropDef = D.CROPS[chosenId];
      if (!cropDef || cropDef.unlockLevel > state.level) {
        notify('此作物將於 Lv.' + (cropDef ? cropDef.unlockLevel : 2) + ' 解鎖。', 'warn');
        return false;
      }
      if (!EGV.STATE.isCropUnlocked(state, chosenId)) {
        notify('尚未購買「' + cropDef.name + '」種子，請先於「建造 → 種子商店」購買解鎖！', 'warn');
        return false;
      }
      b.cropId = chosenId;
      b.growElapsed = 0;
      EGV.AUDIO.playPlant();
      if (EGV.JUICE) {
        EGV.JUICE.triggerBuildingPop(b);
        EGV.JUICE.spawnBurst(b.gx + 0.5, b.gy + 0.5, ['#7A9A82', '#97B49E', '#FAF8F5'], 6);
      }
      emitEvent('planted', { uid: b.uid, cropId: chosenId, gx: b.gx, gy: b.gy });
      emitChange();
      return 'planted';
    }
    return false;
  }

  function enqueueProduct(state, buildingUid, productId) {
    const b = state.buildings.find(function (x) { return x.uid === buildingUid; });
    const prod = EGV.DATA.PRODUCTS[productId];
    if (!b || !prod) return false;
    if (prod.unlockLevel > state.level) {
      notify('此配方將於 Lv.' + prod.unlockLevel + ' 解鎖。', 'warn');
      return false;
    }
    if (b.queue.length >= b.maxSlots) {
      notify('工坊排隊槽已滿，可點擊鎖定槽位以金幣擴充至 5 格！', 'warn');
      return false;
    }
    if (!EGV.STATE.hasIngredients(state, prod.ingredients)) {
      notify('製作原料不足，請先收割農作物或加工前置食材。', 'warn');
      return false;
    }
    EGV.STATE.consumeIngredients(state, prod.ingredients);
    b.queue.push({
      productId: productId,
      elapsed: 0,
      duration: prod.craftTime,
    });
    EGV.AUDIO.playPop();
    emitEvent('enqueued', { uid: b.uid, productId: productId });
    emitChange();
    return true;
  }

  function expandWorkshopSlot(state, buildingUid) {
    const b = state.buildings.find(function (x) { return x.uid === buildingUid; });
    if (!b || b.maxSlots >= 5) return false;
    const def = EGV.DATA.BUILDINGS[b.typeId];
    const cost = def.slotExpandCosts[b.maxSlots - 3] || 200;
    if (state.coins < cost) {
      notify('金幣不足，擴充第 ' + (b.maxSlots + 1) + ' 格需要 ' + cost + ' 金幣。', 'warn');
      return false;
    }
    state.coins -= cost;
    b.maxSlots += 1;
    EGV.AUDIO.playCoin();
    notify(def.name + ' 排隊槽已擴充至 ' + b.maxSlots + ' 格！', 'accent');
    emitChange();
    return true;
  }

  function collectWorkshopReady(state, buildingUid) {
    const b = state.buildings.find(function (x) { return x.uid === buildingUid; });
    if (!b || !b.readyItems || b.readyItems.length === 0) return 0;
    let collected = 0;
    while (b.readyItems.length > 0) {
      const pid = b.readyItems[0];
      if (!EGV.STATE.canStoreItem(state, pid, 1)) {
        notify('商品貨倉（Barn）已滿！請先出貨或以建材升級貨倉。', 'warn');
        break;
      }
      b.readyItems.shift();
      EGV.STATE.addItem(state, pid, 1);
      const prod = EGV.DATA.PRODUCTS[pid];
      if (prod) {
        state.xp += prod.xp;
        addFloating(state, b.gx + 1, b.gy + 0.4, '+1 ' + prod.name, '#3FA6A6');
      }
      collected++;
    }
    if (collected > 0) {
      EGV.AUDIO.playPop();
      if (EGV.JUICE) {
        EGV.JUICE.triggerBuildingPop(b);
        EGV.JUICE.spawnBurst(b.gx + 1, b.gy + 1, ['#66CCCC', '#D4AF37', '#FAF8F5'], 12);
        EGV.JUICE.flyIconFromGrid(b.gx + 1, b.gy + 0.5, 'barn', '#btn-open-storage', 'aqua');
      }
      checkLevelUp(state);
      emitEvent('collected', { uid: b.uid, count: collected, gx: b.gx + 1, gy: b.gy + 0.5 });
      emitChange();
    }
    return collected;
  }

  function speedupWorkshop(state, buildingUid) {
    const b = state.buildings.find(function (x) { return x.uid === buildingUid; });
    if (!b || !b.queue || b.queue.length === 0) return false;
    if (state.speedupTickets < 1) {
      notify('沙漏加速券不足，點擊散步居民氣泡有機會獲得加速券！', 'warn');
      return false;
    }
    state.speedupTickets -= 1;
    const job = b.queue.shift();
    b.readyItems.push(job.productId);
    EGV.AUDIO.playCraftDone();
    notify('已使用加速券，茶點瞬間出爐！', 'accent');
    emitChange();
    return true;
  }

  function deliverTruckOrder(state, orderId) {
    const idx = state.truckOrders.findIndex(function (o) { return o.id === orderId; });
    if (idx === -1) return false;
    const order = state.truckOrders[idx];
    if (order.cooldown > 0) return false;
    if (!EGV.STATE.hasIngredients(state, order.items)) {
      notify('訂單所需商品尚未湊齊。', 'warn');
      return false;
    }
    EGV.STATE.consumeIngredients(state, order.items);
    state.coins += order.coins;
    state.xp += order.xp;
    state.ordersCompleted += 1;
    state.truckOrders[idx] = generateTruckOrder(state);
    EGV.AUDIO.playCoin();
    addFloating(state, 5, 3.2, '+' + order.coins + ' 金幣', '#A78520');
    if (EGV.JUICE) {
      EGV.JUICE.flyIconFromGrid(4.8, 2.8, 'coin', '#stat-chip-coins', 'gold');
    }
    notify('貨車順利出貨！獲得 ' + order.coins + ' 金幣與 ' + order.xp + ' 經驗。', 'accent');
    checkLevelUp(state);
    emitEvent('order-delivered', { coins: order.coins });
    emitChange();
    return true;
  }

  function trashTruckOrder(state, orderId) {
    const order = state.truckOrders.find(function (o) { return o.id === orderId; });
    if (!order || order.cooldown > 0) return false;
    order.cooldown = 15;
    notify('已捨棄該張訂單，15 秒後將送來新居民訂單。');
    emitChange();
    return true;
  }

  function loadTrainCrate(state, crateIdx) {
    if (state.train.status !== 'arrived') return false;
    const crate = state.train.crates[crateIdx];
    if (!crate || crate.loaded) return false;
    const req = {};
    req[crate.itemId] = crate.qty;
    if (!EGV.STATE.hasIngredients(state, req)) {
      notify('該車廂貨箱所需商品尚未齊備。', 'warn');
      return false;
    }
    EGV.STATE.consumeIngredients(state, req);
    crate.loaded = true;
    const meta = EGV.DATA.getItemMeta(crate.itemId);
    const rewardCoins = Math.round(((meta && (meta.value || meta.sellPrice)) || 12) * crate.qty * 0.75);
    const rewardXp = Math.max(8, crate.qty * 5);
    state.coins += rewardCoins;
    state.xp += rewardXp;
    EGV.AUDIO.playCoin();
    notify('車廂裝箱完成！獲得 ' + rewardCoins + ' 金幣，全部裝滿即可發車運回建材。', 'accent');

    // Auto-dispatch if all 3 crates loaded
    const allLoaded = state.train.crates.every(function (c) { return c.loaded; });
    emitEvent('train-loaded', { crateIdx: crateIdx });
    if (allLoaded) {
      dispatchTrain(state);
    } else {
      checkLevelUp(state);
      emitChange();
    }
    return true;
  }

  function dispatchTrain(state) {
    if (state.train.status !== 'arrived') return false;
    state.train.status = 'away';
    state.train.timer = 35;
    state.train.progress = 1;
    state.train.pendingRewards = rollTrainMaterials();
    EGV.AUDIO.playTrainWhistle();
    notify('復古蒸汽火車鳴笛發車！預計 35 秒後滿載稀有建材返站。', 'accent');
    checkLevelUp(state);
    emitChange();
    return true;
  }

  function summonTrainNow(state) {
    if (state.train.status === 'away') {
      completeTrainReturn(state);
    } else {
      state.train.crates = generateTrainCrates(state);
      state.train.progress = 0.05;
      EGV.AUDIO.playTrainWhistle();
      notify('新班次蒸汽火車已進站！', 'accent');
      emitChange();
    }
  }

  function completeTrainReturn(state) {
    state.train.status = 'arrived';
    state.train.timer = 0;
    state.train.progress = 0.05;
    if (state.train.pendingRewards) {
      const parts = [];
      Object.keys(state.train.pendingRewards).forEach(function (m) {
        const qty = state.train.pendingRewards[m];
        if (qty > 0) {
          EGV.STATE.addItem(state, m, qty, true);
          parts.push(EGV.DATA.MATERIALS[m].name + '×' + qty);
        }
      });
      state.train.pendingRewards = null;
      notify('蒸汽火車滿載歸來！帶回：' + parts.join('、'), 'accent');
    } else {
      notify('蒸汽火車已靠站，可開始裝載 3 箱貨物！', 'accent');
    }
    state.train.crates = generateTrainCrates(state);
    EGV.AUDIO.playTrainWhistle();
    emitChange();
  }

  function loadCarnivalCrate(state, idx) {
    if (state.level < 5) {
      notify('達到 Lv.5「皇家認證·最美伯爵茶山谷」即可參與嘉年華專列大考！', 'warn');
      return false;
    }
    const c = state.carnivalCrates[idx];
    if (!c || c.loaded) return false;
    const req = {};
    req[c.itemId] = c.qty;
    if (!EGV.STATE.hasIngredients(state, req)) {
      notify('嘉年華禮箱所需的精緻茶點尚未齊備。', 'warn');
      return false;
    }
    EGV.STATE.consumeIngredients(state, req);
    c.loaded = true;
    state.xp += 60;
    EGV.AUDIO.playCoin();

    const done = state.carnivalCrates.every(function (x) { return x.loaded; });
    if (done && !state.carnivalCompleted) {
      state.carnivalCompleted = true;
      state.endlessMode = true;
      state.coins += 2000;
      state.speedupTickets += 10;
      spawnFireworks(state, 9);
      notify('年度伯爵茶嘉年華圓滿成功！榮獲皇家認證並開啟無盡自由建設模式！', 'accent');
      if (onCarnivalComplete) onCarnivalComplete();
    } else {
      notify('已裝載嘉年華禮箱：' + c.label + '！', 'accent');
    }
    emitChange();
    return true;
  }

  function upgradeStorage(state, kind) {
    const curLevel = kind === 'silo' ? state.siloLevel : state.barnLevel;
    const cost = EGV.DATA.getStorageUpgradeCost(kind, curLevel);
    if (state.coins < cost.coins) {
      notify('金幣不足，升級需要 ' + cost.coins + ' 金幣。', 'warn');
      return false;
    }
    if (!EGV.STATE.hasIngredients(state, cost.materials)) {
      notify('建材不足，請派發蒸汽火車運回紅磚、原木板與玻璃窗。', 'warn');
      return false;
    }
    state.coins -= cost.coins;
    EGV.STATE.consumeIngredients(state, cost.materials);
    if (kind === 'silo') state.siloLevel += 1;
    else state.barnLevel += 1;
    EGV.AUDIO.playPlace();
    notify((kind === 'silo' ? '農作物糧倉' : '商品貨倉') + '升級完成！容量 +25 格。', 'accent');
    emitChange();
    return true;
  }

  function unlockZone(state, zoneId) {
    const zone = EGV.DATA.EXPANSION_ZONES.find(function (z) { return z.id === zoneId; });
    if (!zone) return false;
    if (state.unlockedZones.indexOf(zoneId) !== -1) return false;
    const stats = EGV.STATE.getPopulationStats(state);
    if (stats.maxPop < zone.minPop) {
      notify('人口上限需達到 ' + zone.minPop + ' 才可開墾此地（請先興建小屋或別墅）。', 'warn');
      return false;
    }
    if (state.coins < zone.coins) {
      notify('金幣不足，驅散迷霧需要 ' + zone.coins + ' 金幣。', 'warn');
      return false;
    }
    if ((state.materials['land-deed'] || 0) < zone.deeds) {
      notify('擴地契約不足，需要 ' + zone.deeds + ' 張（由蒸汽火車運回）。', 'warn');
      return false;
    }
    state.coins -= zone.coins;
    state.materials['land-deed'] -= zone.deeds;
    state.unlockedZones.push(zoneId);
    state.xp += 45;
    EGV.AUDIO.playCraftDone();
    const zcx = (zone.minX + zone.maxX + 1) * 0.5;
    const zcy = (zone.minY + zone.maxY + 1) * 0.5;
    addFloating(state, zcx, zcy, '新地開墾完成！', '#3FA6A6');
    if (EGV.JUICE) {
      EGV.JUICE.spawnBurst(zcx, zcy, ['#7A9A82', '#D4AF37', '#F2C6CE', '#FAF8F5'], 18);
      EGV.JUICE.spawnCloudDisperse(zcx, zcy);
    }
    notify('已解鎖「' + zone.name + '」新地皮，可自由規劃擴建！', 'accent');
    checkLevelUp(state);
    emitEvent('zone-unlocked', { zoneId: zoneId });
    emitChange();
    return true;
  }

  function buyCropSeed(state, cropId) {
    const def = EGV.DATA.CROPS[cropId];
    if (!def) return false;
    if (def.unlockLevel > state.level) {
      notify(def.name + '種子將於 Lv.' + def.unlockLevel + ' 開放購買。', 'warn');
      return false;
    }
    if (EGV.STATE.isCropUnlocked(state, cropId)) {
      notify('已擁有「' + def.name + '」種子！');
      return false;
    }
    const cost = def.seedCost || 0;
    if (state.coins < cost) {
      notify('金幣不足，購買「' + def.name + '」種子需要 ' + cost + ' 金幣。', 'warn');
      return false;
    }
    state.coins -= cost;
    state.unlockedCrops = state.unlockedCrops || ['assam-tea', 'golden-wheat'];
    state.unlockedCrops.push(cropId);
    state.selectedCrop = cropId;
    EGV.AUDIO.playCoin();
    notify('已購入「' + def.name + '」種子！已自動切換為播種畫筆，可永久免費播種！', 'accent');
    emitChange();
    return true;
  }

  function placeNewBuilding(state, typeId, gx, gy, opts) {
    const def = EGV.DATA.BUILDINGS[typeId];
    if (!def) return false;
    const isDevFree = !!(opts && opts.devFree);
    if (!isDevFree) {
      if (def.vipExclusive && !(state.vip && state.vip.conservatoryUnlocked)) {
        notify('完成一次「皇家熱氣球 VIP 限時委託」即可解鎖此限定建築！', 'warn');
        return false;
      }
      if (def.unlockLevel > state.level) {
        notify('該建築將於 Lv.' + def.unlockLevel + ' 解鎖。', 'warn');
        return false;
      }
      const stats = EGV.STATE.getPopulationStats(state);
      if (typeId === 'farmland' && stats.farmCount >= stats.maxFarms) {
        notify('農田數量已達當前人口上限（' + stats.maxFarms + ' 塊），請先建造小屋提升人口！', 'warn');
        return false;
      }
      const count = EGV.STATE.getBuildingCount(state, typeId);
      if (count >= def.maxCount) {
        notify(def.name + '已達建造數量上限（' + def.maxCount + '）。', 'warn');
        return false;
      }
      const cost = EGV.STATE.getBuildingCost(state, typeId);
      if (state.coins < cost) {
        notify('金幣不足，建造 ' + def.name + ' 需要 ' + cost + ' 金幣。', 'warn');
        return false;
      }
    }
    if (!EGV.STATE.canPlaceBuilding(state, typeId, gx, gy)) {
      notify('該地塊無法放置（請選擇已解鎖且非溪流的空草地）。', 'warn');
      return false;
    }

    const cost = isDevFree ? 0 : EGV.STATE.getBuildingCost(state, typeId);
    state.coins -= cost;
    const inst = EGV.STATE.createBuildingInstance(state, typeId, gx, gy);
    state.buildings.push(inst);
    if (!isDevFree) {
      state.xp += Math.max(4, Math.round(cost * 0.06));
    }
    EGV.AUDIO.playPlace();
    if (EGV.JUICE) {
      EGV.JUICE.triggerBuildingPop(inst);
      EGV.JUICE.spawnBurst(gx + (def.size || 1) * 0.5, gy + (def.size || 1) * 0.5, ['#D4AF37', '#66CCCC', '#FAF8F5'], 14);
    }
    syncVillagers(state, def.popBonus ? { gx: gx + 1, gy: gy + 1 } : null);
    checkLevelUp(state);
    emitEvent('building-placed', { uid: inst.uid, typeId: typeId, category: def.category, gx: gx, gy: gy });
    emitChange();
    return inst;
  }

  function moveBuilding(state, uid, gx, gy) {
    const b = state.buildings.find(function (x) { return x.uid === uid; });
    if (!b) return false;
    if (!EGV.STATE.canPlaceBuilding(state, b.typeId, gx, gy, uid)) {
      notify('此處已有其他建築或為不可建造地塊。', 'warn');
      return false;
    }
    b.gx = gx;
    b.gy = gy;
    EGV.AUDIO.playPlace();
    if (EGV.JUICE) EGV.JUICE.triggerBuildingPop(b);
    emitChange();
    return true;
  }

  function rotateBuilding(state, uid) {
    const b = state.buildings.find(function (x) { return x.uid === uid; });
    if (!b) return false;
    b.flipped = !b.flipped;
    EGV.AUDIO.playPop();
    if (EGV.JUICE) EGV.JUICE.triggerBuildingPop(b);
    const def = EGV.DATA.BUILDINGS[b.typeId];
    notify((def ? def.name : '建築') + ' 已 90° 轉向（門面朝' + (b.flipped ? '右' : '左') + '）。', 'accent');
    emitChange();
    return true;
  }

  function moveBuildingsBatch(state, uids, targetGx, targetGy) {
    if (!Array.isArray(uids) || !uids.length) return false;
    const selected = state.buildings.filter(function (b) { return uids.indexOf(b.uid) !== -1; });
    if (!selected.length) return false;
    if (!EGV.STATE.canPlaceBatch(state, selected, targetGx, targetGy)) {
      notify('批次目標區域有建築阻擋或超出可建造範圍！', 'warn');
      return false;
    }
    const anchor = EGV.STATE.getBatchAnchor(selected);
    selected.forEach(function (b) {
      b.gx = targetGx + (b.gx - anchor.gx);
      b.gy = targetGy + (b.gy - anchor.gy);
      if (EGV.JUICE) EGV.JUICE.triggerBuildingPop(b);
    });
    EGV.AUDIO.playPlace();
    notify('已整批搬移 ' + selected.length + ' 項物件！', 'accent');
    emitChange();
    return true;
  }

  function removeBuilding(state, uid) {
    const idx = state.buildings.findIndex(function (x) { return x.uid === uid; });
    if (idx === -1) return false;
    const b = state.buildings[idx];
    const def = EGV.DATA.BUILDINGS[b.typeId];
    if (!def) return false;
    state.buildings.splice(idx, 1);
    const refund = Math.max(5, Math.round(def.cost * 0.5));
    state.coins += refund;
    EGV.AUDIO.playPop();
    if (EGV.JUICE) {
      EGV.JUICE.spawnBurst(b.gx + (def.size || 1) * 0.5, b.gy + (def.size || 1) * 0.5, ['#C87D65', '#D4AF37', '#FAF8F5'], 10);
    }
    syncVillagers(state);
    notify('已拆除 ' + def.name + '（退還 ' + refund + ' 金幣）。', 'accent');
    emitChange();
    return true;
  }

  function removeBuildingsBatch(state, uids) {
    if (!Array.isArray(uids) || !uids.length) return 0;
    let removed = 0;
    let totalRefund = 0;
    for (let i = state.buildings.length - 1; i >= 0; i--) {
      const b = state.buildings[i];
      if (uids.indexOf(b.uid) !== -1) {
        const def = EGV.DATA.BUILDINGS[b.typeId];
        state.buildings.splice(i, 1);
        const refund = def ? Math.max(5, Math.round(def.cost * 0.5)) : 5;
        totalRefund += refund;
        removed++;
        if (EGV.JUICE) {
          EGV.JUICE.spawnBurst(b.gx + ((def && def.size) || 1) * 0.5, b.gy + ((def && def.size) || 1) * 0.5, ['#C87D65', '#D4AF37', '#FAF8F5'], 6);
        }
      }
    }
    if (removed > 0) {
      state.coins += totalRefund;
      EGV.AUDIO.playPop();
      syncVillagers(state);
      notify('已批次拆除 ' + removed + ' 項物件（退還 ' + totalRefund + ' 金幣）。', 'accent');
      emitChange();
    }
    return removed;
  }

  function tapVillagerBubble(state, villager) {
    if (!villager || !villager.hasBubble) return false;
    villager.hasBubble = false;
    villager.visitState = 'happy';
    villager.stateTimer = 0;
    villager.happyJump = 0;

    const quotes = EGV.DATA.VILLAGER_QUOTES;
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    const stats = EGV.STATE.getPopulationStats(state);
    const giveTicket = Math.random() < 0.35;
    let rewardText = '';

    if (giveTicket) {
      state.speedupTickets += 1;
      rewardText = '+1 沙漏加速券';
      addFloating(state, villager.gx, villager.gy, '+1 加速券', '#3FA6A6');
    } else {
      const tip = 25 + Math.floor(Math.random() * 25) + Math.floor(stats.happiness * 0.4);
      state.coins += tip;
      rewardText = '+' + tip + ' 金幣小費';
      addFloating(state, villager.gx, villager.gy, '+' + tip + ' 金幣', '#A78520');
    }

    EGV.AUDIO.playCoin();
    if (EGV.JUICE && EGV.JUICE.spawnVillagerRewardFX) {
      EGV.JUICE.spawnVillagerRewardFX(villager.gx, villager.gy, giveTicket);
    }
    if (onVillagerQuote) {
      onVillagerQuote(villager.name, quote, rewardText);
    }
    emitChange();
    return true;
  }

  function checkLevelUp(state) {
    const levels = EGV.DATA.LEVELS;
    let leveled = false;
    while (state.level < levels.length) {
      const nextDef = levels[state.level]; // index == level since 1-based
      const r = nextDef.req;
      const stats = EGV.STATE.getPopulationStats(state);
      const met =
        state.xp >= r.xp &&
        state.ordersCompleted >= r.orders &&
        stats.maxPop >= r.pop &&
        stats.happiness >= r.happiness &&
        state.unlockedZones.length >= r.expansions;
      if (!met) break;

      state.level = nextDef.level;
      if (nextDef.rewards) {
        state.coins += nextDef.rewards.coins || 0;
        state.speedupTickets += nextDef.rewards.tickets || 0;
        if (nextDef.rewards.materials) {
          Object.keys(nextDef.rewards.materials).forEach(function (m) {
            EGV.STATE.addItem(state, m, nextDef.rewards.materials[m], true);
          });
        }
      }
      if (state.level === 5) {
        state.train.isCarnival = true;
      }
      leveled = true;
      spawnFireworks(state, 4);
      notify('恭喜晉升 Lv.' + nextDef.level + '「' + nextDef.title + '」！已解鎖：' + nextDef.unlocksText, 'accent');
    }
    return leveled;
  }

  function step(state, dt) {
    const weather = EGV.STATE.getCurrentWeather(state);
    const mult = state.speedMultiplier || 1;
    let dirty = false;

    // Weather cycle
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherIndex = (state.weatherIndex + 1) % EGV.DATA.WEATHER_CYCLE.length;
      const nextW = EGV.STATE.getCurrentWeather(state);
      state.weatherTimer = nextW.duration;
      if (nextW.id === 'rainy') {
        notify('山谷飄起英倫細雨，所有農作物生長加速 +20%！', 'accent');
      }
      dirty = true;
    }

    // Crops & Workshops progression
    const ftueFastUid = state.ftue && state.ftue.active ? state.ftue.fastGrowUid : null;
    const ftueWorkshopBoost = state.ftue && state.ftue.active && state.ftue.step === 1 ? 2.4 : 1;
    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i];
      if (b.typeId === 'farmland' && b.cropId) {
        const crop = EGV.DATA.CROPS[b.cropId];
        if (crop && b.growElapsed < crop.growTime) {
          const demoBoost = ftueFastUid === b.uid ? 5.2 : 1;
          b.growElapsed = Math.min(crop.growTime, b.growElapsed + dt * weather.cropBoost * mult * demoBoost);
        }
      } else if (b.queue && b.queue.length > 0) {
        const job = b.queue[0];
        job.elapsed += dt * mult * ftueWorkshopBoost;
        if (job.elapsed >= job.duration) {
          b.queue.shift();
          b.readyItems.push(job.productId);
          EGV.AUDIO.playCraftDone();
          dirty = true;
        }
      }
    }

    // Truck order refresh cooldowns
    for (let i = 0; i < state.truckOrders.length; i++) {
      const o = state.truckOrders[i];
      if (o.cooldown > 0) {
        o.cooldown -= dt * mult;
        if (o.cooldown <= 0) {
          state.truckOrders[i] = generateTruckOrder(state);
          dirty = true;
        }
      }
    }

    // Steam train animation & return countdown
    if (state.train.status === 'arrived' && state.train.progress < 1) {
      state.train.progress = Math.min(1, state.train.progress + dt * 0.55);
    } else if (state.train.status === 'away') {
      if (state.train.progress > 0) {
        state.train.progress = Math.max(0, state.train.progress - dt * 0.55);
      }
      state.train.timer -= dt * mult;
      if (state.train.timer <= 0) {
        completeTrainReturn(state);
        dirty = true;
      }
    }

    // Event-triggered Hay Day-style Doorstep Visitors (dynamic cap = loaded villager variants, zero duplicates)
    const popStats = EGV.STATE.getPopulationStats(state);
    const vInfo = getAvailableVisitorVariants(state);
    if (state.villagers.length < vInfo.maxCap) {
      visitorSpawnTimer -= dt;
      if (visitorSpawnTimer <= 0) {
        spawnDoorstepVisitor(state, null);
        // Frequency scales gently upward with town population
        const popBonus = Math.min(7, (popStats.pop || 4) * 0.25);
        visitorSpawnTimer = Math.max(7, 16 - popBonus + Math.random() * 7);
      }
    }

    for (let i = state.villagers.length - 1; i >= 0; i--) {
      const v = state.villagers[i];
      if (!v.visitState) {
        state.villagers.splice(i, 1);
        continue;
      }
      v.stateTimer = (v.stateTimer || 0) + dt;

      if (v.visitState === 'entering') {
        const dur = 0.85;
        const t = Math.min(1, v.stateTimer / dur);
        const ease = 1 - Math.pow(1 - t, 2);
        v.gx = v.doorGx + (v.standGx - v.doorGx) * ease;
        v.gy = v.doorGy + (v.standGy - v.doorGy) * ease;
        v.alpha = ease;
        v.walkCycle = (v.walkCycle || 0) + dt * 7.5;
        if (t >= 1) {
          v.visitState = 'waiting';
          v.stateTimer = 0;
          v.alpha = 1;
          v.hasBubble = true;
        }
      } else if (v.visitState === 'waiting') {
        v.alpha = 1;
        if (v.stateTimer >= (v.waitLimit || 45)) {
          v.hasBubble = false;
          v.visitState = 'leaving';
          v.stateTimer = 0;
          v.facing = -v.facing;
        }
      } else if (v.visitState === 'happy') {
        const dur = 0.62;
        const t = Math.min(1, v.stateTimer / dur);
        v.happyJump = t;
        v.alpha = 1;
        if (t >= 1) {
          v.happyJump = 0;
          v.visitState = 'leaving';
          v.stateTimer = 0;
          v.facing = -v.facing;
        }
      } else if (v.visitState === 'leaving') {
        const dur = 0.85;
        const t = Math.min(1, v.stateTimer / dur);
        const ease = t * t;
        v.gx = v.standGx + (v.doorGx - v.standGx) * ease;
        v.gy = v.standGy + (v.doorGy - v.standGy) * ease;
        v.alpha = Math.max(0, 1 - t);
        v.walkCycle = (v.walkCycle || 0) + dt * 7.5;
        if (t >= 1) {
          state.villagers.splice(i, 1);
        }
      }
    }

    // Floating texts
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      state.floatingTexts[i].age += dt;
      if (state.floatingTexts[i].age >= state.floatingTexts[i].life) {
        state.floatingTexts.splice(i, 1);
      }
    }

    // Fireworks
    for (let i = state.fireworks.length - 1; i >= 0; i--) {
      const p = state.fireworks[i];
      p.age += dt;
      if (p.age >= 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.14 * dt;
      }
      if (p.age >= p.life) {
        state.fireworks.splice(i, 1);
      }
    }

    if (dirty) emitChange();
  }

  EGV.SIM = {
    setCallbacks: setCallbacks,
    ensureOrdersAndVillagers: ensureOrdersAndVillagers,
    syncVillagers: syncVillagers,
    interactFarmland: interactFarmland,
    enqueueProduct: enqueueProduct,
    expandWorkshopSlot: expandWorkshopSlot,
    collectWorkshopReady: collectWorkshopReady,
    speedupWorkshop: speedupWorkshop,
    deliverTruckOrder: deliverTruckOrder,
    trashTruckOrder: trashTruckOrder,
    loadTrainCrate: loadTrainCrate,
    dispatchTrain: dispatchTrain,
    summonTrainNow: summonTrainNow,
    loadCarnivalCrate: loadCarnivalCrate,
    upgradeStorage: upgradeStorage,
    unlockZone: unlockZone,
    buyCropSeed: buyCropSeed,
    placeNewBuilding: placeNewBuilding,
    moveBuilding: moveBuilding,
    rotateBuilding: rotateBuilding,
    moveBuildingsBatch: moveBuildingsBatch,
    removeBuilding: removeBuilding,
    removeBuildingsBatch: removeBuildingsBatch,
    removeDecor: removeBuilding,
    tapVillagerBubble: tapVillagerBubble,
    checkLevelUp: checkLevelUp,
    spawnFireworks: spawnFireworks,
    step: step,
  };
})(window);
