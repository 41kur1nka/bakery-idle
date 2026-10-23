// Связь игры с площадкой через GamePush (gamepush.com): одна интеграция — много площадок
// (игры ВКонтакте, Одноклассники, Яндекс Игры, CrazyGames и др.).
//
// Если SDK не загрузился (локальный запуск, нет сети, сайт не разрешён в панели GamePush),
// игра работает в «локальном режиме»: сохранения в localStorage, реклама имитируется.
//
// Сохранения в облаке GamePush идут в поле игрока `save` (тип «строка»). Это поле нужно
// один раз создать в панели GamePush: Игроки → Поля игрока → Добавить поле.

/* eslint-disable @typescript-eslint/no-explicit-any */

const PROJECT_ID = 31826;
/** Публичный ключ проекта: он и должен быть в коде игры. Секретный ключ сюда не кладём никогда. */
const PUBLIC_TOKEN = '7MjlwU4xL7rro2IBQT0pUYCtcKzjbUcZ';

/** Адреса SDK: если первый недоступен, пробуем следующий (как в официальном загрузчике). */
const SDK_HOSTS = [
  'https://gs.eponesh.com/sdk/game-score.js',
  'https://s3.gamepush.com/files/gs/sdk/game-score.js',
  'https://s3-eu.gamepush.com/sdk/game-score.js',
  'https://gamepush.com/sdk/game-score.js',
];

const LOCAL_KEY = 'bakery_idle_save_v1';
const CLOUD_FIELD = 'save';

declare global {
  interface Window {
    onGPInit?: (gp: any) => void;
  }
}

let gp: any = null;
let pauseHandlers: { pause: () => void; resume: () => void } | null = null;

export const isOnline = () => gp !== null;

function loadScript(src: string, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    const timer = setTimeout(() => {
      s.remove();
      reject(new Error('timeout'));
    }, timeoutMs);
    s.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    s.onerror = () => {
      clearTimeout(timer);
      s.remove();
      reject(new Error('load error'));
    };
    document.head.appendChild(s);
  });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

/** Загрузить SDK и дождаться игрока. Никогда не бросает ошибку. */
export async function initPlatform(): Promise<void> {
  const ready = new Promise<any>((resolve) => {
    window.onGPInit = (instance: any) => resolve(instance);
  });
  const query = `?projectId=${PROJECT_ID}&publicToken=${PUBLIC_TOKEN}&callback=onGPInit`;

  // общий лимит: даже если все адреса недоступны, игра запустится не позже чем через ~10 секунд
  const deadline = Date.now() + 10000;
  let loaded = false;
  for (const host of SDK_HOSTS) {
    const left = deadline - Date.now();
    if (left < 500) break;
    try {
      await loadScript(host + query, Math.min(5000, left));
      loaded = true;
      break;
    } catch {
      /* пробуем следующий адрес */
    }
  }
  if (!loaded) {
    console.info('[platform] SDK недоступен — локальный режим');
    return;
  }

  gp = await withTimeout(ready, Math.max(3000, deadline - Date.now()));
  if (!gp) {
    console.info('[platform] SDK не ответил — локальный режим');
    return;
  }
  try {
    await withTimeout(Promise.resolve(gp.player?.ready), 8000);
  } catch {
    /* игрок не загрузился — сохранения будут только локальные */
  }
  try {
    // площадка ставит игру на паузу: реклама, свёрнутая вкладка, оверлей площадки
    gp.on?.('pause', () => pauseHandlers?.pause());
    gp.on?.('resume', () => pauseHandlers?.resume());
    gp.ads?.on?.('start', onAdStart);
    gp.ads?.on?.('close', onAdClose);
    gp.ads?.on?.('rewarded:reward', () => {
      rewardGranted = true;
    });
  } catch {
    /* старая версия SDK */
  }
}

export function onPlatformPause(pause: () => void, resume: () => void) {
  pauseHandlers = { pause, resume };
}

let readySent = false;

/** Сообщить площадке, что игра загружена. Один раз, даже если сцена пересоздаётся. */
export function gameReady() {
  if (readySent) return;
  readySent = true;
  try {
    gp?.gameStart?.();
  } catch {
    /* ignore */
  }
}

let inGameplay = false;

/** Разметка геймплея (её требуют CrazyGames и Poki). Повторные вызовы игнорируются. */
export function gameplayStart() {
  if (inGameplay) return;
  inGameplay = true;
  try {
    gp?.gameplayStart?.();
  } catch {
    /* ignore */
  }
}

export function gameplayStop() {
  if (!inGameplay) return;
  inGameplay = false;
  try {
    gp?.gameplayStop?.();
  } catch {
    /* ignore */
  }
}

/** Язык игрока по данным площадки (или браузера). */
export function lang(): string {
  return gp?.language ?? navigator.language?.slice(0, 2) ?? 'ru';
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

function readCloud(): any | null {
  try {
    const s = gp?.player?.get?.(CLOUD_FIELD);
    return typeof s === 'string' && s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

/** Берём более свежее из облачного и локального сохранения. */
export async function loadData(): Promise<any | null> {
  const local = readLocal();
  const cloud = readCloud();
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

/** Отправить сохранение в облако GamePush (только если что-то изменилось). */
export function saveCloud(data: object, _flush = false) {
  if (!gp?.player) return;
  try {
    const json = JSON.stringify(data);
    if (json === lastCloud) return;
    lastCloud = json;
    gp.player.set(CLOUD_FIELD, json);
    Promise.resolve(gp.player.sync?.()).catch(() => {});
  } catch {
    /* ignore */
  }
}

// ---------- Реклама ----------

export interface AdHooks {
  onStart: () => void; // поставить игру и звук на паузу
  onEnd: () => void; // снять с паузы
}

let hooks: AdHooks | null = null;
let adShowing = false;
let rewardGranted = false;
/** реклама действительно началась (а не отказала сразу) */
let adStarted = false;

function onAdStart() {
  adStarted = true;
  if (adShowing) return;
  adShowing = true;
  hooks?.onStart();
}

function onAdClose() {
  if (!adShowing) return;
  adShowing = false;
  hooks?.onEnd();
}

/** Полноэкранная реклама. Частоту дополнительно ограничивает сама площадка. */
export function showInterstitial(h: AdHooks) {
  if (!gp) {
    console.info('[platform] (локально) здесь была бы полноэкранная реклама');
    return;
  }
  try {
    if (gp.ads?.isFullscreenAvailable === false) return;
    hooks = h;
    Promise.resolve(gp.ads?.showFullscreen?.())
      .catch(() => {})
      .finally(() => onAdClose());
  } catch {
    onAdClose();
  }
}

/**
 * Реклама за вознаграждение. onReward — только если игрок досмотрел.
 * onFail — если рекламу сейчас показать нельзя (нет рекламы, нет сети).
 */
export function showRewarded(h: AdHooks, onReward: () => void, onFail?: () => void) {
  if (!gp) {
    console.info('[platform] (локально) имитация рекламы за награду');
    h.onStart();
    setTimeout(() => {
      onReward();
      h.onEnd();
    }, 800);
    return;
  }
  try {
    if (gp.ads?.isRewardedAvailable === false) {
      onFail?.();
      return;
    }
    hooks = h;
    rewardGranted = false;
    adStarted = false;
    Promise.resolve(gp.ads?.showRewardedVideo?.())
      .then((ok: unknown) => (ok === true ? true : rewardGranted))
      .catch(() => rewardGranted)
      .then((rewarded) => {
        onAdClose();
        if (rewarded) onReward();
        else if (!adStarted) onFail?.();
      });
  } catch {
    onAdClose();
    onFail?.();
  }
}
