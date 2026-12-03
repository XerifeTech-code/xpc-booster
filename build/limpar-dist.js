// Apaga de dist\ os .exe/.blockmap de versões antigas — fica só a versão atual do package.json.
const fs = require('fs');
const path = require('path');
const { version } = require('../package.json');
const dist = path.join(__dirname, '..', 'dist');
if (!fs.existsSync(dist)) process.exit(0);
for (const f of fs.readdirSync(dist)) {
  const m = /^XPC-Booster-(\d+\.\d+\.\d+)-/.exec(f);
  if (!m || m[1] === version) continue;
  try { fs.rmSync(path.join(dist, f), { force: true }); console.log('apagado:', f); }
  catch (e) { console.log('em uso (feche o app e rode de novo):', f); }
}
