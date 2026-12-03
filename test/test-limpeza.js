// Testa o script de limpeza numa pasta de teste (não toca nos arquivos reais) e a trava de caminhos perigosos.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PS } = require('../src/limpeza');
const { rodar } = require('../src/powershell');

(async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'xpc-limp-'));
  fs.mkdirSync(path.join(base, 'cache', 'sub'), { recursive: true });
  fs.writeFileSync(path.join(base, 'cache', 'a.bin'), Buffer.alloc(100000));
  fs.writeFileSync(path.join(base, 'cache', 'sub', 'b.bin'), Buffer.alloc(50000));
  fs.writeFileSync(path.join(base, 'thumb_1.db'), Buffer.alloc(3000));
  fs.writeFileSync(path.join(base, 'manter.txt'), 'não apagar');
  process.env.XPCTESTE = base;
  const cats = [
    { id: 'c1', nome: 'pasta', pastas: ['$env:XPCTESTE\\cache'] },
    { id: 'c2', nome: 'arquivos', arquivos: ['$env:XPCTESTE\\thumb_*.db'] },
    { id: 'perigo', nome: 'raiz', pastas: ['$env:SystemDrive\\', '$env:NAOEXISTE\\Temp'] },
  ];
  let r = await rodar(PS, { entrada: { acao: 'analisar', categorias: cats } });
  assert(r.ok, r.erros);
  const m = Object.fromEntries(r.resultado.resultados.map((x) => [x.id, x]));
  assert.strictEqual(m.c1.bytes, 150000);
  assert.strictEqual(m.c2.bytes, 3000);
  assert.strictEqual(m.perigo.bytes, 0, 'trava de raiz falhou');

  r = await rodar(PS, { entrada: { acao: 'limpar', categorias: cats.slice(0, 2) } });
  assert(r.ok, r.erros);
  const l = Object.fromEntries(r.resultado.resultados.map((x) => [x.id, x]));
  assert.strictEqual(l.c1.liberado, 150000);
  assert.strictEqual(l.c2.liberado, 3000);
  assert(fs.existsSync(path.join(base, 'cache')), 'a pasta em si deve ficar');
  assert.strictEqual(fs.readdirSync(path.join(base, 'cache')).length, 0);
  assert(fs.existsSync(path.join(base, 'manter.txt')), 'apagou arquivo fora do alvo!');
  fs.rmSync(base, { recursive: true, force: true });
  console.log('limpeza ok: mede, apaga só o alvo e bloqueia a raiz do disco');
})().catch((e) => { console.error(e); process.exit(1); });
