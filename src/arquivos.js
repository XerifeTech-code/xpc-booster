// Arquivos: grandes, duplicados e downloads velhos. Tudo vai para a LIXEIRA (dá para recuperar).
const { rodar } = require('./powershell');

// Pastas do usuário analisadas (nunca Windows/Arquivos de Programas)
const BASE = String.raw`
function Pastas {
    $l = @()
    foreach ($k in 'Desktop', 'MyDocuments', 'MyVideos', 'MyPictures', 'MyMusic') { $p = [Environment]::GetFolderPath($k); if ($p -and (Test-Path $p)) { $l += $p } }
    $dl = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path
    if ($dl -and (Test-Path $dl)) { $l += $dl }
    foreach ($x in @($Entrada.extras)) { if ($x -and (Test-Path -LiteralPath $x)) { $l += $x } }
    $l | Select-Object -Unique
}
function Arquivos($min) {
    foreach ($p in (Pastas)) {
        Get-ChildItem -LiteralPath $p -Recurse -File -Force -ErrorAction SilentlyContinue |
            Where-Object { $_.Length -ge $min -and $_.FullName -notmatch '\\(AppData|node_modules|\.git|Windows|Program Files|Program Files \(x86\)|ProgramData|\$Recycle\.Bin|System Volume Information)\\' -and -not ($_.Attributes -band [IO.FileAttributes]::System) }
    }
}
`;

const PS_GRANDES = BASE + String.raw`
Prog 'Procurando arquivos grandes...'
$l = @(Arquivos ([int64]$Entrada.minMB * 1MB) | Sort-Object Length -Descending | Select-Object -First 60 | ForEach-Object {
    @{ caminho = $_.FullName; nome = $_.Name; bytes = $_.Length; data = $_.LastWriteTime.ToString('dd/MM/yyyy') }
})
Fim @{ arquivos = $l }
`;

const PS_DUPLICADOS = BASE + String.raw`
Prog 'Agrupando arquivos pelo tamanho...'
$grupos = Arquivos (1MB) | Group-Object Length | Where-Object { $_.Count -gt 1 }
$res = New-Object System.Collections.ArrayList
$md5 = [Security.Cryptography.MD5]::Create()
$n = 0; $total = @($grupos).Count
foreach ($g in $grupos) {
    $n++; if ($n % 20 -eq 0) { Prog "Comparando conteúdo ($n de $total)..." }
    # 1ª passada: só 64 KB do começo e do fim (rápido); 2ª: arquivo inteiro só para quem bateu
    $parcial = @{}
    foreach ($f in $g.Group) {
        try {
            $s = [IO.File]::OpenRead($f.FullName); $buf = New-Object byte[] 131072
            $lidos = $s.Read($buf, 0, 65536)
            if ($s.Length -gt 131072) { [void]$s.Seek(-65536, 'End') }
            $lidos += $s.Read($buf, $lidos, 65536); $s.Close()
            $h = [BitConverter]::ToString($md5.ComputeHash($buf, 0, $lidos))
        } catch { continue }
        if (-not $parcial[$h]) { $parcial[$h] = @() }
        $parcial[$h] += $f
    }
    $porHash = @{}
    foreach ($ph in $parcial.Keys) {
        if (@($parcial[$ph]).Count -lt 2) { continue }
        foreach ($f in $parcial[$ph]) {
            try { $s = [IO.File]::OpenRead($f.FullName); $h = [BitConverter]::ToString($md5.ComputeHash($s)); $s.Close() } catch { continue }
            if (-not $porHash[$h]) { $porHash[$h] = @() }
            $porHash[$h] += $f
        }
    }
    foreach ($h in $porHash.Keys) {
        $fs = @($porHash[$h] | Sort-Object LastWriteTime)
        if ($fs.Count -gt 1) {
            [void]$res.Add(@{ bytes = $fs[0].Length; copias = @($fs | ForEach-Object { @{ caminho = $_.FullName; data = $_.LastWriteTime.ToString('dd/MM/yyyy HH:mm') } }) })
        }
    }
    if ($res.Count -ge 200) { break }
}
Fim @{ grupos = @($res | Sort-Object { $_.bytes * (@($_.copias).Count - 1) } -Descending) }
`;

const PS_DOWNLOADS = String.raw`
$dl = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path
$limite = (Get-Date).AddDays(-[int]$Entrada.dias)
$l = @()
if ($dl -and (Test-Path $dl)) {
    $l = @(Get-ChildItem -LiteralPath $dl -File -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Extension -match '^\.(exe|msi|msix|msixbundle|appx|zip|rar|7z|iso|img|apk|tar|gz|cab)$' -and $_.LastWriteTime -lt $limite } |
        Sort-Object Length -Descending | ForEach-Object { @{ caminho = $_.FullName; nome = $_.Name; bytes = $_.Length; data = $_.LastWriteTime.ToString('dd/MM/yyyy') } })
}
Fim @{ pasta = $dl; arquivos = $l }
`;

// Manda para a Lixeira (recuperável). Só aceita caminhos dentro das pastas do usuário.
const PS_LIXEIRA = String.raw`
Add-Type -AssemblyName Microsoft.VisualBasic
$perfil = [Environment]::GetFolderPath('UserProfile')
$permitidas = @($perfil) + @($Entrada.extras | Where-Object { $_ })
$ok = 0; $bytes = [int64]0; $falhas = @()
foreach ($c in @($Entrada.caminhos)) {
    if (-not $c -or -not (Test-Path -LiteralPath $c -PathType Leaf)) { continue }
    $dentro = $false; foreach ($p in $permitidas) { if ($c.StartsWith($p.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { $dentro = $true } }
    if (-not $dentro -or $c -match '\\(AppData|Windows|Program Files|Program Files \(x86\)|ProgramData)\\') { $falhas += $c; continue }
    try {
        $tam = (Get-Item -LiteralPath $c -Force).Length
        [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($c, 'OnlyErrorDialogs', 'SendToRecycleBin')
        $ok++; $bytes += $tam
    } catch { $falhas += $c }
}
Fim @{ ok = $ok; bytes = $bytes; falhas = @($falhas) }
`;

async function grandes(minMB = 200, extras = [], aoProgresso) {
  const r = await rodar(PS_GRANDES, { entrada: { minMB, extras }, aoProgresso, tempoMax: 10 * 60 * 1000 });
  return r.ok ? { ok: true, arquivos: [].concat(r.resultado.arquivos || []) } : { ok: false, erro: r.erros };
}
async function duplicados(extras = [], aoProgresso) {
  const r = await rodar(PS_DUPLICADOS, { entrada: { extras }, aoProgresso, tempoMax: 30 * 60 * 1000 });
  return r.ok ? { ok: true, grupos: [].concat(r.resultado.grupos || []).map((g) => ({ ...g, copias: [].concat(g.copias) })) } : { ok: false, erro: r.erros };
}
async function downloadsVelhos(dias = 30) {
  const r = await rodar(PS_DOWNLOADS, { entrada: { dias }, tempoMax: 120000 });
  return r.ok ? { ok: true, pasta: r.resultado.pasta, arquivos: [].concat(r.resultado.arquivos || []) } : { ok: false, erro: r.erros };
}
async function paraLixeira(caminhos, extras = []) {
  const r = await rodar(PS_LIXEIRA, { entrada: { caminhos, extras }, tempoMax: 10 * 60 * 1000 });
  return r.ok ? { ok: true, ...r.resultado, falhas: [].concat(r.resultado.falhas || []) } : { ok: false, erro: r.erros };
}

module.exports = { grandes, duplicados, downloadsVelhos, paraLixeira, PS_GRANDES, PS_DUPLICADOS, PS_DOWNLOADS, PS_LIXEIRA };
