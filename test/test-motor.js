// Aplica e desfaz itens numa chave de TESTE do registro (HKCU\Software\XPCBoosterTeste) e confere que volta igual.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { executar } = require('../src/motor');
const { rodar } = require('../src/powershell');

const K = 'HKCU:\\Software\\XPCBoosterTeste';
const bk = path.join(os.tmpdir(), `xpc-teste-${Date.now()}.json`);

(async () => {
  // estado inicial: um valor existente (será trocado) e outros que não existem (serão criados)
  let r = await rodar(`New-Item '${K}' -Force | Out-Null
New-ItemProperty '${K}' -Name Existente -Value 7 -PropertyType DWord -Force | Out-Null
New-ItemProperty '${K}' -Name Bin -Value ([byte[]](1,2,3)) -PropertyType Binary -Force | Out-Null
Fim @{ ok = $true }`);
  assert(r.ok, r.erros);

  const itens = [
    { id: 't1', nome: 'Teste 1', regs: [[K, 'Existente', 0xFFFFFFFF, 'DWord'], [K, 'Novo', 'olá ção', 'String'], [K, 'Bin', '9E3E0780', 'Binary']] },
    { id: 't3', nome: 'Teste 3', tarefas: ['XPCNaoExiste*', '\\Microsoft\\XPCNaoExiste\\Nada'], inicio: ['XPCNaoExisteInicio'] },
    { id: 't2', nome: 'Teste 2', aplicar: `Guardar 'x' 'abc'; DefReg '${K}\\Sub' 'Y' 5 'DWord'`, desfazer: `if ((Ler 'x') -ne 'abc') { throw 'Ler falhou' }` },
  ];
  let a = await executar('aplicar', itens, null, bk);
  assert(a.ok, a.erro);
  assert(a.resultados.every((x) => x.ok), JSON.stringify(a.resultados));

  r = await rodar(`$p = Get-ItemProperty '${K}'; $s = Get-ItemProperty '${K}\\Sub'
Fim @{ e = (Get-Item '${K}').GetValue('Existente'); n = $p.Novo; b = ([BitConverter]::ToString($p.Bin)); y = $s.Y }`);
  assert.strictEqual(r.resultado.e, -1);            // 0xFFFFFFFF gravado como DWORD
  assert.strictEqual(r.resultado.n, 'olá ção');      // acentos ok
  assert.strictEqual(r.resultado.b, '9E-3E-07-80');
  assert.strictEqual(r.resultado.y, 5);

  // aplicar de novo não pode estragar a cópia de segurança original
  a = await executar('aplicar', itens, null, bk);
  assert(a.resultados.every((x) => x.aviso), 'reaplicar deveria avisar');

  const d = await executar('desfazer', itens, null, bk);
  assert(d.ok && d.resultados.every((x) => x.ok), JSON.stringify(d.resultados));
  r = await rodar(`$p = Get-ItemProperty '${K}'; $s = Get-ItemProperty '${K}\\Sub' -ErrorAction SilentlyContinue
Fim @{ e = $p.Existente; temNovo = [bool]($p.PSObject.Properties.Name -contains 'Novo'); b = ([BitConverter]::ToString($p.Bin)); y = $s.Y }`);
  assert.strictEqual(r.resultado.e, 7);
  assert.strictEqual(r.resultado.temNovo, false);
  assert.strictEqual(r.resultado.b, '01-02-03');
  assert(r.resultado.y == null, 'valor criado deveria sumir');
  assert.strictEqual(JSON.parse(fs.readFileSync(bk, 'utf8').replace(/^﻿/, '') || '[]').length || 0, 0);

  await rodar(`Remove-Item '${K}' -Recurse -Force; Fim @{ ok = $true }`);
  fs.rmSync(bk, { force: true });
  console.log('motor ok: aplicar, reaplicar e desfazer voltaram exatamente ao original');
})().catch((e) => { console.error(e); process.exit(1); });
