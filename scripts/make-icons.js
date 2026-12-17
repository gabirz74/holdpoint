// Genera icon.ico, icon.png y tray.png a partir del logo. Se ejecuta con: npm run icons
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/assets');
const svg = fs.readFileSync(path.join(assets, 'icon.svg'), 'utf8');
// A 16-24 px el logo se simplifica: brazos rectos alineados a la cuadrícula.
const small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#1c1e21"/>
<path fill="#fff" d="M3 3h2v10H3zM11 3h2v10h-2z"/><rect x="7" y="7" width="2" height="2" fill="#4d9bf5"/></svg>`;

const render = (source, size) => `(async () => {
  const img = new Image();
  img.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(source).toString('base64'))};
  await img.decode();
  const c = new OffscreenCanvas(${size}, ${size});
  c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size});
  return Array.from(new Uint8Array(await (await c.convertToBlob()).arrayBuffer()));
})()`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  const png = async (source, size) => Buffer.from(await win.webContents.executeJavaScript(render(source, size)));
  const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
  const images = [];
  for (const size of sizes) images.push(await png(size <= 24 ? small : svg, size));

  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size % 256, at);
    header.writeUInt8(size % 256, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(images[i].length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += images[i].length;
  });
  fs.writeFileSync(path.join(assets, 'icon.ico'), Buffer.concat([header, ...images]));
  fs.writeFileSync(path.join(assets, 'icon.png'), await png(svg, 512));
  fs.writeFileSync(path.join(assets, 'tray.png'), await png(small, 18));
  app.quit();
});
