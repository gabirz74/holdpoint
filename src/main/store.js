// Guarda todo en un único archivo JSON dentro de la carpeta del programa.
import fs from 'node:fs';
import path from 'node:path';

export function createStore(file, sanitize) {
  let data;
  let timer = null;
  let lastError = null;

  try {
    data = sanitize(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (error) {
    // Si el archivo existe pero está dañado se aparta una copia antes de empezar de cero.
    if (error.code !== 'ENOENT') {
      try { fs.copyFileSync(file, `${file}.copia`); } catch { /* sin copia */ }
    }
    data = sanitize({});
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
      fs.renameSync(`${file}.tmp`, file);
      lastError = null;
    } catch (error) {
      lastError = error;
    }
  }

  return {
    get: () => data,
    set(patch) {
      data = sanitize({ ...data, ...patch });
      clearTimeout(timer);
      timer = setTimeout(flush, 400);
      return data;
    },
    flush,
    error: () => lastError,
  };
}
