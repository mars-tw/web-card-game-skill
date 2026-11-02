# 裂潮卡牌 R81 回報｜核心手感與手機直式

2026-11-02，Claude Code 本機施工。基底 `307ce17`，版本 0.31.0 → **0.32.0**，PWA `card-battle-content-r19-v1` → **`card-battle-r81-v1`**。計畫見 `docs/OPTIM_PLAN_R81.md`。

## 狀態

- **VERIFIED**（本機）：五項修正、`npm test`、`npm run test:ci:e2e`、`npm run test:rwd`、效能腳本、秘密掃描。
- **未做／BLOCKED**：原生殼（`game-store-publisher/native-kit/apps/web-card-game-skill/web`）尚未用新版重建，iOS／Android 實機未測；乾淨獨占機的 p95 未測；人物逐幀姿勢（R20 缺件）仍缺；沒有獨立複審。
- 圖示未改：1024 原圖縮到 64px 時，三張金框卡牌仍可辨認，藍色浪花雖多但不搶主體；送審前換圖示的風險大於收益。

## 五項修正與前後對照

圖都在 `docs/evidence/r81/before|after/`，同一腳本 `scripts/capture-r81.js`、同一組固定盤面（騎士＋弓箭手對石巨人＋迅捷狼），headless Chromium、1x 解析度。改前圖取自 `307ce17` 的乾淨工作樹。

| # | 問題（改前） | 修正 | 對照圖 |
|---|---|---|---|
| 1 | 手機直式、橫式與 1024 寬時，右上設定舵輪鈕蓋住敵方血量 | 1100px 以下或高度 450px 以下，敵方英雄列右側讓出 60px | `02-hand-phone.png` |
| 2 | 「結束回合 ▶」在手機折成兩行（320 寬只剩 32px）；對手行動時只是變灰 | 按鈕固定一行；對手回合改寫「對手回合…」並同步 aria-label；首回合與「重抽起手牌」並排時，手牌鈕暫時只顯示張數，320／360 寬時裂潮鈕暫收成圓鈕 | `02-hand-phone.png`、`07-enemy-turn-phone.png` |
| 3 | 嘲諷徽記把石牆圖和字疊成一團，手牌中蓋住卡名 | 一般對戰改成卡名上方的石牆底紋橫條，字獨立顯示；手牌不再疊徽記，改由摘要第一個詞「嘲諷」加上原有的雙線外框表示 | `02-hand-phone.png`、`02-hand-desktop.png` |
| 4 | 手牌敘述被截成「登場即…」「對一個…」 | 新增 `templates/card-battle/r81-feel.js`，把關鍵字與主要效果整理成摘要（衝鋒·劇毒、3點傷害、戰吼回復2、全敵2傷…），只在詞與詞之間換行、最多兩行；完整敘述仍在「詳」與觸控確認面板 | `02-hand-phone.png`、`02-hand-desktop.png` |
| 5 | 勝負畫面手機下方約兩成是平塗紫色、標題 26px、勝敗幾乎同色 | 背景鋪滿；手機標題放大到 44px 以上；勝利改用金色漸層字加光暈，敗北改成去飽和的冷色港口與冷灰標題；尊重減少動態設定 | `09-victory-phone.png`、`10-defeat-phone.png` |

殘局研習（`data-content-active=true`）的嘲諷、敘述版面維持 R12～R19 原樣，相關測試沒有改動。出牌落地動畫原本就有（`.card.landing`），本輪沒有更動，`04-play-feedback-phone.png` 作為未退步的對照。

## 測試（實際執行）

| 項目 | 改前（`307ce17` 乾淨工作樹） | 改後 |
|---|---|---|
| `npm test` | 927 項通過、0 失敗 | 951 項通過、0 失敗（新增 R81 規則 24 項） |
| `npm run test:ci:e2e` | 1303 項通過後，`test-content-r12-offline.js` 等 Service Worker 逾時 30 秒中止（當時本機同時在跑截圖，判斷為負載造成） | 2595 項通過、0 失敗，含離線測試與新增 R81 瀏覽器 138 項 |
| `npm run test:rwd` | 33／33 零違規 | 33／33 零違規 |
| R81 瀏覽器守門跑在改前程式 | 73 通過、65 失敗（證明新測試抓得到這五個問題；背景鋪滿一項改前就通過，因為原本即為 cover，問題出在漸層） | 138／138 |
| 效能 `test-r67-performance.js --runs 3 --assert` | — | 通過：幀 p95 16.7ms（≤18ms）、首屏 2789ms（≤3000ms）；Fast 3G＋4 倍 CPU 節流單一設定，非獨占機，結果存 `docs/evidence/r81/performance.json`。沒有另外量桌機設定 |

新增測試：`scripts/test-r81-feel.js`（規則、版號、離線預快取）、`scripts/test-r81-feel-e2e.js`（12 個視口：設定鈕遮擋、底部按鈕重疊、結束回合單行、嘲諷橫條與卡名、手牌摘要、對手回合文字、勝負畫面）。兩支已接進 `test`、`test:e2e`、`test:ci:e2e`，另有 `npm run test:r81`。

### 舊測試同步

只改版號，沒有放寬任何斷言：`test-content-r13.js`～`test-content-r19.js` 的版本檢查 0.31.0 → 0.32.0；`test-battle-e2e.js`、`test-content-r15.js`～`r18.js` 的 PWA 版號字串改成 `card-battle-r81-v1`。`scripts/verify-content-r19.py` 與 `write-content-r19-response.py` 是 R19 的歷史收據，仍寫 0.31.0，沒有改；`npm run verify:local` 本來就缺歷史輸出無法完整重跑。

## 其他閘門

- 秘密掃描 `sk-proj-…／sk-…` 排除 `.git`、`node_modules`：0 命中。
- 出貨檔中舊 PWA 版號 `card-battle-content-r19-v1` 歸零（由 `test-r81-feel.js` 檢查）。
- 只在本機 commit，沒有推送、部署或呼叫商店 API。

## 還看得到、這輪沒處理的問題

- 手機對戰畫面在手牌收起時，下方戰鬥紀錄會出現被切掉半行的舊訊息，每日任務面板也占了一塊對戰空間。
- 手牌第一張與最後一張卡在 390 寬時會被左右邊緣切掉一部分（橫捲列表的起點）。
- 白板隨從（弓箭手、守線射手）沒有摘要，只顯示空白。

## 清理

- 刪除改前基線用的暫時工作樹（約 484MB）、測試產生的 `.audit-tmp/` Chrome 設定檔（約 1.4GB）、`docs/content/r12～r19` 與 `docs/store/screenshots` 的測試輸出（約 250MB，537 個檔案），並還原被測試改寫的 `docs/content/r13/acceptance.json`。
- 對照圖只留六組（`docs/evidence/r81` 共 6.8MB），其餘同一腳本可重現。
- `scripts/gen-art.ps1` 在工作樹顯示為已修改，是既有 CRLF 換行設定造成，內容未變，沒有提交。
