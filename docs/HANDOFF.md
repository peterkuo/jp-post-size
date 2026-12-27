# jp-post-size 接手紀錄

## 目標與使用情境
- **產品名稱**：郵政・メルカリ最安送料判定（Japan Post & Mercari Cheapest Shipping，slug: `jp-post-size`）
- **版本狀態**：`v001 · Beta`（首發試作版；Beta 轉正前須依 `webapp-kit/docs/PERSONA-QA.md` 通過 5 角色黑盒假人驗貨並視需要補齊 18 語系）
- **地區分類（ISO 3166-1 alpha-2）**：**(A) 類硬地區限定**、`data-region="JP"`（日本國內郵政與メルカリ寄件専用）
- **介面語系豁免**：依 `webapp-kit/languages.md` (A) 類豁免條款，Beta 期內文 UI 僅提供 `ja`＋`en`，其餘語系回退至 `en`；公開清單 `tools/directory-names.json` 已填齊 18 語系名稱。

## 運賃規則基準與免責標示
- **日本郵便**：2024-10-01 郵便料金改定（定形 ¥110、定形外規格内／外、スマートレター ¥210、レターパックライト ¥430／プラス ¥600）及 2026-10-01 改定（クリックポスト ¥240／2kg／長辺34cm・3辺計60cm・ポスト投函、ゆうパケット一般一律 ¥360）。
- **メルカリ（匿名配送）**：2025-11-10 ネコポス規格拡大（長辺34cm・3辺計60cm・厚3cm・1kg・¥210）、2026-12 時点ゆうゆうメルカリ便・らくらくメルカリ便公式料金（含専用資材費切換）。
- **免責標示**：已於結果區底部及「？」說明頁標示僅供本機試算參考，非正式法律／稅務／契約保證。

## 檔案分工、資料保存、版本與快取機制
- `shipping.js`：純運費與三邊旋轉幾何計算模組（零 DOM 依賴，支援 `letterpack-plus`／`yupacket-post-mini`／`takkyubin-compact` 薄型マチ計算）。
- `app.js`：UI 狀態、Preset 快速範例、篩選器、`#l=...&w=...&h=...&g=...` 網址片段分享、4.5 秒可 Undo 重設（R099）、Top Layer Toast（R098）、`localStorage` 安全包裝（`schemaVersion: 1`）與 `window.onerror` 逃生鈕。
- `locales.js`：`ja`＋`en` 雙語字典。
- `sw.js`：雙快取隔離（`browser` 自動查版／`manual` 手動「檢查更新並安裝」），涵蓋 `./shipping.js`。
- `tools/offline.mjs`：產生純單檔 `offline.html`（自動內嵌 `shipping.js`、`locales.js`、`app.js`、`style.css`）。

## 單檔離線版產生與驗收、授權和素材來源
- 原創圖示：`tools/icons.mjs` 自製等角包裹與刻度尺極簡 PNG 圖示（180/192/512px），MIT 授權。
- 離線單檔：`offline.html` 由 `node tools/prepare-preview.mjs` 產生並通過 `tools/verify.mjs` 外部連線檢查（僅保留 `feedback` 與 `otherApps` 靜態連結）。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
# 於 ../webapp-kit 執行：
node tools/stability-lint.mjs jp-post-size
node tools/stability-smoke.mjs jp-post-size
node tools/catalog.mjs --add jp-post-size "郵政・メルカリ最安送料判定"
node tools/publish-app.mjs jp-post-size --publish --queue
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`peterkuo/jp-post-size`（Public，`main` 分支根目錄發布 GitHub Pages）
- 正式網址：`https://peterkuo.github.io/jp-post-size/`
- Pages 部署狀態（GitHub API 驗證）：`status: "built"`、`state: "success"`（deployment `8856217463`）
- 公開清單標記：`(A) 類硬地區限定` · `data-region="JP"` · `Beta`
- 公開目錄投遞箱：`publish-app.mjs jp-post-size --publish --queue` 已投遞至 `directory_queue`（待 `webApps` 公關窗口以 `directory-queue.mjs flush` 批次收錄）
- 本機測試清單：`catalog.local` 已透過 `catalog.mjs --add jp-post-size` 登記

## 統計、測試結果與待辦
- 統計：GoatCounter 僅於正式站 `https://peterkuo.github.io/jp-post-size/` 線上開啟時統計一次，排除參數、片段與離線使用。
- 已測項目（全部 PASS）：
  - `node tools/prepare-preview.mjs`（`Preview v001`，產生 `offline.html`）
  - `node --test tools/verify.mjs`（15/15 PASS：含 2026-10 改定運賃、旋轉不變量、離線單檔、`ja`/`en` 回退、18 語公開清單名稱、GoatCounter 隔離、孤兒控件）
  - `node tools/stability-lint.mjs jp-post-size --strict`（0 error, 0 warn）
  - `node tools/stability-smoke.mjs jp-post-size`（5/5 gates PASS：clean-load、corrupt-storage、3 viewports zero overflow、offline-mode、rapid-clicks）
  - `node tools/knowledge-check.mjs jp-post-size`（0 error, 0 warn）
  - 完整無頭 Edge CDP Hit-Test 與流程驗證（1280×800 及 390×844 `ja`/`en` 零溢位／零遮擋／手機按鈕 ≥44px、Preset、篩選、資材費切換、Reset＋4.5s Undo Toast、Help 彈窗、`file://offline.html` 實開互動）
- 已知限制與待辦：
  - 自本機直接連線 `https://peterkuo.github.io/jp-post-size/` 發生 TCP 連線逾時（`ConnectTimeoutError` / `curl (28)`），可能受限於本機網路對 `*.github.io` 之直連路由，建議使用者於手機／桌機瀏覽器實測正式站，並由 `webApps` 公關窗口執行 `directory-queue.mjs flush` 完成公開目錄收錄（記得標記 `data-region="JP"` 與 `Beta` 標籤）。
  - Beta 轉正式版前待補：5 角色黑盒假人驗貨（`PERSONA-QA.md`）與全 18 語系 UI 或正式語系例外核准。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
