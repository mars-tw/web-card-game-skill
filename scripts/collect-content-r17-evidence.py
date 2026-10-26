"""Copy native current-source evidence and construct the 15-picture review set."""
from pathlib import Path
import json,hashlib,shutil
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r17';state=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));D=Path(state['copy'])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(R/p)==sha(D/p)==h for p,h in state['runtime_sha256'].items())
assert json.loads((D/'docs/content/r17/acceptance-r17.json').read_text(encoding='utf-8'))['status']=='VERIFIED'
fresh=[]
for p in (D/'docs/content/r17').glob('*'):
 if p.is_file() and p.suffix in {'.png','.json'} and p.stat().st_mtime>=state['created'] and p.name not in {'protected-entry.json','cleanup-plan.json','cleanup.json'}:
  shutil.copy2(p,O/p.name);fresh.append(dict(path=p.name,sha256=sha(p),source=str(p)))
# Earlier R17 development captures are retained with an explicit label, not mixed
# into evidence asserted to have been captured from the final frozen runtime.
archive=O/'development';archive.mkdir(exist_ok=True);moved=[]
for p in O.glob('*'):
 if not p.is_file() or not (p.suffix=='.png' or 'failure' in p.name) or p.stat().st_mtime>=state['created']:continue
 dest=archive/p.name;assert not dest.exists();assert p.resolve().is_relative_to(O.resolve()) and dest.resolve().is_relative_to(O.resolve());h=sha(p);p.replace(dest);assert sha(dest)==h;moved.append(dict(path=dest.relative_to(R).as_posix(),sha256=h))
(O/'development-archive.json').write_text(json.dumps(dict(status='EXECUTED',reason='Earlier same-round debugging captures; all retained, none presented as final runtime evidence.',files=moved),indent=2),encoding='utf-8')
(O/'direct-capture-sources.json').write_text(json.dumps(dict(status='VERIFIED',files=fresh,runtime_sha256=state['runtime_sha256']),indent=2),encoding='utf-8')
for dims in [(1290,2796),(2064,2752)]:
 p=D/f'docs/store/screenshots/content-r17-twin-{dims[0]}x{dims[1]}.png';assert Image.open(p).size==dims and p.stat().st_mtime>=state['created'];shutil.copy2(p,R/'docs/store/screenshots'/p.name)
# These are freshly re-captured by the original regression scripts in this same
# frozen copy. They are never recycled from previous-round source evidence.
regression=[]
for source,target in [
 ('r13/phone-forecast-flood-preview.png','phone-forecast-third-preview.png'),('r13/phone-forecast-flood-impact.png','phone-forecast-third-impact.png'),('r13/phone-forecast-flood-after.png','phone-forecast-third-after.png'),
 ('r16/phone-twin-linked-preview.png','phone-twin-hold-preview.png'),('r16/phone-twin-cancelled.png','phone-twin-drag-cancelled.png'),('r16/phone-twin-applied.png','phone-twin-held-applied.png'),('r16/phone-twin-undone.png','phone-twin-held-undone.png'),
 ('r2/phone-forecast-reloaded-once.png','phone-forecast-reloaded-once.png'),('r2/phone-save-import-resumed.png','phone-save-import-resumed.png'),('r2/phone-save-corrupt-rejected.png','phone-save-corrupt-rejected.png'),
 ('r15/phone-puzzle-undertow-playing.png','phone-puzzle-undertow-playing.png'),('r15/phone-puzzle-undertow-completed.png','phone-puzzle-undertow-completed.png'),
 ('r13/phone-moen-break-anticipation.png','phone-moen-break-anticipation.png'),('r13/phone-moen-break-impact.png','phone-moen-break-impact.png'),('r13/phone-moen-break-recovery.png','phone-moen-break-recovery.png'),
 ('r13/phone-moen-return-prevented-break-anticipation.png','phone-moen-prevented-anticipation.png'),('r13/phone-moen-return-prevented-break-impact.png','phone-moen-prevented-impact.png'),
 ('r16/phone-puzzle-offline-saved.png','phone-puzzle-offline-saved.png')]:
 p=D/'docs/content'/source;assert Image.open(p).size==(390,844) and p.stat().st_mtime>=state['created'];shutil.copy2(p,O/target);regression.append(dict(source=str(p),path=(O/target).relative_to(R).as_posix(),sha256=sha(p)))
for source,target in [('docs/content/r8/frame-times.json','frame-times.json'),('docs/evidence/R67/after/performance.json','performance-r67.json'),('docs/content/r2/moen-wave-observed.json','moen-wave-observed.json'),('docs/content/r2/moen-wave-timing.json','moen-wave-timing.json')]:
 p=D/source;assert p.stat().st_mtime>=state['created'];shutil.copy2(p,O/target)
 regression.append(dict(source=str(p),path=(O/target).relative_to(R).as_posix(),sha256=sha(p)))
(O/'regression-sources.json').write_text(json.dumps(regression,ensure_ascii=False,indent=2),encoding='utf-8')
selection=[
 ('puzzles','puzzle-cross-playing','雙線分工的正常遊玩盤面'),('puzzles','puzzle-cross-wrong-result','真錯解，獅鷲2血與三行講評'),('puzzles','puzzle-cross-completed','重試完成與原位盤面'),('puzzles','puzzle-cross-improved','乾淨重玩改善，與上次重試對照'),('puzzles','puzzle-spell-playing','法術題遊玩中，手牌及4血目標'),
 ('forecast','twin-reversed','反轉後，兩張友軍的聖盾預告'),('forecast','twin-undone','緊接撤回，敵英雄與騎士預扣值恢復'),('forecast','twin-first','首潮實際施放，固定三行與首環標記'),('forecast','twin-second','第二潮實際授盾與雙潮完成'),('forecast','twin-completed','兩潮成果與存活騎士真血量'),
 ('moen','moen-prevented-anticipation','同次拆盾攻擊：準備，尚未扣血／破盾'),('moen','moen-prevented-impact','下一格：實際命中、破盾與人物姿勢改變'),('moen','moen-prevented-decision','阻止路事前並列20血0潮／18血2潮'),('moen','moen-prevented-resolved','判定後反攻，實際18血2潮'),('moen','moen-prevented-completed','阻止路完成，最終數值一致')]
review=O/'review-set';review.mkdir(exist_ok=True);entries=[]
for i,(feature,name,purpose) in enumerate(selection,1):
 src=O/f'phone-{name}.png';assert Image.open(src).size==(390,844);dest=review/f'{i:02d}-{name}.png';shutil.copy2(src,dest);entries.append(dict(feature=feature,path=dest.relative_to(R).as_posix(),source=src.relative_to(R).as_posix(),sha256=sha(src),size=[390,844],purpose=purpose))
assert len(list(review.glob('*.png')))==15
(O/'review-index.json').write_text(json.dumps(dict(status='VERIFIED',entries=entries,distribution=dict(puzzles=5,forecast=5,moen=5),runtime_sha256=state['runtime_sha256'],limit='The remaining five puzzles and all six four-state sets are supplementary originals; 15 review slots cannot include every state. No external score is claimed.'),ensure_ascii=False,indent=2),encoding='utf-8')
assets=['assets/art/content-r14/twin-anchor.webp','assets/art/r75/icon-shield.webp','assets/art/r79/icon-wave.webp','assets/art/content-r11/puzzles.webp','assets/art/content-r11/forecast.webp','assets/art/content-r11/moen.webp']
(R/'docs/art/ASSET_MANIFEST_CONTENT_R17.json').write_text(json.dumps(dict(status='VERIFIED',new_illustrations=0,generation_calls=0,tool=None,note='Reuse existing generated paintings and shield icon; geometry and text express rules.',assets=[dict(path=p,kind='reused_runtime_asset',sha256=sha(R/p)) for p in assets]),indent=2),encoding='utf-8')
print('VERIFIED 15 native review pictures, all source captures and two store sizes')
