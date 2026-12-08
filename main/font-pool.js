// Processos de trabalho para ler fontes fora do processo principal.
//
// Arquivos de fonte vêm de qualquer lugar (packs baixados, pastas de clientes). Lidos aqui:
// - cada leitura tem tempo máximo: se travar, o processo de trabalho é encerrado e recriado;
// - cada processo tem limite de memória: se um arquivo tentar esgotá-la, só ele cai;
// - o processo principal (janela, ativação, pastas) continua funcionando nos dois casos.
// Se os processos de trabalho não puderem ser criados, a leitura volta a ser feita aqui mesmo.
const path = require('path');
const { Worker } = require('worker_threads');

const SIZE = 4;
const TIMEOUT = 30000;
const LIMITS = { maxOldGenerationSizeMb: 1024, maxYoungGenerationSizeMb: 64 };

const slots = Array.from({ length: SIZE }, () => ({ worker: null, job: null }));
const queue = [];
let nextId = 1;
let inline = false; // true se os processos de trabalho não funcionarem neste sistema
let failures = 0;   // processos que caíram antes de terminar de iniciar

function spawn(slot) {
  const worker = new Worker(path.join(__dirname, 'font-worker.js'), { resourceLimits: LIMITS });
  worker.unref();
  slot.worker = worker;
  slot.ready = false;
  worker.postMessage({ id: 0, op: 'ping' }); // confirma que o processo iniciou
  worker.on('message', (m) => {
    if (m.id === 0) { slot.ready = true; failures = 0; return; }
    const job = slot.job;
    if (!job || job.id !== m.id) return;
    finish(slot, m.ok ? null : new Error(m.message), m.result);
  });
  worker.on('error', (e) => crashed(slot, worker, e));
  worker.on('exit', () => crashed(slot, worker, new Error('A leitura da fonte foi interrompida.')));
}

// O processo caiu (memória, erro ou encerrado por tempo): devolve erro ao pedido e segue a fila.
function crashed(slot, worker, err) {
  if (slot.worker !== worker) return;
  slot.worker = null;
  // não conseguiu nem iniciar (três vezes seguidas): este sistema não roda processos de trabalho.
  // Um arquivo que derruba um processo já iniciado nunca leva a isso.
  if (!slot.ready && ++failures >= 3) inline = true;
  if (slot.job) finish(slot, /memory/i.test(String(err && err.message)) ? new Error('Arquivo de fonte danificado: a leitura usou memória demais.') : err);
}

function finish(slot, err, result) {
  const job = slot.job;
  slot.job = null;
  clearTimeout(job.timer);
  if (err) job.reject(err); else job.resolve(result);
  pump();
}

function pump() {
  if (inline) { while (queue.length) runInline(queue.shift()); return; }
  for (const slot of slots) {
    if (!queue.length) return;
    if (slot.job) continue;
    try { if (!slot.worker) spawn(slot); } catch { inline = true; pump(); return; }
    const job = queue.shift();
    slot.job = job;
    job.timer = setTimeout(() => {
      const w = slot.worker;
      slot.worker = null; // antes de seguir a fila, para não reaproveitar o processo travado
      if (w) w.terminate().catch(() => {});
      finish(slot, new Error('A leitura da fonte demorou demais e foi interrompida.'));
    }, TIMEOUT);
    slot.worker.postMessage({ id: job.id, op: job.op, args: job.args });
  }
}

async function runInline(job) {
  try {
    const parse = require('./font-parse');
    const [a, b] = job.args;
    const r = job.op === 'file' ? { faces: (await parse.readFontFile(a, b)).faces }
      : job.op === 'details' ? await parse.readDetails(a)
        : job.op === 'glyph' ? await parse.glyphName(a, b) : null;
    job.resolve(r);
  } catch (e) { job.reject(e); }
}

function run(op, args) {
  return new Promise((resolve, reject) => {
    queue.push({ id: nextId++, op, args, resolve, reject });
    pump();
  });
}

module.exports = { run, status: () => ({ inline, workers: slots.filter((s) => s.worker).length }) };
