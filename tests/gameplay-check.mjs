// SPDX-License-Identifier: MIT
// Exercise the exported game, with a disposable browser profile and no network.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'

const {chromium}=createRequire(import.meta.url)('playwright-core')
const root=fileURLToPath(new URL('../web/',import.meta.url))
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN,
  headless:true,
  args:['--disable-gpu','--mute-audio','--disable-background-networking']
})
try{
  for(const [width,height,language] of [[320,568,'en'],[568,320,'ja'],[390,844,'zh-Hant']]){
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true})
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url())
      if(url.origin!=='https://game.invalid')return route.abort()
      const file=path.resolve(root,decodeURIComponent(url.pathname.slice(1))||'index.html')
      if(!file.startsWith(root)||!(await stat(file).catch(()=>null))?.isFile())return route.abort()
      await route.fulfill({path:file})
    })
    await page.addInitScript(()=>localStorage.setItem('tide-options',JSON.stringify({music:0,sfx:0,fast:true,motion:true,banter:false})))
    await page.goto('https://game.invalid/')
    const probe=await page.evaluate(async lang=>{
      const consistency=locales.map(locale=>{
        p.language=locale
        return t('death')===TideCards.keyword('deathrattle',locale)
          &&t('deathDesc').includes(t('death'))&&t('blessingReady')!=='blessingReady'
          &&t('watch').includes(t('tokens').replace(/s$/,''))
      })
      p.language=lang
      duel=B.create({mode:'boss',stage:1,seed:1,style:'death'})
      const units=Object.values(G.byId).filter(c=>c.type==='minion')
      units.sort((a,b)=>nameOf(b).length-nameOf(a).length)
      duel.player.hand=units.slice(0,8).map((c,i)=>({...c,uid:'hand-'+i}))
      go('duel')
      await document.fonts.ready
      const hand=document.querySelector('.hand')
      const cards=[...hand.querySelectorAll('.card')].map(card=>{
        const title=card.querySelector('strong')
        const range=document.createRange()
        range.selectNodeContents(title)
        const badges=[...card.querySelectorAll('.cost,.pow,.hp')].map(b=>b.getBoundingClientRect())
        const outside=title.scrollWidth>title.clientWidth+1||title.scrollHeight>title.clientHeight+1
        const clash=[...range.getClientRects()].some(t=>badges.some(b=>
          t.left<b.right&&b.left<t.right&&t.top<b.bottom&&b.top<t.bottom))
        return {name:title.textContent,font:parseFloat(getComputedStyle(title).fontSize),clash,outside}
      })
      return {cards,consistency,scroll:hand.scrollWidth>hand.clientWidth}
    },language)
    assert.equal(probe.consistency.length,5)
    assert.ok(probe.consistency.every(Boolean),JSON.stringify(probe.consistency))
    assert.ok(probe.cards.length===8&&probe.scroll)
    for(const c of probe.cards)assert.ok(c.font>=12&&!c.clash&&!c.outside,JSON.stringify(c))
    for(const kind of ['full','empty','hidden','mixed']){
      const data=await page.evaluate(async fixture=>{
        duel=B.create({mode:'boss',stage:1,seed:fixture==='mixed'?3:1,style:'death'})
        const own=duel.player,opponent=duel.enemy
        if(fixture==='hidden'){
          while(opponent.hand.length<8)opponent.hand.push(opponent.deck.pop())
          opponent.deck=[{...G.byId.heroSerHalden}]
        }else{
          if(fixture!=='mixed'){
            opponent.hand=[]
            opponent.deck=[]
          }
          if(fixture==='full'){
            while(own.hand.length<8)own.hand.push(own.deck.pop())
          }else own.deck=[]
        }
        go('duel')
        TurnReview.begin(duel)
        const action=B.step(duel,{type:'end'})
        const final=JSON.stringify(duel)
        await animateTurn(action.frames)
        render()
        const burn=action.events.find(e=>e.type==='handBurn')
        const wanted=fixture==='hidden'?t('enemyBurn'):fixture==='full'?t('handBurn',nameOf(burn.cardId)):t('fatigue',t('me'),1)
        const notice=document.querySelector('#message')
        const clear=notice.getBoundingClientRect().bottom<document.querySelector('.hand').getBoundingClientRect().top
        const deck=document.querySelector('.deckLeft').textContent
        document.querySelector('.brief').click()
        await new Promise(resolve=>requestAnimationFrame(resolve))
        const log=sheet.querySelector('.drawLog')?.textContent||''
        const total=sheet.querySelector('.moveSummary')?.textContent
        const hidden=fixture==='hidden'&&[notice.textContent,log].some(v=>v.includes(nameOf(burn.cardId)))
        hide()
        return {wanted,notice:notice.textContent,log,total,hidden,clear,hp:own.hp,same:final===JSON.stringify(duel),validCount:deck===t('deckLeft',own.deck.length)}
      },kind)
      assert.ok(data.same&&data.validCount&&data.clear&&!data.hidden,kind)
      assert.ok(data.log.includes(data.wanted)&&data.notice.includes(data.wanted),kind)
      if(kind==='mixed')assert.ok(data.hp===29&&data.total.endsWith('29'))
    }
    assert.deepEqual(errors,[])
    await ctx.close()
    console.log(width,height,language,'8 labels clear, 5 language checks, 4 draw outcomes')
  }
}finally{
  await browser.close()
}
