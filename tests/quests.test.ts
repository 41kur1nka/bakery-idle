// Проверка заданий: node --experimental-strip-types tests/quests.test.ts
import { GameState, PRODUCERS, newSave, normalizeSave } from '../src/state.ts';
import { claimQuest, questProgress, questText, ensureQuest, normalizeQuest, plural, roundNice, SCRIPTED } from '../src/quests.ts';

let failed = 0;
let passed = 0;
function check(cond: boolean, msg: string) {
  if (cond) passed++;
  else {
    failed++;
    if (failed < 30) console.log('ОШИБКА:', msg);
  }
}
const fmt = (n: number) => String(Math.round(n));

// 1. Склонения
check(plural(1, ['тап', 'тапа', 'тапов'], ['time', 'times']) === 'тап', '1 тап');
check(plural(3, ['тап', 'тапа', 'тапов'], ['time', 'times']) === 'тапа', '3 тапа');
check(plural(11, ['тап', 'тапа', 'тапов'], ['time', 'times']) === 'тапов', '11 тапов');
check(plural(21, ['тап', 'тапа', 'тапов'], ['time', 'times']) === 'тап', '21 тап');
check(plural(300, ['тап', 'тапа', 'тапов'], ['time', 'times']) === 'тапов', '300 тапов');
check(roundNice(1234) === 1200 && roundNice(87) === 87 && roundNice(0.37) > 0.36, 'округление целей');

// 2. Прохождение 300 заданий подряд: игрок честно выполняет каждое
const st = new GameState(newSave());
ensureQuest(st);
let lastReward = 0;
const seenTypes = new Set<string>();
for (let step = 0; step < 150; step++) {
  const q = st.data.quest!;
  const text = questText(q, fmt);
  seenTypes.add(q.type);
  check(text.length > 5 && !text.includes('undefined') && !text.includes('?'), `текст задания №${step}: «${text}»`);
  check(q.reward > 0 && isFinite(q.reward), `награда №${step}: ${q.reward}`);
  check(q.target > 0 && isFinite(q.target), `цель №${step}: ${q.target}`);
  const p0 = questProgress(q, st);
  check(!p0.done, `задание №${step} (${text}) не должно быть выполнено сразу`);

  // выполняем как игрок: покупаем/тапаем/копим
  switch (q.type) {
    case 'taps':
      st.data.taps += q.target;
      break;
    case 'earn':
      st.earn(q.target);
      break;
    case 'golden':
      st.data.golden += q.target;
      break;
    case 'tapLevel':
      st.data.tapLevel = q.target - 1;
      break;
    case 'buy': {
      const def = PRODUCERS.find((p) => p.id === q.pid)!;
      const need = q.target - st.owned(def.id);
      // задание должно быть по карману за разумное время (≤ 30 мин дохода или есть деньги)
      const cost = st.costOf(def, need);
      check(st.baseRate() === 0 || cost <= Math.max(st.baseRate() * 1800, st.data.coins) || step < SCRIPTED.length,
        `№${step}: «${text}» стоит ${cost}, доход ${st.baseRate()}/с`);
      st.data.owned[def.id] = q.target;
      break;
    }
    case 'rate': {
      // докупаем самое выгодное, пока доход не дорастёт
      let guard = 0;
      while (st.baseRate() < q.target && guard++ < 200000) {
        let best = PRODUCERS[0];
        for (let i = 0; i < PRODUCERS.length; i++) if (st.isUnlocked(i)) best = PRODUCERS[i];
        st.data.owned[best.id] = st.owned(best.id) + 1;
      }
      break;
    }
  }
  const p1 = questProgress(q, st);
  check(p1.done && p1.cur === p1.target, `№${step}: после выполнения прогресс ${p1.cur}/${p1.target}`);

  // получение награды — как в игре
  const prevN = q.n;
  // игрок заранее купил то, что будет в следующем обучающем задании — оно должно пропуститься
  if (step === 2) st.data.owned.apprentice = 5;
  check(claimQuest(st) === q.reward, `№${step}: награда выдана`);
  check(st.data.quest!.n > prevN, `№${step}: номер растёт ${prevN} → ${st.data.quest!.n}`);
  check(JSON.stringify(st.data.quest) !== JSON.stringify(q), `№${step}: задание не повторяется`);
  if (step > SCRIPTED.length) check(q.reward >= lastReward * 0.2, `награда не падает резко: ${lastReward} → ${q.reward}`);
  lastReward = q.reward;
}
check(seenTypes.size === 6, `встречаются все виды заданий: ${[...seenTypes].join(', ')}`);

// 3. Сохранения
const saved = JSON.parse(JSON.stringify(st.data));
const restored = new GameState(normalizeSave(saved)!);
ensureQuest(restored);
check(JSON.stringify(restored.data.quest) === JSON.stringify(st.data.quest), 'задание переживает сохранение');
check(normalizeQuest({ type: 'buy', pid: 'nope', target: 1, base: 0, reward: 1 }) === null, 'битое задание отбрасывается');
const old = new GameState(normalizeSave({ coins: 100, owned: { apprentice: 3 } })!);
ensureQuest(old);
check(!!old.data.quest && !questProgress(old.data.quest, old).done, 'старому сохранению выдаётся невыполненное задание');

console.log(`\nПроверок: ${passed + failed}, пройдено: ${passed}, ошибок: ${failed}`);
process.exit(failed ? 1 : 0);
