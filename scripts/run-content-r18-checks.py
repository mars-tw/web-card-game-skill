"""One frozen copy, sequential browsers, no writes to earlier round evidence."""
from pathlib import Path
import os, subprocess, json, time, shutil, sys, hashlib
R=Path(__file__).resolve().parents[1]; O=R/'docs/content/r18/checks'; O.mkdir(parents=True,exist_ok=True); state=O/'full-copy.json'
if '--new-copy' in sys.argv or not state.exists():
 D=R/'.r18-verification'/('full-'+str(time.time_ns()))
 names=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
 names += [p.relative_to(R).as_posix() for base in ['scripts','templates'] for p in (R/base).rglob('*') if p.is_file() and ('r18' in p.name or p.name=='playwright-silent.js')]
 planned=sum((R/n).stat().st_size for n in set(names) if n and (R/n).is_file())
 assert shutil.disk_usage(R).free>planned+4*1024**3, 'BLOCKED disk reserve'
 D.mkdir(parents=True)
 for n in sorted(set(names)):
  p=R/n
  if not n or not p.is_file():continue
  dest=D/n;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
 if os.name=='nt':subprocess.run(['cmd','/d','/c','mklink','/J',str(D/'node_modules'),str(R/'node_modules')],check=True,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
 else:(D/'node_modules').symlink_to(R/'node_modules',target_is_directory=True)
 runtime={p.relative_to(R).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in [R/'sw.js',R/'index.html',R/'package.json',*R.glob('templates/**/*.js'),*R.glob('templates/**/*.css'),*R.glob('templates/**/*.html')]}
 state.write_text(json.dumps(dict(copy=str(D),created=time.time(),runtime_sha256=runtime),indent=2),encoding='utf-8')
else:D=Path(json.loads(state.read_text(encoding='utf-8'))['copy'])
# Keep this run's immutable inputs alive on a host where another cleanup may
# remove temporary files. Windows read handles deny writes/deletes, not reads.
handles=[]
if os.name=='nt':
 import ctypes
 from ctypes import wintypes
 kernel=ctypes.WinDLL('kernel32',use_last_error=True)
 kernel.CreateFileW.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,wintypes.LPVOID,wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
 kernel.CreateFileW.restype=wintypes.HANDLE
 kernel.CloseHandle.argtypes=[wintypes.HANDLE]
 kernel.DeleteFileW.argtypes=[wintypes.LPCWSTR];kernel.DeleteFileW.restype=wintypes.BOOL
 def hold(p):
  h=kernel.CreateFileW(str(p.resolve()),0x80000000,1,None,3,128,None)
  assert h!=ctypes.c_void_p(-1).value, 'Cannot freeze '+str(p)+' error '+str(ctypes.get_last_error())
  handles.append(h)
 inputs=[p for base in ['templates','assets','docs/evidence/R67/before'] for p in (D/base).rglob('*') if p.is_file()]
 inputs += [D/n for n in ['package.json','package-lock.json','sw.js','index.html','manifest.webmanifest']]
 for p in inputs:hold(p)
 probe=D/'r18-freeze-probe.txt';probe.write_text('owned freeze test',encoding='utf-8');hold(probe)
 denied=not kernel.DeleteFileW(str(probe.resolve()));error=ctypes.get_last_error();assert denied and error==32,'Active input deletion must be denied'
 kernel.CloseHandle(handles.pop());probe.unlink()
 (O/'freeze-protection.json').write_text(json.dumps(dict(status='VERIFIED',copy=str(D),held_files=len(inputs),delete_probe_error=error,method='Windows GENERIC_READ with FILE_SHARE_READ only; handles live until runner exits.'),indent=2),encoding='utf-8')
env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUTF8='1');env.pop('NODE_OPTIONS',None);env.pop('PYTHONPATH',None)
env['CARD_VERIFIED_COPY_ROOT']=str(D);env['CARD_VERIFIED_COPY_CREATED_AT']=str(json.loads(state.read_text(encoding='utf-8'))['created'])
commands=[('unit','npm test'),('local-rules','npm run verify:local:rules'),('ci-e2e','npm run test:ci:e2e'),('r18','npm run test:content:r18'),('e2e','npm run test:e2e'),('rwd','npm run test:rwd')]
commands += [('r'+str(n),'npm run test:content:r'+str(n)) for n in range(6,18)]
commands += [('cleanup-regression','node scripts/test-content-r11-cleanup.js'),('frames','node scripts/measure-content-r8.js'),('performance','npm run test:r67:performance'),('decisions','node scripts/capture-content-r14-decisions.js'),('r3-timing','node scripts/test-content-r3-e2e.js'),('backup-proof','node scripts/capture-content-r17-backup.js')]
only=set(filter(None,os.environ.get('R18_ONLY','').split(',')));history=O/'results.json';results=json.loads(history.read_text(encoding='utf-8')) if history.exists() else []
for name,command in commands:
 if only and name not in only:continue
 if name=='r18' and os.environ.get('R18_E2E_ARGS'):command+=' -- '+os.environ['R18_E2E_ARGS']
 assert shutil.disk_usage(R).free>2*1024**3, 'BLOCKED host disk reserve'
 frozen=json.loads(state.read_text(encoding='utf-8'))['runtime_sha256'];assert all(hashlib.sha256((R/p).read_bytes()).hexdigest()==h and hashlib.sha256((D/p).read_bytes()).hexdigest()==h for p,h in frozen.items()),'Changed runtime: use --new-copy'
 print('EXECUTED '+name,flush=True);start=time.time();log=O/(name+'.log')
 if log.exists():log.rename(O/(name+'-'+str(time.time_ns())+'.log'))
 with log.open('wb') as f:run=subprocess.run(['cmd','/d','/c',command] if os.name=='nt' else ['sh','-c',command],cwd=D,env=env,stdout=f,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
 row=dict(name=name,command=command,exit_code=run.returncode,seconds=round(time.time()-start,2),copy=str(D),status='VERIFIED' if run.returncode==0 else 'BLOCKED');results.append(row);history.write_text(json.dumps(results,indent=2),encoding='utf-8');print(json.dumps(row),flush=True)
 if run.returncode:sys.exit(run.returncode)
print('VERIFIED requested groups',flush=True)
