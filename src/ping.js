// Teste de conexão para jogos: ping, oscilação (jitter) e perda de pacotes.
const net = require('net');
const { rodar } = require('./powershell');

const PS_ICMP = String.raw`
$gw = (Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object { $_.RouteMetric + $_.InterfaceMetric } | Select-Object -First 1)
$wifi = $false
if ($gw) { $ad = Get-NetAdapter -InterfaceIndex $gw.InterfaceIndex -ErrorAction SilentlyContinue; $wifi = ([string]$ad.PhysicalMediaType -match '802\.11|Wireless') }
$alvos = @()
if ($gw) { $alvos += ,@('roteador', $gw.NextHop) }
$alvos += ,@('internet', '1.1.1.1')
$p = New-Object System.Net.NetworkInformation.Ping
$res = @()
foreach ($a in $alvos) {
    Prog $(if ($a[0] -eq 'roteador') { 'Testando o seu roteador...' } else { 'Testando a sua internet...' })
    $t = @()
    for ($i = 0; $i -lt 30; $i++) { try { $r = $p.Send($a[1], 1000); $t += $(if ($r.Status -eq 'Success') { [int]$r.RoundtripTime } else { -1 }) } catch { $t += -1 }; Start-Sleep -Milliseconds 80 }
    $res += @{ id = $a[0]; tempos = $t }
}
Fim @{ wifi = $wifi; res = @($res) }
`;

// Regiões de nuvem onde muitos jogos hospedam as partidas (mede a abertura da conexão)
const REGIOES = [
  ['br', 'Brasil (São Paulo)', 'dynamodb.sa-east-1.amazonaws.com'],
  ['eua', 'Estados Unidos (Virgínia)', 'dynamodb.us-east-1.amazonaws.com'],
  ['eu', 'Europa (Frankfurt)', 'dynamodb.eu-central-1.amazonaws.com'],
];

function conectar(ip, ms = 2000) {
  return new Promise((ok) => {
    const t0 = process.hrtime.bigint();
    const s = net.connect({ host: ip, port: 443 });
    let feito = false;
    const fim = (v) => { if (feito) return; feito = true; s.destroy(); ok(v); };
    s.setTimeout(ms, () => fim(-1));
    s.once('connect', () => fim(Number(process.hrtime.bigint() - t0) / 1e6));
    s.once('error', () => fim(-1));
  });
}

/** Resume uma lista de tempos (-1 = perdido) */
function resumir(tempos) {
  const bons = tempos.filter((t) => t >= 0);
  const perda = tempos.length ? Math.round(((tempos.length - bons.length) / tempos.length) * 100) : 100;
  if (!bons.length) return { ping: null, oscila: null, perda };
  const ord = [...bons].sort((a, b) => a - b);
  // média das variações sem os 10% maiores: um pico isolado não acusa a rede
  const var_ = bons.slice(1).map((v, i) => Math.abs(v - bons[i])).sort((a, b) => a - b);
  const usar = var_.slice(0, Math.max(1, Math.ceil(var_.length * 0.9)));
  const soma = usar.reduce((s, v) => s + v, 0);
  return { ping: Math.round(ord[Math.floor(ord.length / 2)]), oscila: Math.round((var_.length ? soma / usar.length : 0) * 10) / 10, perda };
}

function veredito(linhas, wifi) {
  const m = Object.fromEntries(linhas.map((l) => [l.id, l]));
  const r = m.roteador, i = m.internet;
  if (r && r.ping !== null && (r.perda >= 3 || r.oscila >= 8 || r.ping >= 15)) return { nivel: 'ruim', texto: wifi ? 'O problema está no seu Wi-Fi: já falha entre o PC e o roteador. Use cabo de rede ou chegue mais perto do roteador.' : 'O problema está dentro de casa: a ligação com o roteador falha. Troque o cabo ou reinicie o roteador.' };
  if (!i || i.ping === null) return { nivel: 'ruim', texto: 'Sem resposta da internet. Confira a conexão e tente de novo.' };
  if (i.perda >= 3) return { nivel: 'ruim', texto: 'A sua internet está perdendo pacotes, e isso causa travadas nos jogos. Reinicie o modem e, se continuar, fale com o provedor.' };
  if (i.oscila >= 10) return { nivel: 'medio', texto: 'O ping varia bastante. Feche downloads e vídeos na casa toda antes de jogar.' };
  const br = m.br;
  if (br && br.ping !== null && br.ping > 80) return { nivel: 'medio', texto: 'A conexão está estável, mas longe dos servidores do Brasil. Jogos rápidos podem parecer atrasados.' };
  return { nivel: 'bom', texto: 'Conexão boa para jogar online.' };
}

async function testar(aoProgresso) {
  const linhas = [];
  const r = await rodar(PS_ICMP, { aoProgresso, tempoMax: 120000 });
  const wifi = !!(r.ok && r.resultado.wifi);
  const nomes = { roteador: 'Seu roteador', internet: 'Internet (Cloudflare)' };
  for (const x of r.ok ? [].concat(r.resultado.res || []) : []) linhas.push({ id: x.id, nome: nomes[x.id], ...resumir([].concat(x.tempos)) });
  for (const [id, nome, host] of REGIOES) {
    if (aoProgresso) aoProgresso(`Testando servidores: ${nome}...`);
    let ip = null;
    try { ip = (await require('dns').promises.lookup(host, { family: 4 })).address; } catch (_) {}
    const t = [];
    if (ip) for (let i = 0; i < 12; i++) { t.push(await conectar(ip)); await new Promise((ok) => setTimeout(ok, 60)); }
    linhas.push({ id, nome, ...resumir(ip ? t : [-1]) });
  }
  return { ok: true, wifi, linhas, veredito: veredito(linhas, wifi) };
}

module.exports = { testar, resumir, veredito, PS_ICMP };
