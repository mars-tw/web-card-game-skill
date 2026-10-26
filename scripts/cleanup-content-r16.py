"""Hash-bound cleanup of tracked, unchanged, superseded review media only."""
from pathlib import Path
import subprocess,json,re,hashlib,sys
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r16';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
media={'.png','.webp','.jpg','.jpeg','.gif','.mp4','.webm','.mov'}
tracked=set(filter(None,subprocess.check_output(['git','ls-files','-z'],cwd=R).decode('utf-8').split('\0')))
dirty=set(filter(None,subprocess.check_output(['git','diff','--name-only','-z'],cwd=R).decode('utf-8').split('\0')))
protected=json.loads((O/'protected-files.json').read_text(encoding='utf-8'))['files']
receipt_path=O/'cleanup.json'
if receipt_path.exists():
 old=json.loads(receipt_path.read_text(encoding='utf-8'))
 if old['status']=='EXECUTED':
  assert all(not(R/x['path']).exists()for x in old['deleted'])
  if '--prune-outputs'in sys.argv:
   if old.get('output_only_prune',{}).get('status')=='EXECUTED':print('VERIFIED output-only prune already executed',old['output_only_prune']['count']);sys.exit(0)
   # These exact scripts generate screenshots; inspection found no filesystem read
   # of prior evidence. Matching only a basename had also kept obsolete copies.
   writers=['test-content-r1-e2e.js','test-content-r9-return.js','test-content-r11-cleanup.js','test-content-r12-feedback.js','test-content-r13-impact.js','test-content-r2-e2e.js','capture-content-r8-effects.js','test-content-r3-e2e.js','test-content-r4-e2e.js','test-r75-art.js','capture-r76-wet.js','test-r77-tide.js','test-r78-art.js']
   for name in writers:
    source=(R/'scripts'/name).read_text(encoding='utf-8');assert not re.search(r'readFile|existsSync|Image\.open|read_bytes|imread|copyFile',source),name
   candidates=[x for x in old['retained']if any(x['reason'].endswith('/'+name)for name in writers)]
   plan=[]
   for row in candidates:
    rel=row['path'];p=(R/rel).resolve();assert rel in tracked and rel not in dirty and rel not in protected and p.is_relative_to(R.resolve());assert rel.startswith(('docs/content/','docs/evidence/'))
    plan.append(dict(path=rel,bytes=p.stat().st_size,sha256=sha(p)))
   extra=dict(status='PREPARED',count=len(plan),bytes=sum(x['bytes']for x in plan),deleted=plan,reason='Only generated outputs and obsolete same-basename copies, not input media; all referenced input contracts and review indices still retained.')
   (O/'cleanup-prune-plan.json').write_text(json.dumps(extra,ensure_ascii=False,indent=2),encoding='utf-8');print('PREPARED output-only prune',len(plan),extra['bytes'])
   if '--apply'in sys.argv:
    for row in plan:
     p=(R/row['path']).resolve();assert p.is_relative_to(R.resolve())and sha(p)==row['sha256'];p.unlink()
    removed={x['path']for x in plan};old['deleted']+=plan;old['retained']=[x for x in old['retained']if x['path']not in removed];old['count']=len(old['deleted']);old['bytes']=sum(x['bytes']for x in old['deleted']);old['all_absent']=all(not(R/x['path']).exists()for x in old['deleted']);extra['status']='EXECUTED';old['output_only_prune']=extra
    receipt_path.write_text(json.dumps(old,ensure_ascii=False,indent=2),encoding='utf-8');print('EXECUTED total',old['count'],old['bytes'],'retained',len(old['retained']))
   sys.exit(0)
  print('VERIFIED already cleaned',old['count'],old['bytes']);sys.exit(0)
scripts=[(p.relative_to(R).as_posix(),p.read_text(encoding='utf-8'))for p in(R/'scripts').glob('*')if p.suffix in ['.js','.py']and not p.name.startswith(('cleanup-','finalize-','run-content-','collect-content-','preserve-'))]
manifest='\n'.join(p.read_text(encoding='utf-8')for p in(R/'docs/art').glob('*.json'))
# Older integrity verifiers read their published review indices and six result files.
indexed={}
for index in(R/'docs/content').glob('r*/review-index.json'):
 if index.parent.name=='r16':continue
 data=json.loads(index.read_text(encoding='utf-8'))
 for row in data.get('entries',[]):
  for key in ['path','source']:
   value=row.get(key)
   if isinstance(value,str):indexed[value]='歷史驗證讀取 review-index.json 的來源／精選圖'
 for name in ['fallen','shield','shelter','taunt','spell','cross']:indexed[index.parent.relative_to(R).as_posix()+f'/phone-puzzle-{name}-completed.png']='歷史版本驗證明確檢查六題完成原圖'
plan=[];kept=[]
for rel in sorted(tracked):
 p=R/rel
 if not p.is_file()or p.suffix.lower()not in media or not(rel.startswith('docs/evidence/')or re.match(r'docs/content/r\d+/',rel)):continue
 if rel.startswith(('docs/content/r16/','docs/evidence/content-r16/'))or rel in protected or rel in dirty:continue
 reason=indexed.get(rel)
 if not reason and rel in manifest:reason='素材 manifest 的原始來源／雜湊契約'
 if not reason:
  for script,source in scripts:
   if rel in source or p.name in source:reason='測試或驗證腳本精確引用：'+script;break
 if not reason and rel.startswith(('docs/evidence/R67/before/','docs/evidence/R67/after/','docs/evidence/R67/sources/','docs/evidence/R67/contact','docs/evidence/r74-store/')):reason='既有視覺驗證的動態讀取來源'
 if reason:kept.append(dict(path=rel,reason=reason));continue
 target=p.resolve();assert target.is_relative_to(R.resolve())and(target.is_relative_to((R/'docs/content').resolve())or target.is_relative_to((R/'docs/evidence').resolve()))
 plan.append(dict(path=rel,bytes=p.stat().st_size,sha256=sha(p)))
receipt=dict(status='PREPARED',count=len(plan),bytes=sum(x['bytes']for x in plan),deleted=plan,retained=kept,policy='Tracked unchanged obsolete review media only; no existing untracked files, user edits, Markdown, store media, source art or test inputs deleted.')
receipt_path.write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf-8');print('PREPARED',len(plan),'files',receipt['bytes'],'bytes; retained test/art inputs',len(kept))
if '--apply'in sys.argv:
 for row in plan:
  p=(R/row['path']).resolve();assert p.is_relative_to(R.resolve())and row['path']in tracked and row['path']not in protected and row['path']not in dirty;assert sha(p)==row['sha256'];p.unlink()
 receipt.update(status='EXECUTED',all_absent=all(not(R/x['path']).exists()for x in plan));receipt_path.write_text(json.dumps(receipt,ensure_ascii=False,indent=2),encoding='utf-8');print('EXECUTED',len(plan),'files',receipt['bytes'],'bytes')
