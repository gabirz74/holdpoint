// Abre la app y saca una captura de cada pantalla (para revisar el diseño).
import { _electron as electron } from 'playwright-core';
import electronPath from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const out = path.resolve('test-output');
fs.mkdirSync(out, { recursive: true });
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'holdpoint-shots-'));
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, HOLDPOINT_DATOS: datos } });
const find = async (part) => {
  for (;;) {
    const page = app.windows().find((w) => w.url().includes(part));
    if (page) return page;
    await new Promise((r) => setTimeout(r, 100));
  }
};
const ui = await find('/ui/');
const errors = [];
for (const page of app.windows()) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
}
await ui.waitForSelector('.tile');
await ui.evaluate(() => document.querySelector('.bar').classList.remove('mac'));
const scheme = process.argv[2] ?? 'dark';
await ui.emulateMedia({ colorScheme: scheme });
const ready = () => ui.waitForFunction(() => !document.querySelector('#world').classList.contains('loading'), null, { timeout: 20000 });
const shot = (name) => ui.screenshot({ path: path.join(out, `${scheme}-${name}.png`) });
await ready();
await ui.click('[aria-label="Aumento de 4"]');
await ui.waitForTimeout(700);
await shot('1-inicio');
for (const map of ['aerodromo', 'desierto', 'nieve', 'noche']) {
  await ui.click(`[data-map=${map}]`);
  await ready();
  await ui.waitForTimeout(500);
  await ui.locator('#stage').screenshot({ path: path.join(out, `mapa-${map}.png`) });
}
await ui.click('[data-filter=formas]');
await ui.click('.tile:has-text("Forma de T") > button');
await ui.click('[data-tab=posicion]');
await ui.waitForTimeout(500);
await shot('2-posicion');
await ui.click('#open-settings');
await ui.waitForTimeout(400);
await shot('3-ajustes');
await ui.click('#close-settings');
await ui.click('[data-map=nave]');
await ready();
await ui.click('#enter');
await ui.waitForTimeout(400);
console.log('ratón capturado:', await ui.evaluate(() => document.pointerLockElement?.id));
await ui.mouse.down();
await ui.mouse.up();
await ui.waitForTimeout(120);
await shot('4-dentro');
await ui.mouse.move(700, 400);
for (let i = 1; i <= 10; i++) await ui.mouse.move(700 + i * 30, 400 - i * 2);
await ui.waitForTimeout(300);
await shot('5-girado');
await ui.evaluate(() => document.exitPointerLock());
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.isResizable()).setSize(940, 600));
await ui.click('[data-tab=editor]');
await ui.waitForTimeout(600);
await shot('6-minimo');
console.log('errores:', errors);
await app.evaluate(({ app: a }) => a.quit()).catch(() => {});
await app.close().catch(() => {});
