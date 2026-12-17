import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULTS, LIMITS, decode, encode, isEmpty, mix, normalize, reach, sameShape } from '../src/shared/spec.js';
import { PRESETS } from '../src/shared/presets.js';
import { centerOf, clampOffset, realSize, windowSize } from '../src/shared/screen-math.js';
import { sanitizeState } from '../src/shared/state.js';
import { createStore } from '../src/main/store.js';

test('los presets son válidos, visibles y con identificador único', () => {
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, PRESETS.length);
  for (const p of PRESETS) {
    assert.ok(!isEmpty(p), p.name);
    assert.ok(p.note.length > 10, p.name);
    assert.ok(sameShape(p, normalize(p)), p.name);
  }
});

test('ninguna forma está repetida', () => {
  const seen = new Map();
  for (const p of PRESETS) {
    const key = encode({ ...p, name: 'x' });
    assert.ok(!seen.has(key), `${p.name} es igual que ${seen.get(key)}`);
    seen.set(key, p.name);
  }
});

test('un código compartido reproduce la misma mira', () => {
  for (const p of PRESETS) {
    const back = decode(encode(p));
    assert.ok(sameShape(p, back), p.name);
    assert.equal(back.name, p.name);
  }
  assert.equal(decode(encode({ ...PRESETS[0], name: 'Ñandú 🎯' })).name, 'Ñandú 🎯');
});

test('los códigos rotos o ajenos se rechazan', () => {
  for (const bad of ['', null, 'hola', 'HP1-', 'HP1-%%%', 'CSGO-AAAA', `HP1-${btoa('[1,2]')}`, `HP1-${'A'.repeat(5000)}`]) assert.equal(decode(bad), null);
});

test('los valores fuera de rango se corrigen', () => {
  const s = normalize({ thick: 999, gap: -4, color: 'rojo', lines: 'sí', opacity: NaN });
  assert.equal(s.thick, LIMITS.thick[1]);
  assert.equal(s.gap, 0);
  assert.equal(s.color, DEFAULTS.color);
  assert.equal(s.lines, false);
  assert.equal(s.opacity, 1);
});

test('la transición empieza y acaba en las miras correctas', () => {
  const [a, b] = [PRESETS[0], PRESETS.find((p) => p.ring)];
  assert.equal(mix(a, b, 1), b);
  assert.equal(mix(a, b, 0).color, a.color);
  assert.equal(mix(a, b, 0).ringThick, 0);
});

test('el centro es exacto con cualquier escalado de Windows', () => {
  const screens = [[1920, 1080], [2560, 1440], [3840, 2160], [1366, 768], [3440, 1440], [2560, 1600], [1680, 1050], [1080, 1920], [1600, 900]];
  for (const [w, h] of screens) {
    for (const scale of [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5]) {
      for (const round of [Math.round, Math.floor, Math.ceil]) {
        const back = { x: 0, y: 0, width: Math.round(round(w / scale) * scale), height: Math.round(round(h / scale) * scale) };
        if (Math.abs(back.width - w) > 2 || Math.abs(back.height - h) > 2) continue;
        assert.deepEqual(centerOf(back), { x: w / 2, y: h / 2 }, `${w}x${h} al ${scale * 100} %`);
      }
    }
  }
  assert.deepEqual(centerOf({ x: 1920, y: -200, width: 2560, height: 1440 }), { x: 3200, y: 520 });
  assert.equal(realSize(1000), 1000);
});

test('la mira no se puede perder fuera de la pantalla', () => {
  assert.equal(clampOffset(99999, 1920), 960);
  assert.equal(clampOffset(-99999, 1920), -960);
  assert.equal(clampOffset('x', 1920), 0);
});

test('la ventana siempre contiene la mira entera', () => {
  for (const p of PRESETS) assert.ok(windowSize(reach(p)) >= reach(p) * 2, p.name);
  const max = normalize({ ...DEFAULTS, lines: true, ring: true, outline: true, ...Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, v[1]])) });
  assert.ok(windowSize(reach(max)) >= reach(max) * 2);
});

test('el estado dañado no rompe el arranque', () => {
  for (const raw of [null, [], 'x', { current: 5, custom: [{}, null, 3], hotkeys: 'F8', position: [] }]) {
    const s = sanitizeState(raw);
    assert.ok(s.current && Array.isArray(s.custom) && s.hotkeys.toggle === 'F8');
    assert.equal(s.custom.length, 0);
  }
});

test('se guarda y se recupera; un archivo dañado se aparta', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holdpoint-'));
  const file = path.join(dir, 'holdpoint.json');
  const store = createStore(file, sanitizeState);
  store.set({ position: { display: null, dx: 7, dy: -3 } });
  store.flush();
  assert.equal(createStore(file, sanitizeState).get().position.dx, 7);
  fs.writeFileSync(file, '{roto');
  assert.equal(createStore(file, sanitizeState).get().position.dx, 0);
  assert.ok(fs.existsSync(`${file}.copia`));
  fs.rmSync(dir, { recursive: true });
});

test('la versión 1 se actualiza sin perder nada', () => {
  const old = { ...PRESETS[0], id: 'p:tres-dos-uno', name: 'Tres dos uno' };
  const mine = { ...PRESETS[5], id: 'c:mia', name: 'La mía' };
  const s = sanitizeState({ current: old, custom: [mine], zoom: 6, scene: 'bosque', theme: 'system' });
  assert.equal(s.current.name, PRESETS[0].name);
  assert.equal(s.current.id, PRESETS[0].id);
  assert.equal(s.custom[0].name, 'La mía');
  assert.deepEqual([s.zoom, s.scene, s.theme], [2, 'nave', 'dark']);
  assert.deepEqual(sanitizeState(s), s);
  assert.ok(sameShape(decode(encode(mine).replace('HP1-', 'CRU1-')), mine));
});
