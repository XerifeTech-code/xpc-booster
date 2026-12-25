// Monitor ao vivo: processador, memória, placa de vídeo, disco, internet, temperaturas e quem mais consome.
// Usa as classes de desempenho do Windows (nomes iguais em qualquer idioma). Processador e memória vêm do Node.
const os = require('os');
const { continuo } = require('./powershell');

const PS = String.raw`
$nv = @("$env:SystemRoot\System32\nvidia-smi.exe", "$env:ProgramFiles\NVIDIA Corporation\NVSMI\nvidia-smi.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
$nucleos = [Environment]::ProcessorCount
$ram = (Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize * 1KB
$antes = @{}; $t0 = [Diagnostics.Stopwatch]::StartNew(); $volta = 0; $discoTemp = $null
while (Continua) {
    $o = @{}
    try {
        $d = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" -ErrorAction Stop
        $o.disco = [math]::Max(0, 100 - [int]$d.PercentIdleTime); $o.discoLe = [double]$d.DiskReadBytesPersec; $o.discoGrava = [double]$d.DiskWriteBytesPersec
    } catch {}
    try {
        $r = Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface -ErrorAction Stop | Where-Object { $_.Name -notmatch 'isatap|Teredo|Loopback' }
        $o.baixa = [double]($r | Measure-Object BytesReceivedPersec -Maximum).Maximum; $o.envia = [double]($r | Measure-Object BytesSentPersec -Maximum).Maximum
    } catch {}
    $usouNv = $false
    if ($nv) {
        try {
            $l = (& $nv --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits 2>$null | Select-Object -First 1) -split ','
            if ($l.Count -ge 4) { $o.gpu = [int]$l[0]; $o.gpuTemp = [int]$l[1]; $o.vram = [double]$l[2] * 1MB; $o.vramTotal = [double]$l[3] * 1MB; $usouNv = $true }
        } catch {}
    }
    if (-not $usouNv) {
        try {
            $mot = @{}
            foreach ($e in (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Filter 'UtilizationPercentage > 0' -ErrorAction Stop)) {
                $k = $e.Name -replace '^pid_\d+_', ''; $mot[$k] = [double]$mot[$k] + [double]$e.UtilizationPercentage
            }
            $o.gpu = [int][math]::Min(100, [double](($mot.Values | Measure-Object -Maximum).Maximum))
            $m = Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory -ErrorAction Stop | Sort-Object DedicatedUsage -Descending | Select-Object -First 1
            if ($m) { $o.vram = [double]$m.DedicatedUsage }
        } catch {}
    }
    try {
        $z = @(Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation -ErrorAction Stop | ForEach-Object { [math]::Round($_.HighPrecisionTemperature / 10 - 273.15) } | Where-Object { $_ -gt 10 -and $_ -lt 120 })
        if ($z.Count) { $o.temp = ($z | Measure-Object -Maximum).Maximum }
    } catch {}
    try { $c = Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" -ErrorAction Stop; $o.mhz = [math]::Round($c.ProcessorFrequency * $c.PercentProcessorPerformance / 100) } catch {}
    if ($volta % 15 -eq 0) {
        try { $discoTemp = (Get-PhysicalDisk -ErrorAction Stop | Get-StorageReliabilityCounter -ErrorAction Stop | Where-Object { $_.Temperature -gt 0 } | Measure-Object Temperature -Maximum).Maximum } catch {}
    }
    if ($discoTemp) { $o.discoTemp = [int]$discoTemp }
    # quem mais consome (soma os processos de mesmo nome)
    $dt = $t0.Elapsed.TotalSeconds; $t0.Restart()
    $agora = @{}; $g = @{}
    foreach ($p in [Diagnostics.Process]::GetProcesses()) {
        if ($p.Id -eq 0) { continue }
        $n = $p.ProcessName
        if (-not $g[$n]) { $g[$n] = @{ nome = $n; cpu = 0.0; mem = 0.0 } }
        $g[$n].mem += $p.WorkingSet64
        try { $t = $p.TotalProcessorTime.TotalSeconds; $agora[$p.Id] = $t; if ($antes.ContainsKey($p.Id) -and $dt -gt 0) { $g[$n].cpu += [math]::Max(0, ($t - $antes[$p.Id]) / $dt / $nucleos * 100) } } catch {}
        $p.Dispose()
    }
    $antes = $agora
    $o.topCpu = @($g.Values | Sort-Object { $_.cpu } -Descending | Select-Object -First 5 | ForEach-Object { @{ nome = $_.nome; v = [math]::Round($_.cpu, 1) } })
    $o.topMem = @($g.Values | Sort-Object { $_.mem } -Descending | Select-Object -First 5 | ForEach-Object { @{ nome = $_.nome; v = [math]::Round($_.mem) } })
    Manda $o
    $volta++
    Start-Sleep -Milliseconds 1200
}
`;

function leitorCpu() {
  let ant = os.cpus();
  return () => {
    const agora = os.cpus();
    let livre = 0, total = 0;
    agora.forEach((c, i) => {
      const a = ant[i] ? ant[i].times : c.times;
      for (const k of Object.keys(c.times)) { const d = c.times[k] - a[k]; total += d; if (k === 'idle') livre += d; }
    });
    ant = agora;
    return total > 0 ? Math.round((1 - livre / total) * 100) : 0;
  };
}

let atual = null;
function iniciar(aoDado, aoFim) {
  parar();
  const cpu = leitorCpu();
  const este = continuo(PS, {
    aoDado: (d) => aoDado({ ...d, cpu: cpu(), ram: os.totalmem() - os.freemem(), ramTotal: os.totalmem() }),
    aoFim: (f) => { if (atual === este) atual = null; if (aoFim) aoFim(f); },
  });
  atual = este;
}
function parar() { if (atual) { atual.parar(); atual = null; } }

module.exports = { iniciar, parar, leitorCpu, PS };
