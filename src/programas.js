// Programas instalados: desinstalar com limpeza de sobras e atualizar pelo gerenciador de pacotes do Windows (winget).
const { rodar } = require('./powershell');

const PS_LISTAR = String.raw`
$chaves = @(
    @{ r = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall'; e = 'Todos os usuários' },
    @{ r = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall'; e = 'Todos os usuários (32 bits)' },
    @{ r = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall'; e = 'Só este usuário' }
)
$l = New-Object System.Collections.ArrayList
foreach ($c in $chaves) {
    foreach ($k in (Get-ChildItem $c.r -ErrorAction SilentlyContinue)) {
        $p = Get-ItemProperty $k.PSPath -ErrorAction SilentlyContinue
        if (-not $p.DisplayName -or -not $p.UninstallString -or $p.SystemComponent -eq 1 -or $p.ParentKeyName -or $p.ReleaseType -match 'Update|Hotfix') { continue }
        $data = ''; if ($p.InstallDate -match '^\d{8}$') { $data = $p.InstallDate.Substring(6, 2) + '/' + $p.InstallDate.Substring(4, 2) + '/' + $p.InstallDate.Substring(0, 4) }
        [void]$l.Add(@{
            chave = ($k.PSPath -replace '^Microsoft\.PowerShell\.Core\\Registry::HKEY_LOCAL_MACHINE', 'HKLM:' -replace '^Microsoft\.PowerShell\.Core\\Registry::HKEY_CURRENT_USER', 'HKCU:')
            nome = [string]$p.DisplayName; editora = [string]$p.Publisher; versao = [string]$p.DisplayVersion
            mb = if ($p.EstimatedSize) { [math]::Round($p.EstimatedSize / 1024) } else { 0 }
            data = $data; pasta = [string]$p.InstallLocation; icone = [string]$p.DisplayIcon
            desinstalar = [string]$p.UninstallString; silencioso = [string]$p.QuietUninstallString
        })
    }
}
Fim @{ programas = @($l | Sort-Object { $_.nome }) }
`;

// Roda o desinstalador do próprio programa e espera ele sumir da lista (até 15 min)
const PS_DESINSTALAR = String.raw`
$cmd = [string]$Entrada.desinstalar
Prog "Abrindo o desinstalador de $($Entrada.nome)..."
if ($cmd -match '^\s*"?([^"]*msiexec\.exe)"?\s*(.*)$' -or $cmd -match '^\s*MsiExec') {
    $argMsi = ($cmd -replace '(?i)^.*msiexec(\.exe)?"?\s*', '') -replace '(?i)/I\s*\{', '/X{'
    $p = Start-Process msiexec.exe -ArgumentList $argMsi -PassThru
} else {
    if ($cmd -match '^\s*"([^"]+)"\s*(.*)$') { $exe = $Matches[1]; $arg = $Matches[2] }
    elseif ($cmd -match '^\s*(\S+\.exe)\s*(.*)$') { $exe = $Matches[1]; $arg = $Matches[2] }
    else { $exe = $cmd; $arg = '' }
    if ($arg) { $p = Start-Process -FilePath $exe -ArgumentList $arg -PassThru } else { $p = Start-Process -FilePath $exe -PassThru }
}
Prog 'Siga as instruções do desinstalador. O XPC Booster espera ele terminar...'
$fim = (Get-Date).AddMinutes(15)
while ((Get-Date) -lt $fim) {
    Start-Sleep -Seconds 2
    if (-not (Test-Path -LiteralPath $Entrada.chave)) { break }
    if ($p.HasExited -and -not (Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(un|Au_|unins|setup|msiexec)' -and $_.StartTime -gt $p.StartTime })) { Start-Sleep -Seconds 3; break }
}
$removido = -not (Test-Path -LiteralPath $Entrada.chave)
# procura sobras: pastas com o nome do programa ou da editora
Prog 'Procurando sobras...'
$nomes = @()
$limpo = ($Entrada.nome -replace '\s*[\(\[].*$', '' -replace '\s+v?\d+(\.\d+)*.*$', '').Trim()
if ($limpo.Length -ge 3) { $nomes += $limpo }
$sobras = @()
$raizes = @($env:ProgramFiles, [Environment]::GetFolderPath('ProgramFilesX86'), $env:ProgramData, $env:APPDATA, $env:LOCALAPPDATA, (Join-Path $env:LOCALAPPDATA 'Programs'))
if ($Entrada.pasta -and (Test-Path -LiteralPath $Entrada.pasta)) { $sobras += $Entrada.pasta }
foreach ($r in $raizes) {
    foreach ($n in $nomes) {
        $c = Join-Path $r $n
        if (Test-Path -LiteralPath $c) { $sobras += $c }
        if ($Entrada.editora -and $Entrada.editora.Length -ge 3) {
            $ed = ($Entrada.editora -replace ',?\s*(Inc|LLC|Ltd|Corporation|Corp|GmbH|S\.A\.|Ltda)\.?$', '').Trim()
            $c2 = Join-Path (Join-Path $r $ed) $n
            if (Test-Path -LiteralPath $c2) { $sobras += $c2 }
        }
    }
}
$reg = @()
foreach ($n in $nomes) {
    foreach ($b in 'HKCU:\Software', 'HKLM:\SOFTWARE', 'HKLM:\SOFTWARE\WOW6432Node') {
        $c = Join-Path $b $n; if (Test-Path -LiteralPath $c) { $reg += $c }
    }
}
$det = @($sobras | Select-Object -Unique | ForEach-Object {
    $mb = [math]::Round(((Get-ChildItem -LiteralPath $_ -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum) / 1MB, 1)
    @{ caminho = $_; mb = $mb; tipo = 'pasta' }
}) + @($reg | Select-Object -Unique | ForEach-Object { @{ caminho = $_; mb = 0; tipo = 'registro' } })
Fim @{ removido = $removido; sobras = @($det) }
`;

const PS_APAGAR_SOBRAS = String.raw`
Add-Type -AssemblyName Microsoft.VisualBasic
$proibidas = @($env:ProgramFiles, [Environment]::GetFolderPath('ProgramFilesX86'), $env:ProgramData, $env:APPDATA, $env:LOCALAPPDATA, $env:SystemRoot, [Environment]::GetFolderPath('UserProfile'), 'HKCU:\Software', 'HKLM:\SOFTWARE', 'HKLM:\SOFTWARE\WOW6432Node') | ForEach-Object { $_.TrimEnd('\') }
$ok = 0
foreach ($s in @($Entrada.sobras)) {
    $c = [string]$s.caminho
    if (-not $c -or ($proibidas -contains $c.TrimEnd('\')) -or $c -match '\\(Windows|System32|Microsoft)(\\|$)') { continue }
    try {
        if ($s.tipo -eq 'registro') { if ($c -match '^HK(CU|LM):\\SOFTWARE\\(WOW6432Node\\)?[^\\]+$') { Remove-Item -LiteralPath $c -Recurse -Force -ErrorAction Stop; $ok++ } }
        else { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($c, 'OnlyErrorDialogs', 'SendToRecycleBin'); $ok++ }
    } catch {}
}
Fim @{ ok = $ok }
`;

// ───────── atualizar programas (winget)
const PS_WINGET_LISTA = String.raw`
$wg = (Get-Command winget.exe -ErrorAction SilentlyContinue).Source
if (-not $wg) { $c = Get-ChildItem "$env:ProgramFiles\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe\winget.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($c) { $wg = $c.FullName } }
if (-not $wg) { Fim @{ ok = $false; erro = 'O "Instalador de Aplicativo" do Windows não está instalado neste PC. Instale pela Microsoft Store e tente de novo.' }; return }
Prog 'Verificando atualizações dos programas...'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$saida = & $wg upgrade --include-unknown --accept-source-agreements --disable-interactivity 2>$null | Out-String
$linhas = $saida -split "\r?\n" | ForEach-Object { ($_ -split "\r")[-1] }
$cab = ($linhas | Select-String -Pattern '^\S.*\s{2,}\S.*\s{2,}\S' | Select-Object -First 1)
$l = New-Object System.Collections.ArrayList
if ($cab) {
    $h = $cab.Line; $i = [array]::IndexOf($linhas, $h)
    # posições das colunas: Nome | ID | Versão | Disponível | Origem
    $pos = @([regex]::Matches($h, '(?<=\s)\S') | Where-Object { $h[$_.Index - 2] -eq ' ' } | ForEach-Object { $_.Index })
    if ($pos.Count -ge 3) {
        foreach ($ln in $linhas[($i + 2)..($linhas.Count - 1)]) {
            if ($ln.Length -le $pos[2] -or $ln -match '^\d+ (atualiza|upgrade|pacote|package)' -or $ln -match '^-+$') { continue }
            $nome = $ln.Substring(0, $pos[0]).Trim(); $id = $ln.Substring($pos[0], $pos[1] - $pos[0]).Trim()
            $ver = $ln.Substring($pos[1], $pos[2] - $pos[1]).Trim()
            $nova = if ($pos.Count -ge 4 -and $ln.Length -gt $pos[3]) { $ln.Substring($pos[2], $pos[3] - $pos[2]).Trim() } else { $ln.Substring($pos[2]).Trim() }
            if ($id -and $id -notmatch '\s' -and $nova) { [void]$l.Add(@{ nome = $nome; id = $id; versao = $ver; nova = $nova }) }
        }
    }
}
Fim @{ ok = $true; programas = @($l) }
`;

const PS_WINGET_ATUALIZAR = String.raw`
$wg = (Get-Command winget.exe -ErrorAction SilentlyContinue).Source
if (-not $wg) { $c = Get-ChildItem "$env:ProgramFiles\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe\winget.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($c) { $wg = $c.FullName } }
$res = New-Object System.Collections.ArrayList
$n = 0
foreach ($id in @($Entrada.ids)) {
    $n++
    Prog "($n/$(@($Entrada.ids).Count)) Atualizando $id..."
    & $wg upgrade --id $id --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity 2>&1 | Out-Null
    [void]$res.Add(@{ id = $id; ok = ($LASTEXITCODE -eq 0); codigo = $LASTEXITCODE })
}
Fim @{ resultados = @($res) }
`;

async function listar() {
  const r = await rodar(PS_LISTAR, { tempoMax: 60000 });
  return r.ok ? [].concat(r.resultado.programas || []) : [];
}
async function desinstalar(p, aoProgresso) {
  const r = await rodar(PS_DESINSTALAR, { entrada: p, aoProgresso, tempoMax: 20 * 60 * 1000 });
  return r.ok ? { ok: true, removido: !!r.resultado.removido, sobras: [].concat(r.resultado.sobras || []) } : { ok: false, erro: r.erros };
}
async function apagarSobras(sobras) {
  const r = await rodar(PS_APAGAR_SOBRAS, { entrada: { sobras }, tempoMax: 5 * 60 * 1000 });
  return r.ok ? { ok: true, apagadas: r.resultado.ok } : { ok: false };
}
async function atualizacoes(aoProgresso) {
  const r = await rodar(PS_WINGET_LISTA, { aoProgresso, tempoMax: 5 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha ao verificar.' };
  return { ok: !!r.resultado.ok, erro: r.resultado.erro, programas: [].concat(r.resultado.programas || []) };
}
async function atualizar(ids, aoProgresso) {
  const validos = ids.filter((i) => /^[\w.\-+]+$/.test(i));
  const r = await rodar(PS_WINGET_ATUALIZAR, { entrada: { ids: validos }, aoProgresso, tempoMax: 2 * 60 * 60 * 1000 });
  return r.ok ? { ok: true, resultados: [].concat(r.resultado.resultados || []) } : { ok: false, erro: r.erros };
}

module.exports = { listar, desinstalar, apagarSobras, atualizacoes, atualizar, PS_LISTAR, PS_DESINSTALAR, PS_APAGAR_SOBRAS, PS_WINGET_LISTA, PS_WINGET_ATUALIZAR };
