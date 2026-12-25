// Limpeza do sistema: analisa quanto cada categoria ocupa e apaga só o que é descartável.
// pastas: apaga o CONTEÚDO da pasta (a pasta fica). arquivos: apaga arquivos (aceita * no nome).
// Caminhos aceitam variáveis de ambiente do PowerShell ($env:...) e * em nomes de pasta (perfis de navegador).
const { rodar } = require('./powershell');

const CHROMIUM = [
  '$env:LOCALAPPDATA\\Google\\Chrome\\User Data',
  '$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data',
  '$env:LOCALAPPDATA\\BraveSoftware\\Brave-Browser\\User Data',
  '$env:LOCALAPPDATA\\Vivaldi\\User Data',
];
const cacheChromium = CHROMIUM.flatMap((b) => [
  `${b}\\*\\Cache`, `${b}\\*\\Code Cache`, `${b}\\*\\GPUCache`, `${b}\\*\\Service Worker\\CacheStorage`,
  `${b}\\ShaderCache`, `${b}\\GrShaderCache`,
]);

const CATEGORIAS = [
  {
    id: 'temp_usuario', nome: 'Arquivos temporários do usuário', marcado: true,
    desc: 'Sobras que programas e instaladores deixam na pasta Temp.',
    pastas: ['$env:TEMP'],
  },
  {
    id: 'temp_windows', nome: 'Arquivos temporários do Windows', marcado: true,
    desc: 'Pasta Temp do sistema.',
    pastas: ['$env:SystemRoot\\Temp'],
  },
  {
    id: 'lixeira', nome: 'Lixeira', marcado: true,
    desc: 'Esvazia a Lixeira de todos os discos.', especial: 'lixeira',
  },
  {
    id: 'navegadores', nome: 'Cache dos navegadores', marcado: true,
    desc: 'Chrome, Edge, Brave, Vivaldi, Opera e Firefox. Não apaga senhas, histórico, favoritos nem logins.',
    pastas: [
      ...cacheChromium,
      '$env:LOCALAPPDATA\\Opera Software\\Opera Stable\\Cache',
      '$env:LOCALAPPDATA\\Opera Software\\Opera GX Stable\\Cache',
      '$env:LOCALAPPDATA\\Mozilla\\Firefox\\Profiles\\*\\cache2',
    ],
  },
  {
    id: 'atualizacoes', nome: 'Sobras de atualizações do Windows', marcado: true,
    desc: 'Arquivos de atualizações que já foram instaladas.', especial: 'atualizacoes',
    pastas: ['$env:SystemRoot\\SoftwareDistribution\\Download'],
  },
  {
    id: 'otimizacao_entrega', nome: 'Cache de otimização de entrega', marcado: true,
    desc: 'Pedaços de atualizações guardados para compartilhar com outros PCs.', especial: 'entrega',
    pastas: ['$env:SystemRoot\\ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache'],
  },
  {
    id: 'erros', nome: 'Relatórios de erro e despejos de memória', marcado: true,
    desc: 'Relatórios gerados quando programas ou o Windows travaram.',
    pastas: [
      '$env:ProgramData\\Microsoft\\Windows\\WER\\ReportArchive', '$env:ProgramData\\Microsoft\\Windows\\WER\\ReportQueue',
      '$env:LOCALAPPDATA\\Microsoft\\Windows\\WER\\ReportArchive', '$env:LOCALAPPDATA\\Microsoft\\Windows\\WER\\ReportQueue',
      '$env:LOCALAPPDATA\\CrashDumps', '$env:SystemRoot\\Minidump', '$env:SystemRoot\\LiveKernelReports',
    ],
    arquivos: ['$env:SystemRoot\\MEMORY.DMP'],
  },
  {
    id: 'logs', nome: 'Registros (logs) do Windows', marcado: true,
    desc: 'Logs antigos de instalação e manutenção do sistema.',
    pastas: ['$env:SystemRoot\\Logs\\CBS', '$env:SystemRoot\\Logs\\DISM', '$env:SystemRoot\\Logs\\MoSetup', '$env:SystemRoot\\Logs\\NetSetup'],
    arquivos: ['$env:SystemRoot\\*.log', '$env:SystemRoot\\Panther\\*.log'],
  },
  {
    id: 'shaders', nome: 'Cache de sombreadores (placa de vídeo)', marcado: false,
    desc: 'O cache é refeito sozinho. Ajuda quando um jogo começa a travar depois de atualizar o driver de vídeo. Na primeira vez o jogo pode demorar um pouco mais para abrir.',
    pastas: [
      '$env:LOCALAPPDATA\\D3DSCache', '$env:LOCALAPPDATA\\NVIDIA\\DXCache', '$env:LOCALAPPDATA\\NVIDIA\\GLCache',
      '$env:LOCALAPPDATA\\AMD\\DxCache', '$env:LOCALAPPDATA\\AMD\\DxcCache', '$env:LOCALAPPDATA\\AMD\\VkCache', '$env:LOCALAPPDATA\\AMD\\GLCache',
      '$env:LOCALAPPDATA\\Intel\\ShaderCache', '$env:USERPROFILE\\AppData\\LocalLow\\NVIDIA\\PerDriverVersion\\DXCache',
    ],
  },
  {
    id: 'miniaturas', nome: 'Cache de miniaturas', marcado: false,
    desc: 'Miniaturas de fotos e vídeos. São refeitas quando você abre a pasta de novo.',
    arquivos: ['$env:LOCALAPPDATA\\Microsoft\\Windows\\Explorer\\thumbcache_*.db'],
  },
  {
    id: 'apps', nome: 'Cache de aplicativos', marcado: true,
    desc: 'Discord, Spotify, Steam (navegador interno), Teams e VS Code. Não apaga contas nem configurações.',
    pastas: [
      '$env:APPDATA\\discord\\Cache', '$env:APPDATA\\discord\\Code Cache', '$env:APPDATA\\discord\\GPUCache',
      '$env:LOCALAPPDATA\\Spotify\\Data', '$env:LOCALAPPDATA\\Steam\\htmlcache',
      '$env:APPDATA\\Microsoft\\Teams\\Cache', '$env:APPDATA\\Microsoft\\Teams\\Code Cache', '$env:APPDATA\\Microsoft\\Teams\\GPUCache',
      '$env:APPDATA\\Code\\Cache', '$env:APPDATA\\Code\\CachedData', '$env:APPDATA\\Code\\Code Cache', '$env:APPDATA\\Code\\GPUCache',
    ],
  },
  {
    id: 'lojas_jogos', nome: 'Sobras das lojas de jogos', marcado: true,
    desc: 'Registros, relatórios de erro e cache das lojas Steam, Epic, EA, Ubisoft, Battle.net, GOG e Riot. Não apaga jogos, logins nem jogos salvos.',
    pastas: [
      '%STEAM%\\logs', '%STEAM%\\dumps', '%STEAM%\\appcache\\httpcache',
      '$env:LOCALAPPDATA\\EpicGamesLauncher\\Saved\\Logs', '$env:LOCALAPPDATA\\EpicGamesLauncher\\Saved\\webcache*',
      '$env:LOCALAPPDATA\\Electronic Arts\\EA Desktop\\Logs', '$env:LOCALAPPDATA\\Electronic Arts\\EA Desktop\\CEF\\BrowserCache',
      '$env:LOCALAPPDATA\\Ubisoft Game Launcher\\logs', '$env:LOCALAPPDATA\\Battle.net\\Cache', '$env:LOCALAPPDATA\\Battle.net\\BrowserCaches',
      '$env:LOCALAPPDATA\\GOG.com\\Galaxy\\webcache', '$env:ProgramData\\GOG.com\\Galaxy\\logs', '$env:LOCALAPPDATA\\Riot Games\\Riot Client\\Logs',
    ],
  },
  {
    id: 'videos_adobe', nome: 'Cache de editores de vídeo e Adobe', marcado: false,
    desc: 'Arquivos de prévia do Premiere, After Effects, Photoshop, CapCut e DaVinci Resolve. Podem ocupar dezenas de GB e são refeitos quando você abre o projeto. Seus projetos e vídeos não são tocados.',
    pastas: [
      '$env:APPDATA\\Adobe\\Common\\Media Cache', '$env:APPDATA\\Adobe\\Common\\Media Cache Files', '$env:APPDATA\\Adobe\\Common\\Peak Files', '$env:APPDATA\\Adobe\\Common\\PTX',
      '$env:LOCALAPPDATA\\Adobe\\After Effects\\*\\Cache', '$env:LOCALAPPDATA\\Adobe\\CameraRaw\\Cache2',
      '$env:LOCALAPPDATA\\CapCut\\User Data\\Cache', '$env:LOCALAPPDATA\\CapCut\\User Data\\Log', '$env:USERPROFILE\\Videos\\CacheClip',
    ],
  },
  {
    id: 'mensageiros', nome: 'Cache do Teams, WhatsApp e Discord', marcado: true,
    desc: 'Arquivos temporários do novo Teams, do WhatsApp e das outras versões do Discord. Não apaga conversas nem logins.',
    pastas: [
      '$env:LOCALAPPDATA\\Packages\\MSTeams_8wekyb3d8bbwe\\LocalCache\\Microsoft\\MSTeams\\Logs',
      '$env:LOCALAPPDATA\\Packages\\MSTeams_8wekyb3d8bbwe\\LocalCache\\Microsoft\\MSTeams\\EBWebView\\*\\Cache',
      '$env:LOCALAPPDATA\\Packages\\5319275A.WhatsAppDesktop_cv1g1gvanyjgm\\TempState',
      '$env:APPDATA\\discordptb\\Cache', '$env:APPDATA\\discordptb\\Code Cache', '$env:APPDATA\\discordcanary\\Cache', '$env:APPDATA\\discordcanary\\Code Cache',
      '$env:LOCALAPPDATA\\Discord\\packages\\SquirrelTemp',
    ],
  },
  {
    id: 'recentes', nome: 'Lista de arquivos recentes', marcado: false,
    desc: 'Apaga a lista de "abertos recentemente" (privacidade). Os arquivos em si não são tocados.',
    arquivos: ['$env:APPDATA\\Microsoft\\Windows\\Recent\\*.lnk', '$env:APPDATA\\Microsoft\\Windows\\Recent\\AutomaticDestinations\\*', '$env:APPDATA\\Microsoft\\Windows\\Recent\\CustomDestinations\\*'],
  },
  {
    id: 'dns', nome: 'Cache de DNS', marcado: true,
    desc: 'Limpa os endereços de sites guardados. Resolve sites que não abrem depois de mudarem de servidor.', especial: 'dns',
  },
];

const PS = String.raw`
$steam = [string](Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath -replace '/', '\'
function Expandir([string]$p) {
    if ($p.StartsWith('%STEAM%')) { if (-not $steam) { return '::invalido::' }; $r = $steam.TrimEnd('\') + $p.Substring(7) } else { $r = $ExecutionContext.InvokeCommand.ExpandString($p) }
    # trava de segurança: só caminhos completos com pelo menos uma pasta (nunca a raiz de um disco)
    if ($r -match '^[A-Za-z]:\\[^\\]+\\.+') { return $r }
    if ($r -match '^[A-Za-z]:\\[^\\*]+$' -and $r -notmatch '^[A-Za-z]:\\(Windows|Users|Program Files.*|ProgramData)$') { return $r }
    return '::invalido::'
}
function Alvos($cat) {
    $l = New-Object System.Collections.ArrayList
    foreach ($p in @($cat.pastas)) { if (-not $p) { continue }
        foreach ($i in @(Get-Item -Path (Expandir $p) -Force -ErrorAction SilentlyContinue)) { if ($i.PSIsContainer) { [void]$l.Add(@{ t = 'pasta'; c = $i.FullName }) } } }
    foreach ($p in @($cat.arquivos)) { if (-not $p) { continue }
        foreach ($i in @(Get-Item -Path (Expandir $p) -Force -ErrorAction SilentlyContinue)) { if (-not $i.PSIsContainer) { [void]$l.Add(@{ t = 'arq'; c = $i.FullName }) } } }
    $l
}
function Tamanho($alvos) {
    [int64]$s = 0
    foreach ($a in $alvos) {
        if ($a.t -eq 'arq') { $f = Get-Item -LiteralPath $a.c -Force -ErrorAction SilentlyContinue; if ($f) { $s += $f.Length } }
        else { $m = (Get-ChildItem -LiteralPath $a.c -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; if ($m) { $s += [int64]$m } }
    }
    $s
}
function Lixeira-Tamanho {
    [int64]$s = 0
    foreach ($d in (Get-PSDrive -PSProvider FileSystem)) {
        $r = Join-Path $d.Root '$Recycle.Bin'
        if (Test-Path -LiteralPath $r) { $m = (Get-ChildItem -LiteralPath $r -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; if ($m) { $s += [int64]$m } }
    }
    $s
}
$res = New-Object System.Collections.ArrayList
foreach ($cat in @($Entrada.categorias)) {
    if ($Entrada.acao -eq 'analisar') { Prog "Analisando: $($cat.nome)" } else { Prog "Limpando: $($cat.nome)" }
    if ($cat.especial -eq 'dns') {
        if ($Entrada.acao -eq 'limpar') { Clear-DnsClientCache -ErrorAction SilentlyContinue }
        [void]$res.Add(@{ id = $cat.id; bytes = 0; liberado = 0 }); continue
    }
    if ($cat.especial -eq 'lixeira') {
        $antes = Lixeira-Tamanho
        if ($Entrada.acao -eq 'limpar') { Clear-RecycleBin -Force -ErrorAction SilentlyContinue; $depois = Lixeira-Tamanho } else { $depois = $antes }
        [void]$res.Add(@{ id = $cat.id; bytes = $depois; liberado = [math]::Max(0, $antes - $depois) }); continue
    }
    $alvos = Alvos $cat
    $antes = Tamanho $alvos
    if ($Entrada.acao -eq 'limpar' -and $antes -gt 0) {
        $parados = @()
        if ($cat.especial -eq 'atualizacoes') { foreach ($s in 'wuauserv', 'bits') { if ((Get-Service $s -ErrorAction SilentlyContinue).Status -eq 'Running') { Stop-Service $s -Force -ErrorAction SilentlyContinue; $parados += $s } } }
        if ($cat.especial -eq 'entrega') { try { Delete-DeliveryOptimizationCache -Force -ErrorAction Stop } catch {} }
        foreach ($a in $alvos) {
            if ($a.t -eq 'arq') { Remove-Item -LiteralPath $a.c -Force -ErrorAction SilentlyContinue }
            else { Get-ChildItem -LiteralPath $a.c -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue }
        }
        foreach ($s in $parados) { Start-Service $s -ErrorAction SilentlyContinue }
        $depois = Tamanho $alvos
    } else { $depois = $antes }
    [void]$res.Add(@{ id = $cat.id; bytes = $depois; liberado = [math]::Max(0, $antes - $depois) })
}
Fim @{ resultados = @($res) }
`;

async function executar(acao, ids, aoProgresso) {
  const cats = CATEGORIAS.filter((c) => ids.includes(c.id));
  const r = await rodar(PS, { aoProgresso, entrada: { acao, categorias: cats } });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha na limpeza.' };
  return { ok: true, resultados: [].concat(r.resultado.resultados || []) };
}

function lista() {
  return CATEGORIAS.map(({ id, nome, desc, marcado }) => ({ id, nome, desc, marcado }));
}

module.exports = { CATEGORIAS, lista, executar, PS };
