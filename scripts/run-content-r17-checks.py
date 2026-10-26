"""Sequential regression in a frozen copy; source evidence stays untouched."""
from pathlib import Path
import os,subprocess,json,time,shutil,sys,hashlib
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r17/checks';O.mkdir(parents=True,exist_ok=True);state=O/'full-copy.json'
if '--new-copy' in sys.argv or not state.exists():
 D=R/'.audit-tmp/r17'/('full-'+str(time.time_ns()))
 names=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
 names += [p.relative_to(R).as_posix() for base in ['scripts','templates','docs/art','docs/content/r17'] for p in (R/base).rglob('*') if p.is_file() and 'r17' in p.as_posix().lower() and 'checks/' not in p.as_posix()]
 planned=sum((R/n).stat().st_size for n in set(names) if n and not n.startswith('.audit-tmp/') and (R/n).is_file())
 assert shutil.disk_usage(R).free>=planned+5*1024**3,'BLOCKED: insufficient disk for a new copy plus 5 GiB host reserve; discard only this task own superseded copies first'
 D.mkdir(parents=True)
 for name in sorted(set(names)):
  p=R/name
  if not name or name.startswith('.audit-tmp/') or not p.is_file():continue
  target=D/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,target)
 if os.name=='nt':subprocess.run(['cmd','/d','/c','mklink','/J',str(D/'node_modules'),str(R/'node_modules')],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
 else:(D/'node_modules').symlink_to(R/'node_modules',target_is_directory=True)
 hashes={p.relative_to(R).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in [R/'sw.js',R/'index.html',R/'package.json',*R.glob('templates/**/*.js'),*R.glob('templates/**/*.css'),*R.glob('templates/**/*.html')]}
 state.write_text(json.dumps(dict(copy=str(D),created=time.time(),runtime_sha256=hashes),indent=2),encoding='utf-8')
else:D=Path(json.loads(state.read_text(encoding='utf-8'))['copy'])
env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUTF8='1');env.pop('NODE_OPTIONS',None);env.pop('PYTHONPATH',None)
env['CARD_VERIFIED_COPY_ROOT']=str(D);env['CARD_VERIFIED_COPY_CREATED_AT']=str(json.loads(state.read_text(encoding='utf-8'))['created'])
commands=[('unit','npm test'),('local-rules','npm run verify:local:rules'),('r17','npm run test:content:r17'),('e2e','npm run test:e2e'),('ci-e2e','npm run test:ci:e2e'),('rwd','npm run test:rwd')]
commands += [('r'+str(n),'npm run test:content:r'+str(n)) for n in range(6,17)]
commands += [('cleanup-regression','node scripts/test-content-r11-cleanup.js'),('frames','node scripts/measure-content-r8.js'),('performance','npm run test:r67:performance'),('decisions','node scripts/capture-content-r14-decisions.js'),('r3-timing','node scripts/test-content-r3-e2e.js')]
commands += [('backup-proof','node scripts/capture-content-r17-backup.js')]
only=set(filter(None,os.environ.get('R17_ONLY','').split(',')));history=O/'results.json';results=json.loads(history.read_text(encoding='utf-8')) if history.exists() else []
for name,command in commands:
 if only and name not in only:continue
 assert shutil.disk_usage(R).free>=2*1024**3,'BLOCKED: preserve at least 2 GiB host disk reserve before a test group'
 frozen=json.loads(state.read_text(encoding='utf-8'))['runtime_sha256'];assert all(hashlib.sha256((R/p).read_bytes()).hexdigest()==h and hashlib.sha256((D/p).read_bytes()).hexdigest()==h for p,h in frozen.items()),'Runtime changed: use --new-copy'
 print('EXECUTED '+name,flush=True);start=time.time();log=O/(name+'.log')
 if log.exists():log.rename(O/(name+'-'+str(time.time_ns())+'.log'))
 with log.open('wb') as f:run=subprocess.run(['cmd','/d','/c',command] if os.name=='nt' else ['sh','-c',command],cwd=D,env=env,stdout=f,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
 row=dict(name=name,command=command,exit_code=run.returncode,seconds=round(time.time()-start,2),copy=str(D),status='VERIFIED' if run.returncode==0 else 'BLOCKED');results.append(row);history.write_text(json.dumps(results,indent=2),encoding='utf-8');print(json.dumps(row),flush=True)
 if run.returncode:sys.exit(run.returncode)
print('VERIFIED requested groups',flush=True)
