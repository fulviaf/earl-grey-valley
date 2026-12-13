/* =========================================================================
   伯爵茶山谷（Earl Grey Valley）— 即時視覺微調參數（Live Visual Tuning）
   由「🎛️ 視覺微調器」儲存產生，100% 純靜態與 file:// 相容。
   ========================================================================= */
(function (global) {
  'use strict';

  var DEFAULTS = {
    "tunnel": {
      "exitGx": 0.04,
      "scale": 4.44,
      "anchorX": 0.685,
      "anchorY": 0.73,
      "clipLeftX": 0.548,
      "clipCrownX": 0.644,
      "clipCrownY": 0.415
    },
    "bridge": {
      "centerOffsetGx": -0.05,
      "width": 92,
      "scaleY": 0.9524,
      "anchorX": 0.395,
      "anchorY": 0.42
    },
    "railBed": {
      "width": 84,
      "scaleY": 0.946,
      "stepGx": 1.48,
      "anchorX": 0.46,
      "anchorY": 0.415
    },
    "rails": {
      "trackY": 2.39,
      "minGx": -0.36,
      "gauge": 0.12,
      "railWidth": 2.1,
      "tieHalfLen": 0.22,
      "tieStep": 0.36,
      "tieWidth": 2.4
    },
    "train": {
      "stopGx": 8.2,
      "locoW": 74.8,
      "carW": 66.3,
      "gap1": 1.92,
      "gapN": 1.51,
      "railOffX": -5.8,
      "railOffY": 1.4
    },
    "stations": {
      "stationGx": 6.1,
      "stationGy": 1.14,
      "stationScale": 1,
      "truckGx": 9.85,
      "truckGy": 0.7,
      "truckScale": 1
    },
    "footbridge": {
      "widthScale": 1,
      "offX": -0.5,
      "offY": 0
    },
    "audio": {
      "bgmVolume": 0.65,
      "sfxVolume": 0.85,
      "bgmUrl": "./assets/audio/bgm-valley1.mp3",
      "sfxHarvestUrl": "",
      "sfxCoinUrl": "",
      "sfxPopUrl": "",
      "sfxPlaceUrl": "",
      "sfxTrainUrl": "",
      "sfxCraftUrl": ""
    },
    "chimneys": {
      "trainStationX": 0.675,
      "trainStationY": 0.035,
      "truckDepotX": 0.38,
      "truckDepotY": 0.04,
      "watermillX": 0.435,
      "watermillY": 0.03,
      "teaWorkshopX": 0.545,
      "teaWorkshopY": 0.03,
      "cornerBakeryX": 0.365,
      "cornerBakeryY": 0.085,
      "redBrickCottageX": 0.57,
      "redBrickCottageY": 0.035,
      "lakesideVillaX": 0.565,
      "lakesideVillaY": 0.035,
      "chocolatierX": 0.645,
      "chocolatierY": 0.065
    },
    "clock": {
      "x": 0.432,
      "y": 0.418,
      "handScale": 1.4
    },
    "villagers": {
      "height": 22,
      "bubbleSize": 22,
      "bubbleOffY": 12
    },
    "bubbles": {
      "workshopIdleSize": 31,
      "workshopIdleOffY": 107,
      "workshopReadyOffY": 84,
      "cropBubbleSize": 11.8,
      "cropBubbleOffY": 19.5
    },
    "tags": {
      "scale": 0.93,
      "trainTagOffY": 117,
      "truckTagOffY": 109
    },
    "vip": {
      "gx": -1,
      "gy": 7.2,
      "height": 106
    },
    "camera": {
      "minZoom": 1.5
    }
  };

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
  var live = deepClone(DEFAULTS);
  try {
    var raw = global.localStorage && global.localStorage.getItem('earl_grey_valley_tuning_draft_v1');
    if (raw) {
      var draft = JSON.parse(raw);
      if (draft && typeof draft === 'object') {
        Object.keys(live).forEach(function (group) {
          if (draft[group] && typeof draft[group] === 'object') {
            Object.keys(live[group]).forEach(function (k) {
              var v = draft[group][k];
              if (typeof live[group][k] === 'string' && typeof v === 'string') {
                live[group][k] = v;
              } else if (typeof v === 'number' && !isNaN(v)) {
                live[group][k] = v;
              }
            });
          }
        });
      }
    }
  } catch (e) {}

  global.EGV_TUNING_DEFAULTS = DEFAULTS;
  global.EGV_TUNING = live;
})(window);
