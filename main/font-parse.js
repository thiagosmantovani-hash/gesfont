// Leitura de arquivos de fonte com fontkit: metadados, detalhes e glifos.
// Roda dentro dos processos de trabalho (font-worker.js), separado do processo principal:
// um arquivo adulterado que trave a leitura ou esgote a memória derruba só o processo de
// trabalho, que é encerrado e recriado (ver font-pool.js).
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const fontkit = require('fontkit');

const ACTIVATABLE = new Set(['.ttf', '.otf', '.ttc', '.otc', '.dfont']);

// Arquivos de fonte reais vão de alguns KB a pouco mais de 100 MB (coleções CJK completas).
// Acima disso o arquivo não é lido: evita que um arquivo adulterado esgote a memória do app.
const MAX_FONT_BYTES = 256 * 1024 * 1024;

async function readFontBuffer(file) {
  const st = await fsp.stat(file);
  if (!st.isFile()) throw new Error('Não é um arquivo.');
  if (st.size > MAX_FONT_BYTES) throw new Error('Arquivo grande demais para uma fonte.');
  return { stat: st, buf: await fsp.readFile(file) };
}

function faceId(file, index) {
  return crypto.createHash('sha1').update(file + '#' + index).digest('hex').slice(0, 16);
}

function safe(fn, fallback = null) {
  try { const v = fn(); return v === undefined ? fallback : v; } catch { return fallback; }
}

function cleanName(s) {
  if (!s) return null;
  return String(s).replace(/\u0000/g, '').trim() || null;
}

const WEIGHT_WORDS = [
  [100, /thin|hairline/i], [200, /extra ?light|ultra ?light/i], [300, /light/i],
  [500, /medium/i], [600, /semi ?bold|demi ?bold/i], [800, /extra ?bold|ultra ?bold/i],
  [900, /black|heavy/i], [700, /bold/i],
];

function guessWeight(style) {
  for (const [w, re] of WEIGHT_WORDS) if (re.test(style)) return w;
  return 400;
}

function describe(face, file, index, stat, source) {
  const os2 = safe(() => face['OS/2'], null);
  const family = cleanName(safe(() => face.getName('preferredFamily'))) || cleanName(safe(() => face.familyName)) || path.basename(file, path.extname(file));
  const style = cleanName(safe(() => face.getName('preferredSubfamily'))) || cleanName(safe(() => face.subfamilyName)) || 'Regular';
  let weight = safe(() => os2.usWeightClass, 0);
  if (!weight || weight < 1 || weight > 1000) weight = guessWeight(style);
  const italic = !!(safe(() => os2.fsSelection.italic, false) || safe(() => face.head.macStyle.italic, false) || /italic|oblique/i.test(style));
  const axesObj = safe(() => face.variationAxes, {}) || {};
  const axes = Object.entries(axesObj).map(([tag, a]) => ({ tag, name: a.name || tag, min: a.min, default: a.default, max: a.max }));
  const instances = Object.keys(safe(() => face.namedVariations, {}) || {});
  const widthClass = safe(() => os2.usWidthClass, 5) || 5;
  const panoseSerif = safe(() => os2.panose[1], 0);

  return {
    id: faceId(file, index),
    path: file,
    index,
    source,                     // local | google | system | imported
    family,
    style,
    fullName: cleanName(safe(() => face.fullName)) || `${family} ${style}`,
    postscriptName: cleanName(safe(() => face.postscriptName)),
    weight,
    width: widthClass,
    italic,
    monospace: !!safe(() => face.post.isFixedPitch, 0),
    panoseSerif,
    variable: axes.length > 0,
    axes,
    instances,
    glyphCount: safe(() => face.numGlyphs, 0),
    designer: cleanName(safe(() => face.getName('designer'))),
    manufacturer: cleanName(safe(() => face.getName('manufacturer'))),
    version: cleanName(safe(() => face.getName('version'))),
    license: cleanName(safe(() => face.getName('license'))),
    licenseURL: cleanName(safe(() => face.getName('licenseURL'))),
    designerURL: cleanName(safe(() => face.getName('designerURL'))),
    copyright: cleanName(safe(() => face.getName('copyright'))),
    format: path.extname(file).slice(1).toLowerCase(),
    activatable: ACTIVATABLE.has(path.extname(file).toLowerCase()),
    fileSize: stat.size,
    mtime: stat.mtimeMs,
    addedAt: Date.now(),
  };
}

async function readFontFile(file, source) {
  const { stat, buf } = await readFontBuffer(file);
  const font = fontkit.create(buf);
  const faces = font.fonts ? font.fonts : [font];
  return { stat, faces: faces.map((f, i) => describe(f, file, i, stat, source)) };
}

// Detalhes mais pesados, calculados sob demanda (glifos, recursos OpenType, métricas)
async function readDetails(face) {
  const { buf } = await readFontBuffer(face.path);
  let font = fontkit.create(buf);
  if (font.fonts) font = font.fonts[face.index] || font.fonts[0];
  const features = safe(() => font.availableFeatures, []) || [];
  const chars = safe(() => font.characterSet, []) || [];
  const codepoints = Array.from(new Set(chars)).filter((c) => c > 31 && !(c >= 0x7f && c < 0xa0)).sort((a, b) => a - b);
  return {
    features: Array.from(new Set(features)).sort(),
    codepoints: codepoints.slice(0, 70000),
    unitsPerEm: safe(() => font.unitsPerEm, 1000),
    ascent: safe(() => font.ascent, 0),
    descent: safe(() => font.descent, 0),
    capHeight: safe(() => font.capHeight, 0),
    xHeight: safe(() => font.xHeight, 0),
    italicAngle: safe(() => font.italicAngle, 0),
    description: cleanName(safe(() => font.getName('description'))),
    trademark: cleanName(safe(() => font.getName('trademark'))),
    sampleText: cleanName(safe(() => font.getName('sampleText'))),
  };
}

async function glyphName(face, codepoint) {
  const { buf } = await readFontBuffer(face.path);
  let font = fontkit.create(buf);
  if (font.fonts) font = font.fonts[face.index] || font.fonts[0];
  const g = safe(() => font.glyphForCodePoint(codepoint));
  return { name: safe(() => g.name, null), advance: safe(() => g.advanceWidth, null), id: safe(() => g.id, null) };
}

module.exports = { readFontFile, readDetails, glyphName, readFontBuffer, MAX_FONT_BYTES, ACTIVATABLE };
