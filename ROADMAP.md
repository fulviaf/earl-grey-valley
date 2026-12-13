# 伯爵茶山谷（Earl Grey Valley）— 美術資產與開發路線圖（P0–P6）

> 本文件用於跨電腦接力開發與資產追蹤。開始新回合前請先閱讀本文件，以確保畫風、路徑規範、存檔相容性與開發進度完全一致。
>
> **目前總進度：P0 – P6 已 100% 全面完成（已發佈至 GitHub Pages 並支援手機 PWA 獨立 App 安裝）！**

| 階段 | 主題 | 狀態 | 完成度 |
| :--- | :--- | :---: | :---: |
| **P0** | 核心玩法、無邊界山谷、14 座 3D 建築、列車、地形、農作物與林地 | ✅ 完成 | 100% |
| **P1** | 12 款工坊製成品 3D 圖示（`assets/products/`） | ✅ 完成 | 100% |
| **P2** | 動態建築拆件與柔光水花（水車旋轉＋噴水池自然水光＋6 座煙囪＋鐘樓細針） | ✅ 完成 | 100% |
| **P3** | 4 款建材、VIP 熱氣球、4 位 3D 門口拜訪居民、4 款玩家頭像、路牌與籬笆 | ✅ 完成 | 100% |
| **P4** | Commercial V4 純 3D UI 框架（6 件 9-Slice/圓章/橡木托盤）＋ 8 粒 3D HUD 圖示 | ✅ 完成 | 100% |
| **P5** | Commercial V4.7 雙端排版精修、英倫弧形絲帶字體 & 全套 PWA App Icons / Manifest | ✅ 完成 | 100% |
| **P6** | 3D 貼地鐵路石橋（`railway-bridge.png`）、左上山丘隧道（`railway-tunnel.png`）與溪流貫穿 | ✅ 完成 | 100% |

---

## 一、專案核心鐵則（不可破壞）

1. **純靜態零 Build 架構**：純 HTML5 Canvas / CSS3 / Vanilla JS（classic `defer` scripts），100% 相容 `file://` 與 GitHub Pages，不引入任何打包工具或外部框架。
2. **路徑與命名規範**：所有檔案、資料夾與程式引用嚴格維持 **全小寫 `kebab-case` 相對路徑**（如 `./assets/products/earl-grey-tin.png`），確保零 404。
3. **存檔向下相容**：永遠維持 `earl_grey_valley_save_v1` 存檔結構 100% 向下相容。
4. **3D 貼圖「先預覽、確認 OK 後再接入」流程**：
   - 統一畫風：暖日光 2:1 等距 3D 微縮英倫鄉村黏土／手繪模型質感（參考 `assets/buildings/watermill.png`、`tea-workshop.png`、`garden-tearoom.png`），**純白底 `#FFFFFF`、無地面陰影、無文字**。
   - 每次生成新貼圖（建議每次 2–4 張），**先在對話中展示預覽圖給使用者確認**；確認通過後才去背最佳化尺寸、存入對應 `assets/` 資料夾並更新 `assets/buildings/manifest.js`。

---

## 二、已完成項目（✅ Done）

### 系統與介面（Phase 1–3 已完成）
- **5 大分區開局佈局**：西北住宅區、東畔溪邊工坊區、西南農田區、北側交通物流樞紐（火車站＋貨車站）、中央休閒廣場（露天茶座）。
- **無雲海英倫林地擴地系統**：移除灰框與雲霧，改為連續草地＋分區主題野生林地＋動態英倫奶油白木欄杆＋常駐木製擴地契約路牌。
- **Phase 1 UI/UX 升級**：手機直向精簡 HUD、可收折農作物條、獨立「商店」按鈕與頁面、建造／商店 3D 卡片縮圖、工坊完成氣泡改顯示產品圖示（支援 `EGV_PRODUCT_ASSETS` 自動無縫接軌）、跨頁「目標提醒條（`.goal-pin-bar`）」與工坊配方即時需求徽章。
- **Phase 2 佈置模式**：支援 90° 等距建築水平翻轉（`b.flipped`）、多選模式與批次搬移（含「全選農田」快捷鍵）。
- **Phase 3 擴充與動畫引擎**：`js/assets.js` 與 `js/renderer.js` 已預建**多圖層動態部件**引擎（支援 `{ base, parts: [{ src, anchorX, anchorY, anim: 'rotate'|'bob', isoSkew, scale }], overlaySheet }`）與視口剔除（Viewport Culling），未來地圖擴張至更大城市規模仍可保持流暢。

### 場景與地圖 3D 資產（✅ P0 地圖視覺 100% 完成）
- **建築（14/14）**：`watermill`、`tea-workshop`、`riverside-dairy-apiary`、`corner-bakery`、`chocolatier-gelateria`、`red-brick-cottage`、`lakeside-villa`、`clock-tower`、`valley-library`、`victorian-conservatory`、`train-station`（已裁除舊軌）、`stone-fountain`、`truck-depot`、`garden-tearoom`（拱門開放處已透空）。
- **蒸汽列車（3/3）**：`assets/trains/steam-locomotive.png`、`train-carriage.png`、`train-carriage-loaded.png`（含 3D 連續碎石木枕鐵軌＋鐵路石拱涵洞出水口）。
- **自然樹叢（3/3）**：`assets/nature/pine-tree.png`、`blossom-tree.png`、`hydrangea-bush.png`。
- **成熟農作物（5/5）**：`assets/crops/assam-tea.png`、`golden-wheat.png`、`bergamot.png`、`wild-strawberry.png`、`lavender-chamomile.png`（含點擊收割搖晃彈性動畫與葉片花瓣粒子）。
- **地形與橋樑（5/5）**：`assets/terrain/grass-tile.png`、`cobblestone-tile.png`、`river-tile.png`、`stone-bridge.png`（全石版低矮帶 3 級落地石階梯拱橋，雙岸精準對齊）、`farmland-tile.png`（3D 翻耕農田泥地格）。

---

## 三、各階段資產與功能清單（P1 – P6）

### ✅ P1（已完成）：12 款工坊製成品 3D 圖示（`assets/products/`）
> **接入方式**：確認預覽 → 去背裁切為 `160×160`（或 `192×192`）PNG → 存入 `assets/products/<id>.png` → 在 `assets/buildings/manifest.js` 的 `window.EGV_PRODUCT_ASSETS` 取消註解設為 `true`！
> **自動生效範圍**：工坊生產頁面、貨車／火車／VIP 訂單卡片、倉庫清單、以及工坊地圖上方的「熟成收成氣泡」！

建議分 **3 批（每批 4 張）** 生成預覽：

#### P1 第 1 批（基礎加工與經典茶葉 · 4 張）
- [x] `assets/products/fine-flour.png` — **精細小麥粉**（亞麻布袋綁麻繩、微敞袋口露出細緻雪白麵粉與金色麥穗）
- [x] `assets/products/black-tea-blend.png` — **特級紅茶碎**（溫潤原木小茶盤／牛皮紙茶包配深琥珀色捲曲紅茶葉與小銅匙）
- [x] `assets/products/earl-grey-tin.png` — **經典伯爵茶葉罐**（英倫復古墨綠燙金八角鐵茶罐＋小佛手柑與藍矢車菊點綴）
- [x] `assets/products/bergamot-fruit-tea.png` — **佛手柑花果茶**（透明圓肚英倫玻璃茶壺盛滿暖橙琥珀茶湯、漂浮佛手柑片與花瓣）

#### P1 第 2 批（牧場原料與英式茶點 · 4 張）
- [x] `assets/products/royal-milk-tea.png` — **皇家奶茶禮盒**（湖水綠燙金絲帶英式茶點禮盒＋骨瓷小茶杯盛香濃奶茶）
- [x] `assets/products/fresh-milk.png` — **新鮮牧場鮮奶**（復古英倫透明玻璃鮮奶瓶、奶油白奶蓋與麻繩小木牌）
- [x] `assets/products/valley-honey.png` — **山谷百花蜜**（圓滾滾六角玻璃蜂蜜罐、琥珀金蜜糖、格紋布蓋與木製蜂蜜棒）
- [x] `assets/products/butter-scone.png` — **牛油英式鬆餅**（金黃酥鬆英式司康餅切半、夾厚厚凝脂奶油 Clotted Cream 與紅莓果醬）

#### P1 第 3 批（精緻烘焙與甜品 · 4 張）
- [x] `assets/products/strawberry-tart.png` — **士多啤梨果醬撻**（焦香酥脆迷你塔皮、香草吉士忌廉上疊滿鮮紅亮澤野莓與薄荷葉）
- [x] `assets/products/royal-afternoon-tea.png` — **皇家三層架下午茶**（英倫黃銅骨瓷三層下午茶點心架，擺滿司康、手指三明治與小蛋糕）
- [x] `assets/products/earl-grey-chocolate.png` — **伯爵茶朱古力排**（絲滑深棕手工朱古力排、局部包裝在英倫燙金牛皮紙中配乾花點綴）
- [x] `assets/products/bergamot-gelato.png` — **佛手柑雪糕杯**（湖水綠英式條紋紙杯盛雙球奶黃與淡柑橘色義式雪糕、插上薄脆餅與柑橘皮絲）

---

### 🟠 P2：動態建築拆件（讓水車轉動、噴水池水流起來！）
> Phase 3 引擎已實作完畢，只需生成透明去背分層貼圖並於 `manifest.js` 註冊物件格式即可自動運作！

- [x] **百年水車磨坊拆層（2 張）**：
  - `assets/buildings/watermill-body.png`（無右側水車輪之磨坊本體）
  - `assets/buildings/watermill-wheel.png`（獨立正側面 3D 原木水車輪，搭配引擎 `anim: 'rotate'` + `isoScaleX`/`isoSkew` 透視旋轉）
- [x] **廣場噴水池水花動畫（2 張）**：
  - `assets/buildings/stone-fountain-body.png`（無靜態水柱之石雕噴水池本體）
  - `assets/buildings/stone-fountain-water-sheet.png`（4 格橫排透明水流噴泉 Spritesheet `1024×256`，疊加於 `stone-fountain-body.png` 之上循環流動）

---

### 🔵 P3（選配精修）：UI 細節與角色 3D 化
- [x] **4 款建材 3D 圖示**（`assets/materials/`）：
  - `red-brick.png`（紅磚）、`timber-plank.png`（原木板）、`glass-pane.png`（玻璃窗）、`land-deed.png`（擴地契約）
- [x] **皇家 VIP 熱氣球 3D 貼圖**：`assets/buildings/vip-balloon.png`（英倫湖水綠＋奶油金條紋復古熱氣球，取代目前 Canvas 2D 熱氣球）
- [x] **角色頭像 3D 微縮立繪**（取代現有 SVG）：
  - `assets/characters/butler-alfred.png`（管家阿爾弗雷德）
  - `assets/characters/vip-sommelier.png`（皇家品茶師）
- [x] **農田建造卡片縮圖**：已於 `js/assets.js` 的 `getPreviewUrl('building', 'farmland')` 直接指向 `assets/terrain/farmland-tile.png`。

---

### 🟣 P4（✅ 已完成）：Commercial V4 純 3D UI 框架與 HUD 小圖示（`assets/ui/`）
> 全部 14 張純 3D 資產已切圖泛洪去背並於 `assets/buildings/manifest.js` 的 `window.EGV_UI_ASSETS` 全面啟用：

- [x] **6 件 3D UI 框架組**：`ui-avatar-frame.png`（頭像雕花金框＋燕尾絲帶＋花瓣 Lv. 印章）、`ui-pill-9slice.png`（9-Slice 木金奶油膠囊）、`ui-circle-gold.png`（金色鉚釘圓徽章）、`ui-circle-sky.png`（淡藍玻璃圓徽章）、`ui-dock-tile.png`（底部按鈕金框底）、`ui-dock-tray.png`（9-Slice 暖橡木托盤）
- [x] `assets/ui/icon-compass.png` — **目標指南針**（左下可收摺目標圓徽章）
- [x] `assets/ui/icon-rain.png` — **細雨雨雲**（手機落雨限定 `+20%` 圓徽章＋桌面細雨圖示）
- [x] `assets/ui/icon-coin.png` — **山谷金幣**（雙端資源條金幣圖示）
- [x] `assets/ui/icon-ticket.png` — **沙漏加速券**（雙端資源條加速券圖示）
- [x] `assets/ui/icon-pop.png` — **小鎮人口頭像**（雙端資源條人口圖示）
- [x] `assets/ui/icon-sound-on.png` / `icon-sound-off.png` / `icon-settings.png` — **3D 銅製留聲機聲音開關與齒輪設定圖示**

---

### ✅ P5（已完成）：Commercial V4.7 雙端排版精修 & PWA App 化
- [x] **全遊戲對話框 9-Slice 統一**：教學對話框（`.ftue-bubble`）、Skip 按鈕、封面卡（`.splash-card`）、覆蓋確認框、Dev 面板與所有彈窗統一套用 `panel-frame.png` / `ui-pill-9slice.png`。
- [x] **全屏／半屏／手機三端零重疊排版**：半屏頂部資源條保持置中單行不拉橫；手機底部 6 格 Dock 鎖定正方比例置中不拉闊；FTUE 教學框與 Skip 按鈕於三端皆不遮擋頭像與資源列。
- [x] **英倫古風弧形絲帶與等級印章**：`Earl Grey Valley` 採用 `Fraunces`（Rounded Serif）沿 3D 絲帶弧形上下置中排列；`Lv.` 採用優雅小撩草字體鎖定置中於金色花瓣印章內。
- [x] **全場景微縮細節校準**：縮小 3D 居民與茶杯氣泡比例；收緊最小縮放（`minZoom: 1.28`，滑輪約 5 下）；實圖像素重校 6 座建築煙囪與甜品屋煙囪；重校鐘樓等距細指針；水車磨坊／噴水池改為純柔邊水霧水花；移除拱橋幾何雜線與屋頂實心黃點。
- [x] **全套 PWA App Icons & Manifest**（`assets/icons/` + `manifest.webmanifest`）：
  - `favicon-16x16.png`、`favicon-32x32.png`、`apple-touch-icon.png`（`180×180` 暖奶油實底 `#F2EFE3`）、`icon-192.png`、`icon-512.png`，並已接入 `index.html` 與 `manifest.webmanifest`（`display: "standalone"`），已推送至 GitHub Pages 供手機「加入主畫面」獨立啟動。

---

### ✅ P6（已完成）：3D 貼地鐵路石橋、山丘隧道與溪流貫穿
- [x] `assets/terrain/railway-bridge.png` — **新版貼地低矮 3D 英倫石砌鐵路小橋**（`512×339`，套用微幅 `scaleY = 0.96` 精準平行 2:1 鐵軌，拱洞居中對齊溪流，拱橋段自動略過程式灰色碎石底防穿模）。
- [x] `assets/terrain/railway-tunnel.png` — **左上角英倫石砌山丘火車隧道**（`512×310` 標準 2:1 等距，鐵軌自洞口延伸而出不穿透山丘後方，蒸汽火車進站時於洞口以等距半平面 `clip` 遮罩自然駛出）。
- [x] **溪流向北貫穿延伸**：`gx === RIVER_X` 河道由北界（`vis.minY`）連續延伸穿過鐵路小橋底直通東南，並保持河道與隧道山丘區域無雜樹遮擋。

---

## 四、換電腦接力快速指令

```bash
git pull origin main
```
拉取最新進度後，直接打開對話指示：
> 「請先閱讀 `ROADMAP.md`，目前 P0–P5 已全部完成並上線 GitHub Pages，接下來我們繼續處理 **P6（接入 3D 火車軌石拱橋）** 或進行新一輪玩法／細節打磨！」
