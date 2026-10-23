// Обёртка над Yandex Games SDK.
// Локально (без Яндекса) SDK нет — тогда работает «режим разработчика»:
// сохранения в localStorage, реклама имитируется, чтобы можно было всё проверить.

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YaGames?: { init: () => Promise<any> };
  }
}

const LOCAL_KEY = 'bakery_idle_save_v1';

let ysdk: any = null;
let player: any = null;
let pauseHandlers: { pause: () => void; resume: () => void } | null = null;

export const isYandex = () => ysdk !== null;

function loadScript(src: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    const t = setTimeout(() => reject(new Error('sdk timeout')), timeoutMs);
    s.onload = () => {
      clearTimeout(t);
      resolve();
    };
    s.onerror = () => {
      clearTimeout(t);
      reject(new Error('sdk load error'));
    };
    document.head.appendChild(s);
  });
}

export async function initYandex(): Promise<void> {
  try {
    await loadScript('/sdk.js', 5000);
    if (!window.YaGames) throw new Error('YaGames missing');
    ysdk = await window.YaGames.init();
  } catch {
    ysdk = null;
    console.info('[yandex] SDK недоступен — локальный режим');
    return;
  }
  try {
    player = await ysdk.getPlayer({ scopes: false });
  } catch {
    player = null;
  }
  // Платформа сообщает, когда игру нужно поставить на паузу (например, открыт оверлей Яндекса)
  try {
    ysdk.on?.('game_api_pause', () => pauseHandlers?.pause());
    ysdk.on?.('game_api_resume', () => pauseHandlers?.resume());
  } catch {
    /* старые версии SDK */
  }
}

export function onPlatformPause(pause: () => void, resume: () => void) {
  pauseHandlers = { pause, resume };
}

let readySent = false;

/** Сообщить площадке, что игра готова. Вызывается один раз, даже если сцена пересоздаётся. */
export function gameReady() {
  if (readySent) return;
  readySent = true;
  ysdk?.features?.LoadingAPI?.ready?.();
}

export function gameplayStart() {
  ysdk?.features?.GameplayAPI?.start?.();
}

export function gameplayStop() {
  ysdk?.features?.GameplayAPI?.stop?.();
}

export function lang(): string {
  return ysdk?.environment?.i18n?.lang ?? navigator.language.slice(0, 2) ?? 'ru';
}

// ---------- Сохранения ----------

function readLocal(): any | null {
  try {
    const s = localStorage.getItem(LOCAL_KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

/** Берём более свежее из облачного и локального сохранения. */
export async function loadData(): Promise<any | null> {
  const local = readLocal();
  let cloud: any = null;
  if (player) {
    try {
      const d = await player.getData(['save']);
      cloud = d?.save ?? null;
    } catch {
      cloud = null;
    }
  }
  if (cloud && local) return (cloud.lastTime ?? 0) >= (local.lastTime ?? 0) ? cloud : local;
  return cloud ?? local;
}

export function saveLocal(data: object) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
  } catch {
    /* приватный режим и т.п. */
  }
}

export function saveCloud(data: object, flush = false) {
  if (!player) return;
  try {
    player.setData({ save: data }, flush).catch(() => {});
  } catch {
    /* ignore */
  }
}

// ---------- Реклама ----------

export interface AdHooks {
  onStart: () => void; // поставить игру и звук на паузу
  onEnd: () => void; // снять с паузы
}

/** Полноэкранная реклама. Яндекс сам ограничивает частоту показа. */
export function showInterstitial(hooks: AdHooks) {
  if (!ysdk) {
    console.info('[yandex] (локально) здесь была бы полноэкранная реклама');
    return;
  }
  let started = false;
  const end = () => {
    if (started) hooks.onEnd();
    started = false;
  };
  ysdk.adv.showFullscreenAdv({
    callbacks: {
      onOpen: () => {
        started = true;
        hooks.onStart();
      },
      onClose: end,
      onError: end,
      onOffline: end,
    },
  });
}

/** Реклама за вознаграждение. onReward вызывается, только если игрок досмотрел. */
export function showRewarded(hooks: AdHooks, onReward: () => void) {
  if (!ysdk) {
    console.info('[yandex] (локально) имитация рекламы за награду');
    hooks.onStart();
    setTimeout(() => {
      onReward();
      hooks.onEnd();
    }, 800);
    return;
  }
  let started = false;
  let rewarded = false;
  const end = () => {
    if (rewarded) onReward();
    rewarded = false;
    if (started) hooks.onEnd();
    started = false;
  };
  ysdk.adv.showRewardedVideo({
    callbacks: {
      onOpen: () => {
        started = true;
        hooks.onStart();
      },
      onRewarded: () => {
        rewarded = true;
      },
      onClose: end,
      onError: end,
    },
  });
}
