from pathlib import Path
import subprocess,json,hashlib,shutil
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r17';O.mkdir(parents=True,exist_ok=True)
raw=subprocess.check_output(['git','status','--porcelain=v1','-z'],cwd=R).decode('utf-8').split('\0')
files={x[3:] for x in raw if x and not x[3:].startswith(('.audit-tmp/','docs/content/r17/','scripts/prepare-content-r17.py','docs/OPTIM_PLAN_CONTENT_R17.md','scripts/test-r67-visual-gates.py','templates/card-battle/content-r15.js','templates/card-battle/content-r16.js'))}
files.update(p.relative_to(R).as_posix() for p in (R/'docs/store/screenshots').rglob('*') if p.is_file())
protected={}
for name in sorted(files):
 p=R/name
 for f in (p.rglob('*') if p.is_dir() else [p]):
  if f.is_file():protected[f.relative_to(R).as_posix()]=hashlib.sha256(f.read_bytes()).hexdigest()
target=O/'protected-entry.json'
assert not target.exists(),'Do not replace entry snapshot'
originals=R/'.audit-tmp/r17/entry-originals'
for name,h in protected.items():
 source=R/name;dest=originals/name;assert dest.resolve().is_relative_to(originals.resolve());assert not dest.exists()
 dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,dest)
 assert hashlib.sha256(dest.read_bytes()).hexdigest()==h==hashlib.sha256(source.read_bytes()).hexdigest(),'Entry changed while backing up '+name
target.write_text(json.dumps(protected,ensure_ascii=False,indent=2),encoding='utf-8')
print('Protected',len(protected),'paths',flush=True)
