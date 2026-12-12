(function (global) {
  'use strict';

  const EGV = (global.EGV = global.EGV || {});

  /**
   * 路線 B 統一資源管理器（建築／地形／角色／火車／自然植物／農作物）：
   * 僅載入 ./assets/buildings/manifest.js 中明確啟用的貼圖，
   * 未啟用時零多餘網路請求、Console 100% 零 404 紅字；
   * 若圖片載入失敗則優雅降級回程序化 2.5D 莫蘭迪繪製。
   */
  const buckets = {
    buildings: {},
    terrain: {},
    characters: {},
    trains: {},
    nature: {},
    crops: {},
    products: {},
    materials: {},
    ui: {},
  };

  function loadBucket(bucketName, manifestObj, baseDir) {
    if (!manifestObj) return;
    Object.keys(manifestObj).forEach(function (id) {
      const entry = manifestObj[id];
      if (!entry) return;
      const isObj = typeof entry === 'object';
      const isSheetObj = isObj && entry.sheet;
      const src = isSheetObj
        ? entry.sheet
        : (isObj && entry.base
          ? entry.base
          : (typeof entry === 'string' ? entry : baseDir + id + '.png'));
      const img = new Image();
      const rec = {
        img: img,
        ready: false,
        src: src,
        frames: isSheetObj ? Math.max(1, entry.frames || 1) : 1,
        fps: isSheetObj ? (entry.fps || 10) : 0,
        spriteScale: isObj && entry.spriteScale ? entry.spriteScale : 1,
        scaleY: isObj && entry.scaleY ? entry.scaleY : 1,
        baseOffsetY: isObj && entry.baseOffsetY ? entry.baseOffsetY : 0,
        parts: [],
        overlaySheet: null,
      };
      buckets[bucketName][id] = rec;
      img.onload = function () {
        rec.ready = true;
        if (bucketName === 'characters' && EGV.FTUE && EGV.FTUE.refreshPortrait) {
          EGV.FTUE.refreshPortrait();
        }
      };
      img.onerror = function () {
        rec.ready = false;
      };
      img.src = src;

      // Phase 3: Composable animated sub-parts (e.g. independent 3D extruded rotating watermill wheel)
      if (isObj && Array.isArray(entry.parts)) {
        entry.parts.forEach(function (pCfg) {
          if (!pCfg || !pCfg.src) return;
          const pImg = new Image();
          const pRec = Object.assign({}, pCfg, {
            img: pImg,
            ready: false,
            depthCanvas: null,
            shadowCanvas: null,
          });
          pImg.onload = function () {
            pRec.ready = true;
            if (pRec.extrudeDepth && typeof document !== 'undefined') {
              try {
                const cw = pImg.naturalWidth;
                const ch = pImg.naturalHeight;
                const dCan = document.createElement('canvas');
                dCan.width = cw;
                dCan.height = ch;
                const dCtx = dCan.getContext('2d');
                dCtx.drawImage(pImg, 0, 0);
                dCtx.globalCompositeOperation = 'source-atop';
                dCtx.fillStyle = pRec.extrudeTint || 'rgba(54, 34, 18, 0.56)';
                dCtx.fillRect(0, 0, cw, ch);
                pRec.depthCanvas = dCan;

                const sCan = document.createElement('canvas');
                sCan.width = cw;
                sCan.height = ch;
                const sCtx = sCan.getContext('2d');
                sCtx.drawImage(pImg, 0, 0);
                sCtx.globalCompositeOperation = 'source-atop';
                sCtx.fillStyle = 'rgba(26, 22, 18, 0.95)';
                sCtx.fillRect(0, 0, cw, ch);
                pRec.shadowCanvas = sCan;
              } catch (e) {
                // Gracefully degrade if offscreen canvas is unavailable
              }
            }
          };
          pImg.onerror = function () { pRec.ready = false; };
          pImg.src = pCfg.src;
          rec.parts.push(pRec);
        });
      }

      // Phase 3: Transparent animated overlay sprite sheet (e.g. fountain water spray / shimmer)
      if (isObj && entry.overlaySheet && entry.overlaySheet.src) {
        const oImg = new Image();
        const oRec = Object.assign({
          frames: 4,
          fps: 8,
          offsetX: 0,
          offsetY: 0,
          scaleW: 1,
          scaleH: 1,
          alpha: 1,
        }, entry.overlaySheet, {
          img: oImg,
          ready: false,
          frames: Math.max(1, entry.overlaySheet.frames || 4),
          fps: entry.overlaySheet.fps || 8,
        });
        oImg.onload = function () { oRec.ready = true; };
        oImg.onerror = function () { oRec.ready = false; };
        oImg.src = entry.overlaySheet.src;
        rec.overlaySheet = oRec;
      }
    });
  }

  function init() {
    loadBucket('buildings', global.EGV_BUILDING_ASSETS, './assets/buildings/');
    loadBucket('terrain', global.EGV_TERRAIN_ASSETS, './assets/terrain/');
    loadBucket('characters', global.EGV_CHARACTER_ASSETS, './assets/characters/');
    loadBucket('trains', global.EGV_TRAIN_ASSETS, './assets/trains/');
    loadBucket('nature', global.EGV_NATURE_ASSETS, './assets/nature/');
    loadBucket('crops', global.EGV_CROP_ASSETS, './assets/crops/');
    loadBucket('products', global.EGV_PRODUCT_ASSETS, './assets/products/');
    loadBucket('materials', global.EGV_MATERIAL_ASSETS, './assets/materials/');
    loadBucket('ui', global.EGV_UI_ASSETS, './assets/ui/');
  }

  function getFrom(bucketName, id) {
    const rec = buckets[bucketName] && buckets[bucketName][id];
    if (rec && rec.ready && rec.img.naturalWidth > 0) {
      return rec.img;
    }
    return null;
  }

  function getMetaFrom(bucketName, id) {
    const rec = buckets[bucketName] && buckets[bucketName][id];
    if (rec && rec.ready && rec.img.naturalWidth > 0) {
      return rec;
    }
    return null;
  }

  function getPreviewUrl(kind, id) {
    if (kind === 'crop') {
      const rec = buckets.crops[id];
      return rec && rec.ready ? rec.src : null;
    }
    if (kind === 'product') {
      const rec = buckets.products[id];
      return rec && rec.ready ? rec.src : null;
    }
    if (kind === 'material') {
      const rec = buckets.materials[id];
      return rec && rec.ready ? rec.src : null;
    }
    if (kind === 'building') {
      const bRec = buckets.buildings[id];
      if (bRec && bRec.ready) return bRec.src;
      if (id === 'farmland' && buckets.terrain['farmland-tile'] && buckets.terrain['farmland-tile'].ready) {
        return buckets.terrain['farmland-tile'].src;
      }
      if (id === 'cobblestone-path' && buckets.terrain['cobblestone-tile'] && buckets.terrain['cobblestone-tile'].ready) {
        return buckets.terrain['cobblestone-tile'].src;
      }
      const nRec = buckets.nature[id];
      if (nRec && nRec.ready) return nRec.src;
      return null;
    }
    return null;
  }

  function getVillagerVariantIds() {
    const keys = Object.keys(buckets.characters || {}).filter(function (k) {
      return k.indexOf('villager-') === 0;
    });
    return keys.length ? keys : ['villager-gentleman', 'villager-lady', 'villager-baker', 'villager-gardener'];
  }

  EGV.ASSETS = {
    init: init,
    getBuildingImage: function (id) { return getFrom('buildings', id); },
    getBuildingMeta: function (id) { return getMetaFrom('buildings', id); },
    getTerrainImage: function (id) { return getFrom('terrain', id); },
    getCharacterImage: function (id) { return getFrom('characters', id); },
    getVillagerVariantIds: getVillagerVariantIds,
    getTrainImage: function (id) { return getFrom('trains', id); },
    getNatureImage: function (id) { return getFrom('nature', id); },
    getCropImage: function (id) { return getFrom('crops', id); },
    getProductImage: function (id) { return getFrom('products', id); },
    getMaterialImage: function (id) { return getFrom('materials', id); },
    getUiIconImage: function (id) { return getFrom('ui', id); },
    getPreviewUrl: getPreviewUrl,
  };
})(window);
