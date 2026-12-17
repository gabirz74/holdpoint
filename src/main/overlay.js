// Ventana transparente que muestra la mira por encima del juego.
// No toca el juego: es una ventana normal de Windows, siempre encima y que deja pasar los clics.
import { BrowserWindow, screen } from 'electron';
import { reach } from '../shared/spec.js';
import { centerOf, clampOffset, realSize, windowSize } from '../shared/screen-math.js';

const isWindows = process.platform === 'win32';

function toPhysical(display, rect, win = null) {
  if (isWindows) return screen.dipToScreenRect(win, rect);
  const f = display.scaleFactor;
  return { x: rect.x * f, y: rect.y * f, width: rect.width * f, height: rect.height * f };
}

export function physicalBounds(display) {
  const rect = toPhysical(display, display.bounds);
  return { x: rect.x, y: rect.y, width: realSize(rect.width), height: realSize(rect.height) };
}

export function pickDisplay(id) {
  return screen.getAllDisplays().find((d) => d.id === id) ?? screen.getPrimaryDisplay();
}

export function createOverlay({ preload, url }) {
  let ready = false;
  let pending = null;
  let visible = false;
  let hideTimer = null;

  const win = new BrowserWindow({
    width: 128, height: 128, show: false,
    frame: false, transparent: true, hasShadow: false, resizable: false,
    movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    focusable: false, skipTaskbar: true, alwaysOnTop: true, roundedCorners: false,
    title: 'Holdpoint (mira)',
    ...(isWindows ? { type: 'toolbar' } : {}),
    webPreferences: { preload, sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  win.setIgnoreMouseEvents(true);
  win.setAlwaysOnTop(true, 'screen-saver', 1);
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.webContents.on('did-finish-load', () => {
    ready = true;
    if (pending) pending();
  });
  win.loadURL(url);

  // Algunos juegos sin bordes se ponen encima al coger el foco: se recupera el sitio.
  const keepOnTop = setInterval(() => {
    if (visible && !win.isDestroyed()) {
      win.setAlwaysOnTop(true, 'screen-saver', 1);
      win.moveTop();
    }
  }, 2500);
  win.on('closed', () => clearInterval(keepOnTop));

  function render(spec, position, show, { animate = true } = {}) {
    const run = () => {
      if (win.isDestroyed()) return;
      const display = pickDisplay(position.display);
      const area = physicalBounds(display);
      const center = centerOf(area);
      const target = {
        x: center.x + clampOffset(position.dx, area.width),
        y: center.y + clampOffset(position.dy, area.height),
      };

      // Electron coloca ventanas en unidades escaladas; el resto se compensa al dibujar.
      const size = windowSize(reach(spec) / display.scaleFactor);
      const bounds = {
        x: Math.round(display.bounds.x + (target.x - area.x) / display.scaleFactor - size / 2),
        y: Math.round(display.bounds.y + (target.y - area.y) / display.scaleFactor - size / 2),
        width: size, height: size,
      };
      const now = win.getBounds();
      if (['x', 'y', 'width', 'height'].some((k) => now[k] !== bounds[k])) win.setBounds(bounds);
      const placed = toPhysical(display, bounds, win);

      clearTimeout(hideTimer);
      if (show && !visible) win.showInactive();
      if (!show && visible) hideTimer = setTimeout(() => !win.isDestroyed() && win.hide(), 220);
      win.webContents.send('overlay', {
        spec, show, animate,
        appear: show && !visible,
        x: target.x - placed.x,
        y: target.y - placed.y,
      });
      visible = show;
    };
    if (ready) run();
    else pending = run;
  }

  return { win, render };
}
