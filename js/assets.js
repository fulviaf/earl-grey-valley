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
  };

  function loadBucket(bucketName, manifestObj, baseDir) {
    if (!manifestObj) return;
    Object.keys(manifestObj).forEach(function (id) {
      const entry = manifestObj[id];
      if (!entry) return;
      const isSheetObj = typeof entry === 'object' && entry.sheet;
      const src = isSheetObj
        ? entry.sheet
        : (typeof entry === 'string' ? entry : baseDir + id + '.png');
      const img = new Image();
      buckets[bucketName][id] = {
        img: img,
        ready: false,
        src: src,
        frames: isSheetObj ? Math.max(1, entry.frames || 1) : 1,
        fps: isSheetObj ? (entry.fps || 10) : 0,
      };
      img.onload = function () {
        buckets[bucketName][id].ready = true;
        if (bucketName === 'characters' && EGV.FTUE && EGV.FTUE.refreshPortrait) {
          EGV.FTUE.refreshPortrait();
        }
      };
      img.onerror = function () {
        buckets[bucketName][id].ready = false;
      };
      img.src = src;
    });
  }

  function init() {
    loadBucket('buildings', global.EGV_BUILDING_ASSETS, './assets/buildings/');
    loadBucket('terrain', global.EGV_TERRAIN_ASSETS, './assets/terrain/');
    loadBucket('characters', global.EGV_CHARACTER_ASSETS, './assets/characters/');
    loadBucket('trains', global.EGV_TRAIN_ASSETS, './assets/trains/');
    loadBucket('nature', global.EGV_NATURE_ASSETS, './assets/nature/');
    loadBucket('crops', global.EGV_CROP_ASSETS, './assets/crops/');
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

  EGV.ASSETS = {
    init: init,
    getBuildingImage: function (id) { return getFrom('buildings', id); },
    getBuildingMeta: function (id) { return getMetaFrom('buildings', id); },
    getTerrainImage: function (id) { return getFrom('terrain', id); },
    getCharacterImage: function (id) { return getFrom('characters', id); },
    getTrainImage: function (id) { return getFrom('trains', id); },
    getNatureImage: function (id) { return getFrom('nature', id); },
    getCropImage: function (id) { return getFrom('crops', id); },
  };
})(window);
