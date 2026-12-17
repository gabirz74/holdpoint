import { app, BrowserWindow, Menu, Tray, clipboard, globalShortcut, ipcMain, nativeImage, nativeTheme, net, protocol, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createOverlay, physicalBounds, pickDisplay } from './overlay.js';
import { createStore } from './store.js';
import { sanitizeState, HOTKEYS } from '../shared/state.js';
import { clampOffset } from '../shared/screen-math.js';
import { PRESETS } from '../shared/presets.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'https://github.com/gabirz74/holdpoint';
const isWindows = process.platform === 'win32';

// ---- Portátil: todo se guarda en la carpeta "datos", junto al ejecutable ----

const home = app.isPackaged ? path.dirname(process.execPath) : path.resolve(SRC, '..');
let dataDir = process.env.HOLDPOINT_DATOS || path.join(home, 'datos');
let readOnlyFolder = false;
try {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.accessSync(dataDir, fs.constants.W_OK);
  const probe = path.join(dataDir, '.prueba');
  fs.writeFileSync(probe, '');
  fs.rmSync(probe);
} catch {
  readOnlyFolder = true;
  dataDir = path.join(app.getPath('temp'), 'holdpoint-datos');
  fs.mkdirSync(dataDir, { recursive: true });
}
app.setPath('userData', path.join(dataDir, 'sistema'));
app.setPath('sessionData', path.join(dataDir, 'sistema'));
app.setPath('crashDumps', path.join(dataDir, 'sistema', 'errores'));
app.setAppUserModelId('gabirz74.holdpoint');

protocol.registerSchemesAsPrivileged([
  { scheme: 'holdpoint', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

if (!app.requestSingleInstanceLock()) app.exit(0);

// Al actualizar desde la versión 1 (Cruceta) se conservan las miras guardadas.
const dataFile = path.join(dataDir, 'holdpoint.json');
const oldFile = path.join(dataDir, 'cruceta.json');
if (!fs.existsSync(dataFile) && fs.existsSync(oldFile)) fs.copyFileSync(oldFile, dataFile);
const store = createStore(dataFile, sanitizeState);
let ui = null;
let overlay = null;
let tray = null;
let quitting = false;
let hotkeyErrors = {};
let hotkeysPaused = false;
let testing = false;

// ---- Estado ----

function shouldShow() {
  const s = store.get();
  return s.visible && !testing && !(s.hideInApp && ui && !ui.isDestroyed() && ui.isFocused());
}

function redraw(options) {
  const s = store.get();
  overlay?.render(s.current, s.position, shouldShow(), options);
}

function screens() {
  const primary = screen.getPrimaryDisplay().id;
  const active = pickDisplay(store.get().position.display).id;
  return screen.getAllDisplays().map((d, i) => {
    const size = physicalBounds(d);
    return {
      id: d.id, label: `Pantalla ${i + 1}`, primary: d.id === primary, active: d.id === active,
      width: size.width, height: size.height, scale: d.scaleFactor,
    };
  });
}

function snapshot() {
  return {
    state: store.get(), screens: screens(), hotkeyErrors, readOnlyFolder,
    version: app.getVersion(), windows: isWindows,
  };
}

function notify() {
  if (ui && !ui.isDestroyed()) ui.webContents.send('snapshot', snapshot());
}

function apply(patch, { tell = true, animate = true } = {}) {
  const before = store.get();
  const after = store.set(patch);
  redraw({ animate });
  if (after.theme !== before.theme) nativeTheme.themeSource = after.theme;
  if (JSON.stringify(after.hotkeys) !== JSON.stringify(before.hotkeys)) bindHotkeys();
  else if (after.arrows !== before.arrows || after.visible !== before.visible) bindArrows();
  if (after.visible !== before.visible) updateTray();
  if (tell) notify();
}

const toggle = () => apply({ visible: !store.get().visible });
const center = () => apply({ position: { ...store.get().position, dx: 0, dy: 0 } });

function nudge(dx, dy) {
  const { position } = store.get();
  const area = physicalBounds(pickDisplay(position.display));
  apply({
    position: {
      ...position,
      dx: clampOffset(position.dx + dx, area.width),
      dy: clampOffset(position.dy + dy, area.height),
    },
  }, { animate: false });
}

function nextCrosshair() {
  const s = store.get();
  // Si hay miras propias se recorren esas; si no, las más usadas.
  const list = s.custom.length > 1 ? s.custom : PRESETS.filter((p) => p.top);
  const index = list.findIndex((p) => p.id === s.current.id);
  apply({ current: list[(index + 1) % list.length] });
}

// ---- Atajos globales ----

const ARROWS = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };

// La acción se ejecuta después de que Windows termine de entregar la tecla: cambiar los atajos
// registrados desde dentro de uno de ellos deja colgado el programa.
const later = (run) => () => setImmediate(run);

function bindArrows() {
  const s = store.get();
  const wanted = s.arrows && s.visible && !hotkeysPaused;
  for (const [key, [dx, dy]] of Object.entries(ARROWS)) {
    const keys = `Control+Alt+${key}`;
    if (wanted === globalShortcut.isRegistered(keys)) continue;
    if (!wanted) globalShortcut.unregister(keys);
    else try { globalShortcut.register(keys, later(() => nudge(dx, dy))); } catch { /* ocupado */ }
  }
}

function pauseHotkeys(paused) {
  if (paused === hotkeysPaused) return;
  hotkeysPaused = paused;
  if (paused) globalShortcut.unregisterAll();
  else bindHotkeys();
}

function bindHotkeys() {
  globalShortcut.unregisterAll();
  hotkeyErrors = {};
  if (hotkeysPaused) return;
  const s = store.get();
  const actions = { toggle, next: nextCrosshair, center };
  for (const [name, run] of Object.entries(actions)) {
    const keys = s.hotkeys[name];
    if (!keys) continue;
    let ok = false;
    try { ok = globalShortcut.register(keys, later(run)); } catch { ok = false; }
    if (!ok) hotkeyErrors[name] = true;
  }
  bindArrows();
}

// ---- Ventana principal ----

function openUi() {
  if (ui && !ui.isDestroyed()) {
    if (ui.isMinimized()) ui.restore();
    ui.show();
    ui.focus();
    return;
  }
  const bar = () => ({
    color: nativeTheme.shouldUseDarkColors ? '#1c1e21' : '#f2f3f5',
    symbolColor: nativeTheme.shouldUseDarkColors ? '#e9ebed' : '#1a1c1f',
    height: 39,
  });
  const { workAreaSize } = screen.getPrimaryDisplay();
  ui = new BrowserWindow({
    width: Math.min(1280, workAreaSize.width), height: Math.min(800, workAreaSize.height),
    minWidth: Math.min(940, workAreaSize.width), minHeight: 520, show: false,
    title: 'Holdpoint',
    backgroundColor: bar().color,
    titleBarStyle: 'hidden',
    ...(isWindows ? { titleBarOverlay: bar() } : { trafficLightPosition: { x: 14, y: 12 } }),
    icon: path.join(SRC, 'assets', isWindows ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(SRC, 'main', 'preload.cjs'), sandbox: true, contextIsolation: true, spellcheck: false,
    },
  });
  ui.once('ready-to-show', () => ui.show());
  ui.loadURL('holdpoint://app/ui/index.html');
  ui.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.webContents.on('will-navigate', (event) => event.preventDefault());
  ui.on('focus', () => redraw());
  ui.on('blur', () => { redraw(); pauseHotkeys(false); });

  const onTheme = () => {
    if (ui && !ui.isDestroyed() && isWindows) ui.setTitleBarOverlay(bar());
  };
  nativeTheme.on('updated', onTheme);

  // Al cerrar se destruye la ventana para no gastar memoria mientras juegas.
  ui.on('close', () => {
    store.flush();
    if (quitting || !store.get().tray) return;
    if (!store.get().trayHint && tray && isWindows) {
      tray.displayBalloon({
        iconType: 'custom', icon: path.join(SRC, 'assets', 'icon.png'),
        title: 'Holdpoint sigue activa',
        content: 'La mira continúa en pantalla. Ábrela o ciérrala desde este icono.',
      });
      store.set({ trayHint: true });
    }
  });
  ui.on('closed', () => {
    nativeTheme.off('updated', onTheme);
    ui = null;
    testing = false;
    if (!quitting && !store.get().tray) app.quit();
    else { redraw(); pauseHotkeys(false); }
  });
}

// ---- Bandeja ----

function updateTray() {
  if (!tray) return;
  const { visible } = store.get();
  tray.setToolTip(visible ? 'Holdpoint: mira visible' : 'Holdpoint: mira oculta');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Holdpoint', click: openUi },
    { type: 'separator' },
    { label: visible ? 'Ocultar mira' : 'Mostrar mira', click: toggle },
    { label: 'Centrar mira', click: center },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]));
}

// ---- Arranque ----

app.whenReady().then(() => {
  protocol.handle('holdpoint', (request) => {
    const file = path.normalize(path.join(SRC, decodeURIComponent(new URL(request.url).pathname)));
    if (!file.startsWith(SRC + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });

  Menu.setApplicationMenu(isWindows ? null : Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]));
  nativeTheme.themeSource = store.get().theme;

  overlay = createOverlay({
    preload: path.join(SRC, 'overlay', 'preload.cjs'),
    url: 'holdpoint://app/overlay/index.html',
  });
  redraw();

  const icon = nativeImage.createFromPath(path.join(SRC, 'assets', isWindows ? 'icon.ico' : 'tray.png'));
  tray = new Tray(icon);
  tray.on('click', () => isWindows && openUi());
  updateTray();
  bindHotkeys();
  openUi();

  const onScreens = () => { redraw({ animate: false }); notify(); };
  screen.on('display-metrics-changed', onScreens);
  screen.on('display-added', onScreens);
  screen.on('display-removed', onScreens);
});

app.on('second-instance', openUi);
app.on('activate', openUi);
app.on('window-all-closed', () => { /* la mira sigue viva en la bandeja */ });
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); store.flush(); });

// ---- Mensajes de la interfaz ----

const ALLOWED = ['current', 'custom', 'visible', 'position', 'hotkeys', 'arrows', 'tray', 'hideInApp', 'theme', 'scene', 'zoom'];

function fromUi(handler) {
  return (event, ...args) => {
    if (!ui || event.sender !== ui.webContents) return undefined;
    return handler(...args);
  };
}

ipcMain.handle('snapshot', fromUi(snapshot));
ipcMain.on('update', fromUi((patch, options) => {
  if (!patch || typeof patch !== 'object') return;
  const safe = Object.fromEntries(Object.entries(patch).filter(([key]) => ALLOWED.includes(key)));
  apply(safe, { tell: Boolean(options?.tell), animate: Boolean(options?.animate) });
}));
ipcMain.on('nudge', fromUi((dx, dy) => nudge(Number(dx) || 0, Number(dy) || 0)));
ipcMain.on('center', fromUi(center));
// Mientras se usa el campo de pruebas la mira real se oculta, para no ver dos.
ipcMain.on('testing', fromUi((on) => { testing = Boolean(on); redraw(); }));
ipcMain.on('hotkeys-pause', fromUi((paused) => { pauseHotkeys(Boolean(paused)); notify(); }));
ipcMain.on('hotkeys-reset', fromUi(() => apply({ hotkeys: { ...HOTKEYS } })));
ipcMain.handle('copy', fromUi((text) => clipboard.writeText(String(text).slice(0, 2000))));
ipcMain.handle('paste', fromUi(async () => String(await clipboard.readText()).slice(0, 2000)));
ipcMain.on('open-data', fromUi(() => { store.flush(); shell.openPath(dataDir); }));
ipcMain.on('open-repo', fromUi(() => shell.openExternal(REPO)));
ipcMain.on('quit', fromUi(() => app.quit()));
