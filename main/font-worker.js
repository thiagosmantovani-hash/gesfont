// Processo de trabalho que lê arquivos de fonte (ver font-pool.js e font-parse.js).
// Recebe { id, op, args } e responde { id, ok, result } ou { id, ok: false, message }.
const { parentPort } = require('worker_threads');
const parse = require('./font-parse');

const OPS = {
  ping: async () => 'pong',
  file: async (file, source) => ({ faces: (await parse.readFontFile(file, source)).faces }),
  details: (face) => parse.readDetails(face),
  glyph: (face, cp) => parse.glyphName(face, cp),
};

parentPort.on('message', async ({ id, op, args }) => {
  try {
    if (!OPS[op]) throw new Error('operação desconhecida');
    parentPort.postMessage({ id, ok: true, result: await OPS[op](...(args || [])) });
  } catch (e) {
    parentPort.postMessage({ id, ok: false, message: String((e && e.message) || e).slice(0, 300) });
  }
});
