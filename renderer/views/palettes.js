// Paletas: gerador de paletas e círculo cromático, ligados ao Combinar.
// Espaço gera cores novas, o cadeado mantém as que você quer, e a prévia mostra a paleta
// aplicada às fontes do Combinar, com o contraste de cada etapa do texto.
import { h, icon, iconButton, toast, menu, popover, closePopover, modal, prompt, confirmBox } from '../lib/ui.js';
import { S, api, saveLocal, emit, resolveFamily, loadGoogle } from '../state.js';
import {
  normHex, colorName, contrast, inkOn, toOklch, generatePalette, shades, mix, parseColors, coolorsUrl, MODES, paletteToRoles,
  wheelColor, wheelScheme, wheelAutoPick, WHEEL_SCHEMES, WHEEL_TONES, hsvHue, hueToRyb,
} from '../lib/color.js';
import { loadConfig, sendColorsToPairs } from './pairs.js';
import { paintChoice } from './compare.js';

const MIN = 2, MAX = 10;
// Paleta inicial: a referência que deu origem a esta aba.
const REFERENCE = ['#080705', '#362023', '#700548', '#7272ab', '#7899d4'];
// Sugestões do "Para começar" (16, em quatro fileiras de quatro).
const SUGGESTIONS = [
  ['Ameixa e lavanda', REFERENCE],
  ['Papel e grafite', ['#f7f6f3', '#d9d8d3', '#8e8e8a', '#3d3d3b', '#000000']],
  ['Neon', ['#000000', '#1a1a19', '#39ff14', '#c9c8c3', '#f7f6f3']],
  ['Elétrico', ['#0a0a23', '#3d2bff', '#ff2d75', '#ffd23f', '#f4f4f8']],
  ['Terracota', ['#2b2118', '#8a5a33', '#b4532a', '#e9c46a', '#efe6d8']],
  ['Oceano', ['#0f2a3d', '#1d4e6b', '#8fd3e8', '#d5e6ee', '#f2c14e']],
  ['Floresta', ['#1f3b2d', '#4e7a5a', '#a3b18a', '#dad7cd', '#f3f1ea']],
  ['Entardecer', ['#2d1b4e', '#7a2e6b', '#e2546b', '#f8a45b', '#ffe5b4']],
  ['Vinho', ['#2a0f17', '#5c1a2b', '#a4485a', '#e0a39a', '#f6e7df']],
  ['Cítrico', ['#1b3a2f', '#2f7d4f', '#9fd356', '#f4e04d', '#fff8d6']],
  ['Algodão-doce', ['#5b4b8a', '#a78bfa', '#f5a3c7', '#ffd6e5', '#fff4f8']],
  ['Café', ['#2b1d14', '#5c3d2e', '#a47148', '#d9b48f', '#f5ebe0']],
  ['Caribe', ['#033649', '#036564', '#14b8a6', '#7ee8d8', '#f2fdfb']],
  ['Menta', ['#12372a', '#436850', '#7fcfb0', '#c9f2e1', '#f4fbf8']],
  ['Ferrugem', ['#1f1a17', '#6b2d14', '#c2571a', '#e8a87c', '#f6e7d7']],
  ['Nórdico', ['#1d2b3a', '#3e5c76', '#748cab', '#c8d3e0', '#f0ebd8']],
];
const VARIANTS = [['auto', 'Automático', 'A ponta mais extrema da paleta vira o fundo'], ['light', 'Fundo claro', 'A cor mais clara vira o fundo'], ['dark', 'Fundo escuro', 'A cor mais escura vira o fundo']];
const ROLE_LABELS = [['bg', 'Fundo'], ['title', 'Título'], ['sub', 'Subtítulo'], ['body', 'Texto'], ['accent', 'Botão'], ['accentText', 'Texto do botão']];
const PREVIEW_SCALE = 0.62;
const TRANSFORM = { none: 'none', upper: 'uppercase', lower: 'lowercase' };
const COLOR_DRAG = 'application/x-gesfont-color';

function loadState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem('gf.palette')); } catch {}
  const colors = (s && Array.isArray(s.colors) ? s.colors : []).map(normHex).filter(Boolean).slice(0, MAX);
  const ok = colors.length >= MIN;
  return {
    colors: ok ? colors : [...REFERENCE],
    locks: ok ? colors.map((_, i) => !!(s.locks && s.locks[i])) : REFERENCE.map(() => false),
    mode: s && MODES.some(([v]) => v === s.mode) ? s.mode : 'auto',
    variant: s && VARIANTS.some(([v]) => v === s.variant) ? s.variant : 'auto',
    view: s && s.view === 'wheel' ? 'wheel' : 'gen',
    wheel: loadWheel(s && s.wheel, ok ? colors : REFERENCE),
  };
}

// Estado do círculo cromático. Sem estado salvo, começa na matiz da cor mais saturada da paleta.
function loadWheel(w, colors) {
  const vivid = [...colors].sort((a, b) => toOklch(b).c - toOklch(a).c)[0];
  return {
    base: w && Number.isFinite(w.base) ? w.base : Math.round(hueToRyb(hsvHue(vivid))),
    scheme: w && WHEEL_SCHEMES.some(([id]) => id === w.scheme) ? w.scheme : 'triad',
    dist: w && Number.isFinite(w.dist) ? Math.max(10, Math.min(60, w.dist)) : 30,
    tone: w && WHEEL_TONES.some(([id]) => id === w.tone) ? w.tone : 'vivo',
    sel: w && Array.isArray(w.sel) ? w.sel : null,
  };
}

const sameColors = (a, b) => a.length === b.length && a.every((c, i) => c.toLowerCase() === b[i].toLowerCase());
const shortName = (colors) => [...new Set(colors.map((c) => colorName(c).split(' ')[0]))].slice(0, 3).join(', ');

export function mountPalettes(root) {
  let st = loadState();
  const past = [], future = [];
  const persist = () => saveLocal('palette', st);
  const snap = () => ({ colors: [...st.colors], locks: [...st.locks] });

  function commit(next) {
    past.push(snap());
    if (past.length > 80) past.shift();
    future.length = 0;
    st = { ...st, ...next };
    persist();
    draw();
  }
  function undo() { if (!past.length) return; future.push(snap()); Object.assign(st, past.pop()); persist(); draw(); }
  function redo() { if (!future.length) return; past.push(snap()); Object.assign(st, future.pop()); persist(); draw(); }

  // ---------- ações ----------
  function generate() {
    const fixed = st.colors.map((c, i) => (st.locks[i] ? c : null));
    if (fixed.every(Boolean)) { toast('Todas as cores estão travadas. Destrave alguma para gerar.'); return; }
    commit({ colors: generatePalette(st.colors.length, fixed, st.mode) });
  }
  function setColor(i, v) { const c = [...st.colors]; c[i] = v; commit({ colors: c }); }
  function insertAt(i) {
    if (st.colors.length >= MAX) { toast(`A paleta vai até ${MAX} cores`); return; }
    const c = [...st.colors], l = [...st.locks];
    c.splice(i, 0, mix(c[i - 1], c[i]));
    l.splice(i, 0, false);
    commit({ colors: c, locks: l });
  }
  function append() {
    if (st.colors.length >= MAX) { toast(`A paleta vai até ${MAX} cores`); return; }
    // a cor nova segue a harmonia das que já estão na paleta
    const next = generatePalette(st.colors.length + 1, [...st.colors, null], st.mode);
    commit({ colors: next, locks: [...st.locks, false] });
  }
  function removeAt(i) {
    if (st.colors.length <= MIN) return;
    commit({ colors: st.colors.filter((_, k) => k !== i), locks: st.locks.filter((_, k) => k !== i) });
  }
  function moveTo(from, to) {
    if (from === to || from < 0) return;
    const c = [...st.colors], l = [...st.locks];
    const [cc] = c.splice(from, 1); const [ll] = l.splice(from, 1);
    c.splice(to, 0, cc); l.splice(to, 0, ll);
    commit({ colors: c, locks: l });
  }
  function toggleLock(i) { st.locks = st.locks.map((v, k) => (k === i ? !v : v)); persist(); draw(); }
  function loadColors(colors, msg) {
    const c = colors.map(normHex).filter(Boolean).slice(0, MAX);
    if (c.length < MIN) { toast('Não encontrei pelo menos duas cores nesse texto.', 'error'); return false; }
    st.view = 'gen';
    commit({ colors: c, locks: c.map(() => false) });
    scroll.scrollTo({ top: 0, behavior: 'smooth' });
    if (msg) toast(msg);
    return true;
  }
  const copy = (text, msg) => { navigator.clipboard.writeText(text); toast(msg); };

  // ---------- cabeçalho ----------
  const countEl = h('span', { class: 'view-count' });
  const undoBtn = iconButton('undo', 'Desfazer (Cmd+Z)', undo);
  const redoBtn = iconButton('redo', 'Refazer (Cmd+Shift+Z)', redo);
  const addBtn = iconButton('plus', 'Adicionar uma cor', append);
  const modeSel = h('select', { class: 'select select-sm', 'aria-label': 'Harmonia', onChange: (e) => { st.mode = e.target.value; persist(); modeSel.title = MODES.find(([v]) => v === st.mode)[2]; } },
    MODES.map(([v, l]) => h('option', { value: v, selected: st.mode === v }, l)));
  modeSel.title = MODES.find(([v]) => v === st.mode)[2];

  const viewSeg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Modo' });
  const genCtrls = h('div', { class: 'pal-bar-group' },
    h('label', { class: 'pal-bar-field' }, h('span', { class: 'muted small' }, 'Harmonia'), modeSel),
    h('span', { class: 'pal-bar-sep' }),
    undoBtn, redoBtn, addBtn);
  const genBtn = h('button', { class: 'btn btn-primary pal-gen', onClick: (e) => { e.currentTarget.blur(); spaceAction(); } }, icon('shuffle'), h('span', { class: 'pal-gen-label' }, 'Gerar'), h('kbd', { class: 'kbd' }, 'Espaço'));

  root.append(
    h('header', { class: 'view-head view-head-plain' },
      h('div', { class: 'view-title-row' }, h('h1', { class: 'view-title' }, 'Paletas'), countEl,
        h('div', { class: 'view-actions' },
          h('button', { class: 'btn', onClick: openImport }, icon('download'), 'Importar'),
          h('button', { class: 'btn', onClick: (e) => menu(e.currentTarget, exportItems(activeColors())) }, icon('export'), 'Exportar'),
          h('button', { class: 'btn', onClick: savePalette }, icon('star'), 'Salvar'))),
      h('div', { class: 'pal-bar' },
        viewSeg, h('span', { class: 'pal-bar-sep' }), genCtrls,
        h('span', { class: 'pal-bar-hint' }),
        genBtn)));

  const board = h('div', { class: 'pal-board', role: 'list', 'aria-label': 'Cores da paleta' });
  const wheelPanel = h('div', { class: 'pal-wheel' });
  const preview = h('section', { class: 'pal-panel' });
  const library = h('section', { class: 'pal-panel' });
  const scroll = h('div', { class: 'pal-scroll' }, board, wheelPanel, h('div', { class: 'pal-panels' }, preview, library));
  root.append(scroll);

  // ---------- colunas ----------
  function column(hex, i) {
    const ink = inkOn(hex);
    const locked = st.locks[i];
    const n = st.colors.length;
    const tool = (name, title, fn, cls = '') => h('button', { class: 'pal-tool ' + cls, title, 'aria-label': title, onClick: (e) => { e.stopPropagation(); fn(e); } }, icon(name));
    const hexBtn = h('button', { class: 'pal-hex', title: 'Clique para editar o código', onClick: () => editHex(i, hexBtn) }, hex.slice(1).toUpperCase());
    const nameEl = h('span', { class: 'pal-name' }, colorName(hex));
    const picker = h('input', { type: 'color', value: hex, 'aria-label': 'Escolher no seletor de cor', tabindex: '-1',
      onInput: (e) => { el.style.background = e.target.value; el.style.color = inkOn(e.target.value); hexBtn.textContent = e.target.value.slice(1).toUpperCase(); nameEl.textContent = colorName(e.target.value); },
      onChange: (e) => setColor(i, e.target.value.toLowerCase()) });
    const el = h('div', { class: 'pal-col' + (locked ? ' is-locked' : ''), role: 'listitem', style: { background: hex, color: ink } },
      i > 0 ? h('div', { class: 'pal-insert-zone' }, h('button', { class: 'pal-insert', title: 'Adicionar uma cor aqui', 'aria-label': 'Adicionar uma cor aqui', onClick: () => insertAt(i) }, icon('plus'))) : null,
      h('div', { class: 'pal-tools' },
        n > MIN ? tool('x', 'Remover cor', () => removeAt(i)) : null,
        tool('layers', 'Tons desta cor', (e) => openShades(i, e.currentTarget)),
        h('button', { class: 'pal-tool pal-grip', title: 'Arrastar para mudar de lugar', 'aria-label': 'Arrastar para mudar de lugar', draggable: 'true',
          onDragstart: (e) => { e.dataTransfer.setData(COLOR_DRAG, String(i)); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setDragImage(el, el.offsetWidth / 2, 60); el.classList.add('is-dragging'); },
          onDragend: () => el.classList.remove('is-dragging') }, icon('grip')),
        tool('copy', 'Copiar código', () => copy(hex.toUpperCase(), `${hex.toUpperCase()} copiado`)),
        h('label', { class: 'pal-tool pal-pick', title: 'Seletor de cor' }, icon('pipette'), picker),
        tool(locked ? 'lock' : 'unlock', locked ? 'Destravar' : 'Travar: a cor não muda ao gerar', () => toggleLock(i), 'pal-lock' + (locked ? ' is-pinned' : ''))),
      h('div', { class: 'pal-info' }, hexBtn, nameEl));
    el.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes(COLOR_DRAG)) { e.preventDefault(); el.classList.add('is-drop'); } });
    el.addEventListener('dragleave', () => el.classList.remove('is-drop'));
    el.addEventListener('drop', (e) => { if (!e.dataTransfer.types.includes(COLOR_DRAG)) return; e.preventDefault(); el.classList.remove('is-drop'); moveTo(+e.dataTransfer.getData(COLOR_DRAG), i); });
    return el;
  }

  function editHex(i, btn) {
    const input = h('input', { class: 'pal-hex-input', value: btn.textContent, maxlength: '7', spellcheck: 'false', 'aria-label': 'Código hexadecimal',
      onKeydown: (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') input.blur();
        if (e.key === 'Escape') { input.dataset.cancel = '1'; input.blur(); }
      },
      onBlur: () => {
        const v = normHex(input.value);
        if (!input.dataset.cancel && v && v !== st.colors[i]) setColor(i, v);
        else { if (!input.dataset.cancel && !v) toast('Use um código de 6 dígitos, como 7272AB.', 'error'); draw(); }
      } });
    btn.replaceWith(input);
    input.focus(); input.select();
  }

  function openShades(i, anchor) {
    const cur = st.colors[i];
    const list = shades(cur);
    const L = toOklch(cur).l;
    const near = list.reduce((b, s, k) => (Math.abs(toOklch(s).l - L) < Math.abs(toOklch(list[b]).l - L) ? k : b), 0);
    popover(anchor, h('div', { class: 'pal-shades' },
      h('div', { class: 'pal-shades-title' }, h('strong', {}, 'Tons'), h('span', { class: 'muted' }, ' do escuro ao claro, mesma matiz')),
      h('div', { class: 'pal-shades-row' }, list.map((s, k) => h('button', {
        class: 'pal-shade' + (k === near ? ' is-near' : ''), style: { background: s, color: inkOn(s) }, title: `${s.toUpperCase()} ${colorName(s)}`, 'aria-label': `Usar ${s.toUpperCase()}`,
        onClick: () => { closePopover(); setColor(i, s); },
      })))), { width: 340 });
  }

  // ---------- círculo cromático ----------
  // Inspirado nos círculos dos pintores: escolha a matiz principal arrastando no círculo,
  // um esquema (análogas, tríade...) e um tom (vivo, pastel...). Cada matiz do esquema
  // mostra 5 tons; os escolhidos formam a paleta, que pode ir para o gerador.
  const W = st.wheel;
  const wheelHues = () => wheelScheme(W.base, W.scheme, W.dist, W.tone);
  function wheelPicks(hues) {
    const valid = (W.sel || []).filter(([a, b]) => hues[a] && hues[a].tones[b]);
    return valid.length >= 1 ? valid : wheelAutoPick(hues);
  }
  function activeColors() {
    if (st.view !== 'wheel') return st.colors;
    const hues = wheelHues();
    return wheelPicks(hues).map(([a, b]) => hues[a].tones[b]);
  }
  function spaceAction() {
    if (st.view === 'wheel') { W.base = Math.round(Math.random() * 360); W.sel = null; persist(); draw(); }
    else generate();
  }
  const setWheel = (patch, keepSel = true) => { Object.assign(W, patch); if (!keepSel) W.sel = null; persist(); draw(); };

  const RING = 248; // tamanho do círculo em px
  const ring = h('div', { class: 'pal-ring', style: { width: RING + 'px', height: RING + 'px' } });
  const ringSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ringSvg.setAttribute('viewBox', `0 0 ${RING} ${RING}`);
  ringSvg.setAttribute('class', 'pal-ring-lines');
  const ringCenter = h('div', { class: 'pal-ring-center' });
  ring.style.background = `conic-gradient(${Array.from({ length: 37 }, (_, i) => `${wheelColor(i * 10)} ${i * 10}deg`).join(', ')})`;
  const ringWrap = h('div', { class: 'pal-ring-wrap', style: { width: RING + 'px', height: RING + 'px' }, role: 'slider', tabindex: '0', 'aria-label': 'Matiz principal no círculo cromático', 'aria-valuemin': '0', 'aria-valuemax': '359' },
    ring, ringSvg, ringCenter);
  const angleAt = (e) => {
    const r = ringWrap.getBoundingClientRect();
    const a = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
    return Math.round((a + 360) % 360);
  };
  let dragging = false, raf = 0, pendingAngle = 0;
  ringWrap.addEventListener('pointerdown', (e) => { dragging = true; ringWrap.setPointerCapture(e.pointerId); W.sel = null; pendingAngle = angleAt(e); setWheel({ base: pendingAngle }); });
  ringWrap.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    pendingAngle = angleAt(e);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; setWheel({ base: pendingAngle }); });
  });
  const stopDrag = () => { dragging = false; };
  ringWrap.addEventListener('pointerup', stopDrag);
  ringWrap.addEventListener('pointercancel', stopDrag);
  ringWrap.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 15 : 3;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setWheel({ base: (W.base + step) % 360 }, false); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setWheel({ base: (W.base - step + 360) % 360 }, false); }
  });

  const schemeChips = h('div', { class: 'pal-chips' });
  const distRow = h('label', { class: 'pal-dist' });
  const toneSeg = h('div', { class: 'seg' });
  const tonesTable = h('div', { class: 'pal-tones' });
  const pickStrip = h('div', { class: 'pal-pick-strip' });
  wheelPanel.append(
    h('div', { class: 'pal-wheel-left' }, ringWrap, distRow),
    h('div', { class: 'pal-wheel-right' },
      h('div', { class: 'pal-wheel-field' }, h('span', { class: 'ctl-label' }, 'Esquema'), schemeChips),
      h('div', { class: 'pal-wheel-field' }, h('span', { class: 'ctl-label' }, 'Tom'), toneSeg),
      h('div', { class: 'pal-wheel-field' }, h('span', { class: 'ctl-label' }, 'Tons de cada matiz', h('span', { class: 'muted' }, 'clique para escolher')), tonesTable),
      h('div', { class: 'pal-wheel-foot' }, pickStrip,
        h('button', { class: 'btn', title: 'Volta à escolha automática de cinco cores', onClick: () => setWheel({}, false) }, 'Automático'),
        h('button', { class: 'btn btn-primary', onClick: () => { loadColors(activeColors(), 'Paleta levada para o gerador'); } }, icon('shuffle'), 'Levar ao gerador'))));

  function drawWheel() {
    const hues = wheelHues();
    const picks = wheelPicks(hues);
    const key = (a, b) => a + ':' + b;
    const order = new Map(picks.map(([a, b], i) => [key(a, b), i + 1]));
    const R = RING / 2, rMark = R - 19;
    const pos = (deg) => [R + rMark * Math.sin((deg * Math.PI) / 180), R - rMark * Math.cos((deg * Math.PI) / 180)];
    ringSvg.replaceChildren();
    hues.forEach((hu, i) => {
      const [x, y] = pos(hu.deg);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      Object.entries({ x1: R, y1: R, x2: x, y2: y, class: i === 0 ? 'is-main' : '' }).forEach(([k, v]) => line.setAttribute(k, v));
      ringSvg.append(line);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      Object.entries({ cx: x, cy: y, r: i === 0 ? 11 : 8, fill: hu.tones[2], class: 'pal-ring-dot' + (i === 0 ? ' is-main' : '') }).forEach(([k, v]) => dot.setAttribute(k, v));
      ringSvg.append(dot);
    });
    const main = hues[0].tones[2];
    ringCenter.style.background = main;
    ringCenter.style.color = inkOn(main);
    ringCenter.textContent = main.slice(1).toUpperCase();
    ringWrap.setAttribute('aria-valuenow', String(W.base));

    const usesDist = (WHEEL_SCHEMES.find(([id]) => id === W.scheme) || [])[2];
    schemeChips.replaceChildren(...WHEEL_SCHEMES.map(([id, label, , tip]) => h('button', {
      class: 'chip' + (W.scheme === id ? ' is-on' : ''), title: tip, onClick: () => setWheel({ scheme: id }, false),
    }, label)));
    const range = h('input', { type: 'range', min: '10', max: '60', step: '1', value: String(W.dist), 'aria-label': 'Distância entre as matizes',
      onInput: (e) => setWheel({ dist: +e.target.value }) });
    distRow.replaceChildren(h('span', { class: 'muted small' }, 'Distância'), range, h('span', { class: 'small pal-dist-val' }, W.dist + '°'));
    distRow.hidden = !usesDist;
    toneSeg.replaceChildren(...WHEEL_TONES.map(([id, label]) => h('button', {
      class: 'seg-btn' + (W.tone === id ? ' is-on' : ''), onClick: () => setWheel({ tone: id }),
    }, label)));

    tonesTable.replaceChildren(...hues.map((hu, a) => h('div', { class: 'pal-tone-row' },
      h('span', { class: 'pal-tone-role' }, hu.role),
      h('div', { class: 'pal-tone-cells' }, hu.tones.map((c, b) => {
        const n = order.get(key(a, b));
        return h('button', {
          class: 'pal-tone' + (n ? ' is-picked' : ''), style: { background: c, color: inkOn(c) }, title: `${c.toUpperCase()} ${colorName(c)}`,
          'aria-pressed': String(!!n), 'aria-label': `${hu.role}, tom ${b + 1}, ${c.toUpperCase()}`,
          onClick: () => {
            let sel = (W.sel && W.sel.length ? W.sel : picks).map((x) => [...x]);
            const at = sel.findIndex(([x, y]) => x === a && y === b);
            if (at >= 0) { if (sel.length <= MIN) { toast(`A paleta precisa de pelo menos ${MIN} cores`); return; } sel.splice(at, 1); }
            else { if (sel.length >= MAX) { toast(`A paleta vai até ${MAX} cores`); return; } sel.push([a, b]); }
            setWheel({ sel });
          },
        }, n ? h('span', { class: 'pal-tone-n' }, n) : null);
      })))));
    pickStrip.replaceChildren(...picks.map(([a, b]) => h('i', { style: { background: hues[a].tones[b] }, title: hues[a].tones[b].toUpperCase() })));
  }

  // ---------- importar, exportar e salvar ----------
  function openImport() {
    const area = h('textarea', { class: 'pair-text pal-import', rows: 4, spellcheck: 'false', placeholder: 'Link de uma paleta ou códigos, como 080705 362023 700548 7272AB 7899D4' });
    modal('Importar paleta', h('div', { class: 'pal-import-body' },
      h('p', { class: 'muted small' }, 'Cole o link de uma paleta de um site de paletas (coolors.co ou colorhunt.co) ou uma lista de códigos hexadecimais, com ou sem #, separados por espaço, vírgula ou linha. Também funciona colar direto na tela, sem abrir esta janela. De outros sites, copie os códigos das cores e cole aqui.'),
      area), [{ label: 'Cancelar', action: () => {} }, { label: 'Importar', primary: true, action: () => loadColors(parseColors(area.value), 'Paleta importada') }]);
    setTimeout(() => area.focus(), 30);
  }

  function exportItems(colors) {
    return [
      { label: 'Copiar códigos HEX', action: () => copy(colors.map((c) => c.toUpperCase()).join('\n'), 'Códigos copiados, um por linha') },
      { label: 'Copiar variáveis CSS', action: () => copy(`:root {\n${colors.map((c, i) => `  --cor-${i + 1}: ${c.toUpperCase()}; /* ${colorName(c)} */`).join('\n')}\n}`, 'Variáveis CSS copiadas') },
      { label: 'Copiar link para coolors.co', action: () => copy(coolorsUrl(colors), 'Link copiado') },
      '-',
      { label: 'Abrir em coolors.co', action: () => api.openExternal(coolorsUrl(colors)) },
    ];
  }

  function savePalette() {
    const colors = activeColors();
    const found = S.palettes.find((p) => sameColors(p.colors, colors));
    if (found) { toast(`Essa paleta já está salva como ${found.name}`); return; }
    prompt('Salvar paleta', shortName(colors), (name) => {
      S.palettes.unshift({ id: 'pl' + Date.now().toString(36), name, colors: [...colors], at: Date.now() });
      api.save('palettes', S.palettes);
      emit('palettes');
      toast('Paleta salva. Ela também aparece na seção Cores do Combinar.');
    });
  }

  function savedMenu(e, p) {
    menu(e.currentTarget, [
      { label: 'Abrir no gerador', action: () => loadColors(p.colors) },
      { label: 'Usar no Combinar', action: () => sendColorsToPairs(paletteToRoles(p.colors, st.variant).colors, p.colors, st.variant) },
      { label: 'Renomear', action: () => prompt('Renomear paleta', p.name, (v) => { p.name = v; api.save('palettes', S.palettes); emit('palettes'); }) },
      { label: 'Copiar link para coolors.co', action: () => copy(coolorsUrl(p.colors), 'Link copiado') },
      '-',
      { label: 'Excluir paleta', danger: true, action: () => confirmBox(`Excluir ${p.name}?`, 'A paleta sai da lista. As combinações que já usam essas cores continuam iguais.', 'Excluir', () => { S.palettes = S.palettes.filter((x) => x !== p); api.save('palettes', S.palettes); emit('palettes'); }) },
    ]);
  }

  // ---------- prévia com as fontes do Combinar ----------
  // Os elementos da prévia são criados uma vez: a cada geração só mudam as cores, e as fontes
  // só são reaplicadas quando mudam no Combinar (reaplicar faz a fonte piscar enquanto carrega).
  const pv = {
    seg: h('div', { class: 'seg' }),
    card: h('article', { class: 'pair-card pal-preview-card' }),
    heading: h('h2', { class: 'pair-title' }),
    sub: h('p', { class: 'pair-sub' }),
    body: h('p', { class: 'pair-body' }),
    cta: h('span', { class: 'pair-cta' }),
    contrast: h('div', { class: 'contrast' }),
    roles: h('div', { class: 'pal-roles' }),
    note: h('p', { class: 'pal-note' }),
    fontSig: '',
    colors: null,
  };
  pv.card.append(pv.heading, pv.sub, pv.body, pv.cta);
  preview.append(
    h('div', { class: 'pal-panel-head' }, h('h3', { class: 'pal-panel-title' }, 'Prévia com as fontes do Combinar'), pv.seg),
    pv.card, pv.contrast, pv.roles,
    h('div', { class: 'pal-preview-foot' }, pv.note,
      h('button', { class: 'btn btn-primary', onClick: () => sendColorsToPairs(pv.colors, [...activeColors()], st.variant) }, icon('pair'), 'Usar no Combinar')));

  function paintFonts(cfg) {
    const sig = JSON.stringify(['heading', 'sub', 'body'].map((id) => { const r = cfg.roles[id]; return [r.key, r.choice, r.size, r.lh, r.ls, r.case, r.text]; }).concat([cfg.cta]));
    if (sig === pv.fontSig) return;
    pv.fontSig = sig;
    pv.heading.textContent = cfg.roles.heading.text;
    pv.sub.textContent = cfg.roles.sub.text;
    pv.body.textContent = String(cfg.roles.body.text).split(/\n+/).find((t) => t.trim()) || '';
    pv.cta.textContent = cfg.cta || 'Agendar uma conversa';
    let missing = false;
    for (const id of ['heading', 'sub', 'body']) {
      const rc = cfg.roles[id];
      const el = pv[id];
      const fam = rc.key ? resolveFamily(rc.key) : null;
      if (rc.key && !fam) missing = true;
      if (fam) paintChoice(el, fam, rc.choice);
      el.style.fontSize = Math.round(rc.size * PREVIEW_SCALE * 10) / 10 + 'px';
      el.style.lineHeight = rc.lh;
      el.style.letterSpacing = rc.ls / 1000 + 'em';
      el.style.textTransform = TRANSFORM[rc.case] || 'none';
      if (id === 'body') { if (fam) paintChoice(pv.cta, fam, rc.choice); pv.cta.style.fontSize = el.style.fontSize; }
    }
    if (missing) loadGoogle();
  }

  function drawPreview() {
    const c = paletteToRoles(activeColors(), st.variant).colors;
    pv.colors = c;
    const cfg = loadConfig();
    paintFonts(cfg);
    for (const [k, v] of [['bg', c.bg], ['title', c.title], ['sub', c.sub], ['body', c.body], ['accent', c.accent], ['accent-text', c.accentText]]) pv.card.style.setProperty('--c-' + k, v);

    pv.seg.replaceChildren(...VARIANTS.map(([v, l, tip]) => h('button', {
      class: 'seg-btn' + (st.variant === v ? ' is-on' : ''), title: tip, onClick: () => { st.variant = v; persist(); drawPreview(); },
    }, l)));

    const rows = [['Título', c.title, 3], ['Subtítulo', c.sub, 3], ['Texto', c.body, 4.5], ['Botão', c.accentText, 4.5, c.accent]];
    pv.contrast.replaceChildren(h('span', { class: 'contrast-title' }, 'Contraste'),
      ...rows.map(([label, fg, min, bg]) => {
        const r = contrast(fg, bg || c.bg);
        const ok = r >= min;
        return h('span', { class: 'contrast-item' + (ok ? '' : ' is-low'), title: ok ? 'Boa leitura' : `Abaixo do mínimo recomendado (${String(min).replace('.', ',')}:1)` },
          h('span', { class: 'contrast-dot', style: { background: fg, boxShadow: `0 0 0 3px ${bg || c.bg}` } }),
          `${label} ${r.toFixed(1).replace('.', ',')}:1`, ok ? null : h('strong', {}, ' baixo'));
      }));
    const fromPalette = new Set(activeColors().map((x) => x.toLowerCase()));
    pv.roles.replaceChildren(...ROLE_LABELS.map(([k, l]) => h('button', {
      class: 'pal-role', title: `Copiar ${c[k].toUpperCase()}`, onClick: () => copy(c[k].toUpperCase(), `${l}: ${c[k].toUpperCase()} copiado`),
    }, h('i', { style: { background: c[k] } }), h('span', {}, l), h('code', {}, c[k].slice(1).toUpperCase() + (fromPalette.has(c[k]) ? '' : '*')))));
    const fonts = ['heading', 'body'].map((id) => { const f = cfg.roles[id].key && resolveFamily(cfg.roles[id].key); return f ? f.name : null; }).filter(Boolean);
    const notes = [];
    if (ROLE_LABELS.some(([k]) => !fromPalette.has(c[k]))) notes.push('* Fora da paleta: ajustada para dar leitura.');
    notes.push(fonts.length ? `Fontes do Combinar: ${[...new Set(fonts)].join(' e ')}.` : 'Escolha as fontes na aba Combinar para ver a paleta com elas.');
    pv.note.textContent = notes.join(' ');
  }

  // ---------- paletas salvas e sugestões ----------
  function paletteRow(name, colors, extra) {
    const on = sameColors(colors, st.colors);
    return h('div', { class: 'pal-row' + (on ? ' is-on' : '') },
      h('button', { class: 'pal-row-main', title: 'Abrir no gerador', onClick: () => loadColors(colors) },
        h('span', { class: 'pal-strip' }, colors.map((c) => h('i', { style: { background: c } }))),
        h('span', { class: 'pal-row-meta' }, h('span', { class: 'pal-row-name' }, name), h('span', { class: 'pal-row-sub' }, `${colors.length} cores`))),
      extra);
  }

  // Sugestões em quadrados pequenos, quatro por fileira: clique abre no gerador.
  function paletteTile(name, colors) {
    const on = sameColors(colors, st.colors);
    return h('div', { class: 'pal-tile' + (on ? ' is-on' : '') },
      h('button', { class: 'pal-tile-main', title: `Abrir ${name} no gerador`, onClick: () => loadColors(colors) },
        h('span', { class: 'pal-tile-swatch' }, colors.map((c) => h('i', { style: { background: c } }))),
        h('span', { class: 'pal-tile-name' }, name)),
      h('button', { class: 'pal-tile-use', title: 'Usar no Combinar', 'aria-label': `Usar ${name} no Combinar`,
        onClick: () => sendColorsToPairs(paletteToRoles(colors, st.variant).colors, colors, st.variant) }, icon('pair')));
  }

  function drawLibrary() {
    const saved = S.palettes.filter((p) => Array.isArray(p.colors) && p.colors.length >= MIN);
    library.replaceChildren(
      h('div', { class: 'pal-panel-head' }, h('h3', { class: 'pal-panel-title' }, 'Paletas salvas'), saved.length ? h('span', { class: 'view-count' }, saved.length) : null),
      saved.length
        ? h('div', { class: 'pal-list' }, saved.map((p) => paletteRow(p.name, p.colors, iconButton('more', 'Opções da paleta', (e) => savedMenu(e, p)))))
        : h('p', { class: 'pal-empty' }, 'Clique em Salvar para guardar a paleta atual. As paletas salvas também aparecem na seção Cores do Combinar.'),
      h('div', { class: 'pal-panel-head' }, h('h3', { class: 'pal-panel-title' }, 'Para começar')),
      h('div', { class: 'pal-tiles' }, SUGGESTIONS.map(([name, colors]) => paletteTile(name, colors))));
  }

  function draw() {
    const wheel = st.view === 'wheel';
    viewSeg.replaceChildren(...[['gen', 'Gerador'], ['wheel', 'Círculo cromático']].map(([v, l]) => h('button', {
      class: 'seg-btn' + (st.view === v ? ' is-on' : ''), role: 'tab', 'aria-selected': String(st.view === v),
      onClick: () => { if (st.view !== v) { st.view = v; persist(); draw(); } },
    }, l)));
    board.hidden = wheel;
    wheelPanel.hidden = !wheel;
    genCtrls.hidden = wheel;
    genBtn.querySelector('.pal-gen-label').textContent = wheel ? 'Sortear matiz' : 'Gerar';
    genBtn.title = wheel ? 'Escolhe outra matiz principal no círculo' : 'Gera uma paleta nova';
    root.querySelector('.pal-bar-hint').textContent = wheel
      ? 'Arraste no círculo e clique nos tons para montar a paleta.'
      : 'Trave as cores que quer manter. Cole um link de paleta para importar.';
    if (wheel) drawWheel(); else board.replaceChildren(...st.colors.map(column));
    countEl.textContent = `${activeColors().length} cores`;
    undoBtn.disabled = !past.length;
    redoBtn.disabled = !future.length;
    addBtn.disabled = st.colors.length >= MAX;
    drawPreview();
    drawLibrary();
  }

  // ---------- teclado e colar ----------
  const typing = (t) => t && t.closest && t.closest('input, textarea, select, [contenteditable]');
  const modalOpen = () => document.getElementById('modal-root').classList.contains('is-open');
  const onKey = (e) => {
    if (modalOpen() || typing(e.target)) return;
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      if (e.target instanceof HTMLButtonElement) e.target.blur(); // evita que o botão focado também seja clicado
      if (!e.repeat) spaceAction();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    }
  };
  const onPaste = (e) => {
    if (modalOpen() || typing(e.target)) return;
    const cols = parseColors(e.clipboardData.getData('text'));
    if (cols.length >= MIN) { e.preventDefault(); loadColors(cols, `Paleta importada: ${Math.min(cols.length, MAX)} cores`); }
  };
  window.addEventListener('keydown', onKey);
  document.addEventListener('paste', onPaste);

  draw();
  return {
    update: (reason) => { if (['palettes', 'data', 'google'].includes(reason)) { if (reason !== 'palettes') pv.fontSig = ''; drawPreview(); drawLibrary(); } },
    destroy() { window.removeEventListener('keydown', onKey); document.removeEventListener('paste', onPaste); closePopover(); },
  };
}
