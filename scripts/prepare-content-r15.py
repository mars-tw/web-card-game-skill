"""Record pre-existing work and store images before any R15 changes."""
from pathlib import Path
import subprocess,json,hashlib
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r15';O.mkdir(parents=True,exist_ok=True)
target=O/'protected-files.json'
assert not target.exists(),'Never replace the entry snapshot'
paths=set(filter(None,subprocess.check_output(['git','ls-files','--others','--exclude-standard','-z'],cwd=R).decode('utf-8').split('\0')))
paths.update(filter(None,subprocess.check_output(['git','diff','--name-only','-z'],cwd=R).decode('utf-8').split('\0')))
paths.update(p.relative_to(R).as_posix()for p in (R/'docs/store/screenshots').glob('*')if p.is_file())
paths.discard('docs/OPTIM_PLAN_CONTENT_R15.md');paths.discard('scripts/prepare-content-r15.py')
files={p:hashlib.sha256((R/p).read_bytes()).hexdigest()for p in sorted(paths)if not p.startswith(('.audit-tmp/','docs/content/r15/'))and (R/p).is_file()}
target.write_text(json.dumps(dict(head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R).decode().strip(),branch=subprocess.check_output(['git','branch','--show-current'],cwd=R).decode().strip(),files=files),indent=2),encoding='utf-8')
print('PREPARED protected files:',len(files))
