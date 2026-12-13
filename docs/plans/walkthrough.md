# 《伯爵茶山谷 Earl Grey Valley》商業級 V2 全面打磨完成報告

已按確認計劃完成 **Phase 1 → Phase 2 → Phase 3** 全部 18 項核心升級（保留現有 3D 資產與 `earl_grey_valley_save_v1` 存檔 100% 向下相容）。

## Phase 1：地圖擴大、高密度防誤觸與居民邏輯修正（#1, #5, #7）
- **寬幅 `24×20` 河谷地圖（#1）：** 於 [game-data.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/data/game-data.js)、[state.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/state.js) 與 [renderer.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/renderer.js) 擴增至 `GRID_W = 24, GRID_H = 20`，新增「晨霧東岸茶坡」與「遠山伯爵花園」2 塊可解鎖河東地皮；車站與貨車維持貼靠北緣，路軌過河東涵洞後自然沒入松林。
- **佈置模式「透明透視（X-Ray）」（#5）：** 於 [input.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/input.js)、[ui.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/ui.js) 與 [renderer.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/renderer.js) 加入一鍵「透明透視」切換，開啟時 2×2 高建築半透明虛化至 28%，方便直接點選藏在建築後方的石板路、農田與籬笆。
- **居民門前安全站位檢查（#7）：** 升級 [simulation.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/simulation.js) 的 `pickDoorstepSpot()`，逐格探測建築四周門前空位並嚴格過濾已佔用建築格，徹底杜絕居民卡在建築物中間冒出。

## Phase 2：徹底消滅 2D 幾何殘留與地圖動效升級（#2, #3, #4, #6, #8, #9, #16）
- **火車站／貨車皇家雕花名牌（#2）：** 升級為奶油羊皮紙漸層＋香檳金雙層細框＋微縮火車／貨車圖示與金色狀態提示點。
- **河流自然柔光波紋（#3）：** 移除生硬白色斜線，改為順著 `-26.57°` 河道緩慢流動的極低透明度柔光水帶與細碎陽光微閃點。
- **建造／種植柔塵動效（#4）：** 移除 2D 彩色實心幾何圓點，保留 Q 彈縮放回彈＋極淡暖白徑向微塵霧。
- **蜜糖屋微光花蜜（#6）：** 移除 2D 圓點蜜蜂，改為 3 顆極輕柔暖金花粉微光點。
- **收割飛出真實 3D 作物圖案（#8）：** 於 [juice.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/juice.js) 升級 `flyIconFromScreen`，收割與領取成品時直接以真實 3D PNG 縮圖沿拋物線飛往倉庫。
- **熟成農田改浮 3D 作物氣泡（#9）：** 移除 2D 黃色菱形框，改在熟成作物上方輕輕懸浮奶油金微光小圓徽章＋該作物 3D 縮圖直至收割。
- **工坊閒置待工提示（#16）：** 當工坊空閒且倉庫材料足夠製作至少一款配方時，於屋頂上方顯示柔和湖水綠「+」提示徽章。

## Phase 3：商業級遊戲 HUD 與底部抽屜重構（#10–#15, #17, #18）
- **主功能列純 ICON 化（#10）：** 底部功能列改為純圖示圓角大徽章（已預留 `./assets/ui/icon-*.png` 6 個 3D ICON 自動載入槽位，未放圖前優雅顯示矢量圖示）。
- **低矮底部橫向抽屜（#11）：** 建造、商店與工坊排隊改為貼底滑出的橫向卡片抽屜（無全屏黑幕），上方 60%+ 視野完整保留給實景山谷。
- **情境彈出純 3D 作物播種條（#12, #13）：** 平時隱藏釋放左下角畫面，點擊空農田（或由缺料來源跳轉）時於底部彈出純 3D 作物圓形圖示列（附庫存角標），點空白處自動收起。
- **目標進度卡升級（#14）：** 頂部目標卡加入流光可視化進度條與綠色「前往」按鈕。
- **左上角莊園主頭像＋4 款可換頭像（#15）：** 於等級條左側加入圓形燙金頭像框，點擊開啟里程碑面板即可於頂部一鍵切換 4 款頭像（支援後續無縫替換你新生成的 3 張 `avatar-*.png`）。
- **大圖示貨車訂單卡（#17）：** 貨車訂單需求改以 `44×44px` 3D 商品方格＋清晰 `持有/需求` 彩色角標呈現，缺料點擊同樣直達來源工坊／農田。


---

## V3 體驗精修與痛點修復（#1–#8）
- **#4 & #6 徹底解決彈窗吞點擊與無法橫向捲動：** 取消 0.45 秒無腦覆寫 `modalBody.innerHTML`，改為指紋比對＋原地更新倒數與進度條（`patchLiveModalTimers`）＋按住滑鼠保護（`isPointerDownInModal`）＋自動保存滾動位置，並為底部抽屜加上滑鼠滾輪橫捲與左右香檳金 `<` `>` 翻頁箭咀。
- **#5 兩步式播種流程：** 點擊熟成農田照舊即時收割；點擊空農田時若種子列未展開，會先彈出底部 3D 種子列供揀選，再點或一筆掃過才播種。
- **#3 底部功能列置中＋獨立按鈕卡片：** 6 顆 3D ICON 按鈕置中排列、各自獨立成帶厚底陰影的立體圓角奶油金按鍵（`56×56px`）。
- **#7 左上角一體化立體莊園主銘牌＋目標行：** 頭像改為凸出大圓角方框配底角 `Lv.` 徽章＋雙層稱號與帶數字流光經驗條，目標行圓角與留白完全統一。
- **#8 徹底清除磨坊水車輪 2D 幾何水花：** 移除空心白線橢圓與跳動圓點，改為純羽化低透明度徑向水霧自然融合溪流。
- **#1 & #2 預留槽位已接妥：** 於 `manifest.js`、`renderer.js` 與 `style.css` 預留 `panel-frame.png`（9-Slice）、`bubble-tea.png`、`bubble-craft.png`、`sign-ribbon.png` 自動接入點。

---

## V4 雙端商業級混合 HUD 重構（Mobile `< 768px` + Desktop `>= 768px`）
- **左上香檳金雕花銘牌＋第 2 行統合按鈕（[index.html](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/index.html)、[style.css](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/css/style.css)）：** 頭像方圓金框正上方加入香檳金雕花燕尾 Valley Ribbon，右側接立體凹槽綠金經驗條（內嵌顯示 XP 數值），第 2 行由左至右統一排列 `Lv.` 徽章、聲音與設定小圓鈕（點擊已阻止冒泡，不會誤開莊園主檔案）。
- **專屬中上置中「限時文字區（`.hud-banner-zone`）」：** 統一承載居民心聲卡片、天氣加成／系統 Toast 及自由佈置模式橫幅，保留適量上下呼吸間距；左側圓形 **VIP 熱氣球徽章（直接掛載 3D `vip-balloon.png`）**與**細雨限定 `+20%` 徽章（晴天自動隱藏）**順勢下移至限時文字區下方，100% 零遮擋。
- **手機直屏零重疊適配（`< 768px`）：** 右上改為直排 3 條精簡資源膠囊（金幣／加速券／人口，點人口可於限時區查看完整上限與幸福度）；隱藏右下放大縮小條（以雙指捏合縮放取代）並將 Dev 小齒輪移至右下安全位；[juice.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/juice.js) 同步支援手機直排資源條拋物線飛入動畫。
- **左下可收摺目標指南針（Dock 上一行）：** 電腦版預設展開半透明目標卡（點指南針可收摺）；手機版預設收摺為單顆帶紅點指南針圓章（點擊展開、點空白處或打開播種條自動收摺）。
- **5 款立體配色 SVG 優先＋P4 待換 3D PNG 標記（[icons.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/icons.js)、[ui.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/ui.js)、[ROADMAP.md](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/ROADMAP.md)）：** 已為指南針、雨雲、金幣、加速券、人口實作高質感立體配色 SVG，並預留 `data-hud-icon` 自動讀取 `./assets/ui/icon-*.png` 掛載機制與 `ROADMAP.md` P4 清單。
- **自動化驗證：** `node -c` 全部通過，`node scratch/verify.js` 全 10 項檢核通過（`ALL AUTOMATED CHECKS PASSED!`）。

---

## V4.5 全套 14 張純 3D UI 框架與 HUD 圖示實裝（P4 全清 ✅）
- **精準切圖＋安全泛洪去背（14/14 存入 `./assets/ui/`）：**
  - **6 件 3D UI 框架**：`ui-avatar-frame.png`（`254×244`，中央頭像窗口透明通透）、`ui-pill-9slice.png`（`390×145`）、`ui-circle-gold.png`（`212×212`）、`ui-circle-sky.png`（`209×208`）、`ui-dock-tile.png`（`180×181`）、`ui-dock-tray.png`（`389×143`）。
  - **8 粒 3D HUD 小圖示（`128×128` 透明 PNG）**：`icon-coin.png`、`icon-ticket.png`、`icon-pop.png`、`icon-rain.png`、`icon-compass.png`、`icon-sound-on.png`、`icon-sound-off.png`、`icon-settings.png`（齒輪中孔與指南針頂環孔均已精準清透，白雲與奶油面 100% 完整）。
- **商業級 3D 框架全面接入：**
  - 左上頭像套用 `ui-avatar-frame.png` 疊層，山谷稱號貼合上方弧形絲帶，`Lv.X` 置中於右下花瓣金印章最頂層（`z-index: 5`，徹底修復被頭像遮擋問題）。
  - 頂部資源條、手機右上直排膠囊、經驗條外殼、居民心聲、Toast 與目標卡全面套用 `ui-pill-9slice.png`（9-Slice）。
  - 聲音、設定、VIP 熱氣球與指南針套用 `ui-circle-gold.png`；手機落雨限定 `+20%` 圓徽章套用 `ui-circle-sky.png`。
  - 底部 6 格主功能列套用 `ui-dock-tray.png` 暖橡木托盤＋`ui-dock-tile.png` 奶油金圓角按鈕底盤，搭配圓潤商業手遊字體。
- **P4 完成與驗證：** 已同步勾選 [ROADMAP.md](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/ROADMAP.md) 的 P4 清單，並全數通過語法與 `verify.js` 檢核。
