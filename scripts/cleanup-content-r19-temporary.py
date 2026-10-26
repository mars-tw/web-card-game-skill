"""Remove this round's owned workspace; junction targets are never traversed."""
from pathlib import Path
import json,os,shutil
R=Path(__file__).resolve().parents[1];D=R/'.audit-tmp/r19-validation';O=R/'docs/content/r19'
assert Path.cwd().resolve()==R and D.resolve().is_relative_to((R/'.audit-tmp').resolve())
previous=json.loads((O/'temporary-cleanup.json').read_text(encoding='utf-8')) if (O/'temporary-cleanup.json').exists() else {'deleted':[],'runs':0}
rows=list(previous['deleted'])
early=O/'temporary-review-cleanup.json'
if early.exists():
    rows.extend(json.loads(early.read_text(encoding='utf-8'))['deleted'])
    rows.append({'path':early.relative_to(R).as_posix(),'bytes':early.stat().st_size});early.unlink()
if D.exists():
    assert (D/'r19-owned.json').is_file(),'No ownership sentinel'
    for name,target in [('node_modules',R/'node_modules'),('assets',R/'assets')]:
        p=D/name
        assert p.resolve()==target.resolve(),'Unexpected junction target'
        if os.name=='nt':os.rmdir(p)
        else:p.unlink()
    for base,dirs,files in os.walk(D,followlinks=False):
        for name in dirs:
            p=Path(base)/name
            assert not p.is_symlink() and not (hasattr(p,'is_junction') and p.is_junction()),'Unexpected linked directory'
        for name in files:
            p=Path(base)/name;assert p.resolve().is_relative_to(D.resolve());rows.append({'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size})
    shutil.rmtree(D)
    assert not D.exists()
for name in ['unit.log','browser.log','browser-moen.txt','failure-r19.txt','checks/layout-probe.txt','checks/selector-probe.txt',*['checks/r'+str(n)+'.txt' for n in range(13,19)]]:
    p=O/name
    if p.exists():rows.append({'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size});p.unlink()
current={x['path'] for x in json.loads((O/'capture-sources.json').read_text(encoding='utf-8'))['sources']}
for p in O.glob('phone-*.png'):
    if p.relative_to(R).as_posix() not in current:
        rows.append({'path':p.relative_to(R).as_posix(),'bytes':p.stat().st_size});p.unlink()
receipt={'status':'EXECUTED','runs':previous.get('runs',1)+1,'count':len(rows),'bytes':sum(x['bytes'] for x in rows),'scope':'Cumulative deletion events for R19 owned workspaces and known R19 intermediate logs; repeated paths were recreated by separate validation runs. Browser-managed OS profiles released on browser.close. Pre-existing ignored/untracked paths untouched.','retained_for_validation':[{'path':'.audit-tmp/r67/visual-assets.json','reader':'scripts/verify-content-r17.py','reason':'Existing validation input; not an intermediate screenshot or backup.'}],'deleted':rows}
(O/'temporary-cleanup.json').write_text(json.dumps(receipt,indent=2),encoding='utf-8')
print('VERIFIED removed owned intermediate files',receipt['count'],'bytes',receipt['bytes'])
