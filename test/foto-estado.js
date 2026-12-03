// Tira uma "foto" de todos os valores que o catálogo mexe (registro, serviços, plano de energia, adaptadores).
// Uso: node test/foto-estado.js saida.json   |   node test/foto-estado.js --comparar a.json b.json
const fs = require('fs');
const { ITENS } = require('../src/catalogo');
const { rodar } = require('../src/powershell');

if (process.argv[2] === '--comparar') {
  const a = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  const b = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
  const dif = Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  for (const k of dif) console.log(`${k}: ${JSON.stringify(a[k])} -> ${JSON.stringify(b[k])}`);
  console.log(dif.length ? `${dif.length} diferenças` : 'IGUAL: nenhuma diferença');
  process.exit(0);
}

const regs = ITENS.flatMap((i) => i.regs || []).map((r) => [r[0], r[1]]);
regs.push(['HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32', '(default)']);
for (const n of ['TargetReleaseVersion', 'ProductVersion', 'TargetReleaseVersionInfo']) regs.push(['HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate', n]);
const svcs = [...new Set(ITENS.flatMap((i) => i.svcs || []).map((s) => s[0]))];

rodar(String.raw`
$o = [ordered]@{}
foreach ($r in $Entrada.regs) {
    $k = Get-Item -LiteralPath $r[0] -ErrorAction SilentlyContinue
    $n = if ($r[1] -eq '(default)') { '' } else { $r[1] }
    $v = '<sem>'
    if ($k -and ($k.GetValueNames() -contains $n)) { $v = $k.GetValue($n, $null, 'DoNotExpandEnvironmentNames'); if ($v -is [byte[]]) { $v = [BitConverter]::ToString($v) } else { $v = [string]$v } }
    $o["$($r[0])\$($r[1])"] = $v
}
foreach ($s in $Entrada.svcs) { $o["svc:$s"] = [string](Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Services\$s" -Name Start -ErrorAction SilentlyContinue).Start }
$o['plano'] = (powercfg /getactivescheme | Out-String).Trim()
$o['planos'] = ((powercfg /list | Out-String) -split "\r?\n" | Where-Object { $_ -match 'GUID' } | ForEach-Object { $_.Trim() }) -join ' | '
foreach ($a in (Get-NetAdapter -Physical -ErrorAction SilentlyContinue)) { $o["rede:$($a.Name)"] = [string](Get-NetAdapterPowerManagement -Name $a.Name -ErrorAction SilentlyContinue).AllowComputerToTurnOffDevice }
Fim $o`, { entrada: { regs, svcs } }).then((r) => {
  if (!r.ok) { console.error(r.erros); process.exit(1); }
  fs.writeFileSync(process.argv[2], JSON.stringify(r.resultado, null, 1));
  console.log('foto salva:', Object.keys(r.resultado).length, 'valores');
});
