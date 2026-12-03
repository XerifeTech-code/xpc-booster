// Programas que abrem junto com o Windows: lista e liga/desliga (do mesmo jeito que o Gerenciador de Tarefas).
const { rodar } = require('./powershell');

const BASE = String.raw`
$ap = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
$fontes = @(
    @{ raiz = 'HKCU'; run = 'Software\Microsoft\Windows\CurrentVersion\Run'; aprov = "$ap\Run"; onde = 'Usuário' },
    @{ raiz = 'HKLM'; run = 'Software\Microsoft\Windows\CurrentVersion\Run'; aprov = "$ap\Run"; onde = 'Todos os usuários' },
    @{ raiz = 'HKLM'; run = 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; aprov = "$ap\Run32"; onde = 'Todos os usuários' }
)
$pastas = @(
    @{ raiz = 'HKCU'; pasta = [Environment]::GetFolderPath('Startup'); aprov = "$ap\StartupFolder"; onde = 'Pasta Inicializar' },
    @{ raiz = 'HKLM'; pasta = [Environment]::GetFolderPath('CommonStartup'); aprov = "$ap\StartupFolder"; onde = 'Pasta Inicializar (todos)' }
)
function Ligado($raiz, $aprov, $nome) {
    $v = (Get-ItemProperty -LiteralPath "$($raiz):\$aprov" -Name $nome -ErrorAction SilentlyContinue).$nome
    if ($v -is [byte[]] -and $v.Length -gt 0) { return (($v[0] -band 1) -eq 0) }
    return $true
}
`;

const PS_LISTAR = BASE + String.raw`
$l = New-Object System.Collections.ArrayList
foreach ($f in $fontes) {
    $k = Get-Item -LiteralPath "$($f.raiz):\$($f.run)" -ErrorAction SilentlyContinue
    if (-not $k) { continue }
    foreach ($n in $k.GetValueNames()) {
        if (-not $n) { continue }
        [void]$l.Add(@{ nome = $n; comando = [string]$k.GetValue($n); onde = $f.onde; raiz = $f.raiz; aprov = $f.aprov; ligado = (Ligado $f.raiz $f.aprov $n) })
    }
}
foreach ($p in $pastas) {
    if (-not $p.pasta -or -not (Test-Path -LiteralPath $p.pasta)) { continue }
    foreach ($a in (Get-ChildItem -LiteralPath $p.pasta -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'desktop.ini' })) {
        [void]$l.Add(@{ nome = $a.Name; comando = $a.FullName; onde = $p.onde; raiz = $p.raiz; aprov = $p.aprov; ligado = (Ligado $p.raiz $p.aprov $a.Name) })
    }
}
Fim @{ itens = @($l) }
`;

const PS_ALTERAR = BASE + String.raw`
$chave = "$($Entrada.raiz):\$($Entrada.aprov)"
if (-not (Test-Path -LiteralPath $chave)) { New-Item -Path $chave -Force | Out-Null }
$b = [byte[]](0,0,0,0,0,0,0,0,0,0,0,0)
if ($Entrada.ligar) { $b[0] = 2 } else { $b[0] = 3; [BitConverter]::GetBytes((Get-Date).ToFileTime()).CopyTo($b, 4) }
New-ItemProperty -LiteralPath $chave -Name $Entrada.nome -Value $b -PropertyType Binary -Force | Out-Null
Fim @{ ok = $true }
`;

async function listar() {
  const r = await rodar(PS_LISTAR, { tempoMax: 60000 });
  return r.ok ? [].concat(r.resultado.itens || []) : [];
}

async function alterar(item, ligar) {
  const r = await rodar(PS_ALTERAR, { entrada: { raiz: item.raiz, aprov: item.aprov, nome: item.nome, ligar: !!ligar }, tempoMax: 30000 });
  return { ok: r.ok };
}

module.exports = { listar, alterar, PS_LISTAR, PS_ALTERAR };
