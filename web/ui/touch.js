'use strict'
// Keep copy/paste available for save recovery, imports and text entry.
;(() => {
 const field=target=>target.closest?.('input,textarea,[contenteditable="true"]')
 for(const type of ['contextmenu','dragstart','selectstart']){
  document.addEventListener(type,e=>{if(!field(e.target))e.preventDefault()})
 }
 // WKWebView versions that ignore the viewport zoom limit still emit gesturestart.
 document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
})()

// The launch screen and local help pages use one language resolver.
window.TideDeviceLocale=function deviceLocale(language){
  const tag=String(language||'').replace(/_/g,'-').toLowerCase()
  if(/^zh(?:-|$)/.test(tag)){
    if(/-hant(?:-|$)/.test(tag))return 'zh-Hant'
    return /-(hans|cn|sg|my)(?:-|$)/.test(tag)?'zh-Hans':'zh-Hant'
  }
  if(/^ja(?:-|$)/.test(tag))return 'ja'
  if(/^ko(?:-|$)/.test(tag))return 'ko'
  return 'en'
};
