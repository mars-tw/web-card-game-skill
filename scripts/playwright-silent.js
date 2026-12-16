/* Every local browser is background-only and cannot emit speaker audio. */
const playwright = require('playwright');
for (const name of ['chromium', 'firefox', 'webkit']) {
  const type = playwright[name], launch = type.launch.bind(type), persistent=type.launchPersistentContext.bind(type);
  const silent=options=>({...options, headless:true,args:[...new Set([...(options?.args||[]), '--mute-audio', '--disable-gpu'])]});
  type.launch = options => launch(silent(options));
  type.launchPersistentContext = (directory,options) => persistent(directory,silent(options));
}
module.exports = playwright;
