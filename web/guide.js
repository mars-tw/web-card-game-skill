'use strict';
(() => {
  const params = new URLSearchParams(location.search);
  const group = document.querySelector('header [role="group"]');
  const buttons = group.querySelectorAll('button');
  const other = document.querySelector('footer a');
  const back = document.querySelector('header a');
  const privacy = document.body.dataset.page === 'privacy';
  const languages = ['zh-Hant','zh-Hans','en','ja','ko'];
  const language = navigator.language || '';
  const fallback = /^zh-(Hans|CN|SG)/i.test(language) ? 'zh-Hans' :
      /^(ja|ko|en)/.test(language) ? language.slice(0,2) : 'zh-Hant';
  const choose = lang => {
    const i = languages.indexOf(lang);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.lang === lang));
    document.documentElement.lang = lang;
    for (const a of document.querySelectorAll('article')) a.hidden = a.lang !== lang;
    document.title = document.querySelector('article:not([hidden]) h1').textContent;
    back.textContent = ['‹ 返回遊戲','‹ 返回游戏','‹ Back to game','‹ ゲームに戻る','‹ 게임으로'][i];
    other.href = (privacy ? 'support' : 'privacy') + '.html?lang=' + lang;
    other.textContent = (privacy ? ['遊戲支援','游戏支持','Game support','サポート','게임 지원'] :
                        ['隱私說明','隐私说明','Privacy','プライバシー','개인정보'])[i];
    group.setAttribute('aria-label',['語言','语言','Language','言語','언어'][i]);
  };
  choose(languages.includes(params.get('lang')) ? params.get('lang') : fallback);
  group.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    choose(button.lang);
    history.replaceState(null,'','?lang='+button.lang);
    window.scrollTo(0,0);
  });
  // 從遊戲裡連點進來時，第二下不要又點到這一頁的連結。
  const opened=performance.now();
  document.addEventListener('click',e=>{if(e.isTrusted&&performance.now()-opened<600){e.preventDefault();e.stopPropagation();}},true);
  document.addEventListener('click',e=>{
    if(e.isTrusted&&e.target.closest('a,button')) navigator.vibrate?.(10);
  });
  other.addEventListener('click',e=>{e.preventDefault();location.replace(other.href);});
  const cap=window.Capacitor;
  if(cap?.getPlatform?.()==='android'){
    cap.Plugins?.App?.addListener('backButton',()=>location.replace(back.href));
  }
  // No account, cookie, storage or server access is needed on either page.
})();
