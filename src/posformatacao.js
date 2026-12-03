// Pós-formatação: instala de uma vez os programas mais usados pelo gerenciador de pacotes do Windows (winget).
const { rodar } = require('./powershell');

// [id do winget, nome, descrição curta]; fonte 'msstore' quando o programa só existe na Microsoft Store
const GRUPOS = [
  { id: 'essenciais', nome: 'Essenciais do sistema', icone: '🧱', itens: [
    ['Microsoft.VCRedist.2015+.x64', 'Visual C++ 2015-2022 (64 bits)', 'Necessário para a maioria dos jogos e programas'],
    ['Microsoft.VCRedist.2015+.x86', 'Visual C++ 2015-2022 (32 bits)', 'Necessário para programas de 32 bits'],
    ['Microsoft.DirectX', 'DirectX (bibliotecas extras)', 'Jogos mais antigos pedem'],
    ['Microsoft.DotNet.DesktopRuntime.8', '.NET Desktop Runtime 8', 'Muitos programas atuais precisam'],
    ['Oracle.JavaRuntimeEnvironment', 'Java', 'Para programas e jogos em Java (Minecraft Java usa o próprio)'],
  ] },
  { id: 'navegadores', nome: 'Navegadores', icone: '🌐', itens: [
    ['Google.Chrome', 'Google Chrome', ''], ['Mozilla.Firefox.pt-BR', 'Firefox', ''], ['Brave.Brave', 'Brave', 'Bloqueia anúncios'], ['Opera.OperaGX', 'Opera GX', 'Navegador gamer'],
  ] },
  { id: 'comunicacao', nome: 'Comunicação', icone: '💬', itens: [
    ['9NKSQGP7F2NH', 'WhatsApp', 'Da Microsoft Store', 'msstore'], ['Discord.Discord', 'Discord', ''], ['Telegram.TelegramDesktop', 'Telegram', ''], ['Zoom.Zoom', 'Zoom', ''],
  ] },
  { id: 'midia', nome: 'Música, vídeo e gravação', icone: '🎬', itens: [
    ['VideoLAN.VLC', 'VLC', 'Abre qualquer vídeo'], ['Spotify.Spotify', 'Spotify', ''], ['OBSProject.OBSStudio', 'OBS Studio', 'Gravar tela e fazer live'],
    ['CodecGuide.K-LiteCodecPack.Standard', 'K-Lite Codecs', 'Codecs de vídeo'], ['Audacity.Audacity', 'Audacity', 'Editar áudio'],
  ] },
  { id: 'utilitarios', nome: 'Utilitários', icone: '🧰', itens: [
    ['7zip.7zip', '7-Zip', 'Abrir .zip/.rar/.7z'], ['RARLab.WinRAR', 'WinRAR', ''], ['Notepad++.Notepad++', 'Notepad++', 'Bloco de notas turbinado'],
    ['voidtools.Everything', 'Everything', 'Acha qualquer arquivo na hora'], ['Microsoft.PowerToys', 'PowerToys', 'Ferramentas extras da Microsoft'],
    ['ShareX.ShareX', 'ShareX', 'Prints e gravação de tela'], ['AnyDesk.AnyDesk', 'AnyDesk', 'Acesso remoto'],
    ['qBittorrent.qBittorrent', 'qBittorrent', ''], ['SumatraPDF.SumatraPDF', 'Sumatra PDF', 'Leitor de PDF leve'], ['Adobe.Acrobat.Reader.64-bit', 'Adobe Acrobat Reader', ''],
  ] },
  { id: 'escritorio', nome: 'Escritório e nuvem', icone: '📄', itens: [
    ['TheDocumentFoundation.LibreOffice', 'LibreOffice', 'Pacote de escritório gratuito'], ['Google.GoogleDrive', 'Google Drive', ''], ['Dropbox.Dropbox', 'Dropbox', ''],
  ] },
  { id: 'jogos', nome: 'Jogos', icone: '🎮', itens: [
    ['Valve.Steam', 'Steam', ''], ['EpicGames.EpicGamesLauncher', 'Epic Games', ''], ['GOG.Galaxy', 'GOG Galaxy', ''],
    ['ElectronicArts.EADesktop', 'EA app', ''], ['Ubisoft.Connect', 'Ubisoft Connect', ''], ['Blizzard.BattleNet', 'Battle.net', ''],
  ] },
  { id: 'dev', nome: 'Programação', icone: '💻', itens: [
    ['Microsoft.VisualStudioCode', 'VS Code', ''], ['Git.Git', 'Git', ''], ['OpenJS.NodeJS.LTS', 'Node.js LTS', ''], ['Python.Python.3.12', 'Python 3.12', ''],
  ] },
];

const KITS = [
  { id: 'basico', nome: 'Kit básico', desc: 'O que todo PC formatado precisa', ids: ['Microsoft.VCRedist.2015+.x64', 'Microsoft.VCRedist.2015+.x86', 'Microsoft.DotNet.DesktopRuntime.8', 'Google.Chrome', '7zip.7zip', 'VideoLAN.VLC', 'Notepad++.Notepad++', 'SumatraPDF.SumatraPDF'] },
  { id: 'gamer', nome: 'Kit gamer', desc: 'Básico + lojas de jogos, Discord e OBS', ids: ['Microsoft.VCRedist.2015+.x64', 'Microsoft.VCRedist.2015+.x86', 'Microsoft.DirectX', 'Microsoft.DotNet.DesktopRuntime.8', 'Google.Chrome', '7zip.7zip', 'Valve.Steam', 'EpicGames.EpicGamesLauncher', 'Discord.Discord', 'OBSProject.OBSStudio'] },
  { id: 'trabalho', nome: 'Kit trabalho', desc: 'Escritório, PDF, reuniões e acesso remoto', ids: ['Microsoft.VCRedist.2015+.x64', 'Google.Chrome', '7zip.7zip', 'TheDocumentFoundation.LibreOffice', 'Adobe.Acrobat.Reader.64-bit', 'Zoom.Zoom', '9NKSQGP7F2NH', 'AnyDesk.AnyDesk'] },
];

const WINGET = String.raw`
$wg = (Get-Command winget.exe -ErrorAction SilentlyContinue).Source
if (-not $wg) { $c = Get-ChildItem "$env:ProgramFiles\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe\winget.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($c) { $wg = $c.FullName } }
if (-not $wg) { Fim @{ ok = $false; erro = 'O "Instalador de Aplicativo" do Windows não está instalado neste PC. Instale pela Microsoft Store e tente de novo.' }; return }
`;

// Descobre o que já está instalado (export do winget = lista exata de IDs)
const PS_INSTALADOS = WINGET + String.raw`
Prog 'Vendo o que já está instalado...'
$arq = Join-Path $env:TEMP ("xpc-wg-" + [guid]::NewGuid().ToString() + '.json')
& $wg export -o $arq --include-versions --accept-source-agreements --disable-interactivity 2>$null | Out-Null
$ids = @()
if (Test-Path $arq) {
    $j = Get-Content $arq -Raw | ConvertFrom-Json
    foreach ($s in @($j.Sources)) { foreach ($p in @($s.Packages)) { $ids += [string]$p.PackageIdentifier } }
    Remove-Item $arq -Force -ErrorAction SilentlyContinue
}
Fim @{ ok = $true; ids = @($ids) }
`;

const PS_INSTALAR = WINGET + String.raw`
$res = New-Object System.Collections.ArrayList
$n = 0; $total = @($Entrada.itens).Count
foreach ($it in @($Entrada.itens)) {
    $n++
    Prog "($n/$total) Instalando $($it.nome)..."
    $args2 = @('install', '--id', $it.id, '--exact', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity')
    if ($it.fonte) { $args2 += @('--source', $it.fonte) }
    & $wg @args2 2>&1 | Out-Null
    $cod = $LASTEXITCODE
    # 0 = instalou; -1978335189 (0x8A15002B) = já instalado/sem atualização
    [void]$res.Add(@{ id = $it.id; nome = $it.nome; ok = ($cod -eq 0 -or $cod -eq -1978335189); codigo = $cod })
}
Fim @{ ok = $true; resultados = @($res) }
`;

function catalogo() {
  return {
    grupos: GRUPOS.map((g) => ({ id: g.id, nome: g.nome, icone: g.icone, itens: g.itens.map(([id, nome, desc, fonte]) => ({ id, nome, desc, fonte: fonte || null })) })),
    kits: KITS,
  };
}

async function instalados(aoProgresso) {
  const r = await rodar(PS_INSTALADOS, { aoProgresso, tempoMax: 5 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Falha ao verificar.', ids: [] };
  return { ok: !!r.resultado.ok, erro: r.resultado.erro, ids: [].concat(r.resultado.ids || []) };
}

async function instalar(ids, aoProgresso) {
  const todos = GRUPOS.flatMap((g) => g.itens);
  const itens = ids.map((id) => todos.find((x) => x[0] === id)).filter(Boolean).map(([id, nome, , fonte]) => ({ id, nome, fonte: fonte || null }));
  const r = await rodar(PS_INSTALAR, { entrada: { itens }, aoProgresso, tempoMax: 4 * 60 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros };
  return { ok: !!r.resultado.ok, erro: r.resultado.erro, resultados: [].concat(r.resultado.resultados || []) };
}

module.exports = { catalogo, instalados, instalar, GRUPOS, KITS, PS_INSTALADOS, PS_INSTALAR };
