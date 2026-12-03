// Informações do computador (para o painel inicial e para escolher as otimizações certas).
const { rodar } = require('./powershell');

const PS = String.raw`
$os = Get-CimInstance Win32_OperatingSystem
$cv = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$cs = Get-CimInstance Win32_ComputerSystem
$gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name })
$fisicos = @(Get-PhysicalDisk -ErrorAction SilentlyContinue)
$discos = foreach ($d in $fisicos) {
    $tipo = if ($d.BusType -eq 'NVMe') { 'SSD NVMe' } elseif ([string]$d.MediaType -eq 'SSD') { 'SSD' } elseif ([string]$d.MediaType -eq 'HDD') { 'HD' } else { [string]$d.MediaType }
    @{ nome = $d.FriendlyName; tipo = $tipo; gb = [math]::Round($d.Size / 1GB); id = [string]$d.DeviceId }
}
$sistemaSSD = $false
try {
    $n = (Get-Partition -DriveLetter ($env:SystemDrive.TrimEnd(':')) -ErrorAction Stop | Get-Disk).Number
    $pd = $fisicos | Where-Object { [string]$_.DeviceId -eq [string]$n } | Select-Object -First 1
    $sistemaSSD = ($pd.BusType -eq 'NVMe') -or ([string]$pd.MediaType -eq 'SSD')
} catch {}
$volumes = foreach ($v in (Get-Volume -ErrorAction SilentlyContinue | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' -and $_.Size -gt 0 } | Sort-Object DriveLetter)) {
    @{ letra = [string]$v.DriveLetter; nome = $v.FileSystemLabel; totalGB = [math]::Round($v.Size / 1GB, 1); livreGB = [math]::Round($v.SizeRemaining / 1GB, 1) }
}
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$bat = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue).Count -gt 0
$build = [int]$cv.CurrentBuildNumber
Fim @{
    windows   = ($os.Caption -replace 'Microsoft ', '')
    versao    = [string]$cv.DisplayVersion
    build     = "$build.$($cv.UBR)"
    win11     = ($build -ge 22000)
    cpu       = ($cpu.Name -replace '\s+', ' ').Trim()
    nucleos   = $cpu.NumberOfCores
    threads   = $cpu.NumberOfLogicalProcessors
    gpus      = $gpus
    ramGB     = [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
    ramLivreGB = [math]::Round($os.FreePhysicalMemory / 1MB, 1)
    fabricante = $cs.Manufacturer
    modelo    = $cs.Model
    discos    = @($discos)
    volumes   = @($volumes)
    sistemaSSD = $sistemaSSD
    letraSistema = $env:SystemDrive.TrimEnd(':')
    notebook  = $bat
    admin     = $admin
    ligadoHa  = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours, 1)
}
`;

async function info() {
  const r = await rodar(PS, { tempoMax: 60000 });
  return r.ok ? r.resultado : { erro: r.erros || 'Não consegui ler as informações do PC.' };
}

module.exports = { info };
