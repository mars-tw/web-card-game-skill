function progress() {
  const raw = name => localStorage.getItem('card_' + name);
  const parse = name => JSON.parse(raw(name) || 'null');
  const collection = JSON.parse(localStorage.getItem('cardpack_collection_v2') || 'null');
  const stats = parse('stats_v1');
  const deck = parse('deck_v1');
  const session = raw('tide_session_v1');
  if (!collection && !stats && !deck && !session && !raw('voyage_v1')) return;
  return JSON.stringify({
    schema:'card-save-r32', collection:collection || {}, stats:stats || {},
    deck:deck || {cards:[]}, goals:parse('goals_v1') || {}, quests:parse('quests_v1') || {},
    voyage:parse('voyage_v1'), tideContent:parse('tide_content_r1'),
    tidePractice:parse('tide_practice_r16'), tideSession:session,
    device:Object.fromEntries(['pack_pity_v1','pack_hero_pity_v1','tide_trial_v1',
      'chronicle_v1','star_challenges_v1','win_streak_v1'].filter(k=>raw(k)!==null)
      .map(k=>['card_'+k,raw(k)]))
  });
}
const carry = document.querySelector('#carry');
const code = carry.querySelector('textarea');
const steps = carry.querySelector('#steps');
const copy = carry.querySelector('button');
try {
  const value = progress();
  if (value) {
    carry.hidden = false;
    code.value = value;
    copy.onclick = async () => {
      const status = carry.querySelector('[role=status]');
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = '已複製，請另外存好。';
      } catch {
        code.focus();
        code.select();
        status.textContent = '請長按選取的文字，選「複製」。';
      }
    };
  }
} catch {
  carry.hidden = false;
  code.hidden = copy.hidden = true;
  carry.querySelector('label').hidden = true;
  steps.textContent = '讀不到進度。請用原本玩遊戲的裝置與瀏覽器開啟，允許網站儲存資料，先別清除存檔。';
}
if ('serviceWorker' in navigator) {
  const scope = new URL('./', location.href).href;
  navigator.serviceWorker.getRegistration(scope).then(reg => {
    if (reg?.scope === scope) return reg.update();
  }).catch(() => {});
}