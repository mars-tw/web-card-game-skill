"""Snapshot and back up pre-existing dirty files before this round writes anything."""
from pathlib import Path
import subprocess, json, hashlib, shutil
R=Path(__file__).resolve().parents[1]; O=R/'docs/content/r18'; O.mkdir(parents=True,exist_ok=True)
target=O/'protected-entry.json'
assert not target.exists(), 'Never overwrite the entry snapshot'
raw=subprocess.check_output(['git','status','--porcelain=v1','-z','--untracked-files=all'],cwd=R).decode('utf-8').split('\0')
names={x[3:] for x in raw if x and not x[3:].startswith(('docs/content/r18/','docs/OPTIM_PLAN_CONTENT_R18.md','scripts/prepare-content-r18.py'))}
names.update(p.relative_to(R).as_posix() for p in (R/'docs/store/screenshots').rglob('*') if p.is_file())
backup=R/'.audit-tmp/r18/entry-originals'; rows={}
for name in sorted(names):
 p=R/name
 assert p.is_file(), name
 h=hashlib.sha256(p.read_bytes()).hexdigest(); dest=backup/name
 assert dest.resolve().is_relative_to(backup.resolve()) and not dest.exists()
 dest.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(p,dest)
 assert hashlib.sha256(dest.read_bytes()).hexdigest()==h
 rows[name]=h
target.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
print('VERIFIED protected backups',len(rows))
