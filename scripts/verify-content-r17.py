"""Release readback: current runtime, actual checks, protected inputs and media."""
from pathlib import Path
import subprocess,json,re,hashlib,os
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r17';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
state=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));D=Path(state['copy'])
assert all(sha(R/p)==sha(D/p)==h for p,h in state['runtime_sha256'].items())
results=json.loads((O/'checks/results.json').read_text(encoding='utf-8'));latest={x['name']:x for x in results if x['copy']==str(D)}
expected=['unit','local-rules','r17','e2e','ci-e2e','rwd',*['r'+str(n) for n in range(6,17)],'cleanup-regression','frames','performance','decisions','r3-timing','backup-proof']
assert all(latest.get(n,{}).get('exit_code')==0 for n in expected),'An actual required test group has not passed'
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'));changed=[p for p,h in protected.items() if not (R/p).is_file() or sha(R/p)!=h]
(O/'protected-readback.json').write_text(json.dumps(dict(status='BLOCKED' if changed else 'VERIFIED',checked=len(protected),changed=changed,differences=[dict(path=p,expected_sha256=protected[p],current_sha256=sha(R/p) if (R/p).is_file() else None) for p in changed]),indent=2),encoding='utf-8')
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'));assert all(not (R/x['path']).exists() for x in cleanup['delete'])
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'));assert len(review['entries'])==15
for x in review['entries']:
 p=R/x['path'];assert sha(p)==x['sha256']==sha(R/x['source']);assert Image.open(p).size==(390,844)
for d in ['fallen','shield','shelter','taunt','spell','cross']:
 for s in ['playing','wrong-result','completed','improved']:assert Image.open(O/f'phone-puzzle-{d}-{s}.png').size==(390,844)
for dims in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r17-twin-{dims[0]}x{dims[1]}.png').size==dims
manifest=json.loads((R/'docs/art/ASSET_MANIFEST_CONTENT_R17.json').read_text(encoding='utf-8'));assert all(sha(R/x['path'])==x['sha256'] for x in manifest['assets'])
# The original dirty visual-assets file must survive default verification intact.
v='docs/evidence/R67/gates/visual-assets.json';assert sha(R/v)==protected[v];assert (R/'.audit-tmp/r67/visual-assets.json').exists()
assert subprocess.run(['git','check-ignore','.audit-tmp/r67/visual-assets.json'],cwd=R,capture_output=True).returncode==0
syntax=[*R.glob('templates/card-battle/*.js'),*R.glob('templates/card-pack/*.js'),*R.glob('scripts/*.js')]
env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUTF8='1');env.pop('NODE_OPTIONS',None)
for p in syntax:subprocess.run(['node','-c',str(p)],check=True,capture_output=True,env=env,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
for p in (R/'scripts').glob('*r17*.py'):compile(p.read_text(encoding='utf-8'),str(p),'exec')
pattern=re.compile(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}')
names=set(subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0'))
names.update(p.relative_to(R).as_posix() for base in ['scripts','templates','docs/content/r17'] for p in (R/base).rglob('*') if p.is_file() and 'r17' in p.as_posix().lower())
hits=[]
for name in names:
 p=R/name
 if p.is_file() and p.suffix.lower() in {'.md','.js','.py','.html','.css','.json','.yml','.yaml','.txt','.log'} and pattern.search(p.read_text(encoding='utf-8',errors='replace')):hits.append(name)
assert not hits,'Secret pattern found in '+str(hits)
out=dict(status='BLOCKED' if changed else 'VERIFIED',version='0.29.0',groups=len(expected),checks=expected,javascript_syntax=len(syntax),secret_pattern_hits=0,protected_files=len(protected),protected_changed=changed,r67_default_output='ignored .audit-tmp/r67/visual-assets.json; two root default executions left original hash unchanged',cleanup_files=cleanup['count'],cleanup_bytes=cleanup['bytes'],review_count=15,review_dimensions=[390,844],runtime_sha256=state['runtime_sha256'])
(O/'release-gates.json').write_text(json.dumps(out,indent=2),encoding='utf-8');print(out['status'],'R17 release gates',len(expected),'groups',len(syntax),'JS',flush=True)
# Report the independent gates, but keep the exact original zero-change assertion.
assert not changed,changed
