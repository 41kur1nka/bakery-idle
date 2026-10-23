import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/cyrillic-500.css';
import '@fontsource/rubik/cyrillic-700.css';
import Phaser from 'phaser';
import { GameScene, W, RES, setDesignHeight, setRenderScale } from './scenes/GameScene';
import { GameState, newSave, normalizeSave } from './state';
import { initPlatform, loadData, lang as platformLang } from './platform';
import { setLang, langFromUrl } from './i18n';

// Запрет контекстного меню и выделения — требование площадок
window.addEventListener('contextmenu', (e) => e.preventDefault());

async function loadFonts() {
  // Отдельно кириллица и латиница с цифрами: это разные файлы шрифта
  const samples = ['Булочки ёЁ', '0123456789 ×+−→,.:·? Bakery MAX'];
  const jobs: Promise<unknown>[] = [];
  for (const w of [500, 700]) for (const t of samples) jobs.push(document.fonts.load(`${w} 32px Rubik`, t));
  await Promise.all(jobs);
  await document.fonts.ready;
}

async function boot() {
  await Promise.all([initPlatform(), loadFonts().catch(() => {})]);
  const raw = await loadData();
  const state = new GameState(normalizeSave(raw) ?? newSave());
  // язык: из адреса (?lang=en) для проверки, иначе выбранный в настройках, иначе от площадки
  setLang(langFromUrl() ?? (state.data.lang || platformLang()));

  // На вытянутых телефонах увеличиваем высоту поля, чтобы не было пустых полос
  const aspect = window.innerHeight / Math.max(1, window.innerWidth);
  const h = Math.round(Math.min(1560, Math.max(1280, W * aspect)) / 2) * 2;
  setDesignHeight(h);
  // Столько физических пикселей, сколько реально есть по ширине экрана (но не больше 1080)
  const fitWidth = Math.min(window.innerWidth, (window.innerHeight * W) / h);
  setRenderScale((fitWidth * (window.devicePixelRatio || 1)) / W);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W * RES,
    height: h * RES,
    backgroundColor: '#f3c48f',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true },
    disableContextMenu: true,
    banner: false,
  });
  game.scene.add('game', GameScene, true, { state });
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

boot();
