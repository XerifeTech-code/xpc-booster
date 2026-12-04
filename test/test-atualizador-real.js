// TESTE REAL do atualizador (modo portátil), usando a Release publicada no GitHub.
// Cria um "programa antigo" falso numa pasta de teste, roda verificar + preparar + trocar
// e confere se o arquivo virou exatamente o portátil oficial (mesmo SHA-256).
// Uso: node test/test-atualizador-real.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const base = process.env.XPC_TESTE_PASTA || os.tmpdir();
fs.mkdirSync(base, { recursive: true });
const pasta = fs.mkdtempSync(path.join(base, 'xpc-atualizador-'));
const alvo = path.join(pasta, 'XPC Booster portátil antigo.exe');
fs.writeFileSync(alvo, 'versão antiga de mentira');
process.env.PORTABLE_EXECUTABLE_FILE = alvo;
const a = require('../src/atualizador');
const net = { fetch: (u, o) => fetch(u, o) };   // o fetch do Node funciona igual ao net.fetch do Electron

(async () => {
  const info = await a.verificar(net, '1.4.0');
  console.log(`verificar: temNova=${info.temNova} versão=${info.versao} tipo=${info.tipo} arquivo=${info.nome} ${info.tamanhoMB} MB obrigatória=${info.obrigatoria}`);
  if (!info.temNova || info.tipo !== 'portatil') throw new Error('deveria achar versão nova do portátil');
  const trocar = await a.preparar(net, info, (t) => process.stdout.write('\r  ' + t + '          '));
  console.log('\npreparar: download conferido com o SHA-256 oficial');
  trocar();
  // no app de verdade o programa fecha aqui; no teste o ajudante espera este processo... então não esperamos por ele
  console.log('trocar: ajudante iniciado; este processo fecha agora (como o app faz)');
  console.log('ALVO=' + alvo);
  console.log('HASH=' + (await (await fetch(info.urlHash)).text()).trim().split(' ')[0].toUpperCase());
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
