"""Delete only hash-bound tracked superseded media; never delete entry untracked files."""
from pathlib import Path
import hashlib,json,re,subprocess,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r19';O.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protected=json.loads((O/'protected-entry.json').read_text(encoding='utf-8'))
names=subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')
# Retain media read by manifest/hash validators and historical review verifiers.
sources=[p for base in ['scripts','templates','docs/art'] for p in (R/base).rglob('*') if p.is_file() and p.suffix in {'.js','.py','.json','.html','.css'}]
sources += list((R/'docs/content').glob('r*/review-index.json'))
sources += [p for p in (R/'docs/evidence').rglob('*.json') if 'manifest' in p.name.lower()]
texts=[(p.relative_to(R).as_posix(),p.read_text(encoding='utf-8',errors='replace')) for p in sources if p.name!='cleanup-content-r19.py']
prior=json.loads((O/'cleanup.json').read_text(encoding='utf-8')) if (O/'cleanup.json').exists() else {'delete':[]}
delete=[];keep=[]
for name in names:
    p=R/name
    if not name or not p.is_file() or p.suffix.lower() not in {'.png','.jpg','.jpeg','.webp','.gif','.mp4','.webm','.mov','.m4v'}:continue
    if not (re.match(r'docs/content/r(?:[1-9]|1[0-8])/',name) or name.startswith('docs/evidence/')):continue
    assert p.resolve().is_relative_to((R/'docs').resolve())
    if name in protected:keep.append({'path':name,'reason':'entry uncommitted file'});continue
    head=subprocess.check_output(['git','show','HEAD:'+name],cwd=R)
    if p.read_bytes()!=head:keep.append({'path':name,'reason':'existing dirty media'});continue
    readers=[source for source,text in texts if name in text or (not source.endswith('review-index.json') and '/development/' not in name and (p.name in text or (len(p.stem)>12 and p.stem in text)))]
    # A capture target alone is not an input. Exact generated-name references
    # are conservatively kept when a validator may read them later.
    if readers:keep.append({'path':name,'reason':'code or validation dependency','readers':readers});continue
    delete.append({'path':name,'bytes':len(head),'sha256':hashlib.sha256(head).hexdigest()})
combined=prior['delete']+delete
plan={'status':'PREPARED','count':len(combined),'bytes':sum(x['bytes'] for x in combined),'delete':combined,'kept':keep,'protected_entry_files':len(protected),'scope':'Tracked historical review media only; all pre-existing untracked files, Markdown and store screenshots retained.'}
(O/'cleanup-plan.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
if '--apply' in sys.argv:
    for row in delete:
        p=(R/row['path']).resolve();assert p.is_relative_to((R/'docs').resolve()) and sha(p)==row['sha256'];p.unlink()
    assert all(not (R/x['path']).exists() for x in combined)
    plan['status']='EXECUTED';(O/'cleanup.json').write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf-8')
print(plan['status'],plan['count'],'files',plan['bytes'],'bytes; retained dependencies',len(keep))
