// Check-up de saúde do computador: discos, espaço, memória, bateria, temperatura, drivers, travamentos, segurança...
// Cada item: { id, titulo, valor, status: 'ok'|'atencao'|'problema', detalhe, acao (tela do app que resolve) }
const { rodar } = require('./powershell');

const PS = String.raw`
$itens = New-Object System.Collections.ArrayList
function Item($id, $titulo, $valor, $status, $detalhe, $acao) { [void]$itens.Add(@{ id = $id; titulo = $titulo; valor = [string]$valor; status = $status; detalhe = $detalhe; acao = $acao }) }

Prog 'Verificando discos...'
try {
    foreach ($d in (Get-PhysicalDisk -ErrorAction Stop)) {
        $c = $null; try { $c = $d | Get-StorageReliabilityCounter -ErrorAction Stop } catch {}
        $st = 'ok'; $det = @()
        if ([string]$d.HealthStatus -ne 'Healthy') { $st = 'problema'; $det += 'o Windows marcou o disco como com defeito: faça backup' }
        if ($c -and $c.Wear -ne $null -and $c.Wear -gt 0) { $det += "desgaste $($c.Wear)%"; if ($c.Wear -ge 90) { $st = 'problema' } elseif ($c.Wear -ge 70 -and $st -eq 'ok') { $st = 'atencao' } }
        if ($c -and $c.Temperature) { $det += "$($c.Temperature) °C"; if ($c.Temperature -ge 70 -and $st -eq 'ok') { $st = 'atencao' } }
        if ($c -and $c.PowerOnHours) { $det += "$([math]::Round($c.PowerOnHours)) h ligado" }
        if ($c -and ($c.ReadErrorsUncorrected -gt 0)) { $st = 'problema'; $det += "$($c.ReadErrorsUncorrected) erros de leitura" }
        $tipo = if ($d.BusType -eq 'NVMe') { 'SSD NVMe' } elseif ([string]$d.MediaType -eq 'SSD') { 'SSD' } else { 'HD' }
        Item "disco$($d.DeviceId)" "Disco: $($d.FriendlyName)" $(if ($st -eq 'ok') { 'Saudável' } elseif ($st -eq 'atencao') { 'Atenção' } else { 'Com problema' }) $st ("$tipo" + $(if ($det) { ' • ' + ($det -join ' • ') } else { '' })) 'ferramentas'
    }
} catch {}

Prog 'Verificando espaço livre...'
$v = Get-Volume -DriveLetter ($env:SystemDrive.TrimEnd(':')) -ErrorAction SilentlyContinue
if ($v) {
    $pct = [math]::Round($v.SizeRemaining / $v.Size * 100)
    $st = if ($pct -lt 10) { 'problema' } elseif ($pct -lt 20) { 'atencao' } else { 'ok' }
    Item 'espaco' 'Espaço livre no disco do Windows' "$pct% livre" $st "$([math]::Round($v.SizeRemaining/1GB,1)) GB livres de $([math]::Round($v.Size/1GB)) GB" 'limpeza'
}

$os = Get-CimInstance Win32_OperatingSystem
$usoRam = [math]::Round((1 - $os.FreePhysicalMemory / $os.TotalVisibleMemorySize) * 100)
Item 'ram' 'Memória RAM em uso' "$usoRam%" $(if ($usoRam -ge 90) { 'problema' } elseif ($usoRam -ge 80) { 'atencao' } else { 'ok' }) "$([math]::Round($os.FreePhysicalMemory/1MB,1)) GB livres de $([math]::Round($os.TotalVisibleMemorySize/1MB,1)) GB" 'ferramentas'

Prog 'Verificando bateria e temperatura...'
try {
    $proj = (Get-CimInstance -Namespace root\wmi -ClassName BatteryStaticData -ErrorAction Stop | Select-Object -First 1).DesignedCapacity
    $atual = (Get-CimInstance -Namespace root\wmi -ClassName BatteryFullChargedCapacity -ErrorAction Stop | Select-Object -First 1).FullChargedCapacity
    if ($proj -gt 0 -and $atual -gt 0) {
        $s = [math]::Min(100, [math]::Round($atual / $proj * 100))
        Item 'bateria' 'Saúde da bateria' "$s%" $(if ($s -lt 60) { 'problema' } elseif ($s -lt 80) { 'atencao' } else { 'ok' }) "Carga máxima hoje: $atual mWh de $proj mWh de fábrica" $null
    }
} catch {}
try {
    $temps = @(Get-CimInstance -Namespace root\wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | ForEach-Object { [math]::Round($_.CurrentTemperature / 10 - 273.15) } | Where-Object { $_ -gt 0 -and $_ -lt 120 })
    if ($temps.Count) {
        $t = ($temps | Measure-Object -Maximum).Maximum
        Item 'temperatura' 'Temperatura da placa-mãe' "$t °C" $(if ($t -ge 90) { 'problema' } elseif ($t -ge 80) { 'atencao' } else { 'ok' }) 'Sensor térmico do sistema (ACPI)' $null
    }
} catch {}

Prog 'Verificando drivers...'
$ruins = @(Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue | Where-Object { $_.ConfigManagerErrorCode -and $_.ConfigManagerErrorCode -ne 22 })
Item 'drivers' 'Dispositivos com problema' $(if ($ruins.Count) { "$($ruins.Count)" } else { 'Nenhum' }) $(if ($ruins.Count) { 'atencao' } else { 'ok' }) $(if ($ruins.Count) { (($ruins | Select-Object -First 3 | ForEach-Object { $_.Name }) -join ', ') } else { 'Todos os dispositivos funcionando' }) 'drivers'

Prog 'Verificando travamentos recentes...'
$desde = (Get-Date).AddDays(-30)
$quedas = @(Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 41; ProviderName = 'Microsoft-Windows-Kernel-Power'; StartTime = $desde } -ErrorAction SilentlyContinue).Count
$telas = @(Get-WinEvent -FilterHashtable @{ LogName = 'System'; Id = 1001; ProviderName = 'Microsoft-Windows-WER-SystemErrorReporting'; StartTime = $desde } -ErrorAction SilentlyContinue).Count
$n = $quedas + $telas
Item 'travamentos' 'Travamentos e desligamentos inesperados' $(if ($n) { "$n em 30 dias" } else { 'Nenhum' }) $(if ($n -ge 3) { 'problema' } elseif ($n) { 'atencao' } else { 'ok' }) $(if ($n) { "$quedas desligamentos sem aviso, $telas telas azuis" } else { 'Nenhum nos últimos 30 dias' }) 'ferramentas'

$horas = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours)
$pend = (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired')
$st = if ($pend -or $horas -ge 168) { 'atencao' } else { 'ok' }
$det = if ($pend) { 'O Windows está esperando um reinício para terminar atualizações' } elseif ($horas -ge 168) { 'Ligado há mais de uma semana: reiniciar limpa a memória' } else { 'Tudo certo' }
Item 'reinicio' 'Tempo ligado' $(if ($horas -ge 48) { "$([math]::Round($horas/24)) dias" } else { "$horas h" }) $st $det $null

Prog 'Verificando segurança...'
$av = @(Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction SilentlyContinue)
$ativos = @($av | Where-Object { (([int]$_.productState -shr 12) -band 0xF) -eq 1 })
Item 'antivirus' 'Antivírus' $(if ($ativos.Count) { 'Ativo' } else { 'Desligado' }) $(if ($ativos.Count) { 'ok' } else { 'problema' }) $(if ($ativos.Count) { ($ativos | ForEach-Object { $_.displayName }) -join ', ' } else { 'Nenhum antivírus protegendo o PC agora' }) $null
$fw = @(Get-NetFirewallProfile -ErrorAction SilentlyContinue | Where-Object { -not $_.Enabled })
Item 'firewall' 'Firewall' $(if ($fw.Count) { 'Desligado em parte' } else { 'Ligado' }) $(if ($fw.Count) { 'atencao' } else { 'ok' }) $(if ($fw.Count) { 'Perfis desligados: ' + (($fw | ForEach-Object { $_.Name }) -join ', ') } else { 'Protegendo todas as redes' }) $null

$ult = $null
try {
    $h = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher()
    $n = $h.GetTotalHistoryCount()
    if ($n -gt 0) { $ult = @($h.QueryHistory(0, [math]::Min(30, $n)) | Where-Object { $_.ResultCode -eq 2 -and $_.Title -notmatch 'Defender|Intelligence|Inteligência' } | Sort-Object Date -Descending)[0] }
} catch {}
if ($ult) {
    $quando = $ult.Date.ToLocalTime()
    $dias = [math]::Round(((Get-Date) - $quando).TotalDays)
    Item 'atualizacao' 'Última atualização do Windows' $(if ($dias -le 1) { 'Hoje' } else { "há $dias dias" }) $(if ($dias -gt 90) { 'problema' } elseif ($dias -gt 45) { 'atencao' } else { 'ok' }) ("Instalada em " + $quando.ToString('dd/MM/yyyy')) $null
}

Prog 'Verificando programas na inicialização...'
$ap = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
$cont = 0
foreach ($f in @(@('HKCU', 'Software\Microsoft\Windows\CurrentVersion\Run', 'Run'), @('HKLM', 'Software\Microsoft\Windows\CurrentVersion\Run', 'Run'), @('HKLM', 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run', 'Run32'))) {
    $k = Get-Item -LiteralPath "$($f[0]):\$($f[1])" -ErrorAction SilentlyContinue
    if (-not $k) { continue }
    foreach ($n in $k.GetValueNames()) { if (-not $n) { continue }; $v = (Get-ItemProperty -LiteralPath "$($f[0]):\$ap\$($f[2])" -Name $n -ErrorAction SilentlyContinue).$n; if (-not ($v -is [byte[]] -and ($v[0] -band 1))) { $cont++ } }
}
foreach ($p in @([Environment]::GetFolderPath('Startup'), [Environment]::GetFolderPath('CommonStartup'))) { if ($p -and (Test-Path $p)) { $cont += @(Get-ChildItem $p -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'desktop.ini' }).Count } }
Item 'inicializacao' 'Programas abrindo com o Windows' "$cont" $(if ($cont -gt 12) { 'atencao' } else { 'ok' }) $(if ($cont -gt 12) { 'Muitos programas deixam o PC lento para ligar' } else { 'Quantidade boa' }) 'inicializacao'

$tmp = (Get-ChildItem $env:TEMP -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
$gb = [math]::Round($tmp / 1GB, 1)
Item 'lixo' 'Arquivos temporários' "$gb GB" $(if ($gb -ge 5) { 'atencao' } else { 'ok' }) $(if ($gb -ge 1) { 'Dá para liberar espaço na Limpeza' } else { 'Pouco lixo acumulado' }) 'limpeza'

Fim @{ itens = @($itens) }
`;

const PESO = { ok: 0, atencao: 6, problema: 18 };

function nota(itens) {
  const n = 100 - itens.filter((i) => !i.ignorado).reduce((s, i) => s + (PESO[i.status] || 0), 0);
  return Math.max(0, Math.min(100, n));
}

function rotulo(n) {
  if (n >= 90) return 'Excelente';
  if (n >= 75) return 'Boa';
  if (n >= 55) return 'Precisa de atenção';
  return 'Crítica';
}

// Itens que a pessoa mandou ignorar (ex.: usa o PC sem antivírus de propósito) não contam na nota
function aplicarIgnorados(res, ignorados = []) {
  const itens = res.itens.map((i) => ({ ...i, ignorado: ignorados.includes(i.id) }));
  const n = nota(itens);
  return { ...res, itens, nota: n, rotulo: rotulo(n) };
}

async function verificar(aoProgresso, ignorados = []) {
  const r = await rodar(PS, { aoProgresso, tempoMax: 5 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha no check-up.' };
  const itens = [].concat(r.resultado.itens || []);
  return aplicarIgnorados({ ok: true, itens, quando: Date.now() }, ignorados);
}

module.exports = { verificar, aplicarIgnorados, nota, rotulo, PS };
