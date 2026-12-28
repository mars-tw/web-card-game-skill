/* The five supported languages share a single rules catalogue. */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TideCards = factory();
})(globalThis, function() {
  'use strict';
  const langs = ['zh-Hant','zh-Hans','en','ja','ko'];
  const factions = {
    beacon: ["燈海公會","灯海公会","Beacon Guild","灯海ギルド","등불 길드"],
    wardens: ["白潮守軍","白潮守军","White Tide Guard","白潮守備隊","백조 수비대"],
    conclave: ["奧術結社","奥术结社","Arcane Conclave","秘術結社","비전 결사단"],
    wild: ["荒野獸群","荒野兽群","Wild Pack","荒野の群れ","황야 무리"],
    wintershadow: ["凜冬暗影","凛冬暗影","Winter Shadows","冬の影","겨울 그림자"],
    neutral: ["潮間中立","潮间中立","Neutral","中立","중립"],
  };
  const names = {
    beacon01: ["引航燈","引航灯","Pilot Light","水先の灯","길잡이 등불"],
    beacon02: ["碎浪砲","碎浪炮","Breaker Cannon","砕波砲","파도 분쇄포"],
    beacon03: ["避風港","避风港","Safe Harbor","風待ちの港","피난항"],
    beacon04: ["繫帆索","系帆索","Reefing Line","縮帆の綱","돛줄"],
    beacon05: ["潮汐圖","潮汐图","Tide Chart","潮汐図","조수표"],
    beacon06: ["霧鐘","雾钟","Fog Bell","霧の鐘","안개 종"],
    beacon07: ["螢砂瓶","萤砂瓶","Glow Sand","蛍砂の瓶","빛모래 병"],
    beacon08: ["追風帆","追风帆","Gale Sail","追い風の帆","순풍의 돛"],
    beacon09: ["引雷針","引雷针","Lightning Rod","招雷針","벼락침"],
    beacon10: ["返航笛","返航笛","Homeward Horn","帰港の角笛","귀항 나팔"],
    beacon11: ["灼浪叉","灼浪叉","Scalding Trident","灼熱の三叉槍","화염 삼지창"],
    beacon12: ["珊瑚礁","珊瑚礁","Coral Reef","珊瑚礁","산호초"],
    beacon13: ["裂冰船","裂冰船","Icebreaker","砕氷船","쇄빙선"],
    beacon14: ["滅燈令","灭灯令","Lights Out","消灯令","소등령"],
    beacon15: ["寒潮鎖","寒潮锁","Rime Chain","氷潮の鎖","한파의 사슬"],
    beacon16: ["封港錨","封港锚","Blockade Anchor","封鎖の錨","봉쇄 닻"],
    beacon17: ["日照鏡","日照镜","Sun Lens","集光鏡","집광경"],
    beacon18: ["雷雨線","雷雨线","Squall Line","雷雨前線","뇌우 전선"],
    beacon19: ["焚船火","焚船火","Fireship","火船の炎","화공선"],
    beacon20: ["深海裂縫","深海裂缝","Abyssal Rift","深海の裂け目","심해 균열"],
    beacon21: ["白沫盾","白沫盾","Foam Shield","白波の盾","거품 방패"],
    beacon22: ["浪紋甲","浪纹甲","Waveplate","波紋の鎧","파도 갑옷"],
    beacon23: ["燈塔誓約","灯塔誓约","Lighthouse Oath","灯台の誓い","등대의 맹세"],
    beacon24: ["夜航旗","夜航旗","Night Pennant","夜航旗","야간 항해기"],
    beacon25: ["順流刃","顺流刃","Current Blade","潮流の刃","물살 칼날"],
    beacon26: ["潮音琴","潮音琴","Tide Harp","潮騒の竪琴","파도 하프"],
    beacon27: ["琥珀舵","琥珀舵","Amber Helm","琥珀の舵","호박색 키"],
    beacon28: ["星芒冠","星芒冠","Starcrest","星芒の冠","별빛 왕관"],
    beacon29: ["潮生泉","潮生泉","Tide Spring","潮の湧き水","물결 샘"],
    beacon30: ["浮空塢","浮空坞","Sky Dock","浮遊ドック","공중 선착장"],
    beacon31: ["信風瓶","信风瓶","Trade Wind Flask","貿易風の瓶","무역풍의 병"],
    beacon32: ["潮眼珠","潮眼珠","Tide Pearl","潮目の真珠","조수 진주"],
    beacon33: ["沉船密庫","沉船密库","Wreck Vault","沈没船の宝庫","난파선 금고"],
    beacon34: ["海市蜃樓","海市蜃楼","Mirage Port","蜃気楼の港","신기루 항구"],
    beacon35: ["暴風眼","暴风眼","Storm Eye","嵐の目","폭풍의 눈"],
    beacon36: ["月落潮","月落潮","Moonset Tide","月没の潮","월몰의 파도"],
    beacon37: ["破曉航道","破晓航道","Dawn Passage","暁の航路","새벽 항로"],
    beacon38: ["千帆歸港","千帆归港","Fleet Homecoming","千帆の帰港","천 척의 귀항"],
    beacon39: ["萬燈節","万灯节","Lantern Festival","万灯祭","만등제"],
    beacon40: ["日蝕之門","日蚀之门","Eclipse Gate","日蝕の門","일식의 문"],
    footman: ["見習士兵","见习士兵","Recruit","見習い兵士","견습 병사"],
    archer: ["弓箭手","弓箭手","Archer","弓兵","궁수"],
    wolf: ["迅捷狼","迅捷狼","Swift Wolf","疾駆の狼","날쌘 늑대"],
    cleric: ["見習牧師","见习牧师","Novice Cleric","見習い司祭","견습 사제"],
    knight: ["鋼鐵騎士","钢铁骑士","Iron Knight","鋼鉄の騎士","강철 기사"],
    mage: ["秘法師","秘法师","Mystic Mage","秘術師","비술사"],
    raptor: ["迅猛龍","迅猛龙","Velociraptor","俊足の猛竜","벨로키랍토르"],
    guardian: ["符文守衛","符文守卫","Rune Guardian","ルーンの守護者","룬 수호자"],
    golem: ["石巨人","石巨人","Stone Giant","岩の巨人","바위 거인"],
    griffin: ["獅鷲","狮鹫","Griffin","グリフォン","그리핀"],
    lich: ["巫妖","巫妖","Lich","リッチ","리치"],
    paladin: ["聖光騎士","圣光骑士","Knight of Light","聖光の騎士","성광 기사"],
    dragon: ["烈焰巨龍","烈焰巨龙","Inferno Dragon","業火の巨竜","화염의 거룡"],
    phoenix: ["不死鳳凰","不死凤凰","Undying Phoenix","不死鳥","불사조"],
    titan: ["遠古泰坦","远古泰坦","Ancient Titan","太古の巨神","고대 티탄"],
    archmage: ["大法師","大法师","Archmage","大魔術師","대마법사"],
    firebolt: ["火焰箭","火焰箭","Firebolt","炎の矢","화염 화살"],
    heal: ["治療術","治疗术","Heal","治癒術","치유술"],
    shieldUp: ["聖盾術","圣盾术","Divine Ward","聖盾の加護","신성한 보호"],
    manaSurge: ["法力湧動","法力涌动","Mana Surge","魔力の奔流","마나 쇄도"],
    frost: ["冰霜新星","冰霜新星","Frost Nova","氷霜の星","서리 폭발"],
    lightning: ["閃電風暴","闪电风暴","Lightning Storm","雷の嵐","번개 폭풍"],
    polymorph: ["變形術","变形术","Polymorph","変身術","변이"],
    meteor: ["隕石術","陨石术","Meteor","隕石の術","운석"],
    mooncat: ["月光貓","月光猫","Moonlit Cat","月光猫","달빛 고양이"],
    frontScout: ["前線斥候","前线斥候","Vanguard Scout","前線の斥候","전방 정찰병"],
    groveHerbalist: ["林地藥師","林地药师","Grove Herbalist","森の薬師","숲의 약초사"],
    holyGlimmer: ["聖光閃耀","圣光闪耀","Holy Radiance","聖なる輝き","성스러운 광채"],
    duskwrightBat: ["暮影蝠","暮影蝠","Duskwing Bat","宵闇のコウモリ","황혼박쥐"],
    linebreaker: ["破陣槍兵","破阵枪兵","Linebreaker","陣破りの槍兵","돌파 창병"],
    bannerGuard: ["戰旗守衛","战旗守卫","Banner Guard","軍旗の番兵","군기 수호병"],
    thunderClap: ["雷霆震擊","雷霆震击","Thunderclap","雷鳴の一撃","천둥 일격"],
    arcaneVeil: ["秘能護幕","秘能护幕","Arcane Veil","秘術の帳","비전 장막"],
    abyssWalker: ["深淵行者","深渊行者","Abyss Walker","深淵を歩む者","심연의 방랑자"],
    stormGriffin: ["暴風獅鷲","暴风狮鹫","Storm Griffin","嵐のグリフォン","폭풍 그리핀"],
    duskWitch: ["暮光女巫","暮光女巫","Twilight Witch","黄昏の魔女","황혼의 마녀"],
    starfall: ["星界崩落","星界崩落","Starfall","星界崩落","별의 몰락"],
    forbiddenHex: ["禁咒變形","禁咒变形","Forbidden Hex","禁断の変身術","금단의 변이"],
    bloodmoonQueen: ["血月女王","血月女王","Blood Moon Queen","血月の女王","핏빛 달의 여왕"],
    skyJudicator: ["天穹裁決者","天穹裁决者","Sky Judicator","天空の裁定者","천공의 심판관"],
    sparkSquire: ["火花侍從","火花侍从","Spark Squire","火花の従者","불꽃 종자"],
    alleySkirmisher: ["巷戰斥候","巷战斥候","Alley Scout","路地裏の斥候","골목 정찰병"],
    emberVolley: ["餘燼齊射","余烬齐射","Ember Volley","残り火の斉射","잿불 세례"],
    bulwarkMonk: ["壁壘武僧","壁垒武僧","Bulwark Monk","鉄壁の武僧","철벽의 수도승"],
    dawnRider: ["晨鋒騎手","晨锋骑手","Dawn Rider","暁の騎兵","새벽 기수"],
    battleDrummer: ["戰鼓手","战鼓手","Battle Drummer","戦太鼓の奏者","전투 북잡이"],
    sanctuaryWarden: ["聖所看守","圣所看守","Sanctuary Warden","聖域の番人","성소 파수꾼"],
    tidebinderHex: ["縛潮咒印","缚潮咒印","Tidebinder's Seal","潮縛りの呪印","조류 봉인"],
    bastionColossus: ["棱堡巨像","棱堡巨像","Bastion Colossus","城砦の巨像","요새 거상"],
    highArchivist: ["至高典藏師","至高典藏师","High Archivist","大記録官","수석 기록관"],
    frenzyCub: ["燼鬃幼獅","烬鬃幼狮","Embermane Cub","燼のたてがみの仔獅子","잿불갈기 아기 사자"],
    frostBiter: ["霜齒撕咬者","霜齿撕咬者","Frost Biter","霜の噛み手","서리이빨"],
    arcaneApprentice: ["奧術學徒","奥术学徒","Arcane Apprentice","秘術の見習い","비전 견습생"],
    novicePage: ["見習書僮","见习书僮","Novice Page","見習い書生","견습 서생"],
    ragingBrute: ["狂怒蠻兵","狂怒蛮兵","Raging Brute","激昂の蛮兵","격노한 야만병"],
    frostChanneler: ["霜脈引導者","霜脉引导者","Frost Channeler","霜脈の導き手","서리술사"],
    arcaneInfusion: ["秘能灌注","秘能灌注","Arcane Infusion","秘力の注入","비전 주입"],
    frostReaver: ["霜鋒劫掠者","霜锋劫掠者","Frost Reaver","氷刃の略奪者","서리 약탈자"],
    arcaneWeaver: ["奧術織者","奥术织者","Arcane Weaver","秘術の織り手","비전술사"],
    flameBurst: ["烈焰爆裂","烈焰爆裂","Flame Burst","烈火の爆発","화염 폭발"],
    archLoremaster: ["大博學者","大博学者","Grand Loremaster","大賢者","대현자"],
    frostboundTyrant: ["霜縛暴君","霜缚暴君","Frostbound Tyrant","霜に縛られし暴君","서리에 묶인 폭군"],
    emberpup: ["餘燼幼犬","余烬幼犬","Ember Pup","残り火の子犬","잿불 강아지"],
    frostfangDire: ["霜牙巨狼","霜牙巨狼","Frostfang Direwolf","霜牙の巨狼","서리송곳니 거대 늑대"],
    thunderRoc: ["雷翼巨鵬","雷翼巨鹏","Thunderwing Roc","雷翼の大鵬","천둥날개 대붕"],
    soulfrostRaven: ["魂霜渡鴉","魂霜渡鸦","Soulfrost Raven","霜魂の大鴉","영혼서리 까마귀"],
    runicScrivener: ["符文抄寫員","符文抄写员","Rune Scribe","ルーンの写字生","룬 필경사"],
    tidecallerAdept: ["喚潮學徒","唤潮学徒","Tidecaller Adept","潮呼びの弟子","파도를 부르는 견습생"],
    watchtowerBowman: ["望塔弓手","望塔弓手","Tower Bowman","見張り塔の弓兵","망루 궁수"],
    oathbannerHerald: ["誓旗傳令","誓旗传令","Oathbanner Herald","誓旗の伝令","맹세의 깃발 전령"],
    dawnArchbishop: ["晨曦大主教","晨曦大主教","Dawn Archbishop","暁の大司教","여명의 대주교"],
    tacticalRequisition: ["戰術徵調","战术征调","Tactical Requisition","戦術徴発","전술 징발"],
    glaciarchWarden: ["冰獄看守","冰狱看守","Ice Prison Warden","氷獄の番人","얼음 감옥 파수꾼"],
    countessLongNight: ["長夜伯爵夫人","长夜伯爵夫人","Countess of Long Night","長き夜の伯爵夫人","긴 밤의 백작부인"],
    saltShieldSquire: ["鹽盾侍從","盐盾侍从","Saltshield Squire","塩盾の従者","소금 방패 종자"],
    iceNeedle: ["冰針","冰针","Ice Needle","氷の針","얼음 바늘"],
    packHowler: ["狼群嚎者","狼群嚎者","Pack Howler","群れを呼ぶ狼","무리를 부르는 늑대"],
    toxinViper: ["毒涎蝰","毒涎蝰","Venom Viper","毒牙のマムシ","맹독 살무사"],
    graveScribe: ["墓碑抄寫員","墓碑抄写员","Grave Scribe","墓碑の写字生","묘비 필경사"],
    mirrorRime: ["鏡霜","镜霜","Mirror Rime","鏡霜","거울 서리"],
    dualTalon: ["雙爪獵手","双爪猎手","Twinclaw Hunter","双爪の狩人","쌍발톱 사냥꾼"],
    voidTithe: ["虛空什一稅","虚空什一税","Void Tithe","虚空の十分の一税","공허의 십일조"],
    captainGreywake: ["灰潮船長","灰潮船长","Captain Greywake","灰潮の船長","잿빛 파도 선장"],
    ladyAshenBell: ["灰鐘女士","灰钟女士","Lady Ashenbell","灰鐘の貴婦人","잿빛 종의 귀부인"],
    silenceOne: ["封口咒","封口咒","Hush","口封じの呪文","함구의 주문"],
    scoutInterrogator: ["斥候訊問","斥候讯问","Scout Inquisitor","斥候の尋問官","정찰대 심문관"],
    heroSerHalden: ["哈爾登隊長","哈尔登队长","Captain Halden","ハルデン隊長","할덴 대장"],
    heroMagisterVey: ["維伊魔導師","维伊魔导师","Magister Vey","魔導師ヴェイ","마도사 베이"],
    heroScarra: ["斯卡拉狼首","斯卡拉狼首","Scarra, Pack Leader","群狼の長スカラ","늑대 우두머리 스카라"],
    heroIsoldLongdusk: ["伊索德·長暮","伊索德·长暮","Isold Longdusk","イソルド・ロングダスク","이솔드 롱더스크"],
    heroRuneFrostfang: ["霜牙百夫長·魯恩","霜牙百夫长·鲁恩","Rune, Frostfang Centurion","霜牙の百人隊長ルーン","서리송곳니 백인대장 룬"],
    heroMoenTidearbiter: ["潮間仲裁者·茉恩","潮间仲裁者·茉恩","Moen, Tide Arbiter","潮の仲裁者モエン","조류의 중재자 모엔"],
    sheep: ["綿羊","绵羊","Sheep","羊","양"],
    skeleton: ["骷髏","骷髅","Skeleton","スケルトン","해골"],
    reborn: ["浴火鳳凰","浴火凤凰","Reborn Phoenix","蘇る不死鳥","되살아난 불사조"],
    attendant: ["灰鈴侍從","灰铃侍从","Ashenbell Attendant","灰鈴の従者","잿빛 방울 시종"],
    token: ["隨從","随从","Minion","従者","하수인"],
  };
  const labels = {
    taunt: ["嘲諷","嘲讽","Taunt","挑発","도발"],
    charge: ["衝鋒","冲锋","Charge","突撃","돌진"],
    battlecry: ["戰吼","战吼","Battlecry","登場時","전투의 함성"],
    deathrattle: ["亡語","亡语","Deathrattle","死亡時","죽음의 메아리"],
    divineshield: ["聖盾","圣盾","Divine Shield","聖盾","신성한 방패"],
    windfury: ["連擊","连击","Double Strike","連撃","연속 공격"],
    poison: ["劇毒","剧毒","Venom","猛毒","맹독"],
    regenerate: ["回復","回复","Regeneration","再生","재생"],
    lifesteal: ["吸血","吸血","Lifesteal","吸血","흡혈"],
    rush: ["突襲","突袭","Rush","急襲","속공"],
    frenzy: ["狂怒","狂怒","Frenzy","激昂","광란"],
    spellpower: ["法強","法强","Spell Power","呪文威力","주문 위력"],
    silence: ["靜默","静默","Silence","沈黙","침묵"],
    shieldwall: ["列盾","列盾","Shield Wall","盾の壁","방패벽"],
    resonance: ["殘響","残响","Resonance","残響","공명"],
    bloodtrail: ["血跡","血迹","Blood Trail","血の跡","핏자국"],
    chillbind: ["寒噤","寒噤","Chillbind","凍縛","동결"],
    sunder: ["裂甲","裂甲","Sunder","破甲","방패 파괴"],
    attune: ["調印","调印","Attune","調印","조율"],
  };
  const effects = {
    beacon01: ["抽 1 張牌。若打出時手上還有燈海公會牌，潮能 +1。","抽 1 张牌。若打出时手上还有灯海公会牌，潮能 +1。","Draw a card. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","カードを1枚引く。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","카드를 1장 뽑습니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon02: ["對一名敵方隨從造成 2 點傷害。對敵方英雄造成固定 1 點傷害。","对一名敌方随从造成 2 点伤害。对敌方英雄造成固定 1 点伤害。","Deal 2 damage to an enemy minion. Deal 1 fixed damage to the enemy hero.","敵の従者1体に2ダメージ。敵の英雄に固定1ダメージ。","적 하수인 하나에게 피해를 2 줍니다. 적 영웅에게 고정 피해를 1 줍니다."],
    beacon03: ["己方英雄恢復 4 點生命。潮能 +1。","己方英雄恢复 4 点生命。潮能 +1。","Restore 4 health to your hero. Gain 1 Tide.","味方の英雄の体力を4回復する。潮力+1。","아군 영웅의 생명력을 4 회복합니다. 조력 +1."],
    beacon04: ["讓一名友方隨從 +1/+2。若打出時手上還有燈海公會牌，潮能 +1。","使一名友方随从 +1/+2。若打出时手上还有灯海公会牌，潮能 +1。","Give an allied minion +1/+2. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","味方の従者1体に+1/+2。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","아군 하수인 하나에게 +1/+2를 부여합니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon05: ["抽 2 張牌。若打出時手上還有燈海公會牌，潮能 +1。","抽 2 张牌。若打出时手上还有灯海公会牌，潮能 +1。","Draw 2 cards. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","カードを2枚引く。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","카드를 2장 뽑습니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon06: ["一名敵方隨從下回合無法攻擊。抽 1 張牌。","一名敌方随从下回合无法攻击。抽 1 张牌。","An enemy minion cannot attack on its next turn. Draw a card.","敵の従者1体は次のターンに攻撃できない。カードを1枚引く。","적 하수인 하나가 다음 턴에 공격할 수 없습니다. 카드를 1장 뽑습니다."],
    beacon07: ["己方英雄恢復 2 點生命。若打出時手上還有燈海公會牌，潮能 +1。","己方英雄恢复 2 点生命。若打出时手上还有灯海公会牌，潮能 +1。","Restore 2 health to your hero. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","味方の英雄の体力を2回復する。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","아군 영웅의 생명력을 2 회복합니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon08: ["本回合獲得 2 點法力。潮能 +1。","本回合获得 2 点法力。潮能 +1。","Gain 2 mana this turn. Gain 1 Tide.","このターン、マナを2獲得する。潮力+1。","이번 턴에 마나를 2 얻습니다. 조력 +1."],
    beacon09: ["對一名敵方隨從造成 3 點傷害。若打出時手上還有燈海公會牌，潮能 +1。","对一名敌方随从造成 3 点伤害。若打出时手上还有灯海公会牌，潮能 +1。","Deal 3 damage to an enemy minion. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","敵の従者1体に3ダメージ。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","적 하수인 하나에게 피해를 3 줍니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon10: ["己方英雄恢復 3 點生命。抽 1 張牌。","己方英雄恢复 3 点生命。抽 1 张牌。","Restore 3 health to your hero. Draw a card.","味方の英雄の体力を3回復する。カードを1枚引く。","아군 영웅의 생명력을 3 회복합니다. 카드를 1장 뽑습니다."],
    beacon11: ["對一名敵方隨從造成 3 點傷害。相鄰的敵方隨從各受 1 點傷害。","对一名敌方随从造成 3 点伤害。相邻的敌方随从各受 1 点伤害。","Deal 3 damage to an enemy minion. Deal 1 damage to each adjacent enemy minion.","敵の従者1体に3ダメージ。その両隣の敵従者にも1ダメージ。","적 하수인 하나에게 피해를 3 줍니다. 대상 양옆의 적 하수인에게도 피해를 1 줍니다."],
    beacon12: ["對所有敵方隨從造成 1 點傷害。己方英雄恢復 2 點生命。","对所有敌方随从造成 1 点伤害。己方英雄恢复 2 点生命。","Deal 1 damage to all enemy minions. Restore 2 health to your hero.","敵の従者全体に1ダメージ。味方の英雄の体力を2回復する。","모든 적 하수인에게 피해를 1 줍니다. 아군 영웅의 생명력을 2 회복합니다."],
    beacon13: ["先移除一名敵方隨從的聖盾，再對其造成 3 點傷害。","先移除一名敌方随从的圣盾，再对其造成 3 点伤害。","Remove Divine Shield from an enemy minion, then deal 3 damage to it.","敵の従者1体の聖盾を解除し、3ダメージ。","적 하수인 하나의 신성한 방패를 없앤 뒤 피해를 3 줍니다."],
    beacon14: ["使一名敵方隨從靜默，移除聖盾和所有能力。抽 1 張牌。","使一名敌方随从静默，移除圣盾和所有能力。抽 1 张牌。","Silence an enemy minion, removing Divine Shield and all abilities. Draw a card.","敵の従者1体を沈黙させ、聖盾とすべての能力を失わせる。カードを1枚引く。","적 하수인 하나를 침묵시켜 신성한 방패와 모든 능력을 없앱니다. 카드를 1장 뽑습니다."],
    beacon15: ["對一名敵方隨從造成 2 點傷害。該隨從下回合無法攻擊。","对一名敌方随从造成 2 点伤害。该随从下回合无法攻击。","Deal 2 damage to an enemy minion. It cannot attack on its next turn.","敵の従者1体に2ダメージ。その従者は次のターンに攻撃できない。","적 하수인 하나에게 피해를 2 줍니다. 그 하수인은 다음 턴에 공격할 수 없습니다."],
    beacon16: ["使一名敵方隨從靜默，移除聖盾和所有能力。該隨從下回合無法攻擊。","使一名敌方随从静默，移除圣盾和所有能力。该随从下回合无法攻击。","Silence an enemy minion, removing Divine Shield and all abilities. It cannot attack on its next turn.","敵の従者1体を沈黙させ、聖盾とすべての能力を失わせる。その従者は次のターンに攻撃できない。","적 하수인 하나를 침묵시켜 신성한 방패와 모든 능력을 없앱니다. 그 하수인은 다음 턴에 공격할 수 없습니다."],
    beacon17: ["對一名敵方隨從造成 4 點傷害。己方英雄恢復 2 點生命。","对一名敌方随从造成 4 点伤害。己方英雄恢复 2 点生命。","Deal 4 damage to an enemy minion. Restore 2 health to your hero.","敵の従者1体に4ダメージ。味方の英雄の体力を2回復する。","적 하수인 하나에게 피해를 4 줍니다. 아군 영웅의 생명력을 2 회복합니다."],
    beacon18: ["對所有敵方隨從造成 2 點傷害。若打出時手上還有燈海公會牌，潮能 +1。","对所有敌方随从造成 2 点伤害。若打出时手上还有灯海公会牌，潮能 +1。","Deal 2 damage to all enemy minions. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","敵の従者全体に2ダメージ。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","모든 적 하수인에게 피해를 2 줍니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon19: ["對所有敵方隨從造成 2 點傷害。對敵方英雄造成固定 2 點傷害。","对所有敌方随从造成 2 点伤害。对敌方英雄造成固定 2 点伤害。","Deal 2 damage to all enemy minions. Deal 2 fixed damage to the enemy hero.","敵の従者全体に2ダメージ。敵の英雄に固定2ダメージ。","모든 적 하수인에게 피해를 2 줍니다. 적 영웅에게 고정 피해를 2 줍니다."],
    beacon20: ["將一名敵方隨從變成 1/1 綿羊。抽 1 張牌。","将一名敌方随从变成 1/1 绵羊。抽 1 张牌。","Transform an enemy minion into a 1/1 Sheep. Draw a card.","敵の従者1体を1/1の羊に変える。カードを1枚引く。","적 하수인 하나를 1/1 양으로 변이시킵니다. 카드를 1장 뽑습니다."],
    beacon21: ["讓一名友方隨從獲得聖盾。己方英雄恢復 2 點生命。","使一名友方随从获得圣盾。己方英雄恢复 2 点生命。","Give an allied minion Divine Shield. Restore 2 health to your hero.","味方の従者1体に聖盾を付与する。味方の英雄の体力を2回復する。","아군 하수인 하나에게 신성한 방패를 부여합니다. 아군 영웅의 생명력을 2 회복합니다."],
    beacon22: ["讓一名友方隨從 +0/+3，並獲得嘲諷。","使一名友方随从 +0/+3，并获得嘲讽。","Give an allied minion +0/+3 and Taunt.","味方の従者1体に+0/+3と挑発を付与する。","아군 하수인 하나에게 +0/+3 및 도발 능력을 부여합니다."],
    beacon23: ["讓一名友方隨從 +1/+1，並獲得聖盾。","使一名友方随从 +1/+1，并获得圣盾。","Give an allied minion +1/+1 and Divine Shield.","味方の従者1体に+1/+1と聖盾を付与する。","아군 하수인 하나에게 +1/+1 및 신성한 방패 능력을 부여합니다."],
    beacon24: ["所有友方隨從 +1/+0。若打出時手上還有燈海公會牌，潮能 +1。","所有友方随从 +1/+0。若打出时手上还有灯海公会牌，潮能 +1。","Give all allied minions +1/+0. Gain 1 Tide if you hold another Beacon Guild card when you cast this.","味方の従者全体に+1/+0。発動時に手札に他の灯海ギルドのカードがあれば潮力+1。","모든 아군 하수인에게 +1/+0를 부여합니다. 시전할 때 손에 다른 등불 길드 카드가 있으면 조력 +1."],
    beacon25: ["讓一名友方隨從 +2/+0，並獲得裂甲。","使一名友方随从 +2/+0，并获得裂甲。","Give an allied minion +2/+0 and Sunder.","味方の従者1体に+2/+0と破甲を付与する。","아군 하수인 하나에게 +2/+0 및 방패 파괴 능력을 부여합니다."],
    beacon26: ["讓一名友方隨從 +1/+2，並獲得法強。","使一名友方随从 +1/+2，并获得法强。","Give an allied minion +1/+2 and Spell Power.","味方の従者1体に+1/+2と呪文威力を付与する。","아군 하수인 하나에게 +1/+2 및 주문 위력 능력을 부여합니다."],
    beacon27: ["讓一名友方隨從 +1/+1。抽 1 張牌。","使一名友方随从 +1/+1。抽 1 张牌。","Give an allied minion +1/+1. Draw a card.","味方の従者1体に+1/+1。カードを1枚引く。","아군 하수인 하나에게 +1/+1를 부여합니다. 카드를 1장 뽑습니다."],
    beacon28: ["讓一名友方隨從 +2/+2，並獲得吸血。","使一名友方随从 +2/+2，并获得吸血。","Give an allied minion +2/+2 and Lifesteal.","味方の従者1体に+2/+2と吸血を付与する。","아군 하수인 하나에게 +2/+2 및 흡혈 능력을 부여합니다."],
    beacon29: ["己方英雄恢復 4 點生命。所有友方隨從 +0/+1。","己方英雄恢复 4 点生命。所有友方随从 +0/+1。","Restore 4 health to your hero. Give all allied minions +0/+1.","味方の英雄の体力を4回復する。味方の従者全体に+0/+1。","아군 영웅의 생명력을 4 회복합니다. 모든 아군 하수인에게 +0/+1을 부여합니다."],
    beacon30: ["召喚一名 2/2 骷髏。潮能 +1。","召唤一名 2/2 骷髅。潮能 +1。","Summon a 2/2 Skeleton. Gain 1 Tide.","2/2のスケルトンを1体召喚する。潮力+1。","2/2 해골을 하나 소환합니다. 조력 +1."],
    beacon31: ["抽 1 張牌。本回合下一張法術費用減 1。","抽 1 张牌。本回合下一张法术费用减 1。","Draw a card. Your next spell this turn costs 1 less.","カードを1枚引く。このターン、次の呪文のコストを1減らす。","카드를 1장 뽑습니다. 이번 턴에 다음 주문의 비용이 1 감소합니다."],
    beacon32: ["潮能 +2。己方英雄恢復 1 點生命。","潮能 +2。己方英雄恢复 1 点生命。","Gain 2 Tide. Restore 1 health to your hero.","潮力+2。味方の英雄の体力を1回復する。","조력 +2. 아군 영웅의 생명력을 1 회복합니다."],
    beacon33: ["抽 3 張牌。本回合下一張法術費用減 2。","抽 3 张牌。本回合下一张法术费用减 2。","Draw 3 cards. Your next spell this turn costs 2 less.","カードを3枚引く。このターン、次の呪文のコストを2減らす。","카드를 3장 뽑습니다. 이번 턴에 다음 주문의 비용이 2 감소합니다."],
    beacon34: ["將一名敵方隨從變成 1/1 綿羊。己方英雄恢復 4 點生命。","将一名敌方随从变成 1/1 绵羊。己方英雄恢复 4 点生命。","Transform an enemy minion into a 1/1 Sheep. Restore 4 health to your hero.","敵の従者1体を1/1の羊に変える。味方の英雄の体力を4回復する。","적 하수인 하나를 1/1 양으로 변이시킵니다. 아군 영웅의 생명력을 4 회복합니다."],
    beacon35: ["對所有敵方隨從造成 2 點傷害。受這道法術波及的隨從下回合無法攻擊。","对所有敌方随从造成 2 点伤害。受这道法术波及的随从下回合无法攻击。","Deal 2 damage to all enemy minions. Those minions cannot attack on their next turn.","敵の従者全体に2ダメージ。対象の従者は次のターンに攻撃できない。","모든 적 하수인에게 피해를 2 줍니다. 대상이 된 적 하수인은 다음 턴에 공격할 수 없습니다."],
    beacon36: ["對敵方英雄造成固定 3 點傷害。己方英雄恢復 3 點生命。","对敌方英雄造成固定 3 点伤害。己方英雄恢复 3 点生命。","Deal 3 fixed damage to the enemy hero. Restore 3 health to your hero.","敵の英雄に固定3ダメージ。味方の英雄の体力を3回復する。","적 영웅에게 고정 피해를 3 줍니다. 아군 영웅의 생명력을 3 회복합니다."],
    beacon37: ["所有友方隨從獲得聖盾。抽 1 張牌。","所有友方随从获得圣盾。抽 1 张牌。","Give all allied minions Divine Shield. Draw a card.","味方の従者全体に聖盾を付与する。カードを1枚引く。","모든 아군 하수인에게 신성한 방패를 부여합니다. 카드를 1장 뽑습니다."],
    beacon38: ["召喚兩名 1/1 灰鈴侍從。所有友方隨從 +1/+1。","召唤两名 1/1 灰铃侍从。所有友方随从 +1/+1。","Summon two 1/1 Ashenbell Attendants. Give all allied minions +1/+1.","1/1の灰鈴の従者を2体召喚する。味方の従者全体に+1/+1。","1/1 잿빛 방울 시종을 둘 소환합니다. 모든 아군 하수인에게 +1/+1을 부여합니다."],
    beacon39: ["潮能 +2。己方英雄恢復 5 點生命。抽 2 張牌。","潮能 +2。己方英雄恢复 5 点生命。抽 2 张牌。","Gain 2 Tide. Restore 5 health to your hero. Draw 2 cards.","潮力+2。味方の英雄の体力を5回復する。カードを2枚引く。","조력 +2. 아군 영웅의 생명력을 5 회복합니다. 카드를 2장 뽑습니다."],
    beacon40: ["召喚一隻 5/1 浴火鳳凰。對敵方英雄造成固定 3 點傷害。","召唤一只 5/1 浴火凤凰。对敌方英雄造成固定 3 点伤害。","Summon a 5/1 Reborn Phoenix. Deal 3 fixed damage to the enemy hero.","5/1の蘇る不死鳥を1体召喚する。敵の英雄に固定3ダメージ。","5/1 되살아난 불사조를 하나 소환합니다. 적 영웅에게 고정 피해를 3 줍니다."],
    taunt: ["敵方須優先攻擊有嘲諷的隨從。","敌方须优先攻击有嘲讽的随从。","Enemies must attack minions with Taunt first.","敵は挑発を持つ従者を優先して攻撃する。","적은 도발 하수인을 먼저 공격해야 합니다."],
    charge: ["登場當回合即可攻擊。","登场当回合即可攻击。","Can attack on the turn it enters play.","場に出たターンから攻撃できる。","낸 턴에 바로 공격할 수 있습니다."],
    divineshield: ["抵擋下一次傷害。","抵挡下一次伤害。","Blocks the next instance of damage.","次に受けるダメージを無効化する。","다음에 받는 피해를 막습니다."],
    windfury: ["每回合可攻擊兩次。","每回合可攻击两次。","Can attack twice per turn.","毎ターン2回攻撃できる。","턴마다 두 번 공격할 수 있습니다."],
    poison: ["對隨從造成傷害即將其消滅。","消灭被它伤害的随从。","Destroys minions it damages.","ダメージを与えた従者を破壊する。","피해를 준 하수인을 처치합니다."],
    regenerate: ["己方回合結束時回滿生命。","己方回合结束时回满生命。","Returns to full health at the end of your turn.","自分のターン終了時に全回復する。","내 턴이 끝날 때 생명력을 모두 회복합니다."],
    lifesteal: ["造成傷害時，己方英雄恢復等量生命。","造成伤害时，己方英雄恢复等量生命。","Heals your hero for the damage it deals.","与えたダメージと同じだけ味方の英雄を回復する。","준 피해만큼 아군 영웅의 생명력을 회복합니다."],
    rush: ["登場當回合只能攻擊隨從。","登场当回合只能攻击随从。","Can attack immediately, but only minions on its first turn.","場に出たターンは従者だけを攻撃できる。","낸 턴에는 하수인만 즉시 공격할 수 있습니다."],
    frenzy: ["首次受傷存活時，攻擊 +2。","首次受伤存活时，攻击 +2。","Gains +2 Attack the first time it survives damage.","初めてダメージを受けて生き残ると攻撃力+2。","처음으로 피해를 받고 살아남으면 공격력이 2 증가합니다."],
    spellpower: ["對隨從的法術傷害 +1，可疊加。","对随从的法术伤害 +1，可叠加。","Your spells deal 1 more damage to minions. Stacks.","従者への呪文ダメージ+1。重複可。","하수인 대상 주문 피해가 1 증가합니다. 중첩됩니다."],
    shieldwall: ["相鄰友軍每次受傷時，代為承受 1 點。","相邻友军每次受伤时，代为承受 1 点。","Takes 1 damage in place of an adjacent ally each time it is hit.","隣の味方が受けるダメージを毎回1肩代わりする。","양옆의 아군이 피해를 받을 때마다 피해 1을 대신 받습니다."],
    resonance: ["己方法術造成傷害後，對生命最低的敵方隨從造成 1 點傷害。","己方法术造成伤害后，对生命最低的敌方随从造成 1 点伤害。","After your spell deals damage, deal 1 damage to the enemy minion with the least health.","味方の呪文でダメージを与えた後、体力が最も低い敵の従者に1ダメージ。","내 주문이 피해를 주면 생명력이 가장 낮은 적 하수인에게 피해를 1 줍니다."],
    bloodtrail: ["每回合首次傷害敵方英雄時，其他友方隨從本回合攻擊 +1。","每回合首次伤害敌方英雄时，其他友方随从本回合攻击 +1。","The first time this damages the enemy hero each turn, your other minions gain +1 Attack this turn.","各ターン、この従者が敵の英雄に初めてダメージを与えると、ターン終了まで他の味方従者の攻撃力+1。","턴마다 처음으로 적 영웅에게 피해를 주면 이번 턴에 다른 아군 하수인의 공격력이 1 증가합니다."],
    chillbind: ["攻擊敵方隨從並造成傷害後，該隨從下回合不能攻擊。","攻击敌方随从并造成伤害后，该随从下回合不能攻击。","A minion damaged by this minion's attack cannot attack on its next turn.","攻撃でダメージを与えた敵の従者は次のターンに攻撃できない。","공격으로 피해를 준 적 하수인은 다음 턴에 공격할 수 없습니다."],
    sunder: ["攻擊隨從時，先移除其聖盾再造成傷害。","攻击随从时，先移除其圣盾再造成伤害。","Removes the defending minion's Divine Shield before dealing damage.","従者への攻撃時、ダメージを与える前に相手の聖盾を解除する。","하수인을 공격할 때 피해를 주기 전에 대상의 신성한 방패를 제거합니다."],
    healHero2: ["己方英雄恢復 2 點生命。","己方英雄恢复 2 点生命。","Restore 2 health to your hero.","味方の英雄の体力を2回復する。","아군 영웅의 생명력을 2 회복합니다."],
    damageAny1: ["自動對生命最低的敵方隨從造成 1 點傷害。","自动对生命最低的敌方随从造成 1 点伤害。","Deal 1 damage to the enemy minion with the least health.","体力が最も低い敵の従者に1ダメージ。","생명력이 가장 낮은 적 하수인에게 피해를 1 줍니다."],
    aoe: ["對所有敵方隨從造成 # 點傷害。","对所有敌方随从造成 # 点伤害。","Deal # damage to all enemy minions.","敵の従者全体に#ダメージ。","모든 적 하수인에게 피해를 # 줍니다."],
    buffAdjacent1: ["相鄰友方隨從攻擊 +1。","相邻友方随从攻击 +1。","Give adjacent allies +1 Attack.","隣の味方従者の攻撃力+1。","양옆의 아군 하수인에게 공격력 +1을 부여합니다."],
    summonSkeleton: ["召喚一名 2/2 骷髏。","召唤一名 2/2 骷髅。","Summon a 2/2 Skeleton.","2/2のスケルトンを1体召喚する。","2/2 해골을 하나 소환합니다."],
    rebirth: ["召喚一隻 5/1 浴火鳳凰。","召唤一只 5/1 浴火凤凰。","Summon a 5/1 Reborn Phoenix.","5/1の蘇る不死鳥を1体召喚する。","5/1 되살아난 불사조를 하나 소환합니다."],
    summonTwo1_1: ["召喚兩名 1/1 灰鈴侍從。","召唤两名 1/1 灰铃侍从。","Summon two 1/1 Ashenbell Attendants.","1/1の灰鈴の従者を2体召喚する。","1/1 잿빛 방울 시종을 둘 소환합니다."],
    drawCard1: ["抽 1 張牌。","抽 1 张牌。","Draw a card.","カードを1枚引く。","카드를 1장 뽑습니다."],
    silenceIfDamaged: ["自動靜默一名受傷的敵方隨從，優先選擇威脅較高者。","自动静默一名受伤的敌方随从，优先选择威胁较高者。","Automatically silence a high-threat wounded enemy minion.","負傷した敵の従者1体を沈黙させる。脅威度の高い対象を優先する。","피해를 입은 적 하수인 중 위협도가 높은 하나를 자동으로 침묵시킵니다."],
    attuneFlexible: ["使一名友方隨從 +1/+1，可選自身。己方場上有至少兩個不同的非中立陣營時改為 +2/+2。","使一名友方随从 +1/+1，可选自身。己方场上有至少两个不同的非中立阵营时改为 +2/+2。","Give an allied minion +1/+1, including this one. Give +2/+2 instead if you control at least two different non-neutral factions.","自身を含む味方の従者1体に+1/+1。味方に中立以外の陣営が2種類以上あれば、代わりに+2/+2。","자신을 포함한 아군 하수인 하나에게 +1/+1을 부여합니다. 아군에 중립 외 진영이 두 종류 이상이면 대신 +2/+2를 부여합니다."],
    damage: ["對一名敵方隨從造成 # 點傷害。","对一名敌方随从造成 # 点伤害。","Deal # damage to an enemy minion.","敵の従者1体に#ダメージ。","적 하수인 하나에게 피해를 # 줍니다."],
    iceNeedle: ["對一名敵方隨從造成 1 點傷害。若其有嘲諷，傷害再加 1。","对一名敌方随从造成 1 点伤害。若其有嘲讽，伤害再加 1。","Deal 1 damage to an enemy minion, plus 1 if it has Taunt.","敵の従者1体に1ダメージ。挑発があればさらに+1。","적 하수인 하나에게 피해를 1 줍니다. 대상에게 도발이 있으면 피해가 1 증가합니다."],
    heal5: ["己方英雄恢復 5 點生命。","己方英雄恢复 5 点生命。","Restore 5 health to your hero.","味方の英雄の体力を5回復する。","아군 영웅의 생명력을 5 회복합니다."],
    mana2: ["本回合獲得 2 點法力。","本回合获得 2 点法力。","Gain 2 mana this turn.","このターン、マナを2獲得する。","이번 턴에 마나를 2 얻습니다."],
    giveShield: ["使一名友方隨從獲得聖盾，抵擋下一次傷害。","使一名友方随从获得圣盾，抵挡下一次伤害。","Give an allied minion Divine Shield to block the next hit.","味方の従者1体に、次のダメージを防ぐ聖盾を付与する。","아군 하수인 하나에게 다음 피해를 막는 신성한 방패를 부여합니다."],
    buffTarget: ["使一名友方隨從 +2/+2。","使一名友方随从 +2/+2。","Give an allied minion +2/+2.","味方の従者1体に+2/+2。","아군 하수인 하나에게 +2/+2를 부여합니다."],
    mirrorRime: ["選一名友方隨從，將其生命提高至其他友方嘲諷隨從中的最高值，最多增加 3 點。","选一名友方随从，将其生命提高至其他友方嘲讽随从中的最高值，最多增加 3 点。","Raise an ally's health toward the highest health among your other Taunt minions. Gain up to 3.","味方の従者1体の体力を、他の味方の挑発持ちの最高体力まで最大3増やす。","아군 하수인 하나의 생명력을 다른 아군 도발 하수인 중 가장 높은 생명력까지 최대 3 올립니다."],
    polymorph: ["將一名敵方隨從變成 1/1 綿羊。","将一名敌方随从变成 1/1 绵羊。","Transform an enemy minion into a 1/1 Sheep.","敵の従者1体を1/1の羊に変える。","적 하수인 하나를 1/1 양으로 변이시킵니다."],
    silence: ["讓一名敵方隨從失去聖盾和所有能力，攻擊和生命不變。","让一名敌方随从失去圣盾和所有能力，攻击和生命不变。","An enemy minion loses Divine Shield and all its abilities. Its Attack and health stay the same.","敵の従者1体から聖盾とすべての能力を失わせる。攻撃力と体力は変わらない。","적 하수인 하나가 신성한 방패와 모든 능력을 잃습니다. 공격력과 생명력은 그대로입니다."],
    draw2: ["抽 2 張牌。","抽 2 张牌。","Draw two cards.","カードを2枚引く。","카드를 2장 뽑습니다."],
    nextSpellMinus1: ["對敵方英雄造成固定 2 點傷害。本回合下一張法術費用減 1。","对敌方英雄造成固定 2 点伤害。本回合下一张法术费用减 1。","Deal 2 fixed damage to the enemy hero. Your next spell this turn costs 1 less.","敵の英雄に固定2ダメージ。このターン、次の呪文のコストを1減らす。","적 영웅에게 고정 피해를 2 줍니다. 이번 턴에 다음 주문의 비용이 1 감소합니다."],
    plain: ["無特殊能力。","无特殊能力。","No special abilities.","特殊能力なし。","특수 능력이 없습니다."],
    spentFrenzy: ["狂怒已觸發。","狂怒已触发。","Frenzy already triggered.","激昂は発動済み。","광란이 이미 발동했습니다."],
    spentShield: ["聖盾已消耗。","圣盾已消耗。","Divine Shield spent.","聖盾は消費済み。","신성한 방패를 이미 사용했습니다."],
    spentTrail: ["本回合已觸發血跡。","本回合已触发血迹。","Blood Trail already triggered this turn.","このターンの血の跡は発動済み。","이번 턴에 핏자국이 이미 발동했습니다."],
    chilled: ["本回合不能攻擊。","本回合不能攻击。","Cannot attack this turn.","このターンは攻撃できない。","이번 턴에는 공격할 수 없습니다."],
    frozen: ["下個己方回合不能攻擊。","下个己方回合不能攻击。","Cannot attack on its next turn.","次の自分のターンは攻撃できない。","다음 내 턴에 공격할 수 없습니다."],
    opening: ["工坊強化，起手必有此牌。","工坊强化，起手必有此牌。","Workshop upgrade. Starts in your hand.","工房強化。開始時に必ず手札に入る。","공방 강화로 시작 손패에 들어옵니다."],
    cost: ["工坊強化，基礎費用已減 1。","工坊强化，基础费用已减 1。","Workshop upgrade. Base cost reduced by 1.","工房強化。基本コストが1減少。","공방 강화로 기본 비용이 1 감소합니다."],
  };
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  function get(map,key,lang) {
    const row = own(map,key) ? map[key] : null;
    return row ? row[Math.max(0,langs.indexOf(lang))] : '';
  }
  function name(card,lang) {
    if (!card) return '';
    const id = typeof card === 'string' ? card : card.form || card.id;
    return get(names,id,lang) || get(names,'token',lang);
  }
  function keyword(id,lang) { return get(labels,id,lang); }
  function faction(card,lang) {
    return get(factions,typeof card==='string' ? card : card?.faction,lang);
  }

  // Read actual keywords and status, so changes on the board take effect
  // without rewriting any saved IDs or falling back to the printed card.
  function desc(card,lang) {
    if (!card) return '';
    const say = (key,n='')=>get(effects,key,lang).replace('#',String(n));
    const labelsFor = (keys,detail)=>{
      const title = keys.map(k=>keyword(k,lang)).join(' · ');
      return lang === 'en' || lang === 'ko' ? title+' · '+detail : '【'+title+'】'+detail;
    };
    const parts=[];
    if (card.type==='spell') {
      if (card.silenceOnly) parts.push(labelsFor(['silence'],say('silence')));
      else if (card.tauntBonusDamage) parts.push(say('iceNeedle'));
      else if (card.mirrorRime) parts.push(say('mirrorRime'));
      else if (/^damage\d+$/.test(card.effect)) parts.push(say('damage',card.baseDamage??card.effect.slice(6)));
      else if (/^aoe\d+$/.test(card.effect)) parts.push(say('aoe',card.effect.slice(3)));
      else parts.push(say(card.effect));
    } else {
      const keys=(card.keywords || []).slice();
      if (card.shield && !keys.includes('divineshield')) keys.push('divineshield');
      for (const k of keys) {
        if (k==='battlecry' || k==='deathrattle') {
          const t=card.trigger;
          const detail=/^aoeEnemy\d+$/.test(t) ? say('aoe',t.slice(8)) : say(t);
          if (detail) parts.push(labelsFor(t==='attuneFlexible'?[k,'attune']:[k],detail));
        } else if (k==='attune') continue;
        else if (k==='frenzy' && card._frenzyDone) parts.push(say('spentFrenzy'));
        else if (k==='divineshield' && card.shield===false) parts.push(say('spentShield'));
        else if (k==='bloodtrail' && card._bloodtrailUsed) parts.push(say('spentTrail'));
        else if (say(k)) parts.push(labelsFor([k],say(k)));
      }
      if (card._cantAttackThisTurn) parts.push(say('chilled'));
      if (card.cantAttackTurns>0) parts.push(say('frozen'));
    }
    if (!parts.length) parts.push(say('plain'));
    if (!card.form && card.upgrade) parts.push(say(card.upgrade));
    return parts.filter(Boolean).join(' ');
  }
  return Object.freeze({name,desc,keyword,faction});
});
