// Catálogo de otimizações universais. Tudo é reversível pelo motor (cópia de segurança valor a valor).
// nivel: 'seguro' (recomendado para todos) | 'avancado' (muda comportamento; escolha consciente)
// perfis: em quais botões rápidos o item entra ('recomendado', 'jogos', 'maximo')
// requer: 'ssd' | 'win11' | 'ram8' | 'desktop' (o app esconde o que não serve para o PC)

const ADV = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced';
const CDM = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager';
const MM = 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile';
const DESK = 'HKCU:\\Control Panel\\Desktop';
const POL = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows';
const WU = POL + '\\WindowsUpdate';
const TODOS = ['recomendado', 'jogos', 'maximo'];

const CATEGORIAS = [
  { id: 'desempenho', nome: 'Desempenho', icone: '⚡' },
  { id: 'jogos', nome: 'Jogos', icone: '🎮' },
  { id: 'gpu', nome: 'Placa de vídeo', icone: '🎴' },
  { id: 'leveza', nome: 'Windows mais leve (avançado)', icone: '🪶' },
  { id: 'interface', nome: 'Windows e Explorador', icone: '🗂️' },
  { id: 'privacidade', nome: 'Privacidade e anúncios', icone: '🛡️' },
  { id: 'servicos', nome: 'Serviços', icone: '⚙️' },
  { id: 'discos', nome: 'Discos e memória', icone: '💾' },
  { id: 'rede', nome: 'Internet', icone: '🌐' },
  { id: 'fabrica', nome: 'Programas de fábrica e navegadores', icone: '🏭' },
  { id: 'atualizacoes', nome: 'Atualizações', icone: '🔄' },
];

const ITENS = [
  // ───────── Desempenho
  {
    id: 'plano_energia', cat: 'desempenho', nivel: 'seguro', perfis: TODOS,
    nome: 'Plano de energia XPC Desempenho',
    desc: 'Cria e ativa um plano de alto desempenho: processador com turbo agressivo, discos, USB, PCIe e Wi-Fi sem economia de energia na tomada. Na bateria continua econômico.',
    aplicar: String.raw`
$ant = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
Guardar 'anterior' $ant
$out = powercfg -duplicatescheme 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c 2>$null | Out-String
$g = [regex]::Match($out, '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
if (-not $g) { $out = powercfg -duplicatescheme 381b4222-f694-41f0-9685-ff5bb260df2e | Out-String; $g = [regex]::Match($out, '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value }
if (-not $g) { throw 'não consegui criar o plano de energia' }
Guardar 'novo' $g
powercfg -changename $g 'XPC Booster Desempenho' 'Criado pelo XPC Booster (Xerife Tech)' | Out-Null
powercfg -setacvalueindex $g SUB_DISK DISKIDLE 0 | Out-Null
powercfg -setacvalueindex $g 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0 2>$null | Out-Null
powercfg -setacvalueindex $g SUB_PCIEXPRESS ASPM 0 2>$null | Out-Null
powercfg -setacvalueindex $g 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a 0 2>$null | Out-Null
powercfg -setacvalueindex $g SUB_PROCESSOR PERFBOOSTMODE 2 2>$null | Out-Null
powercfg -setacvalueindex $g SUB_PROCESSOR PROCTHROTTLEMAX 100 2>$null | Out-Null
powercfg -setactive $g | Out-Null`,
    desfazer: String.raw`
$a = Ler 'anterior'; $n = Ler 'novo'
if ($a) { powercfg -setactive $a | Out-Null } else { powercfg -setactive 381b4222-f694-41f0-9685-ff5bb260df2e | Out-Null }
if ($n) { powercfg -delete $n 2>$null | Out-Null }`,
  },
  {
    id: 'bateria_economia', cat: 'desempenho', nivel: 'seguro', perfis: [], requer: 'notebook',
    nome: 'Bateria durando mais fora da tomada',
    desc: 'Só na bateria: processador sem turbo e até 85%, Wi-Fi, PCIe e USB econômicos e tela apagando em 3 minutos parado. Na tomada nada muda.',
    aplicar: String.raw`
$g = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
if (-not $g) { throw 'não encontrei o plano de energia' }
$l = @(
    @('54533251-82be-4824-96c1-47b60b740d00', 'bc5038f7-23e0-4960-96da-33abaf5935ec', 85),
    @('54533251-82be-4824-96c1-47b60b740d00', 'be337238-0d82-4146-a960-4f3749d470c7', 0),
    @('19cbb8fa-5279-450e-9fac-8a3d5fedd0c1', '12bbebe6-58d6-4636-95bb-3217ef867c1a', 2),
    @('501a4d13-42af-4429-9fd1-a8218c268e20', 'ee12f906-d277-404b-b6da-e5fa1a576df5', 2),
    @('2a737441-1930-4402-8d77-b2bebba308a3', '48e6b7a6-50f5-4782-a5d4-53bb8f07e226', 1),
    @('7516b95f-f776-4464-8c53-06167f40cc99', '3c0bc021-c8a8-4e07-a973-6b14cbcb2b7e', 180)
)
$antes = @()
foreach ($x in $l) {
    $h = [regex]::Matches((powercfg /qh $g $x[0] $x[1] 2>$null | Out-String), '0x[0-9a-fA-F]{8}')
    if ($h.Count -lt 2) { continue }
    $antes += "$($x[0]),$($x[1]),$([Convert]::ToUInt32($h[$h.Count - 1].Value, 16))"
    powercfg -setdcvalueindex $g $x[0] $x[1] $x[2] 2>$null | Out-Null
}
Guardar 'plano' $g; Guardar 'antes' ($antes -join ';')
powercfg -setactive $g | Out-Null`,
    desfazer: String.raw`
$g = Ler 'plano'
if ($g -and (powercfg /list | Out-String) -match $g) {
    foreach ($x in ((Ler 'antes') -split ';')) { $p = $x -split ','; if ($p.Count -eq 3) { powercfg -setdcvalueindex $g $p[0] $p[1] $p[2] 2>$null | Out-Null } }
    $a = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
    if ($a) { powercfg -setactive $a | Out-Null }
}`,
  },
  {
    id: 'prioridade_frente', cat: 'desempenho', nivel: 'seguro', perfis: TODOS,
    nome: 'Prioridade para o programa em uso',
    desc: 'O Windows dá mais tempo de processador para a janela que você está usando (jogo, editor, navegador).',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl', 'Win32PrioritySeparation', 38, 'DWord']],
  },
  {
    id: 'responsividade', cat: 'desempenho', nivel: 'seguro', perfis: TODOS,
    nome: 'Sistema mais responsivo',
    desc: 'Reserva menos processador para tarefas de fundo de multimídia e tira o limite de rede durante vídeos e jogos.',
    regs: [[MM, 'SystemResponsiveness', 10, 'DWord'], [MM, 'NetworkThrottlingIndex', 0xFFFFFFFF, 'DWord']],
  },
  {
    id: 'inicio_rapido_apps', cat: 'desempenho', nivel: 'seguro', perfis: TODOS,
    nome: 'Programas da inicialização sem atraso',
    desc: 'Remove a espera artificial que o Windows coloca antes de abrir os programas ao ligar o PC.',
    regs: [['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize', 'StartupDelayInMSec', 0, 'DWord']],
  },
  {
    id: 'desligar_rapido', cat: 'desempenho', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar e reiniciar mais rápido',
    desc: 'Diminui o tempo que o Windows espera programas travados ao desligar (de 5 para 2 segundos).',
    regs: [
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Control', 'WaitToKillServiceTimeout', '2000', 'String'],
      [DESK, 'WaitToKillAppTimeout', '2000', 'String'],
      [DESK, 'HungAppTimeout', '2000', 'String'],
    ],
  },
  {
    id: 'ndu', cat: 'desempenho', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Corrigir consumo de memória do monitor de rede',
    desc: 'Desliga o monitor de uso de dados (NDU), conhecido por fazer a memória crescer com o tempo. A tela "Uso de dados" das Configurações deixa de contar.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Ndu', 'Start', 4, 'DWord']],
    reinicio: true,
  },
  {
    id: 'efeitos_leves', cat: 'desempenho', nivel: 'avancado', perfis: [],
    nome: 'Visual leve (sem transparência e animações)',
    desc: 'Para PCs bem fracos: desliga transparência e animações do Windows. Deixa o visual mais simples.',
    regs: [
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects', 'VisualFXSetting', 2, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', 'EnableTransparency', 0, 'DWord'],
      [ADV, 'TaskbarAnimations', 0, 'DWord'],
      ['HKCU:\\Control Panel\\Desktop\\WindowMetrics', 'MinAnimate', '0', 'String'],
    ],
    explorer: true,
  },

  // ───────── Jogos
  {
    id: 'modo_jogo', cat: 'jogos', nivel: 'seguro', perfis: ['recomendado', 'jogos', 'maximo'],
    nome: 'Modo de Jogo do Windows ligado',
    desc: 'Quando um jogo abre, o Windows segura atualizações e tarefas de fundo.',
    regs: [['HKCU:\\Software\\Microsoft\\GameBar', 'AllowAutoGameMode', 1, 'DWord'], ['HKCU:\\Software\\Microsoft\\GameBar', 'AutoGameModeEnabled', 1, 'DWord']],
  },
  {
    id: 'gravacao_fundo', cat: 'jogos', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar gravação em segundo plano',
    desc: 'Desliga a gravação automática de jogadas (Game DVR), que gasta processador, placa de vídeo e disco o tempo todo.',
    regs: [
      ['HKCU:\\System\\GameConfigStore', 'GameDVR_Enabled', 0, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AppCaptureEnabled', 0, 'DWord'],
      [POL + '\\GameDVR', 'AllowGameDVR', 0, 'DWord'],
    ],
  },
  {
    id: 'mmcss_jogos', cat: 'jogos', nivel: 'seguro', perfis: ['jogos', 'maximo'],
    nome: 'Prioridade máxima para jogos',
    desc: 'Dá prioridade alta de processador, placa de vídeo e disco para jogos no agendador de multimídia do Windows.',
    regs: [
      [MM + '\\Tasks\\Games', 'GPU Priority', 8, 'DWord'],
      [MM + '\\Tasks\\Games', 'Priority', 6, 'DWord'],
      [MM + '\\Tasks\\Games', 'Scheduling Category', 'High', 'String'],
      [MM + '\\Tasks\\Games', 'SFIO Priority', 'High', 'String'],
    ],
  },
  {
    id: 'jogos_janela', cat: 'jogos', nivel: 'seguro', perfis: ['jogos', 'maximo'],
    nome: 'Otimização para jogos em janela',
    desc: 'Jogos em janela e sem borda ficam com menos atraso, quase como em tela cheia, e usam taxa variável quando o monitor tem.',
    regs: [['HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences', 'DirectXUserGlobalSettings', 'SwapEffectUpgradeEnable=1;VRROptimizeEnable=1;', 'String']],
  },
  {
    id: 'hags', cat: 'jogos', nivel: 'avancado', perfis: ['jogos', 'maximo'],
    nome: 'Agendamento de GPU acelerado por hardware',
    desc: 'A placa de vídeo organiza o próprio trabalho. Menos atraso e mais FPS em placas atuais (NVIDIA GTX 1000+, AMD RX 5000+, Intel recentes).',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', 'HwSchMode', 2, 'DWord']],
    reinicio: true,
  },
  {
    id: 'mouse_cru', cat: 'jogos', nivel: 'avancado', perfis: ['jogos', 'maximo'],
    nome: 'Mouse sem aceleração',
    desc: 'O cursor anda exatamente o quanto você mexe o mouse. Melhor para mira em jogos; no começo pode parecer mais lento.',
    regs: [
      ['HKCU:\\Control Panel\\Mouse', 'MouseSpeed', '0', 'String'],
      ['HKCU:\\Control Panel\\Mouse', 'MouseThreshold1', '0', 'String'],
      ['HKCU:\\Control Panel\\Mouse', 'MouseThreshold2', '0', 'String'],
    ],
    reinicio: true,
  },
  {
    id: 'win_g', cat: 'jogos', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Win+G não abre a Game Bar',
    desc: 'Evita a Game Bar abrindo sem querer no meio do jogo.',
    regs: [['HKCU:\\Software\\Microsoft\\GameBar', 'UseNexusForGameBarEnabled', 0, 'DWord']],
  },

  // ───────── Placa de vídeo: tira telemetria e programas extras do fabricante, sem mexer no driver
  {
    id: 'gpu_nvidia', cat: 'gpu', nivel: 'seguro', perfis: TODOS, requer: 'nvidia',
    nome: 'NVIDIA: sem telemetria e atualizador de fundo',
    desc: 'Desliga o envio de dados de uso da NVIDIA e as tarefas que ficam rodando em segundo plano. Driver, painel e G-Sync continuam iguais.',
    regs: [
      ['HKLM:\\SOFTWARE\\NVIDIA Corporation\\NvControlPanel2\\Client', 'OptInOrOutPreference', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\NVIDIA Corporation\\Global\\FTS', 'EnableRID44231', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\NVIDIA Corporation\\Global\\FTS', 'EnableRID64640', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\NVIDIA Corporation\\Global\\FTS', 'EnableRID66610', 0, 'DWord'],
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Services\\nvlddmkm\\Global\\Startup', 'SendTelemetryData', 0, 'DWord'],
    ],
    svcs: [['NvTelemetryContainer', 'Disabled']],
    tarefas: ['NvTmRep*', 'NvTmMon*', 'NvProfileUpdaterDaily*', 'NvProfileUpdaterOnLogon*', 'NvDriverUpdateCheckDaily*'],
  },
  {
    id: 'gpu_amd', cat: 'gpu', nivel: 'seguro', perfis: TODOS, requer: 'amd',
    nome: 'AMD: sem telemetria e programas extras',
    desc: 'Desliga o programa de experiência do usuário (envio de dados), o atualizador do AMD Link, a supressão de ruído abrindo com o Windows e o instalador em segundo plano. Driver, Adrenalin e FreeSync continuam funcionando.',
    tarefas: ['AMDLinkUpdate', 'AMDInstallLauncher', 'AMDRyzenMasterSDKTask', '*User Experience Program*', 'AUEP*'],
    inicio: ['AMDNoiseSuppression'],
    svcs: [['AUEPLauncher', 'Disabled'], ['AMD Crash Defender Service', 'Manual']],
  },
  {
    id: 'gpu_amd_painel', cat: 'gpu', nivel: 'avancado', perfis: ['maximo'], requer: 'amd',
    nome: 'AMD: Adrenalin não abre sozinho',
    desc: 'O painel Adrenalin e a gravação (ReLive) deixam de abrir junto com o Windows. Cores, FreeSync e ajustes do driver continuam valendo; o painel abre quando você clicar nele.',
    tarefas: ['StartCN', 'StartCNBM', 'StartDVR'],
  },
  {
    id: 'gpu_intel', cat: 'gpu', nivel: 'seguro', perfis: TODOS, requer: 'intel',
    nome: 'Intel: sem telemetria e atalhos antigos',
    desc: 'Desliga o "Intel Computing Improvement Program" (envio de dados) e os programas antigos da placa Intel que abrem com o Windows (bandeja e teclas de atalho de vídeo).',
    svcs: [['ESRV_SVC_QUEENCREEK', 'Disabled'], ['SystemUsageReportSvc_QUEENCREEK', 'Disabled']],
    tarefas: ['IntelSURQC*', 'USER_ESRV_SVC_QUEENCREEK*'],
    inicio: ['IgfxTray', 'HotKeysCmds', 'Persistence', 'igfxEM'],
  },
  {
    id: 'gpu_mpo', cat: 'gpu', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Corrigir tela piscando e travadinhas (MPO)',
    desc: 'Desliga a sobreposição de planos do Windows (MPO), conhecida por causar piscadas, tela preta rápida e travadinhas em jogos com janela e vídeos. Use se tiver esses sintomas.',
    regs: [['HKLM:\\SOFTWARE\\Microsoft\\Windows\\Dwm', 'OverlayTestMode', 5, 'DWord']],
    reinicio: true,
  },

  {
    id: 'gpu_amd_eventos', cat: 'gpu', nivel: 'avancado', perfis: [], requer: 'amd',
    nome: 'AMD: "External Events" só quando precisar',
    desc: 'Coloca o serviço AMD External Events em manual. Ele só é necessário para FreeSync e teclas de atalho de vídeo: deixe como está se o seu monitor tem FreeSync.',
    svcs: [['AMD External Events Utility', 'Manual']],
  },
  {
    id: 'gpu_amd_ulps', cat: 'gpu', nivel: 'avancado', perfis: [], requer: 'amd',
    nome: 'AMD: placa dedicada sem "sono profundo" (ULPS)',
    desc: 'Em notebooks com duas placas AMD e em PCs com CrossFire, o ULPS desliga a placa dedicada e causa travadinhas ao acordá-la. Desligar deixa a resposta mais rápida, com um pouco mais de consumo.',
    aplicar: String.raw`
$cls = 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}'
foreach ($k in (Get-ChildItem $cls -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -match '^\d{4}$' })) {
    $p = Get-ItemProperty $k.PSPath -ErrorAction SilentlyContinue
    if ($p.ProviderName -match 'AMD|ATI|Advanced Micro' -and ($p.PSObject.Properties.Name -contains 'EnableUlps')) { DefReg ('HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\' + $k.PSChildName) 'EnableUlps' 0 'DWord' }
}`,
    reinicio: true,
  },
  {
    id: 'gpu_nvidia_extras', cat: 'gpu', nivel: 'seguro', perfis: TODOS, requer: 'nvidia',
    nome: 'NVIDIA: sem tarefas extras do NVIDIA app / GeForce Experience',
    desc: 'Desliga as tarefas que ficam rodando para o NVIDIA app / GeForce Experience (verificação de bateria, inicializador e autoatualização) e coloca o contêiner deles em manual. O driver e o Painel de Controle da NVIDIA continuam iguais.',
    tarefas: ['NvBatteryBoostCheckOnLogon*', 'NvNodeLauncher*', 'NVIDIA GeForce Experience SelfUpdate*', 'NvAppUpdate*'],
    svcs: [['NvContainerLocalSystem', 'Manual']],
  },
  {
    id: 'gpu_nvidia_overlay', cat: 'gpu', nivel: 'avancado', perfis: ['maximo'], requer: 'nvidia',
    nome: 'NVIDIA: sem sobreposição e gravação em segundo plano',
    desc: 'Desliga a sobreposição (Alt+Z) e a gravação instantânea do NVIDIA app / GeForce Experience, que gastam desempenho em jogos.',
    regs: [
      ['HKCU:\\Software\\NVIDIA Corporation\\Global\\ShadowPlay\\NVSPCAPS', 'IsShadowPlayEnabled', '00000000', 'Binary'],
      ['HKCU:\\Software\\NVIDIA Corporation\\Global\\ShadowPlay\\NVSPCAPS', 'IsShadowPlayEnabledUser', '00000000', 'Binary'],
    ],
  },
  {
    id: 'gpu_intel_painel', cat: 'gpu', nivel: 'seguro', perfis: ['maximo'], requer: 'intel',
    nome: 'Intel: painel gráfico não abre com o Windows',
    desc: 'O Intel Graphics Command Center deixa de abrir junto com o Windows. Ele continua instalado e abre quando você clicar.',
    aplicar: String.raw`
$base = 'HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\SystemAppData'
foreach ($pk in (Get-ChildItem $base -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like 'AppUp.IntelGraphicsExperience*' })) {
    foreach ($st in (Get-ChildItem $pk.PSPath -ErrorAction SilentlyContinue)) { if ((Get-ItemProperty $st.PSPath -Name State -ErrorAction SilentlyContinue) -ne $null) { DefReg ($st.PSPath -replace '^Microsoft\.PowerShell\.Core\\Registry::HKEY_CURRENT_USER', 'HKCU:') 'State' 1 'DWord' } }
}`,
  },
  {
    id: 'gpu_prioridade_jogos', cat: 'gpu', nivel: 'seguro', perfis: ['jogos', 'maximo'],
    nome: 'Placa de vídeo com prioridade para jogos',
    desc: 'O Windows dá prioridade máxima da placa de vídeo para o jogo aberto (agendador multimídia). Vale para qualquer marca.',
    regs: [['HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games', 'GPU Priority', 8, 'DWord']],
  },

  // ───────── Windows e Explorador
  {
    id: 'menu_classico', cat: 'interface', nivel: 'seguro', perfis: ['recomendado', 'maximo'], requer: 'win11',
    nome: 'Menu do botão direito completo',
    desc: 'O botão direito abre direto o menu completo, sem precisar clicar em "Mostrar mais opções".',
    aplicar: String.raw`
$k = 'HKCU:\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32'
New-Item -Path $k -Force | Out-Null
Set-Item -LiteralPath $k -Value ''`,
    desfazer: String.raw`Remove-Item -LiteralPath 'HKCU:\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}' -Recurse -Force -ErrorAction SilentlyContinue`,
    explorer: true,
  },
  {
    id: 'menus_instantaneos', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Menus abrem na hora',
    desc: 'Tira a espera antes de abrir submenus.',
    regs: [[DESK, 'MenuShowDelay', '0', 'String']],
  },
  {
    id: 'teclado_rapido', cat: 'interface', nivel: 'seguro', perfis: ['recomendado', 'maximo'],
    nome: 'Teclado mais rápido',
    desc: 'Menor espera para repetir uma tecla segurada e repetição mais rápida.',
    regs: [['HKCU:\\Control Panel\\Keyboard', 'KeyboardDelay', '0', 'String'], ['HKCU:\\Control Panel\\Keyboard', 'KeyboardSpeed', '31', 'String']],
  },
  {
    id: 'explorer_separado', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Pastas em processo separado',
    desc: 'Se uma janela de pasta travar, a barra de tarefas e a área de trabalho continuam funcionando.',
    regs: [[ADV, 'SeparateProcess', 1, 'DWord']],
  },
  {
    id: 'cache_icones', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Cache de ícones maior',
    desc: 'Guarda mais ícones na memória para as pastas abrirem mais rápido.',
    regs: [['HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer', 'Max Cached Icons', '4096', 'String']],
  },
  {
    id: 'extensoes', cat: 'interface', nivel: 'seguro', perfis: ['recomendado', 'maximo'],
    nome: 'Mostrar extensões dos arquivos',
    desc: 'Mostra ".exe", ".pdf" etc. no nome dos arquivos. Ajuda a perceber arquivos falsos.',
    regs: [[ADV, 'HideFileExt', 0, 'DWord']],
    explorer: true,
  },
  {
    id: 'abrir_este_pc', cat: 'interface', nivel: 'seguro', perfis: ['maximo'],
    nome: 'Explorador abre em "Este Computador"',
    desc: 'O Explorador de Arquivos abre mostrando os discos em vez de Início/Acesso rápido.',
    regs: [[ADV, 'LaunchTo', 1, 'DWord']],
  },
  {
    id: 'atalho_sem_sufixo', cat: 'interface', nivel: 'seguro', perfis: ['recomendado', 'maximo'],
    nome: 'Atalhos sem "- Atalho" no nome',
    desc: 'Novos atalhos são criados só com o nome do programa.',
    regs: [['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\NamingTemplates', 'ShortcutNameTemplate', '%s.lnk', 'String']],
  },
  {
    id: 'sem_teclas_aderentes', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Sem aviso de Teclas de Aderência',
    desc: 'Apertar Shift 5 vezes (comum em jogos) não abre mais o aviso de acessibilidade.',
    regs: [
      ['HKCU:\\Control Panel\\Accessibility\\StickyKeys', 'Flags', '506', 'String'],
      ['HKCU:\\Control Panel\\Accessibility\\Keyboard Response', 'Flags', '122', 'String'],
      ['HKCU:\\Control Panel\\Accessibility\\ToggleKeys', 'Flags', '58', 'String'],
    ],
  },
  {
    id: 'caminhos_longos', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Permitir caminhos longos',
    desc: 'Programas conseguem usar pastas com nomes muito compridos (mais de 260 letras).',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', 'LongPathsEnabled', 1, 'DWord']],
  },
  {
    id: 'widgets', cat: 'interface', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar Widgets e Notícias',
    desc: 'Remove o painel de notícias e clima da barra de tarefas, que fica carregando internet e memória.',
    regs: [['HKLM:\\SOFTWARE\\Policies\\Microsoft\\Dsh', 'AllowNewsAndInterests', 0, 'DWord'], [POL + '\\Windows Feeds', 'EnableFeeds', 0, 'DWord']],
    explorer: true,
  },
  {
    id: 'pesquisa_sem_web', cat: 'interface', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Pesquisa do Iniciar só no computador',
    desc: 'A busca do menu Iniciar para de mostrar resultados da internet (Bing). Fica mais rápida.',
    regs: [['HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer', 'DisableSearchBoxSuggestions', 1, 'DWord']],
    explorer: true,
  },

  // ───────── Privacidade e anúncios
  {
    id: 'telemetria', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Diminuir telemetria',
    desc: 'Reduz o envio de dados de uso para a Microsoft e desliga o serviço que faz isso.',
    regs: [[POL + '\\DataCollection', 'AllowTelemetry', 0, 'DWord'], [POL + '\\DataCollection', 'DoNotShowFeedbackNotifications', 1, 'DWord']],
    svcs: [['DiagTrack', 'Disabled'], ['dmwappushservice', 'Manual']],
  },
  {
    id: 'anuncios', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Sem anúncios e sugestões',
    desc: 'Tira propagandas do Iniciar, da tela de bloqueio, do Explorador e para a instalação automática de apps sugeridos.',
    regs: [
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo', 'Enabled', 0, 'DWord'],
      [CDM, 'SystemPaneSuggestionsEnabled', 0, 'DWord'],
      [CDM, 'SilentInstalledAppsEnabled', 0, 'DWord'],
      [CDM, 'SoftLandingEnabled', 0, 'DWord'],
      [CDM, 'RotatingLockScreenOverlayEnabled', 0, 'DWord'],
      [CDM, 'SubscribedContent-338388Enabled', 0, 'DWord'],
      [CDM, 'SubscribedContent-338389Enabled', 0, 'DWord'],
      [CDM, 'SubscribedContent-353694Enabled', 0, 'DWord'],
      [CDM, 'SubscribedContent-353696Enabled', 0, 'DWord'],
      [ADV, 'ShowSyncProviderNotifications', 0, 'DWord'],
      [ADV, 'Start_IrisRecommendations', 0, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Privacy', 'TailoredExperiencesWithDiagnosticDataEnabled', 0, 'DWord'],
    ],
  },
  {
    id: 'historico_atividades', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar histórico de atividades',
    desc: 'O Windows para de registrar e enviar a lista do que você abre.',
    regs: [[POL + '\\System', 'EnableActivityFeed', 0, 'DWord'], [POL + '\\System', 'PublishUserActivities', 0, 'DWord'], [POL + '\\System', 'UploadUserActivities', 0, 'DWord']],
  },
  {
    id: 'coleta_escrita', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar coleta de digitação',
    desc: 'Para de coletar o que você digita e escreve para "melhorar o reconhecimento".',
    regs: [
      ['HKCU:\\Software\\Microsoft\\InputPersonalization', 'RestrictImplicitTextCollection', 1, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\InputPersonalization', 'RestrictImplicitInkCollection', 1, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\Input\\TIPC', 'Enabled', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\Policies\\Microsoft\\SQMClient\\Windows', 'CEIPEnable', 0, 'DWord'],
    ],
  },
  {
    id: 'tarefas_telemetria', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Tarefas agendadas de telemetria',
    desc: 'Desliga as tarefas que o Windows roda escondido para coletar dados de compatibilidade, uso e diagnóstico (Compatibility Appraiser, CEIP, Feedback). Menos uso de disco e processador do nada.',
    tarefas: [
      '\\Microsoft\\Windows\\Application Experience\\Microsoft Compatibility Appraiser',
      '\\Microsoft\\Windows\\Application Experience\\Microsoft Compatibility Appraiser Exp',
      '\\Microsoft\\Windows\\Application Experience\\ProgramDataUpdater',
      '\\Microsoft\\Windows\\Application Experience\\MareBackup',
      '\\Microsoft\\Windows\\Application Experience\\PcaPatchDbTask',
      '\\Microsoft\\Windows\\Customer Experience Improvement Program\\Consolidator',
      '\\Microsoft\\Windows\\Customer Experience Improvement Program\\UsbCeip',
      '\\Microsoft\\Windows\\Customer Experience Improvement Program\\KernelCeipTask',
      '\\Microsoft\\Windows\\Autochk\\Proxy',
      '\\Microsoft\\Windows\\DiskDiagnostic\\Microsoft-Windows-DiskDiagnosticDataCollector',
      '\\Microsoft\\Windows\\Feedback\\Siuf\\DmClient',
      '\\Microsoft\\Windows\\Feedback\\Siuf\\DmClientOnScenarioDownload',
      '\\Microsoft\\Windows\\Windows Error Reporting\\QueueReporting',
      '\\Microsoft\\Windows\\Device Information\\Device',
      '\\Microsoft\\Windows\\Device Information\\Device User',
    ],
  },
  {
    id: 'relatorio_erros', cat: 'privacidade', nivel: 'seguro', perfis: TODOS,
    nome: 'Desligar relatório de erros',
    desc: 'Quando um programa trava, o Windows não fica gerando e enviando relatórios.',
    regs: [['HKLM:\\SOFTWARE\\Microsoft\\Windows\\Windows Error Reporting', 'Disabled', 1, 'DWord']],
    svcs: [['WerSvc', 'Manual']],
  },
  {
    id: 'ia_microsoft', cat: 'privacidade', nivel: 'avancado', perfis: ['maximo'], requer: 'win11',
    nome: 'Desligar Copilot e Recall',
    desc: 'Desliga o Copilot do Windows, o Recall (capturas da tela) e o Click to Do.',
    regs: [
      ['HKCU:\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot', 'TurnOffWindowsCopilot', 1, 'DWord'],
      [POL + '\\WindowsCopilot', 'TurnOffWindowsCopilot', 1, 'DWord'],
      [POL + '\\WindowsAI', 'DisableAIDataAnalysis', 1, 'DWord'],
      [POL + '\\WindowsAI', 'AllowRecallEnablement', 0, 'DWord'],
      [POL + '\\WindowsAI', 'DisableClickToDo', 1, 'DWord'],
      [ADV, 'ShowCopilotButton', 0, 'DWord'],
    ],
    explorer: true,
  },

  // ───────── Serviços
  {
    id: 'servicos_raros', cat: 'servicos', nivel: 'seguro', perfis: TODOS,
    nome: 'Serviços pouco usados em manual',
    desc: 'Serviços de mapas offline, demonstração de loja, compartilhamento de mídia, registro remoto e outros só abrem quando precisar.',
    svcs: [
      ['MapsBroker', 'Manual'], ['RetailDemo', 'Disabled'], ['RemoteRegistry', 'Disabled'], ['WMPNetworkSvc', 'Disabled'],
      ['wisvc', 'Manual'], ['WpcMonSvc', 'Manual'], ['TrkWks', 'Manual'], ['PcaSvc', 'Manual'], ['Fax', 'Manual'],
      ['RpcLocator', 'Manual'], ['PhoneSvc', 'Manual'], ['TapiSrv', 'Manual'],
    ],
    reinicio: true,
  },
  {
    id: 'sysmain', cat: 'servicos', nivel: 'avancado', perfis: ['maximo'], requer: 'ssd',
    nome: 'Desligar SysMain (Superfetch)',
    desc: 'Em SSD o pré-carregamento quase não ajuda e gasta memória e disco. Só aparece quando o Windows está em SSD.',
    svcs: [['SysMain', 'Disabled']],
  },

  // ───────── Discos e memória
  {
    id: 'ntfs_ultimo_acesso', cat: 'discos', nivel: 'seguro', perfis: TODOS,
    nome: 'Não gravar "último acesso" nos arquivos',
    desc: 'O disco deixa de gravar a data toda vez que um arquivo é só lido. Menos escrita e pastas mais rápidas.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', 'NtfsDisableLastAccessUpdate', 0x80000001, 'DWord']],
  },
  {
    id: 'ntfs_8dot3', cat: 'discos', nivel: 'seguro', perfis: TODOS,
    nome: 'Não criar nomes curtos antigos (8.3)',
    desc: 'Desliga a criação de nomes no formato do DOS (ARQUIV~1.TXT). Acelera pastas com muitos arquivos.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', 'NtfsDisable8dot3NameCreation', 1, 'DWord']],
  },
  {
    id: 'ntfs_memoria', cat: 'discos', nivel: 'seguro', perfis: TODOS, requer: 'ram8',
    nome: 'Mais memória para o cache de arquivos',
    desc: 'Com 8 GB ou mais de RAM, o Windows guarda mais informações das pastas na memória. Navegação mais rápida.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem', 'NtfsMemoryUsage', 2, 'DWord']],
    reinicio: true,
  },
  {
    id: 'miniaturas_fixas', cat: 'discos', nivel: 'seguro', perfis: TODOS,
    nome: 'Manter miniaturas das fotos',
    desc: 'O Windows para de apagar sozinho o cache de miniaturas. Pastas com fotos e vídeos abrem mais rápido.',
    regs: [['HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VolumeCaches\\Thumbnail Cache', 'Autorun', 0, 'DWord']],
  },
  {
    id: 'hibernacao', cat: 'discos', nivel: 'avancado', perfis: [], requer: 'desktop',
    nome: 'Desligar hibernação',
    desc: 'Libera vários GB no disco (arquivo hiberfil.sys). O PC não hiberna mais e a "Inicialização rápida" deixa de existir.',
    aplicar: String.raw`Guardar 'antes' ((Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Power' -ErrorAction SilentlyContinue).HibernateEnabled); powercfg /hibernate off | Out-Null`,
    desfazer: String.raw`if ((Ler 'antes') -eq 1) { powercfg /hibernate on | Out-Null }`,
  },

  // ───────── Internet
  {
    id: 'sem_p2p_updates', cat: 'rede', nivel: 'seguro', perfis: TODOS,
    nome: 'Não enviar atualizações para outros PCs',
    desc: 'O Windows para de usar sua internet para mandar pedaços de atualizações para computadores de desconhecidos.',
    regs: [[POL + '\\DeliveryOptimization', 'DODownloadMode', 0, 'DWord']],
  },
  {
    id: 'wifi_desempenho', cat: 'rede', nivel: 'seguro', perfis: TODOS,
    nome: 'Placa de rede sem economia de energia',
    desc: 'Tira a economia de energia das placas de rede na tomada. Menos quedas e ping mais estável.',
    aplicar: String.raw`
$lista = @()
foreach ($a in (Get-NetAdapter -Physical -ErrorAction SilentlyContinue)) {
    $pm = Get-NetAdapterPowerManagement -Name $a.Name -ErrorAction SilentlyContinue
    if ($pm) { $lista += @{ n = $a.Name; s = [string]$pm.AllowComputerToTurnOffDevice }
               try { $pm.AllowComputerToTurnOffDevice = 'Disabled'; $pm | Set-NetAdapterPowerManagement -ErrorAction Stop } catch {} }
}
Guardar 'adaptadores' $lista`,
    desfazer: String.raw`
foreach ($x in @(Ler 'adaptadores')) {
    if (-not $x) { continue }
    $pm = Get-NetAdapterPowerManagement -Name $x.n -ErrorAction SilentlyContinue
    if ($pm -and $x.s) { try { $pm.AllowComputerToTurnOffDevice = $x.s; $pm | Set-NetAdapterPowerManagement -ErrorAction Stop } catch {} }
}`,
  },

  {
    id: 'rede_jogos', cat: 'rede', nivel: 'avancado', perfis: ['jogos', 'maximo'],
    nome: 'Rede para jogos (ping mais baixo)',
    desc: 'Na placa de rede: tira a economia de energia (Ethernet verde/EEE), o agrupamento de pacotes do Wi-Fi e a moderação de interrupções, e manda cada pacote na hora (sem esperar juntar). Ping mais estável; gasta um pouco mais de energia.',
    aplicar: String.raw`
$mapa = [ordered]@{ '*EEE' = '0'; 'EEELinkAdvertisement' = '0'; 'AdvancedEEE' = '0'; 'GreenEthernet' = '0'; 'EnableGreenEthernet' = '0'; 'PowerSavingMode' = '0'; 'D0PCEnable' = '0'; 'MIMOPowerSaveMode' = '3'; '*InterruptModeration' = '0' }
$feitos = @()
foreach ($a in (Get-NetAdapter -Physical -ErrorAction SilentlyContinue)) {
    foreach ($k in $mapa.Keys) {
        $p = Get-NetAdapterAdvancedProperty -Name $a.Name -RegistryKeyword $k -ErrorAction SilentlyContinue
        if (-not $p) { continue }
        $antes = [string]($p.RegistryValue | Select-Object -First 1)
        if ($antes -eq $mapa[$k]) { continue }
        try { Set-NetAdapterAdvancedProperty -Name $a.Name -RegistryKeyword $k -RegistryValue $mapa[$k] -NoRestart -ErrorAction Stop; $feitos += @{ a = $a.Name; k = $k; v = $antes } } catch {}
    }
}
Guardar 'adv' $feitos
foreach ($i in (Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces' -ErrorAction SilentlyContinue)) {
    $ip = (Get-ItemProperty $i.PSPath -ErrorAction SilentlyContinue)
    if ($ip.DhcpIPAddress -or $ip.IPAddress) { DefReg $i.PSPath.Replace('Microsoft.PowerShell.Core\Registry::HKEY_LOCAL_MACHINE', 'HKLM:') 'TcpAckFrequency' 1 'DWord'; DefReg $i.PSPath.Replace('Microsoft.PowerShell.Core\Registry::HKEY_LOCAL_MACHINE', 'HKLM:') 'TCPNoDelay' 1 'DWord' }
}
Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Restart-NetAdapter -ErrorAction SilentlyContinue`,
    desfazer: String.raw`
foreach ($x in @(Ler 'adv')) { if ($x -and $x.a) { try { Set-NetAdapterAdvancedProperty -Name $x.a -RegistryKeyword $x.k -RegistryValue $x.v -NoRestart -ErrorAction Stop } catch {} } }
Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Restart-NetAdapter -ErrorAction SilentlyContinue`,
  },

  // ───────── Programas de fábrica (só aparece no fabricante certo) e navegadores
  {
    id: 'fab_lenovo', cat: 'fabrica', nivel: 'seguro', perfis: TODOS, requer: 'lenovo',
    nome: 'Lenovo: sem propagandas e pesquisas',
    desc: 'Desliga os avisos de venda de bateria, relatórios mensais e pesquisas da Lenovo, e o Vantage abrindo com o Windows. O Vantage continua instalado para atualizar BIOS e drivers.',
    tarefas: ['*BatteryPartSales*', '*SmartPerformance.MonthlyReport*', '*Lenovo*Survey*', '*LenovoNow*', '*Lenovo*Welcome*'],
    inicio: ['LenovoVantage', 'LenovoUtility'],
  },
  {
    id: 'fab_hp', cat: 'fabrica', nivel: 'seguro', perfis: TODOS, requer: 'hp',
    nome: 'HP: sem telemetria (Touchpoint Analytics)',
    desc: 'Desliga o serviço de análise e coleta de dados da HP e as tarefas de participação do cliente. HP Smart, impressoras e drivers continuam funcionando.',
    svcs: [['HpTouchpointAnalyticsService', 'Disabled'], ['HPDiagsCap', 'Manual'], ['HPNetworkCap', 'Manual'], ['HPSysInfoCap', 'Manual'], ['HPAppHelperCap', 'Manual']],
    tarefas: ['*HP*Analytics*', '*HPCustomerParticipation*', '*HP Support Assistant*Survey*'],
  },
  {
    id: 'fab_dell', cat: 'fabrica', nivel: 'seguro', perfis: TODOS, requer: 'dell',
    nome: 'Dell: sem coleta de dados (Data Vault)',
    desc: 'Desliga o Dell Data Vault, que coleta dados de uso o tempo todo. O SupportAssist continua disponível para drivers e BIOS.',
    svcs: [['DDVDataCollector', 'Disabled'], ['DDVRulesProcessor', 'Disabled'], ['DDVCollectorSvcApi', 'Disabled']],
    tarefas: ['*Dell*Telemetry*'],
  },
  {
    id: 'fab_acer', cat: 'fabrica', nivel: 'seguro', perfis: TODOS, requer: 'acer',
    nome: 'Acer: sem programas de propaganda',
    desc: 'Desliga o Acer Jumpstart e a coleta de dados da Acer abrindo com o Windows.',
    inicio: ['AcerJumpstart', 'Acer Jumpstart', 'AcerCollectionS', 'Acer Collection S'],
    tarefas: ['*Acer*Jumpstart*', '*Acer*Collection*'],
  },
  {
    id: 'fab_asus', cat: 'fabrica', nivel: 'seguro', perfis: TODOS, requer: 'asus',
    nome: 'ASUS: sem análise de sistema e Link em segundo plano',
    desc: 'Desliga a "ASUS System Analysis" (coleta de diagnóstico) e coloca o ASUS Link em manual. Armoury Crate e controle de ventoinhas continuam funcionando.',
    svcs: [['ASUSSystemAnalysis', 'Disabled'], ['AsusLinkNear', 'Manual'], ['AsusLinkRemote', 'Manual']],
  },
  {
    id: 'navegadores_leves', cat: 'fabrica', nivel: 'seguro', perfis: TODOS,
    nome: 'Navegadores não ficam abertos escondidos',
    desc: 'Edge e Chrome fecham de verdade quando você fecha a janela (sem "inicialização rápida" nem apps em segundo plano). Libera memória. O navegador pode mostrar "gerenciado pela organização": é só esse ajuste.',
    regs: [
      ['HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge', 'StartupBoostEnabled', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge', 'BackgroundModeEnabled', 0, 'DWord'],
      ['HKLM:\\SOFTWARE\\Policies\\Google\\Chrome', 'BackgroundModeEnabled', 0, 'DWord'],
    ],
  },

  // ───────── Windows mais leve (opcionais avançados)
  {
    id: 'svchost_agrupar', cat: 'leveza', nivel: 'avancado', perfis: ['maximo'], requer: 'ram8',
    nome: 'Menos processos svchost (agrupar serviços)',
    desc: 'Muda o limite SvcHostSplitThresholdInKB para 0x04000000 (64 GB). Com menos RAM que isso, o Windows junta os serviços em menos processos: costuma cair de ~80 para ~40 svchost. Se um serviço travar, ele leva o grupo junto.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control', 'SvcHostSplitThresholdInKB', 0x04000000, 'DWord']],
    reinicio: true,
  },
  {
    id: 'memoria_compressao', cat: 'leveza', nivel: 'avancado', perfis: ['maximo'], requer: 'ram16',
    nome: 'Desligar a compressão de memória',
    desc: 'Com 16 GB ou mais, o processador para de gastar tempo comprimindo a memória RAM. Em PCs com pouca RAM é melhor deixar ligada.',
    aplicar: String.raw`
$sm = Get-Service SysMain -ErrorAction SilentlyContinue
$antesSm = if ($sm) { [string]$sm.StartType } else { '' }
if ($sm -and $sm.StartType -eq 'Disabled') { Set-Service SysMain -StartupType Manual; Start-Service SysMain -ErrorAction SilentlyContinue }
try { $m = Get-MMAgent; Guardar 'compressao' ([bool]$m.MemoryCompression); Disable-MMAgent -MemoryCompression -ErrorAction Stop } catch { Guardar 'compressao' $false }
if ($antesSm -eq 'Disabled') { Stop-Service SysMain -Force -ErrorAction SilentlyContinue; Set-Service SysMain -StartupType Disabled }`,
    desfazer: String.raw`
if (Ler 'compressao') {
    $sm = Get-Service SysMain -ErrorAction SilentlyContinue; $antes = [string]$sm.StartType
    if ($antes -eq 'Disabled') { Set-Service SysMain -StartupType Manual; Start-Service SysMain -ErrorAction SilentlyContinue }
    Enable-MMAgent -MemoryCompression -ErrorAction SilentlyContinue
    if ($antes -eq 'Disabled') { Stop-Service SysMain -Force -ErrorAction SilentlyContinue; Set-Service SysMain -StartupType Disabled }
}`,
    reinicio: true,
  },
  {
    id: 'nucleo_na_ram', cat: 'leveza', nivel: 'avancado', perfis: ['maximo'], requer: 'ram8',
    nome: 'Núcleo do Windows sempre na RAM',
    desc: 'O Windows não manda partes do próprio sistema para o disco (DisablePagingExecutive). Bom com 8 GB ou mais.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management', 'DisablePagingExecutive', 1, 'DWord']],
    reinicio: true,
  },
  {
    id: 'apps_segundo_plano', cat: 'leveza', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Apps da Loja sem rodar em segundo plano',
    desc: 'Fecha de vez os apps da Microsoft Store quando você não está usando. Atenção: apps da Loja (como WhatsApp da Store) podem deixar de avisar mensagens com eles fechados.',
    regs: [
      ['HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy', 'LetAppsRunInBackground', 2, 'DWord'],
      ['HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications', 'GlobalUserDisabled', 1, 'DWord'],
    ],
  },
  {
    id: 'timer_jogos', cat: 'jogos', nivel: 'avancado', perfis: ['jogos', 'maximo'],
    nome: 'Timer de alta precisão para jogos',
    desc: 'Deixa os jogos pedirem um relógio mais preciso ao Windows 11 (GlobalTimerResolutionRequests). Menos atraso de entrada e quadros mais regulares.',
    regs: [['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\kernel', 'GlobalTimerResolutionRequests', 1, 'DWord']],
    reinicio: true,
  },
  {
    id: 'nucleos_ativos', cat: 'desempenho', nivel: 'avancado', perfis: ['jogos', 'maximo'],
    nome: 'Todos os núcleos acordados na tomada',
    desc: 'Desliga o "estacionamento" de núcleos do processador no plano de energia atual, só na tomada. O processador responde mais rápido; na bateria nada muda.',
    aplicar: String.raw`
$g = [regex]::Match((powercfg /getactivescheme | Out-String), '[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}').Value
$k = "HKLM:\SYSTEM\CurrentControlSet\Control\Power\User\PowerSchemes\$g\54533251-82be-4824-96c1-47b60b740d00\0cc5b647-c1df-4637-891a-dec35c318583"
Guardar 'plano' $g
Guardar 'antes' ((Get-ItemProperty $k -Name ACSettingIndex -ErrorAction SilentlyContinue).ACSettingIndex)
powercfg -setacvalueindex $g SUB_PROCESSOR CPMINCORES 100 | Out-Null
powercfg -setactive $g | Out-Null`,
    desfazer: String.raw`
$g = Ler 'plano'; $a = Ler 'antes'; if ($a -eq $null) { $a = 10 }
if ($g) { powercfg -setacvalueindex $g SUB_PROCESSOR CPMINCORES $a | Out-Null; powercfg -setactive $g | Out-Null }`,
  },
  {
    id: 'reservado_off', cat: 'discos', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Liberar o "armazenamento reservado" (~7 GB)',
    desc: 'O Windows guarda cerca de 7 GB do disco só para atualizações. Desligar devolve esse espaço; as atualizações passam a usar o espaço livre normal.',
    aplicar: String.raw`
Guardar 'antes' ((DISM /Online /Get-ReservedStorageState 2>&1 | Out-String) -match 'Enabled|Habilitado|Ativado')
$r = DISM /Online /Set-ReservedStorageState /State:Disabled 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) { throw "o Windows recusou agora (provavelmente há atualização pendente: reinicie e tente de novo)" }`,
    desfazer: String.raw`if (Ler 'antes') { DISM /Online /Set-ReservedStorageState /State:Enabled | Out-Null }`,
  },
  {
    id: 'ssd_cache_gravacao', cat: 'discos', nivel: 'avancado', perfis: [], requer: 'notebook',
    nome: 'SSD gravando mais rápido (cache sem liberação forçada)',
    desc: 'O SSD confia no próprio cache de gravação. Fica mais rápido em cópias e instalações. Só para notebook: a bateria evita perda de dados se a energia cair.',
    aplicar: String.raw`
foreach ($d in (Get-CimInstance Win32_DiskDrive)) {
    $pd = Get-PhysicalDisk -ErrorAction SilentlyContinue | Where-Object { [string]$_.DeviceId -eq [string]$d.Index }
    if ($pd.BusType -eq 'NVMe' -or [string]$pd.MediaType -eq 'SSD') {
        $k = "HKLM:\SYSTEM\CurrentControlSet\Enum\$($d.PNPDeviceID)\Device Parameters\Disk"
        DefReg $k 'UserWriteCacheSetting' 1 'DWord'
        DefReg $k 'CacheIsPowerProtected' 1 'DWord'
    }
}`,
    reinicio: true,
  },
  {
    id: 'hd_sem_indexacao', cat: 'discos', nivel: 'seguro', perfis: ['maximo'],
    nome: 'HDs sem indexação da busca',
    desc: 'Para de indexar discos mecânicos (HD), que são lentos para isso. O SSD continua indexado.',
    aplicar: String.raw`
$feitos = @()
foreach ($v in (Get-CimInstance Win32_Volume | Where-Object { $_.DriveLetter -and $_.DriveType -eq 3 -and $_.IndexingEnabled })) {
    $l = $v.DriveLetter.TrimEnd(':')
    $tipo = try { (Get-Partition -DriveLetter $l -ErrorAction Stop | Get-Disk | ForEach-Object { $n = $_.Number; Get-PhysicalDisk | Where-Object { [string]$_.DeviceId -eq [string]$n } } | Select-Object -First 1) } catch { $null }
    if ($tipo -and [string]$tipo.MediaType -eq 'HDD') { Set-CimInstance -InputObject $v -Property @{ IndexingEnabled = $false }; $feitos += $v.DriveLetter }
}
Guardar 'volumes' $feitos`,
    desfazer: String.raw`
foreach ($l in @(Ler 'volumes')) { if (-not $l) { continue }; $v = Get-CimInstance Win32_Volume -Filter ("DriveLetter='" + $l + "'"); if ($v) { Set-CimInstance -InputObject $v -Property @{ IndexingEnabled = $true } } }`,
  },
  {
    id: 'discos_semanal', cat: 'discos', nivel: 'seguro', perfis: TODOS,
    nome: 'Otimização semanal dos discos ligada',
    desc: 'Garante que o Windows faça TRIM no SSD e desfragmente o HD uma vez por semana, sozinho.',
    aplicar: String.raw`
$t = Get-ScheduledTask -TaskPath '\Microsoft\Windows\Defrag\' -TaskName 'ScheduledDefrag' -ErrorAction SilentlyContinue
if ($t) { Guardar 'antes' ([string]$t.State); Enable-ScheduledTask -TaskPath '\Microsoft\Windows\Defrag\' -TaskName 'ScheduledDefrag' | Out-Null }`,
    desfazer: String.raw`if ((Ler 'antes') -eq 'Disabled') { Disable-ScheduledTask -TaskPath '\Microsoft\Windows\Defrag\' -TaskName 'ScheduledDefrag' | Out-Null }`,
  },
  {
    id: 'atualizadores_fundo', cat: 'leveza', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Atualizadores do Edge e do Office só quando abrir',
    desc: 'Desliga as tarefas que atualizam o Edge e o Office escondido, várias vezes por dia. Eles continuam se atualizando quando você abre o programa.',
    tarefas: ['MicrosoftEdgeUpdateTaskMachineCore*', 'MicrosoftEdgeUpdateTaskMachineUA*', 'Office Automatic Updates 2.0', 'OfficeTelemetryAgentLogOn2016', 'OfficeTelemetryAgentFallBack2016', 'Office Feature Updates', 'Office Feature Updates Logon'],
    svcs: [['edgeupdate', 'Manual'], ['edgeupdatem', 'Manual']],
  },
  {
    id: 'servicos_extras2', cat: 'servicos', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Mais serviços em manual (área de trabalho remota e afins)',
    desc: 'Plataforma de Dispositivos Conectados, Logon Secundário e os serviços de Área de Trabalho Remota só abrem quando algo precisar. Bluetooth e impressora não são tocados.',
    svcs: [['CDPSvc', 'Manual'], ['seclogon', 'Manual'], ['TermService', 'Manual'], ['SessionEnv', 'Manual'], ['UmRdpService', 'Manual']],
  },
  {
    id: 'vbs_off', cat: 'leveza', nivel: 'avancado', perfis: [],
    nome: 'Desligar a segurança baseada em virtualização (VBS)',
    desc: 'Dá mais FPS em jogos (5 a 10% em muitos PCs). Reduz uma camada de proteção do Windows contra ataques avançados. O WSL e máquinas virtuais continuam funcionando.',
    regs: [
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard', 'EnableVirtualizationBasedSecurity', 0, 'DWord'],
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity', 'Enabled', 0, 'DWord'],
    ],
    reinicio: true,
  },
  {
    id: 'spectre_off', cat: 'leveza', nivel: 'avancado', perfis: [],
    nome: 'Desligar as proteções Spectre/Meltdown (ARRISCADO)',
    desc: 'Pode dar alguns % a mais de desempenho em processadores antigos, mas deixa o PC vulnerável a ataques conhecidos pela internet. Use só se souber o que está fazendo.',
    regs: [
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management', 'FeatureSettingsOverride', 3, 'DWord'],
      ['HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management', 'FeatureSettingsOverrideMask', 3, 'DWord'],
    ],
    reinicio: true,
  },
  {
    id: 'nvme_nativo', cat: 'leveza', nivel: 'avancado', perfis: [], requer: 'ssd',
    nome: 'Driver NVMe novo do Windows (EXPERIMENTAL)',
    desc: 'Liga o driver NVMe nativo que a Microsoft lançou para o Windows Server 2025: mais leituras por segundo em SSD NVMe. Experimental: alguns programas de SSD deixam de reconhecer o disco. Não liga se o disco estiver criptografado (BitLocker).',
    aplicar: String.raw`
$cript = $false
try { $bl = Get-BitLockerVolume -MountPoint $env:SystemDrive -ErrorAction Stop; $cript = ($bl.ProtectionStatus -eq 'On' -or $bl.VolumeStatus -ne 'FullyDecrypted') } catch { $cript = ((manage-bde -status $env:SystemDrive 2>&1 | Out-String) -match 'Protection On|Proteção Ativada|Proteção ativada') }
if ($cript) { throw 'o disco do Windows está criptografado: por segurança este item não foi aplicado' }
$fo = 'HKLM:\SYSTEM\CurrentControlSet\Policies\Microsoft\FeatureManagement\Overrides'
DefReg $fo '735209102' 1 'DWord'; DefReg $fo '1853569164' 1 'DWord'; DefReg $fo '156965516' 1 'DWord'
foreach ($m in 'Minimal', 'Network') { DefReg "HKLM:\SYSTEM\CurrentControlSet\Control\SafeBoot\$m\{75416E63-5912-4DFA-AE8F-3EFACCAFFB14}" '(default)' 'Storage Disks' 'String' }`,
    reinicio: true,
  },

  // ───────── Atualizações
  {
    id: 'sem_reinicio_auto', cat: 'atualizacoes', nivel: 'seguro', perfis: TODOS,
    nome: 'Sem reinício automático',
    desc: 'O Windows não reinicia sozinho para instalar atualizações enquanto você está usando o PC.',
    regs: [[WU + '\\AU', 'NoAutoRebootWithLoggedOnUsers', 1, 'DWord']],
  },
  {
    id: 'so_seguranca', cat: 'atualizacoes', nivel: 'avancado', perfis: ['maximo'],
    nome: 'Ficar na versão atual do Windows',
    desc: 'Continua recebendo as atualizações de segurança, mas não instala a próxima "grande atualização" do Windows sozinho.',
    aplicar: String.raw`
$cv = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$pv = if ([int]$cv.CurrentBuildNumber -ge 22000) { 'Windows 11' } else { 'Windows 10' }
DefReg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'TargetReleaseVersion' 1 'DWord'
DefReg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'ProductVersion' $pv 'String'
DefReg 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate' 'TargetReleaseVersionInfo' ([string]$cv.DisplayVersion) 'String'`,
  },
];

const PERFIS = [
  { id: 'recomendado', nome: 'Recomendado', desc: 'Seguro para qualquer PC.' },
  { id: 'jogos', nome: 'Gamer', desc: 'Recomendado + ajustes para jogar.' },
  { id: 'pc_fraco', nome: 'PC fraco', desc: 'Pouca memória ou processador antigo: corta tudo que pesa.' },
  { id: 'trabalho', nome: 'Trabalho', desc: 'Rápido e estável, com busca, impressora e avisos funcionando.' },
  { id: 'bateria', nome: 'Notebook na bateria', desc: 'Menos coisas de fundo e mais tempo longe da tomada.' },
  { id: 'maximo', nome: 'Máximo', desc: 'Tudo que faz diferença, inclusive os avançados.' },
];

// Perfis de uso: partem do Recomendado, com itens a mais e a menos
const USO = {
  pc_fraco: { mais: ['efeitos_leves', 'apps_segundo_plano', 'atualizadores_fundo', 'svchost_agrupar', 'ndu', 'servicos_extras2', 'hd_sem_indexacao', 'gpu_intel_painel', 'gpu_amd_painel', 'gpu_nvidia_overlay', 'ia_microsoft', 'reservado_off', 'gpu_prioridade_jogos'], menos: ['ntfs_memoria', 'cache_icones', 'explorer_separado'] },
  trabalho: { mais: ['atualizadores_fundo', 'gpu_nvidia_overlay', 'abrir_este_pc', 'so_seguranca'], menos: ['modo_jogo', 'gravacao_fundo'] },
  bateria: { mais: ['bateria_economia', 'apps_segundo_plano', 'atualizadores_fundo', 'gpu_intel_painel', 'gpu_amd_painel', 'gpu_nvidia_overlay'], menos: ['plano_energia', 'wifi_desempenho', 'modo_jogo'] },
};
for (const [perfil, u] of Object.entries(USO)) {
  for (const it of ITENS) {
    if ((it.perfis.includes('recomendado') && !u.menos.includes(it.id)) || u.mais.includes(it.id)) it.perfis = [...it.perfis, perfil];
  }
}

const temGpu = (info, re) => !!(info && (info.gpus || []).some((g) => re.test(g)));

// Retorna os itens que servem para este PC (info vem de sistema.js)
function filtrar(info) {
  return ITENS.filter((it) => {
    switch (it.requer) {
      case 'ssd': return !!(info && info.sistemaSSD);
      case 'win11': return !!(info && info.win11);
      case 'ram8': return !!(info && info.ramGB >= 7.5);
      case 'desktop': return !(info && info.notebook);
      case 'notebook': return !!(info && info.notebook);
      case 'ram16': return !!(info && info.ramGB >= 15);
      case 'nvidia': return temGpu(info, /nvidia|geforce|quadro|rtx/i);
      case 'amd': return temGpu(info, /amd|radeon|ati /i);
      case 'intel': return temGpu(info, /intel/i);
      case 'lenovo': return /lenovo/i.test((info && info.fabricante) || '');
      case 'hp': return /^(hp|hewlett)/i.test((info && info.fabricante) || '');
      case 'dell': return /dell/i.test((info && info.fabricante) || '');
      case 'acer': return /acer/i.test((info && info.fabricante) || '');
      case 'asus': return /asus/i.test((info && info.fabricante) || '');
      default: return true;
    }
  });
}

// Versão sem os scripts, para mandar à interface
function resumo(it) {
  return { id: it.id, cat: it.cat, nome: it.nome, desc: it.desc, nivel: it.nivel, perfis: it.perfis, reinicio: !!it.reinicio, requer: it.requer || null };
}

module.exports = { CATEGORIAS, ITENS, PERFIS, USO, filtrar, resumo };
