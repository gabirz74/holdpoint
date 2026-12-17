// Estado guardado de la aplicación y su limpieza al leerlo.
import { normalize, isEmpty } from './spec.js';
import { PRESETS } from './presets.js';

export const SCENES = ['nieve', 'desierto', 'bosque', 'noche'];
export const ZOOMS = [1, 3, 6];
export const THEMES = ['system', 'dark', 'light'];
export const HOTKEYS = { toggle: 'F8', next: 'Control+Alt+N', center: 'Control+Alt+C' };
const MAX_CUSTOM = 200;

const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
const pick = (value, options, fallback) => (options.includes(value) ? value : fallback);
const int = (value) => (Number.isFinite(value) ? Math.round(value) : 0);

export function sanitizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const custom = (Array.isArray(s.custom) ? s.custom : [])
    .slice(0, MAX_CUSTOM)
    .map(normalize)
    .filter((spec) => spec.id.startsWith('c:') && !isEmpty(spec));
  const hot = s.hotkeys && typeof s.hotkeys === 'object' ? s.hotkeys : {};
  const pos = s.position && typeof s.position === 'object' ? s.position : {};
  return {
    current: s.current ? normalize(s.current) : normalize(PRESETS[0]),
    custom,
    visible: bool(s.visible, true),
    position: {
      display: Number.isFinite(pos.display) ? pos.display : null,
      dx: int(pos.dx),
      dy: int(pos.dy),
    },
    hotkeys: Object.fromEntries(Object.entries(HOTKEYS).map(([action, def]) => [
      action, typeof hot[action] === 'string' && hot[action].length < 60 ? hot[action] : def,
    ])),
    arrows: bool(s.arrows, false),
    tray: bool(s.tray, true),
    hideInApp: bool(s.hideInApp, false),
    trayHint: bool(s.trayHint, false),
    theme: pick(s.theme, THEMES, 'system'),
    scene: pick(s.scene, SCENES, 'bosque'),
    zoom: pick(s.zoom, ZOOMS, 3),
  };
}
