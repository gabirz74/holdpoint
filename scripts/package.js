// Crea la carpeta portable de Windows y su ZIP en dist/.
import { packager } from '@electron/packager';
import { FuseV1Options, FuseVersion, flipFuses } from '@electron/fuses';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });

const [built] = await packager({
  dir: root, out: dist, name: 'Holdpoint', platform: 'win32', arch: 'x64',
  asar: true, overwrite: true, prune: true, quiet: true,
  icon: path.join(root, 'src/assets/icon.ico'),
  ignore: [/^\/(?!src(\/|$)|package\.json$)/],
  win32metadata: { CompanyName: 'gabirz74', FileDescription: 'Holdpoint', ProductName: 'Holdpoint', InternalName: 'Holdpoint', OriginalFilename: 'Holdpoint.exe' },
});

const folder = path.join(dist, 'Holdpoint');
fs.renameSync(built, folder);

// El programa solo necesita español e inglés: se quitan los demás idiomas del navegador interno.
for (const file of fs.readdirSync(path.join(folder, 'locales'))) {
  if (!['es.pak', 'es-419.pak', 'en-US.pak'].includes(file)) fs.rmSync(path.join(folder, 'locales', file));
}

await flipFuses(path.join(folder, 'Holdpoint.exe'), {
  version: FuseVersion.V1,
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
});

const readme = fs.readFileSync(path.join(root, 'scripts/LEEME.txt'), 'utf8').replace('{version}', version);
fs.writeFileSync(path.join(folder, 'LEEME.txt'), `\ufeff${readme.replace(/\r?\n/g, '\r\n')}`);

const zip = path.join(dist, `Holdpoint-${version}-windows-x64.zip`);
if (process.platform === 'win32') {
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, 'Holdpoint'], { cwd: dist });
} else {
  execFileSync('zip', ['-qr', '-9', zip, 'Holdpoint'], { cwd: dist });
}
const hash = createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
fs.writeFileSync(`${zip}.sha256`, `${hash}  ${path.basename(zip)}\n`);
console.log(`${path.basename(zip)}  ${(fs.statSync(zip).size / 1e6).toFixed(0)} MB`);
