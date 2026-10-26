"""Sequential checks in one disposable test workspace; never overwrite old evidence."""
from pathlib import Path
import argparse, hashlib, json, os, shutil, subprocess, time

R=Path(__file__).resolve().parents[1]
O=R/'docs/content/r19/checks'
D=R/'.audit-tmp/r19-validation'
O.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--only',default='')
args=parser.parse_args()
owned=D/'r19-owned.json'
if D.exists():
    assert owned.is_file(), 'Refuse to reuse an unowned directory'
    created=json.loads(owned.read_text())['created']
else:
    assert D.resolve().is_relative_to((R/'.audit-tmp').resolve())
    D.mkdir(parents=True)
    created=time.time()
    owned.write_text(json.dumps({'created':created,'purpose':'R19 isolated test outputs, delete after verification'}))
    for name,target in [('node_modules',R/'node_modules'),('assets',R/'assets')]:
        dest=D/name;dest.parent.mkdir(parents=True,exist_ok=True)
        if os.name=='nt':
            subprocess.run(['cmd','/d','/c','mklink','/J',str(dest),str(target)],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
        else:dest.symlink_to(target,target_is_directory=True)

names=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
names += [p.relative_to(R).as_posix() for p in (R/'scripts').glob('*r19*') if p.is_file()]
runtime={}
for name in sorted(set(names)):
    p=R/name
    if not name or not p.is_file() or name.startswith('assets/'):continue
    dest=D/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    if name.startswith('templates/') or name in ['sw.js','package.json','package-lock.json','index.html']:
        runtime[name]=hashlib.sha256(p.read_bytes()).hexdigest()
cleanup=R/'docs/content/r19/cleanup.json'
if cleanup.exists():
    for row in json.loads(cleanup.read_text(encoding='utf-8'))['delete']:
        p=(D/row['path']).resolve()
        assert p.is_relative_to((D/'docs').resolve())
        if p.is_file():p.unlink()
(O/'runtime.json').write_text(json.dumps(runtime,indent=2),encoding='utf-8')
env={**os.environ,'PYTHONIOENCODING':'utf-8','PYTHONUTF8':'1','CARD_VERIFIED_COPY_ROOT':str(D),'CARD_VERIFIED_COPY_CREATED_AT':str(created)}
env.pop('NODE_OPTIONS',None);env.pop('PYTHONPATH',None);env.pop('CARD_EVIDENCE_OUTPUT',None)
commands=[('unit','npm test'),('local-rules','npm run verify:local:rules'),('ci-e2e','npm run test:ci:e2e'),('e2e','npm run test:e2e'),('rwd','npm run test:rwd')]
commands += [('r'+str(n),'npm run test:content:r'+str(n)) for n in range(6,19)]
commands += [('r19','npm run test:content:r19')]
commands += [('cleanup-regression','node scripts/test-content-r11-cleanup.js'),('frames','node scripts/measure-content-r8.js'),('performance','npm run test:r67:performance'),('decisions','node scripts/capture-content-r14-decisions.js'),('r3-timing','node scripts/test-content-r3-e2e.js'),('save-export','node scripts/capture-content-r17-backup.js')]
# CI already executes R13–R19. Keep their named targets available for focused
# repair checks, without needlessly rerunning the same browser cases by alias.
selected=set(filter(None,args.only.split(','))) if args.only else {'unit','local-rules','ci-e2e','e2e','rwd',*['r'+str(n) for n in range(6,13)],'r19','cleanup-regression','frames','performance','decisions','r3-timing','save-export'}
history=O/'results.json'
rows=json.loads(history.read_text(encoding='utf-8')) if history.exists() else []
executed=set()
for name,command in commands:
    if selected and name not in selected:continue
    assert all(hashlib.sha256((R/n).read_bytes()).hexdigest()==h for n,h in runtime.items()), 'Source changed during verification'
    print('EXECUTED '+name,flush=True);started=time.time()
    with (O/(name+'.txt')).open('wb') as log:
        run=subprocess.run(['cmd','/d','/c',command] if os.name=='nt' else ['sh','-c',command],cwd=D,env=env,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
    row={'name':name,'command':command,'exit_code':run.returncode,'seconds':round(time.time()-started,2),'status':'VERIFIED' if run.returncode==0 else 'BLOCKED','runtime':hashlib.sha256(json.dumps(runtime,sort_keys=True).encode()).hexdigest()}
    rows=[x for x in rows if x['name']!=name]+[row];history.write_text(json.dumps(rows,indent=2),encoding='utf-8');print(json.dumps(row),flush=True)
    if run.returncode:raise SystemExit(run.returncode)
    executed.add(name)

for producer,name in [('frames','docs/content/r8/frame-times.json'),('performance','docs/evidence/R67/after/performance.json')]:
    if producer not in executed:continue
    p=D/name
    if p.exists():shutil.copy2(p,O/Path(name).name)
# R19 output is the only review media exported from the disposable workspace.
if executed & {'ci-e2e','r19'}:
    for p in (D/'docs/content/r19').glob('*'):
        if p.is_file():shutil.copy2(p,R/'docs/content/r19'/p.name)
    for p in (D/'docs/store/screenshots').glob('content-r19-*'):
        shutil.copy2(p,R/'docs/store/screenshots'/p.name)
print('VERIFIED requested groups',flush=True)
