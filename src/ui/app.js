import { drawCrosshair } from '../shared/draw.js';
import { createTween } from '../shared/tween.js';
import { DEFAULTS, LIMITS, cleanName, decode, encode, isEmpty, normalize, reach, sameShape } from '../shared/spec.js';
import { PRESETS } from '../shared/presets.js';
import { MAPS, createRange } from './range.js';

const api = window.holdpoint;
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let snap = await api.snapshot();
let state = snap.state;

// ---- Ayudas para crear elementos ----

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

function update(patch, options) {
  Object.assign(state, patch);
  api.update(patch, options);
}

let toastTimer;
function toast(text, action) {
  $('toast-text').textContent = text;
  $('toast-action').hidden = !action;
  if (action) {
    $('toast-action').textContent = action.label;
    $('toast-action').onclick = () => { $('toast').classList.remove('on'); action.run(); };
  }
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), action ? 6000 : 2600);
}

// Selector con una pieza que se desliza hasta la opción elegida.
function segmented(host, options, get, set) {
  host.classList.add('seg');
  const thumb = h('span', { class: 'thumb' });
  const buttons = options.map(([value, label, aria]) => h('button', {
    role: 'radio', ...(aria ? { 'aria-label': aria } : {}), onclick: () => { set(value); sync(); },
  }, label));
  host.replaceChildren(thumb, ...buttons);
  function sync() {
    options.forEach(([value], i) => {
      const on = value === get();
      buttons[i].setAttribute('aria-checked', String(on));
      if (on && buttons[i].offsetWidth) {
        thumb.style.width = `${buttons[i].offsetWidth}px`;
        thumb.style.transform = `translateX(${buttons[i].offsetLeft}px)`;
      }
    });
  }
  new ResizeObserver(sync).observe(host);
  sync();
  return sync;
}

// ---- Mira actual ----

const PART_HINT = 'Mira propia.';
const original = (id) => state.custom.find((s) => s.id === id) ?? PRESETS.find((s) => s.id === id);
const isCustom = () => state.custom.some((s) => s.id === state.current.id);
const isModified = () => {
  const base = original(state.current.id);
  return base ? !sameShape(base, state.current) || base.name !== state.current.name : !isEmpty(state.current);
};

function setCurrent(spec, { animate = true } = {}) {
  update({ current: normalize(spec) }, { animate });
  paintStage(animate);
  syncInfo();
  syncSelection();
  syncEditor();
}

function select(spec) {
  const before = state.current;
  const lost = isModified() && before.id !== spec.id;
  setCurrent(spec);
  if (lost) toast(`«${before.name}» tenía cambios sin guardar`, { label: 'Recuperar', run: () => setCurrent(before) });
}

const edit = (patch, options) => setCurrent({ ...state.current, ...patch }, options);

// ---- Zona de pruebas ----

const stage = $('stage');
const preview = $('preview');
const pctx = preview.getContext('2d');
const tween = createTween(220);
const range = createRange($('world'), {
  onHit: () => { hits += 1; },
  onReady: () => $('world').classList.remove('loading'),
});

function paintPreview() {
  const { spec, moving } = tween.value();
  if (!spec || !preview.width) return;
  drawCrosshair(pctx, spec, preview.width / 2, preview.height / 2, stage.matches(':fullscreen') ? 1 : state.zoom, { snap: !moving });
}

function paintStage(animate) {
  tween.go(state.current, true, animate, paintPreview);
  $('stage-empty').hidden = !isEmpty(state.current);
}

new ResizeObserver(([entry]) => {
  const box = entry.devicePixelContentBoxSize?.[0];
  preview.width = box ? box.inlineSize : Math.round(entry.contentRect.width * devicePixelRatio);
  preview.height = box ? box.blockSize : Math.round(entry.contentRect.height * devicePixelRatio);
  range?.resize(preview.width, preview.height);
  paintPreview();
}).observe(preview);

// Con el ratón capturado se mira alrededor en 360°, como en un juego.
const live = () => document.pointerLockElement === stage;

async function showMap(name) {
  for (const b of $('maps').children) b.setAttribute('aria-checked', String(b.dataset.map === name));
  $('world').classList.add('loading');
  try {
    if (!range) throw new Error('sin WebGL');
    await range.load(name);
  } catch {
    // Sin aceleración gráfica queda una foto fija del entorno.
    $('world').classList.add('still');
    $('world').style.backgroundImage = `url(../assets/maps/${name}.jpg)`;
    $('enter').hidden = true;
    $('world').classList.remove('loading');
  }
}

let hits = 0, shots = 0;
const showHits = () => { $('hits').textContent = `${hits} de ${shots} impactos`; };
const enter = () => Promise.resolve(stage.requestPointerLock()).catch(() => toast('Espera un segundo y vuelve a entrar'));

$('enter').addEventListener('click', enter);
$('full').hidden = !range;
$('full').addEventListener('click', async () => {
  await stage.requestFullscreen();
  enter();
});
stage.addEventListener('fullscreenchange', paintPreview);
document.addEventListener('pointerlockchange', () => {
  const on = live();
  stage.classList.toggle('live', on);
  range.setActive(on);
  api.testing(on);
  if (on) { hits = shots = 0; showHits(); stage.focus(); }
  else if (document.fullscreenElement) document.exitFullscreen();
});
document.addEventListener('mousemove', (event) => { if (live()) range.look(event.movementX, event.movementY); });
document.addEventListener('mousedown', (event) => {
  if (!live()) return;
  if (event.button === 2) range.aim(true);
  if (event.button === 0) { shots += 1; range.shoot(); showHits(); }
});
document.addEventListener('mouseup', (event) => { if (event.button === 2) range?.aim(false); });
stage.addEventListener('contextmenu', (event) => event.preventDefault());

$('maps').append(...Object.entries(MAPS).map(([name, m]) => h('button', {
  role: 'radio', 'aria-label': m.label, title: m.label, 'data-map': name, style: `--img:url(../assets/maps/${name}-mini.jpg)`,
  onclick: () => { if (state.scene !== name) { update({ scene: name }); showMap(name); } },
})));
segmented($('zooms'), [[1, '1×', 'Tamaño real'], [2, '2×', 'Aumento de 2'], [4, '4×', 'Aumento de 4']],
  () => state.zoom, (zoom) => { update({ zoom }); paintPreview(); });

// ---- Nombre, descripción e interruptor ----

const keyLabel = (accelerator) => accelerator
  ? accelerator.replace('Control', 'Ctrl').replace('Shift', 'Mayús').replace('Super', 'Win').replace('Up', '↑').replace('Down', '↓').replace('Left', '←').replace('Right', '→').replaceAll('+', ' + ')
  : 'Sin atajo';

function swapText(node, text) {
  if (node.textContent === text) return;
  node.textContent = text;
  node.classList.remove('swap');
  void node.offsetWidth;
  node.classList.add('swap');
}

function syncInfo() {
  const { current } = state;
  const preset = PRESETS.find((p) => p.id === current.id);
  swapText($('now-name'), current.name);
  const note = isModified()
    ? (isCustom() ? 'Tiene cambios sin guardar.' : 'Modificada. Guárdala en Mías para conservarla.')
    : preset?.note ?? PART_HINT;
  swapText($('now-note'), note);
}

function syncPower() {
  $('power').setAttribute('aria-checked', String(state.visible));
  $('power-label').textContent = state.visible ? 'Mira visible' : 'Mira oculta';
  $('power-key').textContent = keyLabel(state.hotkeys.toggle);
}
$('power').addEventListener('click', () => { update({ visible: !state.visible }, { animate: true }); syncPower(); });

// ---- Pestañas ----

const TABS = ['editor', 'posicion'];
let tab = 'editor';

function moveInk(animate = true) {
  const button = $('tabs').querySelector('[aria-selected=true]');
  const ink = $('tab-ink');
  if (!animate) ink.style.transition = 'none';
  ink.style.transform = `translateX(${button.offsetLeft}px) scaleX(${button.offsetWidth})`;
  if (!animate) { void ink.offsetWidth; ink.style.transition = ''; }
}

function openTab(name) {
  const dir = Math.sign(TABS.indexOf(name) - TABS.indexOf(tab)) || 1;
  const changed = name !== tab;
  tab = name;
  for (const button of $('tabs').querySelectorAll('button')) {
    const on = button.dataset.tab === name;
    button.setAttribute('aria-selected', String(on));
    button.tabIndex = on ? 0 : -1;
  }
  for (const id of TABS) {
    const panel = $(`p-${id}`);
    panel.hidden = id !== name;
    panel.style.setProperty('--dir', dir);
    panel.classList.toggle('in', id === name && changed);
  }
  moveInk();
  if (name === 'editor') syncEditor();
  if (name === 'posicion') syncPosition();
}
$('tabs').addEventListener('click', (event) => {
  const name = event.target.closest('[data-tab]')?.dataset.tab;
  if (name) openTab(name);
});
$('tabs').addEventListener('keydown', (event) => {
  const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!move) return;
  openTab(TABS[(TABS.indexOf(tab) + move + TABS.length) % TABS.length]);
  $('tabs').querySelector('[aria-selected=true]').focus();
});

// ---- Lista de miras ----

const FILTERS = [
  ['top', 'Más usadas'], ['cruces', 'Cruces'], ['puntos', 'Puntos'],
  ['circulos', 'Círculos'], ['formas', 'Formas'], ['mias', 'Mías'],
];
let filter = 'top';
const frame = h('div', { class: 'frame off' });
const bright = (hex) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) / 3;

function thumbnail(spec) {
  const canvas = h('canvas');
  canvas.width = canvas.height = 184;
  const scale = Math.max(1, Math.min(8, Math.floor(82 / reach(spec))));
  drawCrosshair(canvas.getContext('2d'), spec, 92, 92, scale);
  return canvas;
}

function tile(spec, i) {
  const node = h('div', { class: 'tile', style: `--i:${Math.min(i, 14)}`, 'data-id': spec.id },
    h('button', { role: 'option', title: spec.note ?? spec.name, onclick: () => select(spec) },
      h('span', { class: `glass${bright(spec.color) < 60 ? ' pale' : ''}` }, thumbnail(spec)),
      h('span', { class: 'label' }, spec.name)));
  if (spec.id.startsWith('c:')) {
    node.append(h('button', {
      class: 'del', 'aria-label': `Borrar ${spec.name}`, title: 'Borrar',
      html: '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>', onclick: () => remove(spec),
    }));
  }
  return node;
}

function renderGrid() {
  for (const chip of $('filters').children) chip.setAttribute('aria-checked', String(chip.dataset.filter === filter));
  const list = filter === 'top' ? PRESETS.filter((p) => p.top)
    : filter === 'mias' ? state.custom : PRESETS.filter((p) => p.cat === filter);
  const tiles = list.map(tile);
  if (filter === 'mias') {
    tiles.unshift(h('div', { class: 'tile new', style: '--i:0' }, h('button', { onclick: startBlank },
      h('span', { class: 'glass', html: '<svg viewBox="0 0 28 28"><path d="M14 4v20M4 14h20"/></svg>' }),
      h('span', { class: 'label' }, 'Nueva mira'))));
    if (!state.custom.length) tiles.push(h('p', { class: 'hint' }, 'Crea una mira nueva, o cambia cualquiera de la biblioteca y pulsa «Guardar en Mías».'));
  }
  frame.classList.add('off');
  $('grid').replaceChildren(frame, ...tiles);
  syncSelection(false);
}

// El marco amarillo viaja de una miniatura a otra.
function syncSelection(animate = true) {
  let found = null;
  for (const node of $('grid').querySelectorAll('[data-id]')) {
    const on = node.dataset.id === state.current.id;
    node.firstChild.setAttribute('aria-selected', String(on));
    if (on) found = node;
  }
  const glass = found?.querySelector('.glass');
  const wasOff = frame.classList.contains('off');
  frame.classList.toggle('off', !glass);
  if (!glass || !glass.offsetWidth) return;
  frame.classList.toggle('still', !animate || wasOff);
  frame.style.width = frame.style.height = `${glass.offsetWidth + 8}px`;
  frame.style.transform = `translate(${found.offsetLeft - 4}px, ${found.offsetTop - 4}px)`;
}
new ResizeObserver(() => syncSelection(false)).observe($('grid'));

$('filters').append(...FILTERS.map(([id, label]) => h('button', {
  role: 'radio', 'data-filter': id, onclick: () => { filter = id; renderGrid(); },
}, label)));

function remove(spec) {
  const index = state.custom.findIndex((s) => s.id === spec.id);
  update({ custom: state.custom.filter((s) => s.id !== spec.id) });
  renderGrid();
  syncInfo();
  toast(`«${spec.name}» borrada`, {
    label: 'Deshacer',
    run() {
      const custom = [...state.custom];
      custom.splice(index, 0, spec);
      update({ custom });
      renderGrid();
      syncInfo();
    },
  });
}

const newId = () => `c:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function startBlank() {
  select({ ...DEFAULTS, lines: true, outline: true, id: '', name: 'Mi mira' });
  openTab('editor');
}

// ---- Editor ----

const editor = { syncs: [] };

function slider(key, label, { percent = false, when } = {}) {
  const [min, max, step] = LIMITS[key];
  const show = (v) => (percent ? Math.round(v * 100) : v);
  const range = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  const num = h('input', { type: 'number', class: 'num', min: String(show(min)), max: String(show(max)), 'aria-label': `${label}, valor` });
  const put = (value) => {
    const patch = { [key]: value };
    if (editor.linked && key === 'lenX') patch.lenY = value;
    if (editor.linked && key === 'lenY') patch.lenX = value;
    edit(patch, { animate: false });
  };
  range.addEventListener('input', () => put(Number(range.value)));
  num.addEventListener('change', () => { put(Number(num.value) / (percent ? 100 : 1)); });
  const row = h('div', { class: 'field' }, h('span', {}, label), range, num);
  editor.syncs.push((s) => {
    range.value = String(s[key]);
    range.style.setProperty('--fill', `${((s[key] - min) / (max - min)) * 100}%`);
    if (document.activeElement !== num || Number(num.value) !== show(s[key])) num.value = String(show(s[key]));
    if (when) row.hidden = !when(s);
  });
  return row;
}

function toggleButton(label, get, set) {
  const button = h('button', { class: 'switch', role: 'switch', 'aria-label': label, onclick: () => set(!get()) });
  const sync = () => button.setAttribute('aria-checked', String(get()));
  sync();
  return { button, sync };
}

function flagRow(key, label) {
  const { button, sync } = toggleButton(label, () => state.current[key], (v) => edit({ [key]: v }));
  editor.syncs.push(sync);
  return h('div', { class: 'line' }, h('span', {}, label), button);
}

function group(title, flag, ...rows) {
  const fold = h('div', { class: 'fold' }, h('div', {}, h('div', { class: 'stack' }, ...rows)));
  const header = h('header', {}, h('h3', {}, title));
  if (flag) {
    const { button, sync } = toggleButton(title, () => state.current[flag], (v) => edit({ [flag]: v }));
    header.append(button);
    editor.syncs.push(() => { sync(); fold.classList.toggle('open', state.current[flag]); });
  } else fold.classList.add('open');
  return h('section', { class: 'group' }, header, fold);
}

const SWATCHES = [
  ['#ffffff', 'Blanco'], ['#00ffff', 'Cian'], ['#00ff00', 'Verde'], ['#ffff00', 'Amarillo'],
  ['#ff3b3b', 'Rojo'], ['#ff4dff', 'Magenta'], ['#ff9a1f', 'Naranja'], ['#000000', 'Negro'],
];

function colorPicker(key, swatches) {
  const buttons = swatches.map(([value, name]) => h('button', {
    class: 'sw', role: 'radio', 'aria-label': name, title: name, style: `--c:${value}`, 'data-v': value,
    onclick: () => edit({ [key]: value }),
  }));
  const native = h('input', { type: 'color', 'aria-label': 'Elegir otro color', oninput: () => edit({ [key]: native.value }, { animate: false }) });
  const hex = h('input', { type: 'text', class: 'num hex', maxlength: '7', 'aria-label': 'Color en hexadecimal', spellcheck: 'false' });
  hex.addEventListener('change', () => {
    const text = `#${hex.value.replace('#', '').trim()}`.toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(text)) edit({ [key]: text });
    else { hex.value = state.current[key]; toast('Escribe el color así: #00ffcc'); }
  });
  editor.syncs.push((s) => {
    for (const b of buttons) b.setAttribute('aria-checked', String(b.dataset.v === s[key]));
    native.value = s[key];
    if (document.activeElement !== hex) hex.value = s[key];
  });
  return h('div', { class: 'colors', role: 'radiogroup', 'aria-label': 'Color' }, ...buttons,
    h('span', { class: 'pick', title: 'Otro color' }, native), hex);
}

function armsPicker() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'arms');
  const names = { up: 'Brazo de arriba', right: 'Brazo derecho', down: 'Brazo de abajo', left: 'Brazo izquierdo' };
  svg.innerHTML = Object.entries(names).map(([arm, name], i) => `<path data-arm="${arm}" role="checkbox" tabindex="0" aria-label="${name}" transform="rotate(${i * 90} 50 50)" d="M40 4h20v30H40z"/>`).join('') + '<circle cx="50" cy="50" r="6"/>';
  const flip = (node) => node && edit({ [node.dataset.arm]: !state.current[node.dataset.arm] });
  svg.addEventListener('click', (event) => flip(event.target.closest('path')));
  svg.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); flip(event.target.closest('path')); }
  });
  editor.syncs.push((s) => svg.querySelectorAll('path').forEach((p) => p.setAttribute('aria-checked', String(s[p.dataset.arm]))));
  return h('div', { class: 'line' }, h('span', {}, 'Brazos visibles'), svg);
}

function shapeRow() {
  const host = h('div', { role: 'radiogroup', 'aria-label': 'Forma del punto' });
  const sync = segmented(host, [[false, 'Cuadrado'], [true, 'Redondo']], () => state.current.dotRound, (v) => edit({ dotRound: v }));
  editor.syncs.push(sync);
  return h('div', { class: 'line' }, h('span', {}, 'Forma'), host);
}

function linkRow() {
  const { button, sync } = toggleButton('Ancho y alto iguales', () => editor.linked, (v) => {
    editor.linked = v;
    if (v) edit({ lenY: state.current.lenX });
    sync();
  });
  editor.syncs.push(sync);
  return h('div', { class: 'line' }, h('span', {}, 'Ancho y alto iguales'), button);
}

function buildEditor() {
  editor.linked = state.current.lenX === state.current.lenY;
  const name = h('input', { class: 'text', type: 'text', maxlength: '32', 'aria-label': 'Nombre de la mira', spellcheck: 'false' });
  name.addEventListener('input', () => {
    update({ current: { ...state.current, name: cleanName(name.value) } });
    syncInfo();
    syncSave();
  });
  name.addEventListener('keydown', (event) => { if (event.key === 'Enter') { name.blur(); save(false); } });

  const main = h('button', { class: 'btn main grow', onclick: () => save(false) });
  const copy = h('button', { class: 'btn', onclick: () => save(true) }, 'Guardar como nueva');
  const syncSave = () => {
    const empty = isEmpty(state.current);
    main.textContent = isCustom() ? 'Guardar cambios' : 'Guardar en Mías';
    main.disabled = empty || (isCustom() && !isModified());
    copy.hidden = !isCustom();
    copy.disabled = empty;
  };
  editor.syncs.push((s) => { if (document.activeElement !== name) name.value = s.name; syncSave(); });

  $('p-editor').append(
    h('div', { class: 'save' }, name,
      h('div', { class: 'row' }, main, copy),
      h('div', { class: 'row three' },
        h('button', { class: 'btn grow', onclick: startBlank }, 'Nueva'),
        h('button', { class: 'btn grow', onclick: share, title: 'Copia un código para pasar esta mira a otra persona' }, 'Copiar código'),
        h('button', { class: 'btn grow', onclick: importCode, title: 'Carga la mira de un código copiado' }, 'Pegar código'))),
    group('Color', null, colorPicker('color', SWATCHES), slider('opacity', 'Opacidad', { percent: true })),
    group('Líneas', 'lines',
      slider('lenX', 'Ancho'), slider('lenY', 'Altura'), linkRow(), slider('thick', 'Grosor'),
      slider('gap', 'Hueco central'), slider('rotation', 'Giro'), armsPicker(), flagRow('rounded', 'Puntas redondeadas')),
    group('Punto', 'dot', slider('dotSize', 'Tamaño'), shapeRow()),
    group('Círculo', 'ring', slider('ringRadius', 'Radio'), slider('ringThick', 'Grosor'),
      slider('ringCuts', 'Cortes'), slider('ringCutSize', 'Tamaño del corte', { when: (s) => s.ringCuts > 0 })),
    group('Flecha', 'chev', slider('chevSize', 'Tamaño'), slider('chevThick', 'Grosor')),
    group('Contorno', 'outline', colorPicker('outColor', [['#000000', 'Negro'], ['#ffffff', 'Blanco']]),
      slider('outThick', 'Grosor'), slider('outOpacity', 'Opacidad', { percent: true })),
  );
}

function syncEditor() {
  if (editor.linked && state.current.lenX !== state.current.lenY) editor.linked = false;
  for (const sync of editor.syncs) sync(state.current);
}

function save(asNew) {
  if (isEmpty(state.current)) return;
  const spec = normalize(state.current);
  if (!asNew && isCustom()) {
    update({ custom: state.custom.map((s) => (s.id === spec.id ? spec : s)) });
    toast('Cambios guardados');
  } else {
    if (asNew && state.custom.some((s) => s.name === spec.name)) spec.name = cleanName(`${spec.name.slice(0, 28)} 2`);
    spec.id = newId();
    update({ custom: [spec, ...state.custom], current: spec });
    toast(`«${spec.name}» guardada en Mías`);
  }
  filter = 'mias';
  renderGrid();
  syncInfo();
  syncEditor();
}

async function share() {
  await api.copy(encode(state.current));
  toast('Código copiado. Pégalo donde quieras');
}

async function importCode() {
  const spec = decode(await api.paste());
  if (!spec) { toast('No hay ningún código de mira copiado. Empiezan por HP1-'); return; }
  select({ ...spec, id: '' });
  toast(`«${spec.name}» cargada. Guárdala si te gusta`);
}

// ---- Posición ----

const pos = {};

function buildPosition() {
  pos.step = 1;
  const names = { up: 'Arriba', right: 'Derecha', down: 'Abajo', left: 'Izquierda' };
  const icons = { up: 'M4 10l4-4 4 4', right: 'M6 4l4 4-4 4', down: 'M4 6l4 4 4-4', left: 'M10 4L6 8l4 4' };
  const dpad = h('div', { class: 'dpad' },
    ...Object.entries(names).map(([dir, label]) => h('button', { class: 'arm', 'data-dir': dir, 'aria-label': `Mover: ${label}`, html: `<svg class="i" viewBox="0 0 16 16"><path d="${icons[dir]}"/></svg>` })),
    h('button', { class: 'mid', 'aria-label': 'Centrar en la pantalla', title: 'Centrar en la pantalla', html: '<svg class="i" viewBox="0 0 16 16"><circle cx="8" cy="8" r="4"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"/></svg>' }));
  const moves = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const go = (dir, step = pos.step) => api.nudge(moves[dir][0] * step, moves[dir][1] * step);
  let repeat;
  const stop = () => { clearTimeout(repeat); clearInterval(repeat); };
  dpad.addEventListener('pointerdown', (event) => {
    const dir = event.target.closest('.arm')?.dataset.dir;
    if (!dir || event.button !== 0) return;
    go(dir);
    repeat = setTimeout(() => { repeat = setInterval(() => go(dir), 45); }, 320);
  });
  window.addEventListener('pointerup', stop);
  window.addEventListener('blur', stop);
  dpad.addEventListener('click', (event) => { if (event.target.closest('.mid')) center(); });
  dpad.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.target.closest('.mid')) center();
    else go(event.target.closest('.arm').dataset.dir);
  });
  // Con esta pestaña abierta también valen las flechas del teclado.
  window.addEventListener('keydown', (event) => {
    if (tab !== 'posicion' || $('settings').open || event.target.matches('input, [role=tab]') || event.ctrlKey || event.altKey) return;
    const dir = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' }[event.key];
    if (!dir) return;
    event.preventDefault();
    const node = dpad.querySelector(`[data-dir=${dir}]`);
    node.classList.add('press');
    setTimeout(() => node.classList.remove('press'), 120);
    go(dir, event.shiftKey ? 10 : pos.step);
  });

  const axis = (key, label) => {
    const input = h('input', { type: 'number', class: 'num', 'aria-label': label });
    input.addEventListener('change', () => move({ [key]: Number(input.value) || 0 }));
    pos[key] = input;
    return h('label', {}, label, input);
  };
  const steps = h('div', { role: 'radiogroup', 'aria-label': 'Píxeles por pulsación' });
  segmented(steps, [[1, '1'], [10, '10'], [50, '50']], () => pos.step, (v) => { pos.step = v; });

  pos.map = h('div', { class: 'map' }, h('i'));
  const drag = (event) => {
    const box = pos.map.getBoundingClientRect();
    const s = activeScreen();
    const at = (value, size, real) => {
      const off = Math.round((value / size - 0.5) * real);
      return Math.abs(off) < real * 0.015 ? 0 : off; // se engancha al centro
    };
    move({ dx: at(event.clientX - box.left, box.width, s.width), dy: at(event.clientY - box.top, box.height, s.height) });
  };
  pos.map.addEventListener('pointerdown', (event) => { pos.map.setPointerCapture(event.pointerId); drag(event); pos.map.classList.add('drag'); });
  pos.map.addEventListener('pointermove', (event) => { if (pos.map.hasPointerCapture(event.pointerId)) drag(event); });
  pos.map.addEventListener('pointerup', () => pos.map.classList.remove('drag'));

  pos.screens = h('div', { role: 'radiogroup', 'aria-label': 'Pantalla' });
  pos.screenRow = h('div', { class: 'line' }, h('span', {}, 'Pantalla'), pos.screens);
  pos.info = h('p', { class: 'small' });
  pos.centerButton = h('button', { class: 'btn main wide', onclick: center }, 'Centrar en la pantalla');

  $('p-posicion').append(h('div', { class: 'pos' },
    pos.centerButton, pos.info,
    h('div', { class: 'pos-main' }, dpad, h('div', { class: 'xy' },
      axis('dx', 'Horizontal'), axis('dy', 'Vertical'),
      h('label', { style: 'margin-top:6px' }, 'Píxeles por toque'), steps)),
    pos.screenRow, pos.map,
    h('p', { class: 'small' }, 'Arrastra el punto para llevar la mira a cualquier sitio, o usa las flechas del teclado. Con Mayús se mueve de 10 en 10.')));
}

const activeScreen = () => snap.screens.find((s) => s.active) ?? snap.screens[0];

function move(patch) {
  const s = activeScreen();
  const limit = (v, size) => Math.max(-Math.floor(size / 2), Math.min(Math.floor(size / 2), Math.round(v)));
  const next = { ...state.position, ...patch };
  update({ position: { ...next, dx: limit(next.dx, s.width), dy: limit(next.dy, s.height) } });
  syncPosition();
}

function center() {
  api.center();
  state.position = { ...state.position, dx: 0, dy: 0 };
  syncPosition();
  toast('Mira en el centro exacto');
}

function syncPosition() {
  const s = activeScreen();
  const { dx, dy } = state.position;
  for (const key of ['dx', 'dy']) if (document.activeElement !== pos[key] || Number(pos[key].value) !== state.position[key]) pos[key].value = String(state.position[key]);
  pos.map.style.aspectRatio = `${s.width} / ${s.height}`;
  const { clientWidth: w, clientHeight: hgt } = pos.map;
  pos.map.firstChild.style.transform = `translate(${(dx / s.width) * w}px, ${(dy / s.height) * hgt}px)`;
  const where = dx || dy ? `A ${Math.abs(dx)} px en horizontal y ${Math.abs(dy)} px en vertical del centro` : 'En el centro exacto';
  pos.info.textContent = `${where} de tu pantalla de ${s.width} × ${s.height}.`;
  pos.screenRow.hidden = snap.screens.length < 2;
  if (snap.screens.length > 1) {
    segmented(pos.screens, snap.screens.map((x) => [x.id, x.primary ? `${x.label} (principal)` : x.label]), () => s.id,
      (display) => update({ position: { display, dx: 0, dy: 0 } }, { tell: true }));
  }
}

// ---- Ajustes ----

const sets = { syncs: [] };

function setting(title, text, control) {
  const small = h('small', {}, text);
  return { node: h('div', { class: 'set' }, h('div', {}, h('b', {}, title), small), control), small };
}

function boolSetting(key, title, text) {
  const { button, sync } = toggleButton(title, () => state[key], (v) => { update({ [key]: v }); sync(); });
  sets.syncs.push(sync);
  return setting(title, text, button).node;
}

const KEY_NAMES = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Space: 'Space', Insert: 'Insert', Delete: 'Delete',
  Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', NumpadAdd: 'numadd', NumpadSubtract: 'numsub',
  NumpadMultiply: 'nummult', NumpadDivide: 'numdiv', NumpadDecimal: 'numdec',
};

function keyFrom(event) {
  const { code } = event;
  if (/^F\d{1,2}$/.test(code)) return code;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `num${code.slice(6)}`;
  return KEY_NAMES[code] ?? null;
}

let recording = null;
function stopRecording() {
  if (!recording) return;
  recording.button.classList.remove('rec');
  recording = null;
  api.pauseHotkeys(false);
  syncSettings();
}

window.addEventListener('keydown', (event) => {
  if (!recording) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === 'Escape') { stopRecording(); return; }
  const { action } = recording;
  if (event.key === 'Backspace') {
    update({ hotkeys: { ...state.hotkeys, [action]: '' } }, { tell: true });
    stopRecording();
    return;
  }
  const key = keyFrom(event);
  if (!key) return;
  const mods = [event.ctrlKey && 'Control', event.altKey && 'Alt', event.shiftKey && 'Shift'].filter(Boolean);
  // Una letra sola dejaría de funcionar en el resto del ordenador.
  if (!mods.filter((m) => m !== 'Shift').length && !/^(F\d+|Insert|Home|End|PageUp|PageDown|num.*)$/.test(key)) {
    toast('Combina esa tecla con Ctrl o Alt, o usa una tecla F');
    return;
  }
  const accelerator = [...mods, key].join('+');
  const used = Object.entries(state.hotkeys).find(([name, value]) => name !== action && value === accelerator);
  if (used) { toast('Ese atajo ya lo usa otra función'); return; }
  update({ hotkeys: { ...state.hotkeys, [action]: accelerator } }, { tell: true });
  stopRecording();
}, true);

function hotkeySetting(action, title, text) {
  const button = h('button', { class: 'key', 'aria-label': `Cambiar atajo: ${title}` });
  const { node, small } = setting(title, text, button);
  button.addEventListener('click', () => {
    if (recording?.button === button) { stopRecording(); return; }
    stopRecording();
    recording = { action, button };
    api.pauseHotkeys(true);
    button.classList.add('rec');
    button.textContent = 'Pulsa las teclas';
  });
  button.addEventListener('blur', stopRecording);
  sets.syncs.push(() => {
    if (recording?.button === button) return;
    button.textContent = keyLabel(state.hotkeys[action]);
    const bad = Boolean(snap.hotkeyErrors[action]);
    small.textContent = bad ? 'Otro programa ya usa este atajo. Elige uno distinto.' : text;
    small.classList.toggle('bad', bad);
  });
  return node;
}

function buildSettings() {
  const theme = h('div', { role: 'radiogroup', 'aria-label': 'Tema' });
  sets.syncs.push(segmented(theme, [['system', 'Windows'], ['dark', 'Oscuro'], ['light', 'Claro']], () => state.theme, (v) => update({ theme: v })));
  $('p-ajustes').append(h('div', { class: 'sets' },
    h('h3', {}, 'Atajos dentro del juego'),
    hotkeySetting('toggle', 'Mostrar u ocultar la mira', 'Funciona aunque estés jugando.'),
    hotkeySetting('next', 'Cambiar de mira', 'Pasa a la siguiente de Mías o de Más usadas.'),
    hotkeySetting('center', 'Centrar la mira', 'La devuelve al centro exacto.'),
    boolSetting('arrows', 'Mover con Ctrl + Alt + flechas', 'Ajusta la posición píxel a píxel sin salir del juego.'),
    h('p', { class: 'small', style: 'padding:4px 0 8px' }, 'Pulsa un atajo para cambiarlo. Retroceso lo quita y Esc cancela.'),
    h('h3', {}, 'Programa'),
    boolSetting('tray', 'Seguir activa al cerrar la ventana', 'La mira se queda y Holdpoint pasa a los iconos junto al reloj.'),
    boolSetting('hideInApp', 'Ocultar la mira en esta ventana', 'Solo la verás cuando uses otro programa.'),
    setting('Tema', 'Colores de la ventana.', theme).node,
    h('h3', {}, 'Si la mira no aparece en el juego'),
    h('p', { class: 'small' }, 'Pon el juego en «ventana sin bordes» o «pantalla completa en ventana». En pantalla completa exclusiva Windows no deja dibujar nada encima.'),
    h('h3', {}, 'Tus datos'),
    h('p', { class: 'small', style: 'margin-bottom:12px' }, 'Todo se guarda en la carpeta «datos», al lado del programa. Copia la carpeta entera para llevártela a otro ordenador.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => api.openData() }, 'Abrir carpeta'),
      h('button', { class: 'btn', onclick: () => { api.resetHotkeys(); toast('Atajos restaurados'); } }, 'Restaurar atajos'),
      h('button', { class: 'btn', onclick: () => api.openRepo() }, 'Ver en GitHub'),
      h('button', { class: 'btn', onclick: () => api.quit() }, 'Salir del todo')),
    h('p', { class: 'small', style: 'margin:18px 0 8px' }, `Versión ${snap.version}`)));
}

function syncSettings() { for (const sync of sets.syncs) sync(); }

// ---- Arranque ----

api.onSnapshot((next) => {
  const before = state;
  snap = next;
  state = next.state;
  if (JSON.stringify(before.current) !== JSON.stringify(state.current)) { paintStage(true); syncInfo(); syncSelection(); syncEditor(); }
  if (before.custom.length !== state.custom.length) renderGrid();
  syncPower();
  syncSettings();
  if (tab === 'posicion') syncPosition();
});

if (!snap.windows) document.querySelector('.bar').classList.add('mac');
const startTop = PRESETS.find((p) => p.id === state.current.id);
filter = isCustom() ? 'mias' : startTop && !startTop.top ? startTop.cat : 'top';

buildEditor();
buildPosition();
buildSettings();
showMap(state.scene);
openTab('editor');
$('open-settings').addEventListener('click', () => { $('settings').showModal(); syncSettings(); });
$('close-settings').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('click', (event) => { if (event.target === $('settings')) $('settings').close(); });
renderGrid();
syncInfo();
syncPower();
syncEditor();
syncSettings();
paintStage(false);
const tabSize = new ResizeObserver(() => moveInk(false));
for (const button of $('tabs').querySelectorAll('button')) tabSize.observe(button);
if (snap.readOnlyFolder) toast('Esta carpeta no permite guardar. Mueve Holdpoint a otra, por ejemplo Documentos');
