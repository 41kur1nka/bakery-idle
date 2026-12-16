// Звуки синтезируются на лету через WebAudio — никаких файлов, игра весит меньше.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let adPaused = false;
let windowBlurred = false;

function isSilent() {
  return adPaused || windowBlurred || document.hidden;
}

function syncAudioState() {
  if (!ctx) return;
  if (isSilent()) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
}

function ensure(): AudioContext | null {
  if (!ctx) {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended' && !isSilent()) ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
}

export function isMuted() {
  return muted;
}

/** Во время рекламы, при уходе со вкладки и потере фокуса звук обязан молчать. */
export function setAdPaused(p: boolean) {
  adPaused = p;
  syncAudioState();
}

document.addEventListener('visibilitychange', syncAudioState);
window.addEventListener('blur', () => {
  windowBlurred = true;
  syncAudioState();
});
window.addEventListener('focus', () => {
  windowBlurred = false;
  syncAudioState();
});

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  if (muted || isSilent()) return;
  const c = ensure();
  if (!c || !master) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  /** Мягкий «пуф» при тапе по булке. */
  tap() {
    const f = 320 + Math.random() * 80;
    tone(f, 0.09, 'sine', 0.35, f * 0.6);
  },
  buy() {
    tone(660, 0.08, 'triangle', 0.25);
    tone(990, 0.12, 'triangle', 0.22, undefined, 0.06);
  },
  milestone() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.22, undefined, i * 0.08));
  },
  goldenAppear() {
    tone(1318, 0.18, 'sine', 0.12);
    tone(1760, 0.25, 'sine', 0.1, undefined, 0.12);
  },
  golden() {
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, undefined, i * 0.06));
  },
  denied() {
    tone(180, 0.12, 'square', 0.08, 140);
  },
  click() {
    tone(500, 0.05, 'sine', 0.15);
  },
  /** Разблокировать звук по первому касанию (требование браузеров). */
  unlock() {
    ensure();
  },
};
