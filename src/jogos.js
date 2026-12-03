// Jogos: detector (Steam, Epic, GOG, Xbox, Riot, EA, Ubisoft, Battle.net), Turbo de jogo e teste de DNS.
const fs = require('fs');
const path = require('path');
const { rodar, PASTA_DADOS } = require('./powershell');

const ARQ_TURBO = path.join(PASTA_DADOS, 'turbo.json');

// ───────── detector de jogos
const PS_DETECTAR = String.raw`
$jogos = New-Object System.Collections.ArrayList
$vistos = @{}
function Exes([string]$pasta, [int]$max = 3) {
    if (-not $pasta -or -not (Test-Path -LiteralPath $pasta)) { return @() }
    $ruins = 'unins|uninst|setup|install|redist|vcredist|dxsetup|crash|report|helper|updater|update|launcher_|cefprocess|webhelper|unitycrash|easyanticheat|battleye|be_service|dotnet|vc_|ue4prereq|prereq|touchup|cleanup|activation|benchmark'
    @(Get-ChildItem -LiteralPath $pasta -Filter *.exe -Recurse -Depth 4 -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notmatch $ruins -and $_.Length -gt 300KB } |
        Sort-Object Length -Descending | Select-Object -First $max | ForEach-Object { $_.FullName })
}
function Add($loja, $nome, $pasta, $exes) {
    $exes = @($exes | Where-Object { $_ -and (Test-Path -LiteralPath $_) })
    if (-not $exes.Count) { return }
    $k = $exes[0].ToLower(); if ($vistos[$k]) { return }; $vistos[$k] = 1
    [void]$jogos.Add(@{ loja = $loja; nome = $nome; pasta = $pasta; exes = $exes })
}

Prog 'Procurando jogos da Steam...'
$steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
if ($steam) {
    $steam = $steam -replace '/', '\'
    $libs = @("$steam")
    $vdf = Join-Path $steam 'steamapps\libraryfolders.vdf'
    if (Test-Path $vdf) { foreach ($m in [regex]::Matches((Get-Content $vdf -Raw), '"path"\s+"([^"]+)"')) { $libs += ($m.Groups[1].Value -replace '\\\\', '\') } }
    foreach ($lib in ($libs | Select-Object -Unique)) {
        foreach ($acf in (Get-ChildItem (Join-Path $lib 'steamapps') -Filter 'appmanifest_*.acf' -ErrorAction SilentlyContinue)) {
            $txt = Get-Content $acf.FullName -Raw
            $nome = [regex]::Match($txt, '"name"\s+"([^"]+)"').Groups[1].Value
            $dir = [regex]::Match($txt, '"installdir"\s+"([^"]+)"').Groups[1].Value
            if ($nome -match 'Steamworks|Redistributable|Proton|Steam Linux|SteamVR') { continue }
            $p = Join-Path $lib "steamapps\common\$dir"
            Add 'Steam' $nome $p (Exes $p)
        }
    }
}

Prog 'Procurando jogos da Epic...'
foreach ($it in (Get-ChildItem "$env:ProgramData\Epic\EpicGamesLauncher\Data\Manifests" -Filter *.item -ErrorAction SilentlyContinue)) {
    try { $j = Get-Content $it.FullName -Raw | ConvertFrom-Json } catch { continue }
    if (-not $j.InstallLocation) { continue }
    $exe = if ($j.LaunchExecutable) { Join-Path $j.InstallLocation $j.LaunchExecutable } else { $null }
    Add 'Epic' $j.DisplayName $j.InstallLocation (@($exe) + (Exes $j.InstallLocation 2))
}

Prog 'Procurando jogos da GOG...'
foreach ($k in (Get-ChildItem 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games' -ErrorAction SilentlyContinue)) {
    $g = Get-ItemProperty $k.PSPath
    Add 'GOG' $g.gameName $g.path (@($g.exe) + (Exes $g.path 1))
}

Prog 'Procurando outros jogos (Xbox, Riot, EA, Ubisoft, Battle.net)...'
foreach ($d in (Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Used -gt 0 })) {
    foreach ($x in (Get-ChildItem (Join-Path $d.Root 'XboxGames') -Directory -ErrorAction SilentlyContinue)) { Add 'Xbox' $x.Name $x.FullName (Exes (Join-Path $x.FullName 'Content') 2) }
    foreach ($base in @('Riot Games', 'Program Files\Riot Games')) {
        foreach ($x in (Get-ChildItem (Join-Path $d.Root $base) -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'Riot Client' })) { Add 'Riot' $x.Name $x.FullName (Exes $x.FullName 2) }
    }
}
$pf86 = [Environment]::GetFolderPath('ProgramFilesX86')
foreach ($base in @("$env:ProgramFiles\EA Games", "$pf86\Origin Games", "$env:ProgramFiles\Electronic Arts", "$pf86\Ubisoft\Ubisoft Game Launcher\games", "$pf86\Battle.net", "$env:ProgramFiles\Battle.net", "$pf86\Call of Duty", "$env:ProgramFiles\Rockstar Games")) {
    foreach ($x in (Get-ChildItem $base -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'Launcher|EA Desktop|Social Club|Battle.net$' })) { Add 'Outros' $x.Name $x.FullName (Exes $x.FullName 2) }
}
Fim @{ jogos = @($jogos) }
`;

async function detectar(aoProgresso) {
  const r = await rodar(PS_DETECTAR, { aoProgresso, tempoMax: 5 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha ao procurar jogos.', jogos: [] };
  const jogos = [].concat(r.resultado.jogos || []).map((j) => ({ ...j, exes: [].concat(j.exes || []), id: 'jogo:' + String(j.exes && [].concat(j.exes)[0] || j.nome).toLowerCase() }));
  return { ok: true, jogos };
}

// Ajustes por jogo viram itens do motor (com cópia de segurança e desfazer)
function itemDoJogo(j) {
  const regs = [];
  for (const exe of j.exes) {
    regs.push(['HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences', exe, 'GpuPreference=2;', 'String']);
    const nome = path.win32.basename(exe);
    regs.push([`HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options\\${nome}\\PerfOptions`, 'CpuPriorityClass', 3, 'DWord']);
  }
  return { id: j.id, nome: `Jogo: ${j.nome}`, regs };
}

// ───────── Turbo de jogo
const SISTEMA = 'system|idle|registry|smss|csrss|wininit|winlogon|services|lsass|svchost|fontdrvhost|dwm|explorer|sihost|ctfmon|taskhostw|runtimebroker|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|securityhealth|audiodg|conhost|dllhost|wmiprvse|spoolsv|memory compression|xpc booster|electron|powershell|applicationframehost|lockapp|systemsettings|widgets|msedgewebview2|nvcontainer|nvdisplay|radeonsoftware|amdrsserv|atieclxx|atiesrxx|igfx';
const PRE_MARCADOS = /^(chrome|msedge|firefox|opera|brave|vivaldi|onedrive|dropbox|googledrivefs|teams|ms-teams|spotify|skype|zoom|slack|whatsapp|telegram|outlook|olk|winword|excel|powerpnt|acrobat|acrord32|adobe.*|creative cloud|ccxprocess|cortana|yourphone|phoneexperiencehost)$/i;

const PS_PROCESSOS = String.raw`
$sessao = (Get-Process -Id $PID).SessionId
$l = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $sessao -and $_.ProcessName -notmatch ('^(' + $Entrada.sistema + ')$') } |
    Group-Object ProcessName | ForEach-Object {
        $mb = [math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum) / 1MB)
        $p = $_.Group | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
        if (-not $p) { $p = $_.Group[0] }
        $desc = try { $p.MainModule.FileVersionInfo.FileDescription } catch { '' }
        @{ nome = $_.Name; mb = $mb; qtd = $_.Count; titulo = [string]$desc }
    } | Where-Object { $_.mb -ge 60 } | Sort-Object { $_.mb } -Descending | Select-Object -First 15
Fim @{ processos = @($l) }
`;

const PS_TURBO_LIGAR = String.raw`
$estado = @{ quando = (Get-Date).ToString('s'); fechados = @() }
$ativo = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
$estado.plano = $ativo
# plano de máximo desempenho temporário
Prog 'Ligando o modo de máximo desempenho...'
$lista = powercfg /list | Out-String
$xpc = [regex]::Match($lista, '([0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12})\s+\(XPC Booster (Desempenho|Turbo)\)').Groups[1].Value
if (-not $xpc) {
    $out = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 2>$null | Out-String
    $xpc = [regex]::Match($out, '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
    if (-not $xpc) { $out = powercfg -duplicatescheme 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c 2>$null | Out-String; $xpc = [regex]::Match($out, '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value }
    if ($xpc) { powercfg -changename $xpc 'XPC Booster Turbo' 'Criado pelo Turbo de jogo' | Out-Null; $estado.planoCriado = $xpc }
}
if ($xpc) { powercfg -setactive $xpc | Out-Null }
# atualizações do Windows pausadas durante o jogo
Prog 'Pausando atualizações e tarefas de fundo...'
$estado.servicos = @()
foreach ($s in 'wuauserv', 'BITS', 'UsoSvc', 'DoSvc', 'WSearch') {
    $sv = Get-Service $s -ErrorAction SilentlyContinue
    if ($sv -and $sv.Status -eq 'Running') { Stop-Service $s -Force -ErrorAction SilentlyContinue; $estado.servicos += $s }
}
# sem notificações
$nk = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications'
$estado.toast = (Get-ItemProperty $nk -Name ToastEnabled -ErrorAction SilentlyContinue).ToastEnabled
New-ItemProperty $nk -Name ToastEnabled -Value 0 -PropertyType DWord -Force | Out-Null
# fecha o que a pessoa escolheu
foreach ($n in @($Entrada.fechar)) {
    if (-not $n) { continue }
    $ps = Get-Process -Name $n -ErrorAction SilentlyContinue
    if ($ps) {
        Prog "Fechando $n..."
        $caminho = try { ($ps | Where-Object { $_.Path } | Select-Object -First 1).Path } catch { $null }
        foreach ($p in $ps) { try { [void]$p.CloseMainWindow() } catch {} }
        Start-Sleep -Milliseconds 1500
        Get-Process -Name $n -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        $estado.fechados += @{ nome = $n; caminho = $caminho }
    }
}
# libera memória dos programas que ficaram
Prog 'Liberando memória...'
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class TurboMem { [DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr h); }
'@
$antes = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
foreach ($p in Get-Process) { try { [void][TurboMem]::EmptyWorkingSet($p.Handle) } catch {} }
Start-Sleep -Seconds 1
$depois = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
$estado.liberadoMB = [math]::Max(0, [math]::Round(($depois - $antes) / 1024))
$estado | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $Entrada.arq -Encoding UTF8
Fim @{ ok = $true; liberadoMB = $estado.liberadoMB; fechados = @($estado.fechados).Count }
`;

const PS_TURBO_DESLIGAR = String.raw`
if (-not (Test-Path -LiteralPath $Entrada.arq)) { Fim @{ ok = $true; nada = $true }; return }
$e = Get-Content -LiteralPath $Entrada.arq -Raw -Encoding UTF8 | ConvertFrom-Json
Prog 'Voltando ao normal...'
if ($e.plano) { powercfg -setactive $e.plano | Out-Null }
if ($e.planoCriado) { powercfg -delete $e.planoCriado 2>$null | Out-Null }
foreach ($s in @($e.servicos)) { if ($s) { Start-Service $s -ErrorAction SilentlyContinue } }
$nk = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications'
if ($e.toast -eq $null) { Remove-ItemProperty $nk -Name ToastEnabled -ErrorAction SilentlyContinue } else { New-ItemProperty $nk -Name ToastEnabled -Value ([int]$e.toast) -PropertyType DWord -Force | Out-Null }
$reabertos = 0
if ($Entrada.reabrir) {
    foreach ($f in @($e.fechados)) { if ($f.caminho -and (Test-Path -LiteralPath $f.caminho)) { Start-Process -FilePath $f.caminho -ErrorAction SilentlyContinue; $reabertos++ } }
}
Remove-Item -LiteralPath $Entrada.arq -Force -ErrorAction SilentlyContinue
Fim @{ ok = $true; reabertos = $reabertos }
`;

async function processos() {
  const r = await rodar(PS_PROCESSOS, { entrada: { sistema: SISTEMA }, tempoMax: 60000 });
  const lista = r.ok ? [].concat(r.resultado.processos || []) : [];
  return lista.map((p) => ({ ...p, marcado: PRE_MARCADOS.test(p.nome) }));
}

function turboAtivo() {
  try { return JSON.parse(fs.readFileSync(ARQ_TURBO, 'utf8').replace(/^﻿/, '')); } catch (_) { return null; }
}

async function turboLigar(fechar, aoProgresso) {
  if (turboAtivo()) return { ok: false, erro: 'O Turbo já está ligado.' };
  fs.mkdirSync(PASTA_DADOS, { recursive: true });
  const r = await rodar(PS_TURBO_LIGAR, { entrada: { fechar: fechar || [], arq: ARQ_TURBO }, aoProgresso, tempoMax: 120000 });
  return r.ok ? r.resultado : { ok: false, erro: r.erros };
}

async function turboDesligar(reabrir, aoProgresso) {
  const r = await rodar(PS_TURBO_DESLIGAR, { entrada: { arq: ARQ_TURBO, reabrir: !!reabrir }, aoProgresso, tempoMax: 120000 });
  return r.ok ? r.resultado : { ok: false, erro: r.erros };
}

// ───────── teste de DNS: mede cada servidor e usa o mais rápido
const SERVIDORES = [
  { nome: 'Roteador / provedor (automático)', ips: null },
  { nome: 'Cloudflare', ips: ['1.1.1.1', '1.0.0.1'] },
  { nome: 'Google', ips: ['8.8.8.8', '8.8.4.4'] },
  { nome: 'Quad9', ips: ['9.9.9.9', '149.112.112.112'] },
  { nome: 'OpenDNS', ips: ['208.67.222.222', '208.67.220.220'] },
];

const PS_DNS_TESTE = String.raw`
$dominios = 'google.com', 'youtube.com', 'microsoft.com', 'steampowered.com', 'riotgames.com', 'wikipedia.org', 'amazon.com.br', 'globo.com'
$ad = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Sort-Object { (Get-NetIPInterface -InterfaceIndex $_.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue).InterfaceMetric } | Select-Object -First 1
if (-not $ad) { Fim @{ ok = $false; erro = 'Sem conexão de rede ativa.' }; return }
$atuais = @((Get-DnsClientServerAddress -InterfaceIndex $ad.ifIndex -AddressFamily IPv4).ServerAddresses)
$gw = (Get-NetRoute -InterfaceIndex $ad.ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Select-Object -First 1).NextHop
$res = New-Object System.Collections.ArrayList
foreach ($s in @($Entrada.servidores)) {
    $ip = if ($s.ips) { $s.ips[0] } elseif ($gw) { $gw } else { $null }
    if (-not $ip) { continue }
    Prog "Testando $($s.nome)..."
    $tempos = @()
    foreach ($d in $dominios) {
        $sw = [Diagnostics.Stopwatch]::StartNew()
        try { Resolve-DnsName -Name $d -Server $ip -DnsOnly -NoHostsFile -QuickTimeout -Type A -ErrorAction Stop | Out-Null; $tempos += $sw.ElapsedMilliseconds } catch { $tempos += 2000 }
    }
    $ord = $tempos | Sort-Object
    $mediana = $ord[[int][math]::Floor($ord.Count / 2)]
    [void]$res.Add(@{ nome = $s.nome; ip = $ip; ms = [int]$mediana; falhas = @($tempos | Where-Object { $_ -ge 2000 }).Count })
}
Fim @{ ok = $true; adaptador = $ad.Name; atuais = $atuais; resultados = @($res) }
`;

const PS_DNS_APLICAR = String.raw`
$ad = Get-NetAdapter -Name $Entrada.adaptador -ErrorAction SilentlyContinue
if (-not $ad) { Fim @{ ok = $false }; return }
if ($Entrada.ips) { Set-DnsClientServerAddress -InterfaceIndex $ad.ifIndex -ServerAddresses $Entrada.ips } else { Set-DnsClientServerAddress -InterfaceIndex $ad.ifIndex -ResetServerAddresses }
Clear-DnsClientCache
Fim @{ ok = $true }
`;

async function dnsTestar(aoProgresso) {
  const r = await rodar(PS_DNS_TESTE, { entrada: { servidores: SERVIDORES }, aoProgresso, tempoMax: 180000 });
  if (!r.ok || !r.resultado.ok) return { ok: false, erro: (r.resultado && r.resultado.erro) || r.erros };
  const res = [].concat(r.resultado.resultados || []).sort((a, b) => a.falhas - b.falhas || a.ms - b.ms);
  return { ok: true, adaptador: r.resultado.adaptador, atuais: [].concat(r.resultado.atuais || []), resultados: res };
}

async function dnsAplicar(adaptador, nome) {
  const s = SERVIDORES.find((x) => x.nome === nome);
  if (!s) return { ok: false };
  // o "roteador" fica no automático; os outros ganham um segundo servidor de reserva da própria empresa
  const r = await rodar(PS_DNS_APLICAR, { entrada: { adaptador, ips: s.ips }, tempoMax: 30000 });
  return { ok: !!(r.ok && r.resultado.ok) };
}

module.exports = { detectar, itemDoJogo, processos, turboAtivo, turboLigar, turboDesligar, dnsTestar, dnsAplicar, PS_DETECTAR, PS_PROCESSOS, PS_TURBO_LIGAR, PS_TURBO_DESLIGAR, PS_DNS_TESTE, PS_DNS_APLICAR };
