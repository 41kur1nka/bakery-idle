(function () {
  const params = new URL(document.currentScript.src).searchParams;
  const log = (window.__gpLog = []);
  const handlers = {};
  const adHandlers = {};
  const on = (map) => (ev, fn) => ((map[ev] = map[ev] || []).push(fn));
  const emit = (map, ev, ...a) => (map[ev] || []).forEach((f) => f(...a));
  const fields = { save: window.__cloudSave || '' };
  const cfg = (window.__adCfg = { rewardedAvailable: true, watchToEnd: true, fullscreenAvailable: true });
  const gp = {
    projectId: params.get('projectId'), token: params.get('publicToken'),
    language: 'en',
    on: on(handlers),
    gameStart: () => log.push('gameStart'),
    gameplayStart: () => log.push('gameplayStart'),
    gameplayStop: () => log.push('gameplayStop'),
    player: {
      ready: Promise.resolve(),
      get: (k) => fields[k],
      set: (k, v) => { fields[k] = v; log.push('set:' + k); },
      sync: () => { log.push('sync'); window.__cloudNow = fields.save; return Promise.resolve(true); },
    },
    ads: {
      on: on(adHandlers),
      get isRewardedAvailable() { return cfg.rewardedAvailable; },
      get isFullscreenAvailable() { return cfg.fullscreenAvailable; },
      showFullscreen() {
        log.push('fullscreen');
        emit(adHandlers, 'start'); emit(handlers, 'pause');
        return new Promise((r) => setTimeout(() => { emit(adHandlers, 'close', true); emit(handlers, 'resume'); r(true); }, 600));
      },
      showRewardedVideo() {
        log.push('rewarded');
        if (!cfg.rewardedAvailable) return Promise.resolve(false);
        emit(adHandlers, 'start'); emit(handlers, 'pause');
        return new Promise((r) => setTimeout(() => {
          if (cfg.watchToEnd) emit(adHandlers, 'rewarded:reward');
          emit(adHandlers, 'close', cfg.watchToEnd); emit(handlers, 'resume'); r(cfg.watchToEnd);
        }, 600));
      },
    },
  };
  window.__gpEmit = (ev) => emit(handlers, ev);
  window.__adPlayingCheck = () => window.__game?.scene.getScene('game')?.adPlaying;
  setTimeout(() => window[params.get('callback')](gp), 50);
})();
