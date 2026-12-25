// "Por que meu PC está lento?": mede o computador por alguns segundos e aponta os culpados, do pior para o menor.
// O PowerShell só coleta; quem decide é analisar() (função pura, coberta por teste).
const { rodar } = require('./powershell');

const PS = String.raw`
Prog 'Observando o computador por alguns segundos...'
$nuc = [Environment]::ProcessorCount
function Foto { $h = @{}; foreach ($p in [Diagnostics.Process]::GetProcesses()) { try { $h[$p.Id] = @($p.ProcessName, $p.TotalProcessorTime.TotalSeconds, $p.WorkingSet64) } catch {} }; $h }
$sw = [Diagnostics.Stopwatch]::StartNew()
$a = Foto
$cpuL = @(); $discoL = @(); $perfL = @()
for ($i = 0; $i -lt 5; $i++) {
    Start-Sleep -Milliseconds 900
    try { $c = Get-CimInstance Win32_PerfFormattedData_Counters_ProcessorInformation -Filter "Name='_Total'" -ErrorAction Stop; $cpuL += 100 - [int]$c.PercentIdleTime; $perfL += [int]$c.PercentProcessorPerformance } catch {}
    try { $d = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" -ErrorAction Stop; $discoL += [math]::Max(0, 100 - [int]$d.PercentIdleTime) } catch {}
}
$b = Foto; $dt = $sw.Elapsed.TotalSeconds
$g = @{}
foreach ($id in $b.Keys) {
    if ($id -eq 0 -or $id -eq $PID) { continue }
    $n = $b[$id][0]; if (-not $g[$n]) { $g[$n] = @{ nome = $n; cpu = 0.0; mb = 0.0 } }
    $g[$n].mb += $b[$id][2] / 1MB
    if ($a.ContainsKey($id)) { $g[$n].cpu += [math]::Max(0, ($b[$id][1] - $a[$id][1]) / $dt / $nuc * 100) }
}
Prog 'Conferindo memória, disco e temperatura...'
$os = Get-CimInstance Win32_OperatingSystem
$v = Get-Volume -DriveLetter ($env:SystemDrive.TrimEnd(':')) -ErrorAction SilentlyContinue
$ssd = $false
try { $n = (Get-Partition -DriveLetter ($env:SystemDrive.TrimEnd(':')) -ErrorAction Stop | Get-Disk).Number; $pd = Get-PhysicalDisk | Where-Object { [string]$_.DeviceId -eq [string]$n } | Select-Object -First 1; $ssd = ($pd.BusType -eq 'NVMe') -or ([string]$pd.MediaType -ne 'HDD'); $saude = [string]$pd.HealthStatus } catch { $ssd = $true; $saude = 'Healthy' }
$temp = $null
try { $temp = (Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation -ErrorAction Stop | ForEach-Object { [math]::Round($_.HighPrecisionTemperature / 10 - 273.15) } | Where-Object { $_ -gt 10 -and $_ -lt 120 } | Measure-Object -Maximum).Maximum } catch {}
$plano = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
$bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
$pentes = @(Get-CimInstance Win32_PhysicalMemory -ErrorAction SilentlyContinue).Count
$pend = (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired')
Prog 'Vendo quanto tempo o PC leva para ligar...'
$boot = $null; $atrasos = @()
try { $e = Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-Diagnostics-Performance/Operational'; Id = 100 } -MaxEvents 1 -ErrorAction Stop; $x = [xml]$e.ToXml(); $boot = [math]::Round([double](($x.Event.EventData.Data | Where-Object { $_.Name -eq 'BootTime' }).'#text') / 1000) } catch {}
try { $atrasos = @(Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-Diagnostics-Performance/Operational'; Id = 101; StartTime = (Get-Date).AddDays(-30) } -MaxEvents 10 -ErrorAction Stop | ForEach-Object { $x = [xml]$_.ToXml(); ($x.Event.EventData.Data | Where-Object { $_.Name -eq 'FriendlyName' }).'#text' } | Where-Object { $_ } | Select-Object -Unique -First 3) } catch {}
$med = { param($l) if (@($l).Count) { [math]::Round((@($l) | Measure-Object -Average).Average) } else { 0 } }
Fim @{
    cpu = (& $med $cpuL); disco = (& $med $discoL); clock = (& $med $perfL); temp = $temp
    ramPct = [math]::Round((1 - $os.FreePhysicalMemory / $os.TotalVisibleMemorySize) * 100); ramGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1); pentes = $pentes
    livrePct = $(if ($v -and $v.Size) { [math]::Round($v.SizeRemaining / $v.Size * 100) } else { 100 }); livreGB = $(if ($v) { [math]::Round($v.SizeRemaining / 1GB, 1) } else { 0 })
    ssd = $ssd; saudeDisco = $saude; plano = $plano; naBateria = [bool]($bat -and $bat.BatteryStatus -eq 1)
    horas = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours); reinicioPendente = $pend; boot = $boot; atrasos = @($atrasos)
    topCpu = @($g.Values | Sort-Object { $_.cpu } -Descending | Select-Object -First 5 | ForEach-Object { @{ nome = $_.nome; cpu = [math]::Round($_.cpu, 1); mb = [math]::Round($_.mb) } })
    topMem = @($g.Values | Sort-Object { $_.mb } -Descending | Select-Object -First 5 | ForEach-Object { @{ nome = $_.nome; cpu = [math]::Round($_.cpu, 1); mb = [math]::Round($_.mb) } })
}
`;

const ECONOMIA = 'a1841308-3541-4fab-bc81-f71556f20b4a';
// Processos do Windows que nunca oferecemos para fechar
const INTOCAVEL = /^(system|registry|memory compression|smss|csrss|wininit|winlogon|services|lsass|svchost|fontdrvhost|dwm|explorer|sihost|ctfmon|taskhostw|audiodg|conhost|dllhost|wmiprvse|spoolsv|msmpeng|nissrv|mpdefendercorevice|securityhealth.*|searchindexer|searchhost|startmenuexperiencehost|shellexperiencehost|runtimebroker|tiworker|trustedinstaller|mousocoreworker|wudfhost|powershell|xpc booster|xpc-booster.*|electron)$/i;
const DO_WINDOWS = {
  msmpeng: 'O antivírus do Windows está fazendo uma verificação. Isso termina sozinho.',
  tiworker: 'O Windows está instalando atualizações. Deixe terminar e reinicie.',
  trustedinstaller: 'O Windows está instalando atualizações. Deixe terminar e reinicie.',
  mousocoreworker: 'O Windows está procurando atualizações. Isso termina sozinho.',
  searchindexer: 'A busca do Windows está organizando os arquivos. Isso termina sozinho.',
};
const gb = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${Math.round(mb)} MB`);

/** Devolve as causas em ordem de gravidade: { id, nivel: 'alto'|'medio'|'baixo', titulo, detalhe, acao } */
function analisar(d) {
  const c = [];
  const add = (id, nivel, titulo, detalhe, acao) => c.push({ id, nivel, titulo, detalhe, acao: acao || null });
  const topCpu = [].concat(d.topCpu || []), topMem = [].concat(d.topMem || []);

  if (d.saudeDisco && d.saudeDisco !== 'Healthy') add('disco_ruim', 'alto', 'O disco está com defeito', 'O Windows marcou o disco como com problema. Faça uma cópia dos seus arquivos o quanto antes e troque o disco.', null);
  if (d.livrePct < 10) add('disco_cheio', 'alto', 'O disco do Windows está quase cheio', `Só ${String(d.livreGB).replace('.', ',')} GB livres (${d.livrePct}%). O Windows precisa de espaço para trabalhar.`, { tipo: 'tela', alvo: 'limpeza', rotulo: 'Limpar agora' });
  else if (d.livrePct < 18) add('disco_cheio', 'medio', 'O disco do Windows está ficando cheio', `${String(d.livreGB).replace('.', ',')} GB livres (${d.livrePct}%). O ideal é deixar pelo menos 20%.`, { tipo: 'tela', alvo: 'arquivos', rotulo: 'Ver o que ocupa espaço' });

  const pesado = topCpu.find((p) => p.cpu >= 20);
  if (pesado) {
    const win = DO_WINDOWS[pesado.nome.toLowerCase()];
    add('processo', pesado.cpu >= 45 ? 'alto' : 'medio', `Processador ocupado por: ${pesado.nome}`, win || `Este programa está usando ${Math.round(pesado.cpu)}% do processador agora.`,
      !win && !INTOCAVEL.test(pesado.nome) ? { tipo: 'fechar', alvo: pesado.nome, rotulo: 'Fechar programa' } : null);
  } else if (d.cpu >= 80) add('cpu', 'alto', 'Processador no limite', `O processador está em ${d.cpu}% com vários programas ao mesmo tempo.`, { tipo: 'tela', alvo: 'monitor', rotulo: 'Ver quem está usando' });

  if (d.ramPct >= 85) {
    const m = topMem.find((p) => !INTOCAVEL.test(p.nome));
    add('ram', d.ramPct >= 92 ? 'alto' : 'medio', 'Pouca memória livre', `A memória está ${d.ramPct}% ocupada.${m ? ` Quem mais usa: ${m.nome} (${gb(m.mb)}).` : ''}`, m ? { tipo: 'fechar', alvo: m.nome, rotulo: 'Fechar programa' } : { tipo: 'ferramenta', alvo: 'liberar_ram', rotulo: 'Liberar memória' });
  }
  if (d.disco >= 85) add('disco_ocupado', d.ssd ? 'medio' : 'alto', 'Disco trabalhando sem parar', `O disco ficou ${d.disco}% do tempo ocupado.${d.ssd ? ' Algum programa está lendo ou gravando muito.' : ' Em HD isso trava tudo.'}`, { tipo: 'tela', alvo: 'monitor', rotulo: 'Ver no monitor' });
  if (!d.ssd) add('hd', 'medio', 'O Windows está em um HD', 'Trocar por um SSD é a melhoria que mais se sente em qualquer PC: liga e abre programas muito mais rápido.', null);
  if (d.temp && d.temp >= 85) add('calor', 'alto', 'Computador quente demais', `${d.temp} °C. Com calor o processador diminui a velocidade para se proteger. Limpe a poeira e desobstrua as saídas de ar.`, null);
  else if (d.cpu >= 60 && d.clock > 0 && d.clock < 60) add('freio', 'medio', 'Processador trabalhando abaixo da velocidade', `Ele está em ${d.clock}% da velocidade normal mesmo com muito trabalho. Pode ser calor, fonte fraca ou plano de economia.`, { tipo: 'otimizar', alvo: 'plano_energia', rotulo: 'Usar plano de desempenho' });
  if (d.plano === ECONOMIA) add('plano', 'medio', 'Plano de economia de energia ligado', 'O Windows está segurando a velocidade do PC para economizar energia.', { tipo: 'otimizar', alvo: 'plano_energia', rotulo: 'Usar plano de desempenho' });
  if (d.naBateria) add('bateria', 'baixo', 'Notebook fora da tomada', 'Na bateria o Windows diminui a velocidade. Ligue na tomada para o desempenho total.', null);
  if (d.reinicioPendente) add('reinicio', 'medio', 'O Windows está esperando reiniciar', 'Há atualizações pela metade. Reiniciar termina a instalação e deixa o PC mais leve.', { tipo: 'reiniciar', rotulo: 'Reiniciar agora' });
  else if (d.horas >= 168) add('ligado', 'baixo', 'Ligado há muitos dias', `O PC está ligado há ${Math.round(d.horas / 24)} dias. Reiniciar limpa a memória e fecha o que ficou preso.`, { tipo: 'reiniciar', rotulo: 'Reiniciar agora' });
  if (d.boot && d.boot >= 60) {
    const q = [].concat(d.atrasos || []).filter(Boolean);
    add('boot', d.boot >= 120 ? 'alto' : 'medio', 'Demora para ligar', `A última vez levou ${d.boot} segundos.${q.length ? ` Atrasaram: ${q.join(', ')}.` : ''}`, { tipo: 'tela', alvo: 'inicializacao', rotulo: 'Ver a inicialização' });
  }
  if (d.ramGB && d.ramGB < 7.5) add('pouca_ram', 'baixo', 'Pouca memória instalada', `Este PC tem ${String(d.ramGB).replace('.', ',')} GB. Para o Windows 11 e o navegador, 8 GB ou mais fazem diferença.`, null);
  else if (d.pentes === 1) add('um_pente', 'baixo', 'Um pente só de memória', 'Com dois pentes iguais a memória trabalha em dobro (dual channel), e jogos ganham desempenho, principalmente com vídeo integrado.', null);

  const ordem = { alto: 0, medio: 1, baixo: 2 };
  return c.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}

async function verificar(aoProgresso) {
  const r = await rodar(PS, { aoProgresso, tempoMax: 120000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Não foi possível analisar agora.' };
  return { ok: true, causas: analisar(r.resultado), dados: r.resultado };
}

async function fechar(nome) {
  if (!nome || INTOCAVEL.test(nome) || !/^[^\\/:*?"<>|]{1,80}$/.test(nome)) return { ok: false, erro: 'Este programa faz parte do Windows e não pode ser fechado por aqui.' };
  const r = await rodar(String.raw`
foreach ($p in (Get-Process -Name $Entrada.nome -ErrorAction SilentlyContinue)) { try { [void]$p.CloseMainWindow() } catch {} }
Start-Sleep -Seconds 3
Get-Process -Name $Entrada.nome -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
Fim @{ ok = -not [bool](Get-Process -Name $Entrada.nome -ErrorAction SilentlyContinue) }`, { entrada: { nome: nome.replace(/[[\]]/g, '`$&') }, tempoMax: 30000 });
  return r.ok && r.resultado.ok ? { ok: true } : { ok: false, erro: 'Não consegui fechar este programa.' };
}

module.exports = { verificar, analisar, fechar, INTOCAVEL, PS };
