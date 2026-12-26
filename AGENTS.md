# jp-post-size 專案規則

此為獨立的 GitHub Pages Web App（slug: `jp-post-size`）。先讀 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案以繁體中文進行 AI 協作與交接。

## 地區分類與介面語系例外（(A) 類硬地區限定）

- **地區代碼（ISO 3166-1 alpha-2）**：`JP`（日本國內郵政與メルカリ配送専用）。
- **分類歸屬**：依 `../webapp-kit/languages.md` 歸類為 **(A) 硬法規／硬格式地區限定 App**，於公開清單標記 `data-region="JP"`。
- **Beta 期語系豁免**：依 `languages.md` (A) 類地區限定豁免條款，Beta 版（`v001 · Beta`）產品內文 UI **僅提供日本母語（`ja`）與英文（`en`）**，其餘語系自動安全回退至 `en`；待未來拍板轉正前再視需求補齊 18 語系 UI。公開清單用 `tools/directory-names.json` 仍維持完整 18 語系簡短名稱。
- **法規與試算免責**：結果區與「？」說明頁須持續明確標示「僅供本機試算參考，非正式法律／稅務／契約意見」與運賃依據基準（2024-10-01 日本郵便改定、2025-11-10 ネコポス拡大、2026-10-01 クリックポスト／ゆうパケット改定、2026-12 メルカリ便基準）。

## 交付與維護重點

- **版本標示**：`version.js` 維持三位數 `v001` 格式；頁首採純文字不可點擊之 `v001 · Beta by TaiOne`（R042）。
- **單機與離線**：100% 本機零上傳計算，零外部執行期 CDN；`shipping.js` 須保留於 `sw.js` 預快取清單並自動內嵌至 `offline.html`。
- **更新與測試**：
  1. 預覽與單檔重建：`node tools/prepare-preview.mjs`
  2. 單元與規範驗證：`node --test tools/verify.mjs`
  3. 靜態與無頭煙霧：於 `../webapp-kit` 執行 `node tools/stability-lint.mjs jp-post-size` 與 `node tools/stability-smoke.mjs jp-post-size`
  4. 發布同步：於 `../webapp-kit` 執行 `node tools/publish-app.mjs jp-post-size --publish --queue`
