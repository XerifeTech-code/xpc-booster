// Tradutor de tela azul: lê os registros do Windows e explica cada código em português simples.
const { rodar } = require('./powershell');

const PS = String.raw`
$desde = (Get-Date).AddDays(-180)
$l = New-Object System.Collections.ArrayList
foreach ($e in @(Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-WER-SystemErrorReporting'; Id = 1001; StartTime = $desde } -MaxEvents 30 -ErrorAction SilentlyContinue)) {
    if (-not $e) { continue }
    $txt = [string]$e.Properties[0].Value + ' ' + [string]$e.Message
    $m = [regex]::Match($txt, '0x[0-9a-fA-F]{8,16}')
    if ($m.Success) { [void]$l.Add(@{ quando = $e.TimeCreated.ToString('s'); codigo = [int64]$m.Value; tipo = 'azul' }) }
}
$quedas = New-Object System.Collections.ArrayList
foreach ($e in @(Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Kernel-Power'; Id = 41; StartTime = $desde } -MaxEvents 30 -ErrorAction SilentlyContinue)) {
    if (-not $e) { continue }
    $x = [xml]$e.ToXml()
    $b = [int64](($x.Event.EventData.Data | Where-Object { $_.Name -eq 'BugcheckCode' }).'#text')
    if ($b -eq 0) { [void]$quedas.Add($e.TimeCreated.ToString('s')) }
    elseif (-not (@($l) | Where-Object { $_.codigo -eq $b -and [math]::Abs(([datetime]$_.quando - $e.TimeCreated).TotalMinutes) -lt 15 })) { [void]$l.Add(@{ quando = $e.TimeCreated.ToString('s'); codigo = $b; tipo = 'azul' }) }
}
$apps = @(Get-WinEvent -FilterHashtable @{ LogName = 'Application'; ProviderName = 'Application Error'; Id = 1000; StartTime = (Get-Date).AddDays(-30) } -MaxEvents 200 -ErrorAction SilentlyContinue | Where-Object { $_ } | ForEach-Object { [string]$_.Properties[0].Value } | Where-Object { $_ } | Group-Object | Sort-Object Count -Descending | Select-Object -First 5 | ForEach-Object { @{ nome = $_.Name; vezes = $_.Count } })
Fim @{ telas = @($l); quedas = @($quedas); apps = @($apps) }
`;

// causa: o que costuma provocar; fazer: passo prático; acao: tela ou ferramenta do programa que ajuda
const T = (tela, rotulo) => ({ tipo: 'tela', alvo: tela, rotulo });
const F = (id, rotulo) => ({ tipo: 'ferramenta', alvo: id, rotulo });
const DRV = T('drivers', 'Procurar drivers');
const REP = F('reparar_windows', 'Reparar o Windows');
const RAM = F('teste_memoria', 'Testar a memória');
const VID = T('gpu', 'Abrir Placa de vídeo');
const CODIGOS = {
  0x0A: ['IRQL_NOT_LESS_OR_EQUAL', 'Um driver mexeu onde não devia na memória.', 'Atualize os drivers (principalmente rede e vídeo). Se continuar, teste a memória RAM.', DRV],
  0x1A: ['MEMORY_MANAGEMENT', 'O Windows encontrou erro na memória.', 'Teste a memória RAM. Se tiver dois pentes, tente usar um de cada vez.', RAM],
  0x1E: ['KMODE_EXCEPTION_NOT_HANDLED', 'Um driver ou programa do sistema falhou.', 'Atualize os drivers e desinstale o último programa ou driver que você instalou.', DRV],
  0x24: ['NTFS_FILE_SYSTEM', 'Erro no disco ou nos arquivos dele.', 'Faça uma cópia dos seus arquivos e veja a saúde do disco no Início.', REP],
  0x3B: ['SYSTEM_SERVICE_EXCEPTION', 'Um driver falhou, quase sempre o de vídeo ou o de um antivírus.', 'Atualize o driver de vídeo e repare os arquivos do Windows.', DRV],
  0x50: ['PAGE_FAULT_IN_NONPAGED_AREA', 'Memória com defeito ou driver ruim.', 'Teste a memória RAM e atualize os drivers.', RAM],
  0x7A: ['KERNEL_DATA_INPAGE_ERROR', 'O Windows não conseguiu ler o disco.', 'Faça uma cópia dos seus arquivos já. Confira o cabo e a saúde do disco.', null],
  0x7B: ['INACCESSIBLE_BOOT_DEVICE', 'O Windows não achou o disco ao ligar.', 'Aconteceu depois de mudar algo na BIOS ou no driver do disco? Volte como estava.', null],
  0x7E: ['SYSTEM_THREAD_EXCEPTION_NOT_HANDLED', 'Um driver travou o sistema.', 'Atualize os drivers, começando pelo de vídeo.', DRV],
  0x7F: ['UNEXPECTED_KERNEL_MODE_TRAP', 'Costuma ser memória, calor ou overclock.', 'Desfaça overclock, limpe a poeira e teste a memória RAM.', RAM],
  0x9F: ['DRIVER_POWER_STATE_FAILURE', 'Um aparelho não acordou depois da suspensão.', 'Atualize os drivers de rede, Bluetooth e vídeo.', DRV],
  0xA0: ['INTERNAL_POWER_ERROR', 'Problema com energia ou hibernação.', 'Atualize a BIOS e os drivers do fabricante.', DRV],
  0xBE: ['ATTEMPTED_WRITE_TO_READONLY_MEMORY', 'Um driver tentou gravar em lugar proibido.', 'Atualize os drivers instalados por último.', DRV],
  0xC2: ['BAD_POOL_CALLER', 'Um driver usou a memória do jeito errado.', 'Atualize os drivers. Se continuar, teste a memória RAM.', DRV],
  0xC4: ['DRIVER_VERIFIER_DETECTED_VIOLATION', 'O verificador de drivers achou um driver com defeito.', 'Atualize ou remova o driver instalado por último.', DRV],
  0xC5: ['DRIVER_CORRUPTED_EXPOOL', 'Um driver estragou a memória do sistema.', 'Atualize os drivers.', DRV],
  0xD1: ['DRIVER_IRQL_NOT_LESS_OR_EQUAL', 'Um driver falhou, muitas vezes o da rede ou do Wi-Fi.', 'Atualize os drivers de rede e de vídeo.', DRV],
  0xEF: ['CRITICAL_PROCESS_DIED', 'Uma parte essencial do Windows parou.', 'Repare os arquivos do Windows e veja a saúde do disco.', REP],
  0xF4: ['CRITICAL_OBJECT_TERMINATION', 'Uma parte essencial do Windows parou, às vezes por falha no disco.', 'Confira a saúde do disco e repare o Windows.', REP],
  0xF7: ['DRIVER_OVERRAN_STACK_BUFFER', 'Um driver ultrapassou o limite de memória.', 'Atualize os drivers e faça uma verificação com o antivírus.', DRV],
  0xFC: ['ATTEMPTED_EXECUTE_OF_NOEXECUTE_MEMORY', 'Driver com defeito ou incompatível.', 'Atualize ou remova o driver instalado por último.', DRV],
  0x101: ['CLOCK_WATCHDOG_TIMEOUT', 'Um núcleo do processador parou de responder.', 'Desfaça overclock, confira a temperatura e atualize a BIOS.', null],
  0x109: ['CRITICAL_STRUCTURE_CORRUPTION', 'Memória com defeito ou driver mexendo no sistema.', 'Teste a memória RAM e atualize os drivers.', RAM],
  0x10E: ['VIDEO_MEMORY_MANAGEMENT_INTERNAL', 'Falha na memória da placa de vídeo.', 'Reinstale o driver de vídeo e desfaça overclock da placa.', VID],
  0x113: ['VIDEO_DXGKRNL_FATAL_ERROR', 'Falha no sistema de vídeo do Windows.', 'Atualize o driver de vídeo.', VID],
  0x116: ['VIDEO_TDR_FAILURE', 'A placa de vídeo parou de responder.', 'Atualize o driver de vídeo, confira a temperatura e desfaça overclock.', VID],
  0x119: ['VIDEO_SCHEDULER_INTERNAL_ERROR', 'Erro no driver ou na placa de vídeo.', 'Atualize o driver de vídeo e desfaça overclock.', VID],
  0x124: ['WHEA_UNCORRECTABLE_ERROR', 'O próprio hardware avisou de um erro: processador, energia ou calor.', 'Desfaça overclock, confira a temperatura e a fonte de energia.', null],
  0x12B: ['FAULTY_HARDWARE_CORRUPTED_PAGE', 'Memória RAM com defeito.', 'Teste a memória RAM e troque o pente com problema.', RAM],
  0x133: ['DPC_WATCHDOG_VIOLATION', 'Um driver demorou demais, muitas vezes o do SSD.', 'Atualize os drivers do SSD e do chipset.', DRV],
  0x139: ['KERNEL_SECURITY_CHECK_FAILURE', 'O Windows achou dados corrompidos na memória.', 'Atualize os drivers, repare o Windows e teste a memória.', REP],
  0x13A: ['KERNEL_MODE_HEAP_CORRUPTION', 'Um driver estragou a memória, muitas vezes o de vídeo.', 'Atualize o driver de vídeo.', VID],
  0x141: ['VIDEO_ENGINE_TIMEOUT_DETECTED', 'A placa de vídeo travou por um instante.', 'Atualize o driver de vídeo e confira a temperatura.', VID],
  0x144: ['BUGCODE_USB3_DRIVER', 'Um aparelho USB causou a falha.', 'Desligue os aparelhos USB e ligue um de cada vez para achar o culpado.', DRV],
  0x154: ['UNEXPECTED_STORE_EXCEPTION', 'Falha ao ler o disco ou a memória.', 'Confira a saúde do disco e repare o Windows.', REP],
  0x15F: ['CONNECTED_STANDBY_WATCHDOG_TIMEOUT', 'O PC travou ao entrar em suspensão.', 'Atualize os drivers de rede e a BIOS.', DRV],
  0x1CA: ['SYNTHETIC_WATCHDOG_TIMEOUT', 'O sistema inteiro parou de responder.', 'Desfaça overclock e atualize a BIOS.', null],
};

function explicar(codigo) {
  const c = Number(codigo) & 0xFFFFFFF;   // 0x1000007E e parecidos são variações do mesmo erro
  const t = CODIGOS[Number(codigo)] || CODIGOS[c];
  const hex = '0x' + Number(codigo).toString(16).toUpperCase().padStart(2, '0');
  if (!t) return { hex, nome: 'Código pouco comum', causa: 'Este código não está na nossa lista.', fazer: 'Atualize os drivers, repare o Windows e desfaça overclock. Se voltar a acontecer, procure o código na internet.', acao: DRV };
  return { hex, nome: t[0], causa: t[1], fazer: t[2], acao: t[3] };
}

/** Junta as repetições do mesmo código */
function agrupar(telas) {
  const m = new Map();
  for (const t of [].concat(telas || [])) {
    const g = m.get(t.codigo) || { ...explicar(t.codigo), vezes: 0, ultima: '' };
    g.vezes++; if (t.quando > g.ultima) g.ultima = t.quando;
    m.set(t.codigo, g);
  }
  return [...m.values()].sort((a, b) => (a.ultima < b.ultima ? 1 : -1));
}

async function verificar() {
  const r = await rodar(PS, { tempoMax: 120000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Não consegui ler os registros do Windows.' };
  return { ok: true, telas: agrupar(r.resultado.telas), quedas: [].concat(r.resultado.quedas || []), apps: [].concat(r.resultado.apps || []) };
}

module.exports = { verificar, explicar, agrupar, CODIGOS, PS };
