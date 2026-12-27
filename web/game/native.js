/* Loaded after cloud.js. An ordinary browser never initializes a mobile SDK. */
(function (w) {
  'use strict';
  const cap = w.Capacitor;
  const platform = cap?.isNativePlatform?.() ? cap.getPlatform() : 'web';
  const plugins = platform === 'web' ? {} : cap.Plugins || {};
  // Never enumerate unrelated storage (in particular account/session keys).
  // The decoder owns migration and backup. Missing values and explicit nulls differ.
  function legacy(storage = w.localStorage) {
    const out = {};
    for (const key of [
      'cardpack_collection_v2', 'card_stats_v1', 'card_deck_v1', 'card_goals_v1',
      'card_quests_v1', 'card_chronicle_v1', 'card_voyage_v1', 'card_star_challenges_v1',
      'card_pack_pity_v1', 'card_pack_hero_pity_v1', 'card_win_streak_v1',
      'card_save_backup_v1', 'card_save_staging_v1', 'card_tide_content_r1',
      'card_tide_practice_r16', 'card_tide_session_v1', 'card_tide_trial_v1',
      'card_audio_muted_v1', 'card_audio_volume_v1', 'card_text_size_v1',
      'card_perf_mode_v1', 'card_ai_thoughts_v1', 'cardgame_difficulty',
      'cardgame_opponent', 'cb_guide_done_v1', 'cb_tutorial_seen'
    ]) {
      const raw = storage.getItem(key);
      if (raw !== null) out[key] = raw;
    }
    return out;
  }

  // Optional rewarded video, test units only. The reward is granted on this device
  // after the SDK reports that it was earned. Closing early, no fill or no consent grants nothing.
  const ads = plugins.AdMob, unit = w.TIDE_ADS?.[platform];
  let busy = false, started = false;
  const fail = code => { throw Object.assign(new Error(code), {code}); };
  const within = (work, ms) => {
    let timer;
    return Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('TIMEOUT'), {code:'TIMEOUT'})), ms); })])
      .finally(() => clearTimeout(timer));
  };
  const available = () => !!(unit && ads && w.navigator?.onLine !== false &&
    ['requestConsentInfo', 'initialize', 'prepareRewardVideoAd', 'showRewardVideoAd'].every(k => typeof ads[k] === 'function'));
  async function consent() {
    let info = await within(ads.requestConsentInfo(), 12000);
    if (info?.status === 'REQUIRED' && info.isConsentFormAvailable) info = await ads.showConsentForm();
    if (info?.canRequestAds !== true) fail('CONSENT');
    if (!started) {
      await within(ads.initialize({maxAdContentRating:'General', initializeForTesting:true}), 12000);
      started = true;
    }
  }
  async function watch() {
    if (!available()) fail('ADS_UNAVAILABLE');
    if (busy) fail('BUSY');
    busy = true;
    try {
      await consent();
      const loaded = await within(ads.prepareRewardVideoAd({adId:unit, npa:true, isTesting:true}), 20000);
      if (loaded?.adUnitId !== unit) fail('AD_UNIT');
      const reward = await ads.showRewardVideoAd({adId:unit});
      if (!Number.isFinite(reward?.amount) || reward.amount <= 0) fail('NO_REWARD');
      return true;
    } finally { busy = false; }
  }
  async function privacy() {
    if (!available()) fail('OFFLINE');
    if (busy) fail('BUSY');
    busy = true;
    try {
      const info = await within(ads.requestConsentInfo(), 12000);
      // 回報有沒有真的跳出選項，畫面才能告訴玩家這個地區不用選。
      if (info?.privacyOptionsRequirementStatus === 'REQUIRED') await ads.showPrivacyOptionsForm();
      else if (info?.status === 'REQUIRED' && info.isConsentFormAvailable) await ads.showConsentForm();
      else return false;
      return true;
    } finally { busy = false; }
  }
  const emit = (type, detail) => w.dispatchEvent(new w.CustomEvent(type, {detail}));
  if (plugins.App?.addListener) {
    if (platform === 'android') plugins.App.addListener('backButton', () => emit('tide-back'));
    plugins.App.addListener('appStateChange', ({isActive}) => emit('tide-active', isActive));
  }
  const leave = () => plugins.App?.minimizeApp?.();
  w.TideNative = Object.freeze({platform, leave, legacy, available, watch, privacy});
})(globalThis);
