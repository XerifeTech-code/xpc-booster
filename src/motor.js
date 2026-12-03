// Motor de otimizações: aplica e desfaz itens do catálogo, com cópia de segurança valor a valor.
const fs = require('fs');
const path = require('path');
const { rodar, PASTA_DADOS } = require('./powershell');

const ARQ_BACKUP = path.join(PASTA_DADOS, 'backup.json');

const MOTOR_PS = String.raw`
$arqBk = $Entrada.arqBackup
$bk = [ordered]@{}
if (Test-Path -LiteralPath $arqBk) {
    $lido = Get-Content -LiteralPath $arqBk -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($r in $lido) { if ($r -and $r.id) { $bk[[string]$r.id] = $r } }
}
function Salvar-Backup {
    $pasta = Split-Path $arqBk
    if (-not (Test-Path $pasta)) { New-Item -ItemType Directory -Path $pasta -Force | Out-Null }
    ConvertTo-Json -InputObject @($bk.Values) -Depth 8 | Set-Content -LiteralPath $arqBk -Encoding UTF8
}
function Hex-Bytes([string]$h) { if (-not $h) { return [byte[]]@() }; [byte[]]($h -split '(..)' | Where-Object { $_ } | ForEach-Object { [Convert]::ToByte($_, 16) }) }
function Valor-Para($v, $t) {
    switch ($t) {
        'Binary' { return ,(Hex-Bytes $v) }
        'DWord'  { $n = [int64]$v; if ($n -gt 2147483647) { $n = $n - 4294967296 }; return [int32]$n }
        'QWord'  { return [int64]$v }
        'MultiString' { return ,([string[]]([string]$v -split [string][char]10)) }
        default  { return [string]$v }
    }
}
function Escrever-Reg($p, $n, $v, $t) {
    if (-not (Test-Path -LiteralPath $p)) { New-Item -Path $p -Force | Out-Null }
    $val = Valor-Para $v $t
    if ($n -eq '(default)') { Set-Item -LiteralPath $p -Value $val -Force }
    else { New-ItemProperty -LiteralPath $p -Name $n -Value $val -PropertyType $t -Force -ErrorAction Stop | Out-Null }
}
function DefReg($p, $n, $v, $t = 'DWord') {
    try {
        $real = if ($n -eq '(default)') { '' } else { $n }
        $existia = $false; $ant = $null; $tipoAnt = $null
        if (Test-Path -LiteralPath $p) {
            $k = Get-Item -LiteralPath $p
            if ($k.GetValueNames() -contains $real) {
                $existia = $true
                $tipoAnt = $k.GetValueKind($real).ToString()
                $ant = $k.GetValue($real, $null, 'DoNotExpandEnvironmentNames')
                if ($ant -is [byte[]]) { $ant = ([BitConverter]::ToString($ant) -replace '-', '') }
                elseif ($ant -is [array]) { $ant = ($ant -join [string][char]10) }
            }
        }
        if (-not ($script:atual.regs | Where-Object { $_.p -eq $p -and $_.n -eq $n })) {
            [void]$script:atual.regs.Add([ordered]@{ p = $p; n = $n; existia = $existia; valor = $ant; tipo = $tipoAnt })
        }
        Escrever-Reg $p $n $v $t
    } catch { [void]$script:erros.Add("$p\$n : $($_.Exception.Message)") }
}
$mapaStart = @{ Automatic = 2; Manual = 3; Disabled = 4 }
function DefSvc($n, $modo) {
    $chave = "HKLM:\SYSTEM\CurrentControlSet\Services\$n"
    if (-not (Test-Path -LiteralPath $chave)) { return }
    try {
        $ant = [int](Get-ItemProperty -LiteralPath $chave -Name Start -ErrorAction Stop).Start
        $novo = $mapaStart[$modo]
        # nunca afrouxa: se o serviço já está mais restrito (ex.: desativado e o alvo é manual), deixa como está
        if ($novo -le $ant) { return }
        [void]$script:atual.svcs.Add([ordered]@{ n = $n; start = $ant })
        try { Set-ItemProperty -LiteralPath $chave -Name Start -Value $novo -ErrorAction Stop }
        catch { $sc = @{ 2 = 'auto'; 3 = 'demand'; 4 = 'disabled' }[$novo]; & sc.exe config $n start= $sc | Out-Null; if ($LASTEXITCODE) { throw "sem permissão" } }
        if ($novo -eq 4) { Stop-Service -Name $n -Force -ErrorAction SilentlyContinue }
    } catch { [void]$script:erros.Add("serviço $n : $($_.Exception.Message)") }
}
# Tarefas agendadas: "\Caminho\Nome" exato ou "Nome*" em qualquer pasta. Só registra as que estavam ligadas.
function DefTarefa([string]$spec) {
    $ts = $null
    if ($spec.StartsWith('\')) {
        $i = $spec.LastIndexOf('\')
        $ts = Get-ScheduledTask -TaskPath $spec.Substring(0, $i + 1) -TaskName $spec.Substring($i + 1) -ErrorAction SilentlyContinue
    } else { $ts = Get-ScheduledTask -TaskName $spec -ErrorAction SilentlyContinue }
    foreach ($tk in @($ts)) {
        if (-not $tk -or [string]$tk.State -eq 'Disabled') { continue }
        try {
            Disable-ScheduledTask -TaskPath $tk.TaskPath -TaskName $tk.TaskName -ErrorAction Stop | Out-Null
            [void]$script:atual.tarefas.Add([ordered]@{ p = $tk.TaskPath; n = $tk.TaskName })
        } catch { [void]$script:erros.Add("tarefa $($tk.TaskName) : $($_.Exception.Message)") }
    }
}
# Programa que abre com o Windows: desliga do mesmo jeito que o Gerenciador de Tarefas (se existir)
function DefInicio([string]$nome) {
    $ap = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
    foreach ($f in @(@('HKCU', 'Software\Microsoft\Windows\CurrentVersion\Run', 'Run'), @('HKLM', 'Software\Microsoft\Windows\CurrentVersion\Run', 'Run'), @('HKLM', 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run', 'Run32'))) {
        $k = Get-Item -LiteralPath "$($f[0]):\$($f[1])" -ErrorAction SilentlyContinue
        if ($k -and ($k.GetValueNames() -contains $nome)) { DefReg "$($f[0]):\$ap\$($f[2])" $nome '030000000000000000000000' 'Binary' }
    }
}
function Guardar($k, $v) { $script:atual.extra[$k] = $v }
function Ler($k) { if ($script:registro -and $script:registro.extra) { return $script:registro.extra.$k } }

$resultados = New-Object System.Collections.ArrayList
$reiniciarExplorer = $false
$total = @($Entrada.itens).Count; $i = 0

foreach ($it in @($Entrada.itens)) {
    $i++
    $script:erros = New-Object System.Collections.ArrayList
    if ($Entrada.acao -eq 'aplicar') {
        Prog "($i/$total) $($it.nome)"
        if ($bk.Contains($it.id)) { [void]$resultados.Add(@{ id = $it.id; ok = $true; aviso = 'já estava aplicado' }); continue }
        $script:atual = [ordered]@{ id = $it.id; nome = $it.nome; quando = (Get-Date).ToString('s'); regs = New-Object System.Collections.ArrayList; svcs = New-Object System.Collections.ArrayList; tarefas = New-Object System.Collections.ArrayList; extra = @{} }
        foreach ($r in @($it.regs)) { if ($r) { DefReg $r[0] $r[1] $r[2] $r[3] } }
        foreach ($s in @($it.svcs)) { if ($s) { DefSvc $s[0] $s[1] } }
        foreach ($x in @($it.tarefas)) { if ($x) { DefTarefa $x } }
        foreach ($x in @($it.inicio)) { if ($x) { DefInicio $x } }
        if ($it.aplicar) { try { & ([scriptblock]::Create($it.aplicar)) } catch { [void]$script:erros.Add($_.Exception.Message) } }
        $bk[$it.id] = $script:atual
        Salvar-Backup
    } else {
        Prog "($i/$total) Desfazendo: $($it.nome)"
        if (-not $bk.Contains($it.id)) { [void]$resultados.Add(@{ id = $it.id; ok = $true; aviso = 'não estava aplicado' }); continue }
        $script:registro = $bk[$it.id]
        if ($it.desfazer) { try { & ([scriptblock]::Create($it.desfazer)) } catch { [void]$script:erros.Add($_.Exception.Message) } }
        foreach ($r in @($script:registro.regs)) {
            if (-not $r) { continue }
            try {
                if ($r.existia) { Escrever-Reg $r.p $r.n $r.valor $r.tipo }
                elseif ($r.n -eq '(default)') { }
                else { Remove-ItemProperty -LiteralPath $r.p -Name $r.n -ErrorAction SilentlyContinue }
            } catch { [void]$script:erros.Add("$($r.p)\$($r.n) : $($_.Exception.Message)") }
        }
        foreach ($s in @($script:registro.svcs)) {
            if (-not $s) { continue }
            try {
                Set-ItemProperty -LiteralPath "HKLM:\SYSTEM\CurrentControlSet\Services\$($s.n)" -Name Start -Value ([int]$s.start) -ErrorAction Stop
                if ([int]$s.start -eq 2) { Start-Service -Name $s.n -ErrorAction SilentlyContinue }
            } catch { [void]$script:erros.Add("serviço $($s.n) : $($_.Exception.Message)") }
        }
        foreach ($x in @($script:registro.tarefas)) {
            if (-not $x) { continue }
            try { Enable-ScheduledTask -TaskPath $x.p -TaskName $x.n -ErrorAction Stop | Out-Null } catch { [void]$script:erros.Add("tarefa $($x.n) : $($_.Exception.Message)") }
        }
        $bk.Remove($it.id)
        Salvar-Backup
    }
    if ($it.explorer) { $reiniciarExplorer = $true }
    [void]$resultados.Add(@{ id = $it.id; ok = ($script:erros.Count -eq 0); erros = @($script:erros) })
}

if ($reiniciarExplorer) {
    Prog 'Reiniciando o Explorador do Windows...'
    Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
}
Fim @{ resultados = @($resultados) }
`;

function lerBackup() {
  try {
    let t = fs.readFileSync(ARQ_BACKUP, 'utf8').replace(/^﻿/, '');
    const d = JSON.parse(t);
    return Array.isArray(d) ? d : (d ? [d] : []);
  } catch (_) { return []; }
}

function aplicados() {
  return lerBackup().filter((r) => r && r.id).map((r) => ({ id: r.id, quando: r.quando }));
}

// Descobre quais itens já estão valendo no Windows (mesmo que outro programa tenha feito)
const PS_CONFERIR = String.raw`
$sim = New-Object System.Collections.ArrayList
$mapa = @{ Automatic = 2; Manual = 3; Disabled = 4 }
foreach ($it in @($Entrada)) {
    $ok = $true
    foreach ($r in @($it.regs)) {
        if (-not $r) { continue }
        $k = Get-Item -LiteralPath $r[0] -ErrorAction SilentlyContinue
        if (-not $k -or -not ($k.GetValueNames() -contains $r[1])) { $ok = $false; break }
        $v = $k.GetValue($r[1], $null, 'DoNotExpandEnvironmentNames')
        if ($r[3] -eq 'Binary') { $v = ([BitConverter]::ToString($v) -replace '-', '') }
        elseif ($r[3] -eq 'DWord') { $v = [uint32]([BitConverter]::ToUInt32([BitConverter]::GetBytes([int32]$v), 0)); if ([uint32]$r[2] -ne $v) { $ok = $false; break } else { continue } }
        if ([string]$v -ne [string]$r[2]) { $ok = $false; break }
    }
    if ($ok) {
        foreach ($s in @($it.svcs)) {
            if (-not $s) { continue }
            $st = (Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Services\$($s[0])" -Name Start -ErrorAction SilentlyContinue).Start
            if ($st -ne $null -and [int]$st -lt $mapa[$s[1]]) { $ok = $false; break }
        }
    }
    if ($ok -and $it.chave) { $ok = Test-Path -LiteralPath $it.chave }
    if ($ok) { [void]$sim.Add($it.id) }
}
Fim @{ ids = @($sim) }
`;

async function conferirSistema(itens) {
  // só dá para conferir itens que se resumem a registro/serviços (ou a uma chave conhecida)
  const chaves = { menu_classico: 'HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32' };
  const lista = itens.filter((i) => (!i.aplicar && !(i.tarefas && i.tarefas.length) && !(i.inicio && i.inicio.length) && ((i.regs && i.regs.length) || (i.svcs && i.svcs.length))) || chaves[i.id])
    .map((i) => ({ id: i.id, regs: i.regs || [], svcs: i.svcs || [], chave: chaves[i.id] || null }));
  const r = await rodar(PS_CONFERIR, { entrada: lista, tempoMax: 60000 });
  return r.ok ? [].concat(r.resultado.ids || []) : [];
}

function preparar(item) {
  return {
    id: item.id, nome: item.nome, regs: item.regs || [], svcs: item.svcs || [], tarefas: item.tarefas || [], inicio: item.inicio || [],
    aplicar: item.aplicar || '', desfazer: item.desfazer || '', explorer: !!item.explorer,
  };
}

async function executar(acao, itens, aoProgresso, arqBackup = ARQ_BACKUP) {
  const r = await rodar(MOTOR_PS, { aoProgresso, entrada: { acao, arqBackup, itens: itens.map(preparar) } });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha ao executar.', resultados: [] };
  return { ok: true, resultados: [].concat(r.resultado.resultados || []) };
}

module.exports = { executar, aplicados, conferirSistema, lerBackup, ARQ_BACKUP, MOTOR_PS, PS_CONFERIR };
