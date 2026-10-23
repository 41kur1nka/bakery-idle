// Переводы. Язык берётся от площадки (или из адреса: ?lang=en). Русский — для России и СНГ,
// английский — для всех остальных.

export type Lang = 'ru' | 'en';

let lang: Lang = 'ru';

/** Языки, для которых показываем русскую версию. */
const RU_LANGS = ['ru', 'be', 'uk', 'kk', 'uz', 'ky', 'tg', 'hy', 'az'];

export function setLang(code: string | null | undefined) {
  const c = (code ?? '').toLowerCase().slice(0, 2);
  lang = RU_LANGS.includes(c) ? 'ru' : 'en';
  document.documentElement.lang = lang;
  document.title = lang === 'ru' ? 'Булочная империя' : 'Bakery Empire';
}

export function getLang(): Lang {
  return lang;
}

/** Язык из адреса страницы (?lang=en) — для проверки при разработке. */
export function langFromUrl(): string | null {
  try {
    return new URLSearchParams(location.search).get('lang');
  } catch {
    return null;
  }
}

type Dict = Record<string, string>;

const RU: Dict = {
  // шапка и общее
  level: 'уровень',
  perSec: '{n} в секунду',
  buyFirst: 'Купи ученика, чтобы булки пеклись сами',
  tapHint: 'Тапай по булочке! 👆',
  shop: 'Магазин',
  boostActive: '🔥 Доход ×2 · {t}',
  boostIdle: '▶  Доход ×2 на {m} мин',
  boostToast: '🔥 Доход ×2!',
  boostEnd: 'Буст закончился',
  adUnavailable: 'Реклама сейчас недоступна, попробуй позже',
  frenzyTimer: '⚡ Тап ×{m} · {t}',
  frenzyToast: '⚡ Тап-лихорадка! ×{m} на {s} сек',
  frenzyEnd: 'Лихорадка закончилась',
  close: 'Закрыть',
  ok: 'Понятно',
  great: 'Отлично!',
  claim: 'Забрать',
  claimX: '▶  Забрать ×{n}',
  // настройки
  settings: 'Настройки',
  sound: 'Звук',
  soundOn: '🔊  Вкл',
  soundOff: '🔇  Выкл',
  language: 'Язык',
  // магазин
  strongHands: 'Сильные руки · ур. {n}',
  perTapNow: 'Сейчас за тап: +{n}',
  perTapGain: '+{n} за тап',
  comingSoon: 'Скоро откроется',
  buy: 'Купить',
  buyX: 'Купить ×{n}',
  givesNow: 'Сейчас даёт: +{n} в сек',
  notBought: 'Ещё не куплено',
  gainSec: '+{n} в сек',
  gainSecX: '×{c} · +{n} в сек',
  notEnough: 'Не хватает {n}',
  locked: 'Пока закрыто',
  milestoneToast: '{icon} {name}: доход ×2!',
  unlockedToast: '{icon} {name} в деле!',
  // окна наград
  welcomeTitle: 'С возвращением!',
  welcomeSub: 'Пока вас не было ({d}),\nпекари напекли:',
  goldenTitle: 'Золотая булочка!',
  goldenSub: 'Внутри оказался мешок\nсвежих булок:',
  // уровни
  levelUpTitle: 'Уровень {n}: {name}!',
  levelUpSub: 'Теперь вы печёте: {pastry}\nДоход +{bonus}% навсегда. Подарок:',
  levelInfoTitle: 'Уровень {n} · {name}',
  levelInfoNow: 'Сейчас печёте: {pastry}',
  levelInfoBonus: 'Бонус к доходу: +{bonus}%',
  levelInfoNext: 'Следующий уровень: {name}',
  levelInfoLeft: 'Осталось испечь: {n}',
  levelInfoMax: 'Это самый высокий уровень!',
  pastryToast: '{pastry}!',
  // коллекция
  newFind: 'Новая находка!',
  findRarity: '{rarity} выпечка',
  incomeForever: '+{n}% к доходу навсегда',
  collectionProgress: 'Коллекция: {a}/{b} · всего +{c}%',
  openCollection: 'Открыть коллекцию',
  collection: 'Коллекция',
  tapCard: 'Нажми на карточку, чтобы узнать подробнее',
  bakeryPastry: 'Выпечка пекарни · {a}/{b}',
  rareFinds: 'Редкие находки · {a}/{b}',
  toIncome: '+{n}% к доходу',
  lvlShort: 'Ур. {n}',
  pastryCard: '{pastry} — уровень {n}, «{name}»',
  pastryLocked: 'Откроется на уровне {n}: испеки всего {need}',
  findCard: '{name} · {rarity} · +{n}% к доходу',
  findLocked: 'Ещё не найдено ({rarity}). Ищи в золотых булочках!',
  // задания
  questDone: 'Задание выполнено!',
  questClaim: 'Забрать\n+{n}',
  toShop: 'Загляни в магазин 👇',
  qTaps: 'Сделай {n} {taps} по булке',
  qBuy1: 'Купи: {name}',
  qBuyN: '{name}: собери {n} шт.',
  qEarn: 'Напеки {n} булок',
  qTapLevel: 'Прокачай «Сильные руки» до ур. {n}',
  qGolden1: 'Поймай золотую булочку',
  qGoldenN: 'Поймай {n} {buns}',
  qRate: 'Доведи доход до {n} в сек',
  // время
  durHM: '{h} ч {m} мин',
  durH: '{h} ч',
  durM: '{m} мин',
  // улучшения
  'p.apprentice': 'Ученик пекаря',
  'p.oven': 'Дровяная печь',
  'p.baker': 'Пекарь',
  'p.kiosk': 'Хлебный ларёк',
  'p.cafe': 'Кофейня',
  'p.bakery': 'Пекарня',
  'p.factory': 'Хлебозавод',
  'p.chain': 'Сеть пекарен',
  'p.export': 'Экспорт булок',
  'p.space': 'Космопекарня',
  // уровни: название пекарни и выпечка
  'l.bun': 'Домашняя кухня',
  'l.p_baton': 'Хлебная лавка',
  'l.p_pretzel': 'Пекарня у дома',
  'l.p_croissant': 'Французская пекарня',
  'l.p_donut': 'Пончиковая',
  'l.p_cupcake': 'Кондитерская',
  'l.p_pie': 'Семейная пекарня',
  'l.p_cake': 'Кондитерский дом',
  'l.p_wedding': 'Свадебный салон',
  'l.p_royal': 'Королевская пекарня',
  'pa.bun': 'Булочка',
  'pa.p_baton': 'Батон',
  'pa.p_pretzel': 'Крендель',
  'pa.p_croissant': 'Круассан',
  'pa.p_donut': 'Пончик',
  'pa.p_cupcake': 'Капкейк',
  'pa.p_pie': 'Пирог',
  'pa.p_cake': 'Торт',
  'pa.p_wedding': 'Свадебный торт',
  'pa.p_royal': 'Королевский торт',
  // находки
  'f.cookie': 'Овсяное печенье',
  'f.pancakes': 'Блинчики',
  'f.waffle': 'Вафли',
  'f.toast': 'Тостовый хлеб',
  'f.baguette': 'Багет',
  'f.fortune': 'Печенье с предсказанием',
  'f.bagel': 'Бейгл',
  'f.cheesecake': 'Чизкейк',
  'f.creme': 'Крем-брюле',
  'f.mooncake': 'Лунный пряник',
  'f.birthday': 'Праздничный торт',
  'f.honey': 'Медовик',
  'r.common': 'обычная',
  'r.rare': 'редкая',
  'r.legend': 'легендарная',
};

const EN: Dict = {
  level: 'level',
  perSec: '{n} per second',
  buyFirst: 'Hire an apprentice to bake buns automatically',
  tapHint: 'Tap the bun! 👆',
  shop: 'Shop',
  boostActive: '🔥 Income ×2 · {t}',
  boostIdle: '▶  Income ×2 for {m} min',
  boostToast: '🔥 Income ×2!',
  boostEnd: 'Boost is over',
  adUnavailable: 'No ad available right now, try later',
  frenzyTimer: '⚡ Tap ×{m} · {t}',
  frenzyToast: '⚡ Tap frenzy! ×{m} for {s} sec',
  frenzyEnd: 'Frenzy is over',
  close: 'Close',
  ok: 'Got it',
  great: 'Great!',
  claim: 'Claim',
  claimX: '▶  Claim ×{n}',
  settings: 'Settings',
  sound: 'Sound',
  soundOn: '🔊  On',
  soundOff: '🔇  Off',
  language: 'Language',
  strongHands: 'Strong Hands · lv. {n}',
  perTapNow: 'Per tap now: +{n}',
  perTapGain: '+{n} per tap',
  comingSoon: 'Coming soon',
  buy: 'Buy',
  buyX: 'Buy ×{n}',
  givesNow: 'Makes now: +{n}/sec',
  notBought: 'Not bought yet',
  gainSec: '+{n}/sec',
  gainSecX: '×{c} · +{n}/sec',
  notEnough: 'Need {n} more',
  locked: 'Locked',
  milestoneToast: '{icon} {name}: income ×2!',
  unlockedToast: '{icon} {name} is open for business!',
  welcomeTitle: 'Welcome back!',
  welcomeSub: 'While you were away ({d}),\nyour bakers baked:',
  goldenTitle: 'Golden bun!',
  goldenSub: 'Inside you found a bag\nof fresh buns:',
  levelUpTitle: 'Level {n}: {name}!',
  levelUpSub: 'Now you bake: {pastry}\nIncome +{bonus}% forever. Your gift:',
  levelInfoTitle: 'Level {n} · {name}',
  levelInfoNow: 'Now baking: {pastry}',
  levelInfoBonus: 'Income bonus: +{bonus}%',
  levelInfoNext: 'Next level: {name}',
  levelInfoLeft: 'Left to bake: {n}',
  levelInfoMax: 'This is the highest level!',
  pastryToast: '{pastry}!',
  newFind: 'New find!',
  findRarity: '{rarity} pastry',
  incomeForever: '+{n}% income forever',
  collectionProgress: 'Collection: {a}/{b} · total +{c}%',
  openCollection: 'Open collection',
  collection: 'Collection',
  tapCard: 'Tap a card to learn more',
  bakeryPastry: 'Bakery pastries · {a}/{b}',
  rareFinds: 'Rare finds · {a}/{b}',
  toIncome: '+{n}% income',
  lvlShort: 'Lv. {n}',
  pastryCard: '{pastry} — level {n}, “{name}”',
  pastryLocked: 'Unlocks at level {n}: bake {need} in total',
  findCard: '{name} · {rarity} · +{n}% income',
  findLocked: 'Not found yet ({rarity}). Look inside golden buns!',
  questDone: 'Quest complete!',
  questClaim: 'Claim\n+{n}',
  toShop: 'Check the shop 👇',
  qTaps: 'Tap the bun {n} {taps}',
  qBuy1: 'Buy: {name}',
  qBuyN: '{name}: own {n}',
  qEarn: 'Bake {n} buns',
  qTapLevel: 'Upgrade Strong Hands to lv. {n}',
  qGolden1: 'Catch a golden bun',
  qGoldenN: 'Catch {n} {buns}',
  qRate: 'Reach {n} per second',
  durHM: '{h}h {m}m',
  durH: '{h}h',
  durM: '{m} min',
  'p.apprentice': 'Apprentice Baker',
  'p.oven': 'Wood Oven',
  'p.baker': 'Baker',
  'p.kiosk': 'Bread Kiosk',
  'p.cafe': 'Café',
  'p.bakery': 'Bakery',
  'p.factory': 'Bread Factory',
  'p.chain': 'Bakery Chain',
  'p.export': 'Bun Export',
  'p.space': 'Space Bakery',
  'l.bun': 'Home Kitchen',
  'l.p_baton': 'Bread Shop',
  'l.p_pretzel': 'Corner Bakery',
  'l.p_croissant': 'French Bakery',
  'l.p_donut': 'Donut Shop',
  'l.p_cupcake': 'Pastry Shop',
  'l.p_pie': 'Family Bakery',
  'l.p_cake': 'Confectionery House',
  'l.p_wedding': 'Wedding Salon',
  'l.p_royal': 'Royal Bakery',
  'pa.bun': 'Bun',
  'pa.p_baton': 'Loaf',
  'pa.p_pretzel': 'Pretzel',
  'pa.p_croissant': 'Croissant',
  'pa.p_donut': 'Donut',
  'pa.p_cupcake': 'Cupcake',
  'pa.p_pie': 'Pie',
  'pa.p_cake': 'Cake',
  'pa.p_wedding': 'Wedding Cake',
  'pa.p_royal': 'Royal Cake',
  'f.cookie': 'Oatmeal Cookie',
  'f.pancakes': 'Pancakes',
  'f.waffle': 'Waffles',
  'f.toast': 'Toast Loaf',
  'f.baguette': 'Baguette',
  'f.fortune': 'Fortune Cookie',
  'f.bagel': 'Bagel',
  'f.cheesecake': 'Cheesecake',
  'f.creme': 'Crème Brûlée',
  'f.mooncake': 'Mooncake',
  'f.birthday': 'Birthday Cake',
  'f.honey': 'Honey Cake',
  'r.common': 'common',
  'r.rare': 'rare',
  'r.legend': 'legendary',
};

const DICTS: Record<Lang, Dict> = { ru: RU, en: EN };

/** Перевод по ключу с подстановкой {параметров}. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  const s = DICTS[lang][key] ?? RU[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

/** Все ключи словаря — для проверки, что переводы полные. */
export function dictKeys(l: Lang): string[] {
  return Object.keys(DICTS[l]);
}

/** Множественное число: ru — [1, 2–4, 5+], en — [1, остальное]. */
export function plural(n: number, ru: [string, string, string], en: [string, string]): string {
  if (lang === 'en') return Math.abs(n) === 1 ? en[0] : en[1];
  const a = Math.abs(Math.floor(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return ru[2];
  if (b === 1) return ru[0];
  if (b >= 2 && b <= 4) return ru[1];
  return ru[2];
}

/** Первая буква заглавная. */
export function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

// Названия игровых объектов
export const producerName = (id: string) => t(`p.${id}`);
export const levelName = (key: string) => t(`l.${key}`);
export const pastryName = (key: string) => t(`pa.${key}`);
export const findName = (id: string) => t(`f.${id}`);
export const rarityName = (r: string) => t(`r.${r}`);
