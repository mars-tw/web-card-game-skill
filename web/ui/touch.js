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
