"""Final evidence, local work preservation and exact-runtime release gates."""
from pathlib import Path
import json,hashlib,subprocess,re,os
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r16';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protected=json.loads((O/'protected-files.json').read_text(encoding='utf-8'))
changed=[p for p,h in protected['files'].items()if not(R/p).is_file()or sha(R/p)!=h];assert not changed,changed
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'));assert cleanup['status']=='EXECUTED'and all(not(R/x['path']).exists()for x in cleanup['deleted'])
history=json.loads((O/'checks/results.json').read_text(encoding='utf-8'));latest={x['name']:x for x in history}
required=['unit','local-rules','e2e','rwd','r6','r7','r8','r9','r10','r11','r11-cleanup','r12','r13','r14','r15','r16','frames','performance','decisions','r3-timing']
assert all(latest.get(n,{}).get('exit_code')==0 for n in required),[(n,latest.get(n))for n in required if latest.get(n,{}).get('exit_code')!=0]
frozen=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));D=Path(frozen['copy']);assert all(Path(latest[n]['copy'])==D for n in required)
for p,h in frozen['runtime_sha256'].items():assert sha(R/p)==sha(D/p)==h,p
clean=json.loads((O/'checks/clean-ci.json').read_text(encoding='utf-8'));assert clean['status']=='VERIFIED'and len(clean['results'])==5 and all(x['exit_code']==0 for x in clean['results'])
for p,h in frozen['runtime_sha256'].items():assert sha(Path(clean['copy'])/p)==h,p
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'));assert len(review['entries'])==len(list((O/'review-set').glob('*.png')))==15
for row in review['entries']:assert Image.open(R/row['path']).size==(390,844)and sha(R/row['path'])==sha(R/row['source'])==row['sha256']
quarter=json.loads((O/'quarter-check.json').read_text(encoding='utf-8'));assert quarter['status']=='VERIFIED'
for row in quarter['sources']:assert sha(R/row['path'])==row['sha256']
for p,h in review['runtime_sha256'].items():assert sha(R/p)==h
for name in ['fallen','shield','shelter','taunt','spell','cross']:
 for state in ['playing','wrong-result','retried','reloaded','completed','improved']:assert Image.open(O/f'phone-puzzle-{name}-{state}.png').size==(390,844)
for name in ['twin-linked-preview','twin-cancelled','twin-applied','twin-undone','twin-chain-ready','twin-chain-first','twin-chain-reversed','twin-flood-completed','twin-ebb-completed','moen-triggered-before','moen-triggered-resolved','moen-prevented-before','moen-prevented-resolved','moen-triggered-completed','moen-prevented-completed']:assert Image.open(O/f'phone-{name}.png').size==(390,844)
for dims in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r16-twin-{dims[0]}x{dims[1]}.png').size==dims
a=json.loads((O/'acceptance-r16.json').read_text(encoding='utf-8'));assert a['status']=='VERIFIED'and not a['errors'];assert a['branches'][0]['hp']!=a['branches'][1]['hp']and a['branches'][0]['tide']!=a['branches'][1]['tide']
manifest=json.loads((R/'docs/art/ASSET_MANIFEST_CONTENT_R16.json').read_text(encoding='utf-8'));assert manifest['new_illustrations']==manifest['generation_calls']==0
for row in manifest['assets']:assert sha(R/row['path'])==row['sha256']
for row in json.loads((O/'regression-sources.json').read_text(encoding='utf-8')):assert sha(R/row['path'])==row['sha256']and Image.open(R/row['path']).size==(390,844)
frames=json.loads((O/'frame-times.json').read_text(encoding='utf-8'));assert frames['concurrentMachine']and all(x['median']<=18 for x in frames['result'])
files=[R/p for p in subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')if p]
files += [p for base in ['scripts','templates','docs/art','docs/content/r16']for p in(R/base).rglob('*')if p.is_file()and 'r16'in p.as_posix().lower()]
files += [R/'docs/OPTIM_PLAN_CONTENT_R16.md',R/'docs/CODEX_RESPONSE_CONTENT_R16.md']
syntax=sorted(set(p for p in files if p.is_file()and p.suffix=='.js'))
for p in syntax:
 if p.parent==R/'scripts':assert sha(p)==sha(D/p.relative_to(R))==sha(Path(clean['copy'])/p.relative_to(R)),p
 subprocess.run(['node','-c',str(p)],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt'else 0)
for p in (R/'scripts').glob('*r16*.py'):compile(p.read_text(encoding='utf-8'),str(p),'exec')
hits=[]
for p in set(files):
 if p.is_file()and p.suffix.lower()in ['.js','.css','.html','.json','.md','.py','.ps1','.yml','.yaml','.txt','.log']and re.search(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}',p.read_text(encoding='utf-8',errors='replace'),re.I):hits.append(p.relative_to(R).as_posix())
assert not hits,hits
assert json.loads((R/'package.json').read_text(encoding='utf-8'))['version']=='0.28.0'
assert all('card-battle-content-r15-v1'not in(R/p).read_text(encoding='utf-8')for p in frozen['runtime_sha256'])
assert not any(re.search(r'\?{3,}|\ufffd',(R/p).read_text(encoding='utf-8'))for p in frozen['runtime_sha256'])
report=(R/'docs/CODEX_RESPONSE_CONTENT_R16.md').read_text(encoding='utf-8');assert '狀態 **VERIFIED**'in report and 'BLOCKED'in report
g=dict(status='VERIFIED',version='0.28.0',protected_files=len(protected['files']),protected_changed=changed,syntax_files=len(syntax),secret_hits=0,full_groups={n:latest[n]for n in required},clean_ci=clean['results'],new_illustrations=0,review_images=15,cleanup_count=cleanup['count'],cleanup_bytes=cleanup['bytes'],browser_checks=a['checks'],concurrent_reference_p95=frames['result'],failed_development_attempts=sum(x['exit_code']!=0 for x in history),limits=['No physical devices, human playtest, exclusive machine performance or actual Muse rescore.','Old test-input and manifest media and pre-existing untracked files preserved.','Full character pose sets for archer/wolf and ending identity review remain outstanding.'])
(O/'release-gates.json').write_text(json.dumps(g,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in g.items()if k not in ['full_groups','clean_ci','concurrent_reference_p95']},ensure_ascii=False))
