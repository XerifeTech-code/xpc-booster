// Testes SÓ DE LEITURA no PC real: sintaxe de todos os scripts, informações, análise de limpeza, inicialização e apps.
// Não aplica nada. Uso: node test/test-real-leitura.js [--drivers]
const assert = require('assert');
const { rodar } = require('../src/powershell');
const { ITENS } = require('../src/catalogo');
const motor = require('../src/motor');
const limpeza = require('../src/limpeza');
const sistema = require('../src/sistema');
const inic = require('../src/inicializacao');
const apps = require('../src/apps');
const drivers = require('../src/drivers');
const fs = require('fs');
const path = require('path');

(async () => {
  // 1) sintaxe de todo script PowerShell embutido
  const scripts = [['motor', motor.MOTOR_PS], ['limpeza', limpeza.PS]];
  for (const it of ITENS) { if (it.aplicar) scripts.push([it.id + '.aplicar', it.aplicar]); if (it.desfazer) scripts.push([it.id + '.desfazer', it.desfazer]); }
  for (const f of require('../src/ferramentas').FERRAMENTAS) scripts.push(['ferramenta ' + f.id, f.ps]);
  const tl = require('../src/tela'); scripts.push(['tela.info', tl.PS_INFO], ['tela.mudar', tl.PS_MUDAR], ['tela.override', tl.PS_OVERRIDE], ['tela.cor', tl.PS_COR], ['saude', require('../src/saude').PS], ['conferir', motor.PS_CONFERIR]);
  const jg = require('../src/jogos'), aq = require('../src/arquivos'), pg = require('../src/programas'), bm = require('../src/benchmark'), mt = require('../src/manutencao');
  for (const [n, m] of [['jogos', jg], ['arquivos', aq], ['programas', pg], ['manutencao', mt], ['pos', require('../src/posformatacao')]]) for (const k of Object.keys(m)) if (/^PS_/.test(k)) scripts.push([n + '.' + k, m[k]]);
  scripts.push(['benchmark', bm.PS]);
  scripts.push(['drivers.buscar', drivers.PS_BUSCAR], ['drivers.instalar', drivers.PS_INSTALAR], ['inic.alterar', inic.PS_ALTERAR], ['apps.remover', apps.PS_REMOVER]);
  const r = await rodar(String.raw`
$erros = @()
foreach ($s in $Entrada) { $e = $null; [void][System.Management.Automation.Language.Parser]::ParseInput($s[1], [ref]$null, [ref]$e); if ($e) { $erros += "$($s[0]): $($e[0].Message)" } }
Fim @{ erros = @($erros) }`, { entrada: scripts });
  assert(r.ok, r.erros);
  assert.deepStrictEqual([].concat(r.resultado.erros || []), [], 'erros de sintaxe');
  console.log(`sintaxe ok: ${scripts.length} scripts`);

  const info = await sistema.info();
  assert(!info.erro, info.erro);
  console.log('info:', info.cpu, '|', info.ramGB, 'GB |', info.windows, info.versao, '| SSD:', info.sistemaSSD, '| notebook:', info.notebook, '| admin:', info.admin);

  const l = await limpeza.executar('analisar', limpeza.CATEGORIAS.map((c) => c.id));
  assert(l.ok, l.erro);
  console.log('limpeza (análise):', l.resultados.map((x) => `${x.id}=${Math.round(x.bytes / 1048576)}MB`).join(' '));

  const i = await inic.listar();
  console.log('inicialização:', i.length, 'itens:', i.map((x) => `${x.nome}${x.ligado ? '' : '(off)'}`).join(', '));

  const a = await apps.listar();
  console.log('apps pré-instalados encontrados:', a.map((x) => x.nome).join(', ') || 'nenhum');

  if (process.argv.includes('--drivers')) {
    const d = await drivers.buscar((t) => console.log('  ...', t));
    console.log('drivers:', d.ok ? `${d.drivers.length} encontrados` : 'erro: ' + d.erro);
    for (const x of d.drivers || []) console.log('  -', x.titulo, '|', x.fabricante, '|', x.classe, '|', x.data, '|', x.mb, 'MB');
  }
})().catch((e) => { console.error(e); process.exit(1); });
