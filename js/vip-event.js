(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  const VIP_GUESTS = [
    { name: '溫莎皇家品茶師 · 菲利普勳爵', greeting: '聽聞山谷茶香遠播倫敦，若能在氣球起航前備妥這批珍品茶點，皇家雙倍賞金與玻璃花房圖紙雙手奉上！' },
    { name: '倫敦植物園特使 · 維多利亞女爵', greeting: '山谷微風令人陶醉！請為皇家晚宴準備這份精選伯爵茶禮，我願以雙倍金幣與花房秘方答謝！' },
    { name: '愛丁堡茶商會長 · 亞歷山大爵士', greeting: '我的熱氣球只在此停留片刻，快端出您最自豪的手作茶點吧！' },
  ];

  function createInitialVipState() {
    return {
      active: false,
      cooldown: 65, // First balloon arrives ~65s into play (or anytime via Dev)
      timeLeft: 0,
      guestName: '',
      greeting: '',
      items: {},
      rewardCoins: 0,
      rewardTickets: 2,
      completedCount: 0,
      conservatoryUnlocked: false,
    };
  }

  function buildOrder(state) {
    const D = EGV.DATA;
    const builtWorkshops = {};
    state.buildings.forEach(function (b) {
      builtWorkshops[b.typeId] = true;
    });
    const prodPool = Object.keys(D.PRODUCTS).filter(function (pid) {
      const p = D.PRODUCTS[pid];
      return p.unlockLevel <= state.level && builtWorkshops[p.workshop];
    });
    const cropPool = Object.keys(D.CROPS).filter(function (cid) {
      return D.CROPS[cid].unlockLevel <= state.level;
    });

    const items = {};
    let baseVal = 0;

    if (prodPool.length > 0) {
      const p1 = prodPool[Math.floor(Math.random() * prodPool.length)];
      items[p1] = 1 + (state.level >= 3 ? 1 : 0);
      baseVal += (D.PRODUCTS[p1].value || 40) * items[p1];
    }
    const c1 = cropPool[Math.floor(Math.random() * cropPool.length)] || 'assam-tea';
    if (!items[c1]) {
      items[c1] = 3;
      baseVal += (D.CROPS[c1].sellPrice || 8) * 3;
    }

    const guest = VIP_GUESTS[Math.floor(Math.random() * VIP_GUESTS.length)];
    return {
      guestName: guest.name,
      greeting: guest.greeting,
      items: items,
      rewardCoins: Math.max(180, Math.round(baseVal * 2.2)),
      rewardTickets: 2,
    };
  }

  function summonNow(state) {
    if (!state.vip) state.vip = createInitialVipState();
    const order = buildOrder(state);
    state.vip.active = true;
    state.vip.timeLeft = 180;
    state.vip.cooldown = 0;
    state.vip.guestName = order.guestName;
    state.vip.greeting = order.greeting;
    state.vip.items = order.items;
    state.vip.rewardCoins = order.rewardCoins;
    state.vip.rewardTickets = order.rewardTickets;

    EGV.AUDIO.playCraftDone();
    if (!EGV.SPLASH || !EGV.SPLASH.isActive()) {
      EGV.UI.showToast('皇家伯爵茶熱氣球降臨山谷西側！限時完成可獲雙倍金幣與限定花房！', 'accent');
    }
    EGV.UI.updateHud();
  }

  function fulfill(state) {
    if (!state.vip || !state.vip.active) return false;
    if (!EGV.STATE.hasIngredients(state, state.vip.items)) {
      EGV.UI.showToast('VIP 限時委託所需茶點尚未齊備，可點擊缺料查看來源！', 'warn');
      return false;
    }
    EGV.STATE.consumeIngredients(state, state.vip.items);
    const coins = state.vip.rewardCoins;
    const tickets = state.vip.rewardTickets || 2;
    state.coins += coins;
    state.speedupTickets += tickets;
    state.xp += 65;
    state.ordersCompleted += 1;
    state.vip.completedCount = (state.vip.completedCount || 0) + 1;

    let unlockedMsg = '';
    if (!state.vip.conservatoryUnlocked) {
      state.vip.conservatoryUnlocked = true;
      unlockedMsg = '並解鎖限定建築「維多利亞玻璃花房」！';
    }

    state.vip.active = false;
    state.vip.timeLeft = 0;
    state.vip.cooldown = 165;

    EGV.AUDIO.playFirework();
    EGV.SIM.spawnFireworks(state, 4);
    if (EGV.JUICE) {
      EGV.JUICE.flyIconFromGrid(2.6, 7.2, 'coin', '#stat-chip-coins', 'gold');
      EGV.JUICE.flyIconFromGrid(2.8, 7.6, 'ticket', '#hud-tickets', 'aqua');
    }
    EGV.UI.showToast('皇家 VIP 委託達成！獲得雙倍賞金 +' + coins + ' 金幣、+' + tickets + ' 加速券' + unlockedMsg, 'accent');
    EGV.SIM.checkLevelUp(state);
    EGV.STORAGE.save(state);
    EGV.UI.updateHud();
    return true;
  }

  function step(state, dt) {
    if (!state.vip) state.vip = createInitialVipState();
    const mult = state.speedMultiplier || 1;

    if (state.vip.active) {
      state.vip.timeLeft -= dt;
      if (state.vip.timeLeft <= 0) {
        state.vip.active = false;
        state.vip.timeLeft = 0;
        state.vip.cooldown = 160;
        if (!EGV.SPLASH || !EGV.SPLASH.isActive()) {
          EGV.UI.showToast('皇家熱氣球已啟程離站，稍後將會再度造訪伯爵茶山谷！');
        }
        EGV.UI.updateHud();
      }
    } else if (!EGV.SPLASH || !EGV.SPLASH.isActive()) {
      state.vip.cooldown -= dt * Math.min(mult, 4);
      if (state.vip.cooldown <= 0) {
        summonNow(state);
      }
    }
  }

  EGV.VIP = {
    createInitialVipState: createInitialVipState,
    summonNow: summonNow,
    fulfill: fulfill,
    step: step,
  };
})(window);
