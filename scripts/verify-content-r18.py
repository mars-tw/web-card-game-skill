"""Release readback. Engineering checks and external review coverage are separate."""
from pathlib import Path
import os,subprocess,json,hashlib,re
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r18';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
state=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));D=Path(state['copy'])
assert all(sha(R/p)==sha(D/p)==h for p,h in state['runtime_sha256'].items()),'Runtime differs from tested copy'
history=json.loads((O/'checks/results.json').read_text(encoding='utf-8'));latest={x['name']:x for x in history if x['copy']==str(D)}
expected=['unit','local-rules','r18','e2e','ci-e2e','rwd',*['r'+str(n) for n in range(6,18)],'cleanup-regression','frames','performance','decisions','r3-timing','backup-proof']
assert all(latest.get(n,{}).get('exit_code')==0 for n in expected),'A required group is missing or failed'
(O/'checks/current-results.json').write_text(json.dumps([latest[n] for n in expected],indent=2),encoding='utf-8')
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'));changed=[p for p,h in protected.items() if not (R/p).is_file() or sha(R/p)!=h]
(O/'protected-readback.json').write_text(json.dumps(dict(status='BLOCKED' if changed else 'VERIFIED',checked=len(protected),changed=changed),indent=2),encoding='utf-8');assert not changed,changed
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'));assert cleanup['status']=='EXECUTED' and all(not (R/x['path']).exists() for x in cleanup['delete'])
captures=json.loads((O/'capture-sources.json').read_text(encoding='utf-8'));assert captures['scope']=='complete','Final benchmark and regression collection is still pending'
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'));assert len(review['entries'])==len(list((O/'review-set').glob('*.png')))==15
inspection=json.loads((O/'review-inspection.json').read_text(encoding='utf-8'));assert len(inspection['entries'])==15
for i,x in enumerate(review['entries']):
 p=R/x['path'];assert Image.open(p).size==(390,844) and sha(p)==x['sha256']==sha(R/x['source'])
 assert inspection['entries'][i]['sha256']==sha(p) and inspection['entries'][i]['checked'] is True
for d in ['fallen','shield','shelter','taunt','spell','cross']:
 for s in ['playing','wrong-result','completed','improved']:assert Image.open(O/f'phone-puzzle-{d}-{s}.png').size==(390,844)
for dims in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r18-twin-{dims[0]}x{dims[1]}.png').size==dims
manifest=json.loads((R/'docs/art/ASSET_MANIFEST_CONTENT_R18.json').read_text(encoding='utf-8'));assert manifest['new_illustrations']==0 and all(sha(R/x['path'])==x['sha256'] for x in manifest['assets'])
r67=json.loads((O/'r67-integrity.json').read_text(encoding='utf-8'));assert r67['status']=='VERIFIED' and r67['only_line_endings'] is True and sha(R/'docs/evidence/R67/gates/visual-assets.json')==r67['entry_sha256']
performance=json.loads((O/'frame-times.json').read_text(encoding='utf-8'));assert performance['status']=='VERIFIED' and all(x['median']<=18 for x in performance['result'])
syntax=[*R.glob('templates/card-battle/*.js'),*R.glob('templates/card-pack/*.js'),*R.glob('scripts/*.js')]
env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUTF8='1');env.pop('NODE_OPTIONS',None)
for p in syntax:subprocess.run(['node','-c',str(p)],check=True,capture_output=True,env=env,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
for p in (R/'scripts').glob('*r18*.py'):compile(p.read_text(encoding='utf-8'),str(p),'exec')
tested_scripts={}
for p in (R/'scripts').glob('*.js'):
 if (D/'scripts'/p.name).is_file():assert sha(p)==sha(D/'scripts'/p.name),'Test script changed: '+p.name;tested_scripts[p.name]=sha(p)
names=set(subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0'))
names.update(p.relative_to(R).as_posix() for base in ['scripts','templates','docs/content/r18'] for p in (R/base).rglob('*') if p.is_file())
pattern=re.compile(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}');hits=[]
for name in names:
 p=R/name
 if p.is_file() and p.suffix.lower() in {'.md','.js','.py','.html','.css','.json','.yml','.yaml','.txt','.log','.svg','.webmanifest','.toml','.ps1','.sh'}:
  raw=p.read_bytes();codec='utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'
  if pattern.search(raw.decode(codec,errors='replace')):hits.append(name)
assert not hits,'Secret scan hits: '+str(hits)
subprocess.run(['git','diff','--check'],cwd=R,check=True,capture_output=True)
assert json.loads((R/'package.json').read_text(encoding='utf-8'))['version']=='0.30.0'
out=dict(status='VERIFIED',scope='local engineering gates only; Muse acceptance item 5 remains BLOCKED by conflicting screenshot counts',review_acceptance_status='BLOCKED',review_acceptance_blocker='At least 26 distinct frames cannot fit the required 15-frame selection; actual Muse >=8 score is pending.',version='0.30.0',groups=len(expected),javascript_syntax=len(syntax),secret_pattern_hits=0,protected_files=len(protected),protected_changed=changed,cleanup_files=cleanup['count'],cleanup_bytes=cleanup['bytes'],review_count=15,review_dimensions=[390,844],runtime_sha256=state['runtime_sha256'],test_scripts_sha256=tested_scripts)
(O/'release-gates.json').write_text(json.dumps(out,indent=2),encoding='utf-8');print('VERIFIED R18 local gates',len(expected),'groups',len(syntax),'JS; review coverage BLOCKED')
