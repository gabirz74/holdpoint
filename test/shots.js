// Abre la app y saca una captura de cada pantalla (para revisar el diseño).
import { _electron as electron } from 'playwright-core';
import electronPath from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const out = path.resolve('test-output');
fs.mkdirSync(out, { recursive: true });
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'cruceta-shots-'));
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, CRUCETA_DATOS: datos } });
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
await ui.waitForTimeout(700);
const shot = (name) => ui.screenshot({ path: path.join(out, `${scheme}-${name}.png`) });
await ui.click('.tile:has-text("Círculo con punto") > button');
await ui.waitForTimeout(700);
await shot('1-miras');
await ui.click('[data-filter=formas]');
await ui.click('.tile:has-text("Forma de T") > button');
await ui.waitForTimeout(600);
await shot('2-formas');
await ui.click('[data-tab=editor]');
await ui.waitForTimeout(500);
await shot('3-editor');
await ui.click('[data-scene=nieve]');
await ui.evaluate(() => document.querySelector('#p-editor').scrollTo(0, 420));
await ui.waitForTimeout(600);
await shot('4-editor-abajo');
await ui.click('[data-tab=posicion]');
await ui.click('[data-scene=noche]');
await ui.waitForTimeout(600);
await shot('5-posicion');
await ui.click('[data-tab=ajustes]');
await ui.click('[data-scene=desierto]');
await ui.waitForTimeout(600);
await shot('6-ajustes');
await ui.click('[data-tab=miras]');
await ui.click('[data-filter=mias]');
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.isResizable()).setSize(940, 620));
await ui.waitForTimeout(600);
await shot('7-minimo');
console.log('errores:', errors);
await app.evaluate(({ app: a }) => a.quit()).catch(() => {});
await app.close().catch(() => {});
