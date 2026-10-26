"""Prove default validation cannot rewrite R67, even with a stale output override."""
from pathlib import Path
import hashlib,json,os,subprocess,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r19';O.mkdir(parents=True,exist_ok=True)
p=R/'docs/evidence/R67/gates/visual-assets.json';original=p.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest()
head=subprocess.check_output(['git','show','HEAD:docs/evidence/R67/gates/visual-assets.json'],cwd=R)
env={**os.environ,'PYTHONIOENCODING':'utf-8','PYTHONUTF8':'1'};env.pop('CARD_EVIDENCE_OUTPUT',None)
rows=[]
for i in range(2):
    run=subprocess.run([sys.executable,'scripts/test-r67-visual-gates.py'],cwd=R,env=env,capture_output=True)
    assert run.returncode==0,run.stderr.decode('utf-8',errors='replace')
    assert p.read_bytes()==original
    rows.append({'run':i+1,'exit_code':run.returncode,'historical_sha256':sha(p.read_bytes())})
env['CARD_EVIDENCE_OUTPUT']=str(p)
run=subprocess.run([sys.executable,'scripts/test-r67-visual-gates.py'],cwd=R,env=env,capture_output=True)
assert run.returncode!=0 and b'historical evidence is immutable' in run.stderr and p.read_bytes()==original
result={'status':'VERIFIED','entry_sha256':sha(original),'head_sha256':sha(head),'only_line_endings':original.replace(b'\r\n',b'\n')==head.replace(b'\r\n',b'\n'),'default_runs':rows,'stale_historical_override_rejected':True,'cause':'Historical dirty bytes are CRLF versus LF; default output was already moved in R17. R19 also rejects stale CARD_EVIDENCE_OUTPUT pointing into R67 and explicitly writes LF.'}
(O/'r67-integrity.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print('VERIFIED two real default runs and immutable-history override guard')
