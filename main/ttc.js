// Extrai uma face de um arquivo TTC/OTC como um arquivo sfnt independente,
// para que o Chromium consiga renderizar qualquer face da coleção (ele só lê a primeira).
//
// O arquivo pode vir de qualquer lugar (um pack baixado, a pasta de um cliente), então cada
// número lido dele é conferido antes de usar: um arquivo adulterado não pode fazer o app
// reservar gigabytes de memória nem ler fora do próprio arquivo.

const MAX_TABLES = 512; // fontes reais têm algumas dezenas de tabelas

function fail() {
  throw new Error('Arquivo de fonte danificado ou adulterado.');
}

const pad4 = (n) => n + ((4 - (n % 4)) % 4); // aritmética comum: o & ~3 do JS quebra acima de 2 GB

function extractFromCollection(buf, index) {
  if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'ttcf') return buf;
  const numFonts = buf.readUInt32BE(8);
  if (numFonts < 1 || 12 + numFonts * 4 > buf.length) fail();
  if (!Number.isInteger(index) || index < 0 || index >= numFonts) index = 0;
  const offset = buf.readUInt32BE(12 + index * 4);
  if (offset + 12 > buf.length) fail();

  const sfntVersion = buf.readUInt32BE(offset);
  const numTables = buf.readUInt16BE(offset + 4);
  if (numTables < 1 || numTables > MAX_TABLES || offset + 12 + numTables * 16 > buf.length) fail();

  const tables = [];
  const tags = new Set();
  for (let i = 0; i < numTables; i++) {
    const rec = offset + 12 + i * 16;
    const t = {
      tag: buf.toString('ascii', rec, rec + 4),
      checksum: buf.readUInt32BE(rec + 4),
      offset: buf.readUInt32BE(rec + 8),
      length: buf.readUInt32BE(rec + 12),
    };
    // cada tabela precisa estar inteira dentro do arquivo e aparecer uma vez só
    if (t.offset + t.length > buf.length || tags.has(t.tag)) fail();
    tags.add(t.tag);
    tables.push(t);
  }

  const headerSize = 12 + numTables * 16;
  let total = headerSize;
  for (const t of tables) total += pad4(t.length);
  // uma face nunca passa do tamanho da coleção inteira (mais o cabeçalho e o alinhamento)
  if (total > buf.length + headerSize + numTables * 4) fail();

  const out = Buffer.alloc(total);
  out.writeUInt32BE(sfntVersion, 0);
  out.writeUInt16BE(numTables, 4);
  let p = 1, log = 0;
  while (p * 2 <= numTables) { p *= 2; log++; }
  out.writeUInt16BE(p * 16, 6);
  out.writeUInt16BE(log, 8);
  out.writeUInt16BE(numTables * 16 - p * 16, 10);

  let cursor = headerSize;
  tables.forEach((t, i) => {
    const rec = 12 + i * 16;
    out.write(t.tag, rec, 4, 'ascii');
    out.writeUInt32BE(t.checksum, rec + 4);
    out.writeUInt32BE(cursor, rec + 8);
    out.writeUInt32BE(t.length, rec + 12);
    buf.copy(out, cursor, t.offset, t.offset + t.length);
    cursor += pad4(t.length);
  });
  return out;
}

module.exports = { extractFromCollection };
