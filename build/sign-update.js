#!/usr/bin/env node
// Assina os arquivos de atualização (.zip) de uma versão, na automação de publicação.
//
//   GESFONT_UPDATE_KEY="<chave privada PEM>" node build/sign-update.js dist
//
// Para cada .zip listado no dist/latest-mac.yml: confere se o SHA-512 do arquivo bate com o
// publicado, assina (ver main/update-key.js), grava <zip>.sig ao lado e confere a assinatura
// com a chave pública que vai dentro do app. Se a chave do app estiver ligada e algo não bater,
// sai com erro e nada é publicado.
//
// Sem GESFONT_UPDATE_KEY: se o app ainda não exige assinatura, só avisa; se exige, falha.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const updateKey = require('../main/update-key');

const dir = process.argv[2] || 'dist';
const publicKey = process.env.GESFONT_UPDATE_PUBKEY_TEST || updateKey.PUBLIC_KEY;
const privateKey = (process.env.GESFONT_UPDATE_KEY || '').trim();
const die = (msg) => { console.error(`::error::${msg}`); process.exit(1); };

const yml = fs.readFileSync(path.join(dir, 'latest-mac.yml'), 'utf8');
const version = (yml.match(/^version:\s*['"]?([^'"\s]+)/m) || [])[1];
if (!version) die('latest-mac.yml sem versão');
const files = [...yml.matchAll(/-\s+url:\s*['"]?([^'"\n]+?)['"]?\s*\n\s+sha512:\s*['"]?([A-Za-z0-9+/=]+)/g)]
  .map(([, url, sha512]) => ({ url: url.trim(), sha512 }))
  .filter((f) => /\.zip$/i.test(f.url));
if (!files.length) die('latest-mac.yml não lista nenhum .zip');

if (!privateKey) {
  if (publicKey) die('O app exige atualizações assinadas, mas o segredo GESFONT_UPDATE_KEY não está configurado.');
  console.log('Aviso: GESFONT_UPDATE_KEY não configurado. A versão sai sem assinatura (o app ainda não exige).');
  process.exit(0);
}

let derived;
try { derived = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }); } catch { die('GESFONT_UPDATE_KEY não é uma chave privada Ed25519 válida'); }
if (publicKey && derived.trim() !== String(publicKey).trim()) die('A chave privada não corresponde à chave pública que está no app.');

for (const f of files) {
  const file = path.join(dir, path.basename(f.url));
  if (!fs.existsSync(file)) die(`arquivo ${f.url} não encontrado`);
  const sha = crypto.createHash('sha512').update(fs.readFileSync(file)).digest('base64');
  if (sha !== f.sha512) die(`o SHA-512 de ${f.url} não bate com o latest-mac.yml`);
  const sig = updateKey.sign(privateKey, version, path.basename(f.url), sha);
  if (!updateKey.verify(publicKey || derived, version, path.basename(f.url), sha, sig)) die(`a assinatura de ${f.url} não confere`);
  fs.writeFileSync(file + '.sig', sig + '\n');
  console.log(`Assinado: ${path.basename(f.url)} (versão ${version})`);
}
