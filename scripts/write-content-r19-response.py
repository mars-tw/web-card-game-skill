from pathlib import Path
import json
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r19'
g=json.loads((O/'release-gates.json').read_text(encoding='utf-8'))
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'))
temp=json.loads((O/'temporary-cleanup.json').read_text(encoding='utf-8'))
frames=json.loads((O/'checks/frame-times.json').read_text(encoding='utf-8'))
rows='\n'.join(f"| {i:02d} | `{x['path']}` | {x['inspection']} |" for i,x in enumerate(review['entries'],1))
puzzles='\n'.join(f"| {d} | `docs/content/r19/phone-puzzle-{d}-playing.png` | `docs/content/r19/phone-puzzle-{d}-hint.png` | `docs/content/r19/phone-puzzle-{d}-failed-first.png` | `docs/content/r19/phone-puzzle-{d}-completed.png` |" for d in ['fallen','shield','shelter','taunt','spell','cross'])
p95='、'.join(f"{x['width']}×{x['height']}：{x['median']:.2f}ms" for x in frames['result'])
text=f'''# 裂潮卡牌｜新內容第 19 輪

版本 **0.31.0**，本機分支 **main**；工單 2026-10-18，執行 2026-10-21～22。只修正既有三項內容，新增生成美術 **0 張**。**VERIFIED：{g['groups']} 組本機檢查全綠，R19 真實瀏覽器操作 {g['r19_browser_checks']} 項通過。BLOCKED：Muse ≥8 複評、實體裝置、真人／親子試玩及乾淨獨占機效能尚未取得。**

## 三項內容與入口

**六道潮汐殘局**：港口「六道潮汐殘局」或對戰研習入口。首屏只留一行目標與潮能差值，中央移除觀察問題，原句完整放進「目標／提示」→「查看觀察提示」。另有獨立「查看完整解法」，不需先點提示。第一次失敗只列未達條件和實際殘餘；第二次失敗改提示可展開兩種協助，但仍不自動洩題。結果首屏以勾／叉分開標示敵英雄歸零、敵陣清空、指定隨從存活，成功另有關鍵因果句。嘲諷僅在真有 taunt 的牌出現，390×844 圖示至少 24px 並附「嘲諷」，詳情同名。

**潮汐預報／雙潮錨**：港口「潮汐預報」→「新航題：雙潮錨」。反轉前兩回合的潮向，繼續前可撤回。摘要明寫本回合／下回合、施潮、直接攻擊與隨從交換；數值及目標標記使用同一盤面推算，撤回一併還原。預報每次更新立即重算頂欄預留高度，避免等待延後觀察回呼時遮住英雄；新幾何斷言逐張確認完整頂欄不與英雄列相交。正常實玩先退潮的路線，經第二回合漲潮及直接攻擊，到第 3 回合真實切換漲／退潮。當下潮能 1/6 未滿，施放按鈕仍禁用，沒有假造免費潮能；最後由騎士直擊收尾。完成首屏呈現敵英雄 9→0 與逐段扣血來源，傷害歷史經檢核後隨離線 checkpoint 保存；舊紀錄缺來源時不倒推。

**茉恩的退潮考驗**：港口同名入口；首戰真實通關後，再進入再次挑戰。士兵拆盾、弓箭手削血後點騎士，可選「交換：讓牠治療」或「阻止治療」。標題與決策框統一「選擇路線：讓牠治療／阻止治療」，CSS 產生的舊指令也已移除。阻止路的蓄勢格為「餘波待命：將 −2」，命中才扣英雄血，之後顯示「反攻 −2（20→18）」；三格都沒有「英雄保全」。讓牠治療路最後英雄 20、騎士 1，回復明指茉恩；阻止路最後英雄 18、騎士 4。兩個按鈕有外框及真實按壓態，實測命中區皆 ≥44px，兩路重載均不重扣餘波或治療耗潮。

## Muse 五項逐條驗收

| 唯一清單 | 本機結果與原尺寸證據 |
|---|---|
| 1 茉恩英雄標籤與路線指令 | VERIFIED。`phone-moen-prevented-anticipation.png` → `phone-moen-prevented-impact.png` → `phone-moen-prevented-completed.png`；`phone-moen-triggered-decision.png`。R19 測試檢查真實 HP、共同標籤、CSS 產生文字及三態不存在假保全。 |
| 2 六題 playing 中央移除問題、hint 保留原句 | VERIFIED。下表逐題兩態對照；R19 測試逐題檢查中央不含原問題，而提示頁含完全相同句子，仍能不看解法完成。 |
| 3 預報白話、完成來源與第 3 回合 | VERIFIED。`phone-twin-reversed.png`、`phone-twin-next-preview.png`、`phone-twin-undone.png`、`phone-twin-first.png`、`phone-twin-second.png`、`phone-twin-third-free.png`、`phone-twin-third-playing.png`、`phone-twin-third-choice-ebb.png`、`phone-twin-third-choice-flood.png`、`phone-twin-completed.png`。反轉／撤回比較完整摘要、血值、潮向與目標標記；逐段 9→7→4→2→0 與實際傷害一致。 |
| 4 嘲諷圖示 ≥24px、文字、詳情與真狀態 | VERIFIED。`phone-puzzle-cross-playing.png`、`phone-puzzle-taunt-playing.png`、`phone-puzzle-taunt-detail.png`。自動比對所有牌的 keywords 與圖示 UID，無 taunt 者不顯示，測量圖示尺寸及詳情關鍵字。 |
| 5 錯解分層、回復主詞、按鈕外框與按壓 | VERIFIED。`phone-puzzle-cross-failed-first.png`、`phone-puzzle-cross-failed-second.png`、`phone-puzzle-cross-failure-observation.png`、`phone-puzzle-cross-failure-solution.png`；`phone-moen-triggered-completed.png`、`phone-moen-triggered-pressed.png`。採更保守的主動展開：第二次也不自動顯示完整解法。 |

上表省略的路徑前綴均為 `docs/content/r19/`。完整原尺寸來源及 SHA-256 見 `capture-sources.json`；所有手機圖為原生 390×844，沒有拼貼、縮放或補畫盤面。

| 六題 | playing | hint | 失敗 | 完成 |
|---|---|---|---|---|
{puzzles}

## 15 張精選逐張檢視

精選每項各 5 張，殘局優先補上上輪未見的四題 playing 與主動展開提示，均已逐張開啟檢視；檔案以 01–15 排序，來源及雜湊在 `review-index.json`。受 15 張限制，六題完整四態另存原圖，不宣稱精選中逐題出現所有狀態。審查直接使用 `docs/content/r19/review-set/`。

| 順序 | 原尺寸路徑 | 實際檢視結果 |
|---|---|---|
{rows}

## 測試、靜音與 R67

`npm test`、`npm run verify:local:rules`、CI 實用的 `npm run test:ci:e2e`、`npm run test:e2e`、`npm run test:rwd`，加上 R6–R12 專用檢查（R13–R19 由 CI 完整執行）、離線、動態時序、控制清理、實際存檔匯出、效能等，共 {g['groups']} 組全綠。清理舊媒體後的測試工作區也同步移除相同檔案。既有測試同步了版本、15 個控制及具名路線的精確文字；復盤工具改為點選外層標題，並逐一展開、檢查、還原內層提示，保留原有尺寸與可讀性斷言。每組完整輸出與退出碼在 `docs/content/r19/checks/`，`current-results.json` 與 `runtime.json` 綁定同一份最終程式；{g['javascript_syntax']} 支 JS 語法檢查、秘密模式掃描零命中，版本及離線 cache 已同步。

全程只用 headless，所有瀏覽器共用強制 `--mute-audio` 的啟動器；音訊以程式檢查 paused／muted。沒有可見瀏覽器、喇叭播放、通知音、對外派工、推送或部署。一次只跑一個瀏覽器及本機伺服器，測完即關。

三跑中位 frame p95：{p95}，均 ≤18ms。這是並發機器的參考量測，不能當成乾淨機或真機效能證明。

R67 入場 raw SHA-256 與 HEAD 差異確認只有 CRLF／LF；R17 已把預設驗證輸出改到忽略目錄，歷史檔保留入場的原始位元組，未以換行正規化覆寫。本輪加上硬性禁止 `CARD_EVIDENCE_OUTPUT` 指回 R67 歷史目錄，且輸出明定 LF；連跑兩次真正預設驗證都退出 0，另外驗證歷史路徑覆寫會被拒絕，原始 raw hash 始終不變。沒有覆寫或提交使用者既有的 `docs/evidence/R67/gates/visual-assets.json`。證據 `r67-integrity.json`。

最後讀回亦確認舊美術驗證器會回寫兩份 manifest。本輪已把測試工作區的 `docs/art` 改為實際拷貝，重跑 `local-rules` 全綠；兩份來源 manifest 保持與 HEAD 逐位元相同，證據 `validator-write-isolation.json`。針對性檢查只匯出當次實際執行的量測與截圖，避免舊基線覆蓋當次證據。

## 清理與交付

已刪被取代的舊輪媒體 **{g['cleanup_files']} 檔／{g['cleanup_bytes']:,} bytes（{g['cleanup_bytes']/1024/1024:.2f} MiB）**，清單與逐檔雜湊在 `cleanup.json`。保留各輪 Markdown、商店圖、{g['protected_files']} 個入場未提交檔，以及仍由歷史驗證／manifest 讀取的媒體；各檔保留原因亦逐項列明。沒有刪既有未追蹤檔。

本輪自建測試工作區與中間輸出累計已刪 **{temp['count']} 檔／{temp['bytes']:,} bytes（{temp['bytes']/1024/1024:.2f} MiB）**。只刪本輪明確擁有的路徑，未掃除其他線路的暫存；瀏覽器自己管理的暫存 profile 在關閉時釋放，未把無法量測的空間加入上述數字。本輪未建立備份資料夾或匯出包，本輪測試工作區已移除；既有未追蹤／忽略目錄依保留要求未刪除。

新增商店截圖：`docs/store/screenshots/content-r19-twin-1290x2796.png`、`docs/store/screenshots/content-r19-twin-2064x2752.png`。既有商店截圖均保留。美術新增 0 張，沿用夜海紫／珊瑚銅與既有畫作，manifest 為 `docs/art/ASSET_MANIFEST_CONTENT_R19.json`，沒有杜撰生成工具。

繁中文案修正：原句「確認交換或取消」會把返回操作當成路線，改為具名選路；「英雄保全」與待命傷害矛盾，改成待命／命中收據；「追加回復 2 血」缺主詞，改「茉恩追加回復 2 血」；「潮／直／換」難懂，改「施潮／直接攻擊／隨從交換」。數字與遊戲規則未因文案修改而變更。

## 未完成與風險

- **BLOCKED**：尚無 Muse ≥8 複評。工程驗收通過不等於評審已給分。
- **BLOCKED**：實體手機／iPad、真人／親子試玩、乾淨獨占機效能，需裝置、參與者及獨占測試時段。
- **BLOCKED**：GPT 提出的弓箭手、狼之正式攻擊／受傷／死亡姿勢幀仍缺；`pose-player.js` 已保留可替換流程，既有士兵與騎士幀沿用。數值命中、護盾消耗與茉恩三態截圖不能冒稱補齊其他角色動畫。本輪只修正既有內容，未增加玩法或假動畫。
- **Apple 4.3 風險：高**。這是本機自評：潮汐機制已有辨識度，但第一眼仍是奇幻卡牌對陣；未取得 Apple、跨作品盲測或第三方核可。
'''
(R/'docs/CODEX_RESPONSE_CONTENT_R19.md').write_text(text,encoding='utf-8',newline='\n')
print('VERIFIED wrote R19 delivery report')
