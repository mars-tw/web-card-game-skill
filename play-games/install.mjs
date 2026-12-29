// Apply after copying the public web game. Do not modify web/ or the iOS payload.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const target = 'android/app/src/main/assets/public/';
const replace = (name, match, replacement) => {
  const body = readFileSync(target + name, 'utf8');
  if (body.split(match).length !== 2) throw Error('Review Play Games integration in ' + name);
  writeFileSync(target + name, body.replace(match, () => replacement));
};
copyFileSync(new URL('./mars-play.js', import.meta.url), target + 'mars-play.js');
replace("index.html", "</head>", "<script defer src=\"mars-play.js\" data-game=\"cracktidecards\"></script></head>");
replace("ui/harbor.js", "return page('settings',", "return page('settings','<button type=\"button\" data-mars-play translate=\"no\" style=\"min-height:46px;min-width:140px;padding:8px 16px;border-radius:14px;color:#fff;background:#136348;border:1px solid #98eac1;font:600 15px sans-serif\">Google Play Games</button>'+");
writeFileSync(target + 'ui/harbor.js', "\n\nwindow.marsGame = {\n ready: () => view === 'settings' && !busy && !fatal && !unsaved && !C.sync && !match && rescued === null,\n take() {return G.checked(JSON.parse(JSON.stringify(p)))},\n restore(value) {\n  const next=G.checked(value)\n  for(const k of ['tokens','awards','equipped','revivals','adView'])next[k]=p[k]\n  next.unlocked=p.unlocked.slice()\n  next.freeUsed=p.freeUsed\n  next.language=p.language\n  if(p.daily&&!(next.daily?.day>p.daily.day))next.daily={...p.daily}\n  G.beaconGift(next)\n  next.proofs=[]\n  G.checked(next)\n  if(!keep('tide.backup',JSON.stringify(p)))return false\n  G.save(next)\n  p=next\n  return true\n }\n}\n", {flag:'a'});
