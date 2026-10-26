"""Final local gates, exact artifact readback and secret-pattern scan. No secret stores."""
from pathlib import Path
import subprocess,json,hashlib,re,os
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r15';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protected=json.loads((O/'protected-files.json').read_text(encoding='utf-8'))
changed=[p for p,h in protected['files'].items()if not(R/p).is_file()or sha(R/p)!=h];assert not changed,changed
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'));assert len(review['entries'])==15
for row in review['entries']:assert Image.open(R/row['path']).size==(390,844)and sha(R/row['path'])==sha(R/row['source'])==row['sha256']
assert all(sha(R/name)==h for name,h in review['runtime_sha256'].items())
for name in ['fallen','shield','shelter','taunt','spell','cross']:
 for state in ['completed','playing','wrong-result','retried','reloaded']:assert Image.open(O/f'phone-puzzle-{name}-{state}.png').size==(390,844)
for state in ['playing','completed']:assert Image.open(O/f'phone-puzzle-undertow-{state}.png').size==(390,844)
for name in ['twin-linked-preview','twin-cancelled','twin-undone','twin-chain-ready','twin-chain-first','twin-chain-reversed','twin-flood-playing','twin-ebb-playing','twin-flood-completed','twin-ebb-completed','moen-decision','moen-decision-cancelled','moen-triggered-completed','moen-prevented-completed']:assert Image.open(O/f'phone-{name}.png').size==(390,844)
for dims in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r15-twin-{dims[0]}x{dims[1]}.png').size==dims
manifest=json.loads((R/'docs/art/ASSET_MANIFEST_CONTENT_R15.json').read_text(encoding='utf-8'));assert manifest['new_illustrations']==manifest['generation_calls']==0
for row in manifest['assets']:assert sha(R/row['path'])==row['sha256']
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'));assert cleanup['status']=='EXECUTED'and cleanup['all_absent']and all(not(R/x['path']).exists()for x in cleanup['deleted'])
history=json.loads((O/'checks/results.json').read_text(encoding='utf-8'));latest={x['name']:x for x in history};required=['unit','local-rules','e2e','rwd','r6','r7','r8','r9','r10','r11','r11-cleanup','r12','r13','r14','r15','frames','performance','decisions','r3-timing'];assert all(latest.get(n,{}).get('exit_code')==0 for n in required),[(n,latest.get(n))for n in required if latest.get(n,{}).get('exit_code')!=0]
frozen=json.loads((O/'checks/full-copy.json').read_text(encoding='utf-8'));assert all(Path(latest[n]['copy'])==Path(frozen['copy'])for n in required),'All final groups must refer to the same runtime copy'
for name,h in frozen['runtime_sha256'].items():assert sha(R/name)==sha(Path(frozen['copy'])/name)==h
clean=json.loads((O/'checks/clean-ci.json').read_text(encoding='utf-8'));assert clean['status']=='VERIFIED'and len(clean['results'])==5 and all(x['exit_code']==0 for x in clean['results'])
for name,h in frozen['runtime_sha256'].items():assert sha(Path(clean['copy'])/name)==h,'Clean CI runtime must match the delivered game'
frames=json.loads((O/'frame-times.json').read_text(encoding='utf-8'));assert frames['concurrentMachine']and all(x['median']<=18 for x in frames['result'])
files=[R/x for x in subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')if x]
files += [p for base in ['scripts','templates','docs/art','docs/content/r15']for p in(R/base).rglob('*')if p.is_file()and 'r15'in p.as_posix().lower()]
files += [R/'docs/OPTIM_PLAN_CONTENT_R15.md',R/'docs/CODEX_RESPONSE_CONTENT_R15.md']
syntax=sorted(set(p for p in files if p.suffix=='.js'and p.is_file()))
for p in syntax:
 rel=p.relative_to(R)
 if rel.parts[0]=='scripts':assert sha(p)==sha(Path(frozen['copy'])/rel)==sha(Path(clean['copy'])/rel),'Delivered test source differs from verification copies: '+str(rel)
 subprocess.run(['node','-c',str(p)],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt'else 0)
for p in(R/'scripts').glob('*r15*.py'):compile(p.read_text(encoding='utf-8'),str(p),'exec')
hits=[]
for p in set(files):
 if p.is_file()and p.suffix.lower()in ['.js','.css','.html','.json','.md','.py','.ps1','.toml','.ini','.cfg','.env','.yml','.yaml','.txt','.log']and re.search(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}',p.read_text(encoding='utf-8',errors='replace'),re.I):hits.append(p.relative_to(R).as_posix())
assert not hits,hits
for row in json.loads((O/'regression-sources.json').read_text(encoding='utf-8')):assert sha(R/row['path'])==row['sha256']and Image.open(R/row['path']).size==(390,844)
assert json.loads((R/'package.json').read_text(encoding='utf-8'))['version']=='0.27.0'
report=(R/'docs/CODEX_RESPONSE_CONTENT_R15.md').read_text(encoding='utf-8');assert '狀態 **VERIFIED**'in report and '最終完整檢查尚在進行'not in report
runtime=[R/p for p in review['runtime_sha256']];assert not any(re.search(r'\?{3,}|\ufffd',p.read_text(encoding='utf-8'))for p in runtime)
gate=dict(status='VERIFIED',version='0.27.0',protected_files=len(protected['files']),protected_changed=changed,syntax_files=len(syntax),secret_hits=0,full_groups={n:latest[n]for n in required},clean_ci=clean['results'],new_illustrations=0,review_images=15,cleanup_count=cleanup['count'],cleanup_bytes=cleanup['bytes'],concurrent_reference_p95=frames['result'],prior_failed_attempts=sum(x['exit_code']!=0 for x in history),limits=['No native device, human playtest, exclusive performance slot or actual Muse rescore.','Some older media retained because verification scripts read it; exact reasons in cleanup.json.','Review-set has five originals per feature; additional acceptance originals are documented separately.'])
(O/'release-gates.json').write_text(json.dumps(gate,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in gate.items()if k not in ['full_groups','clean_ci','concurrent_reference_p95']},ensure_ascii=False))
