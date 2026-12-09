// Cores: conversões (sRGB e OKLCH), contraste, nomes, geração de paletas e
// mapeamento de uma paleta para as etapas do Combinar (fundo, título, texto, botão).
// OKLCH é usado porque a claridade dele acompanha o que o olho percebe: uma paleta
// gerada nele não fica com um amarelo estourado ao lado de um azul apagado.

// ---------- conversões ----------
export function normHex(v) {
  let s = String(v || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(s) ? '#' + s : null;
}

export function hexToRgb(hex) {
  const n = parseInt(normHex(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb) {
  return '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

const toLinear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const fromLinear = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklab([r8, g8, b8]) {
  const [r, g, b] = [r8, g8, b8].map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

// Devolve os canais lineares (0 a 1), sem cortar: serve também para testar se a cor cabe no sRGB.
function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

export function toOklch(hex) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { l: L, c: C, h: C < 1e-4 ? 0 : H };
}

const inGamut = (lin) => lin.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
const labOf = (l, c, h) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];

// Converte OKLCH para hexadecimal. Fora do sRGB, reduz a saturação até caber (mantém claridade e matiz).
export function fromOklch(l, c, h) {
  l = Math.max(0, Math.min(1, l));
  c = Math.max(0, c);
  if (!inGamut(oklabToLinear(labOf(l, c, h)))) {
    let lo = 0, hi = c;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (inGamut(oklabToLinear(labOf(l, mid, h)))) lo = mid; else hi = mid; }
    c = lo;
  }
  return rgbToHex(oklabToLinear(labOf(l, c, h)).map((v) => fromLinear(Math.max(0, Math.min(1, v)))));
}

// Mistura duas cores em OKLab (meio do caminho percebido, sem passar por cinza sujo).
export function mix(a, b, t = 0.5) {
  const A = rgbToOklab(hexToRgb(a)), B = rgbToOklab(hexToRgb(b));
  const lin = oklabToLinear(A.map((v, i) => v + (B[i] - v) * t));
  return rgbToHex(lin.map((v) => fromLinear(Math.max(0, Math.min(1, v)))));
}

// ---------- contraste (WCAG 2) ----------
export function luminance(hex) {
  return hexToRgb(hex).map(toLinear).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
// Preto ou branco, o que for mais legível sobre a cor.
export const inkOn = (hex) => (contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff');

// Clareia ou escurece a cor (mesma matiz) até atingir o contraste mínimo com o fundo.
export function ensureContrast(hex, bg, min) {
  if (contrast(hex, bg) >= min) return hex;
  const { l, c, h } = toOklch(hex);
  const dir = toOklch(bg).l > 0.6 ? -1 : 1;
  for (let L = l; L >= 0 && L <= 1; L += dir * 0.015) {
    const v = fromOklch(L, c, h);
    if (contrast(v, bg) >= min) return v;
  }
  return dir < 0 ? '#000000' : '#ffffff';
}

// ---------- nomes ----------
// Nome descritivo em português, a partir da matiz e da claridade. Serve para reconhecer a cor, não é um padrão de mercado.
const HUES = [
  [20, 'Vinho', 'Vermelho', 'Rosa'],
  [45, 'Tijolo', 'Coral', 'Salmão'],
  [70, 'Marrom', 'Laranja', 'Pêssego'],
  [95, 'Caramelo', 'Âmbar', 'Creme'],
  [115, 'Oliva', 'Amarelo', 'Baunilha'],
  [135, 'Musgo', 'Lima', 'Pistache'],
  [165, 'Floresta', 'Verde', 'Menta'],
  [200, 'Pinho', 'Verde-água', 'Água'],
  [235, 'Petróleo', 'Ciano', 'Céu'],
  [260, 'Marinho', 'Azul', 'Azul-claro'],
  [285, 'Índigo', 'Anil', 'Lavanda'],
  [315, 'Berinjela', 'Violeta', 'Lilás'],
  [350, 'Ameixa', 'Magenta', 'Orquídea'],
  [361, 'Vinho', 'Vermelho', 'Rosa'],
];

export function colorName(hex) {
  const { l, c, h } = toOklch(hex);
  if (c < 0.03 || l < 0.14) {
    if (l < 0.2) return 'Preto';
    if (l < 0.36) return 'Grafite';
    if (l < 0.56) return 'Cinza escuro';
    if (l < 0.76) return 'Cinza';
    if (l < 0.9) return 'Cinza claro';
    if (l < 0.975) return 'Off-white';
    return 'Branco';
  }
  const row = HUES.find(([max]) => h < max) || HUES[0];
  const name = l < 0.45 ? row[1] : l > 0.8 ? row[3] : row[2];
  if (l < 0.26) return name + ' profundo';
  if (c < 0.06) return name + ' acinzentado';
  if (c > 0.2 && l >= 0.45 && l <= 0.8) return name + ' vivo';
  return name;
}

// ---------- leitura de códigos colados ----------
// Aceita links de sites de paletas (coolors.co/080705-362023-..., colorhunt.co/palette/0807053620...),
// lista de códigos com ou sem # e CSS.
export function parseColors(text) {
  const s = String(text || '');
  const coolors = s.match(/coolors\.co\/(?:palette\/)?([0-9a-f]{6}(?:-[0-9a-f]{6})+)/i);
  if (coolors) return coolors[1].split('-').map(normHex);
  // colorhunt.co/palette/264653e9c46af4a261e76f51: as cores vêm emendadas, 6 dígitos cada
  const hunt = s.match(/colorhunt\.co\/palette\/([0-9a-f]{12,60})(?![0-9a-f])/i);
  if (hunt && hunt[1].length % 6 === 0) return hunt[1].match(/.{6}/g).map(normHex);
  const out = [];
  const re = /#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])|(?<![0-9a-z#])([0-9a-f]{6})(?![0-9a-z])/gi;
  let m;
  while ((m = re.exec(s))) { const v = normHex(m[1] || m[2]); if (v) out.push(v); }
  return out;
}

export const coolorsUrl = (colors) => 'https://coolors.co/' + colors.map((c) => c.slice(1)).join('-');

// ---------- geração ----------
export const MODES = [
  ['auto', 'Automático', 'Varia entre as harmonias a cada geração'],
  ['analog', 'Análogas', 'Matizes vizinhas no círculo cromático'],
  ['mono', 'Monocromática', 'Uma matiz em claridades diferentes'],
  ['complement', 'Complementares', 'Uma matiz e a oposta'],
  ['split', 'Complementar dividida', 'Uma matiz e as duas vizinhas da oposta'],
  ['triad', 'Tríade', 'Três matizes à mesma distância'],
  ['square', 'Quadrado', 'Quatro matizes à mesma distância'],
];
const OFFSETS = {
  analog: [0, 30, -30, 55, -55],
  mono: [0],
  complement: [0, 180, 0, 180, 20],
  split: [0, 150, 210],
  triad: [0, 120, 240],
  square: [0, 90, 180, 270],
};

const rnd = (rng, a, b) => a + rng() * (b - a);

// Maior saturação (chroma OKLCH) que cabe na tela para uma claridade e matiz.
export function maxChroma(l, h) {
  let lo = 0, hi = 0.4;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (inGamut(oklabToLinear(labOf(l, mid, h)))) lo = mid; else hi = mid; }
  return lo;
}

// Gera n cores. fixed[i] (hexadecimal) mantém a cor travada na posição; null gera uma nova.
// As cores novas seguem a matiz da primeira cor travada com saturação, para combinar com ela.
// A saturação é escolhida em relação ao máximo que cada cor permite na tela, calibrada com
// paletas populares de sites de paletas (cerca de 70% das cores vivas, claridade média 0,66).
export function generatePalette(n, fixed = [], mode = 'auto', rng = Math.random) {
  if (mode === 'auto') {
    const bag = ['analog', 'analog', 'complement', 'complement', 'split', 'triad', 'mono', 'square'];
    mode = bag[Math.floor(rng() * bag.length)];
  }
  const anchor = fixed.filter(Boolean).map(toOklch).find((o) => o.c > 0.04);
  const base = anchor ? anchor.h : rnd(rng, 0, 360);
  const offs = [...OFFSETS[mode]];
  for (let i = offs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [offs[i], offs[j]] = [offs[j], offs[i]]; }

  // claridades espalhadas do escuro ao claro, com folga aleatória nas pontas
  const lo = rnd(rng, 0.28, 0.45), hi = rnd(rng, 0.86, 0.96);
  let ls = Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / Math.max(1, n - 1) + rnd(rng, -0.04, 0.04));
  if (rng() < 0.3) ls = ls.sort(() => rng() - 0.5); // às vezes fora de ordem
  // humor da paleta: a maioria viva; algumas mais suaves, para variar
  const mood = rng();
  const [smin, smax] = mood < 0.7 ? [0.66, 1] : mood < 0.9 ? [0.42, 0.82] : [0.22, 0.55];
  const neutral = rng() < 0.25 ? (rng() < 0.5 ? 0 : n - 1) : -1; // às vezes uma ponta quase neutra dá respiro

  return Array.from({ length: n }, (_, i) => {
    if (fixed[i]) return fixed[i];
    const l = Math.max(0.12, Math.min(0.97, ls[i]));
    const h = (base + offs[i % offs.length] + rnd(rng, -10, 10) + 360) % 360;
    const sat = i === neutral ? rnd(rng, 0.03, 0.1) : rnd(rng, smin, smax);
    return fromOklch(l, maxChroma(l, h) * sat, h);
  });
}

// Tons de uma cor: a mesma matiz do escuro ao claro.
export function shades(hex, count = 11) {
  const { c, h } = toOklch(hex);
  return Array.from({ length: count }, (_, i) => {
    const l = 0.12 + (0.86 * i) / (count - 1);
    const edge = Math.max(0.25, 1 - Math.abs(l - 0.6) * 1.3);
    return fromOklch(l, c * edge * 1.1, h);
  });
}

// ---------- paleta para o Combinar ----------
// Escolhe fundo, título, subtítulo, texto, botão e texto do botão a partir das cores da paleta.
// variant: 'auto' (a ponta mais extrema vira fundo), 'light' (a cor mais clara) ou 'dark' (a mais escura).
// Quando nenhuma cor da paleta tem contraste suficiente, ajusta a claridade da melhor candidata
// e marca a etapa em `adjusted`.
export function paletteToRoles(colors, variant = 'auto') {
  const list = [...new Set(colors.map(normHex).filter(Boolean))];
  if (!list.length) return null;
  const info = list.map((hex) => ({ hex, ...toOklch(hex) }));
  const byL = [...info].sort((a, b) => a.l - b.l);
  const darkest = byL[0], lightest = byL[byL.length - 1];
  if (variant === 'auto') variant = 1 - lightest.l <= darkest.l ? 'light' : 'dark';
  const bg = (variant === 'light' ? lightest : darkest).hex;
  const rest = info.filter((x) => x.hex !== bg);
  const pool = rest.length ? rest : info;
  const adjusted = [];
  const byContrast = (a, b) => contrast(b.hex, bg) - contrast(a.hex, bg);
  const best = (min, prefer) => {
    const ok = pool.filter((x) => contrast(x.hex, bg) >= min);
    return ok.length ? [...ok].sort(prefer)[0].hex : null;
  };
  const fix = (role, pick, min) => {
    if (pick) return pick;
    adjusted.push(role);
    return ensureContrast([...pool].sort(byContrast)[0].hex, bg, min);
  };

  const title = fix('title', best(4.5, byContrast), 4.5);
  // subtítulo: a cor mais saturada que ainda lê bem, de preferência diferente do título
  let sub = best(3, (a, b) => (a.hex === title) - (b.hex === title) || b.c - a.c) || title;
  if (sub === title) {
    // só uma cor lê bem: o subtítulo usa a cor mais saturada da paleta, ajustada para 3:1
    const other = pool.filter((x) => x.hex !== title).sort((a, b) => b.c - a.c)[0];
    if (other && other.c > 0.04) { sub = ensureContrast(other.hex, bg, 3); adjusted.push('sub'); }
  }
  // texto: a cor legível menos saturada (texto corrido cansa menos sem cor forte), sem repetir o subtítulo se der
  const body = fix('body', best(4.5, (a, b) => (a.hex === sub) - (b.hex === sub) || a.c - b.c), 4.5);
  // botão: a cor mais saturada que se destaca do fundo (o texto dentro dele tem contraste próprio)
  const vivid = pool.filter((x) => contrast(x.hex, bg) >= 1.6).sort((a, b) => b.c - a.c)[0] || [...pool].sort(byContrast)[0];
  const accent = vivid.hex;
  // texto do botão: de preferência uma cor da própria paleta; se nenhuma ler bem, preto ou branco
  let accentText = [bg, title, body].sort((a, b) => contrast(b, accent) - contrast(a, accent))[0];
  if (contrast(accentText, accent) < 4.5) accentText = inkOn(accent);
  return { colors: { bg, title, sub, body, accent, accentText }, variant, adjusted };
}

// ---------- círculo cromático ----------
// Círculo tradicional dos pintores (vermelho, amarelo, azul): é nele que designers pensam
// harmonias, e o complemento do vermelho é o verde (no círculo das telas seria um ciano).
// Cada ponto liga um ângulo do círculo tradicional à matiz HSV correspondente.
const RYB = [[0, 0], [60, 30], [120, 60], [180, 120], [240, 220], [300, 280], [360, 360]];
const lerpTable = (table, x, from, to) => {
  x = ((x % 360) + 360) % 360;
  for (let i = 1; i < table.length; i++) {
    const a = table[i - 1], b = table[i];
    if (x <= b[from]) return a[to] + ((x - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  }
  return x;
};
export const rybToHue = (deg) => lerpTable(RYB, deg, 0, 1) % 360;
export const hueToRyb = (hue) => lerpTable(RYB, hue, 1, 0) % 360;

function hsvHex(h) {
  const f = (n) => { const k = (n + h / 60) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); };
  return rgbToHex([f(5), f(3), f(1)]);
}
// A cor pura de um ponto do círculo tradicional.
export const wheelColor = (deg) => hsvHex(rybToHue(deg));

// Matiz HSV de uma cor (para posicionar no círculo a cor de uma paleta existente).
export function hsvHue(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

// Esquemas do círculo: [id, nome, usa distância?, descrição]
export const WHEEL_SCHEMES = [
  ['mono', 'Monocromática', false, 'Uma matiz em vários tons'],
  ['analog', 'Análogas', true, 'A matiz e as vizinhas dos dois lados'],
  ['complement', 'Complementar', false, 'A matiz e a oposta'],
  ['split', 'Complementar dividida', true, 'A matiz e as duas vizinhas da oposta'],
  ['triad', 'Tríade', false, 'Três matizes à mesma distância'],
  ['tetrad', 'Tétrade', true, 'Dois pares de opostas, em retângulo'],
  ['square', 'Quadrado', false, 'Quatro matizes à mesma distância'],
];
export function schemeAngles(scheme, dist = 30) {
  const d = Math.max(5, Math.min(90, dist));
  return {
    mono: [0], analog: [0, -d, d], complement: [0, 180], split: [0, 180 - d, 180 + d],
    triad: [0, 120, 240], tetrad: [0, d, 180, 180 + d], square: [0, 90, 180, 270],
  }[scheme] || [0];
}
export const HUE_ROLES = { mono: ['Principal'], analog: ['Principal', 'Vizinha', 'Vizinha'], complement: ['Principal', 'Complementar'], split: ['Principal', 'Dividida', 'Dividida'], triad: ['Principal', 'Segunda', 'Terceira'], tetrad: ['Principal', 'Vizinha', 'Complementar', 'Complementar da vizinha'], square: ['Principal', 'Segunda', 'Complementar', 'Quarta'] };

// Tons por matiz, do escuro ao claro: [claridade, saturação relativa ao máximo da tela]
export const WHEEL_TONES = [
  ['vivo', 'Vivo', [[0.3, 0.85], [0.45, 1], [0.6, 1], [0.75, 0.9], [0.9, 0.55]]],
  ['pastel', 'Pastel', [[0.55, 0.5], [0.67, 0.5], [0.78, 0.45], [0.87, 0.4], [0.94, 0.3]]],
  ['escuro', 'Escuro', [[0.17, 0.6], [0.25, 0.8], [0.34, 0.9], [0.44, 0.9], [0.56, 0.8]]],
  ['suave', 'Suave', [[0.32, 0.32], [0.46, 0.36], [0.6, 0.36], [0.74, 0.32], [0.88, 0.26]]],
];
export function wheelTones(deg, tone = 'vivo') {
  const { h } = toOklch(wheelColor(deg));
  const steps = (WHEEL_TONES.find(([id]) => id === tone) || WHEEL_TONES[0])[2];
  return steps.map(([l, s]) => fromOklch(l, maxChroma(l, h) * s, h));
}

// Todas as matizes do esquema, cada uma com seus 5 tons.
export function wheelScheme(base, scheme, dist, tone) {
  return schemeAngles(scheme, dist).map((off, i) => {
    const deg = (((base + off) % 360) + 360) % 360;
    return { deg, role: (HUE_ROLES[scheme] || [])[i] || '', tones: wheelTones(deg, tone) };
  });
}

// Seleção automática de 5 cores: o tom médio de cada matiz, completado com o escuro e o
// claro da principal; devolve pares [matiz, tom], do mais escuro ao mais claro.
export function wheelAutoPick(hues) {
  const pick = hues.length === 1 ? [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] : hues.map((_, i) => [i, 2]);
  for (const extra of [[0, 0], [0, 4], [0, 1], [0, 3]]) {
    if (pick.length >= 5) break;
    if (!pick.some(([a, b]) => a === extra[0] && b === extra[1])) pick.push(extra);
  }
  return pick.sort((a, b) => toOklch(hues[a[0]].tones[a[1]]).l - toOklch(hues[b[0]].tones[b[1]]).l);
}
