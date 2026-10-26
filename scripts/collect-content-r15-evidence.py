"""Copy verified native evidence from the isolated runtime, preserving original bytes."""
from pathlib import Path
import json,hashlib,shutil
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r15';D=Path(json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'))['copy']);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert json.loads((D/'docs/content/r15/acceptance-r15.json').read_text(encoding='utf-8'))['status']=='VERIFIED'
runtime=[R/'sw.js',R/'index.html',*R.glob('templates/**/*.js'),*R.glob('templates/**/*.css'),*R.glob('templates/**/*.html')]
hashes={p.relative_to(R).as_posix():sha(p)for p in runtime}
assert all((D/p).is_file()and sha(D/p)==h for p,h in hashes.items()),'Never collect evidence from a different runtime'
for p in(D/'docs/content/r15').glob('*'):
 if p.is_file()and p.suffix.lower()in ['.png','.json']and p.name not in ['protected-files.json','cleanup.json']:shutil.copy2(p,O/p.name)
for dims in ['1290x2796','2064x2752']:
 p=D/f'docs/store/screenshots/content-r15-twin-{dims}.png';assert Image.open(p).size==tuple(map(int,dims.split('x')));shutil.copy2(p,R/'docs/store/screenshots'/p.name)
shutil.copy2(D/'docs/content/r8/frame-times.json',O/'frame-times.json')
regressions=[]
for source,target in [
 ('r13/phone-forecast-flood-preview.png','phone-forecast-third-preview.png'),
 ('r13/phone-moen-break-anticipation.png','phone-moen-break-anticipation.png'),
 ('r13/phone-moen-break-impact.png','phone-moen-break-impact.png'),
 ('r13/phone-moen-break-recovery.png','phone-moen-break-recovery.png'),
 ('r3/phone-moen-wave-1-anticipation.png','phone-moen-wave-anticipation.png'),
 ('r3/phone-moen-wave-2-impact.png','phone-moen-wave-impact.png'),
 ('r3/phone-moen-wave-3-cleared.png','phone-moen-wave-cleared.png')]:
 src=D/'docs/content'/source;assert Image.open(src).size==(390,844);shutil.copy2(src,O/target);regressions.append(dict(source=str(src),path='docs/content/r15/'+target,sha256=sha(src),size=[390,844]))
(O/'regression-sources.json').write_text(json.dumps(regressions,ensure_ascii=False,indent=2),encoding='utf-8')
for name in ['fallen','shield','shelter','taunt','spell','cross']:
 src=D/f'docs/content/r13/phone-puzzle-{name}-final-board.png';target=O/src.name;assert Image.open(src).size==(390,844);shutil.copy2(src,target);regressions.append(dict(source=str(src),path=target.relative_to(R).as_posix(),sha256=sha(src),size=[390,844]))
(O/'regression-sources.json').write_text(json.dumps(regressions,ensure_ascii=False,indent=2),encoding='utf-8')
selection=[
 ('puzzles','puzzle-exchange-preview','三行結論、敵我、確認與取消，真實遊玩中'),
 ('puzzles','puzzle-spell-completed','聖盾侍從的歸屬、收據與最終盤面同屏'),
 ('puzzles','puzzle-shelter-completed','我方弓箭手存活與正確敵我列'),
 ('puzzles','puzzle-taunt-completed','嘲諷題最終空位與我方狼'),
 ('puzzles','puzzle-cross-completed','兩線交換的收據與原位空格'),
 ('forecast','twin-linked-preview','真按住50%：兩潮反轉前後名稱同屏'),
 ('forecast','twin-cancelled','連續下一格：拖離取消，唯一反轉未耗'),
 ('forecast','twin-undone','反轉已實際套用後撤回，兩潮與額度恢復'),
 ('forecast','twin-flood-playing','漲潮先行真實遊玩，首潮完成亮鏈與正立卡'),
 ('forecast','twin-ebb-playing','退潮先行真實遊玩，反轉斷鏈與完整插畫'),
 ('moen','moen-decision','結論先行，敵我騎士、當下敵潮與來源完整'),
 ('moen','moen-tide-1','同局擊倒騎士後，敵潮0到1'),
 ('moen','moen-tide-2','連續下一格：下輪敵潮1到2，茉恩治療'),
 ('moen','moen-triggered-completed','治療路通關收據、攻血與我方原位盤面'),
 ('moen','moen-prevented-completed','反攻路通關收據，與治療路的實際差異'),
]
review=O/'review-set';review.mkdir(exist_ok=True);entries=[]
for i,(feature,name,purpose)in enumerate(selection,1):
 src=O/f'phone-{name}.png';assert Image.open(src).size==(390,844),src
 target=review/f'{i:02d}-{name}.png';shutil.copy2(src,target);assert sha(src)==sha(target)
 entries.append(dict(feature=feature,path=target.relative_to(R).as_posix(),source=src.relative_to(R).as_posix(),capture_source=str(D/'docs/content/r15'/src.name),sha256=sha(src),size=[390,844],purpose=purpose))
assert len(list(review.glob('*.png')))==15
(O/'review-index.json').write_text(json.dumps(dict(status='VERIFIED',entries=entries,runtime_sha256=hashes,distribution=dict(puzzles=5,forecast=5,moen=5),limits='The fifteen-image cap cannot contain six puzzle completions plus every decision state. Full six results, wrong-order/retry/reload, chain-ready, both twin and both Moen endings remain native originals in the same round. No claim that a reviewer viewed files outside review-set.'),ensure_ascii=False,indent=2),encoding='utf-8')
print('VERIFIED 15 native review images, all current-runtime PNGs and two store sizes')
