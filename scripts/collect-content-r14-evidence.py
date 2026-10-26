"""Copy only native current-run evidence after verifying runtime identity."""
from pathlib import Path
import json,hashlib,shutil,subprocess
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r14';D=Path(json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'))['copy'])
clean=json.loads((O/'checks/clean-ci.json').read_text(encoding='utf-8'));assert clean['status']=='VERIFIED';P=Path(clean['copy'])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
runtime=[R/'sw.js',*R.glob('templates/**/*.js'),*R.glob('templates/**/*.css'),*R.glob('templates/**/*.html'),*R.glob('assets/art/content-r14/*')]
for p in runtime:
 for copy in [D,P]:assert (copy/p.relative_to(R)).is_file()and sha(p)==sha(copy/p.relative_to(R)),str(p)
rows=[]
for folder in ['r13','r14']:
 for p in (P/'docs/content'/folder).glob('*.png'):
  target=O/p.name;shutil.copy2(p,target);rows.append(dict(path=target.relative_to(R).as_posix(),source=str(p),sha256=sha(target),size=list(Image.open(target).size)))
 for name in ['acceptance.json','text-audit-latest.json','acceptance-r14.json','decision-evidence.json']:
  p=P/'docs/content'/folder/name
  if p.is_file():shutil.copy2(p,O/(('regression-'if folder=='r13'else'')+name))
for p in (D/'docs/content/r14').glob('*.png'):
 if not(p.name.startswith('phone-puzzle-exchange-')or '-decision'in p.name):continue
 target=O/p.name;shutil.copy2(p,target);rows.append(dict(path=target.relative_to(R).as_posix(),source=str(p),sha256=sha(target),size=list(Image.open(target).size)))
shutil.copy2(D/'docs/content/r14/decision-evidence.json',O/'decision-evidence.json')
for p in (D/'docs/content/r12').glob('*wrong-result.png'):
 target=O/p.name;shutil.copy2(p,target);rows.append(dict(path=target.relative_to(R).as_posix(),source=str(p),sha256=sha(target),size=list(Image.open(target).size)))
if (D/'docs/content/r12/feedback.json').exists():shutil.copy2(D/'docs/content/r12/feedback.json',O/'wrong-choice-feedback.json')
for p in (P/'docs/store/screenshots').glob('content-r14-*.png'):shutil.copy2(p,R/'docs/store/screenshots'/p.name)
if (D/'docs/content/r8/frame-times.json').exists():shutil.copy2(D/'docs/content/r8/frame-times.json',O/'frame-times.json')
# Five per content, ordered by the causal flow the reviewer can see in 15 images.
selection=[
 ('phone-puzzle-exchange-preview.png','殘局：兩線交換的遊玩中預覽'),
 ('phone-puzzle-exchange-result.png','殘局：同局取消並重新確認後，士兵實際退場並補滿潮'),
 ('phone-puzzle-cross-decision-completed.png','殘局：同局兩線退場與騎士存活的最終結果'),
 ('phone-puzzle-spell-completed.png','殘局：火焰箭3＋漲潮1的敵我與步驟收據'),
 ('phone-puzzle-shelter-completed.png','殘局：退潮護住弓箭手的實際結果'),
 ('phone-forecast-flood-preview.png','預報：半程百分比與目標旁傷害推算'),
 ('phone-twin-flood-playing.png','雙潮錨：先破陣，騎士1血、敵英雄5血'),
 ('phone-twin-ebb-playing.png','雙潮錨：先保人，騎士4血、敵英雄9血'),
 ('phone-twin-flood-completed.png','雙潮錨：漲潮先行，第2回合完成'),
 ('phone-twin-ebb-completed.png','雙潮錨：退潮先行，第3回合完成'),
 ('phone-moen-triggered-decision.png','茉恩：同局敵潮0/6，交換前已預測下輪治療與沒有反攻'),
 ('phone-moen-decision-tide-1.png','茉恩：同局確認交換後敵潮1/6'),
 ('phone-moen-decision-tide-2.png','茉恩：同局下輪敵潮2/6，治療線亮起'),
 ('phone-moen-triggered-decision-completed.png','茉恩：治療發生、交換3傷、沒有反攻'),
 ('phone-moen-prevented-decision-completed.png','茉恩：治療被阻止、反攻3傷與留場結果')]
review=O/'review-set';review.mkdir(exist_ok=True);index=[]
for i,(name,purpose)in enumerate(selection,1):
 p=O/name;assert Image.open(p).size==(390,844),name
 dest=review/(f'{i:02d}-'+name[6:]);shutil.copy2(p,dest);assert sha(dest)==sha(p)
 index.append(dict(path=dest.relative_to(R).as_posix(),source=p.relative_to(R).as_posix(),purpose=purpose,sha256=sha(dest),width=390,height=844))
assert len(list(review.glob('*.png')))==15
(O/'review-index.json').write_text(json.dumps(dict(status='VERIFIED',source_copies=dict(clean_ci=str(P),supplemental=str(D)),raw_native_images=True,entries=index,all_copied=rows,runtime_sha256={p.relative_to(R).as_posix():sha(p)for p in runtime}),ensure_ascii=False,indent=2),encoding='utf-8')
comparison=R/'docs/evidence/content-r14';comparison.mkdir(parents=True,exist_ok=True)
historical='docs/content/r13/phone-puzzle-cross-completed.png'
(comparison/'before-r13-puzzle-cross-completed.png').write_bytes(subprocess.check_output(['git','show','HEAD:'+historical],cwd=R))
for name in ['phone-puzzle-cross-completed.png','layout-twin-844x390.png','layout-twin-1032x1376.png']:
 shutil.copy2(O/name,comparison/('after-'+name))
base=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R).decode().strip()
(comparison/'README.md').write_text(f'Before 來源：`{base}:{historical}`，為 R13 歷史原圖，只作已知基準；不是本輪重新執行的 before。After 為本輪無頭實玩原尺寸，從 R14 同輪證據逐位元組複製。\n',encoding='utf-8')
print('VERIFIED 15 raw portrait review images; additional native evidence:',len(rows))
