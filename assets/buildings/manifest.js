/**
 * 路線 B：3D 微縮建築、地形、角色、火車、自然樹叢與作物貼圖清單
 * 全數使用相對路徑與全小寫 kebab-case；未列入之項目會自動優雅降級，確保 100% 零 404 紅字。
 */
window.EGV_BUILDING_ASSETS = {
  'watermill': true,
  'tea-workshop': true,
  'riverside-dairy-apiary': true,
  'corner-bakery': true,
  'chocolatier-gelateria': true,
  'red-brick-cottage': true,
  'lakeside-villa': true,
  'clock-tower': true,
  'valley-library': true,
  'victorian-conservatory': true,
  'train-station': true,
  'stone-fountain': true,
  'truck-depot': true,
  'garden-tearoom': true,
};

window.EGV_TERRAIN_ASSETS = {
  'grass-tile': true,
  'cobblestone-tile': true,
  'river-tile': true,
  'stone-bridge': true,
  'farmland-tile': true,
};

window.EGV_CHARACTER_ASSETS = {
  'butler-alfred': './assets/characters/butler-alfred.svg',
  'vip-sommelier': './assets/characters/vip-sommelier.svg',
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
};

window.EGV_CROP_ASSETS = {
  'assam-tea': true,
  'golden-wheat': true,
  'bergamot': true,
  'wild-strawberry': true,
  'lavender-chamomile': true,
};

// 預留製成品 3D 圖示槽位（未來放入 ./assets/products/<id>.png 並設為 true 即自動於工坊、商店與收成氣泡生效）
window.EGV_PRODUCT_ASSETS = {
  // 'fine-flour': true,
  // 'black-tea-blend': true,
  // 'earl-grey-tin': true,
};
