// Cópia dos drivers instalados (para guardar antes de formatar) e restauração depois.
const { rodar } = require('./powershell');

const PS_SALVAR = String.raw`
$d = Join-Path $Entrada.pasta ('Drivers do PC - ' + (Get-Date -Format 'dd-MM-yyyy HHmm'))
New-Item -ItemType Directory -Path $d -Force | Out-Null
Prog 'Copiando os drivers (pode levar alguns minutos)...'
$s = & pnputil.exe /export-driver * $d 2>&1 | Out-String
$n = @(Get-ChildItem -LiteralPath $d -Filter *.inf -Recurse -File -ErrorAction SilentlyContinue).Count
$b = (Get-ChildItem -LiteralPath $d -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
if ($n -gt 0) { Fim @{ ok = $true; pasta = $d; qtd = $n; bytes = [double]$b } } else { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue; Fim @{ ok = $false; erro = 'O Windows não conseguiu copiar os drivers para esta pasta.' } }
`;
const PS_RESTAURAR = String.raw`
$inf = @(Get-ChildItem -LiteralPath $Entrada.pasta -Filter *.inf -Recurse -File -ErrorAction SilentlyContinue)
if (-not $inf.Count) { Fim @{ ok = $false; erro = 'Esta pasta não tem drivers copiados.' }; return }
$i = 0; $bons = 0; $reiniciar = $false
foreach ($f in $inf) {
    $i++; Prog "Instalando driver $i de $($inf.Count)..."
    & pnputil.exe /add-driver $f.FullName /install 2>&1 | Out-Null
    if ($LASTEXITCODE -in 0, 259, 3010) { $bons++ }; if ($LASTEXITCODE -eq 3010) { $reiniciar = $true }
}
Fim @{ ok = ($bons -gt 0); qtd = $bons; total = $inf.Count; reiniciar = $reiniciar }
`;
async function salvar(pasta, aoProgresso) {
  const r = await rodar(PS_SALVAR, { entrada: { pasta }, aoProgresso, tempoMax: 60 * 60 * 1000 });
  return r.ok ? r.resultado : { ok: false, erro: r.erros || 'Falhou.' };
}
async function restaurar(pasta, aoProgresso) {
  const r = await rodar(PS_RESTAURAR, { entrada: { pasta }, aoProgresso, tempoMax: 2 * 60 * 60 * 1000 });
  return r.ok ? r.resultado : { ok: false, erro: r.erros || 'Falhou.' };
}
module.exports = { salvar, restaurar, PS_SALVAR, PS_RESTAURAR };
