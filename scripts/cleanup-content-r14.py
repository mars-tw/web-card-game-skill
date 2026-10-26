"""Allowlisted superseded review media only; tracked, unchanged, hash-bound deletes."""
from pathlib import Path
import subprocess,json,re,hashlib,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r14'
if (O/'cleanup.json').exists():
 previous=json.loads((O/'cleanup.json').read_text(encoding='utf-8'))
 if previous.get('status')=='EXECUTED':
  assert all(not (R/x['path']).exists()for x in previous['deleted'])
  print(json.dumps(dict(status='VERIFIED',already_executed=True,count=previous['count'],bytes=previous['bytes'])));sys.exit(0)
media={'.png','.webp','.jpg','.jpeg','.gif','.mp4','.webm','.mov'}
tracked=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
dirty=set(subprocess.check_output(['git','diff','--name-only','-z'],cwd=R).decode('utf-8').split('\0'))
protected=json.loads((O/'protected-files.json').read_text(encoding='utf-8'))
scripts=[(p.relative_to(R).as_posix(),p.read_text(encoding='utf-8'))for p in (R/'scripts').glob('*')if p.suffix in ['.js','.py']and not p.name.startswith(('cleanup-','finalize-','verify-content-r14','run-content-r14'))]
manifest='\n'.join(p.read_text(encoding='utf-8')for p in (R/'docs/art').glob('*.json'))
plan=[];kept=[]
for rel in tracked:
 p=R/rel
 if not p.is_file()or p.suffix.lower()not in media or not (rel.startswith('docs/evidence/')or re.match(r'docs/content/r\d+/',rel)):continue
 if rel.startswith(('docs/content/r14/','docs/evidence/content-r14/'))or rel in protected or rel in dirty:continue
 reason=None
 if rel in manifest:reason='素材 manifest 雜湊或來源引用'
 else:
  for script,text in scripts:
   if rel in text or p.name in text or (p.stem.startswith('phone-')and p.stem[6:]in text):reason='既有驗證腳本精確引用：'+script;break
 # R67 image/source contracts and historical artist-QA directories are read dynamically.
 if not reason and rel.startswith(('docs/evidence/R67/before/','docs/evidence/R67/after/','docs/evidence/R67/sources/','docs/evidence/R67/contact','docs/evidence/r74-store/')):reason='既有影像驗證動態來源契約'
 if reason:kept.append(dict(path=rel,reason=reason));continue
 plan.append(dict(path=rel,bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
receipt=dict(status='PREPARED',count=len(plan),bytes=sum(x['bytes']for x in plan),deleted=plan,retained=kept,policy='Only tracked unchanged superseded docs/content r1-r13 and docs/evidence media. Existing untracked/dirty files, Markdown, art sources, store screenshots and test inputs retained.')
(O/'cleanup.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in receipt.items()if k not in ['deleted','retained']},ensure_ascii=False))
if '--apply'in sys.argv:
 for row in plan:
  p=(R/row['path']).resolve();assert p.is_relative_to(R.resolve())and (p.is_relative_to((R/'docs/evidence').resolve())or p.is_relative_to((R/'docs/content').resolve()))
  assert row['path']not in dirty and row['path']not in protected
  assert hashlib.sha256(p.read_bytes()).hexdigest()==row['sha256'];p.unlink()
 receipt['status']='EXECUTED';receipt['all_absent']=all(not (R/x['path']).exists()for x in plan)
 (O/'cleanup.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf-8')
