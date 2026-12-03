// Testa a montagem do EDID com modo extra usando a ficha real de um painel de notebook (Innolux N156BGA-EA3, 1366x768 60 Hz).
const assert = require('assert');
const e = require('../src/edid');

const ORIGINAL = '00FFFFFFFFFFFF000DAEE615000000001C1A01049522137802C3F5915554942925505400000001010101010101010101010101010101DA1D56E250002030442D470058C110000018000000FE004E3135364247412D4541330A20000000FE00434D4E0A202020202020202020000000FE004E3135364247412D4541330A2000F7';
const soma = (b, i = 0) => b.slice(i, i + 128).reduce((s, x) => s + x, 0) % 256;

const b = e.hexParaBytes(ORIGINAL);
assert.strictEqual(soma(b), 0, 'checksum do original');
assert.strictEqual(e.nome(b), 'N156BGA-EA3');
const nat = e.lerDTD(b, 54);
assert.strictEqual(nat.ha, 1366); assert.strictEqual(nat.va, 768);
assert(Math.abs(nat.hz - 60) < 0.1);
// ida e volta do DTD
assert.deepStrictEqual(Array.from(e.escreverDTD(nat)), Array.from(b.slice(54, 72)));

for (const alvo of [65, 75, 90, 120, 144]) {
  const r = e.comModoExtra(b, alvo);
  assert(!r.erro, r.erro);
  assert.strictEqual(soma(r.bytes), 0, 'checksum ' + alvo);
  assert.deepStrictEqual(Array.from(r.bytes.slice(0, 72)), Array.from(b.slice(0, 72)).map((x, i) => (i === 127 ? x : x)), 'cabeçalho e modo nativo intactos');
  const modos = e.modos(r.bytes);
  const extra = modos.find((m) => m.hz > 61);
  assert(extra, 'modo extra presente ' + alvo);
  assert(extra.hz >= alvo && extra.hz < alvo + 0.1, `taxa ${extra.hz} para alvo ${alvo}`);
  assert.strictEqual(extra.largura, 1366);
}

// ficha já cheia de modos (como um override antigo): troca o de maior taxa, nunca o nativo
let cheio = e.comModoExtra(b, 75).bytes;
cheio = e.comModoExtra(cheio, 80).bytes;
cheio = e.comModoExtra(cheio, 85).bytes;
assert.strictEqual(e.modos(cheio).length, 4);
const r = e.comModoExtra(cheio, 100);
assert(!r.erro);
const hzs = e.modos(r.bytes).map((m) => Math.round(m.hz));
assert(hzs.includes(60) && hzs.includes(100), JSON.stringify(hzs));

// descritor de limites (0xFD) é ampliado
const comLimite = Uint8Array.from(b);
comLimite.set([0, 0, 0, 0xFD, 0, 40, 60, 30, 50, 8, 0, 0x0A, 0x20, 0x20, 0x20, 0x20, 0x20, 0x20], 108);
e.checksum(comLimite);
const rl = e.comModoExtra(comLimite, 90);
assert.strictEqual(rl.bytes[108 + 3], 0xFD, 'limites preservados');
assert(rl.bytes[108 + 6] >= 90, 'taxa máxima ampliada');
assert.strictEqual(e.validar(new Uint8Array(10)), 'ficha do monitor incompleta');

console.log('edid ok: modos 65-144 Hz corretos, nativo intacto, limites ampliados');
