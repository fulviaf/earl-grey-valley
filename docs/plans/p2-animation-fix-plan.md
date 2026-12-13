# P2 動畫穿幫與比例修正計劃（水車磨坊 & 石雕噴水池）

根據你提供的兩張實機截圖，我們已精準定位所有視覺違和感與穿幫成因，並整理以下無損存檔的修正方案。

---

## 問題診斷

1. **百年水車磨坊（水車輪扁平、不立體、違和）：**
   - 目前僅將正視角 2D 平面 PNG 直接做單層 2D 斜切（`ctx.transform`），缺乏 **3D 輪緣厚度、背面陰影輪框、投射在牆面的立體陰影** 與 **正面突出軸心蓋**，視覺上像一張貼在牆上的扁紙片。
   - 另外 `watermill-body.png` 煙囪上方原本畫了一小撮靜態假白煙，與程式動態煙霧重疊。

2. **廣場石雕噴水池（比例過大遮擋鄰近建築 + 水柱完全不匹配）：**
   - **比例過大：** `drawBuilding2x2` 預設將所有 2×2 建築寬度拉大到 `TILE_W * 2.18`（適合高屋頂建築），導致圓形寬底的 `stone-fountain-body.png` 遠超 2×2 菱形地基，直接壓住旁邊的「露天茶座玻璃花房」與農田。
   - **水流不匹配：** `stone-fountain-water-sheet.png` 本身是一張帶「獨立垂直中軸水管＋底部獨立圓水圈」的通用水流圖，疊在三層石雕噴水池上時，藍色假水管會直接穿過實心大理石柱、底部水圈會浮在半空，且水弧切過石盤邊緣。

---

## 修正方案（Proposed Changes）

### 1. 百年水車磨坊：3D 擠出立體水車輪 + 牆面投影 + 軸心蓋 + 清理假煙

#### [MODIFY] [js/assets.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/assets.js) & [js/renderer.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/renderer.js)
- 在 Phase 3 `parts` 旋轉渲染引擎新增 **3D 擠出厚度堆疊（`extrudeDepth`）＋ 牆面投影（`wallShadow`）＋ 正面立體軸心蓋（`hubCap`）**：
  1. **牆面接觸投影：** 先於水車輪背後沿牆面法線偏左上位置，繪製柔和半透明暗影，令水車輪真正「離牆懸掛」而非貼平牆紙。
  2. **多層 3D 厚度擠出（6 層立體堆疊）：** 沿等距右牆向外法線方向 `(dx, dy)` 由內往外繪製 5 層暗色陰影木質厚度層，最外層繪製原色 `watermill-wheel.png`（配合 offscreen 預先著色快取，確保 60fps 零卡頓）。水車輪與葉片即刻擁有真實 3D 圓柱與木板厚度！
  3. **正面突出木／黃銅軸心蓋：** 於輪心最頂層繪製帶高光陰影的立體圓柱軸頭，物理鎖住水車軸心。
  4. **精準校準角度與尺寸：** 微調 `isoScaleX / isoSkew / scale / anchorX / anchorY`，令水車輪圓心對齊磨坊木軸、底部葉片自然浸入溪流並配細緻水花。
- 清除 `assets/buildings/watermill-body.png` 煙囪頂部原本畫死的靜態小煙，只保留流暢動態白煙。

---

### 2. 石雕噴水池：修正 2×2 佔地比例 + 三層石盤精準對位物理水流

#### [MODIFY] [assets/buildings/manifest.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/assets/buildings/manifest.js) & [js/renderer.js](file:///c:/Users/fuyif/Documents/AI%20Projects/earl-grey-valley/js/renderer.js)
- **修正建築比例不遮擋鄰居：**
  - 為 `manifest.js` 建築設定新增可選 `spriteScale` 與 `baseOffsetY` 參數，將 `stone-fountain` 設為 `spriteScale: 0.72`（底部圓形石槽嚴格收斂在 2×2 菱形地基內，與旁邊的玻璃茶座及農田保留自然草地間距，**絕不再遮擋鄰近建築**）。
- **移除不匹配的通用水圖，改為「貼合三層石雕出水口」的細緻動態水流：**
  - 停用會穿過石柱的 `stone-fountain-water-sheet.png` 疊加層。
  - 依 `stone-fountain-body.png` 實際像素座標精準對位三層水景：
    1. **頂層金色雕飾微噴泉（`y = 8% → 15%`）：** 細緻清透的水柱由金色頂飾周圍輕盈噴出，精準落入最頂層小石盤水面。
    2. **中層石盤溢流（`y = 18% → 32%`）：** 6 道半透明水絲由頂盤邊緣自然滑落至中層水池，水面激起細小白色水泡環。
    3. **底層雕花缺口瀑布（`y = 37% → 62%`）：** 精準對準中層石盤前緣的 **6 個雕刻出水缺口**，繪製弧線優美的半透明落水弧線直入底層湖水綠大水池，並於每個落水點產生擴散的淡白漣漪與微光水珠。
  - **完全零假水管、零浮空水圈、零穿過實心石柱。**

---

## 驗證計劃（Verification Plan）

### 自動化檢查
- 執行 `node ...\scratch\verify.js` 確認語法、檔案路徑與遊戲核心循環 100% 通過。

### 實機畫面驗收（由我先用內置瀏覽器或截圖實測檢查，確認滿意再交畀你）
1. 檢查 **百年水車磨坊**：水車輪具有明顯 3D 厚度與牆面投影、轉動自然無壓扁紙片感、煙囪無雙重假煙。
2. 檢查 **廣場石雕噴水池**：體積完全落於 2×2 格內不遮擋旁邊玻璃茶座與農田；三層水流均由真實石盤缺口流出並落入真實水池，水面有自然漣漪。
