"""Run all supported regression groups in an isolated local copy, sequentially."""
from pathlib import Path
import os,subprocess,json,time,shutil,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r14/checks';O.mkdir(parents=True,exist_ok=True)
state=O/'full-copy.json'
if '--new-copy'in sys.argv or not state.exists():
 D=R/'.audit-tmp/r14'/('full-'+str(time.time_ns()));D.mkdir(parents=True)
 tracked=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
 extras=[p.relative_to(R).as_posix()for base in ['scripts','templates','assets/art/content-r14','docs/art/source/content-r14','docs/art','docs/content/r14']for p in (R/base).glob('**/*')if p.is_file()and ('r14'in p.as_posix().lower()or 'R14'in p.name)]
 copied=[]
 for name in sorted(set(tracked+extras)):
  if not name or name.startswith('.audit-tmp/'):continue
  p=R/name
  if not p.is_file():continue
  target=D/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,target);copied.append(name)
 # Read-only dependency resolution; do not install into or change the source node_modules.
 if os.name=='nt':subprocess.run(['cmd','/d','/c','mklink','/J',str(D/'node_modules'),str(R/'node_modules')],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
 else:(D/'node_modules').symlink_to(R/'node_modules',target_is_directory=True)
 state.write_text(json.dumps(dict(copy=str(D),files=len(copied),created=time.time()),indent=2),encoding='utf-8')
else:D=Path(json.loads(state.read_text(encoding='utf-8'))['copy'])
env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUTF8='1');env.pop('NODE_OPTIONS',None);env.pop('PYTHONPATH',None)
commands=[('unit','npm test'),('local-rules','npm run verify:local:rules'),('e2e','npm run test:e2e'),('rwd','npm run test:rwd'),('r6','npm run test:content:r6'),('r7','npm run test:content:r7'),('r8','npm run test:content:r8'),('r9','npm run test:content:r9'),('r10','npm run test:content:r10'),('r11','npm run test:content:r11'),('r11-cleanup','node scripts/test-content-r11-cleanup.js'),('r12','npm run test:content:r12'),('r13','node scripts/test-content-r13-e2e.js'),('r14','node scripts/test-content-r14-e2e.js'),('frames','node scripts/measure-content-r8.js'),('performance','npm run test:r67:performance'),('decisions','node scripts/capture-content-r14-decisions.js')]
only=set(filter(None,os.environ.get('R14_ONLY','').split(',')));history=O/'results.json';results=json.loads(history.read_text(encoding='utf-8'))if history.exists()else[]
for name,command in commands:
 if only and name not in only:continue
 start=time.time();print('EXECUTED '+name,flush=True)
 log=O/(name+'.log')
 if log.exists():log.rename(O/(name+'-'+str(time.time_ns())+'.log'))
 with log.open('wb')as f:run=subprocess.run(['cmd','/d','/c',command]if os.name=='nt'else['sh','-c',command],cwd=D,env=env,stdout=f,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt'else 0)
 row=dict(name=name,command=command,exit_code=run.returncode,seconds=round(time.time()-start,2),copy=str(D),status='VERIFIED'if run.returncode==0 else'BLOCKED');results.append(row);history.write_text(json.dumps(results,indent=2),encoding='utf-8');print(json.dumps(row),flush=True)
 if run.returncode:sys.exit(run.returncode)
print('VERIFIED requested full-copy groups',flush=True)
