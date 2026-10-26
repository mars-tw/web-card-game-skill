"""Write the closeout only after current-source gates and visual readback exist."""
from pathlib import Path
import json,re
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r18'
read=lambda n:json.loads((O/n).read_text(encoding='utf-8'))
gate=read('release-gates.json');assert gate['status']=='VERIFIED'
accept=read('acceptance-r18.json');inspection=read('review-inspection.json');review=read('review-index.json');cleanup=read('cleanup.json');perf=read('frame-times.json')
assert len(inspection['entries'])==15 and all(x['checked'] for x in inspection['entries'])
medians='／'.join(f"{x['width']}×{x['height']}：{x['median']:.1f}ms" for x in perf['result'])
rule_count=int(re.findall(r'VERIFIED R18 rules (\d+)',(O/'checks/unit.log').read_text(encoding='utf-8'))[-1])
rows='\n'.join('| '+str(i+1).zfill(2)+' | `'+Path(x['path']).name+'` | '+inspection['entries'][i]['note']+' |' for i,x in enumerate(review['entries']))
text=f'''# 裂潮卡牌｜新內容第 18 輪

版本 **0.30.0**，本機分支 **main**；工單日期 2026-10-18，執行日期 2026-10-21。本輪修正既有三項內容，新增美術 **0 張**。**VERIFIED：{gate['groups']} 組本機檢查全綠。BLOCKED：Muse 第 5 項的全量精選要求與 15 張上限衝突；尚無 Muse 8 分以上複評。**

**六道潮汐殘局**：港口「六道潮汐殘局」或對戰研習入口。首屏保留一行主目標及潮能差值；各題的觀察問題放進既有「目標／提示」入口，點「查看觀察提示」可讀，下一次才展開解法。原觀察提示節點移入可見入口，並提供各題的讀屏說明。錯解首行指出本次步數和未達條件，下一行才列殘餘；cross 改為指名敵弓箭手與獅鷲。嘲諷採既有牆圖示，移除難讀的微字，避開人物和牌名，詳情仍可讀完整關鍵字。

終局生命直接取自真實 Core 狀態；敵陣是否清空另標徽章。cross 的敵英雄確實受到漲潮 2 傷，由開局 2 變成 0，因此保留真實的 0，並補上「2→0（實際生命）」避免把英雄死亡與清場混讀。沒有為配合截圖觀感把數值改回 2。

**潮汐預報／雙潮錨**：港口「潮汐預報」→「新航題：雙潮錨」。三回合卡每張最多兩行，標示回合／潮向與預定、已反轉或已生效；第 3 回合直接寫自由選潮。盾與紅底 −1 貼在相應卡框外側；標題改用可讀狀態文字，雙潮錨畫作保留於進度區。放大標記限縮至雙潮錨，研習徽章調整也限縮至研習情境。反轉、撤回及實際兩潮沿用三列摘要，保留 R17 的摘要避讓與頭像／姓名保護。

**茉恩的退潮考驗**：港口同名入口；首次實玩通關後再進入再次挑戰。拆盾、弓箭手削血後，選騎士即可點兩個具名按鈕：「交換：讓牠治療」或「阻止治療」。前者透過正常施潮與交換保全英雄，最後為英雄 20、騎士 1；後者在判定時護住騎士，敵騎士實際命中才讓英雄承受既有反攻餘波，最後為英雄 18、騎士 4。兩路皆有綠色收益，選擇的是保護哪個目標。

預覽、英雄旁標籤及結果首屏使用同一結算模型。傷害事件保存來源與命中前後生命，後續治療也不能改寫「反攻 −2（20→18）」收據。早期存檔若缺少前後生命紀錄，會標示「舊紀錄」，不倒推或補造數字。茉恩旁與結算頁保留「治療已阻止」。復盤文字明指我方騎士的承傷，與英雄餘波分開。具名按鈕輔助字採 12px，聖盾數量標籤在主要手機盤面移到卡框側邊，新增幾何斷言確保不碰英雄列、卡牌、費用或詳情鈕。重載不重複扣血、耗潮或授盾；玩家選路後若改以真實交換擊倒敵騎士，指引也會跟著更新。已有聖盾時，交換預覽依實際護盾計算。

| Muse 唯一五項驗收 | 結果與原尺寸路徑，前綴 `docs/content/r18/` |
|---|---|
| 1 阻止治療成為有收益的選擇 | VERIFIED。`phone-moen-triggered-decision.png`、`phone-moen-prevented-decision.png`；兩路完成圖 `phone-moen-triggered-completed.png`、`phone-moen-prevented-completed.png`，騎士實際生命 1／4，不只英雄與敵潮數字不同。 |
| 2 茉恩結算回饋 | VERIFIED。`phone-moen-prevented-anticipation.png` → `phone-moen-prevented-impact.png` → `phone-moen-prevented-recovery.png`；命中格的英雄血量、反攻原因及敵方潮能同步更新，`phone-moen-prevented-resolved.png` 與完成頁保持一致。 |
| 3 白話三步預報 | VERIFIED。`phone-twin-reversed.png`、`phone-twin-undone.png`；各回合兩行，盾／−1 有目標與文字，頂部微小圖示已整理。`phone-twin-first.png`、`phone-twin-second.png` 為實際施潮結果。 |
| 4 終局語意與首屏負荷 | VERIFIED。`phone-puzzle-cross-playing.png`、`phone-puzzle-cross-wrong-result.png`、`phone-puzzle-cross-completed.png`；各題 `phone-puzzle-<id>-playing.png` 及 `-hint.png` 對照一行目標與移至提示頁的觀察問題。 |
| 5 六題四態與治療路都放進精選 | EXECUTED：24 張六題四態與兩張治療判定／完成原圖均有產出及索引。BLOCKED：至少需要 26 張，與「最多 15 張、三項平均分配」不能同時成立。已提出澄清，本輪維持硬上限 15 張；不宣稱評審可在精選資料夾逐題看完六題四態。 |

六題 id 為 `fallen`、`shield`、`shelter`、`taunt`、`spell`、`cross`；每題皆有原生 390×844 的 `phone-puzzle-<id>-playing.png`、`-wrong-result.png`、`-completed.png`、`-improved.png`，另有 `-hint.png`。錯序尚可繼續時，測試經正常提示頁結束本次挑戰，保留當下未達條件；沒有注入失敗或勝利盤面，也不把這些局面說成數學上不可挽救。完整來源、尺寸與雜湊在 `capture-sources.json`。

**Claude 指定必修**：兩條路都是可點的具名按鈕，命中區至少 44px；取消不再充當隱藏路線。英雄 −2 明確來自反攻餘波，準備格不扣血、命中格才扣血；結果文案、數字與傷害來源共用結算資料。沒有把「沒有反攻」留在阻止路的可見判定中。

**精選逐張檢視**：`docs/content/r18/review-set/` 固定 15 張原生 390×844，三項各 5 張。以下逐張由本線實際看圖，屬本機自查，未冒稱獨立 Muse 複評；SHA-256 在 `review-inspection.json`。

| 圖 | 檔名 | 檢查結果 |
|---|---|---|
{rows}

**測試 VERIFIED**：{gate['groups']} 組實際命令的最後退出碼皆為 0。包含 `npm test`、`verify:local:rules`、完整 `test:e2e`、CI 實際使用的 `test:ci:e2e`、RWD、R6～R18 專項、清理回歸、決策擷取、備份與效能。R18 規則 {rule_count} 項、瀏覽器 {accept['checks']} 項。命令、退出碼與凍結來源見 `checks/current-results.json`；所有失敗與重跑仍保留在 `checks/results.json` 及原始日誌，沒有刪除測試或放寬既有斷言。

執行入口為 `npm run verify:local`。舊出圖腳本只在隔離副本執行，沿用已安裝的 node_modules；沒有把這稱為另一次乾淨 CI 安裝。瀏覽器依序使用，所有 launch／persistent launch 皆由統一入口強制 `headless:true` 與 `--mute-audio`；音訊只查程式狀態，沒有開可見視窗或播放喇叭。

驗證期間，舊暫存副本的靜態檔曾消失，產生 404／恢復逾時，來源未確認；診斷在 `checks/static-files-disappeared.json`。改在本 repo 的忽略目錄 `.r18-verification/` 建立副本，執行時以 Windows 讀取 handle 保護靜態輸入，刪除探針得到 sharing violation 32。首次鎖定範圍包含驗證器要重建的縮圖，造成 PermissionError，後改只鎖不可變輸入。既有數值、時點與盤面不變性驗收均保留。為補正結算文案或看圖修正而停止的舊來源執行也另有明確紀錄；它們不列入最終通過來源。

R14 額外擷取腳本原先把操作視為舊版單一路線的取消。本輪改為同時驗證兩個具名按鈕的精確預覽值，仍獨立驗證 Core 的敵潮 1→2、治療 2 血及致死交換後無反攻；選擇阻止路時，預期快照僅增加精確的路線標記，所有原有盤面欄位、單位生命／盾、雙方潮能及已清除的選取狀態仍逐欄完全相等，沒有廣泛忽略欄位。

R7 離線補充測試曾在 30 秒內無法取得 service worker 控制權。305 個預快取檔案皆存在、沒有重複 URL；長名稱 profile 留下空快取及無註冊狀態，僅縮短測試 profile 名稱後，同一副本的離線操作恢復通過。推測與 Windows 路徑長度相關，未修改遊戲的快取邏輯、30 秒限制或任何完成斷言；對照見 `checks/service-worker-profile-comparison.json`。

**效能 VERIFIED（並發參考）**：兩種尺寸各 3 跑、每跑 240 個 rAF 間隔，p95 三跑中位為 {medians}，均 ≤18ms。原始每跑資料與最大間隔見 `frame-times.json`，R67 另有 `performance-r67.json`。這不是實體裝置或乾淨獨占機況證據。

**美術與商店 VERIFIED**：新生成美術 0 張，生成工具呼叫 0 次。主要重用素材雜湊在 `docs/art/ASSET_MANIFEST_CONTENT_R18.json`，呈現規則在 `docs/art/ART_DIRECTION_CONTENT_R18.md`。新增商店圖 `docs/store/screenshots/content-r18-twin-1290x2796.png`、`content-r18-twin-2064x2752.png`，均原生擷取，既有商店圖全部保留。三視口 before／after 在 `docs/evidence/content-r18/`；before 是入場 HEAD 的 R17 原圖，沒有冒稱本輪重拍。

**清理 EXECUTED／驗證 VERIFIED**：逐檔核對絕對路徑、HEAD、雜湊與引用後，刪除 {cleanup['count']} 個被取代且未修改的追蹤媒體，工作樹移除量 {cleanup['bytes']:,} bytes（{cleanup['bytes']/1024**2:.2f} MiB）。不是扣除本輪新增證據後的淨回收量，Git 歷史也仍保留。{len(cleanup['kept'])} 個有程式／驗證引用或保護條件的媒體保留，逐筆原因與引用者見 `cleanup.json`。所有歷史 Markdown、評審、商店圖與入場未追蹤檔保留。清理後全部檢查已重跑。

**原檔保護 VERIFIED**：{gate['protected_files']} 個入場保護檔與既有商店圖全部符合入場 SHA-256，差異 0。暫存資料消失後，已在 `.r18-verification/entry-originals` 重建逐檔符合入場雜湊的實體備份；詳見 `protected-backup-readback.json`。這不等於修復 R17 已記錄的 8 張更早原圖缺口，本輪沒有原始相符備份，該歷史缺口仍保留。

R67 原變動純屬 CRLF／LF；既有預設輸出已指向忽略目錄。本輪連跑兩次預設驗證皆退出 0，原檔 raw SHA-256 不變，另加 `*.json text eol=lf` 固定 JSON 入庫換行。沒有覆寫或提交入場已變動的 `docs/evidence/R67/gates/visual-assets.json`；詳見 `r67-integrity.json`。

**最後閘門 VERIFIED**：{gate['javascript_syntax']} 個 JavaScript 語法檢查通過，本輪 Python 可編譯，指定秘密模式 0 命中，`git diff --check` 通過。維持 MIT、免費、離線、無廣告、無內購、無帳號與無新增第三方 SDK；只有本機 commit，沒有推送、部署、商店後台操作或外部派工。

本輪繁中文案直接套用 mode 2：

| 原句／呈現 | 原因 | 改成什麼 |
|---|---|---|
| 「確認交換／取消」代表兩路 | 路線藏在取消中 | 「交換：讓牠治療」「阻止治療」兩個具名按鈕。 |
| 沒有反攻，但英雄少 2 血 | 扣血來源不明 | 命中時與結算保留「反攻 −2（20→18）」；復盤指明騎士承傷與英雄餘波。 |
| 三回合卡多行術語 | 掃讀困難 | 回合／潮向加狀態，兩行完成。 |
| 錯解只寫未達目標 | 未指名失敗條件 | 步數後列清場、英雄歸零或指定隨從存活的缺口。 |
| 「兩線都剩 1 血」 | 對象不明 | 指名敵弓箭手與獅鷲。 |
| 終局只列英雄 0 血 | 容易與清場混讀 | 真實生命＋初始到終值，清場另外標示。 |

**Apple 4.3 風險：高（本機畫面自評）**。潮汐反轉與保護目標的選擇更清楚，但商店第一眼仍是常見奇幻對陣卡牌；這是依畫面作的推論，沒有 Apple 審核結果。2026-10-21 唯讀核對 [Apple 4.3 規範](https://developer.apple.com/app-store/review/guidelines/#spam) 對重複 App 與難以區分內容的要求。

**BLOCKED／缺件**：Muse ≥8 需實際複審；精選 15 張與至少 26 張驗收衝突需明確取捨；實體 iPhone／iPad 需裝置與測試時段，真人／親子試玩需參與者，乾淨獨占效能需另安排。弓箭手與狼的完整攻擊、受傷及死亡姿勢仍缺，既有可替換管線保留，沒有以卡牌補間冒稱完成角色動畫。R17 的歷史 8 圖缺口沒有相符原始備份。兩路是固定教學戰的保護目標取捨，未宣稱真人平衡測試完成。
'''
(R/'docs/CODEX_RESPONSE_CONTENT_R18.md').write_text(text,encoding='utf-8',newline='\n')
print('VERIFIED response written from actual current-source gates and 15 visual readbacks')
