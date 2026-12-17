// Definición de una mira: campos, límites, limpieza y códigos para compartir.
// Todas las medidas están en píxeles físicos de la pantalla.

export const LIMITS = {
  opacity: [0.1, 1, 0.05],
  lenX: [0, 120, 1],
  lenY: [0, 120, 1],
  thick: [1, 24, 1],
  gap: [0, 80, 1],
  rotation: [0, 90, 1],
  dotSize: [1, 40, 1],
  ringRadius: [2, 120, 1],
  ringThick: [1, 16, 1],
  ringCuts: [0, 4, 1],
  ringCutSize: [5, 80, 1],
  chevSize: [4, 60, 1],
  chevThick: [1, 12, 1],
  outThick: [1, 6, 1],
  outOpacity: [0.1, 1, 0.05],
};

export const DEFAULTS = {
  color: '#ffffff', opacity: 1,
  lines: false, lenX: 6, lenY: 6, thick: 2, gap: 4,
  up: true, right: true, down: true, left: true,
  rounded: false, rotation: 0,
  dot: false, dotSize: 4, dotRound: false,
  ring: false, ringRadius: 14, ringThick: 2, ringCuts: 0, ringCutSize: 30,
  chev: false, chevSize: 12, chevThick: 2,
  outline: false, outThick: 1, outOpacity: 0.8, outColor: '#000000',
};

const FIELDS = Object.keys(DEFAULTS);
const HEX = /^#[0-9a-f]{6}$/i;

function clean(key, value) {
  const fallback = DEFAULTS[key];
  if (typeof fallback === 'boolean') return typeof value === 'boolean' ? value : fallback;
  if (typeof fallback === 'string') return HEX.test(value) ? value.toLowerCase() : fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const [min, max, step] = LIMITS[key];
  const snapped = Math.round(value / step) * step;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(2));
}

export function normalize(input) {
  const source = input && typeof input === 'object' ? input : {};
  const spec = {};
  for (const key of FIELDS) spec[key] = clean(key, source[key]);
  spec.id = typeof source.id === 'string' ? source.id.slice(0, 60) : '';
  spec.name = cleanName(source.name);
  return spec;
}

export function cleanName(name) {
  const text = typeof name === 'string' ? name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 32) : '';
  return text || 'Sin nombre';
}

export function sameShape(a, b) {
  return FIELDS.every((key) => a[key] === b[key]);
}

export function isEmpty(spec) {
  const arms = spec.up || spec.right || spec.down || spec.left;
  const lines = spec.lines && arms && (spec.lenX > 0 || spec.lenY > 0);
  return !(lines || spec.dot || spec.ring || spec.chev);
}

// Distancia máxima del centro a cualquier punto dibujado.
export function reach(spec) {
  let r = 0;
  if (spec.lines) r = Math.max(r, Math.hypot(spec.gap + Math.max(spec.lenX, spec.lenY), spec.thick));
  if (spec.dot) r = Math.max(r, spec.dotSize * 0.71);
  if (spec.ring) r = Math.max(r, spec.ringRadius + spec.ringThick);
  if (spec.chev) r = Math.max(r, spec.chevSize * 1.5 + spec.chevThick * 2);
  return Math.ceil(r + (spec.outline ? spec.outThick * 2 : 0) + 2);
}

// ---- Códigos para compartir: HP1-<base64url de los campos en orden fijo> ----

const PREFIX = 'HP1-';
const OLD_PREFIX = 'CRU1-'; // códigos de la versión 1

export function encode(spec) {
  const values = FIELDS.map((key) => {
    const v = spec[key];
    return typeof v === 'boolean' ? Number(v) : typeof v === 'string' ? v.slice(1) : v;
  });
  const bytes = new TextEncoder().encode(JSON.stringify([cleanName(spec.name), ...values]));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function decode(code) {
  const text = String(code ?? '').trim();
  const prefix = [PREFIX, OLD_PREFIX].find((p) => text.startsWith(p));
  if (!prefix || text.length > 2000) return null;
  try {
    const binary = atob(text.slice(prefix.length).replaceAll('-', '+').replaceAll('_', '/'));
    const list = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    if (!Array.isArray(list) || list.length !== FIELDS.length + 1) return null;
    const raw = { name: list[0] };
    FIELDS.forEach((key, i) => {
      const v = list[i + 1];
      raw[key] = typeof DEFAULTS[key] === 'boolean' ? v === 1 : typeof DEFAULTS[key] === 'string' ? `#${v}` : v;
    });
    const spec = normalize(raw);
    return isEmpty(spec) ? null : spec;
  } catch {
    return null;
  }
}

// ---- Interpolación entre dos miras, para las animaciones ----

const BOOL_GROUPS = { lines: ['lenX', 'lenY'], dot: ['dotSize'], ring: ['ringThick'], chev: ['chevThick'] };

function mixColor(a, b, t) {
  const at = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return '#' + [1, 3, 5]
    .map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0'))
    .join('');
}

export function mix(a, b, t) {
  if (t >= 1) return b;
  const out = { ...b };
  for (const key of FIELDS) {
    if (typeof DEFAULTS[key] === 'number') out[key] = a[key] + (b[key] - a[key]) * t;
    else if (typeof DEFAULTS[key] === 'string') out[key] = mixColor(a[key], b[key], t);
  }
  // Las partes que aparecen crecen desde cero y las que se van encogen hasta cero.
  for (const [flag, sizes] of Object.entries(BOOL_GROUPS)) {
    if (a[flag] === b[flag]) continue;
    out[flag] = true;
    for (const size of sizes) out[size] = b[flag] ? b[size] * t : a[size] * (1 - t);
  }
  if (a.outline !== b.outline) {
    out.outline = true;
    out.outOpacity = b.outline ? b.outOpacity * t : a.outOpacity * (1 - t);
  }
  return out;
}
