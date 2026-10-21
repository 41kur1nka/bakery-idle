const SUFFIXES = ['', ' тыс', ' млн', ' млрд', ' трлн', ' квдр', ' квнт', ' скст', ' сптл', ' октл', ' нонл', ' децл'];

/** «12.0» → «12», «1.50» → «1,5» */
function trim(s: string): string {
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('.', ',');
}

/** Короткая запись числа по-русски: 1 234 → «1,23 тыс». */
export function fmt(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10 && n % 1 !== 0) return trim(n.toFixed(1));
  if (n < 1000) return String(Math.floor(n));

  // дальше дециллиона — научная запись: 1,85e40
  if (n >= Math.pow(1000, SUFFIXES.length)) {
    const e = Math.floor(Math.log10(n));
    return trim((Math.floor((n / Math.pow(10, e)) * 100) / 100).toFixed(2)) + 'e' + e;
  }
  let i = 0;
  let v = n;
  while (v >= 1000 && i < SUFFIXES.length - 1) {
    v /= 1000;
    i++;
  }
  const digits = v < 10 ? 2 : v < 100 ? 1 : 0;
  // округляем вниз, чтобы не показывать денег больше, чем есть
  const p = Math.pow(10, digits);
  const rounded = Math.floor(v * p) / p;
  return trim(rounded.toFixed(digits)) + SUFFIXES[i];
}

/** 125 → «2:05» */
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

/** Длительность отсутствия: «1 ч 20 мин», «35 мин». */
export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return m % 60 ? `${h} ч ${m % 60} мин` : `${h} ч`;
  return `${Math.max(1, m)} мин`;
}
