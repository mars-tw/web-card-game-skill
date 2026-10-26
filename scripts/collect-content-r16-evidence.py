"""Collect only current-runtime native images; never alter existing store screenshots."""
from pathlib import Path
import json,hashlib,shutil
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r16';D=Path(json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'))['copy'])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert json.loads((D/'docs/content/r16/acceptance-r16.json').read_text(encoding='utf-8'))['status']=='VERIFIED'
frozen=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'))['runtime_sha256']
assert all(sha(R/p)==sha(D/p)==h for p,h in frozen.items())
for p in (D/'docs/content/r16').glob('*'):
 if p.is_file()and p.suffix in ['.png','.json']:shutil.copy2(p,O/p.name)
for dims in [(1290,2796),(2064,2752)]:
 p=D/f'docs/store/screenshots/content-r16-twin-{dims[0]}x{dims[1]}.png';assert Image.open(p).size==dims;shutil.copy2(p,R/'docs/store/screenshots'/p.name)
shutil.copy2(D/'docs/content/r8/frame-times.json',O/'frame-times.json')
regression=[]
for source,target in [
 ('r13/phone-forecast-flood-preview.png','phone-forecast-third-preview.png'),
 ('r13/phone-forecast-flood-impact.png','phone-forecast-third-impact.png'),
 ('r13/phone-forecast-flood-after.png','phone-forecast-third-after.png'),
 ('r15/phone-puzzle-undertow-playing.png','phone-puzzle-undertow-playing.png'),
 ('r15/phone-puzzle-undertow-completed.png','phone-puzzle-undertow-completed.png'),
 ('r15/phone-puzzle-exchange-preview.png','phone-puzzle-exchange-preview.png'),
 ('r15/phone-puzzle-exchange-cancelled.png','phone-puzzle-exchange-cancelled.png'),
 ('r15/phone-moen-decision-cancelled.png','phone-moen-decision-cancelled.png'),
 ('r13/phone-moen-break-anticipation.png','phone-moen-break-anticipation.png'),
 ('r13/phone-moen-break-impact.png','phone-moen-break-impact.png'),
 ('r13/phone-moen-break-recovery.png','phone-moen-break-recovery.png'),
 ('r3/phone-moen-wave-1-anticipation.png','phone-moen-wave-anticipation.png'),
 ('r3/phone-moen-wave-2-impact.png','phone-moen-wave-impact.png'),
 ('r3/phone-moen-wave-3-cleared.png','phone-moen-wave-cleared.png')]:
 src=D/'docs/content'/source;assert Image.open(src).size==(390,844);shutil.copy2(src,O/target);regression.append(dict(source=str(src),path=(O/target).relative_to(R).as_posix(),sha256=sha(src)))
(O/'regression-sources.json').write_text(json.dumps(regression,indent=2),encoding='utf-8')
selection=[
 ('puzzles','puzzle-cross-playing','雙線題眼與遊玩中的原生盤面'),
 ('puzzles','puzzle-cross-wrong-result','同局真錯解：步驟、目標與具體失誤'),
 ('puzzles','puzzle-cross-completed','重試後通關：原位盤面與重試一次'),
 ('puzzles','puzzle-cross-improved','同題乾淨重玩：本次0次、上次1次'),
 ('puzzles','puzzle-spell-completed','鹽盾侍從留場、敵我攻血與不斷行徽章'),
 ('forecast','twin-chain-ready','戰場中線未施潮粗鏈，銅浪／藍盾'),
 ('forecast','twin-chain-first','首潮金框、實際漲潮與交換／直擊來源'),
 ('forecast','twin-chain-reversed','反轉斷鏈、箭頭與明確兩端色彩'),
 ('forecast','twin-applied','連續操作：實際兩潮已套用'),
 ('forecast','twin-undone','下一格：兩潮、額度、9到7預覽與爆發鈕恢復'),
 ('moen','moen-decision','交換前預告敵潮、治療代價與反攻結果'),
 ('moen','moen-triggered-before','同局治療判定前敵潮1格'),
 ('moen','moen-triggered-resolved','下一格：治療發生並消耗2格敵潮'),
 ('moen','moen-triggered-completed','穩守路：英雄20血、餘潮0格'),
 ('moen','moen-prevented-completed','破陣路：英雄18血、餘潮2格')]
review=O/'review-set';review.mkdir(exist_ok=True);entries=[]
for i,(feature,name,purpose)in enumerate(selection,1):
 src=O/f'phone-{name}.png';assert Image.open(src).size==(390,844);dest=review/f'{i:02d}-{name}.png';shutil.copy2(src,dest)
 entries.append(dict(feature=feature,path=dest.relative_to(R).as_posix(),source=src.relative_to(R).as_posix(),sha256=sha(src),size=[390,844],purpose=purpose))
assert len(list(review.glob('*.png')))==15
(O/'review-index.json').write_text(json.dumps(dict(status='VERIFIED',entries=entries,runtime_sha256=frozen,distribution=dict(puzzles=5,forecast=5,moen=5),limits='15 originals cannot show all six openings/results plus every gesture state; all remaining required originals are documented in the report. No claim of external review beyond this folder.'),ensure_ascii=False,indent=2),encoding='utf-8')
print('VERIFIED 15 native originals, supplementary captures and two native store sizes')
