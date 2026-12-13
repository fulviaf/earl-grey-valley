/**
 * 路線 B：3D 微縮建築、地形、角色、火車、自然樹叢與作物貼圖清單
 * 全數使用相對路徑與全小寫 kebab-case；未列入之項目會自動優雅降級，確保 100% 零 404 紅字。
 */
window.EGV_BUILDING_ASSETS = {
  'watermill': {
    base: './assets/buildings/watermill-body.png',
    parts: [
      {
        src: './assets/buildings/watermill-wheel.png',
        anchorX: 0.784,
        anchorY: 0.691,
        scale: 0.45,
        isoScaleX: 0.80,
        isoSkew: -0.40,
        extrudeDepth: 5,
        extrudeStepX: 0.72,
        extrudeStepY: 0.36,
        wallShadowX: -2.6,
        wallShadowY: -1.1,
        hubCap: false,
        anim: 'rotate',
        speed: 0.7,
      },
    ],
  },
  'tea-workshop': true,
  'riverside-dairy-apiary': true,
  'corner-bakery': true,
  'chocolatier-gelateria': true,
  'red-brick-cottage': true,
  'lakeside-villa': true,
  'clock-tower': {
    base: './assets/buildings/clock-tower.png',
    spriteScale: 1.12,
  },
  'valley-library': true,
  'victorian-conservatory': true,
  'train-station': true,
  'stone-fountain': {
    base: './assets/buildings/stone-fountain.png',
    spriteScale: 0.76,
    baseOffsetY: -5,
  },
  'truck-depot': true,
  'garden-tearoom': true,
  'vip-balloon': true,
};

window.EGV_TERRAIN_ASSETS = {
  'grass-tile': true,
  'cobblestone-tile': true,
  'river-tile': true,
  'stone-bridge': true,
  'railway-bridge': true,
  'railway-bed': true,
  'railway-tunnel': true,
  'farmland-tile': true,
  'deed-signpost': true,
};

window.EGV_CHARACTER_ASSETS = {
  'butler-alfred': './assets/characters/butler-alfred.png',
  'vip-sommelier': './assets/characters/vip-sommelier.png',
  'avatar-lord': './assets/characters/avatar-lord.png',
  'avatar-lady': './assets/characters/avatar-lady.png',
  'avatar-baker': './assets/characters/avatar-baker.png',
  'villager-gentleman': './assets/characters/villager-gentleman.png',
  'villager-lady': './assets/characters/villager-lady.png',
  'villager-baker': './assets/characters/villager-baker.png',
  'villager-gardener': './assets/characters/villager-gardener.png',
};

window.EGV_MATERIAL_ASSETS = {
  'red-brick': true,
  'timber-plank': true,
  'glass-pane': true,
  'land-deed': true,
};

window.EGV_TRAIN_ASSETS = {
  'steam-locomotive': true,
  'train-carriage': true,
  'train-carriage-loaded': true,
};

window.EGV_NATURE_ASSETS = {
  'pine-tree': true,
  'blossom-tree': true,
  'hydrangea-bush': true,
  'tea-hedge': true,
  'oak-tree': true,
  'forest-cluster': true,
  'forest-cluster-pine': true,
  'wildflower-meadow': true,
  'woodland-bush': true,
};

window.EGV_CROP_ASSETS = {
  'assam-tea': true,
  'golden-wheat': true,
  'bergamot': true,
  'wild-strawberry': true,
  'lavender-chamomile': true,
};

// 主功能列 3D ICON 槽位（放入 ./assets/ui/icon-*.png 並設為 true 即自動取代底部功能列矢量圖示）
window.EGV_UI_ASSETS = {
  'icon-build': true,
  'icon-shop': true,
  'icon-edit': true,
  'icon-truck': true,
  'icon-train': true,
  'icon-storage': true,
  'panel-frame': true,
  'bubble-tea': true,
  'bubble-craft': true,
  'sign-ribbon': true,
  // Commercial V4 3D UI Frames & HUD Icons
  'ui-avatar-frame': true,
  'ui-pill-9slice': true,
  'ui-circle-gold': true,
  'ui-circle-sky': true,
  'ui-dock-tile': true,
  'ui-dock-tray': true,
  'icon-coin': true,
  'icon-ticket': true,
  'icon-pop': true,
  'icon-rain': true,
  'icon-compass': true,
  'icon-sound-on': true,
  'icon-sound-off': true,
  'icon-settings': true,
};

// 製成品 3D 圖示槽位（放入 ./assets/products/<id>.png 並設為 true 即自動於工坊、商店與收成氣泡生效）
window.EGV_PRODUCT_ASSETS = {
  'fine-flour': true,
  'black-tea-blend': true,
  'earl-grey-tin': true,
  'bergamot-fruit-tea': true,
  'royal-milk-tea': true,
  'fresh-milk': true,
  'valley-honey': true,
  'butter-scone': true,
  'strawberry-tart': true,
  'royal-afternoon-tea': true,
  'earl-grey-chocolate': true,
  'bergamot-gelato': true,
};
