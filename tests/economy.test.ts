// Проверка экономики: node --experimental-strip-types tests/economy.test.ts
import { fmt } from '../src/format.ts';
import {
  GameState, PRODUCERS, COST_GROWTH, MILESTONES, OFFLINE_MAX_SECONDS, OFFLINE_SHARE,
  milestoneMult, newSave, normalizeSave, FRENZY_MULT, GOLDEN_COINS_SECONDS, LEVELS, LEVEL_BONUS, FINDS,
} from '../src/state.ts';

let failed = 0;
let passed = 0;
function check(cond: boolean, msg: string) {
  if (cond) passed++;
  else {
    failed++;
    console.log('ОШИБКА:', msg);
  }
}
const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9);

// 1. Каждое улучшение: доход растёт ровно на обещанную прибавку, цена списывается правильно
for (const def of PRODUCERS) {
  const s = new GameState(newSave());
  s.data.coins = 1e30;
  for (let i = 0; i < 520; i++) {
    const n = s.owned(def.id);
    const before = s.baseRate();
    const gain = s.producerGain(def, 1);
    const expectedCost = Math.ceil(def.baseCost * Math.pow(COST_GROWTH, n));
    const cost = s.costOf(def, 1);
    check(near(cost, expectedCost) || (cost < 1e15 && cost === Math.ceil(def.baseCost * Math.pow(COST_GROWTH, n) * (1 - 1e-12))), `${def.name}: цена №${n + 1} = ${cost}, ожидалось ${expectedCost}`);
    // покупка — как в игре
    s.data.coins -= cost;
    s.data.owned[def.id] = n + 1;
    check(near(s.baseRate() - before, gain), `${def.name}: прибавка №${n + 1} показана ${gain}, реально ${s.baseRate() - before}`);
    check(near(s.producerRate(def), def.baseRate * (n + 1) * milestoneMult(n + 1)), `${def.name}: доход при ${n + 1} шт.`);
  }
}

// 2. Удвоения на отметках
for (const t of MILESTONES) {
  check(milestoneMult(t) === 2 * milestoneMult(t - 1), `удвоение на ${t}`);
}

// 3. Покупка пачкой ×10 стоит столько же, сколько 10 покупок по одной
for (const def of PRODUCERS) {
  const s = new GameState(newSave());
  s.data.owned[def.id] = 7;
  const bulk = s.costOf(def, 10);
  let sum = 0;
  for (let k = 0; k < 10; k++) sum += def.baseCost * Math.pow(COST_GROWTH, 7 + k);
  check(Math.abs(bulk - sum) <= 10, `${def.name}: цена ×10 ${bulk} против ${sum}`);
  check(near(s.producerGain(def, 10), def.baseRate * (17 * milestoneMult(17) - 7 * milestoneMult(7))), `${def.name}: прибавка ×10`);
}

// 4. MAX покупает максимум, на что хватает денег
for (const def of PRODUCERS) {
  for (const coins of [0, def.baseCost - 1, def.baseCost, def.baseCost * 50, def.baseCost * 1e4]) {
    const s = new GameState(newSave());
    s.data.owned[def.id] = 3;
    s.data.coins = coins;
    const k = s.maxAffordable(def);
    check(k === 0 || s.costOf(def, k) <= coins, `${def.name}: MAX=${k} не по карману при ${coins}`);
    check(s.costOf(def, k + 1) > coins, `${def.name}: MAX=${k} мог бы купить больше при ${coins}`);
  }
}

// 5. Улучшение тапа
{
  const s = new GameState(newSave());
  for (let lvl = 0; lvl < 20; lvl++) {
    const before = s.tapPower(0);
    const gain = s.tapGain();
    s.data.tapLevel++;
    check(near(s.tapPower(0) - before, gain), `тап ур.${lvl + 1}: прибавка ${gain}, реально ${s.tapPower(0) - before}`);
  }
}

// 6. Буст ×2
{
  const s = new GameState(newSave());
  s.data.owned.oven = 5;
  const now = 1_000_000;
  s.data.boostUntil = now + 60_000;
  check(near(s.rate(now), s.baseRate() * 2), 'буст удваивает доход');
  check(near(s.rate(now + 61_000), s.baseRate()), 'буст заканчивается');
}

// 7. Офлайн-доход
{
  const s = new GameState(newSave());
  s.data.owned.oven = 10;
  const now = 10_000_000_000;
  s.data.lastTime = now - 30_000;
  check(s.offlineEarnings(now).amount === 0, 'меньше минуты — без офлайн-дохода');
  s.data.lastTime = now - 3600_000;
  check(near(s.offlineEarnings(now).amount, s.baseRate() * 3600 * OFFLINE_SHARE), 'час офлайна');
  s.data.lastTime = now - 10 * 3600_000;
  check(near(s.offlineEarnings(now).amount, s.baseRate() * OFFLINE_MAX_SECONDS * OFFLINE_SHARE), 'офлайн ограничен 2 часами');
}

// 8. Открытие улучшений по очереди
{
  const s = new GameState(newSave());
  check(s.isUnlocked(0) && !s.isUnlocked(1), 'в начале открыт только ученик');
  s.data.owned.apprentice = 1;
  check(s.isUnlocked(1) && !s.isUnlocked(2), 'ученик открывает печь');
}

// 9. Золотая булочка и тап-лихорадка
{
  const s = new GameState(newSave());
  const now = 5_000_000;
  check(s.goldenCoins(now) >= 30, 'мешок булок в начале игры не пустой');
  s.data.owned.oven = 20;
  check(near(s.goldenCoins(now), s.baseRate() * GOLDEN_COINS_SECONDS), 'мешок = доход за 90 сек');
  s.data.boostUntil = now + 10_000;
  check(near(s.goldenCoins(now), s.baseRate() * 2 * GOLDEN_COINS_SECONDS), 'мешок учитывает буст');
  const t0 = s.tapPower(now);
  s.frenzyUntil = now + 15_000;
  check(near(s.tapPower(now), t0 * FRENZY_MULT), 'лихорадка умножает тап');
  check(near(s.tapPower(now + 16_000), s.tapPower(now + 16_000)), 'лихорадка');
  s.data.boostUntil = 0;
  check(s.frenzyLeft(now + 16_000) === 0 && near(s.tapPower(now + 16_000), t0 / 2), 'лихорадка заканчивается');
  const raw = { ...newSave(), golden: 5 };
  check(normalizeSave(raw)!.golden === 5 && normalizeSave({ coins: 1 })!.golden === 0, 'счётчик золотых булок сохраняется');
}

// 10. Уровни пекарни
{
  const s = new GameState(newSave());
  check(s.level() === 1 && s.levelMult() === 1, 'в начале уровень 1 без бонуса');
  for (let i = 1; i < LEVELS.length; i++) check(LEVELS[i].need > LEVELS[i - 1].need * 5, `порог уровня ${i + 1} заметно выше предыдущего`);
  s.data.owned.oven = 10;
  const r1 = s.baseRate();
  s.data.totalEarned = LEVELS[2].need - 1;
  check(s.level() === 2, 'чуть меньше порога — уровень 2');
  s.data.totalEarned = LEVELS[2].need;
  check(s.level() === 3, 'ровно порог — уровень 3');
  check(near(s.baseRate(), r1 * (1 + 2 * LEVEL_BONUS)), 'уровень 3 даёт +20% дохода');
  const def = PRODUCERS[1];
  const before = s.baseRate();
  const gain = s.producerGain(def, 1);
  s.data.owned.oven++;
  check(near(s.baseRate() - before, gain), 'прибавка на кнопке учитывает бонус уровня');
  const pr = s.levelProgress();
  check(pr.p === 0 && pr.left === LEVELS[3].need - LEVELS[2].need, 'прогресс до следующего уровня');
  s.data.totalEarned = 1e30;
  check(s.level() === LEVELS.length && s.levelProgress().max, 'максимальный уровень');
  check(s.levelGift(0) > 0, 'подарок за уровень');
  check(normalizeSave({ level: 99 })!.level === LEVELS.length && normalizeSave({})!.level === 1, 'уровень в сохранении');
}

// 11. Запись чисел: не длиннее ~10 символов на любом этапе игры
for (let e = 0; e < 60; e++) {
  for (const m of [1, 1.234, 9.999]) {
    const v = m * Math.pow(10, e);
    const t = fmt(v);
    check(t.length <= 10, `запись ${v} = «${t}» слишком длинная`);
  }
}
check(fmt(1234) === '1,23 тыс' && fmt(12000) === '12 тыс' && fmt(1.5e33) === '1,5 децл', 'примеры записи чисел');

// 12. Коллекция редких находок
{
  const s = new GameState(newSave());
  s.data.owned.oven = 10;
  const r0 = s.baseRate();
  check(s.collectMult() === 1, 'без находок нет бонуса');
  const seen = new Set<string>();
  for (let i = 0; i < FINDS.length; i++) {
    const f = s.pickFind(Math.random(), Math.random())!;
    check(!!f && !s.data.finds.includes(f.id), `находка №${i + 1} новая`);
    s.data.finds.push(f.id);
    seen.add(f.id);
  }
  check(seen.size === FINDS.length && s.pickFind(0.5) === null, 'все 12 находок без повторов, потом null');
  check(near(s.collectMult(), 1.44) && near(s.baseRate(), r0 * 1.44), 'вся коллекция даёт +44%');
  const gain = s.producerGain(PRODUCERS[1], 1);
  const before = s.baseRate();
  s.data.owned.oven++;
  check(near(s.baseRate() - before, gain), 'прибавка на кнопке учитывает коллекцию');
  // частоты редкостей примерно по весам
  const cnt: Record<string, number> = { common: 0, rare: 0, legend: 0 };
  const fresh = new GameState(newSave());
  for (let i = 0; i < 10000; i++) cnt[fresh.pickFind(Math.random(), Math.random())!.rarity]++;
  check(cnt.common > 5500 && cnt.common < 6500 && cnt.legend > 700 && cnt.legend < 1300, `редкости по весам: ${JSON.stringify(cnt)}`);
  const ns = normalizeSave({ finds: ['bagel', 'bagel', 'nope', 5] })!;
  check(ns.finds.length === 1 && ns.finds[0] === 'bagel', 'находки в сохранении чистятся');
}

// 13. Битые сохранения не ломают игру
check(normalizeSave(null) === null, 'пустое сохранение');
const fixed = normalizeSave({ coins: 'abc', owned: { oven: -5, baker: 2.7 } })!;
check(fixed.coins === 0 && fixed.owned.oven === 0 && fixed.owned.baker === 2, 'починка битого сохранения');

console.log(`\nПроверок: ${passed + failed}, пройдено: ${passed}, ошибок: ${failed}`);
process.exit(failed ? 1 : 0);
