"""Copy native screenshots without resampling; inspection is explicitly recorded."""
from pathlib import Path
import hashlib,json,shutil,sys
from PIL import Image
R=Path(__file__).resolve().parents[1];O=R/'docs/content/r19';dest=O/'review-set';dest.mkdir(parents=True,exist_ok=True)
accept=json.loads((O/'acceptance-r19.json').read_text(encoding='utf-8'))
assert accept['status']=='VERIFIED' and accept['checks']>100,'Require the full current R19 run'
fresh={x['path']:x for x in accept['captures']}
selection=[
 ('puzzle-fallen-playing','puzzles','補上前輪未見的一兵換滿潮實玩：潮5/6、兩方真牌與一行目標，中央無問題句；士兵有嘲諷文字。'),
 ('puzzle-shield-playing','puzzles','補上前輪未見的先剝聖盾實玩：守衛1血與完整聖盾各有標記，中央無觀察問題。'),
 ('puzzle-shelter-playing','puzzles','補上前輪未見的退浪留弓實玩：弓箭手與狼的交換射線可見；無嘲諷者不掛石牆，中央無問題句。'),
 ('puzzle-taunt-playing','puzzles','補上前輪未見的浪後缺口實玩：受傷士兵確有嘲諷，24px石牆及文字可辨，狼沒有假嘲諷。'),
 ('puzzle-cross-failure-observation','puzzles','玩家主動展開觀察提示，完整解法仍收合；英雄歸零、敵陣未清與騎士存活各自標記，未顯示正解順序。'),
 ('twin-reversed','forecast','反轉後兩張友軍各標授盾；頂部標本回合施潮，三回合卡維持兩行。'),
 ('twin-undone','forecast','同盤撤回後恢復敵方減血標記與英雄預測；與前格對照，目標和數值同步還原。'),
 ('twin-first','forecast','第一回合實際退潮與兩次交換後敵騎士退場，友軍生命符合授盾結果。'),
 ('twin-third-choice-ebb','forecast','第3回合真實切換退潮：漲退潮均可選，退潮呈選取態；當下1/6未滿，施放保持禁用，沒有假造第三潮。'),
 ('twin-completed','forecast','完成頁保留真實騎士四血；9→0 與每段施潮／直接攻擊傷害均可對帳。'),
 ('moen-triggered-decision','moen','頂部與決策框路線一致，沒有取消路線；兩個外框按鈕列英雄與騎士不同收益。'),
 ('moen-triggered-completed','moen','讓牠治療路實際完成：英雄20、騎士1；追加回復明指茉恩。'),
 ('moen-prevented-anticipation','moen','同次連拍蓄勢：英雄20，標籤「餘波待命：將 −2」，不出現英雄保全。'),
 ('moen-prevented-impact','moen','同次連拍命中：英雄18，標籤「反攻 −2（20→18）」；騎士盾消耗、生命仍4。'),
 ('moen-prevented-completed','moen','阻止路完成：同筆英雄20→18收據保留，治療已阻止、騎士4，目標逐項勾選。')
]
expected={f'{i:02d}-{name}.png' for i,(name,_,_) in enumerate(selection,1)}
old=json.loads((O/'review-index.json').read_text(encoding='utf-8')) if (O/'review-index.json').exists() else {'entries':[]}
owned={x['path']:x['sha256'] for x in old['entries']};removed=[]
for p in dest.glob('*.png'):
    if p.name in expected:continue
    name=p.relative_to(R).as_posix();assert p.resolve().is_relative_to(dest.resolve()) and owned.get(name)==hashlib.sha256(p.read_bytes()).hexdigest(),'Refuse to remove an unknown review file'
    removed.append({'path':name,'bytes':p.stat().st_size});p.unlink()
if removed:
    early=O/'temporary-review-cleanup.json';prior=json.loads(early.read_text(encoding='utf-8'))['deleted'] if early.exists() else []
    early.write_text(json.dumps({'deleted':prior+removed},indent=2),encoding='utf-8')
checked='--inspected' in sys.argv
entries=[]
for i,(name,category,note) in enumerate(selection,1):
    source=O/f'phone-{name}.png';p=dest/f'{i:02d}-{name}.png';assert Image.open(source).size==(390,844)
    assert hashlib.sha256(source.read_bytes()).hexdigest()==fresh[source.relative_to(R).as_posix()]['sha256'],'Image differs from actual R19 capture'
    shutil.copy2(source,p);digest=hashlib.sha256(p.read_bytes()).hexdigest()
    entries.append({'path':p.relative_to(R).as_posix(),'source':source.relative_to(R).as_posix(),'sha256':digest,'category':category,'dimensions':[390,844],'checked':checked,'inspection':note if checked else ''})
(O/'review-index.json').write_text(json.dumps({'status':'VERIFIED' if checked else 'PREPARED','entries':entries},ensure_ascii=False,indent=2),encoding='utf-8')
sources=[]
for name in sorted(fresh):
    p=R/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==fresh[name]['sha256']
    sources.append({'path':p.relative_to(R).as_posix(),'size':list(Image.open(p).size),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
(O/'capture-sources.json').write_text(json.dumps({'status':'VERIFIED','native_resolution':True,'sources':sources},indent=2),encoding='utf-8')
print('VERIFIED native copies',len(entries),'inspected',checked,'all phone evidence',len(sources))
