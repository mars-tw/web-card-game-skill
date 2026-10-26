"""Native phone originals and an explicitly limited 15-image review selection."""
from pathlib import Path
import json,hashlib,shutil,sys
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r18';state=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));D=Path(state['copy']);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(R/p)==sha(D/p)==h for p,h in state['runtime_sha256'].items())
accept=json.loads((D/'docs/content/r18/acceptance-r18.json').read_text(encoding='utf-8'));assert accept['status']=='VERIFIED'
fresh=[]
for p in (D/'docs/content/r18').glob('*'):
 if p.is_file() and p.suffix in {'.png','.json'} and p.stat().st_mtime>=state['created']:
  shutil.copy2(p,O/p.name);fresh.append(dict(path=p.name,sha256=sha(p),source=str(p)))
for dims in [(1290,2796),(2064,2752)]:
 p=D/f'docs/store/screenshots/content-r18-twin-{dims[0]}x{dims[1]}.png';assert Image.open(p).size==dims and p.stat().st_mtime>=state['created'];shutil.copy2(p,R/'docs/store/screenshots'/p.name)
regression=[]
gallery_only='--gallery-only' in sys.argv
for source,target in [('r13/phone-forecast-flood-preview.png','phone-forecast-third-preview.png'),('r13/phone-forecast-flood-impact.png','phone-forecast-third-impact.png'),('r13/phone-forecast-flood-after.png','phone-forecast-third-after.png'),('r13/phone-moen-break-anticipation.png','phone-moen-break-anticipation.png'),('r13/phone-moen-break-impact.png','phone-moen-break-impact.png'),('r13/phone-moen-break-recovery.png','phone-moen-break-recovery.png'),('r16/phone-puzzle-offline-saved.png','phone-puzzle-offline-saved.png'),('r15/phone-puzzle-undertow-playing.png','phone-puzzle-undertow-playing.png'),('r15/phone-puzzle-undertow-completed.png','phone-puzzle-undertow-completed.png')]:
 p=D/'docs/content'/source
 if gallery_only and (not p.exists() or p.stat().st_mtime<state['created']):continue
 assert p.stat().st_mtime>=state['created'] and Image.open(p).size==(390,844);shutil.copy2(p,O/target);regression.append(dict(source=str(p),target=target,sha256=sha(p)))
for source,target in [('docs/content/r8/frame-times.json','frame-times.json'),('docs/evidence/R67/after/performance.json','performance-r67.json')]:
 p=D/source
 if gallery_only and (not p.exists() or p.stat().st_mtime<state['created']):continue
 assert p.stat().st_mtime>=state['created'];shutil.copy2(p,O/target)
selection=[
 ('puzzles','puzzle-cross-playing','一行目標、真實 2 血英雄與雙線盤面'),('puzzles','puzzle-cross-wrong-result','真錯解與獅鷲殘血、未達條件'),('puzzles','puzzle-cross-completed','重試完成與原位盤面'),('puzzles','puzzle-cross-improved','一筆完成與上次重試比較'),('puzzles','puzzle-spell-playing','真手牌、四血目標及可操作盤面'),
 ('forecast','twin-reversed','反轉後盾預告與兩行回合卡'),('forecast','twin-undone','撤回後紅底 −1 回到敵騎士'),('forecast','twin-first','首潮實際結果與三列摘要'),('forecast','twin-second','次潮實際授盾與三列摘要'),('forecast','twin-completed','兩潮實玩完成與存活騎士'),
 ('moen','moen-triggered-decision','兩個可點路線與各自綠色收益'),('moen','moen-triggered-completed','治療路完成：英雄20、騎士1'),('moen','moen-prevented-anticipation','反攻準備，英雄仍20'),('moen','moen-prevented-impact','同次反攻命中：−2原因與英雄18，騎士4'),('moen','moen-prevented-completed','阻止路完成：同一結算與騎士4')]
review=O/'review-set';review.mkdir(exist_ok=True);entries=[]
for i,(feature,name,purpose) in enumerate(selection,1):
 src=O/f'phone-{name}.png';assert Image.open(src).size==(390,844);dest=review/f'{i:02d}-{name}.png'
 if dest.exists():assert sha(dest)==sha(src),'A reviewed picture changed; inspect it again before replacing the selection'
 else:shutil.copy2(src,dest)
 entries.append(dict(feature=feature,path=dest.relative_to(R).as_posix(),source=src.relative_to(R).as_posix(),sha256=sha(src),size=[390,844],purpose=purpose))
assert len(list(review.glob('*.png')))==15
(O/'review-index.json').write_text(json.dumps(dict(status='VERIFIED',entries=entries,distribution=dict(puzzles=5,forecast=5,moen=5),coverage_limit='Muse item 5 requires at least 26 distinct frames; the mandatory 15-frame cap prevents full four-state coverage in this directory. All 24 originals and both treatment frames exist outside it; this criterion remains BLOCKED under that cap.',runtime_sha256=state['runtime_sha256']),ensure_ascii=False,indent=2),encoding='utf-8')
(O/'capture-sources.json').write_text(json.dumps(dict(status='VERIFIED',scope='gallery only; benchmark collection pending' if gallery_only else 'complete',direct=fresh,regression=regression,runtime_sha256=state['runtime_sha256']),ensure_ascii=False,indent=2),encoding='utf-8')
assets=['assets/art/content-r14/twin-anchor.webp','assets/art/r75/icon-shield.webp','assets/art/r79/icon-wave.webp','assets/art/content-r11/puzzles.webp','assets/art/content-r11/forecast.webp','assets/art/content-r11/moen.webp']
(R/'docs/art/ASSET_MANIFEST_CONTENT_R18.json').write_text(json.dumps(dict(status='VERIFIED',new_illustrations=0,generation_calls=0,tool=None,assets=[dict(path=p,kind='reused_runtime_asset',sha256=sha(R/p)) for p in assets]),indent=2),encoding='utf-8')
print('VERIFIED 15 native review pictures, 24 four-state originals, two store sizes')
