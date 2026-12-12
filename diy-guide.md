# 《伯爵茶山谷 Earl Grey Valley》自助修圖與 UI 微調操作手冊（慳 Token 備忘）

> 本文件放在專案根目錄，隨時可用記事本或 VS Code 打開查閱，不怕關閉對話後遺失步驟。

---

## 一、自己重新退地／修圖與替換

### 1. 圖片檔案位置
- **遊戲現用圖片資料夾**：
  `c:\Users\fuyif\Documents\AI Projects\earl-grey-valley\assets\`
  - `assets\ui\` — UI 框架、木板、按鈕底、HUD 與 Dock 圖示
  - `assets\buildings\` — 14 座建築、水車拆層、VIP 熱氣球
  - `assets\characters\` — 4 款 3D 居民、莊園主與管家頭像
  - `assets\crops\` — 農作物貼圖
  - `assets\products\` — 12 款工坊製成品
  - `assets\materials\` — 4 款建材圖示
  - `assets\nature\` — 樹木、花叢、茶園籬笆
  - `assets\terrain\` — 草地、石板路、溪流、農田、石橋、擴地路牌
  - `assets\trains\` — 蒸汽火車頭與車廂

- **未切圖／未退地前嘅原始上傳圖（備份位置）**：
  - `C:\Users\fuyif\.gemini\antigravity\brain\0166f747-c83e-4972-b103-e23a95a104b6\.user_uploaded\`
  - `C:\Users\fuyif\.gemini\antigravity\brain\24d1cb56-fae5-4ea1-be20-193b46b4009a\.user_uploaded\`

### 2. 操作步驟（改完自動生效，唔使改 Code）
1. 用免費網頁版修圖工具 **[Photopea](https://www.photopea.com/)**（免安裝，瀏覽器直接用）或 Photoshop / GIMP 打開圖片清理白邊。
2. **匯出為透明背景 PNG**，直接覆蓋儲存為 `assets\...` 入面**原本同一檔名**。
3. 返去瀏覽器按 **`Ctrl + F5`**（強制重新整理清快取）即刻見到新圖。

### 3. 圖片尺寸與比例要求（點睇原圖 SIZE？）
- **一般圖片（建築、圖示、角色、農作物）**：**唔需要像素 100% 一模一樣**，最緊要係「**長寬比例**」同原圖接近並保持緊貼裁切（Tight Crop），程式會自動縮放。
- **唯一例外（3 張 9-Slice 框架圖）**：`ui-pill-9slice.png`、`ui-dock-tray.png`、`panel-frame.png` 因 CSS 寫死切片像素，重畫時**像素尺寸最好跟足原圖**，否則四角銅釘或邊框會拉變形。
- **點睇原圖尺寸（最快 2 招）**：
  1. **Windows 檔案總管**：滑鼠指住舊圖（或 **右鍵 → 內容 → 詳細資料**），睇「**尺寸（Dimensions）**」（例如 `512 × 420`）。
  2. **Photopea 套框法（最穩陣）**：用 Photopea 打開「舊圖」，把新修好嘅圖貼上去疊住舊圖對齊大細，再隱藏舊圖層匯出透明 PNG——100% 保證長寬比例同重心位一致！

### 4. 四大修圖注意事項
1. **嚴禁改檔名**：必須 100% 維持原檔名（全小寫英文＋連字號 `kebab-case`＋`.png`），切勿加空格、中文或大寫，否則推上 GitHub Pages 會 404。
2. **必須透明底 PNG**：不要存成 `.jpg` 或白底 PNG。
3. **保持緊貼邊界裁切（Tight Crop）與相近長寬比**：特別是建築圖與 9-Slice 框架（如 `ui-dock-tray.png`、`ui-pill-9slice.png`），若多出一大圈透明空白，畫面會變細或偏移。
4. **控制尺寸**：小圖示建議 `128×128`～`256×256`，建築約 `512px` 左右，確保手機載入流暢。

---

## 二、免費視覺化微調 UI（Visual CSS Editor 安全存檔法）

### 推薦免費工具
- Chrome 擴充功能：**Visual CSS Editor** 或 **VisBug**
- 或直接按 **`F12`** 使用 Chrome 內置 DevTools（Elements → Styles）

> **重要觀念**：瀏覽器擴充功能只會改動「畫面暫存」，按 F5 就會打回原形。必須用以下方法寫入獨立覆蓋檔先會永久保留！

### 最安全零風險 3 步存檔法（唔會整壞原版 `style.css`）

#### 第 1 步：建立獨立微調檔（只需做一次）
1. 在 `css\` 資料夾新增一個空白檔案：`css\custom-overrides.css`。
2. 打開 `index.html`，在 `<link rel="stylesheet" href="./css/style.css" />` **正下方**加多一行並存檔：
   ```html
   <link rel="stylesheet" href="./css/custom-overrides.css" />
   ```
   *(日後如想 100% 還原所有微調，只要清空 `custom-overrides.css` 即可，原版 `style.css` 完全無損！)*

#### 第 2 步：在瀏覽器視覺化調整並匯出 CSS
1. 打開遊戲預覽頁，開啟 **Visual CSS Editor** 點選要調整的按鈕／框，直接拉動位置（`top`/`left`/`bottom`）、大小（`width`/`height`）、留白（`padding`/`gap`）或字體大小（`font-size`）。
2. 調滿意後，點擴充功能內的 **Export / Copy CSS** 複製程式碼。

#### 第 3 步：貼入 `css\custom-overrides.css` 存檔並驗證
- **電腦版＋通用微調**：直接貼在 `css\custom-overrides.css` 內存檔。
- **純手機直屏（`< 768px`）微調**：必須包在 `@media` 括號內，避免影響電腦版：
  ```css
  @media (max-width: 767px) {
    /* 把只套用於手機版的 CSS 貼在這裡 */
  }
  ```
- **如貼上後發現無效**：在數值後面加上 `!important` 強制覆蓋，例如：
  ```css
  .hud-banner-zone {
    top: 80px !important;
  }
  ```
- 存檔後在瀏覽器按 **`Ctrl + F5`** 檢查結果。

---

## 三、自製背景音樂（BGM）規格與存放位置

### 1. 推薦音檔規格（電腦＋iPhone Safari＋Android＋GitHub Pages 100% 相容）
- **格式**：**`.mp3`**（全平台最穩陣；不要用 `.wav` 體積太大，也不要只用 `.ogg` 因部分 iOS Safari 不支援）。
- **位元率與取樣率**：**`128 kbps`～`192 kbps`**、`44.1 kHz` 立體聲。
- **長度與體積**：建議 **`60–120 秒`**（頭尾順滑適合循環 Loop），檔案大小控制在 **`1.5 MB – 3 MB`** 以內，確保網頁秒開。
- **音量**：建議偏柔和（約 `-14 LUFS` 至 `-16 LUFS`），避免蓋過收割、金幣與蒸汽火車汽笛音效。

### 2. 存放路徑與檔名（全小寫 kebab-case）
- 存放資料夾：`c:\Users\fuyif\Documents\AI Projects\earl-grey-valley\assets\audio\`（若未有 `audio` 資料夾直接新建）
- 主背景音樂檔名：**`bgm-valley.mp3`**
- *(選配)* 若日後想做落雨專屬音樂，可另存為 `bgm-rainy.mp3`。

### 3. 點樣接入遊戲（目前狀態提示）
- 現時 `js/audio.js` 係用 Web Audio API 程式合成八音盒，**放完 MP3 入去仲未會自動播**（只需改一次 `js/audio.js` 接上，之後以後再換新歌就直接覆蓋 `bgm-valley.mp3` 即刻自動生效！）。
- 放好 `assets\audio\bgm-valley.mp3` 後，喺主對話貼呢一句（極短最慳 Token）即可完成接駁：
  > 「我已放入自製背景音樂 `./assets/audio/bgm-valley.mp3`，請改 `js/audio.js` 讓開啟聲音時優先循環播放此 MP3（音量約 0.35、支援輕柔淡入淡出，讀不到檔案才降級播原本八音盒），並保留所有收割／金幣／火車汽笛音效。」

---

## 四、「絕對唔好郁」嘅檔案與設定清單

| 類別 | 檔案／位置 | 原因 |
| :--- | :--- | :--- |
| **等距透視與建築對齊數值** | `js/renderer.js` 內的 `TILE_W` / `TILE_H`（2:1 等距）、火車站／貨車 `scaleY`（`1.05` / `0.96`）、石橋與水車輪 `anchorX/Y`、籬笆 `scaleY: 0.87` | 全部為像素級實測校準，改動少許便會離地、斜歪或踩軌。 |
| **HTML 元件識別碼** | `index.html` 內所有 `id="..."`、`data-icon`、`data-hud-icon`、`data-ui-icon` | JS 靠這些名稱控制按鈕與更新資源數字，改名會令功能失效。 |
| **存檔鍵名與結構** | `js/state.js`、`js/save.js` 內的 `earl_grey_valley_save_v1` 與欄位名 | 改動會導致舊存檔無法讀取或報錯。 |
| **資產註冊表鍵名** | `assets/buildings/manifest.js` 左邊的 key 名稱 | 改錯名稱或大小寫會導致圖片 404。 |
| **9-Slice 切片數值** | `css/style.css` 內的 `border-image-slice` | 亂改會令木板銅釘或金框拉扯變形；微調 UI 只改位置、大小、間距與字體最安全。 |

---

## 五、日後再搵 AI 改 Code 或 Push GitHub 時記得加呢一句

當你之後再返去對話叫 AI 修改 UI 或推送上 GitHub 時，順口補多一句即可防覆蓋：

> 「我有自己修過部分圖片同喺 `css/custom-overrides.css` 做過微調，改 Code 同 Push 時請保留我嘅檔案唔好覆蓋。」
