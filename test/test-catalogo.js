// Confere a estrutura do catálogo (ids únicos, campos, tipos de registro válidos).
const assert = require('assert');
const { ITENS, CATEGORIAS, PERFIS, filtrar } = require('../src/catalogo');
const { CATEGORIAS: LIMP } = require('../src/limpeza');
const { deveAbrirCanal, SEMANA } = require('../src/config');

const ids = new Set();
const cats = new Set(CATEGORIAS.map((c) => c.id));
const perfis = new Set(PERFIS.map((p) => p.id));
const tipos = new Set(['DWord', 'String', 'Binary', 'QWord', 'ExpandString']);
for (const it of ITENS) {
  assert(!ids.has(it.id), 'id repetido: ' + it.id); ids.add(it.id);
  assert(cats.has(it.cat), 'categoria inválida: ' + it.id);
  assert(it.nome && it.desc, 'sem nome/desc: ' + it.id);
  assert(['seguro', 'avancado'].includes(it.nivel), 'nível: ' + it.id);
  for (const p of it.perfis) assert(perfis.has(p), 'perfil: ' + it.id);
  assert((it.regs && it.regs.length) || (it.svcs && it.svcs.length) || (it.tarefas && it.tarefas.length) || (it.inicio && it.inicio.length) || it.aplicar, 'item vazio: ' + it.id);
  if (it.aplicar && !/DefReg/.test(it.aplicar)) assert(it.desfazer, 'aplicar sem desfazer: ' + it.id);
  for (const r of it.regs || []) {
    assert(/^HK(CU|LM):\\/.test(r[0]), 'caminho: ' + it.id);
    assert(tipos.has(r[3]), 'tipo: ' + it.id + ' ' + r[3]);
    if (r[3] === 'DWord') assert(Number.isInteger(r[2]) && r[2] >= 0 && r[2] <= 0xFFFFFFFF, 'dword: ' + it.id);
  }
  for (const s of it.svcs || []) assert(['Manual', 'Disabled', 'Automatic'].includes(s[1]), 'svc: ' + it.id);
}
// nada de mexer em antivírus, firewall ou UAC num otimizador universal
const tudo = JSON.stringify(ITENS);
assert(!/WinDefend|Windows Defender|EnableLUA|MpsSvc|SecurityHealth/i.test(tudo), 'catálogo mexe em segurança');

// filtros por hardware
const semSSD = filtrar({ sistemaSSD: false, win11: false, ramGB: 4, notebook: true }).map((i) => i.id);
assert(!semSSD.includes('sysmain') && !semSSD.includes('menu_classico') && !semSSD.includes('ntfs_memoria') && !semSSD.includes('hibernacao'));
const completo = filtrar({ sistemaSSD: true, win11: true, ramGB: 16, notebook: false, gpus: ['NVIDIA GeForce', 'AMD Radeon', 'Intel UHD'], fabricante: 'LENOVO' }).map((i) => i.id);
const fora = ITENS.filter((i) => !completo.includes(i.id)).map((i) => i.id).sort().join(',');
assert.strictEqual(fora, 'bateria_economia,fab_acer,fab_asus,fab_dell,fab_hp,ssd_cache_gravacao', 'só outros fabricantes e itens de notebook ficam de fora: ' + fora);

// limpeza: ids únicos e caminhos sempre a partir de variáveis do sistema
const lids = new Set();
for (const c of LIMP) {
  assert(!lids.has(c.id)); lids.add(c.id);
  for (const p of [...(c.pastas || []), ...(c.arquivos || [])]) assert(/^(\$env:[A-Za-z]+(\\.+)?|%STEAM%\\.+)$/.test(p), 'caminho limpeza: ' + p);
}

// canal: abre na primeira vez e depois só a cada 7 dias
assert(deveAbrirCanal(0));
assert(!deveAbrirCanal(Date.now() - SEMANA + 60000));
assert(deveAbrirCanal(Date.now() - SEMANA - 1));

console.log(`catálogo ok: ${ITENS.length} otimizações, ${LIMP.length} categorias de limpeza`);
