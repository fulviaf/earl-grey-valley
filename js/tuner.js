/* =========================================================================
   伯爵茶山谷 — 🎛️ 視覺微調器（Live Visual Tuner）
   僅供 Dev / Debug 面板開啟；支援 60fps 即時預覽、localStorage 草稿暫存、
   Chrome/Edge File System Access API 直接覆寫檔案（不支援時自動降級下載）。
   ========================================================================= */
(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});
  const JS_DRAFT_KEY = 'earl_grey_valley_tuning_draft_v1';
  const CSS_DRAFT_KEY = 'earl_grey_valley_css_tuning_draft_v1';

  const CSS_DEFAULTS = {
    '--egv-avatar-w': { val: 160, unit: 'px', label: '桌面頭像寬度', min: 80, max: 180, step: 1, group: 'Profile 頭像框' },
    '--egv-avatar-h': { val: 160, unit: 'px', label: '桌面頭像高度', min: 80, max: 180, step: 1, group: 'Profile 頭像框' },
    '--egv-avatar-w-m': { val: 140, unit: 'px', label: '手機頭像寬度', min: 72, max: 160, step: 1, group: 'Profile 頭像框' },
    '--egv-avatar-h-m': { val: 140, unit: 'px', label: '手機頭像高度', min: 72, max: 160, step: 1, group: 'Profile 頭像框' },

    '--egv-ribbon-top': { val: 7.5, unit: '%', label: '村名絲帶 Top', min: -4, max: 16, step: 0.5, group: '村名弧形絲帶' },
    '--egv-ribbon-font': { val: 15.5, unit: 'px', label: '桌面村名字級', min: 10, max: 24, step: 0.5, group: '村名弧形絲帶' },
    '--egv-ribbon-font-m': { val: 15.5, unit: 'px', label: '手機村名字級', min: 10, max: 22, step: 0.5, group: '村名弧形絲帶' },

    '--egv-lv-left': { val: 76.7, unit: '%', label: 'Lv 印章 Left', min: 65, max: 90, step: 0.2, group: 'Lv. 花瓣印章' },
    '--egv-lv-top': { val: 73.5, unit: '%', label: 'Lv 印章 Top', min: 60, max: 88, step: 0.2, group: 'Lv. 花瓣印章' },
    '--egv-lv-font': { val: 11.5, unit: 'px', label: '桌面 Lv 字級', min: 7, max: 16, step: 0.5, group: 'Lv. 花瓣印章' },
    '--egv-lv-font-m': { val: 10, unit: 'px', label: '手機 Lv 字級', min: 7, max: 15, step: 0.5, group: 'Lv. 花瓣印章' },

    '--egv-xp-w': { val: 184, unit: 'px', label: '桌面經驗條寬度', min: 110, max: 260, step: 2, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-h': { val: 17, unit: 'px', label: '經驗條內軌高度', min: 11, max: 24, step: 1, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-ml': { val: -24, unit: 'px', label: '桌面藏入左距', min: -46, max: 10, step: 1, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-pt': { val: 25, unit: 'px', label: '桌面經驗條 Top', min: 6, max: 56, step: 1, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-w-m': { val: 142, unit: 'px', label: '手機經驗條寬度', min: 90, max: 200, step: 2, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-ml-m': { val: -20, unit: 'px', label: '手機藏入左距', min: -40, max: 8, step: 1, group: 'LV 經驗條（XP Bar）' },
    '--egv-xp-pt-m': { val: 20, unit: 'px', label: '手機經驗條 Top', min: 4, max: 48, step: 1, group: 'LV 經驗條（XP Bar）' },

    '--egv-round-size': { val: 36, unit: 'px', label: '桌面音設鈕大小', min: 26, max: 52, step: 1, group: '聲音 & 設定小圓鈕' },
    '--egv-round-pl': { val: 28, unit: 'px', label: '音設鈕左距', min: 6, max: 60, step: 1, group: '聲音 & 設定小圓鈕' },
    '--egv-round-gap': { val: 8, unit: 'px', label: '音設鈕間距', min: 2, max: 20, step: 1, group: '聲音 & 設定小圓鈕' },
    '--egv-round-size-m': { val: 33, unit: 'px', label: '手機音設鈕大小', min: 24, max: 46, step: 1, group: '聲音 & 設定小圓鈕' },

    '--egv-stats-top': { val: 13, unit: 'px', label: '桌面資源條 Top', min: 4, max: 40, step: 1, group: '頂部資源狀態條' },
    '--egv-stats-h': { val: 44, unit: 'px', label: '桌面資源條高度', min: 34, max: 60, step: 1, group: '頂部資源狀態條' },
    '--egv-stats-icon': { val: 22, unit: 'px', label: '資源圖示大小', min: 16, max: 30, step: 1, group: '頂部資源狀態條' },
    '--egv-stats-font': { val: 13, unit: 'px', label: '資源數字字級', min: 10, max: 18, step: 0.5, group: '頂部資源狀態條' },
    '--egv-mres-w': { val: 88, unit: 'px', label: '手機膠囊寬度', min: 68, max: 130, step: 2, group: '頂部資源狀態條' },
    '--egv-mres-h': { val: 29, unit: 'px', label: '手機膠囊高度', min: 22, max: 40, step: 1, group: '頂部資源狀態條' },
    '--egv-mres-gap': { val: 7, unit: 'px', label: '手機膠囊間距', min: 2, max: 16, step: 1, group: '頂部資源狀態條' },

    '--egv-compass-size': { val: 58, unit: 'px', label: '桌面目標圓章', min: 40, max: 76, step: 1, group: '目標指南針與目標卡' },
    '--egv-compass-bot': { val: 84, unit: 'px', label: '桌面離底距離', min: 56, max: 140, step: 2, group: '目標指南針與目標卡' },
    '--egv-compass-size-m': { val: 52, unit: 'px', label: '手機目標圓章', min: 38, max: 68, step: 1, group: '目標指南針與目標卡' },
    '--egv-compass-bot-m': { val: 86, unit: 'px', label: '手機離底距離', min: 60, max: 140, step: 2, group: '目標指南針與目標卡' },
    '--egv-obj-maxw': { val: 290, unit: 'px', label: '目標卡最大寬度', min: 180, max: 380, step: 4, group: '目標指南針與目標卡' },

    '--egv-banner-top': { val: 76, unit: 'px', label: '桌面限時區 Top', min: 44, max: 160, step: 2, group: '中上限時文字區（心聲／提示）' },
    '--egv-banner-top-m': { val: 126, unit: 'px', label: '手機限時區 Top', min: 80, max: 220, step: 2, group: '中上限時文字區（心聲／提示）' },
    '--egv-banner-maxw': { val: 560, unit: 'px', label: '限時區最大寬度', min: 300, max: 760, step: 10, group: '中上限時文字區（心聲／提示）' },

    '--egv-badges-top': { val: 174, unit: 'px', label: '桌面 VIP 徽章 Top', min: 100, max: 280, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-badges-top-m': { val: 280, unit: 'px', label: '手機 VIP 徽章 Top', min: 140, max: 320, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-ftue-top': { val: 156, unit: 'px', label: '桌面教學框 Top', min: 100, max: 260, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-ftue-top-m': { val: 164, unit: 'px', label: '手機教學框 Top', min: 110, max: 260, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-skip-top': { val: 14, unit: 'px', label: '桌面 Skip Top', min: 6, max: 100, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-skip-top-m': { val: 122, unit: 'px', label: '手機 Skip Top', min: 80, max: 200, step: 2, group: '徽章／教學／底部 Dock' },
    '--egv-dock-size': { val: 56, unit: 'px', label: '桌面 Dock 尺寸', min: 44, max: 72, step: 1, group: '徽章／教學／底部 Dock' },
    '--egv-dock-gap': { val: 9, unit: 'px', label: '桌面 Dock 間距', min: 4, max: 18, step: 1, group: '徽章／教學／底部 Dock' },
    '--egv-dock-size-m': { val: 55, unit: 'px', label: '手機 Dock 尺寸', min: 36, max: 66, step: 1, group: '徽章／教學／底部 Dock' },
    '--egv-dock-gap-m': { val: 12, unit: 'px', label: '手機 Dock 間距', min: 2, max: 16, step: 1, group: '徽章／教學／底部 Dock' },
  };

  const JS_TABS = {
    railway: [
      { title: '山丘火車隧道（Tunnel）', items: [
        { g: 'tunnel', k: 'exitGx', label: '洞口 X 格位', min: -2.0, max: 2.0, step: 0.02 },
        { g: 'tunnel', k: 'scale', label: '整體縮放倍數', min: 2.8, max: 6.0, step: 0.04 },
        { g: 'tunnel', k: 'anchorX', label: '錨點 X', min: 0.40, max: 0.95, step: 0.005 },
        { g: 'tunnel', k: 'anchorY', label: '錨點 Y', min: 0.45, max: 0.95, step: 0.005 },
        { g: 'tunnel', k: 'clipLeftX', label: 'Clip 左拱腳 X', min: 0.45, max: 0.65, step: 0.004 },
        { g: 'tunnel', k: 'clipCrownX', label: 'Clip 拱頂 X', min: 0.55, max: 0.72, step: 0.004 },
        { g: 'tunnel', k: 'clipCrownY', label: 'Clip 拱頂 Y', min: 0.30, max: 0.55, step: 0.004 },
      ]},
      { title: '跨溪鐵路石橋（Bridge）', items: [
        { g: 'bridge', k: 'centerOffsetGx', label: '沿軌偏移 gx', min: -0.60, max: 0.60, step: 0.01 },
        { g: 'bridge', k: 'width', label: '橋身寬度', min: 70, max: 140, step: 1 },
        { g: 'bridge', k: 'scaleY', label: '垂直斜率 scaleY', min: 0.80, max: 1.10, step: 0.002 },
        { g: 'bridge', k: 'anchorX', label: '錨點 X', min: 0.25, max: 0.65, step: 0.005 },
        { g: 'bridge', k: 'anchorY', label: '錨點 Y', min: 0.25, max: 0.65, step: 0.005 },
      ]},
      { title: '3D 矮石碎石路基（Rail Bed）', items: [
        { g: 'railBed', k: 'width', label: '路基寬度', min: 65, max: 135, step: 1 },
        { g: 'railBed', k: 'scaleY', label: '垂直斜率 scaleY', min: 0.78, max: 1.08, step: 0.002 },
        { g: 'railBed', k: 'stepGx', label: '平鋪節距 step', min: 1.20, max: 2.30, step: 0.005 },
        { g: 'railBed', k: 'anchorX', label: '錨點 X', min: 0.25, max: 0.65, step: 0.005 },
        { g: 'railBed', k: 'anchorY', label: '錨點 Y', min: 0.25, max: 0.65, step: 0.005 },
      ]},
      { title: '木枕與雙鋼軌（Rails & Ties）', items: [
        { g: 'rails', k: 'trackY', label: '路軌位置 trackY', min: 1.90, max: 2.95, step: 0.01 },
        { g: 'rails', k: 'minGx', label: '洞口起點 minGx', min: -1.80, max: 0.60, step: 0.02 },
        { g: 'rails', k: 'gauge', label: '雙鋼軌軌距', min: 0.06, max: 0.22, step: 0.005 },
        { g: 'rails', k: 'railWidth', label: '鋼軌粗幼', min: 1.0, max: 3.5, step: 0.1 },
        { g: 'rails', k: 'tieHalfLen', label: '木枕半長', min: 0.10, max: 0.36, step: 0.01 },
        { g: 'rails', k: 'tieStep', label: '木枕間距', min: 0.20, max: 0.60, step: 0.01 },
        { g: 'rails', k: 'tieWidth', label: '木枕粗幼', min: 1.2, max: 4.0, step: 0.1 },
      ]},
      { title: '蒸汽火車與兩座固定車站', items: [
        { g: 'train', k: 'stopGx', label: '列車停站 gx', min: 4.0, max: 13.0, step: 0.05 },
        { g: 'train', k: 'locoW', label: '火車頭寬度', min: 55, max: 100, step: 0.5 },
        { g: 'train', k: 'carW', label: '車廂寬度', min: 48, max: 90, step: 0.5 },
        { g: 'train', k: 'gap1', label: '車頭-車廂距', min: 1.20, max: 2.40, step: 0.02 },
        { g: 'train', k: 'gapN', label: '車廂間距', min: 1.10, max: 2.10, step: 0.02 },
        { g: 'train', k: 'railOffX', label: '車輪水平偏移', min: -8, max: 6, step: 0.2 },
        { g: 'train', k: 'railOffY', label: '車輪垂直偏移', min: -5, max: 6, step: 0.2 },
        { g: 'stations', k: 'stationGx', label: '火車站 gx', min: 4.5, max: 12.0, step: 0.05 },
        { g: 'stations', k: 'stationGy', label: '火車站 gy', min: 0.2, max: 2.4, step: 0.02 },
        { g: 'stations', k: 'stationScale', label: '火車站縮放', min: 0.75, max: 1.35, step: 0.01 },
        { g: 'stations', k: 'truckGx', label: '貨車站 gx', min: 8.5, max: 15.5, step: 0.05 },
        { g: 'stations', k: 'truckGy', label: '貨車站 gy', min: 0.0, max: 2.2, step: 0.02 },
        { g: 'stations', k: 'truckScale', label: '貨車站縮放', min: 0.75, max: 1.35, step: 0.01 },
      ]},
      { title: '溪流行人石橋（Footbridge）', items: [
        { g: 'footbridge', k: 'widthScale', label: '行人橋縮放', min: 0.70, max: 1.40, step: 0.01 },
        { g: 'footbridge', k: 'offX', label: '水平偏移 X', min: -24, max: 24, step: 0.5 },
        { g: 'footbridge', k: 'offY', label: '垂直偏移 Y', min: -24, max: 24, step: 0.5 },
      ]},
    ],
    buildings: [
      { title: '建築煙囪出煙點（0~1 比例）', items: [
        { g: 'chimneys', k: 'trainStationX', label: '火車站 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'trainStationY', label: '火車站 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'truckDepotX', label: '貨車站 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'truckDepotY', label: '貨車站 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'watermillX', label: '水車磨坊 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'watermillY', label: '水車磨坊 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'teaWorkshopX', label: '茶葉工坊 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'teaWorkshopY', label: '茶葉工坊 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'cornerBakeryX', label: '烘焙屋 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'cornerBakeryY', label: '烘焙屋 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'redBrickCottageX', label: '紅磚小屋 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'redBrickCottageY', label: '紅磚小屋 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'lakesideVillaX', label: '湖畔別墅 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'lakesideVillaY', label: '湖畔別墅 Y', min: 0.0, max: 0.4, step: 0.005 },
        { g: 'chimneys', k: 'chocolatierX', label: '甜品屋 X', min: 0.1, max: 0.9, step: 0.005 },
        { g: 'chimneys', k: 'chocolatierY', label: '甜品屋 Y', min: 0.0, max: 0.4, step: 0.005 },
      ]},
      { title: '英倫鐘樓時分針（Clock Tower）', items: [
        { g: 'clock', k: 'x', label: '鐘面中心 X', min: 0.25, max: 0.60, step: 0.004 },
        { g: 'clock', k: 'y', label: '鐘面中心 Y', min: 0.25, max: 0.60, step: 0.004 },
        { g: 'clock', k: 'handScale', label: '指針長度倍數', min: 0.5, max: 1.6, step: 0.05 },
      ]},
    ],
    villagers: [
      { title: '3D 小鎮居民與心聲氣泡', items: [
        { g: 'villagers', k: 'height', label: '居民高度', min: 14, max: 36, step: 0.5 },
        { g: 'villagers', k: 'bubbleSize', label: '心聲氣泡大小', min: 14, max: 36, step: 0.5 },
        { g: 'villagers', k: 'bubbleOffY', label: '氣泡離帽高度', min: 4, max: 22, step: 0.5 },
      ]},
      { title: '工坊氣泡 & 農作物熟成氣泡', items: [
        { g: 'bubbles', k: 'workshopIdleSize', label: '工坊閒置茶壺', min: 18, max: 48, step: 1 },
        { g: 'bubbles', k: 'workshopIdleOffY', label: '閒置茶壺高度', min: 65, max: 145, step: 2 },
        { g: 'bubbles', k: 'workshopReadyOffY', label: '熟成氣泡高度', min: 60, max: 140, step: 2 },
        { g: 'bubbles', k: 'cropBubbleSize', label: '農作物氣泡半徑', min: 6, max: 16, step: 0.2 },
        { g: 'bubbles', k: 'cropBubbleOffY', label: '農作物氣泡高度', min: 0, max: 28, step: 0.5 },
      ]},
      { title: '車站／貨車／VIP 實木名牌', items: [
        { g: 'tags', k: 'scale', label: '名牌整體縮放', min: 0.65, max: 1.45, step: 0.02 },
        { g: 'tags', k: 'trainTagOffY', label: '火車站名牌高度', min: 65, max: 155, step: 2 },
        { g: 'tags', k: 'truckTagOffY', label: '貨車站名牌高度', min: 55, max: 135, step: 2 },
      ]},
      { title: 'VIP 熱氣球 & 鏡頭縮放範圍', items: [
        { g: 'vip', k: 'gx', label: '熱氣球 X 格位', min: -1, max: 8, step: 0.1 },
        { g: 'vip', k: 'gy', label: '熱氣球 Y 格位', min: 4, max: 14, step: 0.1 },
        { g: 'vip', k: 'height', label: '熱氣球高度', min: 70, max: 165, step: 2 },
        { g: 'camera', k: 'minZoom', label: '最遠縮放 minZoom', min: 0.75, max: 1.60, step: 0.02 },
        { g: 'camera', k: 'maxZoom', label: '最近縮放 maxZoom', min: 1.70, max: 2.80, step: 0.05 },
      ]},
    ],
  };

  let panelEl = null;
  let bodyEl = null;
  let activeTab = 'railway';
  let previewBannerOn = false;
  let previewObjOn = false;
  const cssLive = {};

  function loadCssDraft() {
    const cs = global.getComputedStyle ? global.getComputedStyle(document.documentElement) : null;
    Object.keys(CSS_DEFAULTS).forEach(function (k) {
      let base = CSS_DEFAULTS[k].val;
      if (cs) {
        const rawCss = cs.getPropertyValue(k).trim();
        const parsedCss = parseFloat(rawCss);
        if (!isNaN(parsedCss)) base = parsedCss;
      }
      CSS_DEFAULTS[k].val = base;
      cssLive[k] = base;
    });
    try {
      const raw = global.localStorage && global.localStorage.getItem(CSS_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        Object.keys(cssLive).forEach(function (k) {
          if (typeof parsed[k] === 'number' && !isNaN(parsed[k])) {
            cssLive[k] = parsed[k];
            applyCssVar(k, parsed[k]);
          }
        });
      }
    } catch (e) {
      // ignore
    }
  }

  function setBannerPreview(on) {
    previewBannerOn = on;
    const vCard = document.getElementById('villager-card');
    const vName = document.getElementById('villager-card-name');
    const vRew = document.getElementById('villager-card-reward');
    const vQuote = document.getElementById('villager-card-quote');
    const stack = document.getElementById('toast-stack');
    const existing = document.getElementById('tuner-preview-toast');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    if (on) {
      if (vCard) {
        if (vName) vName.textContent = '茶園居民 的山谷心聲（預覽）';
        if (vRew) vRew.textContent = '+15 金幣';
        if (vQuote) vQuote.textContent = '「今天伯爵茶山谷的細雨特別溫柔，紅茶葉一定會長得很飽滿！」';
        vCard.classList.remove('hidden');
      }
      if (stack) {
        const t = document.createElement('div');
        t.id = 'tuner-preview-toast';
        t.className = 'toast-item accent';
        t.textContent = '🌧️ 山谷細雨滋潤中：農作物生長加速 +20%（限時文字預覽）';
        stack.appendChild(t);
      }
    } else {
      if (vCard) vCard.classList.add('hidden');
    }
  }

  function setObjectivePreview(on) {
    previewObjOn = on;
    const tracker = document.getElementById('objective-tracker');
    if (tracker) {
      if (on) {
        tracker.classList.remove('hidden');
        tracker.classList.remove('collapsed');
      } else if (global.innerWidth < 768) {
        tracker.classList.add('collapsed');
      }
    }
  }

  function applyCssVar(varName, numVal) {
    const def = CSS_DEFAULTS[varName];
    if (!def) return;
    cssLive[varName] = numVal;
    document.documentElement.style.setProperty(varName, numVal + def.unit);
  }

  function saveDrafts() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(JS_DRAFT_KEY, JSON.stringify(global.EGV_TUNING || {}));
        global.localStorage.setItem(CSS_DRAFT_KEY, JSON.stringify(cssLive));
      }
    } catch (e) {
      // ignore
    }
  }

  function buildJsFileContent() {
    const t = global.EGV_TUNING || {};
    const body = JSON.stringify(t, null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');
    return (
      '/* =========================================================================\n' +
      '   伯爵茶山谷（Earl Grey Valley）— 即時視覺微調參數（Live Visual Tuning）\n' +
      '   由「🎛️ 視覺微調器」儲存產生，100% 純靜態與 file:// 相容。\n' +
      '   ========================================================================= */\n' +
      '(function (global) {\n' +
      '  \'use strict\';\n\n' +
      '  var DEFAULTS = ' + body + ';\n\n' +
      '  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }\n' +
      '  var live = deepClone(DEFAULTS);\n' +
      '  try {\n' +
      '    var raw = global.localStorage && global.localStorage.getItem(\'' + JS_DRAFT_KEY + '\');\n' +
      '    if (raw) {\n' +
      '      var draft = JSON.parse(raw);\n' +
      '      if (draft && typeof draft === \'object\') {\n' +
      '        Object.keys(live).forEach(function (group) {\n' +
      '          if (draft[group] && typeof draft[group] === \'object\') {\n' +
      '            Object.keys(live[group]).forEach(function (k) {\n' +
      '              var v = draft[group][k];\n' +
      '              if (typeof live[group][k] === \'string\' && typeof v === \'string\') {\n' +
      '                live[group][k] = v;\n' +
      '              } else if (typeof v === \'number\' && !isNaN(v)) {\n' +
      '                live[group][k] = v;\n' +
      '              }\n' +
      '            });\n' +
      '          }\n' +
      '        });\n' +
      '      }\n' +
      '    }\n' +
      '  } catch (e) {}\n\n' +
      '  global.EGV_TUNING_DEFAULTS = DEFAULTS;\n' +
      '  global.EGV_TUNING = live;\n' +
      '})(window);\n'
    );
  }

  function buildCssFileContent() {
    let out =
      '/* =========================================================================\n' +
      '   伯爵茶山谷（Earl Grey Valley）— UI／HUD 即時微調變數（CSS Tuning）\n' +
      '   由「🎛️ 視覺微調器」儲存產生，100% 純靜態與 file:// 相容。\n' +
      '   ========================================================================= */\n' +
      ':root {\n';
    let lastGroup = '';
    Object.keys(CSS_DEFAULTS).forEach(function (k) {
      const d = CSS_DEFAULTS[k];
      if (d.group !== lastGroup) {
        if (lastGroup) out += '\n';
        out += '  /* ' + d.group + ' */\n';
        lastGroup = d.group;
      }
      out += '  ' + k + ': ' + cssLive[k] + d.unit + ';\n';
    });
    out += '}\n';
    return out;
  }

  async function saveTextFile(suggestedName, mimeType, ext, content, onSuccessMsg) {
    if (typeof global.showSaveFilePicker === 'function') {
      try {
        const handle = await global.showSaveFilePicker({
          suggestedName: suggestedName,
          types: [{ description: suggestedName, accept: { [mimeType]: [ext] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        if (EGV.UI && EGV.UI.showToast) EGV.UI.showToast(onSuccessMsg, 'accent');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    // Graceful fallback: trigger file download
    const blob = new Blob([content], { type: mimeType + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    if (EGV.UI && EGV.UI.showToast) EGV.UI.showToast('已下載 ' + suggestedName + '，請覆蓋回專案資料夾', 'accent');
  }

  function renderBody() {
    if (!bodyEl) return;
    bodyEl.innerHTML = '';

    if (activeTab === 'audio') {
      const live = global.EGV_TUNING || {};
      if (!live.audio) live.audio = {};
      const defs = (global.EGV_TUNING_DEFAULTS && global.EGV_TUNING_DEFAULTS.audio) || {};

      const gtVol = document.createElement('div');
      gtVol.className = 'tuner-group-title';
      gtVol.textContent = '音量控制（即時生效）';
      bodyEl.appendChild(gtVol);

      bodyEl.appendChild(createControlRow('背景音樂音量', live.audio.bgmVolume != null ? live.audio.bgmVolume : 0.6, 0, 1, 0.05, defs.bgmVolume != null ? defs.bgmVolume : 0.6, function (v) {
        live.audio.bgmVolume = v;
        if (EGV.AUDIO && EGV.AUDIO.applyTuning) EGV.AUDIO.applyTuning();
        saveDrafts();
      }));
      bodyEl.appendChild(createControlRow('互動音效音量', live.audio.sfxVolume != null ? live.audio.sfxVolume : 0.85, 0, 1, 0.05, defs.sfxVolume != null ? defs.sfxVolume : 0.85, function (v) {
        live.audio.sfxVolume = v;
        if (EGV.AUDIO && EGV.AUDIO.applyTuning) EGV.AUDIO.applyTuning();
        saveDrafts();
      }));

      const gtSrc = document.createElement('div');
      gtSrc.className = 'tuner-group-title';
      gtSrc.textContent = '自訂音檔（留空＝內置英倫八音盒；建議放 ./assets/audio/）';
      bodyEl.appendChild(gtSrc);

      const slots = [
        { k: 'bgmUrl', label: '背景音樂 BGM', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO && EGV.AUDIO.applyTuning) EGV.AUDIO.applyTuning(); } },
        { k: 'sfxHarvestUrl', label: '收割作物音效', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playHarvest(); } },
        { k: 'sfxCoinUrl', label: '金幣叮噹音效', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playCoin(); } },
        { k: 'sfxPopUrl', label: '按鈕／播種音效', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playPop(); } },
        { k: 'sfxPlaceUrl', label: '建築放置音效', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playPlace(); } },
        { k: 'sfxCraftUrl', label: '工坊完成音效', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playCraftDone(); } },
        { k: 'sfxTrainUrl', label: '蒸汽火車汽笛', test: function () { if (EGV.AUDIO && !EGV.AUDIO.isEnabled()) EGV.AUDIO.toggle(); if (EGV.AUDIO) EGV.AUDIO.playTrainWhistle(); } },
      ];

      slots.forEach(function (sl) {
        const wrap = document.createElement('div');
        wrap.className = 'tuner-audio-row';

        const lbl = document.createElement('div');
        lbl.className = 'tuner-audio-label';
        lbl.textContent = sl.label;

        const controls = document.createElement('div');
        controls.className = 'tuner-audio-controls';

        const txt = document.createElement('input');
        txt.type = 'text';
        txt.className = 'tuner-text';
        txt.placeholder = './assets/audio/...（留空用預設）';
        txt.value = live.audio[sl.k] || '';
        txt.addEventListener('change', function () {
          live.audio[sl.k] = txt.value.trim();
          if (EGV.AUDIO && EGV.AUDIO.setPreviewBlob) EGV.AUDIO.setPreviewBlob(sl.k, '');
          if (EGV.AUDIO && EGV.AUDIO.applyTuning) EGV.AUDIO.applyTuning();
          saveDrafts();
        });

        const fileInp = document.createElement('input');
        fileInp.type = 'file';
        fileInp.accept = 'audio/*';
        fileInp.style.display = 'none';
        fileInp.addEventListener('change', function () {
          const f = fileInp.files && fileInp.files[0];
          if (!f) return;
          const relPath = './assets/audio/' + f.name.toLowerCase().replace(/\s+/g, '-');
          txt.value = relPath;
          live.audio[sl.k] = relPath;
          if (EGV.AUDIO && EGV.AUDIO.setPreviewBlob) {
            EGV.AUDIO.setPreviewBlob(sl.k, URL.createObjectURL(f));
          }
          saveDrafts();
          sl.test();
        });

        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'tuner-mini-btn';
        pickBtn.textContent = '選檔';
        pickBtn.title = '挑選本機 MP3/WAV/OGG 即時試播';
        pickBtn.addEventListener('click', function () { fileInp.click(); });

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'tuner-mini-btn';
        playBtn.textContent = '▶';
        playBtn.title = '試播';
        playBtn.addEventListener('click', sl.test);

        const rstBtn = document.createElement('button');
        rstBtn.type = 'button';
        rstBtn.className = 'tuner-reset-one';
        rstBtn.textContent = '↺';
        rstBtn.title = '還原預設八音盒';
        rstBtn.addEventListener('click', function () {
          txt.value = '';
          live.audio[sl.k] = '';
          if (EGV.AUDIO && EGV.AUDIO.setPreviewBlob) EGV.AUDIO.setPreviewBlob(sl.k, '');
          if (EGV.AUDIO && EGV.AUDIO.applyTuning) EGV.AUDIO.applyTuning();
          saveDrafts();
        });

        controls.appendChild(txt);
        controls.appendChild(fileInp);
        controls.appendChild(pickBtn);
        controls.appendChild(playBtn);
        controls.appendChild(rstBtn);
        wrap.appendChild(lbl);
        wrap.appendChild(controls);
        bodyEl.appendChild(wrap);
      });
      return;
    }

    if (activeTab === 'ui') {
      const bar = document.createElement('div');
      bar.className = 'tuner-preview-bar';

      const btnBan = document.createElement('button');
      btnBan.type = 'button';
      btnBan.className = 'tuner-preview-btn' + (previewBannerOn ? ' active' : '');
      btnBan.textContent = previewBannerOn ? '👁️ 關閉限時文字預覽' : '👁️ 預覽限時文字／心聲';
      btnBan.addEventListener('click', function () {
        setBannerPreview(!previewBannerOn);
        renderBody();
      });

      const btnObj = document.createElement('button');
      btnObj.type = 'button';
      btnObj.className = 'tuner-preview-btn' + (previewObjOn ? ' active' : '');
      btnObj.textContent = previewObjOn ? '👁️ 收合目標卡預覽' : '👁️ 展開目標卡預覽';
      btnObj.addEventListener('click', function () {
        setObjectivePreview(!previewObjOn);
        renderBody();
      });

      bar.appendChild(btnBan);
      bar.appendChild(btnObj);
      bodyEl.appendChild(bar);

      let lastGroup = '';
      Object.keys(CSS_DEFAULTS).forEach(function (varName) {
        const d = CSS_DEFAULTS[varName];
        if (d.group !== lastGroup) {
          const gt = document.createElement('div');
          gt.className = 'tuner-group-title';
          gt.textContent = d.group;
          bodyEl.appendChild(gt);
          lastGroup = d.group;
        }
        bodyEl.appendChild(createControlRow(d.label, cssLive[varName], d.min, d.max, d.step, d.val, function (v) {
          applyCssVar(varName, v);
          saveDrafts();
        }));
      });
      return;
    }

    const groups = JS_TABS[activeTab] || [];
    const live = global.EGV_TUNING || {};
    const defs = global.EGV_TUNING_DEFAULTS || {};

    groups.forEach(function (grp) {
      const gt = document.createElement('div');
      gt.className = 'tuner-group-title';
      gt.textContent = grp.title;
      bodyEl.appendChild(gt);

      grp.items.forEach(function (it) {
        if (!live[it.g]) live[it.g] = {};
        const curVal = live[it.g][it.k] != null ? live[it.g][it.k] : 0;
        const defVal = defs[it.g] && defs[it.g][it.k] != null ? defs[it.g][it.k] : curVal;
        bodyEl.appendChild(createControlRow(it.label, curVal, it.min, it.max, it.step, defVal, function (v) {
          live[it.g][it.k] = v;
          saveDrafts();
        }));
      });
    });
  }

  function createControlRow(label, value, min, max, step, defVal, onChange) {
    const row = document.createElement('div');
    row.className = 'tuner-row';

    const lbl = document.createElement('span');
    lbl.className = 'tuner-label';
    lbl.textContent = label;
    lbl.title = label;

    const range = document.createElement('input');
    range.type = 'range';
    range.className = 'tuner-range';
    range.min = String(min);
    range.max = String(max);
    range.step = String(step);
    range.value = String(value);

    const num = document.createElement('input');
    num.type = 'number';
    num.className = 'tuner-num';
    num.step = String(step);
    num.value = String(value);

    const rst = document.createElement('button');
    rst.type = 'button';
    rst.className = 'tuner-reset-one';
    rst.textContent = '↺';
    rst.title = '重置為預設值 (' + defVal + ')';

    range.addEventListener('input', function () {
      const v = parseFloat(range.value);
      if (!isNaN(v)) {
        num.value = String(v);
        onChange(v);
      }
    });
    num.addEventListener('input', function () {
      const v = parseFloat(num.value);
      if (!isNaN(v)) {
        range.value = String(Math.min(max, Math.max(min, v)));
        onChange(v);
      }
    });
    rst.addEventListener('click', function () {
      range.value = String(defVal);
      num.value = String(defVal);
      onChange(defVal);
    });

    row.appendChild(lbl);
    row.appendChild(range);
    row.appendChild(num);
    row.appendChild(rst);
    return row;
  }

  function ensurePanel() {
    if (panelEl) return panelEl;
    panelEl = document.createElement('aside');
    panelEl.id = 'tuner-panel';
    panelEl.className = 'tuner-panel hidden';
    panelEl.setAttribute('aria-label', '即時視覺微調器');

    panelEl.innerHTML =
      '<div class="tuner-header" id="tuner-drag-handle">' +
        '<span class="tuner-title">🎛️ 視覺微調器（Live Tuner）</span>' +
        '<button type="button" class="tuner-close-btn" id="btn-tuner-close" title="關閉">×</button>' +
      '</div>' +
      '<div class="tuner-tabs tuner-tabs-5">' +
        '<button type="button" class="tuner-tab active" data-tab="railway">場景／鐵路</button>' +
        '<button type="button" class="tuner-tab" data-tab="buildings">建築／煙囪</button>' +
        '<button type="button" class="tuner-tab" data-tab="villagers">居民／特效</button>' +
        '<button type="button" class="tuner-tab" data-tab="ui">UI／字體</button>' +
        '<button type="button" class="tuner-tab" data-tab="audio">音樂／音效</button>' +
      '</div>' +
      '<div class="tuner-body" id="tuner-body"></div>' +
      '<div class="tuner-footer">' +
        '<button type="button" class="tuner-btn primary" id="btn-tuner-save-js">💾 儲存 JS 設定</button>' +
        '<button type="button" class="tuner-btn primary" id="btn-tuner-save-css">💾 儲存 CSS 設定</button>' +
        '<button type="button" class="tuner-btn danger" id="btn-tuner-reset-all">↺ 重置全部預設並清除草稿</button>' +
      '</div>';

    document.body.appendChild(panelEl);
    bodyEl = panelEl.querySelector('#tuner-body');

    panelEl.querySelector('#btn-tuner-close').addEventListener('click', close);

    panelEl.querySelectorAll('.tuner-tab').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        activeTab = tabBtn.getAttribute('data-tab');
        panelEl.querySelectorAll('.tuner-tab').forEach(function (b) {
          b.classList.toggle('active', b === tabBtn);
        });
        renderBody();
      });
    });

    panelEl.querySelector('#btn-tuner-save-js').addEventListener('click', function () {
      saveTextFile('visual-tuning.js', 'application/javascript', '.js', buildJsFileContent(), '已儲存 data/visual-tuning.js！');
    });

    panelEl.querySelector('#btn-tuner-save-css').addEventListener('click', function () {
      saveTextFile('tuning.css', 'text/css', '.css', buildCssFileContent(), '已儲存 css/tuning.css！');
    });

    panelEl.querySelector('#btn-tuner-reset-all').addEventListener('click', function () {
      const defs = global.EGV_TUNING_DEFAULTS || {};
      const live = global.EGV_TUNING || {};
      Object.keys(defs).forEach(function (g) {
        live[g] = JSON.parse(JSON.stringify(defs[g]));
      });
      Object.keys(CSS_DEFAULTS).forEach(function (k) {
        applyCssVar(k, CSS_DEFAULTS[k].val);
      });
      try {
        if (global.localStorage) {
          global.localStorage.removeItem(JS_DRAFT_KEY);
          global.localStorage.removeItem(CSS_DRAFT_KEY);
        }
      } catch (e) {}
      renderBody();
      if (EGV.UI && EGV.UI.showToast) EGV.UI.showToast('已重置全部視覺微調參數為預設值');
    });

    // Make header draggable so user can move the tuner aside while inspecting any corner
    const handle = panelEl.querySelector('#tuner-drag-handle');
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
    handle.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      dragging = true;
      const rect = panelEl.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY;
      ox = rect.left; oy = rect.top;
      panelEl.style.right = 'auto';
      panelEl.style.left = ox + 'px';
      panelEl.style.top = oy + 'px';
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      const nx = Math.max(4, Math.min(global.innerWidth - 80, ox + (e.clientX - sx)));
      const ny = Math.max(4, Math.min(global.innerHeight - 60, oy + (e.clientY - sy)));
      panelEl.style.left = nx + 'px';
      panelEl.style.top = ny + 'px';
    });
    handle.addEventListener('pointerup', function () { dragging = false; });
    handle.addEventListener('pointercancel', function () { dragging = false; });

    renderBody();
    return panelEl;
  }

  function open() {
    ensurePanel().classList.remove('hidden');
    renderBody();
  }

  function close() {
    if (previewBannerOn) setBannerPreview(false);
    if (panelEl) panelEl.classList.add('hidden');
  }

  function toggle() {
    if (panelEl && !panelEl.classList.contains('hidden')) close();
    else open();
  }

  // Apply any saved CSS draft immediately on script load
  loadCssDraft();

  EGV.TUNER = { open: open, close: close, toggle: toggle };
})(window);
