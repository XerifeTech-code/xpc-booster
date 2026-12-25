// Avisos: disco quase cheio ou com sinais de falha. Roda enquanto o programa está aberto (ou perto do relógio).
const { rodar } = require('./powershell');

const PS = String.raw`
$l = @()
foreach ($v in (Get-Volume -ErrorAction SilentlyContinue | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' -and $_.Size -gt 5GB })) {
    $l += @{ letra = [string]$v.DriveLetter; livre = [double]$v.SizeRemaining; total = [double]$v.Size }
}
$d = @()
foreach ($p in (Get-PhysicalDisk -ErrorAction SilentlyContinue)) {
    $c = $null; try { $c = $p | Get-StorageReliabilityCounter -ErrorAction Stop } catch {}
    $d += @{ id = [string]$p.DeviceId; nome = [string]$p.FriendlyName; saude = [string]$p.HealthStatus; desgaste = [int]$c.Wear; erros = [double]$c.ReadErrorsUncorrected; temp = [int]$c.Temperature }
}
Fim @{ volumes = @($l); discos = @($d) }
`;

const gb = (b) => String(Math.round((b / 1073741824) * 10) / 10).replace('.', ',');
/** Transforma a leitura em avisos: { id, titulo, texto, tela } */
function avaliar(r) {
  const a = [];
  for (const d of [].concat(r.discos || [])) {
    if (d.saude && !['Healthy', 'Unknown', ''].includes(d.saude)) a.push({ id: `falha-${d.id}`, titulo: 'Disco com sinais de falha', texto: `O disco ${d.nome} está com problema. Faça uma cópia dos seus arquivos o quanto antes.`, tela: 'inicio' });
    else if (d.erros > 0) a.push({ id: `erros-${d.id}`, titulo: 'Disco com erros de leitura', texto: `O disco ${d.nome} já teve erros. Mantenha uma cópia dos seus arquivos.`, tela: 'inicio' });
    else if (d.desgaste >= 90) a.push({ id: `desgaste-${d.id}`, titulo: 'SSD perto do fim da vida', texto: `O SSD ${d.nome} já gastou ${d.desgaste}% da vida útil. Planeje a troca.`, tela: 'inicio' });
  }
  for (const v of [].concat(r.volumes || [])) {
    if (v.total > 0 && (v.livre / v.total < 0.08 || v.livre < 5 * 1073741824) && v.livre / v.total < 0.15) a.push({ id: `cheio-${v.letra}`, titulo: `Disco ${v.letra}: quase cheio`, texto: `Restam ${gb(v.livre)} GB livres. Abra o XPC Booster para liberar espaço.`, tela: 'arquivos' });
  }
  return a;
}
async function verificar() { const r = await rodar(PS, { tempoMax: 60000 }); return r.ok ? avaliar(r.resultado) : []; }

module.exports = { verificar, avaliar, PS };
