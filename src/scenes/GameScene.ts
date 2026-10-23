import Phaser from 'phaser';
import { fmt, fmtDuration, fmtTime } from '../format';
import {
  GameState, PRODUCERS, BOOST_SECONDS, milestoneRange,
  GOLDEN_FIRST_SECONDS, GOLDEN_MIN_SECONDS, GOLDEN_MAX_SECONDS, GOLDEN_LIFETIME_SECONDS,
  GOLDEN_FRENZY_CHANCE, FRENZY_MULT, FRENZY_SECONDS, LEVELS, LEVEL_BONUS,
  FINDS, RARITY, FIND_CHANCE, type FindDef,
} from '../state';
import { ensureQuest, questProgress, questText, claimQuest } from '../quests';
import { t, cap, producerName, levelName, pastryName, findName, rarityName, setLang, getLang } from '../i18n';
import { createTextures, createUiTextures, ensureBgTexture, ensurePastryTexture, ensureThumb, TEX_SCALE } from '../textures';
import { sfx, setAdPaused, setMuted } from '../audio';
import * as ya from '../platform';

// Все координаты — в «дизайн-пикселях» 720×1280. Реальный холст в RES раз больше
// (камера с зумом), чтобы текст и фигуры были чёткими на телефонах.
export const W = 720;
export let H = 1280;
export let RES = 1.5;
/** Булка нарисована в текстуре 570px и всегда показывается шириной ~380 дизайн-пикселей. */
const BUN_S = 1 / 1.5;
/** Текстуры золотой булки нарисованы в 1.5 раза крупнее экранного размера. */
const RES_TEX = 1.5;

/** Разрешение холста под реальный экран: на слабых телефонах меньше пикселей — выше FPS. */
export function setRenderScale(r: number) {
  RES = Math.max(1, Math.min(1.5, Math.round(r * 4) / 4));
}

const FONT = 'Rubik, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

// Раскладка подстраивается под вытянутые экраны: лишняя высота делится между булкой и магазином
let HEADER_SHIFT = 0;
let BUN_Y = 395;
let BOOST_Y = 635;
let PANEL_TOP = 695;
let LIST_TOP = 790;
let LIST_BOTTOM = 1270;

export function setDesignHeight(h: number) {
  H = h;
  const e = h - 1280;
  HEADER_SHIFT = Math.round(e * 0.12);
  BUN_Y = 395 + Math.round(e * 0.3);
  BOOST_Y = 635 + Math.round(e * 0.42);
  PANEL_TOP = 695 + Math.round(e * 0.46);
  LIST_TOP = PANEL_TOP + 95;
  LIST_BOTTOM = h - 10;
}
const ROW_H = 108;
const ROW_STEP = 120;
const BTN_X = 480;
const BTN_W = 200;

const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;

type BuyMode = 1 | 10 | 'max';

interface Row {
  c: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  info: Phaser.GameObjects.Text;
  barBg: Phaser.GameObjects.Image;
  barFill: Phaser.GameObjects.Image;
  barLabel: Phaser.GameObjects.Text;
  btn: Phaser.GameObjects.Image;
  btnTop: Phaser.GameObjects.Text;
  btnCost: Phaser.GameObjects.Text;
  btnIcon: Phaser.GameObjects.Image;
  /** -1 — улучшение тапа, иначе индекс в PRODUCERS */
  index: number;
  lastKey: string;
}

interface SceneData {
  state: GameState;
}

export class GameScene extends Phaser.Scene {
  private state!: GameState;

  private coinsText!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;
  private rateText!: Phaser.GameObjects.Text;
  private frenzyText!: Phaser.GameObjects.Text;
  private golden: Phaser.GameObjects.Container | null = null;
  private nextGoldenAt = Date.now() + GOLDEN_FIRST_SECONDS * 1000;
  private frenzyWasActive = false;
  private bgImage!: Phaser.GameObjects.Image;
  private bookDot!: Phaser.GameObjects.Arc;
  /** окно офлайн-дохода показывается раньше окна нового уровня */
  private started = false;
  private badge!: { ring: Phaser.GameObjects.Graphics; num: Phaser.GameObjects.Text; key: string };
  private quest!: {
    c: Phaser.GameObjects.Container;
    bg: Phaser.GameObjects.Image;
    title: Phaser.GameObjects.Text;
    right: Phaser.GameObjects.Text;
    barFill: Phaser.GameObjects.Image;
    barBg: Phaser.GameObjects.Image;
    key: string;
    doneShown: boolean;
    pulse: Phaser.Tweens.Tween | null;
  };
  private bun!: Phaser.GameObjects.Image;
  private rays!: Phaser.GameObjects.Image;
  private squish: Phaser.Tweens.Tween | null = null;
  private crumbs!: Phaser.GameObjects.Particles.ParticleEmitter;
  private boost!: Phaser.GameObjects.Container;
  private boostBg!: Phaser.GameObjects.Image;
  private boostText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private list!: Phaser.GameObjects.Container;
  private rows: Row[] = [];
  private modeBtns: { mode: BuyMode; g: Phaser.GameObjects.Image; t: Phaser.GameObjects.Text }[] = [];

  private buyMode: BuyMode = 1;
  private scrollY = 0;
  private scrollVel = 0;
  private maxScroll = 0;
  private drag: { startY: number; lastY: number; lastT: number; startScroll: number; moved: boolean } | null = null;

  private modal: Phaser.GameObjects.Container | null = null;
  private adPlaying = false;
  private platformPaused = false;
  private lastTick = Date.now();
  private lastAdAt = Date.now();
  private uiTimer = 0;
  private localSaveTimer = 0;
  private cloudSaveTimer = 0;
  private floatPool: Phaser.GameObjects.Text[] = [];
  private unlocked = new Set<number>();
  private boostWasActive = false;

  constructor() {
    super('game');
  }

  init(data: SceneData) {
    this.state = data.state;
  }

  create() {
    createTextures(this, W, H);
    createUiTextures(this, ROW_H);
    const cam = this.cameras.main;
    cam.setZoom(RES);
    cam.centerOn(W / 2, H / 2);

    this.input.addPointer(2); // тап несколькими пальцами
    setMuted(this.state.data.muted);

    // фон всегда на самом нижнем слое
    this.bgImage = this.add.image(0, 0, ensureBgTexture(this, this.state.data.level, W, H)).setOrigin(0).setDepth(-10);
    ensureQuest(this.state);
    this.buildHeader();
    this.buildQuest();
    this.buildBun();
    this.buildBoost();
    this.buildPanel();
    this.buildList();
    this.setupInput();
    this.setupLifecycle();

    PRODUCERS.forEach((_, i) => this.state.isUnlocked(i) && this.unlocked.add(i));
    this.refreshAll(true);
    this.cullRows();

    // Safari может начать рисовать текст до того, как шрифт догрузится, и цифры
    // выходят запасным шрифтом. Перерисовываем все надписи, когда шрифт готов.
    const redraw = () => this.redrawTexts();
    document.fonts?.ready.then(redraw).catch(() => {});
    document.fonts?.addEventListener?.('loadingdone', redraw);
    this.time.delayedCall(400, redraw);
    this.time.delayedCall(1500, redraw);
    const unfont = () => document.fonts?.removeEventListener?.('loadingdone', redraw);
    this.events.once('shutdown', unfont);
    this.events.once('destroy', unfont);

    // Игра готова к взаимодействию — сообщаем площадке
    document.getElementById('loader')?.remove();
    ya.gameReady();

    const off = this.state.offlineEarnings(Date.now());
    if (off.amount >= 1) this.showOfflinePopup(off.seconds, off.amount);
    else ya.gameplayStart();
    this.started = true;
  }

  // ---------------- построение интерфейса ----------------

  /**
   * Надпись. maxW — максимальная ширина в дизайн-пикселях: если текст длиннее,
   * шрифт автоматически уменьшается (большие числа, длинные названия).
   */
  private txt(
    x: number,
    y: number,
    s: string,
    size: number,
    color: string,
    extra: Phaser.Types.GameObjects.Text.TextStyle = {},
    maxW = 0,
  ) {
    const t = this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: '700', ...extra })
      .setResolution(RES);
    if (maxW > 0) {
      t.setData('maxW', maxW);
      t.setData('base', size);
      this.makeFit(t, size, maxW);
    }
    return t;
  }

  private makeFit(t: Phaser.GameObjects.Text, base: number, maxW: number) {
    const orig = t.setText.bind(t);
    const fit = () => {
      if (parseFloat(String(t.style.fontSize)) !== base) t.setFontSize(base);
      if (t.width > maxW) t.setFontSize(Math.max(8, Math.floor((base * maxW) / t.width)));
    };
    t.setText = ((v: string | string[]) => {
      const str = Array.isArray(v) ? v.join('\n') : v;
      if (str === t.text) return t; // тот же текст — не перерисовываем
      orig(v);
      fit();
      return t;
    }) as typeof t.setText;
    fit();
  }

  private buildHeader() {
    this.coinIcon = this.add.image(0, 92 + HEADER_SHIFT, 'bun_small').setScale(0.9);
    this.coinsText = this.txt(W / 2, 92 + HEADER_SHIFT, '0', 68, '#5a3215', { stroke: '#fff4e2', strokeThickness: 10 }, 378).setOrigin(0.5);
    this.rateText = this.txt(W / 2, 150 + HEADER_SHIFT, '', 28, '#7a4a25', {}, 600).setOrigin(0.5);
    this.frenzyText = this.txt(W / 2, 150 + HEADER_SHIFT, '', 30, '#ffffff', { stroke: '#d9480f', strokeThickness: 8 }, 600)
      .setOrigin(0.5)
      .setVisible(false);
    this.tweens.add({ targets: this.frenzyText, scale: { from: 1, to: 1.08 }, duration: 300, yoyo: true, repeat: -1 });

    // значок уровня пекарни с кольцом прогресса
    this.add.circle(60, 56, 34, 0xffffff, 0.55);
    const ring = this.add.graphics();
    const num = this.txt(60, 54, '', 30, '#5a3215').setOrigin(0.5);
    this.txt(60, 103, t('level'), 15, '#7a4a25', {}, 96).setOrigin(0.5);
    const badgeZone = this.add.zone(60, 62, 90, 100).setInteractive({ useHandCursor: true });
    badgeZone.on('pointerdown', () => this.showLevelInfo());
    this.badge = { ring, num, key: '' };

    // коллекция
    const bookBg = this.add.circle(582, 56, 30, 0xffffff, 0.55).setInteractive({ useHandCursor: true });
    this.txt(582, 56, '📖', 30, '#000').setOrigin(0.5);
    this.bookDot = this.add.circle(604, 34, 9, 0xe03131).setStrokeStyle(3, 0xffffff).setVisible(false);
    bookBg.on('pointerdown', () => this.showCollection());

    // настройки: звук и язык
    const gearBg = this.add.circle(660, 56, 34, 0xffffff, 0.55).setInteractive({ useHandCursor: true });
    this.txt(660, 56, '⚙️', 34, '#000').setOrigin(0.5);
    gearBg.on('pointerdown', () => this.showSettings());
  }

  // ---------------- настройки ----------------

  private showSettings(fade = true) {
    if (this.modal || this.adPlaying) return;
    if (fade) sfx.click();
    const { c, close, shade } = this.openPanel(380, 520);
    const reopen = () => {
      c.destroy();
      this.modal = null;
      this.showSettings(false);
    };
    shade.on('pointerdown', () => {
      sfx.click();
      close();
    });
    // панель перехватывает нажатия, чтобы они не закрывали окно через затемнение
    const block = this.add.zone(W / 2, 640, W - 40, 520).setInteractive();
    c.add(block);

    c.add(this.txt(W / 2, 440, t('settings'), 40, '#5a3215', {}, 560).setOrigin(0.5));

    // звук
    const muted = this.state.data.muted;
    c.add(this.txt(70, 540, t('sound'), 30, '#4a2c17', {}, 260).setOrigin(0, 0.5));
    this.button(c, 520, 543, 240, muted ? t('soundOff') : t('soundOn'), muted ? 0xb9a48c : 0x5fbf4a, muted ? 0x9b866e : 0x3f8f30, () => {
      this.state.data.muted = !this.state.data.muted;
      setMuted(this.state.data.muted);
      sfx.click();
      this.saveLocal();
      reopen();
    });

    // язык
    c.add(this.txt(70, 630, t('language'), 30, '#4a2c17', {}, 260).setOrigin(0, 0.5));
    const langs: [string, string][] = [
      ['ru', 'Русский'],
      ['en', 'English'],
    ];
    langs.forEach(([code, label], i) => {
      const on = getLang() === code;
      this.button(c, 213 + i * 294, 718, 274, label, on ? 0x5fbf4a : 0xd8c6b0, on ? 0x3f8f30 : 0xb9a48c, () => {
        sfx.click();
        if (on) return;
        this.state.data.lang = code;
        setLang(code);
        this.saveLocal();
        close();
        this.rebuild();
      });
    });

    this.button(c, W / 2, 840, 360, t('close'), 0x8a5cd6, 0x6640a8, () => {
      sfx.click();
      close();
    });
    if (fade) {
      c.setAlpha(0);
      this.tweens.add({ targets: c, alpha: 1, duration: 200 });
    }
  }

  /** Пересоздать сцену (после смены языка все надписи строятся заново). */
  private rebuild() {
    this.saveLocal();
    const game = this.game;
    const state = this.state;
    window.setTimeout(() => {
      game.scene.remove('game');
      game.scene.add('game', GameScene, true, { state });
    }, 0);
  }

  // ---------------- уровни пекарни ----------------

  private refreshBadge(force: boolean) {
    const pr = this.state.levelProgress();
    // значок показывает уровень, о котором игрок уже узнал; кольцо — прогресс до следующего
    const shown = this.state.data.level;
    const p = shown < pr.level ? 1 : pr.p;
    const key = `${shown}|${Math.floor(p * 100)}`;
    if (!force && key === this.badge.key) return;
    this.badge.key = key;
    this.badge.num.setText(String(shown));
    const g = this.badge.ring;
    g.clear();
    g.lineStyle(7, 0xecd5b5, 1).beginPath().arc(60, 56, 31, 0, Math.PI * 2).strokePath();
    if (p > 0) {
      g.lineStyle(7, pr.max ? 0xffc93c : 0xf0a33c, 1)
        .beginPath()
        .arc(60, 56, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, p))
        .strokePath();
    }
  }

  private checkLevelUp() {
    if (!this.started || this.modal || this.adPlaying) return;
    const real = this.state.level();
    if (real <= this.state.data.level) return;
    const lvl = real;
    const def = LEVELS[lvl - 1];
    this.state.data.level = lvl;
    ensurePastryTexture(this, def.key);
    sfx.milestone();
    this.showRewardPopup({
      title: t('levelUpTitle', { n: lvl, name: levelName(def.key) }),
      sub: t('levelUpSub', { pastry: pastryName(def.key).toLowerCase(), bonus: Math.round(LEVEL_BONUS * 100) }),
      amount: this.state.levelGift(Date.now()),
      icon: def.key,
      iconScale: 0.27,
      adMult: 2,
      onClose: () => this.transformPastry(lvl),
    });
    this.saveLocal();
  }

  /** Анимация смены главной выпечки и фона. */
  private transformPastry(lvl: number) {
    const def = LEVELS[lvl - 1];
    ensurePastryTexture(this, def.key);
    this.squish?.stop();
    this.tweens.add({
      targets: this.bun,
      scaleX: 0,
      scaleY: 0,
      duration: 220,
      ease: 'Back.in',
      onComplete: () => {
        this.bun.setTexture(def.key);
        this.tweens.add({ targets: this.bun, scaleX: BUN_S, scaleY: BUN_S, duration: 450, ease: 'Back.out' });
        for (let i = 0; i < 16; i++) {
          const sp = this.add.image(W / 2, BUN_Y, 'sparkle').setDepth(46);
          const a = (i / 16) * Math.PI * 2;
          this.tweens.add({
            targets: sp,
            x: W / 2 + Math.cos(a) * 260,
            y: BUN_Y + Math.sin(a) * 200,
            alpha: 0,
            scale: { from: 1.5, to: 0.3 },
            duration: 800,
            ease: 'Cubic.out',
            onComplete: () => sp.destroy(),
          });
        }
        this.toast(t('pastryToast', { pastry: pastryName(def.key) }));
      },
    });
    // плавная смена фона
    const old = this.bgImage;
    const next = this.add.image(0, 0, ensureBgTexture(this, lvl, W, H)).setOrigin(0).setAlpha(0).setDepth(-9);
    old.setDepth(-10);
    this.bgImage = next;
    this.tweens.add({
      targets: next,
      alpha: 1,
      duration: 900,
      onComplete: () => {
        old.destroy();
        next.setDepth(-10);
      },
    });
  }

  private showLevelInfo() {
    if (this.modal || this.adPlaying) return;
    sfx.click();
    const lvl = this.state.data.level;
    const def = LEVELS[lvl - 1];
    const pr = this.state.levelProgress();
    const lines = [
      t('levelInfoNow', { pastry: pastryName(def.key).toLowerCase() }),
      t('levelInfoBonus', { bonus: Math.round(LEVEL_BONUS * 100 * (lvl - 1)) }),
    ];
    let icon = def.key;
    let silhouette = false;
    if (!pr.max && lvl < LEVELS.length) {
      const next = LEVELS[lvl];
      lines.push('', t('levelInfoNext', { name: levelName(next.key) }), t('levelInfoLeft', { n: fmt(pr.left) }));
      icon = next.key;
      silhouette = true;
    } else {
      lines.push('', t('levelInfoMax'));
    }
    ensurePastryTexture(this, icon);
    this.showInfoPopup(t('levelInfoTitle', { n: lvl, name: levelName(def.key) }), lines, icon, silhouette, pr.max ? 1 : pr.p);
  }

  /** Окно с информацией и одной кнопкой «Понятно». */
  private showInfoPopup(title: string, lines: string[], icon: string, silhouette: boolean, progress: number) {
    if (this.modal) return;
    ya.gameplayStop();
    const dy = Math.round((H - 1280) / 2);
    const c = this.add.container(0, dy).setDepth(100);
    this.modal = c;
    const shade = this.add.rectangle(W / 2, H / 2 - dy, W, H, 0x2b160a, 0.6).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x5e371d, 1).fillRoundedRect(60, 302, 600, 640, 36);
    g.fillStyle(0xfff6e8, 1).fillRoundedRect(60, 292, 600, 640, 36);
    const titleT = this.txt(W / 2, 350, title, 32, '#5a3215', {}, 540).setOrigin(0.5);
    const img = this.add.image(W / 2, 480, icon).setScale(0.36);
    if (silhouette) img.setTint(0x5a3215).setAlpha(0.35);
    const q = silhouette ? this.txt(W / 2, 480, '?', 90, '#fff6e8', { stroke: '#5a3215', strokeThickness: 10 }).setOrigin(0.5) : null;
    const bar = this.add.graphics();
    bar.fillStyle(0xecd5b5, 1).fillRoundedRect(140, 600, 440, 18, 9);
    if (progress > 0) bar.fillStyle(0xf0a33c, 1).fillRoundedRect(140, 600, Math.max(18, 440 * progress), 18, 9);
    const body = this.txt(W / 2, 645, lines.join('\n'), 24, '#7a4a25', { fontStyle: '500', align: 'center', lineSpacing: 6 }, 540).setOrigin(0.5, 0);
    const btnG = this.add.graphics();
    btnG.fillStyle(0x3f8f30, 1).fillRoundedRect(180, 862, 360, 62, 31);
    btnG.fillStyle(0x5fbf4a, 1).fillRoundedRect(180, 856, 360, 62, 31);
    const btnT = this.txt(W / 2, 886, t('ok'), 28, '#fff', {}, 320).setOrigin(0.5);
    const zone = this.add.zone(W / 2, 888, 360, 70).setInteractive({ useHandCursor: true });
    const close = () => {
      sfx.click();
      c.destroy();
      this.modal = null;
      this.lastTick = Date.now();
      ya.gameplayStart();
    };
    zone.on('pointerdown', close);
    shade.on('pointerdown', close);
    c.add([shade, g, titleT, img, ...(q ? [q] : []), bar, body, btnG, btnT, zone]);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
  }

  // ---------------- коллекция ----------------

  /** Заготовка окна: затемнение + панель. Возвращает контейнер и функцию закрытия. */
  private openPanel(top: number, height: number) {
    ya.gameplayStop();
    const dy = Math.round((H - 1280) / 2);
    const c = this.add.container(0, dy).setDepth(100);
    this.modal = c;
    const shade = this.add.rectangle(W / 2, H / 2 - dy, W, H, 0x2b160a, 0.6).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x5e371d, 1).fillRoundedRect(20, top + 10, W - 40, height, 36);
    g.fillStyle(0xfff6e8, 1).fillRoundedRect(20, top, W - 40, height, 36);
    c.add([shade, g]);
    const close = () => {
      c.destroy();
      this.modal = null;
      this.lastTick = Date.now();
      this.refreshAll(true);
      ya.gameplayStart();
    };
    return { c, close, shade };
  }

  private button(c: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, main: number, shade: number, onTap: () => void) {
    const g = this.add.graphics();
    g.fillStyle(shade, 1).fillRoundedRect(x - w / 2, y - 26, w, 60, 30);
    g.fillStyle(main, 1).fillRoundedRect(x - w / 2, y - 32, w, 60, 30);
    const t = this.txt(x, y - 3, label, 26, '#fff', {}, w - 40).setOrigin(0.5);
    const z = this.add.zone(x, y, w, 66).setInteractive({ useHandCursor: true });
    z.on('pointerdown', onTap);
    c.add([g, t, z]);
  }

  private showFindPopup(f: FindDef) {
    if (this.modal) return;
    sfx.milestone();
    const { c, close } = this.openPanel(300, 640);
    const r = RARITY[f.rarity];
    const total = FINDS.reduce((a, x) => a + (this.state.data.finds.includes(x.id) ? x.bonus : 0), 0);
    c.add([
      this.txt(W / 2, 360, t('newFind'), 40, '#5a3215', {}, 600).setOrigin(0.5),
      this.txt(W / 2, 410, cap(t('findRarity', { rarity: rarityName(f.rarity) })), 24, r.color, {}, 600).setOrigin(0.5),
      this.txt(W / 2, 520, f.icon, 120, '#000').setOrigin(0.5),
      this.txt(W / 2, 630, findName(f.id), 34, '#4a2c17', {}, 600).setOrigin(0.5),
      this.txt(W / 2, 680, t('incomeForever', { n: Math.round(f.bonus * 100) }), 26, '#2f9e44', {}, 600).setOrigin(0.5),
      this.txt(W / 2, 722, t('collectionProgress', { a: this.state.data.finds.length, b: FINDS.length, c: Math.round(total * 100) }), 22, '#8a5d3b', { fontStyle: '500' }, 600).setOrigin(0.5),
    ]);
    this.button(c, W / 2, 800, 440, t('openCollection'), 0x8a5cd6, 0x6640a8, () => {
      sfx.click();
      close();
      this.showCollection();
    });
    this.button(c, W / 2, 875, 440, t('great'), 0x5fbf4a, 0x3f8f30, () => {
      sfx.click();
      close();
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
  }

  private showCollection() {
    if (this.modal || this.adPlaying) return;
    sfx.click();
    const d = this.state.data;
    d.seenFinds = d.finds.length;
    const { c, close } = this.openPanel(70, 1140);
    const k = 1 / TEX_SCALE;

    c.add(this.txt(W / 2, 128, t('collection'), 40, '#5a3215', {}, 520).setOrigin(0.5));
    const x = this.txt(655, 112, '✕', 34, '#8a5d3b').setOrigin(0.5);
    const xz = this.add.zone(655, 112, 80, 80).setInteractive({ useHandCursor: true });
    xz.on('pointerdown', () => {
      sfx.click();
      close();
    });
    c.add([x, xz]);

    // строка с описанием выбранной карточки
    const detail = this.txt(W / 2, 1058, t('tapCard'), 22, '#8a5d3b', { fontStyle: '500', align: 'center' }, 640).setOrigin(0.5);
    c.add(detail);
    const pick = (text: string) => {
      sfx.click();
      detail.setText(text).setColor('#4a2c17');
    };

    // --- выпечка пекарни ---
    const lvl = d.level;
    c.add(this.txt(46, 192, t('bakeryPastry', { a: lvl, b: LEVELS.length }), 26, '#5a3215', {}, 420).setOrigin(0, 0.5));
    c.add(this.txt(674, 192, t('toIncome', { n: Math.round(LEVEL_BONUS * 100 * (lvl - 1)) }), 22, '#2f9e44', {}, 220).setOrigin(1, 0.5));
    LEVELS.forEach((L, i) => {
      const cx = 36 + 60 + (i % 5) * 132;
      const cy = 286 + Math.floor(i / 5) * 146;
      const open = i < lvl;
      const bg = this.add.image(cx, cy, open ? 'card_p' : 'card_p_lock').setScale(k);
      const img = this.add.image(cx, cy - 20, ensureThumb(this, L.key)).setScale(0.58);
      const items: Phaser.GameObjects.GameObject[] = [bg, img];
      if (!open) {
        img.setTint(0x5a3215).setAlpha(0.3);
        items.push(this.txt(cx, cy - 20, '?', 44, '#fff6e8', { stroke: '#8a5d3b', strokeThickness: 6 }).setOrigin(0.5));
      }
      items.push(
        this.txt(cx, cy + 44, open ? pastryName(L.key) : t('lvlShort', { n: i + 1 }), 16, open ? '#4a2c17' : '#9b7b5e', { align: 'center', wordWrap: { width: 104 }, lineSpacing: -3 }, 108).setOrigin(0.5),
      );
      const z = this.add.zone(cx, cy, 120, 132).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () =>
        pick(
          open
            ? t('pastryCard', { pastry: pastryName(L.key), n: i + 1, name: levelName(L.key) })
            : t('pastryLocked', { n: i + 1, need: fmt(L.need) }),
        ),
      );
      items.push(z);
      c.add(items);
    });

    // --- редкие находки ---
    const have = FINDS.filter((f) => d.finds.includes(f.id));
    const bonus = have.reduce((a, f) => a + f.bonus, 0);
    c.add(this.txt(46, 512, t('rareFinds', { a: have.length, b: FINDS.length }), 26, '#5a3215', {}, 420).setOrigin(0, 0.5));
    c.add(this.txt(674, 512, t('toIncome', { n: Math.round(bonus * 100) }), 22, '#2f9e44', {}, 220).setOrigin(1, 0.5));
    FINDS.forEach((f, i) => {
      const cx = 39 + 75 + (i % 4) * 164;
      const cy = 615 + Math.floor(i / 4) * 160;
      const open = d.finds.includes(f.id);
      const r = RARITY[f.rarity];
      const bg = this.add.image(cx, cy, open ? `card_${f.rarity}` : `card_lock_${f.rarity}`).setScale(k);
      const items: Phaser.GameObjects.GameObject[] = [bg];
      if (open) {
        items.push(this.txt(cx, cy - 18, f.icon, 60, '#000').setOrigin(0.5));
        // длинные названия переносятся на вторую строку
        items.push(
          this.txt(cx, cy + 46, findName(f.id), 16, '#4a2c17', { align: 'center', wordWrap: { width: 132 }, lineSpacing: -2 }, 134).setOrigin(0.5),
        );
      } else {
        items.push(this.txt(cx, cy - 16, '?', 56, '#fff6e8', { stroke: r.color, strokeThickness: 6 }).setOrigin(0.5));
        items.push(this.txt(cx, cy + 46, rarityName(f.rarity), 16, r.color, {}, 134).setOrigin(0.5));
      }
      const z = this.add.zone(cx, cy, 150, 150).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () =>
        pick(
          open
            ? t('findCard', { name: findName(f.id), rarity: rarityName(f.rarity), n: Math.round(f.bonus * 100) })
            : t('findLocked', { rarity: rarityName(f.rarity) }),
        ),
      );
      items.push(z);
      c.add(items);
    });

    this.button(c, W / 2, 1140, 360, t('close'), 0x5fbf4a, 0x3f8f30, () => {
      sfx.click();
      close();
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 200 });
    this.refreshAll(true);
  }

  // ---------------- задания ----------------

  private buildQuest() {
    const y = 214 + HEADER_SHIFT;
    const k = 1 / TEX_SCALE;
    const bg = this.add.image(0, 0, 'quest_bg').setScale(k);
    const icon = this.txt(-272, -1, '📜', 30, '#000').setOrigin(0.5);
    const title = this.txt(-238, -13, '', 22, '#4a2c17', {}, 400).setOrigin(0, 0.5);
    const barBg = this.add.image(-238, 13, 'qbar_bg').setOrigin(0, 0.5).setScale(k);
    const barFill = this.add.image(-238, 13, 'qbar_fill').setOrigin(0, 0.5).setScale(k);
    const right = this.txt(292, 0, '', 19, '#8a5d3b', { align: 'right' }, 122).setOrigin(1, 0.5);
    const zone = this.add.zone(0, 0, 620, 70).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.onQuestTap());
    const c = this.add.container(W / 2, y, [bg, icon, title, barBg, barFill, right, zone]).setDepth(5);
    this.quest = { c, bg, title, right, barFill, barBg, key: '', doneShown: false, pulse: null };
  }

  private refreshQuest(force: boolean) {
    const q = this.state.data.quest;
    if (!q || !this.quest) return;
    const pr = questProgress(q, this.state);
    const big = q.type === 'earn' || q.type === 'rate';
    // для больших чисел — процент, чтобы счёт помещался: «45%» вместо «906 млрд/2 трлн»
    const progressS = big
      ? `${Math.floor((pr.target > 0 ? pr.cur / pr.target : 0) * 100)}%`
      : `${Math.floor(pr.cur)}/${pr.target}`;
    const curS = progressS;
    const key = `${q.n}|${pr.done}|${curS}`;
    if (!force && key === this.quest.key) return;
    this.quest.key = key;
    const u = this.quest;
    if (pr.done) {
      u.bg.setTexture('quest_done');
      u.title.setText(t('questDone')).setColor('#ffffff').setY(-13);
      u.right.setText(t('questClaim', { n: fmt(q.reward) })).setColor('#ffffff');
      u.barBg.setVisible(false);
      u.barFill.setVisible(false);
      if (!u.doneShown) {
        u.doneShown = true;
        sfx.buy();
        u.pulse = this.tweens.add({ targets: u.c, scale: { from: 1, to: 1.05 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      return;
    }
    u.doneShown = false;
    u.pulse?.stop();
    u.pulse = null;
    u.c.setScale(1);
    u.bg.setTexture('quest_bg');
    u.title.setText(questText(q, fmt)).setColor('#4a2c17');
    // длинный текст уменьшаем, чтобы он влез в плашку
    u.right.setText(`${progressS}
🎁 +${fmt(q.reward)}`).setColor('#8a5d3b');
    u.barBg.setVisible(true);
    const p = pr.target > 0 ? pr.cur / pr.target : 0;
    u.barFill.setVisible(p > 0);
    if (p > 0) u.barFill.setCrop(0, 0, Math.max(10, 330 * Math.min(1, p)) * TEX_SCALE, u.barFill.height);
  }

  private onQuestTap() {
    if (this.modal || this.adPlaying) return;
    const q = this.state.data.quest;
    if (!q) return;
    if (!questProgress(q, this.state).done) {
      sfx.click();
      this.tweens.add({ targets: this.quest.c, x: { from: W / 2 + 8, to: W / 2 }, duration: 220, ease: 'Bounce.out' });
      if (q.type === 'buy' || q.type === 'tapLevel') this.toast(t('toShop'));
      return;
    }
    const reward = claimQuest(this.state);
    sfx.milestone();
    // искры летят от задания к счётчику
    const from = { x: this.quest.c.x, y: this.quest.c.y };
    for (let i = 0; i < 10; i++) {
      const sp = this.add.image(from.x + Phaser.Math.Between(-200, 200), from.y, 'sparkle').setDepth(55);
      this.tweens.add({
        targets: sp,
        x: this.coinIcon.x,
        y: this.coinIcon.y,
        scale: { from: 1.2, to: 0.3 },
        duration: 500 + i * 40,
        ease: 'Cubic.in',
        onComplete: () => sp.destroy(),
      });
    }
    this.floatText(W / 2, this.coinsText.y + 50, '+' + fmt(reward), '#fff8e0', 44);
    this.refreshAll(true);
    this.saveLocal();
    this.maybeInterstitial();
  }


  private buildBun() {
    this.add.image(W / 2, BUN_Y, 'glow').setScale(1.4).setAlpha(0.8);
    this.rays = this.add.image(W / 2, BUN_Y, 'rays').setScale(0.85).setAlpha(0.7);

    const pastry = LEVELS[this.state.data.level - 1].key;
    ensurePastryTexture(this, pastry);
    this.bun = this.add.image(W / 2, BUN_Y, pastry).setScale(BUN_S);
    const tw = this.bun.width;
    const th = this.bun.height;
    this.bun.setInteractive({
      hitArea: new Phaser.Geom.Ellipse(tw / 2, th / 2, tw * 0.92, th * 0.85),
      hitAreaCallback: Phaser.Geom.Ellipse.Contains,
      useHandCursor: true,
    });
    this.bun.on('pointerdown', (p: Phaser.Input.Pointer) => this.onBunTap(p));

    // лёгкое «дыхание» булки
    this.tweens.add({ targets: this.bun, angle: { from: -2, to: 2 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.crumbs = this.add.particles(0, 0, 'crumb', {
      speed: { min: 180, max: 420 },
      angle: { min: 200, max: 340 },
      gravityY: 900,
      lifespan: 700,
      scale: { start: 1, end: 0.4 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      emitting: false,
    }).setDepth(40);
  }

  private buildBoost() {
    this.boost = this.add.container(W / 2, BOOST_Y);
    this.boostBg = this.add.image(-220, -38, 'boost_off').setOrigin(0).setScale(1 / TEX_SCALE);
    this.boostText = this.txt(0, 0, '', 30, '#ffffff', {}, 405).setOrigin(0.5);
    const zone = this.add.zone(0, 0, 440, 76).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.onBoostTap());
    this.boost.add([this.boostBg, this.boostText, zone]);
    this.tweens.add({ targets: this.boost, scale: { from: 1, to: 1.05 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.hintText = this.txt(W / 2, BOOST_Y, t('tapHint'), 32, '#7a4a25', {}, 600).setOrigin(0.5);
    this.tweens.add({ targets: this.hintText, alpha: { from: 1, to: 0.45 }, duration: 800, yoyo: true, repeat: -1 });
  }

  private drawBoost(active: boolean, left: number) {
    this.boostBg.setTexture(active ? 'boost_on' : 'boost_off');
    this.boostText.setY(-2);
    this.boostText.setText(active ? t('boostActive', { t: fmtTime(left) }) : t('boostIdle', { m: BOOST_SECONDS / 60 }));
  }

  private buildPanel() {
    const g = this.add.graphics();
    g.fillStyle(0x6b3f22, 1).fillRoundedRect(0, PANEL_TOP, W, H - PANEL_TOP + 40, 36);
    g.fillStyle(0x84522e, 1).fillRoundedRect(0, PANEL_TOP + 6, W, H - PANEL_TOP + 40, 36);

    // Шапка магазина рисуется поверх списка и закрывает строки при прокрутке —
    // так не нужна маска (на части мобильных видеокарт маски ломают отрисовку)
    const head = this.add.graphics().setDepth(2);
    const hh = LIST_TOP - PANEL_TOP - 4;
    head.fillStyle(0x6b3f22, 1).fillRoundedRect(0, PANEL_TOP, W, hh, { tl: 36, tr: 36, bl: 0, br: 0 });
    head.fillStyle(0x84522e, 1).fillRoundedRect(0, PANEL_TOP + 6, W, hh - 6, { tl: 36, tr: 36, bl: 0, br: 0 });

    this.txt(36, PANEL_TOP + 47, t('shop'), 34, '#fff2dc', {}, 380).setOrigin(0, 0.5).setDepth(3);

    const modes: BuyMode[] = [1, 10, 'max'];
    modes.forEach((mode, i) => {
      const x = 470 + i * 84;
      const y = PANEL_TOP + 47;
      const g2 = this.add.image(x, y, 'mode_off').setScale(1 / TEX_SCALE).setDepth(3);
      const t = this.txt(x, y, mode === 'max' ? 'MAX' : `×${mode}`, 24, '#fff');
      t.setOrigin(0.5).setDepth(3);
      const z = this.add.zone(x, y, 78, 52).setDepth(3).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        if (this.modal) return;
        this.buyMode = mode;
        sfx.click();
        this.drawModes();
        this.refreshRows(true);
      });
      this.modeBtns.push({ mode, g: g2, t });
    });
    this.drawModes();
  }

  private drawModes() {
    for (const b of this.modeBtns) {
      const on = b.mode === this.buyMode;
      b.g.setTexture(on ? 'mode_on' : 'mode_off');
      b.t.setColor(on ? '#5a3215' : '#f5dcc0');
    }
  }

  private buildList() {
    this.list = this.add.container(0, LIST_TOP).setDepth(1);

    const indices = [-1, ...PRODUCERS.map((_, i) => i)];
    indices.forEach((index, i) => this.rows.push(this.makeRow(index, i * ROW_STEP)));
    this.maxScroll = Math.max(0, indices.length * ROW_STEP - (LIST_BOTTOM - LIST_TOP) + 10);
  }

  private makeRow(index: number, y: number): Row {
    const c = this.add.container(0, y);
    const k = 1 / TEX_SCALE;
    const bg = this.add.image(20, 0, 'row_bg').setOrigin(0).setScale(k);

    const icon = this.txt(80, ROW_H / 2 + 2, '', 46, '#000').setOrigin(0.5);
    const name = this.txt(136, 22, '', 28, '#4a2c17', {}, 330);
    const info = this.txt(136, 58, '', 21, '#8a5d3b', { fontStyle: '500' }, 330);
    const barBg = this.add.image(136, 86, 'bar_bg').setOrigin(0).setScale(k);
    const barFill = this.add.image(136, 86, 'bar_fill').setOrigin(0).setScale(k);
    const barLabel = this.txt(376, 92, '', 17, '#c07a2c', {}, 92).setOrigin(0, 0.5);

    const btn = this.add.image(BTN_X, 12, 'btn_off').setOrigin(0).setScale(k);
    const btnTop = this.txt(BTN_X + BTN_W / 2, 34, '', 18, '#fff', { fontStyle: '500' }, 186).setOrigin(0.5);
    const btnIcon = this.add.image(BTN_X + 34, 66, 'bun_small').setScale(0.45);
    const btnCost = this.txt(BTN_X + 56, 66, '', 26, '#fff', {}, 132).setOrigin(0, 0.5);

    c.add([bg, icon, name, info, barBg, barFill, barLabel, btn, btnTop, btnIcon, btnCost]);
    this.list.add(c);
    return { c, bg, icon, name, info, barBg, barFill, barLabel, btn, btnTop, btnCost, btnIcon, index, lastKey: '' };
  }

  // ---------------- ввод ----------------

  private setupInput() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (this.modal) return;
      if (p.worldY >= LIST_TOP && p.worldY <= LIST_BOTTOM) {
        this.drag = { startY: p.worldY, lastY: p.worldY, lastT: p.time, startScroll: this.scrollY, moved: false };
        this.scrollVel = 0;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      const dy = p.worldY - this.drag.startY;
      if (Math.abs(dy) > 14) this.drag.moved = true;
      if (this.drag.moved) {
        const dt = Math.max(1, p.time - this.drag.lastT);
        this.scrollVel = ((this.drag.lastY - p.worldY) / dt) * 16;
        this.drag.lastY = p.worldY;
        this.drag.lastT = p.time;
        this.setScroll(this.drag.startScroll - dy);
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.drag) return;
      if (!this.drag.moved) this.onListTap(p.worldX, p.worldY);
      this.drag = null;
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (!this.modal) this.setScroll(this.scrollY + dy * 0.6);
    });
  }

  private setScroll(v: number) {
    this.scrollY = Phaser.Math.Clamp(v, 0, this.maxScroll);
    this.list.y = LIST_TOP - this.scrollY;
    this.cullRows();
  }

  private redrawTexts() {
    const walk = (list: Phaser.GameObjects.GameObject[]) => {
      for (const o of list) {
        if (o instanceof Phaser.GameObjects.Text) o.updateText();
        else if (o instanceof Phaser.GameObjects.Container) walk(o.list);
      }
    };
    walk(this.children.list);
  }

  /** Прячем строки, ушедшие за шапку или за низ экрана: меньше рисовать. */
  private cullRows() {
    for (const r of this.rows) {
      const top = this.list.y + r.c.y;
      r.c.setVisible(top >= PANEL_TOP && top < H);
    }
  }

  private onListTap(x: number, y: number) {
    const local = y - LIST_TOP + this.scrollY;
    const i = Math.floor(local / ROW_STEP);
    if (i < 0 || i >= this.rows.length) return;
    if (local - i * ROW_STEP > ROW_H) return;
    if (x < BTN_X - 10 || x > BTN_X + BTN_W + 10) return;
    const row = this.rows[i];
    if (row.index === -1) this.buyTap(row);
    else this.buyProducer(row);
  }

  private onBunTap(p: Phaser.Input.Pointer) {
    if (this.modal || this.adPlaying) return;
    const now = Date.now();
    const power = this.state.tapPower(now);
    this.state.earn(power);
    this.state.data.taps++;
    sfx.tap();

    this.squish?.stop();
    this.bun.setScale(BUN_S * 0.9);
    this.squish = this.tweens.add({ targets: this.bun, scaleX: BUN_S, scaleY: BUN_S, duration: 160, ease: 'Back.out' });

    this.crumbs.explode(6, p.worldX, p.worldY);
    const frenzy = this.state.frenzyLeft(now) > 0;
    this.floatText(p.worldX + Phaser.Math.Between(-25, 25), p.worldY - 30, '+' + fmt(power), frenzy ? '#ffe066' : '#ffffff', frenzy ? 50 : 42);
    this.refreshHeader();
  }

  /** Всплывающие «+N» берутся из готового набора: создавать текст на каждый тап дорого. */
  private floatText(x: number, y: number, s: string, color: string, size = 42) {
    let t = this.floatPool.find((o) => !o.active);
    if (!t) {
      if (this.floatPool.length >= 24) return;
      t = this.txt(0, 0, '', 42, '#fff', { stroke: '#6b3f22', strokeThickness: 7 }).setOrigin(0.5).setDepth(50);
      this.floatPool.push(t);
    }
    t.setActive(true).setVisible(true).setPosition(x, y).setAlpha(1).setColor(color).setFontSize(size).setText(s);
    // не даём надписи вылезти за края экрана
    const half = t.width / 2 + 26;
    t.setX(Phaser.Math.Clamp(x, half, W - half));
    const obj = t;
    this.tweens.add({
      targets: obj,
      y: y - 130,
      alpha: { from: 1, to: 0 },
      duration: 900,
      ease: 'Cubic.out',
      onComplete: () => obj.setActive(false).setVisible(false),
    });
  }

  private toast(s: string) {
    const ty = BUN_Y + 145;
    const t = this.txt(W / 2, ty, s, 34, '#fff8e0', { stroke: '#6b3f22', strokeThickness: 8, align: 'center' }, 640)
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 250, ease: 'Back.out' });
    this.tweens.add({ targets: t, alpha: 0, y: ty - 40, delay: 1600, duration: 400, onComplete: () => t.destroy() });
    for (let i = 0; i < 8; i++) {
      const s2 = this.add.image(W / 2 + Phaser.Math.Between(-220, 220), ty + Phaser.Math.Between(-40, 40), 'sparkle').setDepth(59);
      s2.setScale(0);
      this.tweens.add({ targets: s2, scale: { from: 0, to: 1.2 }, alpha: { from: 1, to: 0 }, angle: 90, duration: 700, delay: i * 60, onComplete: () => s2.destroy() });
    }
  }

  // ---------------- покупки ----------------

  private buyTap(row: Row) {
    const cost = this.state.tapUpgradeCost();
    if (this.state.data.coins < cost) return this.denied(row, cost - this.state.data.coins);
    this.state.data.coins -= cost;
    this.state.data.tapLevel++;
    sfx.buy();
    this.purchaseFx(row);
  }

  private buyProducer(row: Row) {
    const def = PRODUCERS[row.index];
    if (!this.state.isUnlocked(row.index)) return this.denied(row);
    const count = this.buyCount(row.index);
    const cost = this.state.costOf(def, count);
    if (this.state.data.coins < cost) return this.denied(row, cost - this.state.data.coins);

    const before = this.state.owned(def.id);
    this.state.data.coins -= cost;
    this.state.data.owned[def.id] = before + count;
    const after = before + count;

    const crossed = milestoneRange(before).next;
    if (crossed !== null && after >= crossed) {
      sfx.milestone();
      this.toast(t('milestoneToast', { icon: def.icon, name: producerName(def.id) }));
      this.maybeInterstitial();
    } else if (before === 0) {
      sfx.milestone();
      this.toast(t('unlockedToast', { icon: def.icon, name: producerName(def.id) }));
      this.maybeInterstitial();
    } else {
      sfx.buy();
    }
    this.purchaseFx(row);
  }

  private buyCount(index: number): number {
    if (this.buyMode === 'max') return Math.max(1, this.state.maxAffordable(PRODUCERS[index]));
    return this.buyMode;
  }

  private purchaseFx(row: Row) {
    const y = row.c.y + this.list.y + ROW_H / 2;
    this.crumbs.explode(10, BTN_X + BTN_W / 2, y);
    this.tweens.add({ targets: row.c, x: { from: -6, to: 0 }, duration: 160, ease: 'Back.out' });
    this.refreshAll(true);
    this.saveLocal();
  }

  private denied(row: Row, need = 0) {
    sfx.denied();
    const y = row.c.y + this.list.y + 20;
    this.floatText(BTN_X + BTN_W / 2, y, need > 0 ? t('notEnough', { n: fmt(need) }) : t('locked'), '#ffe9c9', 24);
    this.tweens.add({ targets: row.c, x: { from: 8, to: 0 }, duration: 220, ease: 'Bounce.out' });
  }

  // ---------------- реклама ----------------

  private adHooks: ya.AdHooks = {
    onStart: () => {
      this.adPlaying = true;
      setAdPaused(true);
      ya.gameplayStop();
    },
    onEnd: () => {
      this.adPlaying = false;
      setAdPaused(false);
      this.lastTick = Date.now();
      if (!this.modal) ya.gameplayStart();
    },
  };

  private maybeInterstitial() {
    const now = Date.now();
    if (now - this.lastAdAt < INTERSTITIAL_COOLDOWN_MS) return;
    this.lastAdAt = now;
    // небольшая задержка, чтобы игрок увидел результат покупки
    this.time.delayedCall(600, () => ya.showInterstitial(this.adHooks));
  }

  private onBoostTap() {
    if (this.modal || this.adPlaying) return;
    if (this.state.boostLeft(Date.now()) > 0) return;
    sfx.click();
    this.lastAdAt = Date.now();
    ya.showRewarded(
      this.adHooks,
      () => {
        this.state.data.boostUntil = Date.now() + BOOST_SECONDS * 1000;
        this.toast(t('boostToast'));
        this.refreshAll(true);
        this.saveLocal();
      },
      () => this.toast(t('adUnavailable')),
    );
  }

  // ---------------- офлайн-доход ----------------

  private showOfflinePopup(seconds: number, amount: number) {
    this.showRewardPopup({
      title: t('welcomeTitle'),
      sub: t('welcomeSub', { d: fmtDuration(seconds) }),
      amount,
      icon: 'bun',
      iconScale: 0.25,
      adMult: 3,
    });
  }

  /** Окно награды: «Забрать» или «Забрать ×N» за рекламу. */
  private showRewardPopup(o: {
    title: string;
    sub: string;
    amount: number;
    icon: string;
    iconScale: number;
    adMult: number;
    onClose?: () => void;
  }) {
    if (this.modal) return;
    ya.gameplayStop();
    const dy = Math.round((H - 1280) / 2);
    const c = this.add.container(0, dy).setDepth(100);
    this.modal = c;

    const shade = this.add.rectangle(W / 2, H / 2 - dy, W, H, 0x2b160a, 0.6).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x5e371d, 1).fillRoundedRect(70, 352, 580, 530, 36);
    g.fillStyle(0xfff6e8, 1).fillRoundedRect(70, 342, 580, 530, 36);

    const title = this.txt(W / 2, 405, o.title, 40, '#5a3215', {}, 530).setOrigin(0.5);
    const sub = this.txt(W / 2, 468, o.sub, 24, '#8a5d3b', { fontStyle: '500', align: 'center' }, 530).setOrigin(0.5);
    const icon = this.add.image(W / 2, 568, o.icon).setScale(o.iconScale);
    const amountT = this.txt(W / 2, 650, '+' + fmt(o.amount), 48, '#5a3215', {}, 530).setOrigin(0.5);

    const mkBtn = (y: number, label: string, main: number, shadeC: number, onTap: () => void) => {
      const bg = this.add.graphics();
      bg.fillStyle(shadeC, 1).fillRoundedRect(130, y - 30, 460, 66, 33);
      bg.fillStyle(main, 1).fillRoundedRect(130, y - 36, 460, 66, 33);
      const t = this.txt(W / 2, y - 3, label, 28, '#fff', {}, 420).setOrigin(0.5);
      const z = this.add.zone(W / 2, y, 460, 70).setInteractive({ useHandCursor: true });
      z.on('pointerdown', onTap);
      c.add([bg, t, z]);
    };

    c.add([shade, g, title, sub, icon, amountT]);

    let done = false;
    const close = (mult: number) => {
      if (done) return;
      done = true;
      this.state.earn(o.amount * mult);
      this.floatText(W / 2, BUN_Y - 120, '+' + fmt(o.amount * mult), '#fff8e0', 52);
      c.destroy();
      this.modal = null;
      this.lastTick = Date.now();
      this.refreshAll(true);
      this.saveLocal();
      ya.gameplayStart();
      o.onClose?.();
    };

    mkBtn(745, t('claimX', { n: o.adMult }), 0x8a5cd6, 0x6640a8, () => {
      sfx.click();
      this.lastAdAt = Date.now();
      ya.showRewarded(
        { onStart: () => this.adHooks.onStart(), onEnd: () => this.adHooks.onEnd() },
        () => close(o.adMult),
        () => this.toast(t('adUnavailable')),
      );
    });
    mkBtn(825, t('claim'), 0x5fbf4a, 0x3f8f30, () => {
      sfx.click();
      close(1);
      this.maybeInterstitial();
    });

    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 250 });
  }

  // ---------------- золотая булочка ----------------

  private scheduleGolden(minS = GOLDEN_MIN_SECONDS, maxS = GOLDEN_MAX_SECONDS) {
    this.nextGoldenAt = Date.now() + Phaser.Math.Between(minS, maxS) * 1000;
  }

  private spawnGolden() {
    const fromLeft = Math.random() < 0.5;
    const top = 300 + HEADER_SHIFT;
    const bottom = BOOST_Y - 110;
    const baseY = Phaser.Math.Between(top, Math.max(top, bottom));
    const x0 = fromLeft ? -90 : W + 90;
    const x1 = fromLeft ? W + 90 : -90;

    const rays = this.add.image(0, 0, 'rays').setScale(0.42).setAlpha(0.9).setTint(0xffe27a);
    const bun = this.add.image(0, 0, 'bun_gold').setScale(1 / RES_TEX);
    const c = this.add.container(x0, baseY, [rays, bun]).setDepth(45);
    c.setSize(170, 150);
    c.setInteractive({ useHandCursor: true }); // зона больше самой булки — по ней легко попасть пальцем
    this.golden = c;
    sfx.goldenAppear();

    const life = GOLDEN_LIFETIME_SECONDS * 1000;
    const phase = Math.random() * Math.PI * 2;
    const fly = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: life,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        c.x = x0 + (x1 - x0) * t;
        c.y = baseY + Math.sin(t * Math.PI * 4 + phase) * 45;
        bun.angle = Math.sin(t * Math.PI * 10) * 12;
        rays.angle += 2;
      },
      onComplete: () => {
        if (this.golden !== c) return;
        this.golden = null;
        c.destroy();
        this.scheduleGolden();
      },
    });
    // искорки за булочкой
    const trail = this.time.addEvent({
      delay: 160,
      loop: true,
      callback: () => {
        if (!c.active) return trail.remove();
        const sp = this.add.image(c.x + Phaser.Math.Between(-30, 30), c.y + Phaser.Math.Between(-20, 30), 'sparkle').setDepth(44).setScale(0.7);
        this.tweens.add({ targets: sp, alpha: 0, scale: 0.1, duration: 600, onComplete: () => sp.destroy() });
      },
    });

    c.on('pointerdown', () => {
      if (this.modal || this.adPlaying || this.golden !== c) return;
      this.golden = null;
      fly.stop();
      trail.remove();
      this.catchGolden(c.x, c.y);
      this.tweens.add({ targets: c, scale: 1.6, alpha: 0, duration: 250, onComplete: () => c.destroy() });
    });
  }

  /** force — только для тестов: выбрать награду явно. */
  private catchGolden(x: number, y: number, force?: 'coins' | 'frenzy' | 'find') {
    const now = Date.now();
    this.state.data.golden++;
    sfx.golden();
    for (let i = 0; i < 12; i++) {
      const sp = this.add.image(x, y, 'sparkle').setDepth(46);
      const a = (i / 12) * Math.PI * 2;
      this.tweens.add({
        targets: sp,
        x: x + Math.cos(a) * 140,
        y: y + Math.sin(a) * 140,
        alpha: 0,
        angle: 180,
        duration: 650,
        ease: 'Cubic.out',
        onComplete: () => sp.destroy(),
      });
    }
    this.scheduleGolden();

    // находка: первая золотая булка — всегда, дальше с шансом, пока коллекция не собрана
    const wantFind = force ? force === 'find' : this.state.data.finds.length === 0 || Math.random() < FIND_CHANCE;
    const find = wantFind ? this.state.pickFind(Math.random(), Math.random()) : null;
    if (find) {
      this.state.data.finds.push(find.id);
      this.showFindPopup(find);
      this.saveLocal();
      return;
    }
    const frenzy = force ? force === 'frenzy' : this.state.frenzyLeft(now) <= 0 && Math.random() < GOLDEN_FRENZY_CHANCE;
    if (frenzy) {
      this.state.frenzyUntil = now + FRENZY_SECONDS * 1000;
      this.toast(t('frenzyToast', { m: FRENZY_MULT, s: FRENZY_SECONDS }));
      this.refreshAll(true);
    } else {
      this.showRewardPopup({
        title: t('goldenTitle'),
        sub: t('goldenSub'),
        amount: this.state.goldenCoins(now),
        icon: 'bun_gold',
        iconScale: 0.7,
        adMult: 2,
      });
    }
    this.saveLocal();
  }

  // ---------------- жизненный цикл, сохранения ----------------

  private setupLifecycle() {
    const pause = () => {
      this.saveLocal();
      ya.saveCloud(this.state.data, true);
      ya.gameplayStop();
    };
    const resume = () => {
      const off = this.state.offlineEarnings(Date.now());
      this.lastTick = Date.now();
      if (off.amount >= 1 && !this.modal && !this.adPlaying) this.showOfflinePopup(off.seconds, off.amount);
      else if (!this.modal && !this.adPlaying) ya.gameplayStart();
    };
    const onVisibility = () => (document.hidden ? pause() : resume());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    this.events.once('destroy', () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
    });
    ya.onPlatformPause(
      () => {
        this.platformPaused = true;
        setAdPaused(true);
        pause();
      },
      () => {
        this.platformPaused = false;
        setAdPaused(false);
        resume();
      },
    );
  }

  private saveLocal() {
    this.state.data.lastTime = Date.now();
    ya.saveLocal(this.state.data);
  }

  // ---------------- обновление ----------------

  update(_t: number, deltaMs: number) {
    const now = Date.now();
    const paused = this.adPlaying || this.platformPaused || !!this.modal || document.hidden;
    if (!paused) {
      // время отсутствия считается через офлайн-доход, тут берём не больше секунды
      const dt = Math.min(1, (now - this.lastTick) / 1000);
      const r = this.state.rate(now);
      if (r > 0) this.state.earn(r * dt);
      this.state.data.lastTime = now;
    }
    this.lastTick = now;

    this.rays.angle += deltaMs * 0.006;

    // золотая булочка: только во время игры и когда уже есть доход или игрок потапал
    if (!paused && !this.golden && now >= this.nextGoldenAt) {
      if (this.state.baseRate() > 0 || this.state.data.taps >= 20) this.spawnGolden();
      else this.scheduleGolden(10, 20);
    }

    // инерция прокрутки
    if (!this.drag && Math.abs(this.scrollVel) > 0.1) {
      this.setScroll(this.scrollY + this.scrollVel);
      this.scrollVel *= 0.92;
    }

    this.uiTimer += deltaMs;
    if (this.uiTimer > 120) {
      this.uiTimer = 0;
      this.refreshAll(false);
    }

    this.localSaveTimer += deltaMs;
    if (this.localSaveTimer > 5000) {
      this.localSaveTimer = 0;
      if (!paused) this.saveLocal();
    }
    this.cloudSaveTimer += deltaMs;
    if (this.cloudSaveTimer > 30000) {
      this.cloudSaveTimer = 0;
      ya.saveCloud(this.state.data);
    }
  }

  private refreshAll(force: boolean) {
    this.refreshHeader();
    this.refreshBadge(force);
    this.bookDot?.setVisible(this.state.data.finds.length > this.state.data.seenFinds);
    this.checkLevelUp();
    this.refreshQuest(force);
    this.refreshBoost();
    this.refreshRows(force);
  }

  private refreshHeader() {
    const now = Date.now();
    this.coinsText.setText(fmt(this.state.data.coins));
    this.coinIcon.setX(W / 2 - this.coinsText.width / 2 - 42);
    const r = this.state.rate(now);
    this.rateText.setText(r > 0 ? t('perSec', { n: fmt(r) }) : t('buyFirst'));
    const fl = this.state.frenzyLeft(now);
    this.frenzyText.setVisible(fl > 0);
    this.rateText.setVisible(fl <= 0);
    if (fl > 0) this.frenzyText.setText(t('frenzyTimer', { m: FRENZY_MULT, t: fmtTime(fl) }));
    if (this.frenzyWasActive && fl <= 0) this.toast(t('frenzyEnd'));
    this.frenzyWasActive = fl > 0;
  }

  private refreshBoost() {
    const now = Date.now();
    const hasIncome = this.state.baseRate() > 0;
    this.boost.setVisible(hasIncome);
    this.hintText.setVisible(!hasIncome);
    const left = this.state.boostLeft(now);
    const active = left > 0;
    if (this.boostWasActive && !active) this.toast(t('boostEnd'));
    this.boostWasActive = active;
    this.drawBoost(active, left);
  }

  private refreshRows(force: boolean) {
    const coins = this.state.data.coins;
    const now = Date.now();
    for (const row of this.rows) {
      if (row.index === -1) {
        const cost = this.state.tapUpgradeCost();
        const can = coins >= cost;
        const key = `t${this.state.data.tapLevel}|${can}|${fmt(this.state.tapPower(now))}`;
        if (!force && key === row.lastKey) continue;
        row.lastKey = key;
        row.icon.setText('💪');
        row.name.setText(t('strongHands', { n: this.state.data.tapLevel + 1 }));
        row.info.setText(t('perTapNow', { n: fmt(this.state.tapPower(now)) }));
        this.setBar(row, null);
        row.barLabel.setText('');
        this.drawBtn(row, can, t('perTapGain', { n: fmt(this.state.tapGain() * this.state.mult(now)) }), cost, true);
        continue;
      }

      const i = row.index;
      const def = PRODUCERS[i];
      const unlocked = this.state.isUnlocked(i);
      if (unlocked && !this.unlocked.has(i)) {
        this.unlocked.add(i);
        this.tweens.killTweensOf(row.c);
        this.tweens.add({ targets: row.c, alpha: { from: 1, to: 0.35 }, duration: 200, yoyo: true, repeat: 2, onComplete: () => row.c.setAlpha(1), onStop: () => row.c.setAlpha(1) });
      }
      const n = this.state.owned(def.id);
      const count = this.buyCount(i);
      const cost = this.state.costOf(def, count);
      const can = unlocked && coins >= cost;
      const key = `${unlocked}|${n}|${count}|${can}`;
      if (!force && key === row.lastKey) continue;
      row.lastKey = key;

      if (!unlocked) {
        row.icon.setText('❔').setAlpha(0.5);
        row.name.setText('???');
        row.info.setText(t('comingSoon'));
        this.setBar(row, null);
        row.barLabel.setText('');
        this.drawBtn(row, false, count > 1 ? t('buyX', { n: count }) : t('buy'), cost, true);
        continue;
      }

      row.icon.setText(def.icon).setAlpha(1);
      row.name.setText(n > 0 ? `${producerName(def.id)} · ${n}` : producerName(def.id));
      row.info.setText(n > 0 ? t('givesNow', { n: fmt(this.state.producerRate(def)) }) : t('notBought'));

      // прогресс до следующего удвоения дохода
      const { prev, next } = milestoneRange(n);
      if (next !== null) {
        this.setBar(row, (n - prev) / (next - prev));
        row.barLabel.setText(`${next} → ×2`);
      } else {
        row.barLabel.setText('');
      }
      const gain = fmt(this.state.producerGain(def, count));
      this.drawBtn(row, can, count > 1 ? t('gainSecX', { c: count, n: gain }) : t('gainSec', { n: gain }), cost, false);
    }
  }

  /** p = null — полоски нет, иначе доля 0..1 до следующего удвоения. */
  private setBar(row: Row, p: number | null) {
    row.barBg.setVisible(p !== null);
    row.barFill.setVisible(p !== null && p > 0);
    if (p !== null && p > 0) {
      const w = Math.max(12, 230 * Math.min(1, p)) * TEX_SCALE;
      row.barFill.setCrop(0, 0, w, row.barFill.height);
    }
  }

  private drawBtn(row: Row, can: boolean, top: string, cost: number, _single: boolean) {
    row.btn.setTexture(can ? 'btn_on' : 'btn_off');
    row.btnTop.setText(top).setColor(can ? '#eaffdf' : '#8f7a65');
    row.btnCost.setText(fmt(cost)).setColor(can ? '#ffffff' : '#7a6553');
    row.btnIcon.setAlpha(can ? 1 : 0.6);
  }
}
