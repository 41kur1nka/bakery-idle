import type { Quest } from './quests.ts';

// Экономика и сохранения игры. Все цифры баланса собраны здесь, чтобы их было легко крутить.

export interface ProducerDef {
  id: string;
  name: string;
  icon: string;
  baseCost: number;
  baseRate: number; // булочек в секунду за одну штуку
}

export const PRODUCERS: ProducerDef[] = [
  { id: 'apprentice', name: 'Ученик пекаря', icon: '🧒', baseCost: 15, baseRate: 0.1 },
  { id: 'oven', name: 'Дровяная печь', icon: '🔥', baseCost: 100, baseRate: 1 },
  { id: 'baker', name: 'Пекарь', icon: '👨‍🍳', baseCost: 1_100, baseRate: 8 },
  { id: 'kiosk', name: 'Хлебный ларёк', icon: '🏪', baseCost: 12_000, baseRate: 47 },
  { id: 'cafe', name: 'Кофейня', icon: '☕', baseCost: 130_000, baseRate: 260 },
  { id: 'bakery', name: 'Пекарня', icon: '🥐', baseCost: 1_400_000, baseRate: 1_400 },
  { id: 'factory', name: 'Хлебозавод', icon: '🏭', baseCost: 20_000_000, baseRate: 7_800 },
  { id: 'chain', name: 'Сеть пекарен', icon: '🏙️', baseCost: 330_000_000, baseRate: 44_000 },
  { id: 'export', name: 'Экспорт булок', icon: '🚢', baseCost: 5_100_000_000, baseRate: 260_000 },
  { id: 'space', name: 'Космопекарня', icon: '🚀', baseCost: 75_000_000_000, baseRate: 1_600_000 },
];

// Уровни пекарни: растут от всех булок, испечённых за всё время
export interface LevelDef {
  name: string;
  pastry: string;
  /** ключ текстуры главной выпечки */
  key: string;
  /** сколько всего булок нужно испечь */
  need: number;
}

export const LEVELS: LevelDef[] = [
  { name: 'Домашняя кухня', pastry: 'Булочка', key: 'bun', need: 0 },
  { name: 'Хлебная лавка', pastry: 'Батон', key: 'p_baton', need: 2_000 },
  { name: 'Пекарня у дома', pastry: 'Крендель', key: 'p_pretzel', need: 25_000 },
  { name: 'Французская пекарня', pastry: 'Круассан', key: 'p_croissant', need: 300_000 },
  { name: 'Пончиковая', pastry: 'Пончик', key: 'p_donut', need: 4_000_000 },
  { name: 'Кондитерская', pastry: 'Капкейк', key: 'p_cupcake', need: 60_000_000 },
  { name: 'Семейная пекарня', pastry: 'Пирог', key: 'p_pie', need: 1_000_000_000 },
  { name: 'Кондитерский дом', pastry: 'Торт', key: 'p_cake', need: 20_000_000_000 },
  { name: 'Свадебный салон', pastry: 'Свадебный торт', key: 'p_wedding', need: 500_000_000_000 },
  { name: 'Королевская пекарня', pastry: 'Королевский торт', key: 'p_royal', need: 15_000_000_000_000 },
];

/** Каждый уровень пекарни навсегда добавляет столько к доходу. */
export const LEVEL_BONUS = 0.1;
/** Подарок за новый уровень = доход за столько секунд. */
export const LEVEL_GIFT_SECONDS = 300;

// Редкие находки из золотой булочки: каждая навсегда добавляет к доходу
export type Rarity = 'common' | 'rare' | 'legend';

export interface FindDef {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  /** доля к доходу: 0.02 = +2% */
  bonus: number;
}

export const FINDS: FindDef[] = [
  { id: 'cookie', name: 'Овсяное печенье', icon: '🍪', rarity: 'common', bonus: 0.02 },
  { id: 'pancakes', name: 'Блинчики', icon: '🥞', rarity: 'common', bonus: 0.02 },
  { id: 'waffle', name: 'Вафли', icon: '🧇', rarity: 'common', bonus: 0.02 },
  { id: 'toast', name: 'Тостовый хлеб', icon: '🍞', rarity: 'common', bonus: 0.02 },
  { id: 'baguette', name: 'Багет', icon: '🥖', rarity: 'common', bonus: 0.02 },
  { id: 'fortune', name: 'Печенье с предсказанием', icon: '🥠', rarity: 'common', bonus: 0.02 },
  { id: 'bagel', name: 'Бейгл', icon: '🥯', rarity: 'rare', bonus: 0.04 },
  { id: 'cheesecake', name: 'Чизкейк', icon: '🍰', rarity: 'rare', bonus: 0.04 },
  { id: 'creme', name: 'Крем-брюле', icon: '🍮', rarity: 'rare', bonus: 0.04 },
  { id: 'mooncake', name: 'Лунный пряник', icon: '🥮', rarity: 'rare', bonus: 0.04 },
  { id: 'birthday', name: 'Праздничный торт', icon: '🎂', rarity: 'legend', bonus: 0.08 },
  { id: 'honey', name: 'Медовик', icon: '🍯', rarity: 'legend', bonus: 0.08 },
];

export const RARITY: Record<Rarity, { name: string; weight: number; color: string }> = {
  common: { name: 'обычная', weight: 60, color: '#4f8fd6' },
  rare: { name: 'редкая', weight: 30, color: '#9b59d0' },
  legend: { name: 'легендарная', weight: 10, color: '#e09a00' },
};

/** Шанс, что золотая булочка принесёт находку (пока коллекция не собрана). */
export const FIND_CHANCE = 0.25;

export const COST_GROWTH = 1.15;
/** На каждой отметке доход этого улучшения удваивается. */
export const MILESTONES = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500];

export const TAP_BASE_COST = 30;
export const TAP_COST_GROWTH = 4.5;
/** Тап дополнительно даёт эту долю от дохода в секунду, чтобы тапать имело смысл и позже. */
export const TAP_RATE_SHARE = 0.03;

export const BOOST_SECONDS = 120;
export const OFFLINE_MAX_SECONDS = 2 * 60 * 60;
export const OFFLINE_SHARE = 0.5;
export const OFFLINE_MIN_SECONDS = 60;

// Золотая булочка
export const GOLDEN_FIRST_SECONDS = 35;
export const GOLDEN_MIN_SECONDS = 60;
export const GOLDEN_MAX_SECONDS = 120;
export const GOLDEN_LIFETIME_SECONDS = 9;
/** Мешок булок = доход за столько секунд (или столько тапов, если доход ещё маленький). */
export const GOLDEN_COINS_SECONDS = 90;
export const GOLDEN_COINS_TAPS = 25;
export const GOLDEN_FRENZY_CHANCE = 0.4;
export const FRENZY_MULT = 7;
export const FRENZY_SECONDS = 15;

export interface SaveData {
  v: number;
  coins: number;
  totalEarned: number;
  tapLevel: number;
  owned: Record<string, number>;
  lastTime: number;
  boostUntil: number;
  muted: boolean;
  taps: number;
  /** сколько золотых булочек поймано */
  golden: number;
  /** id найденных редких находок */
  finds: string[];
  /** сколько находок игрок уже видел в коллекции (для красной точки) */
  seenFinds: number;
  /** последний уровень пекарни, о котором игрок узнал (для окна «Новый уровень!») */
  level: number;
  /** активное задание (проверяется в quests.ts) */
  quest: Quest | null;
  questsDone: number;
}

export function newSave(): SaveData {
  return {
    v: 1,
    coins: 0,
    totalEarned: 0,
    tapLevel: 0,
    owned: {},
    lastTime: Date.now(),
    boostUntil: 0,
    muted: false,
    taps: 0,
    golden: 0,
    level: 1,
    finds: [],
    seenFinds: 0,
    quest: null,
    questsDone: 0,
  };
}

/** Чинит старые или битые сохранения: недостающие поля берутся из нового. */
export function normalizeSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const base = newSave();
  const r = raw as Partial<SaveData>;
  const num = (x: unknown, d: number) => (typeof x === 'number' && isFinite(x) ? x : d);
  const owned: Record<string, number> = {};
  if (r.owned && typeof r.owned === 'object') {
    for (const [k, v] of Object.entries(r.owned)) owned[k] = Math.max(0, Math.floor(num(v, 0)));
  }
  return {
    v: 1,
    coins: Math.max(0, num(r.coins, 0)),
    totalEarned: Math.max(0, num(r.totalEarned, 0)),
    tapLevel: Math.max(0, Math.floor(num(r.tapLevel, 0))),
    owned,
    lastTime: num(r.lastTime, base.lastTime),
    boostUntil: num(r.boostUntil, 0),
    muted: !!r.muted,
    taps: Math.max(0, Math.floor(num(r.taps, 0))),
    golden: Math.max(0, Math.floor(num(r.golden, 0))),
    finds: Array.isArray(r.finds)
      ? [...new Set(r.finds.filter((id): id is string => typeof id === 'string' && FINDS.some((f) => f.id === id)))]
      : [],
    seenFinds: Math.max(0, Math.floor(num(r.seenFinds, 0))),
    level: Math.min(LEVELS.length, Math.max(1, Math.floor(num(r.level, 1)))),
    quest: (r.quest as Quest | undefined) ?? null,
    questsDone: Math.max(0, Math.floor(num(r.questsDone, 0))),
  };
}

export function milestoneMult(n: number): number {
  let m = 1;
  for (const t of MILESTONES) if (n >= t) m *= 2;
  return m;
}

export function milestoneRange(n: number): { prev: number; next: number | null } {
  let prev = 0;
  for (const t of MILESTONES) {
    if (n < t) return { prev, next: t };
    prev = t;
  }
  return { prev, next: null };
}

export class GameState {
  data: SaveData;
  /** Тап-лихорадка (не сохраняется: длится секунды) */
  frenzyUntil = 0;
  constructor(data: SaveData) {
    this.data = data;
  }

  owned(id: string): number {
    return this.data.owned[id] ?? 0;
  }

  producerRate(def: ProducerDef): number {
    const n = this.owned(def.id);
    return def.baseRate * n * milestoneMult(n) * this.levelMult() * this.collectMult();
  }

  /** Уровень пекарни (с 1) по всем испечённым булкам. */
  level(): number {
    let l = 1;
    for (let i = 0; i < LEVELS.length; i++) if (this.data.totalEarned >= LEVELS[i].need) l = i + 1;
    return l;
  }

  /** Бонус к доходу от найденных редкостей. */
  collectMult(): number {
    let b = 0;
    for (const f of FINDS) if (this.data.finds.includes(f.id)) b += f.bonus;
    return 1 + b;
  }

  /**
   * Выбрать новую находку (r — случайное число 0..1). Редкость выбирается по весам
   * среди ещё не найденных, повторов не бывает. null — коллекция собрана.
   */
  pickFind(r: number, r2: number = r): FindDef | null {
    const missing = FINDS.filter((f) => !this.data.finds.includes(f.id));
    if (!missing.length) return null;
    const rarities = (['common', 'rare', 'legend'] as Rarity[]).filter((k) => missing.some((f) => f.rarity === k));
    const total = rarities.reduce((a, k) => a + RARITY[k].weight, 0);
    let x = r * total;
    let pick: Rarity = rarities[rarities.length - 1];
    for (const k of rarities) {
      if (x < RARITY[k].weight) {
        pick = k;
        break;
      }
      x -= RARITY[k].weight;
    }
    const pool = missing.filter((f) => f.rarity === pick);
    return pool[Math.min(pool.length - 1, Math.floor(r2 * pool.length))];
  }

  levelMult(): number {
    return 1 + LEVEL_BONUS * (this.level() - 1);
  }

  /** Прогресс до следующего уровня: p от 0 до 1, left — сколько ещё напечь. */
  levelProgress(): { level: number; p: number; left: number; max: boolean } {
    const l = this.level();
    if (l >= LEVELS.length) return { level: l, p: 1, left: 0, max: true };
    const from = LEVELS[l - 1].need;
    const to = LEVELS[l].need;
    const t = this.data.totalEarned;
    return { level: l, p: Math.min(1, Math.max(0, (t - from) / (to - from))), left: Math.max(0, to - t), max: false };
  }

  levelGift(now: number): number {
    return Math.max(this.baseRate() * this.mult(now) * LEVEL_GIFT_SECONDS, LEVELS[Math.min(this.level(), LEVELS.length) - 1].need * 0.1, 50);
  }

  /** На сколько вырастет доход в секунду, если купить ещё count штук (с учётом удвоений). */
  producerGain(def: ProducerDef, count: number): number {
    const n = this.owned(def.id);
    const m = n + count;
    return (def.baseRate * m * milestoneMult(m) - def.baseRate * n * milestoneMult(n)) * this.levelMult() * this.collectMult();
  }

  /** На сколько вырастет сила тапа после следующего улучшения (без буста). */
  tapGain(): number {
    return Math.pow(2, this.data.tapLevel);
  }

  /** Доход в секунду без буста. */
  baseRate(): number {
    let r = 0;
    for (const p of PRODUCERS) r += this.producerRate(p);
    return r;
  }

  boostLeft(now: number): number {
    return Math.max(0, (this.data.boostUntil - now) / 1000);
  }

  mult(now: number): number {
    return this.boostLeft(now) > 0 ? 2 : 1;
  }

  rate(now: number): number {
    return this.baseRate() * this.mult(now);
  }

  tapPower(now: number): number {
    const base = Math.pow(2, this.data.tapLevel) + this.baseRate() * TAP_RATE_SHARE;
    return base * this.mult(now) * (this.frenzyLeft(now) > 0 ? FRENZY_MULT : 1);
  }

  frenzyLeft(now: number): number {
    return Math.max(0, (this.frenzyUntil - now) / 1000);
  }

  /** Награда «мешок булок» за золотую булочку. */
  goldenCoins(now: number): number {
    const byRate = this.baseRate() * this.mult(now) * GOLDEN_COINS_SECONDS;
    const byTaps = Math.pow(2, this.data.tapLevel) * GOLDEN_COINS_TAPS;
    return Math.max(byRate, byTaps, 30);
  }

  tapUpgradeCost(): number {
    return Math.ceil(TAP_BASE_COST * Math.pow(TAP_COST_GROWTH, this.data.tapLevel));
  }

  /** Стоимость покупки count штук подряд. */
  costOf(def: ProducerDef, count: number): number {
    const n = this.owned(def.id);
    const g = COST_GROWTH;
    const raw = (def.baseCost * Math.pow(g, n) * (Math.pow(g, count) - 1)) / (g - 1);
    // убираем погрешность дробей, чтобы 100.0000001 не округлилось до 101
    return Math.ceil(raw * (1 - 1e-12));
  }

  maxAffordable(def: ProducerDef): number {
    const n = this.owned(def.id);
    const g = COST_GROWTH;
    const c = this.data.coins;
    const k = Math.floor(Math.log((c * (g - 1)) / (def.baseCost * Math.pow(g, n)) + 1) / Math.log(g));
    return Math.max(0, k);
  }

  isUnlocked(index: number): boolean {
    if (index === 0) return true;
    const def = PRODUCERS[index];
    if (this.owned(def.id) > 0) return true;
    return this.owned(PRODUCERS[index - 1].id) > 0 || this.data.totalEarned >= def.baseCost * 0.5;
  }

  earn(amount: number) {
    this.data.coins += amount;
    this.data.totalEarned += amount;
  }

  /** Сколько булочек напекли, пока игрока не было. */
  offlineEarnings(now: number): { seconds: number; amount: number } {
    const seconds = Math.min(OFFLINE_MAX_SECONDS, Math.max(0, (now - this.data.lastTime) / 1000));
    if (seconds < OFFLINE_MIN_SECONDS) return { seconds: 0, amount: 0 };
    return { seconds, amount: this.baseRate() * seconds * OFFLINE_SHARE };
  }
}
