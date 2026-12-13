# 《伯爵茶山谷》商業級全面打磨三步實作計劃

嚴格遵循**「先穩骨架與流程 → 再改商業級 UI、動效與限時事件 → 最後一步批量生圖並接入貼圖」**順序，全程維持純靜態前端（零 Build 依賴、全相對路徑小寫 `kebab-case`、`file://` 與 GitHub Pages 零報錯）並完全相容既有 `earl_grey_valley_save_v1` 存檔與雙端觸控。

```mermaid
flowchart LR
    S1["第一步：骨架與正式遊戲體驗\n(封面 / FTUE / 缺料跳轉 / 目標卡)"] --> V1["雙端驗收 1"]
    V1 --> S2["第二步：商業級 UI、Game Juice\n與皇家熱氣球 VIP 事件"] --> V2["雙端驗收 2"]
    V2 --> S3["第三步：批量生成並接入\n3D 建築 / 地形 / 管家頭像 PNG"] --> V3["最終全端驗收"]
```

---

## 第一步：正式遊戲體驗骨架與防中伏細節

> [!IMPORTANT]
> 本階段僅處理流程、鏡頭、教學與提示系統，**不生成任何圖片**，確保所有玩法邏輯與雙端排版先 100% 穩固。

### 變更模組
- **`[NEW] js/splash.js`**：入 Game 正式封面控制器
  - 啟動時畫布先完成「舊存檔場景」或「預設示範山谷」初始化與首幀渲染，再開啟緩慢全景鏡頭漂移（`EGV.RENDERER.setSplashDrift(true)`），杜絕空白畫面或開新局報錯。
  - 中央呈現英倫茶園徽章卡片：`Continue（繼續山谷）` 透過 `EGV.STORAGE.peekSaveMeta()` 顯示等級、稱號、人口與上次遊玩時間；`New Valley（開新山谷）` 偵測到舊存檔時先跳覆蓋確認框。
  - 封面與遊戲內**共用同一套 `Settings` 設定彈窗**（於封面時隱藏「返回封面」與「重播教學」等遊戲內專屬項目，於遊戲內完整顯示）。
- **`[NEW] js/ftue.js`**：前 60 秒輕量互動新手教學（FTUE）
  - 採**純視覺非阻塞聚光燈（`pointer-events: none` 高亮環，絕不攔截 `pointermove`／`touchmove` 滑動與拖曳手勢）**＋茶園管家對話氣泡＋右上角常駐明顯 `Skip` 按鈕。
  - 4 步引導與獎勵：
    1. **播種與一筆掃過收割（`+30 幣`）**：聚光燈指向空農田引導播種「阿薩姆紅茶葉」；播種後**自動將該批教學示範作物加速熟成（約 2.5 秒）**，立即切換引導玩家按住滑過熟成茶田連擊收割。
    2. **工坊加工與收成（`+50 幣`）**：聚焦「百年水車磨坊」，引導排隊製作並領取成品。
    3. **完成首張訂單（`+60 幣`）**：高亮「貨車／火車」完成出貨或裝箱。
    4. **建造或擴地體驗（`+80 幣`）**：高亮「建造」起第一間「英倫紅磚小屋」或驅散迷霧。
- **`[MODIFY] js/renderer.js`、`js/ui.js`、`js/simulation.js`、`js/storage.js`、`index.html`、`css/style.css`、`js/main.js`**：
  - **缺料來源提示與一鍵跳轉**：所有缺料標籤標示缺少數量（如 `缺 1`）且可點擊查看來源；若點選「前往農田並切換播種畫筆」，系統自動將 `selectedCrop` 切換為該缺料作物、關閉當前彈窗，並平滑移動鏡頭（`panToGrid`）對準農田區；若缺加工品則直接聚焦對應工坊（未建則開啟建造商店）。
  - **容量預警與呼吸提示**：糧倉／貨倉剩餘 `≤ 10` 格時「倉庫」按鈕顯示琥珀呼吸點並溫和提示；農田熟成、工坊待收、火車靠站皆顯示柔和呼吸／跳動徽章。
  - **常駐山谷目標追蹤卡**：置於左上角（封面、教學或建造／編輯橫幅顯示時自動暫避，零遮擋），點擊直達對應功能或聚焦建築。
  - **低調 Dev 齒輪**：將 `Dev / Debug` 移出主 HUD，收合為左下角低調半透明小齒輪（仍支援 `~` 快捷鍵）。

---

## 第二步：商業級皇家 UI、Game Juice 動效與 VIP 限時事件

> [!TIP]
> 在本階段將視覺質感從「乾淨工具風」躍升至「商業級英倫模擬手遊質感」，並補入中期節奏亮點，仍維持程序化佔位建築。

### 變更模組
- **`[MODIFY] css/style.css`、`js/ui.js`、`js/icons.js`**：英倫皇家雕花 Game UI
  - 彈窗與卡片升級為**溫暖奶油羊皮紙底色（`#FBF6EC`）＋ 香檳金雙層細雕花邊框 ＋ 立體投影**；按鈕改為圓潤厚邊立體高光樣式並加點擊回彈（`active: scale(0.95)`）。
  - 工坊生產、經驗條與火車進度條升級為**流光漸變進度條**。
  - 居民彩蛋與管家互動升級為**帶角色半身頭像框的英倫對話框**（先以精緻向量肖像佔位，第三步無縫換成 3D 頭像 PNG）。
- **`[NEW] js/juice.js` + `[MODIFY] js/renderer.js`、`js/simulation.js`**：全套 Game Juice 動效
  - **拋物線飛行收集**：收割作物、工坊收成或訂單入帳時，生成實體圖示沿貝茲拋物線飛入頂部金幣欄或底部倉庫／作物列，抵達時觸發 HUD 數字 Q 彈跳動。
  - **建造與播種 Q 彈回饋**：播種、放置或搬移建築落定時套用彈性縮放動畫（`squash & stretch`）與暖金／草葉微粒子迸散。
  - **立體蓬鬆雲朵迷霧**：將外圍未解鎖區域由半透明橢圓升級為多層立體受光蓬鬆雲海，解鎖時呈雲朵向四周散開動畫。
- **`[NEW] js/vip-event.js` + `[MODIFY] data/game-data.js`**：皇家熱氣球／VIP 品茶師限時事件
  - 每隔數分鐘（亦可於 Dev 面板一鍵召喚測試）由山谷邊緣緩緩降落**「皇家伯爵茶熱氣球」**，攜帶限時精品茶點委託（如 180 秒內交付指定茶點組合）。
  - 時限內完成可獲得**雙倍金幣＋沙漏加速券**，首次及里程碑完成更可解鎖限定裝飾建築 **`victorian-conservatory`（維多利亞玻璃花房，+28 幸福度）**，大幅提升中期遊玩期待感。

---

## 第三步（最後一步）：批量生成並接入 3D 微縮貼圖

> [!NOTE]
> 待第一步與第二步全部通過 Desktop（`1280×800`）與 Mobile（`390×844`）雙端驗收後，再一次性批量生圖與去背整合，零重複返工。

### 統一美術風格與目錄結構
- **風格指令鎖定**：`3D isometric miniature diorama, warm golden morning top-down sunlight, tactile British countryside matte clay & ceramic materials, isolated on pure solid backdrop for clean alpha extraction`
- **去背與尺寸規範**：所有圖片經去背透明底處理與標準尺寸最佳化（控制單張體積以確保 GitHub Pages 秒開），全部全小寫 `kebab-case`：
  - `./assets/buildings/`（14 張）：`watermill.png`、`tea-workshop.png`、`riverside-dairy-apiary.png`、`corner-bakery.png`、`chocolatier-gelateria.png`、`red-brick-cottage.png`、`lakeside-villa.png`、`clock-tower.png`、`valley-library.png`、`garden-tearoom.png`、`victorian-conservatory.png`、`train-station.png`、`stone-fountain.png`、`blossom-tree.png`
  - `./assets/terrain/`（4 張）：`grass-tile.png`、`cobblestone-tile.png`、`river-tile.png`、`cloud-mist.png`
  - `./assets/characters/`（2 張）：`butler-alfred.png`（山谷茶園管家半身像）、`vip-sommelier.png`（皇家品茶師半身像）
- **無縫接入**：更新 `./assets/buildings/manifest.js`（擴充支援 `buildings`、`terrain`、`characters` 清單）與 `js/assets.js`、`js/renderer.js`、`js/ui.js`，貼圖缺漏時仍自動優雅降級回程序繪製，確保 100% 零 404 紅字。

---

## 每階段驗收標準
1. **第一步完成後**：Node 語法＋邏輯檢查 PASS；雙端實測封面全景／覆蓋確認、共用設定彈窗、4 步 FTUE（含加速示範收割＋不擋拖曳＋Skip）、缺料跳轉自動切畫筆與聚焦農田、目標卡零重疊。
2. **第二步完成後**：實測奶油羊皮紙金雕花 UI、按鈕按壓回彈、拋物線飛行收集＋HUD 跳字、建築落成 Q 彈粒子、雲朵迷霧與皇家熱氣球 VIP 限時事件完成獎勵。
3. **第三步完成後**：全套透明底 PNG 貼圖載入成功、無白邊／錯位／比例失衡、Console 零 404 與零錯誤，更新 `README.md` 與 `walkthrough.md` 附實機截圖。
