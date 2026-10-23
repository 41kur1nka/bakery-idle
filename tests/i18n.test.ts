// Проверка переводов: node --experimental-strip-types tests/i18n.test.ts
// В Node нет document — подменяем минимально, чтобы работал setLang.
(globalThis as unknown as { document: unknown }).document = { documentElement: {}, title: '' };

import { setLang, getLang, t, dictKeys, plural } from '../src/i18n.ts';
import { fmt, fmtDuration } from '../src/format.ts';
import { GameState, PRODUCERS, LEVELS, FINDS, newSave } from '../src/state.ts';
import { makeQuest, questText } from '../src/quests.ts';

let failed = 0;
let passed = 0;
function check(cond: boolean, msg: string) {
  if (cond) passed++;
  else {
    failed++;
    if (failed < 40) console.log('ОШИБКА:', msg);
  }
}
const CYR = /[а-яА-ЯёЁ]/;

// 1. Оба словаря содержат одни и те же ключи
const ru = new Set(dictKeys('ru'));
const en = new Set(dictKeys('en'));
for (const k of ru) check(en.has(k), `нет английского перевода для «${k}»`);
for (const k of en) check(ru.has(k), `нет русского текста для «${k}»`);

// 2. У каждого улучшения, уровня, находки и редкости есть название на обоих языках
for (const l of ['ru', 'en'] as const) {
  setLang(l);
  const names = [
    ...PRODUCERS.map((p) => t(`p.${p.id}`)),
    ...LEVELS.flatMap((L) => [t(`l.${L.key}`), t(`pa.${L.key}`)]),
    ...FINDS.map((f) => t(`f.${f.id}`)),
    ...['common', 'rare', 'legend'].map((r) => t(`r.${r}`)),
  ];
  for (const n of names) {
    check(!n.includes('.') || n.includes(' '), `${l}: нет названия «${n}»`);
    if (l === 'en') check(!CYR.test(n), `en: кириллица в «${n}»`);
  }
}

// 3. Выбор языка
setLang('en-US');
check(getLang() === 'en', 'en-US → en');
setLang('tr');
check(getLang() === 'en', 'турецкий → en');
for (const c of ['ru', 'be', 'kk', 'uk', 'uz']) {
  setLang(c);
  check(getLang() === 'ru', `${c} → ru`);
}
setLang(undefined);
check(getLang() === 'en', 'неизвестный язык → en');

// 4. Числа и время по-английски
setLang('en');
check(fmt(1234) === '1.23K' && fmt(12000) === '12K' && fmt(2.5e6) === '2.5M' && fmt(1.5e33) === '1.5Dc', `запись чисел en: ${fmt(1234)} ${fmt(12000)} ${fmt(2.5e6)}`);
check(fmt(0.4) === '0.4', 'дробь en');
for (let e = 0; e < 60; e++) check(fmt(9.999 * Math.pow(10, e)).length <= 8, `en: длинная запись ${fmt(9.999 * Math.pow(10, e))}`);
check(fmtDuration(3600) === '1h' && fmtDuration(5400) === '1h 30m' && fmtDuration(300) === '5 min', `время en: ${fmtDuration(5400)}`);
check(plural(1, ['a', 'b', 'c'], ['time', 'times']) === 'time' && plural(5, ['a', 'b', 'c'], ['time', 'times']) === 'times', 'plural en');
setLang('ru');
check(fmt(1234) === '1,23 тыс' && fmtDuration(5400) === '1 ч 30 мин', 'русская запись не сломалась');

// 5. Тексты 100 заданий без кириллицы на английском и без «пустых» мест
setLang('en');
const st = new GameState(newSave());
st.data.owned = { apprentice: 50, oven: 30, baker: 20, kiosk: 10 };
for (let n = 0; n < 100; n++) {
  const q = makeQuest(n, st);
  const s = questText(q, fmt);
  check(!CYR.test(s) && !s.includes('{') && !s.includes('undefined'), `задание ${n}: «${s}»`);
}
check(questText({ type: 'taps', target: 1, base: 0, reward: 1, n: 0 }, fmt) === 'Tap the bun 1 time', 'en: 1 time');
check(questText({ type: 'golden', target: 3, base: 0, reward: 1, n: 0 }, fmt) === 'Catch 3 golden buns', 'en: golden buns');
setLang('ru');
check(questText({ type: 'golden', target: 5, base: 0, reward: 1, n: 0 }, fmt) === 'Поймай 5 золотых булочек', 'ru: 5 золотых булочек');

// 6. Все строки интерфейса без «дыр» в подстановках
for (const l of ['ru', 'en'] as const) {
  setLang(l);
  for (const k of dictKeys(l)) {
    const s = t(k, { n: 1, name: 'X', pastry: 'X', bonus: 1, a: 1, b: 2, c: 3, m: 1, s: 1, t: '0:10', d: '1h', icon: '🍞', rarity: 'r', need: '1', taps: 'x', buns: 'x', h: 1 });
    check(!s.includes('{'), `${l}: не подставлено в «${k}»: ${s}`);
    if (l === 'en') check(!CYR.test(s), `en: кириллица в «${k}»: ${s}`);
  }
}

console.log(`\nПроверок: ${passed + failed}, пройдено: ${passed}, ошибок: ${failed}`);
process.exit(failed ? 1 : 0);
