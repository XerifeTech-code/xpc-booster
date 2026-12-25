// Turbo automático: percebe quando um jogo da lista abre e quando fecha.
const { continuo } = require('./powershell');

const PS = String.raw`
$nomes = @($Entrada.exes | ForEach-Object { [IO.Path]::GetFileNameWithoutExtension($_) } | Select-Object -Unique)
$ant = ''; $fora = 0
while (Continua) {
    $achou = ''
    foreach ($n in $nomes) { $ps = [Diagnostics.Process]::GetProcessesByName($n); $tem = $ps.Length -gt 0; foreach ($p in $ps) { $p.Dispose() }; if ($tem) { $achou = $n; break } }
    if ($achou) { $fora = 0; if ($achou -ne $ant) { $ant = $achou; Manda @{ jogo = $achou } } }
    elseif ($ant) { $fora++; if ($fora -ge 3) { $ant = ''; $fora = 0; Manda @{ jogo = '' } } }   # espera ~12 s: alguns jogos fecham e abrem de novo
    Start-Sleep -Seconds 4
}
`;

let atual = null;
function iniciar(exes, aoMudar) {
  parar();
  if (!exes || !exes.length) return false;
  const este = continuo(PS, { entrada: { exes }, aoDado: (d) => aoMudar(d.jogo || null), aoFim: () => { if (atual === este) atual = null; } });
  atual = este;
  return true;
}
function parar() { if (atual) { atual.parar(); atual = null; } }
module.exports = { iniciar, parar, ligado: () => !!atual, PS };
