// Estado guardado de la aplicación y su limpieza al leerlo.
import { normalize, isEmpty, sameShape } from './spec.js';
import { PRESETS } from './presets.js';

export const SCENES = ['nave', 'aerodromo', 'desierto', 'nieve', 'noche'];
export const ZOOMS = [1, 2, 4];
export const THEMES = ['system', 'dark', 'light'];
export const HOTKEYS = { toggle: 'F8', next: 'Control+Alt+N', center: 'Control+Alt+C' };
const MAX_CUSTOM = 200;

const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
const pick = (value, options, fallback) => (options.includes(value) ? value : fallback);
const int = (value) => (Number.isFinite(value) ? Math.round(value) : 0);

// La versión 1 usaba otros nombres: si la mira no se había tocado, pasa a la equivalente.
function readCurrent(raw, old) {
  if (!raw) return normalize(PRESETS[0]);
  const spec = normalize(raw);
  const same = old && spec.id.startsWith('p:') && PRESETS.find((p) => sameShape(p, spec));
  return same ? normalize(same) : spec;
}

export function sanitizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const old = s.version !== 2;
  const custom = (Array.isArray(s.custom) ? s.custom : [])
    .slice(0, MAX_CUSTOM)
    .map(normalize)
    .filter((spec) => spec.id.startsWith('c:') && !isEmpty(spec));
  const hot = s.hotkeys && typeof s.hotkeys === 'object' ? s.hotkeys : {};
  const pos = s.position && typeof s.position === 'object' ? s.position : {};
  return {
    version: 2,
    current: readCurrent(s.current, old),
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
    theme: old ? 'dark' : pick(s.theme, THEMES, 'dark'),
    scene: old ? 'nave' : pick(s.scene, SCENES, 'nave'),
    zoom: pick(s.zoom, ZOOMS, 2),
  };
}
