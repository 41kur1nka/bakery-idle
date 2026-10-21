// Задания: всегда одно активное. Первые задания — обучение, дальше подстраиваются под прогресс.
import { GameState, PRODUCERS, type SaveData } from './state.ts';

export type QuestType = 'taps' | 'buy' | 'earn' | 'tapLevel' | 'golden' | 'rate';

export interface Quest {
  type: QuestType;
  target: number;
  /** id улучшения для заданий «купи» */
  pid?: string;
  /** значение счётчика в момент выдачи (для «сделай N тапов», «напеки N» и т.п.) */
  base: number;
  reward: number;
  /** порядковый номер задания (следующее = n + 1) */
  n: number;
}

/** Сколько секунд дохода даёт награда за задание. */
export const QUEST_REWARD_SECONDS = 150;

interface Scripted {
  type: QuestType;
  target: number;
  pid?: string;
  reward: number;
}

/** Обучение: ведёт по всем механикам по очереди. */
export const SCRIPTED: Scripted[] = [
  { type: 'taps', target: 20, reward: 25 },
  { type: 'buy', pid: 'apprentice', target: 1, reward: 20 },
  { type: 'tapLevel', target: 2, reward: 40 },
  { type: 'buy', pid: 'apprentice', target: 5, reward: 60 },
  { type: 'buy', pid: 'oven', target: 1, reward: 100 },
  { type: 'earn', target: 500, reward: 150 },
  { type: 'golden', target: 1, reward: 200 },
  { type: 'buy', pid: 'apprentice', target: 10, reward: 250 },
  { type: 'buy', pid: 'oven', target: 5, reward: 400 },
  { type: 'tapLevel', target: 4, reward: 500 },
  { type: 'buy', pid: 'baker', target: 1, reward: 800 },
  { type: 'rate', target: 50, reward: 1_000 },
  { type: 'taps', target: 300, reward: 1_500 },
  { type: 'buy', pid: 'oven', target: 10, reward: 2_500 },
  { type: 'buy', pid: 'kiosk', target: 1, reward: 5_000 },
];

/** 1234 → 1200, 0.37 → 0.37: две значащие цифры, чтобы цели выглядели аккуратно. */
export function roundNice(x: number): number {
  if (x <= 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
}

/** Текущее значение счётчика, от которого считается прогресс задания. */
function counter(type: QuestType, st: GameState, pid?: string): number {
  const d = st.data;
  switch (type) {
    case 'taps':
      return d.taps;
    case 'earn':
      return d.totalEarned;
    case 'golden':
      return d.golden;
    case 'buy':
      return pid ? st.owned(pid) : 0;
    case 'tapLevel':
      return d.tapLevel + 1; // в интерфейсе уровень показывается с единицы
    case 'rate':
      return st.baseRate();
  }
}

/** Для этих заданий прогресс считается с момента выдачи, для остальных — абсолютное значение. */
const RELATIVE: QuestType[] = ['taps', 'earn', 'golden'];

export function makeQuest(n: number, st: GameState): Quest {
  const rate = st.baseRate();
  const byRate = rate * QUEST_REWARD_SECONDS;

  let q: Scripted;
  if (n < SCRIPTED.length) {
    q = SCRIPTED[n];
  } else {
    q = proceduralQuest(n, st);
  }
  const reward = roundNice(Math.max(q.reward, byRate, 30));
  const base = RELATIVE.includes(q.type) ? counter(q.type, st, q.pid) : 0;
  const quest: Quest = { type: q.type, target: q.target, base, reward, n };
  if (q.pid) quest.pid = q.pid;

  // Если цель уже достигнута (например, игрок купил больше заранее) — берём следующую
  if (!RELATIVE.includes(q.type) && counter(q.type, st, q.pid) >= q.target && n < 500) {
    return makeQuest(n + 1, st);
  }
  return quest;
}

function proceduralQuest(n: number, st: GameState): Scripted {
  const rate = st.baseRate();
  const kind = n % 5;
  if (kind === 0 || rate <= 0) {
    // купить ещё 5 штук самого «дорогого» улучшения, на которое хватит ~15 минут дохода
    const budget = Math.max(rate * 900, st.data.coins);
    let pick = PRODUCERS[0];
    for (let i = 0; i < PRODUCERS.length; i++) {
      const p = PRODUCERS[i];
      if (!st.isUnlocked(i)) break;
      if (st.costOf(p, 5) <= budget) pick = p;
    }
    return { type: 'buy', pid: pick.id, target: st.owned(pick.id) + 5, reward: 0 };
  }
  if (kind === 1) return { type: 'earn', target: roundNice(Math.max(1000, rate * 240)), reward: 0 };
  if (kind === 2) return { type: 'taps', target: Math.min(500, 150 + 50 * Math.floor(n / 10)), reward: 0 };
  if (kind === 3) return { type: 'golden', target: n > 40 ? 2 : 1, reward: 0 };
  return { type: 'rate', target: roundNice(rate * 1.3), reward: 0 };
}

export function questProgress(q: Quest, st: GameState): { cur: number; target: number; done: boolean } {
  const raw = counter(q.type, st, q.pid);
  const cur = RELATIVE.includes(q.type) ? raw - q.base : raw;
  return { cur: Math.min(cur, q.target), target: q.target, done: cur >= q.target };
}

/** Русское множественное число: plural(5, ['тап', 'тапа', 'тапов']) → «тапов» */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(Math.floor(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

export function questText(q: Quest, fmt: (n: number) => string): string {
  switch (q.type) {
    case 'taps':
      return `Сделай ${q.target} ${plural(q.target, ['тап', 'тапа', 'тапов'])} по булке`;
    case 'buy': {
      const p = PRODUCERS.find((x) => x.id === q.pid);
      return q.target === 1 ? `Купи: ${p?.name ?? '?'}` : `${p?.name ?? '?'}: собери ${q.target} шт.`;
    }
    case 'earn':
      return `Напеки ${fmt(q.target)} булок`;
    case 'tapLevel':
      return `Прокачай «Сильные руки» до ур. ${q.target}`;
    case 'golden':
      return q.target === 1 ? 'Поймай золотую булочку' : `Поймай ${q.target} золотые булочки`;
    case 'rate':
      return `Доведи доход до ${fmt(q.target)} в сек`;
  }
}

/** Проверка сохранённого задания: битое — выбрасываем, игра выдаст новое. */
export function normalizeQuest(raw: unknown): Quest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Quest>;
  const types: QuestType[] = ['taps', 'buy', 'earn', 'tapLevel', 'golden', 'rate'];
  if (!r.type || !types.includes(r.type)) return null;
  const ok = (x: unknown) => typeof x === 'number' && isFinite(x) && x >= 0;
  if (!ok(r.target) || !ok(r.base) || !ok(r.reward)) return null;
  if (r.type === 'buy' && !PRODUCERS.some((p) => p.id === r.pid)) return null;
  const q: Quest = { type: r.type, target: r.target!, base: r.base!, reward: r.reward!, n: ok(r.n) ? Math.floor(r.n!) : 0 };
  if (r.pid) q.pid = r.pid;
  return q;
}

/** Засчитать выполненное задание и выдать следующее. Возвращает награду. */
export function claimQuest(st: GameState): number {
  const q = st.data.quest;
  if (!q || !questProgress(q, st).done) return 0;
  st.earn(q.reward);
  st.data.questsDone++;
  st.data.quest = makeQuest(q.n + 1, st);
  return q.reward;
}

/** Выдаёт задание, если его нет (новая игра или старое сохранение). */
export function ensureQuest(st: GameState) {
  const d: SaveData = st.data;
  d.quest = normalizeQuest(d.quest) ?? makeQuest(d.questsDone, st);
}
