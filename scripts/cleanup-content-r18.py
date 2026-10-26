"""Hash-bound cleanup: old tracked review media only; dirty inputs are protected."""
from pathlib import Path
import subprocess,json,hashlib,re,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r18';sha=lambda b:hashlib.sha256(b).hexdigest()
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'))
names=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
inputs=[p for base in ['scripts','templates','assets','docs/art'] for p in (R/base).rglob('*') if p.is_file() and p.suffix in {'.js','.py','.json','.html','.css'}]
# Historical release verifiers consume review indices. Other capture receipts
# describe outputs, not runtime inputs; retaining them must not pin every image.
inputs += list((R/'docs/content').glob('r*/review-index.json'))
inputs += [p for p in (R/'docs/evidence').rglob('*.json') if 'manifest' in p.name.lower()]
texts=[(p.relative_to(R).as_posix(),p.read_text(encoding='utf-8',errors='replace')) for p in inputs]
delete=[];keep=[]
for name in names:
 p=R/name
 if not name or not p.is_file() or p.suffix.lower() not in {'.png','.jpg','.jpeg','.webp','.gif','.mp4','.webm','.mov','.m4v'}:continue
 if name.startswith('docs/evidence/content-r18/'):continue
 if not (re.match(r'docs/content/r(?:[1-9]|1[0-7])/',name) or name.startswith('docs/evidence/')):continue
 assert p.resolve().is_relative_to((R/'docs').resolve())
 if name in protected:keep.append(dict(path=name,reason='pre-existing uncommitted file; must preserve'));continue
 head=subprocess.check_output(['git','show','HEAD:'+name],cwd=R)
 if p.read_bytes()!=head:keep.append(dict(path=name,reason='tracked file changed before cleanup; preserve'));continue
 refs=[source for source,text in texts if name in text or p.name in text or (len(p.stem)>12 and p.stem in text)]
 if refs:keep.append(dict(path=name,reason='retained code / validation / hash reference',readers=refs));continue
 delete.append(dict(path=name,bytes=len(head),sha256=sha(head)))
plan=dict(status='PREPARED',count=len(delete),bytes=sum(x['bytes'] for x in delete),delete=delete,kept=keep,protected_untracked='All entry paths are retained, including old untracked evidence.')
(O/'cleanup-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
if '--apply' in sys.argv:
 for row in delete:
  p=(R/row['path']).resolve();assert p.is_relative_to((R/'docs').resolve()) and sha(p.read_bytes())==row['sha256'];p.unlink()
 assert all(not (R/x['path']).exists() for x in delete)
 plan['status']='EXECUTED';(O/'cleanup.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
print(plan['status'],plan['count'],'files',plan['bytes'],'bytes')
