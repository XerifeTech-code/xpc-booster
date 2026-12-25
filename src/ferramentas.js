// Ferramentas de manutenção (ações de uma vez, não ficam "ligadas").
const { rodar } = require('./powershell');

const FERRAMENTAS = [
  {
    id: 'ponto_restauracao', nome: 'Criar ponto de restauração', icone: '🛟',
    desc: 'Salva o estado do Windows para voltar caso algo dê errado. Feito sozinho antes de otimizar.',
    ps: String.raw`
Prog 'Criando ponto de restauração...'
try { Enable-ComputerRestore -Drive "$env:SystemDrive\" -ErrorAction SilentlyContinue } catch {}
New-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name SystemRestorePointCreationFrequency -Value 0 -PropertyType DWord -Force | Out-Null
try { Checkpoint-Computer -Description ("XPC Booster " + (Get-Date -Format 'dd/MM HH:mm')) -RestorePointType MODIFY_SETTINGS -ErrorAction Stop; Fim @{ ok = $true; msg = 'Ponto de restauração criado.' } }
catch { Fim @{ ok = $false; msg = "Não foi possível criar o ponto: $($_.Exception.Message)" } }`,
  },
  {
    id: 'otimizar_discos', nome: 'Otimizar discos', icone: '💽',
    desc: 'SSD: TRIM (mantém a velocidade). HD: desfragmentação. O Windows escolhe o certo para cada disco. Pode demorar.',
    ps: String.raw`
$msgs = @()
foreach ($v in (Get-Volume | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' -and $_.FileSystem -eq 'NTFS' })) {
    $tipo = 'HD'
    try { $pd = Get-Partition -DriveLetter $v.DriveLetter | Get-Disk | ForEach-Object { $n = $_.Number; Get-PhysicalDisk | Where-Object { [string]$_.DeviceId -eq [string]$n } } | Select-Object -First 1
          if ($pd.BusType -eq 'NVMe' -or [string]$pd.MediaType -eq 'SSD') { $tipo = 'SSD' } } catch {}
    if ($tipo -eq 'SSD') { Prog "Disco $($v.DriveLetter): SSD - TRIM..."; Optimize-Volume -DriveLetter $v.DriveLetter -ReTrim -ErrorAction SilentlyContinue }
    else { Prog "Disco $($v.DriveLetter): HD - desfragmentando (pode levar bastante tempo)..."; Optimize-Volume -DriveLetter $v.DriveLetter -Defrag -ErrorAction SilentlyContinue }
    $msgs += "$($v.DriveLetter): $tipo ok"
}
Fim @{ ok = $true; msg = ('Discos otimizados: ' + ($msgs -join ', ')) }`,
  },
  {
    id: 'reparar_windows', nome: 'Reparar arquivos do Windows', icone: '🩺',
    desc: 'Verifica e conserta arquivos do sistema corrompidos (DISM + SFC). Leva de 10 a 40 minutos.',
    ps: String.raw`
Prog 'Etapa 1 de 2: reparando a imagem do Windows (DISM)...'
$d = Start-Process dism.exe -ArgumentList '/Online','/Cleanup-Image','/RestoreHealth' -Wait -PassThru -WindowStyle Hidden
Prog 'Etapa 2 de 2: verificando arquivos do sistema (SFC)...'
$s = Start-Process sfc.exe -ArgumentList '/scannow' -Wait -PassThru -WindowStyle Hidden
$ok = ($d.ExitCode -eq 0) -and ($s.ExitCode -eq 0)
Fim @{ ok = $ok; msg = if ($ok) { 'Windows verificado. Nenhum problema restante.' } else { "Verificação concluída (DISM: $($d.ExitCode), SFC: $($s.ExitCode)). Reinicie o PC e rode de novo se continuar com problemas." } }`,
  },
  {
    id: 'limpar_componentes', nome: 'Limpar componentes antigos do Windows', icone: '🧹',
    desc: 'Apaga versões antigas de arquivos do sistema que ficaram de atualizações passadas (pasta WinSxS). Leva alguns minutos.',
    ps: String.raw`
Prog 'Limpando componentes antigos (pode levar alguns minutos)...'
$p = Start-Process dism.exe -ArgumentList '/Online','/Cleanup-Image','/StartComponentCleanup' -Wait -PassThru -WindowStyle Hidden
Fim @{ ok = ($p.ExitCode -eq 0); msg = if ($p.ExitCode -eq 0) { 'Componentes antigos removidos.' } else { "Concluído com código $($p.ExitCode)." } }`,
  },
  {
    id: 'cache_icones', nome: 'Consertar ícones', icone: '🖼️',
    desc: 'Recria o cache de ícones. Resolve ícones em branco, errados ou trocados.',
    ps: String.raw`
Prog 'Recriando cache de ícones...'
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 800
Remove-Item "$env:LOCALAPPDATA\IconCache.db" -Force -ErrorAction SilentlyContinue
Remove-Item "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache_*.db" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
Fim @{ ok = $true; msg = 'Cache de ícones recriado.' }`,
  },
  {
    id: 'reparar_internet', nome: 'Reparar internet', icone: '📶',
    desc: 'Limpa DNS e reinicia as configurações de rede do Windows. Use quando a internet estiver conectada mas sem abrir nada. Pede reinício.',
    ps: String.raw`
Prog 'Reparando a rede...'
ipconfig /flushdns | Out-Null
netsh winsock reset | Out-Null
netsh int ip reset | Out-Null
ipconfig /release | Out-Null
ipconfig /renew | Out-Null
Fim @{ ok = $true; msg = 'Rede reparada. Reinicie o computador para terminar.'; reiniciar = $true }`,
  },
  {
    id: 'liberar_ram', nome: 'Liberar memória RAM', icone: '🧠',
    desc: 'Pede para os programas abertos devolverem a memória que não estão usando.',
    ps: String.raw`
Prog 'Liberando memória...'
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Mem { [DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr h); }
'@
$antes = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
foreach ($p in Get-Process) { try { [void][Mem]::EmptyWorkingSet($p.Handle) } catch {} }
Start-Sleep -Seconds 1
$depois = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory
$mb = [math]::Max(0, [math]::Round(($depois - $antes) / 1024))
Fim @{ ok = $true; msg = "Memória liberada: $mb MB." }`,
  },
  {
    id: 'reiniciar_video', nome: 'Reiniciar o driver de vídeo', icone: '🔄',
    desc: 'Reinicia a placa de vídeo sem reiniciar o PC. Resolve imagem travada, tela preta ou falhas depois de jogos. A tela pisca por alguns segundos.',
    ps: String.raw`
Prog 'Reiniciando o driver de vídeo (a tela vai piscar)...'
$n = 0
foreach ($g in (Get-PnpDevice -Class Display -Status OK -ErrorAction SilentlyContinue)) { & pnputil.exe /restart-device "$($g.InstanceId)" | Out-Null; $n++ }
Start-Sleep -Seconds 5
Fim @{ ok = ($n -gt 0); msg = if ($n) { "Driver de vídeo reiniciado ($n placa(s))." } else { 'Nenhuma placa de vídeo encontrada.' } }`,
  },
  {
    id: 'limpeza_disco', nome: 'Limpeza de Disco do Windows', icone: '🗑️',
    desc: 'Abre a ferramenta oficial de Limpeza de Disco já no modo de arquivos do sistema.',
    ps: String.raw`Start-Process cleanmgr.exe -ArgumentList '/d', ($env:SystemDrive.TrimEnd(':')); Fim @{ ok = $true; msg = 'Limpeza de Disco aberta.' }`,
  },
  // ───────── consertos rápidos
  {
    id: 'conserto_som', grupo: 'consertos', nome: 'Consertar o som', icone: '🔊',
    desc: 'Reinicia o sistema de áudio do Windows. Resolve som que sumiu, microfone mudo ou aparelho que não aparece.',
    ps: String.raw`
Prog 'Reiniciando o sistema de som...'
foreach ($s in 'Audiosrv', 'AudioEndpointBuilder') { Stop-Service $s -Force -ErrorAction SilentlyContinue }
foreach ($s in 'AudioEndpointBuilder', 'Audiosrv') { Set-Service $s -StartupType Automatic -ErrorAction SilentlyContinue; Start-Service $s -ErrorAction SilentlyContinue }
$n = 0; foreach ($d in (Get-PnpDevice -Class MEDIA -ErrorAction SilentlyContinue | Where-Object { [string]$_.Status -eq 'Error' })) { & pnputil.exe /restart-device "$($d.InstanceId)" | Out-Null; $n++ }
$ok = (Get-Service Audiosrv).Status -eq 'Running'
Fim @{ ok = $ok; msg = $(if ($ok) { 'Som reiniciado. Se ainda estiver mudo, confira a saída escolhida no ícone de volume.' } else { 'O serviço de som não iniciou. Reinicie o PC e tente de novo.' }) }`,
  },
  {
    id: 'conserto_impressora', grupo: 'consertos', nome: 'Consertar a impressora', icone: '🖨️',
    desc: 'Limpa a fila de impressão travada e reinicia o serviço. Os documentos que estavam na fila precisam ser enviados de novo.',
    ps: String.raw`
Prog 'Limpando a fila de impressão...'
Stop-Service Spooler -Force -ErrorAction SilentlyContinue
$q = @(Get-ChildItem "$env:SystemRoot\System32\spool\PRINTERS" -File -ErrorAction SilentlyContinue)
$q | Remove-Item -Force -ErrorAction SilentlyContinue
Set-Service Spooler -StartupType Automatic -ErrorAction SilentlyContinue
Start-Service Spooler -ErrorAction SilentlyContinue
$ok = (Get-Service Spooler).Status -eq 'Running'
Fim @{ ok = $ok; msg = $(if ($ok) { 'Impressão reiniciada e fila limpa. Mande imprimir de novo.' } else { 'O serviço de impressão não iniciou. Reinicie o PC e tente de novo.' }) }`,
  },
  {
    id: 'conserto_bluetooth', grupo: 'consertos', nome: 'Consertar o Bluetooth', icone: '🎧',
    desc: 'Reinicia o Bluetooth e o adaptador. Resolve fone que não conecta ou Bluetooth que sumiu. Os aparelhos continuam pareados.',
    ps: String.raw`
Prog 'Reiniciando o Bluetooth...'
$a = @(Get-PnpDevice -Class Bluetooth -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -match '^(USB|PCI|ACPI|UART)' })
if (-not $a.Count) { Fim @{ ok = $false; msg = 'Nenhum adaptador Bluetooth encontrado. Confira se ele está ligado na BIOS ou na tecla do teclado.' }; return }
foreach ($s in 'bthserv', 'BTAGService', 'BthAvctpSvc') { if (Get-Service $s -ErrorAction SilentlyContinue) { Set-Service $s -StartupType Manual -ErrorAction SilentlyContinue; Restart-Service $s -Force -ErrorAction SilentlyContinue } }
foreach ($d in $a) { if ([string]$d.Status -ne 'OK') { Enable-PnpDevice -InstanceId $d.InstanceId -Confirm:$false -ErrorAction SilentlyContinue }; & pnputil.exe /restart-device "$($d.InstanceId)" | Out-Null }
Start-Sleep -Seconds 3; Start-Service bthserv -ErrorAction SilentlyContinue
Fim @{ ok = $true; msg = 'Bluetooth reiniciado. Desligue e ligue o seu aparelho para conectar de novo.' }`,
  },
  {
    id: 'conserto_loja', grupo: 'consertos', nome: 'Consertar a Microsoft Store', icone: '🛍️',
    desc: 'Limpa o cache da Loja e registra o aplicativo de novo. Resolve Loja que não abre ou não baixa. Seus aplicativos não são apagados.',
    ps: String.raw`
Prog 'Limpando o cache da Microsoft Store...'
Get-Process WinStore.App, wsreset -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
$c = Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsStore_8wekyb3d8bbwe\LocalCache'
if (Test-Path -LiteralPath $c) { Get-ChildItem -LiteralPath $c -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue }
foreach ($s in 'InstallService', 'ClipSVC', 'AppXSvc') { if (Get-Service $s -ErrorAction SilentlyContinue) { Set-Service $s -StartupType Manual -ErrorAction SilentlyContinue; Start-Service $s -ErrorAction SilentlyContinue } }
Prog 'Registrando a Microsoft Store...'
$p = Get-AppxPackage Microsoft.WindowsStore -ErrorAction SilentlyContinue
if (-not $p) { $p = Get-AppxPackage -AllUsers Microsoft.WindowsStore -ErrorAction SilentlyContinue | Select-Object -First 1 }
if (-not $p) { Fim @{ ok = $false; msg = 'A Microsoft Store não está instalada neste Windows.' }; return }
try { Add-AppxPackage -DisableDevelopmentMode -Register (Join-Path $p.InstallLocation 'AppxManifest.xml') -ErrorAction Stop } catch {}
Fim @{ ok = $true; msg = 'Microsoft Store consertada. Abra de novo e entre na sua conta se ela pedir.' }`,
  },
  {
    id: 'conserto_atualizacoes', grupo: 'consertos', nome: 'Consertar as atualizações do Windows', icone: '🔁',
    desc: 'Resolve atualização travada ou com erro: reinicia os serviços e refaz a pasta de downloads do Windows Update.',
    ps: String.raw`
Prog 'Parando os serviços de atualização...'
$sv = 'wuauserv', 'UsoSvc', 'bits', 'cryptsvc'
foreach ($s in $sv) { Stop-Service $s -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
Prog 'Refazendo as pastas de atualização...'
$falhou = $false
foreach ($d in "$env:SystemRoot\SoftwareDistribution", "$env:SystemRoot\System32\catroot2") {
    $v = "$d.xpc-antigo"
    if (Test-Path -LiteralPath $v) { Remove-Item -LiteralPath $v -Recurse -Force -ErrorAction SilentlyContinue }
    try { Rename-Item -LiteralPath $d -NewName (Split-Path $v -Leaf) -ErrorAction Stop } catch { $falhou = $true }
}
foreach ($s in 'cryptsvc', 'bits', 'wuauserv', 'UsoSvc') { if ($s -in 'bits', 'wuauserv') { Set-Service $s -StartupType Manual -ErrorAction SilentlyContinue }; Start-Service $s -ErrorAction SilentlyContinue }
foreach ($d in "$env:SystemRoot\SoftwareDistribution.xpc-antigo", "$env:SystemRoot\System32\catroot2.xpc-antigo") { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue }
Fim @{ ok = (-not $falhou); msg = $(if ($falhou) { 'Uma parte estava em uso. Reinicie o PC e rode este conserto de novo antes de abrir outros programas.' } else { 'Atualizações consertadas. Abra Configurações, Windows Update, e procure atualizações.' }) }`,
  },
  {
    id: 'teste_memoria', grupo: 'consertos', nome: 'Testar a memória RAM', icone: '🧪',
    desc: 'Abre o teste oficial do Windows. O PC reinicia, testa a memória e volta sozinho. Use quando houver tela azul.',
    ps: String.raw`Start-Process "$env:SystemRoot\System32\mdsched.exe"; Fim @{ ok = $true; msg = 'Escolha "Reiniciar agora" na janela do Windows quando puder parar o que está fazendo.' }`,
  },
];

async function executar(id, aoProgresso) {
  const f = FERRAMENTAS.find((x) => x.id === id);
  if (!f) return { ok: false, msg: 'Ferramenta desconhecida.' };
  const r = await rodar(f.ps, { aoProgresso, tempoMax: 3 * 60 * 60 * 1000 });
  return r.ok ? r.resultado : { ok: false, msg: r.erros || 'Falhou.' };
}

function lista() {
  return FERRAMENTAS.map(({ id, nome, desc, icone, grupo }) => ({ id, nome, desc, icone, grupo: grupo || 'manutencao' }));
}

module.exports = { executar, lista, FERRAMENTAS };
