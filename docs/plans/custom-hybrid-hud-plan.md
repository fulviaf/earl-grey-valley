# 《伯爵茶山谷》客製化雙端商業級 HUD 實作企劃（v2 修訂版）

![使用者最新修訂設計圖（含中上置中限時文字區與下移徽章）](C:/Users/fuyif/.gemini/antigravity/brain/0166f747-c83e-4972-b103-e23a95a104b6/.user_uploaded/media_1797052160024_dda422f8.jpg)

## 1. 框體質感與 5 款待換 3D PNG 圖示規劃

> [!TIP]
> **框體不需 GEN 圖**：所有香檳金雕花 Valley Ribbon、暖奶油雙層立體邊框、花瓣 `Lv.` 金章、立體凹槽經驗條與直排資源膠囊，均以 **純 CSS 多層光影＋輕量內聯 SVG** 精細還原，字長自適應不變形、Retina 100% 銳利。

**5 款 HUD 小圖示（先用立體配色 SVG，同時預留 3D PNG 無縫掛載點並寫入 `ROADMAP.md`）：**
實作時會在 DOM 預留 `data-hud-icon` 掛載機制（優先讀取 `./assets/ui/<id>.png`，未放入時自動顯示高質感立體配色 SVG），並把以下 5 項標記到 `ROADMAP.md` 作為「待換 3D PNG 清單」：

| 圖示項目 | 預留檔案路徑（kebab-case） | 目前呈現方式 |
| :--- | :--- | :--- |
| 目標指南針 | `./assets/ui/icon-compass.png` | 高質感立體配色 SVG（待換 3D PNG） |
| 細雨雨雲 | `./assets/ui/icon-rain.png` | 高質感立體配色 SVG（待換 3D PNG） |
| 山谷金幣 | `./assets/ui/icon-coin.png` | 高質感立體配色 SVG（待換 3D PNG） |
| 沙漏加速券 | `./assets/ui/icon-ticket.png` | 高質感立體配色 SVG（待換 3D PNG） |
| 小鎮人口 | `./assets/ui/icon-pop.png` | 高質感立體配色 SVG（待換 3D PNG） |

*(註：VIP 熱氣球徽章直接複用現有 `./assets/buildings/vip-balloon.png`，底部 6 格 Dock 繼續沿用現有 6 張 3D PNG。)*

---

## 2. 雙端排版規格總覽（含專屬「中上置中限時文字區」）

### A. 手機直屏模式（Mobile `< 768px`）

| 區域 | 位置與互動細節 |
| :--- | :--- |
| **左上主區** | **頭像方圓金框**（正上方掛**香檳金雕花 Valley Ribbon** 顯示山谷稱號）＋右側**立體凹槽經驗條**（內嵌顯示 `251 / 560 XP`）。<br>**第 2 行**緊貼下方由左至右：**花瓣金章 `Lv.X`** ＋ **聲音小圓鈕** ＋ **設定小圓鈕**。 |
| **右上區** | **直排 3 條精簡資源膠囊**：**金幣**、**加速券**、**人口**（左側凸出立體圓圖示；點擊人口膠囊可於限時文字區顯示完整人口上限與幸福度）。 |
| **中上置中・限時文字區** | **專屬橫向置中通道**（距頂部頭像／資源列留出約 `14–18px` 適量上下間距，不貼頂、不遮中央建築），統一承載：<br>1. **居民心聲卡片（`#villager-card`）**（暖奶油雙層金邊橫卡，附頭像＋獎勵＋心聲）；<br>2. **系統／天氣加成 Toast（`#toast-stack`）**（例如「細雨滋潤中 · 作物生長加速 +20%」）；<br>3. **自由佈置／放置模式橫幅（`#mode-banner`）**。 |
| **左側中上（配合下移）** | **順勢移至限時文字區下方**（距頂部約 `186px`，完全讓出限時文字通道）：<br>1. **VIP 熱氣球圓徽章**（3D 熱氣球＋倒數膠囊，僅於 VIP 到訪時顯示；點擊開 VIP 視窗）；<br>2. **細雨天氣圓徽章**（雨雲圖示＋`+20%` 膠囊，**僅於落雨時顯示，晴天自動隱藏**）。 |
| **左下區（Dock 上一行）** | 預設收摺為 **1 顆「目標指南針圓徽章（帶紅點）」**，平時不佔橫向寬度；點擊展開**輕量半透明目標板**（進度條＋「前往」鈕），再點指南針或地圖空白處自動收摺。 |
| **底部** | **6 格主功能 Dock 置中**，**隱藏右下角放大縮小條**（雙指捏合縮放），完全零遮擋。Dev 小齒輪移至右下安全位。 |

### B. 電腦寬屏模式（Desktop `>= 768px`）

| 區域 | 位置與互動細節 |
| :--- | :--- |
| **左上主區** | 與手機統一風格：**頭像方圓金框（上方香檳金雕花 Valley Ribbon）＋ 經驗條（顯示 XP 數字）**；**第 2 行**放 **花瓣金章 `Lv.X` ＋ 聲音小圓鈕 ＋ 設定小圓鈕**。 |
| **頂部正中** | 保留**完整單行資源條**（金幣／人口／幸福度／加速券／天氣），升級為同款暖奶油＋香檳金厚邊立體質感。 |
| **中上置中・限時文字區** | 位於頂部單行資源條正下方（留出約 `18–20px` 適量間距），統一置中顯示**居民心聲、天氣加成／系統 Toast 與編輯模式橫幅**，上下間距清爽。 |
| **左側（靠邊錯開）** | 頭像下方適度下移放置 **VIP 熱氣球圓徽章**（VIP 到訪時出現；天氣已於頂部資源條顯示，不重複）。 |
| **左下區（Dock 上一行）** | **「目標指南針（帶紅點）」**＋ **預設展開為精緻半透明目標卡**（顯示當前目標＋進度條＋「前往」），**點擊指南針可一鍵收摺／展開**。 |
| **底部** | **置中 6 格 Dock** ＋ **右下角幼身放大縮小條**（安全留白、絕不重疊）。 |

---

## 3. 預計修改檔案（Proposed Changes）

#### [MODIFY] [index.html](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/index.html)
- 重構 `.hud-top` 左上 `.profile-cluster`（加入香檳金雕花 `.valley-ribbon`、將 `#btn-audio` 與 `#btn-save-menu` 移至第 2 行 `.profile-sub-row` 與 `#hud-level` 同排）。
- 新增右上手機直排資源區 `.hud-mobile-stats`（金幣／加速券／人口，均掛載 `data-hud-icon`）。
- 新增中上置中統一容器 `.hud-banner-zone`（收納 `#villager-card`、`#toast-stack`、`#mode-banner`，確保三者在雙端都有一致且適量的上下呼吸間距、永不互相壓住）。
- 新增下移後的 `.hud-left-badges`（VIP 圓徽章＋落雨限定 `+20%` 圓徽章）。
- 新增左下 `.hud-bottom-left`（指南針圓鈕 `#btn-objective-toggle` 帶紅點＋可收摺半透明目標板 `#objective-tracker`）。

#### [MODIFY] [css/style.css](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/css/style.css)
- 實作全套 **Commercial V4 Hybrid HUD** 視覺樣式（香檳金雕花絲帶、花瓣金章、立體凹槽綠金經驗條、直排資源膠囊、中上限時文字通道、下移圓徽章與左下可收摺目標板）。
- 手機 `< 768px` 隱藏 `.camera-controls` 與頂部 `.hud-stats`、顯示 `.hud-mobile-stats` 與落雨圓徽章、Dev 齒輪移至右下安全位；封面 `#app.in-splash` 同步隱藏全部新 HUD 容器。

#### [MODIFY] [js/ui.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/ui.js) & [js/icons.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/icons.js)
- 在 `js/icons.js` 新增 5 款高質感立體配色 SVG 圖示（指南針、雨雲、金幣、加速券、人口）。
- 在 `js/ui.js` 同步更新手機右上 3 條資源、落雨徽章顯示切換、VIP 3D 熱氣球圓徽章、`data-hud-icon` 優先載入 3D PNG 機制，以及左下目標指南針的展開／收合與播種條互斥邏輯。

#### [MODIFY] [ROADMAP.md](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/ROADMAP.md)
- 新增 **P4 待換 3D PNG 小圖示清單**，明確記錄 `icon-compass.png`、`icon-rain.png`、`icon-coin.png`、`icon-ticket.png`、`icon-pop.png` 5 項資產。

---

## 4. 驗證計劃（Verification Plan）

### 自動化驗證
1. `node -c js/icons.js` 與 `node -c js/ui.js` 確認零語法錯誤。
2. 修正 `scratch/verify.js` 天氣測試索引並執行 `node scratch/verify.js`，確認全系統檢查通過。

### 雙端手動驗收（`http://127.0.0.1:4173/`）
1. **手機直屏（390×844 / 375×667）**：檢查中上限時文字區彈出「居民心聲」及「細雨加成提示」時，上下留白適量且完全不遮擋下方 VIP 氣球與落雨圓徽章；確認晴天時落雨圓徽章自動隱藏、左下指南針展開／收合流暢、底部 6 格 Dock 零遮擋。
2. **電腦寬屏（1280×720 / 1440×900）**：檢查頂部資源條置中、中上限時文字區清爽置中、左下目標卡預設展開於 Dock 上一行且可收摺、右下縮放條正常。
