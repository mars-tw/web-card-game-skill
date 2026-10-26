"""Final readback consumes current-round evidence only; no external score is invented."""
from pathlib import Path
import hashlib,json,os,re,subprocess
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r19';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
required=['unit','local-rules','ci-e2e','e2e','rwd',*['r'+str(n) for n in range(6,13)],'r19','cleanup-regression','frames','performance','decisions','r3-timing','save-export']
rows={x['name']:x for x in json.loads((O/'checks/results.json').read_text(encoding='utf-8'))}
assert all(rows.get(n,{}).get('exit_code')==0 for n in required),'Missing or failed group'
runtime=json.loads((O/'checks/runtime.json').read_text(encoding='utf-8'))
assert all(sha(R/n)==h for n,h in runtime.items()),'Source differs from tested runtime'
digest=hashlib.sha256(json.dumps(runtime,sort_keys=True).encode()).hexdigest()
assert all(rows[n]['runtime']==digest for n in required),'Groups used different runtime'
for n,h in json.loads((O/'checks/test-scripts-sha256.json').read_text(encoding='utf-8')).items():assert sha(R/n)==h,'Test script changed after verification: '+n
(O/'checks/current-results.json').write_text(json.dumps([rows[n] for n in required],indent=2),encoding='utf-8')
(O/'checks/results.json').write_text(json.dumps([rows[n] for n in required],indent=2),encoding='utf-8')
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'))
changed=[n for n,h in protected.items() if not (R/n).is_file() or sha(R/n)!=h]
assert not changed,changed
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'))
assert all(not (R/x['path']).exists() for x in cleanup['delete'])
temporary=json.loads((O/'temporary-cleanup.json').read_text(encoding='utf-8'))
assert temporary['status']=='EXECUTED' and not (R/'.audit-tmp/r19-validation').exists()
assert all(not (R/x['path']).exists() for x in temporary['deleted'])
accept=json.loads((O/'acceptance-r19.json').read_text(encoding='utf-8'));assert accept['status']=='VERIFIED' and not accept['errors'] and accept['checks']>100
assert accept['audio']['muted'] is True and accept['audio']['unlocked'] is False
for x in accept['captures']:assert sha(R/x['path'])==x['sha256'],'Current image differs from capture-time bytes'
for x in json.loads((O/'capture-sources.json').read_text(encoding='utf-8'))['sources']:
    p=R/x['path'];assert Image.open(p).size==tuple(x['size']) and sha(p)==x['sha256']
for d in ['fallen','shield','shelter','taunt','spell','cross']:
    for state in ['playing','hint','failed-first','completed']:
        assert Image.open(O/f'phone-puzzle-{d}-{state}.png').size==(390,844)
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'))
assert len(review['entries'])==len(list((O/'review-set').glob('*.png')))==15
for i,x in enumerate(review['entries'],1):
    p=R/x['path'];assert p.name.startswith(f'{i:02d}-') and Image.open(p).size==(390,844) and sha(p)==x['sha256']==sha(R/x['source'])
    assert x['checked'] is True and x['inspection']
for size in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r19-twin-{size[0]}x{size[1]}.png').size==size
r67=json.loads((O/'r67-integrity.json').read_text(encoding='utf-8'));assert r67['status']=='VERIFIED' and r67['stale_historical_override_rejected'] and sha(R/'docs/evidence/R67/gates/visual-assets.json')==r67['entry_sha256']
isolation=json.loads((O/'validator-write-isolation.json').read_text(encoding='utf-8'));assert isolation['status']=='VERIFIED'
for x in isolation['files']:assert sha(R/x['path'])==x['source_sha256']==x['head_sha256']
frames=json.loads((O/'checks/frame-times.json').read_text(encoding='utf-8'));assert frames['status']=='VERIFIED' and all(x['median']<=18 for x in frames['result'])
syntax=[*R.glob('templates/card-battle/*.js'),*R.glob('templates/card-pack/*.js'),*R.glob('scripts/*.js')]
for p in syntax:subprocess.run(['node','-c',str(p)],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
for p in (R/'scripts').glob('*r19*.py'):compile(p.read_text(encoding='utf-8'),str(p),'exec')
names=set(subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0'))
head_names=subprocess.check_output(['git','ls-tree','-r','--name-only','-z','HEAD'],cwd=R).decode('utf-8').split('\0')
old_store=[n for n in head_names if n.startswith('docs/store/screenshots/')]
for n in old_store:
    assert (R/n).is_file(),'Existing store screenshot deleted: '+n
    if n not in protected:assert (R/n).read_bytes()==subprocess.check_output(['git','show','HEAD:'+n],cwd=R),'Existing store screenshot changed: '+n
names.update(p.relative_to(R).as_posix() for base in ['scripts','templates','docs/content/r19'] for p in (R/base).rglob('*') if p.is_file())
pattern=re.compile(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}');hits=[]
for name in names:
    p=R/name
    if not p.is_file() or p.suffix.lower() not in {'.md','.js','.py','.html','.css','.json','.yml','.yaml','.txt','.log','.svg','.webmanifest','.toml','.ps1','.sh'}:continue
    b=p.read_bytes();codec='utf-16' if b.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'
    if pattern.search(b.decode(codec,errors='replace')):hits.append(name)
assert not hits,'Secret-pattern hit paths: '+str(hits)
subprocess.run(['git','diff','--check'],cwd=R,check=True,capture_output=True)
assert json.loads((R/'package.json').read_text(encoding='utf-8'))['version']=='0.31.0'
result={'status':'VERIFIED','scope':'Local engineering checks; external Muse score and native-device tests remain BLOCKED','version':'0.31.0','groups':len(required),'r19_browser_checks':accept['checks'],'javascript_syntax':len(syntax),'secret_pattern_hits':0,'protected_files':len(protected),'protected_changed':changed,'cleanup_files':cleanup['count'],'cleanup_bytes':cleanup['bytes'],'review_count':15,'runtime_sha256':runtime}
(O/'release-gates.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print('VERIFIED R19',len(required),'groups;',accept['checks'],'browser checks;',len(syntax),'syntax checks; secret hits 0')
