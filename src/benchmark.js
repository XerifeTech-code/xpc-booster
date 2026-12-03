// Teste de velocidade: processador (1 e todos os núcleos), disco, memória, tempo para ligar e carga do sistema.
// Guarda o histórico para comparar "antes" e "depois" das otimizações.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { Worker } = require('worker_threads');
const { rodar, PASTA_DADOS } = require('./powershell');

const ARQ = path.join(PASTA_DADOS, 'testes.json');

// ───────── processador: SHA-256 em blocos de 64 KB durante um tempo fixo
const CODIGO_CPU = `
const { parentPort, workerData } = require('worker_threads');
const crypto = require('crypto');
const buf = Buffer.alloc(65536, 7);
const fim = Date.now() + workerData.ms;
let n = 0;
while (Date.now() < fim) { for (let i = 0; i < 16; i++) crypto.createHash('sha256').update(buf).digest(); n += 16; }
parentPort.postMessage(n);
`;

function rodarWorkers(qtd, ms) {
  return Promise.all(Array.from({ length: qtd }, () => new Promise((ok, erro) => {
    const w = new Worker(CODIGO_CPU, { eval: true, workerData: { ms } });
    w.once('message', ok); w.once('error', erro);
  }))).then((ns) => ns.reduce((a, b) => a + b, 0));
}

async function cpu(ms = 4000) {
  const um = await rodarWorkers(1, ms);
  const nucleos = Math.max(1, os.cpus().length);
  const todos = await rodarWorkers(nucleos, ms);
  const mbs = (n) => Math.round((n * 64) / 1024 / (ms / 1000));   // MB/s processados
  return { cpuUm: mbs(um), cpuTodos: mbs(todos), threads: nucleos };
}

// ───────── disco, memória e sistema (WinSAT do próprio Windows + registros)
const PS = String.raw`
$r = @{}
$letra = $env:SystemDrive.TrimEnd(':')
function Winsat([string]$args2) {
    $txt = & winsat.exe ($args2 -split ' ') 2>&1 | Out-String
    return $txt
}
Prog 'Medindo o disco (leitura aleatória)...'
$t = Winsat "disk -ran -read -drive $letra"
$m = [regex]::Match($t, 'Random\s+16\.0\s+Read\s+([\d\.,]+)\s*MB/s'); if ($m.Success) { $r.discoAleatorio = [double]($m.Groups[1].Value -replace ',', '.') }
Prog 'Medindo o disco (leitura contínua)...'
$t = Winsat "disk -seq -read -drive $letra"
$m = [regex]::Match($t, 'Sequential\s+64\.0\s+Read\s+([\d\.,]+)\s*MB/s'); if ($m.Success) { $r.discoSequencial = [double]($m.Groups[1].Value -replace ',', '.') }
Prog 'Medindo a memória RAM...'
$t = Winsat 'mem'
$m = [regex]::Match($t, 'Memory Performance\s+([\d\.,]+)\s*MB/s'); if ($m.Success) { $r.memoria = [double]($m.Groups[1].Value -replace ',', '.') }
Prog 'Lendo o tempo para ligar...'
try {
    $e = Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-Diagnostics-Performance/Operational'; Id = 100 } -MaxEvents 1 -ErrorAction Stop
    $x = [xml]$e.ToXml()
    $bt = ($x.Event.EventData.Data | Where-Object { $_.Name -eq 'BootTime' }).'#text'
    if ($bt) { $r.boot = [math]::Round([double]$bt / 1000, 1) }
} catch {}
$os = Get-CimInstance Win32_OperatingSystem
$r.ramUsoMB = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1024)
$r.processos = @(Get-Process).Count
Fim $r
`;

// [chave, nome, unidade, maiorÉMelhor]
const METRICAS = [
  ['cpuUm', 'Processador (1 núcleo)', 'MB/s', true],
  ['cpuTodos', 'Processador (todos os núcleos)', 'MB/s', true],
  ['discoAleatorio', 'Disco: leitura aleatória', 'MB/s', true],
  ['discoSequencial', 'Disco: leitura contínua', 'MB/s', true],
  ['memoria', 'Memória RAM', 'MB/s', true],
  ['boot', 'Tempo para ligar', 's', false],
  ['ramUsoMB', 'RAM ocupada parado', 'MB', false],
  ['processos', 'Processos rodando', '', false],
];

function historico() {
  try { return JSON.parse(fs.readFileSync(ARQ, 'utf8')); } catch (_) { return []; }
}

async function medir(aoProgresso) {
  aoProgresso && aoProgresso('Medindo o processador (1 núcleo e depois todos)...');
  const c = await cpu();
  const r = await rodar(PS, { aoProgresso, tempoMax: 10 * 60 * 1000 });
  const m = { ...(r.ok ? r.resultado : {}), ...c, quando: Date.now() };
  const h = historico();
  h.push(m);
  fs.mkdirSync(PASTA_DADOS, { recursive: true });
  fs.writeFileSync(ARQ, JSON.stringify(h.slice(-30), null, 1));
  return { ok: true, medicao: m, comparacao: comparar(h[0], m), historico: h.slice(-30) };
}

// Compara a primeira medição (antes) com a mais recente (depois)
function comparar(antes, depois) {
  if (!antes || !depois || antes === depois || antes.quando === depois.quando) return null;
  const itens = [];
  for (const [k, nome, un, maior] of METRICAS) {
    const a = Number(antes[k]), d = Number(depois[k]);
    if (!(a > 0) || !(d > 0)) continue;
    const ganho = maior ? d / a - 1 : a / d - 1;   // positivo = melhorou
    itens.push({ k, nome, un, antes: a, depois: d, ganho: Math.round(ganho * 1000) / 10 });
  }
  const geral = itens.length ? Math.round((itens.reduce((s, i) => s + Math.max(-50, Math.min(100, i.ganho)), 0) / itens.length) * 10) / 10 : 0;
  return { itens, geral, antes: antes.quando, depois: depois.quando };
}

function limpar() { try { fs.unlinkSync(ARQ); } catch (_) {} return true; }

module.exports = { medir, historico, comparar, limpar, cpu, METRICAS, PS };
