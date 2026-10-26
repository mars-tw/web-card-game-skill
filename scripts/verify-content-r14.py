"""Final local integrity checks. Never reads credential stores or changes source files."""
from pathlib import Path
import json,hashlib,subprocess,re,os
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r14';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protected=json.loads((O/'protected-files.json').read_text(encoding='utf-8'))
changed=[p for p,h in protected.items()if not (R/p).is_file()or sha(R/p)!=h['sha256']];assert not changed,changed
stores=subprocess.check_output(['git','ls-tree','-r','HEAD','--','docs/store/screenshots'],cwd=R).decode('utf-8').splitlines()
for row in stores:
 meta,name=row.split('\t',1);assert (R/name).is_file()and subprocess.check_output(['git','hash-object',str(R/name)],cwd=R).decode().strip()==meta.split()[2],name
manifest=json.loads((R/'docs/art/ASSET_MANIFEST_CONTENT_R14.json').read_text(encoding='utf-8'));assert manifest['tool']=='image_gen.imagegen'and manifest['new_illustrations']==manifest['generation_calls']==1
for row in manifest['assets']:assert sha(R/row['path'])==row['sha256']and list(Image.open(R/row['path']).size)==[row['width'],row['height']]
review=json.loads((O/'review-index.json').read_text(encoding='utf-8'));assert len(review['entries'])==15
for row in review['entries']:assert Image.open(R/row['path']).size==(390,844)and sha(R/row['path'])==sha(R/row['source'])==row['sha256']
for name in ['fallen','shield','shelter','taunt','spell','cross']:assert (O/f'phone-puzzle-{name}-completed.png').is_file()
for dims in [(1290,2796),(2064,2752)]:assert Image.open(R/f'docs/store/screenshots/content-r14-twin-{dims[0]}x{dims[1]}.png').size==dims
cleanup=json.loads((O/'cleanup.json').read_text(encoding='utf-8'));assert cleanup['status']=='EXECUTED'and cleanup['all_absent']and all(not (R/x['path']).exists()for x in cleanup['deleted'])
history=json.loads((O/'checks/results.json').read_text(encoding='utf-8'));latest={x['name']:x for x in history}
required=['unit','local-rules','e2e','rwd','r6','r7','r8','r9','r10','r11','r11-cleanup','r12','r13','r14','frames','performance','decisions'];assert all(latest.get(n,{}).get('exit_code')==0 for n in required),latest
clean=json.loads((O/'checks/clean-ci.json').read_text(encoding='utf-8'));assert clean['status']=='VERIFIED'and len(clean['results'])==5 and all(x['exit_code']==0 for x in clean['results'])
frames=json.loads((O/'frame-times.json').read_text(encoding='utf-8'));assert frames['concurrentMachine']and all(x['median']<=18 for x in frames['result'])
inputs=[R/x for x in subprocess.check_output(['git','ls-files','-z'],cwd=R).decode().split('\0')if x]
inputs += [p for base in ['scripts','templates','assets/art/content-r14','docs/content/r14','docs/art']for p in (R/base).rglob('*')if p.is_file()and ('r14'in p.as_posix().lower())]
syntax=sorted(set([p for p in inputs if p.suffix=='.js'and p.is_file()]))
for p in syntax:subprocess.run(['node','-c',str(p)],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt'else 0)
hits=[]
for p in set(inputs):
 if not p.is_file()or p.suffix.lower()not in ['.js','.css','.html','.json','.md','.py','.yml','.yaml','.txt','.log']:continue
 if re.search(r'sk-proj-[A-Za-z0-9_-]{20}|sk-[a-z0-9]{40}',p.read_text(encoding='utf-8',errors='replace'),re.I):hits.append(p.relative_to(R).as_posix())
assert not hits,hits
assert json.loads((R/'package.json').read_text(encoding='utf-8'))['version']=='0.26.0'
runtime=[R/'sw.js',R/'index.html',*R.glob('templates/**/*.js'),*R.glob('templates/**/*.css'),*R.glob('templates/**/*.html')]
assert not any('card-battle-content-r13-v1'in p.read_text(encoding='utf-8')for p in runtime)
assert not any(re.search(r'\?{3,}|\ufffd',p.read_text(encoding='utf-8'))for p in runtime),'runtime encoding replacements'
for name,digest in review['runtime_sha256'].items():assert sha(R/name)==digest,name
receipt=dict(status='VERIFIED',version='0.26.0',protected_files=len(protected),protected_changed=changed,preserved_store_images=len(stores),syntax_files=len(syntax),secret_hits=0,full_groups={n:latest[n]for n in required},clean_ci=clean['results'],prior_failed_attempts=sum(x['exit_code']!=0 for x in history),new_illustrations=1,review_images=15,cleanup_count=cleanup['count'],cleanup_bytes=cleanup['bytes'],concurrent_reference_p95=frames['result'],limits=['R13 Muse review file missing; R12 MUSE/GPT/CLAUDE used.','No native device, human playtest, exclusive performance or actual Muse rescore.','Fallen puzzle ends with no surviving minion; true board preserved.'])
(O/'release-gates.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in receipt.items()if k not in ['full_groups','clean_ci','concurrent_reference_p95']},ensure_ascii=False))
