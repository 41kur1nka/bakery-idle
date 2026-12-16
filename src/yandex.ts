// Связь с площадками: VK Games (@vkontakte/vk-bridge) и Яндекс Игры (/sdk.js).
// Площадка определяется автоматически при запуске.
// Локально (вне ВК и Яндекса) игра работает в локальном режиме:
// сохранения идут в localStorage, реклама имитируется.

/* eslint-disable @typescript-eslint/no-explicit-any */

import bridge from '@vkontakte/vk-bridge';
import type { EAdsFormats } from '@vkontakte/vk-bridge';

declare global {
  interface Window {
    YaGames?: { init: () => Promise<any> };
  }
}

const LOCAL_KEY = 'bakery_idle_save_v1';
const CLOUD_KEY = 'save';

type PlatformKind = 'none' | 'yandex' | 'vk';

let platform: PlatformKind = 'none';
let ysdk: any = null;
let player: any = null;
let pauseHandlers: { pause: () => void; resume: () => void } | null = null;

export const isYandex = () => platform === 'yandex';
export const isVk = () => platform === 'vk';

function isVkEnv(): boolean {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('vk_app_id') || q.has('vk_user_id') || q.has('vk_platform')) return true;
  } catch {
    /* ignore */
  }
  try {
    return bridge.isEmbedded() || bridge.isWebView();
  } catch {
    return false;
  }
}

function loadScript(src: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    const timer = setTimeout(() => {
      s.remove();
      reject(new Error('sdk timeout'));
    }, timeoutMs);
    s.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    s.onerror = () => {
      clearTimeout(timer);
      s.remove();
      reject(new Error('sdk load error'));
    };
    document.head.appendChild(s);
  });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

async function initVk(): Promise<boolean> {
  try {
    bridge.subscribe((e) => {
      const t = e?.detail?.type;
      if (t === 'VKWebAppViewHide') pauseHandlers?.pause();
      else if (t === 'VKWebAppViewRestore') pauseHandlers?.resume();
    });
    const res = await withTimeout(bridge.send('VKWebAppInit'), 5000);
    if (res?.result) {
      platform = 'vk';
      console.info('[platform] VK Bridge инициализирован');
      return true;
    }
  } catch {
    /* fallback */
  }
  return false;
}

/** Инициализировать SDK текущей площадки (VK Games или Яндекс Игры). Никогда не бросает ошибку. */
export async function initYandex(): Promise<void> {
  // 1. VK Games
  if (isVkEnv()) {
    const ok = await initVk();
    if (ok) return;
  }

  // 2. Яндекс Игры
  try {
    if (!window.YaGames) {
      await loadScript('/sdk.js', 5000);
    }
    if (!window.YaGames) throw new Error('YaGames missing');
    ysdk = await withTimeout(window.YaGames.init(), 8000);
    platform = 'yandex';
  } catch {
    ysdk = null;
    platform = 'none';
    console.info('[platform] SDK недоступен — локальный режим');
    return;
  }
  try {
    player = await withTimeout(ysdk.getPlayer({ scopes: false }), 5000);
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

/** Сообщить площадке, что игра загружена и готова к взаимодействию. Один раз. */
export function gameReady() {
  if (readySent) return;
  readySent = true;
  if (platform === 'yandex') {
    try {
      ysdk?.features?.LoadingAPI?.ready?.();
    } catch {
      /* ignore */
    }
  }
}

let inGameplay = false;

/** Разметка геймплея. Повторные вызовы игнорируются. */
export function gameplayStart() {
  if (inGameplay) return;
  inGameplay = true;
  if (platform === 'yandex') {
    try {
      ysdk?.features?.GameplayAPI?.start?.();
    } catch {
      /* ignore */
    }
  }
}

export function gameplayStop() {
  if (!inGameplay) return;
  inGameplay = false;
  if (platform === 'yandex') {
    try {
      ysdk?.features?.GameplayAPI?.stop?.();
    } catch {
      /* ignore */
    }
  }
}

export function lang(): string {
  if (platform === 'vk') {
    try {
      const vkLang = new URLSearchParams(location.search).get('vk_language');
      if (vkLang) return vkLang;
    } catch {
      /* ignore */
    }
  }
  return ysdk?.environment?.i18n?.lang ?? navigator.language?.slice(0, 2) ?? 'ru';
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
  if (platform === 'vk') {
    try {
      const res = await withTimeout(bridge.send('VKWebAppStorageGet', { keys: [CLOUD_KEY] }), 5000);
      const val = res?.keys?.find((k) => k.key === CLOUD_KEY)?.value;
      if (val) cloud = JSON.parse(val);
    } catch {
      cloud = null;
    }
  } else if (platform === 'yandex' && player) {
    try {
      const d = await withTimeout<any>(player.getData([CLOUD_KEY]), 5000);
      cloud = d?.[CLOUD_KEY] ?? null;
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

let lastCloud = '';

/** Отправить сохранение в облако площадки (только если что-то изменилось). */
export function saveCloud(data: object, flush = false) {
  if (platform === 'none') return;
  try {
    const json = JSON.stringify(data);
    if (!flush && json === lastCloud) return;
    lastCloud = json;
    if (platform === 'vk') {
      if (json.length <= 4096) {
        bridge.send('VKWebAppStorageSet', { key: CLOUD_KEY, value: json }).catch(() => {});
      }
    } else if (platform === 'yandex' && player) {
      player.setData({ [CLOUD_KEY]: data }, flush).catch(() => {});
    }
  } catch {
    /* ignore */
  }
}

// ---------- Реклама ----------

export interface AdHooks {
  onStart: () => void; // поставить игру и звук на паузу
  onEnd: () => void; // снять с паузы
}

/** Полноэкранная реклама. Площадка сама ограничивает частоту показа. */
export function showInterstitial(hooks: AdHooks) {
  if (platform === 'none') {
    console.info('[platform] (локально) здесь была бы полноэкранная реклама');
    return;
  }
  if (platform === 'vk') {
    bridge
      .send('VKWebAppCheckNativeAds', { ad_format: 'interstitial' as EAdsFormats })
      .then((check) => {
        if (!check?.result) return;
        hooks.onStart();
        return bridge
          .send('VKWebAppShowNativeAds', { ad_format: 'interstitial' as EAdsFormats })
          .catch(() => {})
          .finally(() => hooks.onEnd());
      })
      .catch(() => {});
    return;
  }
  let started = false;
  const end = () => {
    if (started) hooks.onEnd();
    started = false;
  };
  try {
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
  } catch {
    end();
  }
}

/**
 * Реклама за вознаграждение. onReward — только если игрок досмотрел.
 * onFail — если рекламу сейчас показать нельзя (нет рекламы, ошибка сети).
 */
export function showRewarded(hooks: AdHooks, onReward: () => void, onFail?: () => void) {
  if (platform === 'none') {
    console.info('[platform] (локально) имитация рекламы за награду');
    hooks.onStart();
    setTimeout(() => {
      onReward();
      hooks.onEnd();
    }, 800);
    return;
  }
  if (platform === 'vk') {
    hooks.onStart();
    bridge
      .send('VKWebAppShowNativeAds', { ad_format: 'reward' as EAdsFormats })
      .then((res) => {
        hooks.onEnd();
        if (res?.result) onReward();
        else onFail?.();
      })
      .catch(() => {
        hooks.onEnd();
        onFail?.();
      });
    return;
  }
  let started = false;
  let rewarded = false;
  let finished = false;
  const finish = (isError: boolean) => {
    if (finished) return;
    finished = true;
    if (started) hooks.onEnd();
    if (rewarded) onReward();
    else if (isError || !started) onFail?.();
  };
  try {
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => {
          started = true;
          hooks.onStart();
        },
        onRewarded: () => {
          rewarded = true;
        },
        onClose: () => finish(false),
        onError: () => finish(true),
      },
    });
  } catch {
    finish(true);
  }
}
