// Roda scripts PowerShell e devolve o resultado.
// Protocolo de saída: linhas "@@P texto" = progresso; linha "@@J {json}" = resultado final.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PASTA_DADOS = path.join(process.env.ProgramData || os.tmpdir(), 'XPC Booster');
const PASTA_TMP = path.join(PASTA_DADOS, 'tmp');

const CABECALHO = `
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
function Prog([string]$t) { [Console]::Out.WriteLine('@@P ' + $t); [Console]::Out.Flush() }
function Fim($obj) { [Console]::Out.WriteLine('@@J ' + ($obj | ConvertTo-Json -Depth 8 -Compress)); [Console]::Out.Flush() }
`;

function rodar(script, { aoProgresso, tempoMax = 30 * 60 * 1000, entrada } = {}) {
  fs.mkdirSync(PASTA_TMP, { recursive: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const arq = path.join(PASTA_TMP, `xpc-${id}.ps1`);
  const arqEntrada = path.join(PASTA_TMP, `xpc-${id}.json`);
  let corpo = CABECALHO;
  if (entrada !== undefined) {
    fs.writeFileSync(arqEntrada, JSON.stringify(entrada), 'utf8');
    corpo += `$Entrada = Get-Content -LiteralPath '${arqEntrada.replace(/'/g, "''")}' -Raw -Encoding UTF8 | ConvertFrom-Json\n`;
  }
  corpo += script;
  // BOM para o PowerShell 5.1 ler acentos corretamente
  fs.writeFileSync(arq, '﻿' + corpo, 'utf8');

  return new Promise((resolve) => {
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', arq], { windowsHide: true });
    let resto = '', resultado = null, erros = '';
    const timer = setTimeout(() => { try { ps.kill(); } catch (_) {} }, tempoMax);
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (d) => {
      resto += d;
      const linhas = resto.split(/\r?\n/);
      resto = linhas.pop();
      for (const l of linhas) tratar(l);
    });
    ps.stderr.setEncoding('utf8');
    ps.stderr.on('data', (d) => { erros += d; });
    function tratar(l) {
      if (l.startsWith('@@P ')) aoProgresso && aoProgresso(l.slice(4));
      else if (l.startsWith('@@J ')) { try { resultado = JSON.parse(l.slice(4)); } catch (_) {} }
    }
    ps.on('close', (codigo) => {
      clearTimeout(timer);
      if (resto) tratar(resto);
      for (const f of [arq, arqEntrada]) { try { fs.unlinkSync(f); } catch (_) {} }
      resolve({ ok: resultado !== null, codigo, resultado, erros: erros.trim().slice(0, 4000) });
    });
    ps.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, codigo: -1, resultado: null, erros: String(e) }); });
  });
}

// Script que fica rodando e manda dados em linhas "@@S {json}" (monitor, FPS, vigia de jogos).
// Para sozinho se o XPC Booster fechar ($PaiId some) ou quando parar() cria o arquivo de parada.
function continuo(script, { entrada, aoDado, aoFim } = {}) {
  fs.mkdirSync(PASTA_TMP, { recursive: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const arq = path.join(PASTA_TMP, `xpc-${id}.ps1`);
  const arqEntrada = path.join(PASTA_TMP, `xpc-${id}.json`);
  const arqParar = path.join(PASTA_TMP, `xpc-${id}.parar`);
  const q = (t) => t.replace(/'/g, "''");
  fs.writeFileSync(arqEntrada, JSON.stringify(entrada || {}), 'utf8');
  const corpo = CABECALHO + `
$PaiId = ${process.pid}
$ArqParar = '${q(arqParar)}'
$Entrada = Get-Content -LiteralPath '${q(arqEntrada)}' -Raw -Encoding UTF8 | ConvertFrom-Json
function Continua { if (Test-Path -LiteralPath $ArqParar) { return $false }; return [bool](Get-Process -Id $PaiId -ErrorAction SilentlyContinue) }
function Manda($obj) { [Console]::Out.WriteLine('@@S ' + ($obj | ConvertTo-Json -Depth 6 -Compress)); [Console]::Out.Flush() }
` + script;
  fs.writeFileSync(arq, '\ufeff' + corpo, 'utf8');
  const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', arq], { windowsHide: true });
  let resto = '', erros = '', parado = false, reserva = null;
  ps.stdout.setEncoding('utf8');
  ps.stdout.on('data', (d) => {
    resto += d;
    const linhas = resto.split(/\r?\n/);
    resto = linhas.pop();
    for (const l of linhas) {
      if (!l.startsWith('@@S ') || parado) continue;
      let j = null;
      try { j = JSON.parse(l.slice(4)); } catch (_) { continue; }
      try { if (aoDado) aoDado(j); } catch (_) {}
    }
  });
  ps.stderr.setEncoding('utf8');
  ps.stderr.on('data', (d) => { if (erros.length < 4000) erros += d; });
  let acabou = false;
  const fim = () => {
    if (acabou) return;
    acabou = true;
    clearTimeout(reserva);
    for (const f of [arq, arqEntrada, arqParar]) { try { fs.unlinkSync(f); } catch (_) {} }
    if (aoFim) aoFim({ erros: erros.trim(), parado });
  };
  ps.on('close', fim);
  ps.on('error', (e) => { erros += String(e); fim(); });
  return {
    parar() {
      if (parado || acabou) return;
      parado = true;
      try { fs.writeFileSync(arqParar, '1'); } catch (_) {}
      reserva = setTimeout(() => { try { ps.kill(); } catch (_) {} }, 8000);   // só se ele não sair sozinho
      if (reserva.unref) reserva.unref();
    },
  };
}

module.exports = { rodar, continuo, PASTA_DADOS };
