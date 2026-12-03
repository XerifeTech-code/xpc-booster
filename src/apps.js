// Aplicativos pré-instalados que quase ninguém usa. Só lista os que existem no PC; o usuário escolhe.
const { rodar } = require('./powershell');

const CONHECIDOS = [
  ['Microsoft.BingNews', 'Notícias (Microsoft Start)'],
  ['Microsoft.BingWeather', 'Clima'],
  ['Microsoft.BingSearch', 'Pesquisa do Bing'],
  ['Microsoft.GetHelp', 'Obter Ajuda'],
  ['Microsoft.Getstarted', 'Dicas'],
  ['Microsoft.MicrosoftSolitaireCollection', 'Paciência (Solitaire)'],
  ['Microsoft.People', 'Pessoas'],
  ['Microsoft.WindowsFeedbackHub', 'Hub de Comentários'],
  ['Microsoft.ZuneVideo', 'Filmes e TV'],
  ['Microsoft.MicrosoftOfficeHub', 'Microsoft 365 (Office) - atalho'],
  ['Clipchamp.Clipchamp', 'Clipchamp'],
  ['Microsoft.Todos', 'Microsoft To Do'],
  ['Microsoft.PowerAutomateDesktop', 'Power Automate'],
  ['Microsoft.WindowsMaps', 'Mapas'],
  ['Microsoft.SkypeApp', 'Skype'],
  ['Microsoft.549981C3F5F10', 'Cortana'],
  ['Microsoft.MixedReality.Portal', 'Portal de Realidade Misturada'],
  ['Microsoft.Microsoft3DViewer', 'Visualizador 3D'],
  ['Microsoft.Wallet', 'Carteira'],
  ['Microsoft.Messaging', 'Mensagens'],
  ['Microsoft.OneConnect', 'Planos Móveis'],
  ['Microsoft.Print3D', 'Print 3D'],
  ['Microsoft.Copilot', 'Copilot'],
  ['Microsoft.Windows.DevHome', 'Dev Home'],
  ['MicrosoftTeams', 'Teams (pessoal)'],
  ['MSTeams', 'Teams (novo)'],
  ['Microsoft.OutlookForWindows', 'Outlook (novo)'],
  ['Microsoft.YourPhone', 'Vincular ao Celular'],
  ['Microsoft.XboxApp', 'Xbox Console Companion'],
  ['king.com.CandyCrushSaga', 'Candy Crush Saga'],
  ['king.com.CandyCrushSodaSaga', 'Candy Crush Soda'],
  ['king.com.BubbleWitch3Saga', 'Bubble Witch 3'],
  ['Disney.37853FC22B2CE', 'Disney+'],
  ['SpotifyAB.SpotifyMusic', 'Spotify'],
  ['BytedancePte.Ltd.TikTok', 'TikTok'],
  ['Facebook.Facebook', 'Facebook'],
  ['Facebook.InstagramBeta', 'Instagram'],
  ['AmazonVideo.PrimeVideo', 'Prime Video'],
  ['5A894077.McAfeeSecurity', 'McAfee (teste)'],
];

const PS_LISTAR = String.raw`
$l = New-Object System.Collections.ArrayList
foreach ($c in @($Entrada.conhecidos)) {
    $p = Get-AppxPackage -Name $c[0] -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($p) { [void]$l.Add(@{ id = $c[0]; nome = $c[1]; versao = [string]$p.Version }) }
}
Fim @{ apps = @($l) }
`;

const PS_REMOVER = String.raw`
$res = New-Object System.Collections.ArrayList
foreach ($id in @($Entrada.ids)) {
    Prog "Removendo: $id"
    try {
        Get-AppxPackage -Name $id -ErrorAction Stop | Remove-AppxPackage -ErrorAction Stop
        [void]$res.Add(@{ id = $id; ok = $true })
    } catch { [void]$res.Add(@{ id = $id; ok = $false; erro = $_.Exception.Message }) }
}
Fim @{ resultados = @($res) }
`;

async function listar() {
  const r = await rodar(PS_LISTAR, { entrada: { conhecidos: CONHECIDOS }, tempoMax: 120000 });
  return r.ok ? [].concat(r.resultado.apps || []) : [];
}

async function remover(ids, aoProgresso) {
  const validos = ids.filter((id) => CONHECIDOS.some((c) => c[0] === id));
  const r = await rodar(PS_REMOVER, { entrada: { ids: validos }, aoProgresso, tempoMax: 15 * 60 * 1000 });
  return r.ok ? { ok: true, resultados: [].concat(r.resultado.resultados || []) } : { ok: false, erro: r.erros };
}

module.exports = { listar, remover, CONHECIDOS, PS_REMOVER };
