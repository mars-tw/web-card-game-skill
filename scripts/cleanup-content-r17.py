"""Remove only unchanged tracked superseded media, after dependency and hash checks."""
from pathlib import Path
import subprocess,json,hashlib,re,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r17'
tracked=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'))
media={'.png','.jpg','.jpeg','.webp','.gif','.mp4','.webm','.mov','.m4v'}
# Test and validation inputs (including hash manifests) stay available. Historical
# prose references describe replaced evidence and do not make it a runtime input.
inputs=[p for base in ['scripts','templates','assets','docs/art'] for p in (R/base).rglob('*') if p.is_file() and p.suffix in {'.js','.py','.json','.html','.css'}]
inputs += [p for base in ['docs/content','docs/evidence'] for p in (R/base).rglob('*.json') if '/r17/' not in p.as_posix()]
texts=[(p.relative_to(R).as_posix(),p.read_text(encoding='utf-8',errors='replace')) for p in inputs]
delete=[];keep=[]
for name in tracked:
 p=R/name
 if not name or not p.is_file() or p.suffix.lower() not in media:continue
 if not (re.match(r'docs/content/r(?:[1-9]|1[0-6])/',name) or name.startswith('docs/evidence/')):continue
 resolved=p.resolve();assert resolved.is_relative_to((R/'docs').resolve()) and resolved!=R
 if name in protected:keep.append(dict(path=name,reason='entry uncommitted protection'));continue
 blob=subprocess.check_output(['git','show','HEAD:'+name],cwd=R)
 if blob!=p.read_bytes():keep.append(dict(path=name,reason='modified tracked input'));continue
 references=[source for source,text in texts if name in text or p.name in text or (p.stem in text and len(p.stem)>12)]
 # Review indices refer to files relative to their own round directory.
 if references:keep.append(dict(path=name,reason='validation / asset / hash reference',readers=references));continue
 delete.append(dict(path=name,bytes=p.stat().st_size,sha256=hashlib.sha256(blob).hexdigest()))
plan=dict(status='PREPARED',delete=delete,kept=keep,count=len(delete),bytes=sum(x['bytes'] for x in delete))
(O/'cleanup-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
if '--apply' in sys.argv:
 for row in delete:
  p=(R/row['path']).resolve();assert p.is_relative_to((R/'docs').resolve());assert hashlib.sha256(p.read_bytes()).hexdigest()==row['sha256'];p.unlink()
 plan['status']='EXECUTED';assert all(not (R/x['path']).exists() for x in delete)
 (O/'cleanup.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
print(plan['status'],plan['count'],'files',plan['bytes'],'bytes',flush=True)
