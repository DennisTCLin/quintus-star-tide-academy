# 循序學習與航季整合驗收

2026-12-05。基底 main 2230946e，PR #39 63d08aec，加航季修正 e18d0b7、跨裝置測試補正及抽題索引優化。

- 既有 6,764 筆題目審核紀錄及 templates 完全相同；87 筆新增審核紀錄。建置、內容稽核、注音及型別通過。
- 預設並行 npm test：1,774 通過，381 個需環境的測試略過。原 5000ms 逾時設定未變。初跑大量混合抽題測試超時，改為按年級/科目快取靜態題庫成員後原設定通過；仍即時檢查學校、退休題、已精熟與排除條件，沒有快取孩子狀態。
- 7 組全新隔離 PostgreSQL：nanyi-school-progress-cloud 2、study-review-cloud 4、child-account 6、school-curriculum-cloud 21、conquest-shared 15、conquest-npc-automatic 11、adaptive-capture-reservation-cloud 3，共 62 通過。舊跨裝置測試補上真實 super_admin 已教確認，保留安全出題及原獎勵斷言。
- Chrome 390×844、WebKit 820×1180：示範→基礎→應用→考題→下一概念通過，未提前公開答案，獎勵帳本前後相同，頁面錯誤零。
- Chrome/WebKit ×一年級/六年級 ×7尺寸，共28組群島首屏通過；動畫開啟，每尺寸實際tap進入群島再回港口，入口未遮擋、底部第二格、profile前後一致。
- App.tsx、ConquestHomeEntry.tsx、game-first-ui.css、adventure.ts、資料庫遷移檔案無差異。無重設正式孩子資料；未做逐戶正式資料快照比較。
- 使用者已回報原正式版實體 iPad 直向：首屏完整可見、一次點擊進入、動畫順暢。橫直向來回與更新後實機檢查仍待回報，不以模擬替代。

本地證據：output/release39-20261205/；建置及一般測試紀錄保存在同目錄。正式部署版本與煙霧測試另存 release-status.json、production-verification.json。
