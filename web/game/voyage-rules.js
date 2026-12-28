/* Local voyages opt in through their saved battle options. No clock, UI or extra RNG. */
(function(root, factory){
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('../templates/card-battle/core.js'))
  else root.TideVoyage = factory(root.CardCore)
})(globalThis, function(Core){
  'use strict'
  const base = ['compass','shell','lantern']
  const items = Object.freeze(base.concat([
    'sextant','flint','barnacle','sealskin','harpoon','horn','oar','bell','amber',
    'quill','cask','keel','trident','veil','whale','mortar','buoy','atlas','coffer',
    'net','ivory','cog','feather','drum','lens','anvil','reef'
  ]))
  const paths = stage => stage===2 ? ['pilot','raid'] : stage===4 ? ['current','wreck'] : []
  const bounty = path => path==='raid' ? 15 : path==='wreck' ? 20 : 0
  const isItem = id => items.includes(id)
  const distinct = ids => Array.isArray(ids) && ids.every(isItem) && new Set(ids).size===ids.length

  // Draws are bound to a voyage, not the number of times its map has been opened.
  function finds(r,stage){
    const available = items.filter(id=>id!=='compass' && id!==r.relic && !r.treasures.includes(id))
    let n=0
    for (const c of r.id+':'+stage) n=(Math.imul(n,31)+c.charCodeAt(0))>>>0
    const take=()=>available.splice(n % available.length,1)[0]
    const first=take()
    n=Math.floor(n/(available.length+1))
    return [first,take()]
  }
  const offerings = r => r.voyage ? ['compass',...finds(r,'shrine')] : base.slice()

  function equip(s,opts){
    if (opts.voyage!==true || !['adventure','boss'].includes(s.mode)) return
    const map=s.mode==='adventure'
    const choices=map ? paths(s.stage) : []
    const path=opts.passage ?? choices[0] ?? null
    const reserve=opts.rescueSlot ?? null
    const loot=opts.treasures ?? []
    if (path!==null && !choices.includes(path)) throw Error('invalidPassage')
    if (reserve!==null && (!s.retry || !Number.isInteger(reserve) || reserve<0 || reserve>=Core.DECK_SIZE)) throw Error('invalidRescue')
    if (!distinct(loot) || loot.length>(map?Math.floor((s.stage-1)/2):0) ||
        loot.some(id=>s.relics.includes(id) || id==='compass')) throw Error('invalidTreasures')
    s.relics.push(...loot)
    s.voyage={path,reserve,used:[],last:null}
    if (path==='wreck') {
      s.enemy.tide=2
      summon(s,'attendant',[],true)
    }
    if (s.relics.includes('barnacle')) {
      s.player.maxHp+=2
      s.player.hp+=2
    }
    s.player.mana+=extraMana(s)
  }
  function extraMana(s){
    return Number(s.voyage?.path==='current')+Number(s.relics.includes('flint'))
  }
  function extraCards(s){
    return Number(s.voyage?.path==='pilot')+Number(s.relics.includes('sextant'))
  }
  function prize(s){
    return bounty(s.voyage?.path)+(s.relics.includes('coffer')?8:0)
  }
  function summon(s,form,events,guard=false){
    const card={id:'token',uid:'t'+(++s.serial),form,name:form==='attendant'?'灰鈴侍從':'骷髏',
      type:'minion',rarity:'common',cost:0,attack:2,health:2,maxHealth:2,keywords:guard?['taunt']:[],
      canAttack:false,justPlayed:true}
    events.push(...Core.summon(s,{side:'enemy',card,reason:'voyage'}).events)
  }
  function hit(s,side,n,events){
    const target=side==='enemy'?'player':'enemy'
    s[target].hp-=n
    events.push({type:'heroDamage',attackerSide:side,defenderSide:target,amount:n,source:'voyage'})
  }
  function boost(side,card,attack,health,events){
    card.attack+=attack
    card.health+=health
    card.maxHealth+=health
    events.push({type:'buffTarget',side:side.side,uid:card.uid,attack,health})
  }
  function freeze(card,source,events){
    card.cantAttackTurns=Math.max(1,card.cantAttackTurns||0)
    events.push({type:'chillbind',side:source,targetUid:card.uid,turns:1})
  }
  function strongest(field){
    return field.reduce((a,c)=>!a||c.attack>a.attack?c:a,null)
  }
  // Both the warning and resolution use the live board. No off-screen dice roll.
  function danger(s){
    if (!s.voyage || s.over || s.turnCount%3!==0) return false
    const p=s.player,e=s.enemy
    switch(s.enemyId){
      case 'op_ser_halden': return e.field.some(c=>!c.shield)
      case 'op_scarra': return !Core.hasTaunt(p.field)
      // startEnemy has already granted his regular point by the time this resolves.
      case 'op_magister_vey': return Core.spellPower(e)>0 && e.tide+Number(s.turn==='player')<Core.TIDE_MAX
      case 'op_rune': return p.field.length>=2
      case 'op_isold': return e.field.length===0
      case 'op_moen': return p.tide>=4
      default: return false
    }
  }
  function boss(s,events){
    const p=s.player,e=s.enemy
    if (!danger(s) || p.hp<=0 || e.hp<=0) return
    switch(s.enemyId){
      case 'op_ser_halden': Core.addShield(strongest(e.field.filter(c=>!c.shield)),events); break
      case 'op_scarra': hit(s,'enemy',2,events); break
      case 'op_magister_vey': Core.gainTide(e,3,'voyage',events); break
      case 'op_rune': freeze(strongest(p.field),'enemy',events); break
      case 'op_isold': summon(s,'skeleton',events); break
      case 'op_moen':
        p.tide-=2
        events.push({type:'tideLoss',side:'player',amount:2})
        Core.gainTide(e,2,'voyage',events)
        break
    }
    s.voyage.last=s.turnCount
    events.push({type:'omen',side:'enemy',enemyId:s.enemyId,turn:s.turnCount})
  }

  function react(s,a,key,events,rng){
    if (!s.voyage) return
    const p=s.player,e=s.enemy,v=s.voyage,ours=key==='player'
    const summonFor=side=>events.filter(x=>x.type==='minionSummoned' && x.side===side.side)
      .map(x=>side.field.find(c=>c.uid===x.uid)).filter(Boolean)
    const allies=summonFor(p),foes=summonFor(e)
    const spell=ours && events.some(x=>x.type==='spellCast' && x.side==='player')
    const death=side=>events.some(x=>x.type==='dying' && x.side===side)
    const once=(id,trigger,fn)=>{
      if (!trigger || !s.relics.includes(id) || v.used.includes(id)) return
      v.used.push(id)
      events.push({type:'relic',relic:id,side:'player'})
      fn()
    }
    const tide=n=>Core.gainTide(p,n,'relic',events)
    const draw=()=>{
      if (p.hand.length<Core.HAND_LIMIT && p.deck.length) events.push(...Core.drawCard(s,{side:'player'},rng).events)
    }
    if (v.path==='raid' && !v.captain && foes.length){
      v.captain=true
      boost(e,foes[0],1,0,events)
      if (!foes[0].shield) Core.addShield(foes[0],events)
      events.push({type:'elite',side:'enemy',uid:foes[0].uid})
    }
    if (ours && a.type==='end') boss(s,events)
    if (p.hp<=0 || e.hp<=0) return
    once('sealskin',allies.length,()=>boost(p,allies[0],0,2,events))
    once('harpoon',allies.length,()=>boost(p,allies[0],1,0,events))
    const recruit=allies.find(c=>!c.keywords.includes('taunt'))
    once('horn',recruit,()=>recruit.keywords.push('taunt'))
    const rower=allies.find(c=>!c.canAttack)
    once('oar',ours && rower,()=>{rower.keywords.push('rush');rower.justPlayed=true;rower.canAttack=true})
    once('bell',spell,draw)
    once('amber',spell,()=>tide(2))
    if (ours && a.type==='play' && s.relics.includes('quill') && !v.used.includes('quill')){
      // History contains the current player command and no enemy commands.
      // The shared combo counter can still include the opponent's previous plays.
      let played=0
      for (let i=s.history.length-1; i>=0 && played<3; --i){
        const type=s.history[i].type
        if (type==='end' || type==='revive') break
        if (type==='play') ++played
      }
      once('quill',played===2 && p.mana<Core.MAX_MANA,()=>{
        p.mana++
        events.push({type:'manaGain',side:'player',amount:1})
      })
    }
    once('cask',events.some(x=>x.type==='heroDamage' && x.defenderSide==='player' && x.amount>0),
      ()=>Core.healHero(p,3,events))
    once('keel',foes.length,()=>freeze(foes[0],'player',events))
    once('trident',ours && a.type==='attack' && a.target==='hero',()=>tide(1))
    once('veil',death('player'),draw)
    once('whale',ours && a.type==='tide',()=>tide(2))
    once('mortar',!ours && a.type==='attack' && a.target==='hero',()=>hit(s,'player',2,events))
    once('buoy',death('enemy'),draw)
    const core=p.deck.findIndex(c=>c.slot>=0 && c.slot<4)
    once('atlas',!ours && a.type==='end' && s.turnCount===3 && core>=0 && p.hand.length<Core.HAND_LIMIT,()=>{
      p.deck.push(p.deck.splice(core,1)[0])
      draw()
    })
    const bare=p.field.find(c=>!c.shield)
    once('net',spell && bare,()=>Core.addShield(bare,events))
    const guard=allies.find(c=>c.keywords.includes('taunt'))
    once('ivory',guard,()=>boost(p,guard,1,1,events))
    once('cog',death('enemy') && e.tide>0,()=>{
      const amount=Math.min(e.tide,2)
      e.tide-=amount
      events.push({type:'tideLoss',side:'enemy',amount})
    })
    once('feather',a.type==='mulligan',()=>{draw();tide(1)})
    const survivor=!ours && a.type==='attack' && p.field.find(c=>c.uid===a.target)
    once('drum',survivor,()=>boost(p,survivor,2,0,events))
    once('lens',ours && a.type==='play' && !p.mana,draw)
    once('anvil',ours && a.type==='end' && p.mana>0,()=>tide(2))
    once('reef',p.field.length>=3,()=>p.field.forEach(c=>boost(p,c,1,0,events)))
  }
  return Object.freeze({items,paths,bounty,isItem,distinct,finds,offerings,equip,extraCards,extraMana,prize,danger,react})
})
