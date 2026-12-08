// Assinatura das atualizações do GESFONT.
//
// Cada versão publicada leva, ao lado de cada .zip, um arquivo .sig com uma assinatura Ed25519
// feita pela automação de publicação com uma chave privada que fica só nos segredos do GitHub
// (GESFONT_UPDATE_KEY). O app tem aqui só a chave pública: com ela confere que a versão nova
// foi assinada por quem tem a chave privada, e não apenas que o arquivo bate com o que está
// na Release (isso qualquer pessoa que conseguisse publicar uma Release também faria).
//
// Enquanto PUBLIC_KEY for null, a conferência fica desligada e o app aceita versões sem assinatura.
// Depois de ligada, só desligue publicando uma versão assinada que traga a chave nova.
const crypto = require('crypto');

// Chave pública Ed25519 do GESFONT (a privada correspondente está no segredo GESFONT_UPDATE_KEY).
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAMsh+fYKmIXOO1f3hdJeg+M9XYxz8PaTpBlX/9lYoq+4=
-----END PUBLIC KEY-----
`;

// O que é assinado: produto, versão, nome do arquivo e o SHA-512 dele (o mesmo do latest-mac.yml).
function message(version, fileName, sha512) {
  return Buffer.from(`GESFONT-UPDATE\n${version}\n${fileName}\n${sha512}\n`, 'utf8');
}

function sign(privateKeyPem, version, fileName, sha512) {
  return crypto.sign(null, message(version, fileName, sha512), privateKeyPem).toString('base64');
}

function verify(publicKeyPem, version, fileName, sha512, signatureB64) {
  try {
    const sig = Buffer.from(String(signatureB64 || '').trim(), 'base64');
    if (sig.length !== 64) return false;
    return crypto.verify(null, message(version, fileName, sha512), publicKeyPem, sig);
  } catch { return false; }
}

module.exports = { PUBLIC_KEY, message, sign, verify };
