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
  { id: 'gpu', nome: 'Placa de vídeo (limpeza)', icone: '🎴' },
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
    tarefas: ['AMDLinkUpdate', 'AMDInstallLauncher', '*User Experience Program*', 'AUEP*'],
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
  { id: 'jogos', nome: 'Jogos', desc: 'Recomendado + ajustes para jogar.' },
  { id: 'maximo', nome: 'Máximo', desc: 'Tudo que faz diferença, inclusive os avançados.' },
];

const temGpu = (info, re) => !!(info && (info.gpus || []).some((g) => re.test(g)));

// Retorna os itens que servem para este PC (info vem de sistema.js)
function filtrar(info) {
  return ITENS.filter((it) => {
    switch (it.requer) {
      case 'ssd': return !!(info && info.sistemaSSD);
      case 'win11': return !!(info && info.win11);
      case 'ram8': return !!(info && info.ramGB >= 7.5);
      case 'desktop': return !(info && info.notebook);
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
  return { id: it.id, cat: it.cat, nome: it.nome, desc: it.desc, nivel: it.nivel, perfis: it.perfis, reinicio: !!it.reinicio };
}

module.exports = { CATEGORIAS, ITENS, PERFIS, filtrar, resumo };
