# 伯爵茶山谷（Earl Grey Valley）

一款以純靜態前端（HTML5 Canvas / CSS3 / Vanilla JS）製作、結合《夢幻小鎮 Township》加工訂單與《開心農場》滑動收割手感的英倫田園模擬經營遊戲。零 Build 工具依賴，直接雙擊 `index.html` 或部署至 GitHub Pages 皆可暢玩。

## 遊戲特色

- **正式遊戲封面與 60 秒互動新手教學（FTUE）**：開局呈現即時運作的 2.5D 山谷動態全景封面（支援 `Continue` 存檔摘要、`New Valley` 覆蓋保護與共用設定中心）；首次開局提供非阻塞聚光燈＋茶園管家 4 步引導（附加速示範收割與常駐 `Skip` 跳過鍵）。
- **商業級 3D 微縮英倫山谷與皇家 UI**：實裝 12 座透明去背 3D 微縮建築貼圖、無縫草地／石板路／溪流與立體雲朵迷霧，搭配奶油羊皮紙＋香檳金雙層雕花皇家介面、圓潤立體按鈕回彈、流光進度條與拋物線飛行收集動效（Game Juice）。
- **農田滑動一筆掃過 × 5 大茶點工坊 × 缺料跳轉**：支援電腦滑鼠與手機手指一筆掃過播種／收割 5 種作物；5 間特色工坊均設 3→5 格排隊槽與 12 種茶點配方；點擊缺料標籤可直接查看來源並一鍵切換播種畫筆聚焦農田或對應工坊。
- **雙線訂單 × 皇家熱氣球 VIP 限時事件 × 雙倉庫升級**：山谷快遞貨車（6 張即時訂單）＋復古蒸汽火車（3 箱運回建材與擴地契約）＋定時降臨的「皇家熱氣球 VIP 委託」（限時完成獲雙倍金幣、加速券並解鎖限定建築「維多利亞玻璃花房」）；糧倉／貨倉剩餘 `≤ 10` 格自動預警。
- **電腦＋手機觸控雙端適配**：支援單指拖曳地圖、雙指捏合縮放（Pinch-to-Zoom）、觸控預覽確認放置、手機直屏底部抽屜（Bottom Sheet）與 `44px+` 觸控熱區，支援加入手機主畫面全螢幕遊玩。
- **常駐目標追蹤卡 × Web Audio 音效 × 存檔與低調 Dev 面板**：左上角可點擊目標追蹤卡引導下一步；內建零外部檔八音盒／鋼琴 BGM 與互動音效、`earl_grey_valley_save_v1` 自動存檔、JSON 匯出／匯入及左下角低調 `Dev / Debug` 小齒輪（快捷鍵 `~`）。

## 本地遊玩與 GitHub Pages 部署

- **本地遊玩**：直接用瀏覽器雙擊開啟 `index.html` 即可運行（無需安裝 Node 或伺服器）。
- **GitHub Pages 部署**：將專案推送至 GitHub Repository，於 **Settings → Pages → Build and deployment** 選擇 `Deploy from a branch`（`main` / `/ (root)`）即可上線。

## 3D 貼圖資源與自訂擴充（路線 B）

本專案已內建並啟用 12 張去背 3D 建築 PNG（`./assets/buildings/`）、4 張地形與雲霧 PNG（`./assets/terrain/`）及 2 款英倫角色半身像 SVG（`./assets/characters/`），並由 `./assets/buildings/manifest.js` 統一管理（未列入者自動優雅降級為莫蘭迪 2.5D 幾何繪製，確保 100% 零 404 報錯）。如需追加或替換 `garden-tearoom.png`、`blossom-tree.png` 或自訂頭像 PNG，只需將全小寫 kebab-case 圖片放入對應資料夾並於 `./assets/buildings/manifest.js` 設為 `true` 即可生效。
