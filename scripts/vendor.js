// Agrupa en src/vendor/three.js solo lo que usa el campo de pruebas. Se ejecuta con: npm run vendor
import { build } from 'esbuild';
import fs from 'node:fs';

const names = ['ACESFilmicToneMapping', 'BackSide', 'BoxGeometry', 'CanvasTexture', 'Color', 'CylinderGeometry', 'DataUtils', 'DirectionalLight',
  'ExtrudeGeometry', 'Group', 'LinearFilter', 'Mesh', 'MeshBasicMaterial', 'MeshStandardMaterial', 'PCFSoftShadowMap', 'PerspectiveCamera',
  'PlaneGeometry', 'PMREMGenerator', 'Raycaster', 'Scene', 'ShaderMaterial', 'ShadowMaterial', 'Shape', 'SphereGeometry', 'SRGBColorSpace',
  'Texture', 'Vector2', 'Vector3', 'WebGLRenderer'];
await build({
  stdin: { contents: `export { ${names.join(', ')} } from 'three'; export { HDRLoader } from 'three/addons/loaders/HDRLoader.js';`, resolveDir: process.cwd() },
  bundle: true, format: 'esm', minify: true, treeShaking: true, outfile: 'src/vendor/three.js', legalComments: 'eof',
});
fs.copyFileSync('node_modules/three/LICENSE', 'src/vendor/LICENSE-three.txt');
