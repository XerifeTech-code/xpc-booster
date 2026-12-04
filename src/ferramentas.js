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
];

async function executar(id, aoProgresso) {
  const f = FERRAMENTAS.find((x) => x.id === id);
  if (!f) return { ok: false, msg: 'Ferramenta desconhecida.' };
  const r = await rodar(f.ps, { aoProgresso, tempoMax: 3 * 60 * 60 * 1000 });
  return r.ok ? r.resultado : { ok: false, msg: r.erros || 'Falhou.' };
}

function lista() {
  return FERRAMENTAS.map(({ id, nome, desc, icone }) => ({ id, nome, desc, icone }));
}

module.exports = { executar, lista, FERRAMENTAS };
