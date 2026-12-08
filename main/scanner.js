// Varredura de pastas e índice da biblioteca. A leitura dos arquivos fica em font-parse.js.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const pool = require('./font-pool');
const { readFontBuffer, MAX_FONT_BYTES, ACTIVATABLE } = require('./font-parse');

const FONT_EXT = new Set(['.ttf', '.otf', '.ttc', '.otc', '.woff', '.woff2', '.dfont']);

function isFontFile(file) {
  return FONT_EXT.has(path.extname(file).toLowerCase());
}

async function walk(dir, out = [], depth = 0) {
  if (depth > 12) return out;
  let entries;
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, out, depth + 1);
    else if (e.isFile() && isFontFile(e.name)) out.push(full);
  }
  return out;
}

// A leitura com fontkit acontece nos processos de trabalho (font-pool.js).
const readFontFile = (file, source) => pool.run('file', [file, source]);
const readDetails = (face) => pool.run('details', [{ path: face.path, index: face.index }]);
const glyphName = (face, cp) => pool.run('glyph', [{ path: face.path, index: face.index }, cp]);

// Varre uma lista de arquivos, reaproveitando o índice quando mtime e tamanho não mudaram.
async function scanFiles(store, files, source, onProgress) {
  const d = store.data;
  let done = 0;
  const queue = files.slice();
  const errors = [];
  async function worker() {
    while (queue.length) {
      const file = queue.shift();
      try {
        const st = await fsp.stat(file);
        const known = d.fileIndex[file];
        const src = typeof source === 'function' ? source(file) : source;
        if (!(known && known.mtime === st.mtimeMs && known.size === st.size && known.source === src && known.ids.every((id) => d.faces[id] && d.faces[id].mtime))) {
          if (known) known.ids.forEach((id) => delete d.faces[id]);
          const { faces } = await readFontFile(file, src);
          for (const f of faces) d.faces[f.id] = f;
          d.fileIndex[file] = { mtime: st.mtimeMs, size: st.size, ids: faces.map((f) => f.id), source: src };
        }
      } catch (e) {
        errors.push({ file, message: e.message });
      }
      done++;
      if (onProgress && (done % 25 === 0 || done === files.length)) onProgress(done, files.length);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return errors;
}

function removeFiles(store, predicate) {
  const d = store.data;
  for (const [file, info] of Object.entries(d.fileIndex)) {
    if (predicate(file, info)) {
      info.ids.forEach((id) => delete d.faces[id]);
      delete d.fileIndex[file];
    }
  }
}

module.exports = { walk, scanFiles, readDetails, glyphName, removeFiles, isFontFile, readFontBuffer, MAX_FONT_BYTES, ACTIVATABLE };
