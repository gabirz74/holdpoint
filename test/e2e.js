// Prueba la carpeta portable ya empaquetada en un Windows de verdad:
// abre Holdpoint.exe, usa la interfaz y mide en una captura dónde cae la mira.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('test-output');
const folder = path.resolve(process.argv[2] ?? 'dist/Holdpoint');
const exe = path.join(folder, 'Holdpoint.exe');
const datos = path.join(folder, 'datos');
const saved = path.join(datos, 'holdpoint.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

const PINK = { lines: true, lenX: 20, lenY: 20, thick: 2, gap: 4, color: '#ff00ff', name: 'Prueba', id: 'c:prueba' };
let port = 9300;
let failed = 0;

async function start(args = []) {
  port += 1;
  const child = spawn(exe, [`--remote-debugging-port=${port}`, ...args], { stdio: 'ignore' });
  let browser;
  for (let i = 0; !browser; i++) {
    await sleep(500);
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); } catch (error) { if (i > 60) throw error; }
  }
  const page = async (part) => {
    for (let i = 0; i < 60; i++) {
      const found = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes(part));
      if (found) return found;
      await sleep(250);
    }
    throw new Error(`No se abrió ${part}`);
  };
  const ui = await page('/ui/');
  const errors = [];
  ui.on('pageerror', (e) => errors.push(e.message));
  await ui.waitForSelector('.tile');
  await sleep(1200);
  return { child, browser, ui, page, errors };
}

async function stop(app) {
  const { child, browser } = app;
  let { ui } = app;
  if (ui.isClosed() && child.exitCode === null) {
    spawn(exe, { stdio: 'ignore' });
    ui = await app.page('/ui/').catch(() => ui);
  }
  const gone = new Promise((r) => child.once('exit', r));
  if (child.exitCode === null) {
    await ui.evaluate(() => window.holdpoint.quit()).catch(() => {});
    await Promise.race([gone, sleep(6000)]);
  }
  const clean = child.exitCode !== null;
  if (!clean) execFileSync('taskkill', ['/F', '/T', '/PID', String(child.pid)]);
  await browser.close().catch(() => {});
  await sleep(700);
  return clean;
}

function desktop(name) {
  const text = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.resolve('test/desktop.ps1'),
    '-Out', path.join(out, `${name}.png`), '-R', '255', '-G', '0', '-B', '255'], { encoding: 'utf8' });
  return JSON.parse(text.trim().split(/\r?\n/).pop());
}

const powershell = (file, ...args) => JSON.parse(execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.resolve(file), ...args.map(String)], { encoding: 'utf8' }).trim().split(/\r?\n/).pop());
const display = (width, height, scale) => powershell('test/display.ps1', '-Width', width, '-Height', height, '-Scale', scale);
// Pulsa una tecla como si fuera el teclado físico.
const press = (...codes) => execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -Namespace Win -Name Keys -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);'; `
  + codes.map((c) => `[Win.Keys]::keybd_event(${c}, 0, 0, [UIntPtr]::Zero); `).join('') + 'Start-Sleep -Milliseconds 60; '
  + codes.reverse().map((c) => `[Win.Keys]::keybd_event(${c}, 0, 2, [UIntPtr]::Zero); `).join('')]);
const [CTRL, ALT, RIGHT] = [0x11, 0x12, 0x27];
const F8 = 0x77;
const seed = (extra = {}) => {
  fs.mkdirSync(datos, { recursive: true });
  fs.writeFileSync(saved, JSON.stringify({ current: PINK, custom: [PINK], hideInApp: false, trayHint: true, ...extra }));
};
// La mira rosa ocupa 48 px (20 + 4 + 4 + 20): su centro tiene que ser el de la pantalla.
const middle = (d) => ({ x: (d.left + d.right + 1) / 2, y: (d.top + d.bottom + 1) / 2 });

async function check(name, run) {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FALLA ${name}\n      ${String(error.message).split('\n').slice(0, 12).join('\n      ')}`);
  }
}

// ---- 1. Primer arranque, sin datos previos ----

fs.rmSync(datos, { recursive: true, force: true });
// Sin tarjeta gráfica (como aquí) el 3D se dibuja por software.
let app = await start(['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
const { ui } = app;

await check('arranca y muestra las miras', async () => {
  assert.equal(await ui.locator('#now-name').textContent(), 'Estándar');
  assert.ok(await ui.locator('.tile').count() >= 12);
  await ui.screenshot({ path: path.join(out, 'windows-ui.png') });
  desktop('windows-escritorio');
});
await check('campo de pruebas: se entra, se mira alrededor y se acierta', async () => {
  await ui.waitForFunction(() => !document.querySelector('#world').classList.contains('loading'), null, { timeout: 60000 });
  await ui.waitForSelector('#enter', { timeout: 1000 });
  await ui.click('#enter');
  await ui.waitForSelector('.stage.live', { timeout: 5000 });
  await ui.mouse.down();
  await ui.mouse.up();
  assert.equal(await ui.locator('#hits').textContent(), '1 de 1 impactos');
  await sleep(1500);
  assert.ok(desktop('campo-dentro').style.includes('hidden'), 'la mira real debe ocultarse dentro');
  await ui.mouse.move(400, 300);
  await ui.mouse.move(700, 300, { steps: 12 });
  await sleep(1500);
  await ui.screenshot({ path: path.join(out, 'campo-girado.png') });
  await ui.evaluate(() => document.exitPointerLock());
  await ui.waitForSelector('.stage:not(.live)');
});
await check('elegir un preset lo aplica', async () => {
  await ui.click('[data-filter=circulos]');
  await ui.click('.tile:has-text("Segmentado") > button');
  assert.equal(await ui.locator('#now-name').textContent(), 'Segmentado');
});
await check('editar y guardar crea una mira propia', async () => {
  await ui.click('[data-tab=editor]');
  await ui.locator('input[type=range][aria-label=Radio]').evaluate((n) => { n.value = '30'; n.dispatchEvent(new Event('input')); });
  await ui.fill('[aria-label="Nombre de la mira"]', 'Mi aro');
  await ui.click('text=Guardar en Mías');
  await sleep(700);
  const data = JSON.parse(fs.readFileSync(saved, 'utf8'));
  assert.equal(data.custom[0].name, 'Mi aro');
  assert.equal(data.custom[0].ringRadius, 30);
});
await check('crear una mira desde cero', async () => {
  await ui.click('button:text-is("Nueva")');
  for (const [label, value] of [['Altura', 12], ['Grosor', 3]]) {
    await ui.locator(`input[type=range][aria-label="${label}"]`).first().evaluate((n, v) => { n.value = String(v); n.dispatchEvent(new Event('input')); }, value);
  }
  await ui.click('text=Guardar en Mías');
  await sleep(700);
  const [mine] = JSON.parse(fs.readFileSync(saved, 'utf8')).custom;
  assert.equal(mine.lenY, 12);
  assert.equal(mine.thick, 3);
});
await check('copiar y pegar un código', async () => {
  await ui.click('text=Copiar código');
  await sleep(200);
  const code = await ui.evaluate(() => window.holdpoint.paste());
  assert.match(code, /^HP1-/);
  await ui.click('text=Pegar código');
  await sleep(200);
  assert.match(await ui.locator('#toast-text').textContent(), /cargada/);
});
await check('borrar y deshacer', async () => {
  await ui.click('[data-filter=mias]');
  await ui.locator('.tile .del').first().click({ force: true });
  assert.equal(await ui.locator('.tile[data-id]').count(), 1);
  await ui.click('#toast-action');
  assert.equal(await ui.locator('.tile[data-id]').count(), 2);
});
await check('mover con los botones y centrar', async () => {
  await ui.click('[data-tab=posicion]');
  await ui.click('[data-dir=right]');
  await ui.click('[data-dir=up]');
  await sleep(200);
  assert.equal(await ui.inputValue('[aria-label=Horizontal]'), '1');
  assert.equal(await ui.inputValue('[aria-label=Vertical]'), '-1');
  await ui.screenshot({ path: path.join(out, 'windows-posicion.png') });
  await ui.click('text=Centrar en la pantalla');
  await sleep(200);
  assert.equal(await ui.inputValue('[aria-label=Horizontal]'), '0');
});
await check('cambiar un atajo', async () => {
  await ui.click('#open-settings');
  await ui.click('[aria-label="Cambiar atajo: Centrar la mira"]');
  await ui.keyboard.press('Control+Alt+K');
  await sleep(300);
  assert.equal(await ui.locator('[aria-label="Cambiar atajo: Centrar la mira"]').textContent(), 'Ctrl + Alt + K');
});
await check('la interfaz no da errores', async () => assert.deepEqual(app.errors, []));
await check('"Salir del todo" cierra el programa', async () => assert.ok(await stop(app)));
await check('es portátil: nada fuera de su carpeta', async () => {
  assert.ok(fs.existsSync(saved));
  for (const base of [process.env.APPDATA, process.env.LOCALAPPDATA]) {
    for (const name of ['Holdpoint', 'holdpoint']) assert.ok(!fs.existsSync(path.join(base, name)), path.join(base, name));
  }
});

// ---- Actualización desde la versión 1 ----

fs.rmSync(datos, { recursive: true, force: true });
fs.mkdirSync(datos, { recursive: true });
fs.writeFileSync(path.join(datos, 'cruceta.json'), JSON.stringify({ current: PINK, custom: [PINK], position: { dx: 5, dy: 0 }, theme: 'system' }));
app = await start();
await check('conserva las miras de Cruceta 1.0', async () => {
  assert.equal(await app.ui.locator('#now-name').textContent(), 'Prueba');
  assert.equal(await app.ui.locator('.tile[data-id]').count(), 1);
});
await stop(app);

// ---- 2. La mira sobre el escritorio, con la ventana cerrada ----

seed({ arrows: true });
app = await start();
await check('al cerrar la ventana la mira sigue', async () => {
  await app.ui.evaluate(() => window.close());
  await sleep(1500);
  assert.equal(app.child.exitCode, null);
});
await check('la mira está en el centro exacto', async () => {
  const d = desktop('mira-centro');
  assert.ok(d.count > 100, `solo hay ${d.count} píxeles rosas`);
  assert.deepEqual(middle(d), { x: d.width / 2, y: d.height / 2 }, JSON.stringify(d));
  assert.equal(d.right - d.left + 1, 48);
  assert.equal(d.count, 160);
});
await check('siempre encima, deja pasar los clics y no roba el foco', async () => {
  const d = desktop('mira-centro');
  for (const flag of ['topmost', 'clickthrough', 'noactivate', 'visible']) assert.ok(d.style.includes(flag), `${flag}: ${d.style}`);
  assert.notEqual(d.under, 'Holdpoint (mira)');
});
await check('F8 la oculta y la vuelve a mostrar', async () => {
  press(F8);
  await sleep(900);
  assert.equal(desktop('mira-oculta').count, 0);
  press(F8);
  await sleep(900);
  assert.equal(desktop('mira-visible').count, 160);
  for (let i = 0; i < 6; i++) { press(F8); await sleep(150); }
  await sleep(900);
  assert.equal(desktop('mira-visible').count, 160);
});
await check('Ctrl + Alt + flechas la mueve y Ctrl + Alt + C la centra', async () => {
  press(CTRL, ALT, RIGHT);
  press(CTRL, ALT, RIGHT);
  await sleep(500);
  let d = desktop('mira-movida');
  assert.deepEqual(middle(d), { x: d.width / 2 + 2, y: d.height / 2 });
  press(CTRL, ALT, 0x43);
  await sleep(500);
  d = desktop('mira-recentrada');
  assert.deepEqual(middle(d), { x: d.width / 2, y: d.height / 2 });
});
await check('Ctrl + Alt + N cambia de mira', async () => {
  press(CTRL, ALT, 0x4e);
  await sleep(900);
  assert.equal(desktop('mira-siguiente').count, 0);
  assert.equal(JSON.parse(fs.readFileSync(saved, 'utf8')).current.name, 'Estándar');
});
await check('abrir el programa otra vez recupera la ventana', async () => {
  spawn(exe, { stdio: 'ignore' });
  app.ui = await app.page('/ui/');
  await app.ui.waitForSelector('.tile');
});
await stop(app);

// ---- 3. Resoluciones y escalados reales de Windows ----

console.log('pantalla', JSON.stringify(display(0, 0, 0)));
seed();
app = await start();
await app.ui.evaluate(() => window.close());
await sleep(1000);
await check('se recentra sola al cambiar la resolución', async () => {
  const set = display(1920, 1080, 100);
  assert.equal(set.resize, 0);
  await sleep(1500);
  const d = desktop('cambio-resolucion');
  assert.equal(d.width, 1920);
  assert.deepEqual(middle(d), { x: 960, y: 540 }, JSON.stringify(d));
});
await stop(app);

for (const [width, height, scale] of [[1920, 1080, 100], [1920, 1080, 125], [1920, 1080, 150], [1920, 1080, 175], [1600, 900, 125], [1680, 1050, 125], [1366, 768, 100]]) {
  const set = display(width, height, scale);
  for (const [dx, dy] of [[0, 0], [37, -21]]) {
    seed({ position: { display: null, dx, dy } });
    app = await start();
    const { screens } = await app.ui.evaluate(() => window.holdpoint.snapshot());
    if (!dx) await app.ui.screenshot({ path: path.join(out, `ui-${width}-${scale}.png`) });
    await app.ui.evaluate(() => window.close());
    await sleep(1300);
    await check(`${width}x${height} al ${scale} %, desplazada ${dx}, ${dy}`, async () => {
      const d = desktop(`pantalla-${width}-${scale}-${dx}`);
      const info = JSON.stringify({ set, screens, d });
      assert.equal(set.scale, scale, info);
      assert.deepEqual([d.width, d.height, screens[0].width, screens[0].height, screens[0].scale], [width, height, width, height, scale / 100], info);
      assert.deepEqual(middle(d), { x: width / 2 + dx, y: height / 2 + dy }, info);
      assert.equal(d.count, 160, info);
    });
    await stop(app);
  }
}

fs.rmSync(datos, { recursive: true, force: true });
console.log(failed ? `\n${failed} pruebas fallan` : '\nTodo correcto');
process.exit(failed ? 1 : 0);
