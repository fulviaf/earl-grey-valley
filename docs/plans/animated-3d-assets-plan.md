# 《伯爵茶山谷》動態 3D 建築方案、火車站接地根治與缺圖清單

本計劃一次過回答您三個核心問題，並規劃好**立即可執行的程式修改（火車站接地根治＋通用動態 Sprite Sheet 引擎）**與**交給其他 AI 產圖的完整清單與檔案格式指南**。

---

## 一、點樣令 3D 建築（水車輪、噴水池、花樹）真係識郁？應該叫其他 AI 出咩檔？

> [!IMPORTANT]
> **關鍵技術限制**：HTML5 `<canvas>` 直接繪製 `.gif` 或動畫 `.webp` 時，瀏覽器規格**只會畫出靜止的第 1 格**。因此商業 2.5D 遊戲（包括《夢幻小鎮 Township》）一律使用 **「橫排序列幀 Sprite Sheet PNG」** 或 **「分件獨立 PNG」** 兩套標準做法。

### 推薦交給其他 AI 生成的 2 種最佳檔案格式

| 方案 | 適用物件 | 叫其他 AI 產出咩檔？ | 優點與處理方式 |
| :--- | :--- | :--- | :--- |
| **方案 A（最推薦・效果最逼真）**：<br>**圖生視頻短片 → 轉 Sprite Sheet** | **水車磨坊轉動**<br>**噴水池水柱流動**<br>**花樹微風搖曳**<br>**茶工坊炊煙燈火** | 將現有 PNG（例如 `watermill.png`、`stone-fountain.png`）交給圖生視頻 AI（Kling / Runway / Veo / Hailuo / 即夢），生成 **2–3 秒固定鏡頭、純白底循環短片（`.mp4` / `.gif` / `.webp`）** 交給我即可！ | 連 3D 水車側邊木桶的立體透視旋轉與光影都 100% 真實零穿幫！收到短片後我會用腳本自動抽取 8 格、去背並拼成橫排 `*-sheet.png`，直接由引擎 10–12 FPS 循環播放。 |
| **方案 B（純繪圖 AI 適用）**：<br>**分件透明底 PNG（2 張）** | **水車磨坊**（屋身＋獨立輪）<br>**英倫鐘樓**（塔身＋指針） | 叫繪圖 AI 分別生成兩張純白底／透明底圖：<br>1. `watermill-body.png`（**完全無水車輪**嘅石屋，右側牆只留木軸）<br>2. `watermill-wheel.png`（**獨立正圓形** 3D 木水車輪） | 體積最輕量、60 FPS 無限絲滑旋轉、完全零雙輪重疊。 |

> [!TIP]
> **給圖生視頻 AI 的萬用 Prompt 範例（水車／噴水池）**：
> - **水車磨坊**：`Fixed isometric camera, completely static building and pure solid white #FFFFFF background, only the wooden waterwheel on the right rotates smoothly and continuously with tiny sparkling water droplets at the bottom, gentle smoke rising from chimney, seamless loop.`
> - **廣場噴水池**：`Fixed isometric camera, completely static marble fountain base on pure solid white #FFFFFF background, only the clear aqua water streams arc smoothly and ripple continuously in the basin, seamless loop.`

---

## 二、火車站點解仲覺得「離左地」？根治方案

經像素級檢查原圖 `assets/buildings/train-station.png` 與截圖，發現真正的視覺穿幫來自兩個疊加錯覺：
1. **原圖底部自帶一條「迷你舊鐵軌」**：`train-station.png` 圖片最下方本身畫了一條斜向小鐵軌，導致它跟我們畫布上繪製的真正軌道之間出現一條**空隙斷層（雙軌道錯覺）**，令整座車站望落好似懸浮於軌道上方！
2. **石台底邊過亮且偏移**：石台最底層邊緣呈淺米白、缺乏緊貼底緣的深色接地陰影線，加上高度略偏上 `12px`，加強了凌空感。

### 根治修改方案（確認後即可立即執行）
- **`[MODIFY] assets/buildings/train-station.png`**：精準裁除圖片底緣多餘的「內建迷你舊鐵軌」，只保留俐落的立體石造月台底邊。
- **`[MODIFY] js/renderer.js`**：
  - 將火車站座標下沉並前移至**月台石緣緊貼北側鋼軌零間隙**，於石台正底緣繪製緊密漸變接地暗邊（Ambient Occlusion），並由車站背後自然銜接青草坡。
  - 同步於 `js/assets.js` 與 `js/renderer.js` **預先建好通用「橫排 Sprite Sheet 動畫播放器」**（支援 `manifest.js` 註冊如 `'watermill': { sheet: './assets/buildings/watermill-sheet.png', frames: 8, fps: 10 }`），日後無論您交來短片、Sprite Sheet 還是拆件圖，都能零改程式即插即動！

---

## 三、尚缺 3D 貼圖完整清單（可直接交給其他 AI 生成）

### 統一風格規範（給繪圖 AI 的共通設定）
- **畫風鎖定**：`3D isometric miniature diorama game asset, cozy British countryside Township aesthetic, warm golden morning top-down sunlight, matte ceramic and painted wood Morandi palette (ivory #FAF8F5, sage #7A9A82, lake-aqua #66CCCC, warm terracotta #C87D65, champagne gold #D4AF37), crisp silhouette, isolated on pure flat solid white #FFFFFF background, NO floor shadow, NO ground plane, NO text, NO border.`
- **交付格式**：PNG 或 JPG 皆可（純白底即可，我會統一幫您去背、自動裁切與縮放最佳化，並套用全小寫 `kebab-case` 檔名）。

### 缺圖明細表（共 14 項靜態圖 + 2 項選配動態素材）

| 分類 | 建議檔名（放入 `./assets/` 對應子資料夾） | 物件名稱 | 生成角度／細節提醒 |
| :--- | :--- | :--- | :--- |
| **火車（高優先）** | `trains/steam-locomotive.png` | 復古蒸汽火車頭 | 墨綠燙金英倫機車＋黃銅煙囪，**車頭朝向右下方（沿左上→右下 2:1 等距軌道）** |
| **火車（高優先）** | `trains/train-carriage.png` | 復古空貨車廂 | 奶油墨綠木造車廂，**同為左上→右下等距角度** |
| **火車（高優先）** | `trains/train-carriage-loaded.png` | 滿載茶箱車廂 | 同車廂裝滿金色伯爵茶木箱，**同為左上→右下等距角度** |
| **建築（高優先）** | `buildings/truck-depot.png` | 山谷快遞貨車站 | 紅頂英倫小貨站＋湖水綠復古小貨車（取代畫面最後一組 2D 方塊貨車） |
| **建築（中優先）** | `buildings/garden-tearoom.png` | 露天茶座 | 湖水綠玻璃花棚＋白色鑄鐵英倫下午茶座（唯一未出 3D 圖的建築） |
| **樹木（高優先）** | `nature/pine-tree.png` | 3D 英倫松樹 | 飽滿立體分層針葉松（取代所有 2D 三角松樹） |
| **樹木（高優先）** | `nature/blossom-tree.png` | 3D 英倫櫻花樹 | 柔粉淡白立體櫻花樹（取代 2D 粉紅圓球樹） |
| **樹木（高優先）** | `nature/hydrangea-bush.png` | 3D 繡球花灌木 | 鼠尾草綠＋淡藍白繡球花叢（取代 2D 方塊茶園籬笆） |
| **農作物（中優先）** | `crops/assam-tea.png` | 3D 阿薩姆紅茶叢 | 飽滿立體翠綠茶樹叢 |
| **農作物（中優先）** | `crops/golden-wheat.png` | 3D 黃金麥浪 | 飽滿金黃麥穗叢 |
| **農作物（中優先）** | `crops/bergamot.png` | 3D 佛手柑果樹 | 結滿黃綠佛手柑的迷你小果樹 |
| **農作物（中優先）** | `crops/wild-strawberry.png` | 3D 野莓士多啤梨叢 | 結滿紅莓的立體矮果叢 |
| **農作物（中優先）** | `crops/lavender-chamomile.png` | 3D 薰衣草洋甘菊叢 | 紫白相間立體花草叢 |
| **頭像（選配）** | `characters/butler-alfred.png`<br>`characters/vip-sommelier.png` | 3D 管家 & VIP 品茶師 | 1:1 奶油背景半身像（目前已有訂製 SVG，想升級 3D 時可補） |
| **動態素材（選配）** | `watermill.mp4`（或分件 `watermill-body.png` + `watermill-wheel.png`）<br>`stone-fountain.mp4` | 動態水車磨坊 & 動態噴水池 | 交給我 2–3 秒純白底固定鏡頭循環短片，我會自動轉成去背 8 格 Sprite Sheet PNG 接入！ |

---

## 驗證計劃
若您批准本計劃，我會先立即執行：
1. 裁除 `train-station.png` 底部多餘的內建舊鐵軌並修正火車站貼地對齊（實機截圖確認徹底消除凌空感）。
2. 於 `js/assets.js` 與 `js/renderer.js` 加入通用 **Sprite Sheet 動畫播放器**與 **分件旋轉輪接口**，隨時等待您把其他 AI 產出的圖片或短片交給我，一鍵完成去背轉檔與接入！
