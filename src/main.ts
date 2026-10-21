import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/cyrillic-500.css';
import '@fontsource/rubik/cyrillic-700.css';
import Phaser from 'phaser';
import { GameScene, W, RES, setDesignHeight, setRenderScale } from './scenes/GameScene';
import { GameState, newSave, normalizeSave } from './state';
import { initYandex, loadData } from './yandex';

// Запрет контекстного меню и выделения — требование площадок
window.addEventListener('contextmenu', (e) => e.preventDefault());

async function loadFonts() {
  const sample = 'Булочки 0123456789 Bakery';
  await Promise.all([document.fonts.load(`700 32px Rubik`, sample), document.fonts.load(`500 32px Rubik`, sample)]);
}

async function boot() {
  await Promise.all([initYandex(), loadFonts().catch(() => {})]);
  const raw = await loadData();
  const state = new GameState(normalizeSave(raw) ?? newSave());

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
