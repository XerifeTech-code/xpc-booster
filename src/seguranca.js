// Segurança: inicialização segura, TPM, BitLocker e VBS (só leitura), programas suspeitos que abrem sozinhos
// e aviso de anticheat antes de desligar proteções que alguns jogos exigem.
const { rodar } = require('./powershell');

// ───────── itens que os anticheats podem exigir ligados
const ITENS_SENSIVEIS = ['vbs_off', 'spectre_off', 'nvme_nativo'];

const PS_PROTECOES = String.raw`
$o = @{}
$o.uefi = Test-Path 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State'
$sb = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State' -Name UEFISecureBootEnabled -ErrorAction SilentlyContinue).UEFISecureBootEnabled
$o.secureBoot = ($sb -eq 1)
try { $t = Get-CimInstance -Namespace root\cimv2\Security\MicrosoftTpm -ClassName Win32_Tpm -ErrorAction Stop; $o.tpm = [bool]$t; if ($t) { $o.tpmLigado = [bool]$t.IsEnabled_InitialValue; $o.tpmVersao = ([string]$t.SpecVersion -split ',')[0].Trim() } } catch { $o.tpmErro = $true }
$o.bitlocker = 'desconhecido'
try {
    $v = Get-CimInstance -Namespace root\cimv2\Security\MicrosoftVolumeEncryption -ClassName Win32_EncryptableVolume -Filter "DriveLetter='$env:SystemDrive'" -ErrorAction Stop
    if ($v) { $o.bitlocker = switch ([int]$v.ProtectionStatus) { 1 { 'ligado' } 0 { $conv = (Invoke-CimMethod -InputObject $v -MethodName GetConversionStatus -ErrorAction SilentlyContinue).ConversionStatus; if ($conv -eq 0) { 'desligado' } else { 'suspenso' } } default { 'desconhecido' } } } else { $o.bitlocker = 'desligado' }
} catch {}
try { $g = Get-CimInstance -Namespace root\Microsoft\Windows\DeviceGuard -ClassName Win32_DeviceGuard -ErrorAction Stop; $o.vbs = ([int]$g.VirtualizationBasedSecurityStatus -eq 2); $o.integridade = (@($g.SecurityServicesRunning) -contains 2) } catch {}
$ac = @()
foreach ($x in @(@('vgc', 'Riot Vanguard'), @('vgk', 'Riot Vanguard'), @('FACEIT', 'FACEIT'), @('FACEITService', 'FACEIT'), @('EAAntiCheatService', 'EA AntiCheat'), @('EasyAntiCheat', 'Easy Anti-Cheat'), @('EasyAntiCheat_EOS', 'Easy Anti-Cheat'), @('BEService', 'BattlEye'), @('atvi-randgrid_sr', 'Ricochet'))) {
    if (Test-Path "HKLM:\SYSTEM\CurrentControlSet\Services\$($x[0])") { $ac += $x[1] }
}
$o.anticheats = @($ac | Select-Object -Unique)
Fim $o
`;

async function protecoes() {
  const r = await rodar(PS_PROTECOES, { tempoMax: 60000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Não consegui ler as proteções.' };
  return { ok: true, ...r.resultado, anticheats: [].concat(r.resultado.anticheats || []) };
}

const REQUISITOS = {
  'Riot Vanguard': 'Pode exigir TPM 2.0, inicialização segura e isolamento do núcleo ligados.',
  FACEIT: 'Exige TPM 2.0 e inicialização segura, e pode exigir a virtualização (VBS).',
  'EA AntiCheat': 'Pode exigir inicialização segura e TPM 2.0.',
  Ricochet: 'Pode exigir TPM 2.0 e inicialização segura.',
  'Easy Anti-Cheat': 'Normalmente funciona, mas pode recusar o sistema sem algumas proteções.',
  BattlEye: 'Normalmente funciona, mas pode recusar o sistema sem algumas proteções.',
};

/** Avisos para mostrar antes de aplicar. Lista vazia = pode aplicar direto. */
function avisosAnticheat(ids, prot) {
  const sens = (ids || []).filter((i) => ITENS_SENSIVEIS.includes(i));
  if (!sens.length) return null;
  const achados = [].concat((prot && prot.anticheats) || []);
  return { itens: sens, anticheats: achados.map((n) => ({ nome: n, texto: REQUISITOS[n] || '' })) };
}

// ───────── programas suspeitos (inicialização e tarefas agendadas)
const PS_SUSPEITOS = String.raw`
$l = New-Object System.Collections.ArrayList
function Caminho([string]$cmd) {
    $c = [Environment]::ExpandEnvironmentVariables($cmd).Trim()
    if ($c -match '^"([^"]+)"') { return $Matches[1] }
    if ($c -match '^(.+?\.(exe|com|bat|cmd|vbs|js|ps1|scr|dll|lnk))(\s|$)') { return $Matches[1] }
    ($c -split '\s+')[0]
}
function Avaliar($tipo, $nome, $cmd, $extra) {
    $p = Caminho $cmd
    if ($p -and $p -notmatch '[\\/]') { $g = Get-Command $p -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1; if ($g) { $p = $g.Source } }
    $existe = [bool]($p -and (Test-Path -LiteralPath $p -ErrorAction SilentlyContinue))
    $ass = 'nenhuma'; $quem = ''
    if ($existe -and $p -notmatch '\.lnk$') { $s = Get-AuthenticodeSignature -LiteralPath $p -ErrorAction SilentlyContinue; if ($s) { $ass = [string]$s.Status; if ($s.SignerCertificate) { $quem = [regex]::Match($s.SignerCertificate.Subject, 'CN="?([^",]+)').Groups[1].Value } } }
    $data = ''; if ($existe) { $data = (Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue).CreationTime.ToString('s') }
    $h = @{ tipo = $tipo; nome = $nome; comando = $cmd; arquivo = [string]$p; existe = $existe; assinatura = $ass; quem = $quem; criado = $data }
    foreach ($k in $extra.Keys) { $h[$k] = $extra[$k] }
    [void]$l.Add($h)
}
$ap = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
Prog 'Vendo os programas que abrem com o Windows...'
foreach ($f in @(@('HKCU', 'Software\Microsoft\Windows\CurrentVersion\Run', "$ap\Run"), @('HKLM', 'Software\Microsoft\Windows\CurrentVersion\Run', "$ap\Run"), @('HKLM', 'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run', "$ap\Run32"))) {
    $k = Get-Item -LiteralPath "$($f[0]):\$($f[1])" -ErrorAction SilentlyContinue
    if (-not $k) { continue }
    foreach ($n in $k.GetValueNames()) {
        if (-not $n) { continue }
        $v = (Get-ItemProperty -LiteralPath "$($f[0]):\$($f[2])" -Name $n -ErrorAction SilentlyContinue).$n
        if ($v -is [byte[]] -and ($v[0] -band 1)) { continue }
        Avaliar 'inicio' $n ([string]$k.GetValue($n)) @{}
    }
}
Prog 'Vendo as tarefas agendadas...'
foreach ($t in (Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.TaskPath -notlike '\Microsoft\*' -and [string]$_.State -ne 'Disabled' })) {
    $a = @($t.Actions | Where-Object { $_.Execute }) | Select-Object -First 1
    if (-not $a) { continue }
    Avaliar 'tarefa' $t.TaskName ("$($a.Execute) $($a.Arguments)".Trim()) @{ caminho = $t.TaskPath }
}
Fim @{ itens = @($l) }
`;

const NOSSO = /xpc booster/i;
/** Pontua um item. Não é antivírus: aponta sinais comuns de programa indesejado. */
function avaliar(i) {
  const m = [];
  let p = 0;
  const cmd = String(i.comando || '');
  const arq = String(i.arquivo || '');
  if (NOSSO.test(i.nome + cmd)) return { pontos: 0, motivos: [] };
  if (/-e(nc|ncodedcommand|c)?\s+[A-Za-z0-9+/=]{40,}/i.test(cmd)) { p += 4; m.push('comando escondido em código'); }
  if (/powershell|pwsh/i.test(cmd) && /(downloadstring|invoke-webrequest|\biwr\b|\birm\b|\biex\b|webclient)/i.test(cmd)) { p += 4; m.push('baixa e roda algo da internet'); }
  if (/mshta(\.exe)?\s|regsvr32.+(http|scrobj)|rundll32.+(javascript|http)|bitsadmin|certutil.+(urlcache|decode)/i.test(cmd)) { p += 4; m.push('usa uma ferramenta do Windows de um jeito incomum'); }
  if (/\\(temp|tmp)\\/i.test(arq)) { p += 3; m.push('roda da pasta temporária'); }
  if (/\\users\\public\\|\\programdata\\[^\\]+\.(exe|vbs|js|bat|cmd|ps1)$|\\appdata\\(roaming|local)\\[^\\]+\.(exe|vbs|js|bat|cmd|ps1)$/i.test(arq)) { p += 2; m.push('fica solto em uma pasta incomum'); }
  if (/\.(vbs|js|bat|cmd|ps1|scr)$/i.test(arq)) { p += 1; m.push('é um script'); }
  if (i.existe && /\.(exe|scr|com)$/i.test(arq)) {
    if (i.assinatura === 'HashMismatch') { p += 4; m.push('o arquivo foi alterado depois de assinado'); }
    else if (i.assinatura !== 'Valid') { p += 1; m.push('sem assinatura digital'); }
  }
  if (!i.existe && arq) { m.push('o arquivo não existe mais (sobra de programa)'); }
  if (/^[a-z0-9]{12,}$/i.test(i.nome) && /\d/.test(i.nome) && /[a-z]/i.test(i.nome)) { p += 1; m.push('nome sem sentido'); }
  return { pontos: p, motivos: m };
}

async function suspeitos(aoProgresso) {
  const r = await rodar(PS_SUSPEITOS, { aoProgresso, tempoMax: 5 * 60 * 1000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Não consegui verificar.' };
  const itens = [].concat(r.resultado.itens || []).map((i) => ({ ...i, ...avaliar(i), id: `seg:${i.tipo}:${i.caminho || ''}${i.nome}` }));
  const lista = itens.filter((i) => i.pontos >= 2 || (!i.existe && i.arquivo && i.motivos.length))
    .map((i) => ({ ...i, nivel: i.pontos >= 4 ? 'alto' : i.pontos >= 2 ? 'medio' : 'sobra' }))
    .sort((a, b) => b.pontos - a.pontos);
  return { ok: true, verificados: itens.length, lista };
}

/** Desligar vira um item do motor: fica na cópia de segurança e dá para voltar pelo Histórico. */
function itemDoMotor(s) {
  return s.tipo === 'tarefa' ? { id: s.id, nome: `Desligado na segurança: ${s.nome}`, tarefas: [`${s.caminho || '\\'}${s.nome}`] }
    : { id: s.id, nome: `Desligado na segurança: ${s.nome}`, inicio: [s.nome] };
}

async function varrerDefender() {
  const r = await rodar(String.raw`
$s = Get-MpComputerStatus -ErrorAction SilentlyContinue
if (-not $s -or -not $s.AntivirusEnabled) { Fim @{ ok = $false; msg = 'O antivírus do Windows está desligado neste PC. Use o antivírus que você tem instalado.' }; return }
$antes = @(Get-MpThreatDetection -ErrorAction SilentlyContinue).Count
Prog 'O antivírus do Windows está verificando o PC (alguns minutos)...'
try { Start-MpScan -ScanType QuickScan -ErrorAction Stop } catch { Fim @{ ok = $false; msg = 'A verificação não terminou. Tente de novo em alguns minutos.' }; return }
$n = @(Get-MpThreatDetection -ErrorAction SilentlyContinue).Count - $antes
Fim @{ ok = $true; msg = $(if ($n -gt 0) { "Verificação concluída: $n ameaça(s) encontrada(s). Abra a Segurança do Windows para ver." } else { 'Verificação concluída: nenhuma ameaça encontrada.' }) }`, { tempoMax: 60 * 60 * 1000, aoProgresso: varrerDefender.aoProgresso });
  return r.ok ? r.resultado : { ok: false, msg: r.erros || 'Falhou.' };
}

module.exports = { protecoes, avisosAnticheat, ITENS_SENSIVEIS, suspeitos, avaliar, itemDoMotor, varrerDefender, PS_PROTECOES, PS_SUSPEITOS };
