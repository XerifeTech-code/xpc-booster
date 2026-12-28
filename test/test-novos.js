// Testes das partes novas da 1.7.0 que não dependem do computador
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { criar } = require('../renderer/motor-idioma');
const ping = require('../src/ping');
const fps = require('../src/fps');
const mover = require('../src/mover');
const perfil = require('../src/perfilpc');
const registro = require('../src/registro');
const catalogo = require('../src/catalogo');
const at = require('../src/atualizador');

// idioma: exato, com valores, com emoji, espaços e texto desconhecido
const m = criar({ 'Desfazer': 'Undo', '{0} de {1}': '{1}/{0}', 'Saúde {0}': 'Health {0}', 'boa': 'good' });
assert.strictEqual(m.t('Desfazer'), 'Undo');
assert.strictEqual(m.t('  ↩ Desfazer '), '  ↩ Undo ');
assert.strictEqual(m.t('Saúde boa'), 'Health good');
assert.strictEqual(m.t('3 de 9'), '3 de 9'.replace('3 de 9', '9/3'));
assert.strictEqual(m.t('Outra coisa'), 'Outra coisa');
assert.strictEqual(m.html('<b title="x">Desfazer</b>'), '<b title="x">Undo</b>');

// dicionários: mesmos marcadores e todo nome de otimização traduzido
const marcas = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
for (const id of ['en', 'es']) {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'idiomas', `${id}.json`), 'utf8'));
  for (const [k, v] of Object.entries(d)) assert.strictEqual(marcas(k), marcas(v), `${id}: ${k}`);
  const faltam = catalogo.ITENS.filter((i) => !(i.desc in d));
  assert.strictEqual(faltam.length, 0, `${id}: sem tradução ${faltam.map((i) => i.id)}`);
}

// administrador: lê o nível do Windows e, sem resposta, não acusa falta de permissão
const adm = require('../src/admin');
assert.strictEqual(adm.lerNivel('"R","Rótulo","S-1-16-12288",""'), true);
assert.strictEqual(adm.lerNivel('"R","Rótulo","S-1-16-16384",""'), true);
assert.strictEqual(adm.lerNivel('"R","Rótulo","S-1-16-8192",""'), false);
assert.strictEqual(adm.lerNivel(''), null);
assert.strictEqual(adm.decidir([() => null, () => { throw new Error('x'); }]), true);
assert.strictEqual(adm.decidir([() => null, () => false]), false);

// ping: um pico isolado não acusa a rede; perda acusa
const r = ping.resumir([...Array(29).fill(4), 200]);
assert.ok(r.oscila < 8 && r.perda === 0);
assert.strictEqual(ping.veredito([{ id: 'roteador', ...r }, { id: 'internet', ping: 10, oscila: 1, perda: 0 }], false).nivel, 'bom');
assert.strictEqual(ping.veredito([{ id: 'roteador', ping: 3, oscila: 1, perda: 0 }, { id: 'internet', ping: 10, oscila: 1, perda: 10 }], true).nivel, 'ruim');

// FPS
assert.deepStrictEqual(fps.estatistica(Array(100).fill(10)), { media: 100, baixo: 100 });
assert.strictEqual(fps.comparar([{ jogo: 'a', media: 50, quando: '1' }, { jogo: 'a', media: 60, quando: '2' }])[0].ganho, 20);

// mover: pastas do Windows nunca
const env = { SystemRoot: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', USERPROFILE: 'C:\\Users\\a', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' };
for (const p of ['C:\\', 'C:\\Windows', 'C:\\windows\\System32', 'C:\\Program Files', 'C:\\Users', 'C:\\Users\\a', 'C:\\Users\\a\\AppData', '\\\\servidor\\x']) assert.ok(mover.motivoProibido(p, env), p);
assert.strictEqual(mover.motivoProibido('C:\\Jogos\\X', env), null);

// configurações: ida e volta, e arquivo estranho recusado
const ids = catalogo.ITENS.map((i) => i.id);
const lido = perfil.ler(perfil.exportar({ versao: '1.7.0', aplicados: ids.slice(0, 3), cfg: { tema: 'claro', idioma: 'es' }, manutencao: {}, idsCatalogo: ids }), ids);
assert.deepStrictEqual(lido.ids, ids.slice(0, 3));
assert.strictEqual(perfil.ler('{"a":1}', ids).ok, false);
assert.strictEqual(perfil.ler('lixo', ids).ok, false);

// relato: sem nome de usuário nem e-mail
const limpo = registro.limpar('C:\\Users\\Fulano\\x fulano@site.com');
assert.ok(!/Fulano/.test(limpo) && !/@site/.test(limpo), limpo);
// atualização: o feed público substitui a API quando ela recusa
const feed = at.lerFeed(['1.7.0', '1.6.0', '1.5.0'].map((v) => `<entry><link href="https://github.com/x/y/releases/tag/v${v}"/><content type="html">&lt;p&gt;Novo ${v}&lt;/p&gt;</content></entry>`).join(''));
assert.strictEqual(feed.length, 3);
assert.strictEqual(feed[0].body, 'Novo 1.7.0');
assert.strictEqual(at.escolherAnterior(feed, '1.7.0').versao, '1.6.0');
assert.strictEqual(at.escolherAnterior(feed, '1.6.0'), null);   // 1.5.0 não pode
console.log('novos ok: idiomas, ping, FPS, mover, configurações e relato');
