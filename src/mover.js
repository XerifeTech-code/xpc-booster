// Mover jogos e pastas para outro disco sem quebrar atalhos: copia, confere, e deixa no lugar antigo uma
// "ligação" (junction) apontando para o lugar novo. A pasta original só é apagada depois de tudo conferido.
const fs = require('fs');
const path = require('path');
const { rodar, PASTA_DADOS } = require('./powershell');

const ARQ = path.join(PASTA_DADOS, 'movidos.json');
const ler = () => { try { const d = JSON.parse(fs.readFileSync(ARQ, 'utf8')); return Array.isArray(d) ? d : []; } catch (_) { return []; } };
const gravar = (l) => { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify(l, null, 1)); };

/** Pastas que nunca podem ser movidas. Devolve o motivo, ou null se pode. */
function motivoProibido(p, env = process.env) {
  const n = path.win32.normalize(String(p || '')).replace(/\\+$/, '').toLowerCase();
  if (!/^[a-z]:\\[^\\]/.test(n)) return 'Escolha uma pasta dentro de um disco (não o disco inteiro).';
  const win = String(env.SystemRoot || 'C:\\Windows').toLowerCase();
  const pf = [env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData, env.USERPROFILE, env.PUBLIC, env.APPDATA, env.LOCALAPPDATA].filter(Boolean).map((x) => x.toLowerCase());
  if (n === win || n.startsWith(win + '\\')) return 'Esta pasta é do Windows e não pode ser movida.';
  if (pf.includes(n) || /^[a-z]:\\(users|usuários|program files|program files \(x86\)|programdata|recovery|\$recycle\.bin|system volume information)$/.test(n)) return 'Esta pasta é usada pelo Windows inteiro. Escolha uma pasta dentro dela.';
  if (pf.some((x) => x.startsWith(n + '\\'))) return 'Dentro desta pasta há pastas do Windows. Escolha uma pasta menor.';
  if (/\\(windowsapps|xboxgames|modifiablewindowsapps)(\\|$)/.test(n)) return 'Jogos do Xbox/Microsoft Store devem ser movidos pelo aplicativo Xbox.';
  if (/\\(appdata\\(local|roaming|locallow)|common files)$/.test(n)) return 'Esta pasta é usada por vários programas e não pode ser movida.';
  return null;
}

const PS_COMUM = String.raw`
function Medir($p) { $n = 0; [int64]$b = 0; foreach ($f in (Get-ChildItem -LiteralPath $p -Recurse -Force -File -ErrorAction SilentlyContinue)) { $n++; $b += $f.Length }; @($n, $b) }
# Algo que a cópia não levaria: ligações para outras pastas, arquivos só na nuvem ou sem permissão de leitura
function Impede($p) {
    $er = @()
    $lig = Get-ChildItem -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue -ErrorVariable er | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint } | Select-Object -First 1
    if ($lig) { return 'Dentro desta pasta há ligações para outros lugares ou arquivos que estão só na nuvem. Por segurança, ela não pode ser movida.' }
    if ($er.Count) { return 'O Windows não deixou ler tudo nesta pasta. Por segurança, ela não pode ser movida.' }
    $null
}
function Copiar($de, $para, [int64]$total) {
    $log = Join-Path $env:TEMP ('xpc-mover-' + $PID + '.log')
    $p = Start-Process robocopy.exe -ArgumentList "\"$de\"", "\"$para\"", '/E', '/COPY:DAT', '/DCOPY:DAT', '/R:1', '/W:1', '/MT:8', '/XJ', '/NFL', '/NDL', '/NP', "/LOG:\"$log\"" -PassThru -WindowStyle Hidden
    $null = $p.Handle
    $d = New-Object IO.DriveInfo ($para.Substring(0, 1)); $livre0 = $d.AvailableFreeSpace
    while (-not $p.HasExited) { Start-Sleep -Seconds 1; if ($total -gt 0) { $pc = [math]::Min(99, [math]::Max(0, [math]::Round(($livre0 - $d.AvailableFreeSpace) / $total * 100))); Prog "Copiando: $pc%" } }
    Remove-Item -LiteralPath $log -Force -ErrorAction SilentlyContinue
    $p.ExitCode
}
`.replace(/\\"/g, '`"');

const PS_MOVER = PS_COMUM + String.raw`
$de = $Entrada.de.TrimEnd('\'); $para = $Entrada.para.TrimEnd('\'); $velha = "$de.xpc-antigo"
function Falha($m) { Fim @{ ok = $false; erro = $m } }
$it = Get-Item -LiteralPath $de -Force -ErrorAction SilentlyContinue
if (-not $it -or -not $it.PSIsContainer) { Falha 'A pasta não existe mais.'; return }
if ($it.Attributes -band [IO.FileAttributes]::ReparsePoint) { Falha 'Esta pasta já é uma ligação para outro lugar.'; return }
if ((Test-Path -LiteralPath $para) -or (Test-Path -LiteralPath $velha)) { Falha 'Já existe uma pasta com este nome no destino.'; return }
$vol = Get-Volume -DriveLetter $para.Substring(0, 1) -ErrorAction SilentlyContinue
if (-not $vol -or $vol.DriveType -ne 'Fixed' -or $vol.FileSystem -notin 'NTFS', 'ReFS') { Falha 'O disco de destino precisa ser interno (ou fixo) e estar em NTFS.'; return }
Prog 'Medindo a pasta...'
$imp = Impede $de; if ($imp) { Falha $imp; return }
$m = Medir $de
if ($vol.SizeRemaining -lt ($m[1] + 2GB)) { Falha 'Não há espaço suficiente no outro disco.'; return }
$cod = Copiar $de $para $m[1]
Prog 'Conferindo a cópia...'
$c = if (Test-Path -LiteralPath $para) { Medir $para } else { @(0, 0) }
if ($cod -ge 8 -or $c[0] -ne $m[0] -or $c[1] -ne $m[1]) { Remove-Item -LiteralPath $para -Recurse -Force -ErrorAction SilentlyContinue; Falha 'A cópia não ficou igual ao original, então nada foi mudado. Feche o jogo e tente de novo.'; return }
Prog 'Ligando o lugar antigo ao novo...'
try { Rename-Item -LiteralPath $de -NewName (Split-Path $velha -Leaf) -ErrorAction Stop } catch { Remove-Item -LiteralPath $para -Recurse -Force -ErrorAction SilentlyContinue; Falha 'A pasta está em uso. Feche o jogo e a loja dele e tente de novo. Nada foi mudado.'; return }
try {
    New-Item -ItemType Junction -Path $de -Value $para -ErrorAction Stop | Out-Null
    if ((Medir2 $de) -ne $m[0]) { throw 'conferência' }
} catch {
    if (Test-Path -LiteralPath $de) { [IO.Directory]::Delete($de) }
    Rename-Item -LiteralPath $velha -NewName (Split-Path $de -Leaf)
    Remove-Item -LiteralPath $para -Recurse -Force -ErrorAction SilentlyContinue
    Falha 'Não consegui criar a ligação. Voltei tudo como estava.'; return
}
Prog 'Apagando a cópia antiga...'
Remove-Item -LiteralPath $velha -Recurse -Force -ErrorAction SilentlyContinue
Fim @{ ok = $true; bytes = $m[1]; arquivos = $m[0]; sobrou = (Test-Path -LiteralPath $velha) }
`.replace('function Falha', "function Medir2($p) { @(Get-ChildItem -LiteralPath $p -Recurse -Force -File -ErrorAction SilentlyContinue).Count }\nfunction Falha");

const PS_VOLTAR = PS_COMUM + String.raw`
$de = $Entrada.de.TrimEnd('\'); $para = $Entrada.para.TrimEnd('\'); $nova = "$de.xpc-voltando"
function Falha($m) { Fim @{ ok = $false; erro = $m } }
$it = Get-Item -LiteralPath $de -Force -ErrorAction SilentlyContinue
if ($it -and -not ($it.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Falha 'O lugar original já tem uma pasta de verdade. Não mexi em nada.'; return }
if (-not (Test-Path -LiteralPath $para)) { Falha 'A pasta não está mais no outro disco.'; return }
Prog 'Medindo a pasta...'
$imp = Impede $para; if ($imp) { Falha $imp; return }
$m = Medir $para
$vol = Get-Volume -DriveLetter $de.Substring(0, 1)
if ($vol.SizeRemaining -lt ($m[1] + 2GB)) { Falha 'Não há espaço suficiente no disco original.'; return }
if (Test-Path -LiteralPath $nova) { Remove-Item -LiteralPath $nova -Recurse -Force -ErrorAction SilentlyContinue }
$cod = Copiar $para $nova $m[1]
Prog 'Conferindo a cópia...'
$c = if (Test-Path -LiteralPath $nova) { Medir $nova } else { @(0, 0) }
if ($cod -ge 8 -or $c[0] -ne $m[0] -or $c[1] -ne $m[1]) { Remove-Item -LiteralPath $nova -Recurse -Force -ErrorAction SilentlyContinue; Falha 'A cópia não ficou igual, então nada foi mudado. Feche o jogo e tente de novo.'; return }
try { if ($it) { [IO.Directory]::Delete($de) }; Rename-Item -LiteralPath $nova -NewName (Split-Path $de -Leaf) -ErrorAction Stop }
catch { if (-not (Test-Path -LiteralPath $de)) { New-Item -ItemType Junction -Path $de -Value $para | Out-Null }; Remove-Item -LiteralPath $nova -Recurse -Force -ErrorAction SilentlyContinue; Falha 'A pasta está em uso. Feche o jogo e tente de novo. Nada foi mudado.'; return }
Prog 'Apagando a cópia do outro disco...'
Remove-Item -LiteralPath $para -Recurse -Force -ErrorAction SilentlyContinue
Fim @{ ok = $true; bytes = $m[1] }
`;

async function mover(de, disco, aoProgresso) {
  de = path.win32.normalize(String(de || '')).replace(/\\+$/, '');
  const pq = motivoProibido(de);
  if (pq) return { ok: false, erro: pq };
  const l = String(disco || '').slice(0, 1).toUpperCase();
  if (!/^[A-Z]$/.test(l)) return { ok: false, erro: 'Escolha o disco de destino.' };
  if (l === de[0].toUpperCase()) return { ok: false, erro: 'A pasta já está neste disco.' };
  if (ler().some((m) => m.para.toLowerCase().startsWith(de.toLowerCase() + '\\') || de.toLowerCase().startsWith(m.para.toLowerCase()))) return { ok: false, erro: 'Esta pasta já foi movida pelo XPC Booster.' };
  const para = `${l}:\\Movidos pelo XPC Booster\\${path.win32.basename(de)}`;
  const r = await rodar(PS_MOVER, { entrada: { de, para }, aoProgresso, tempoMax: 6 * 60 * 60 * 1000 });
  if (!r.ok || !r.resultado.ok) return { ok: false, erro: (r.resultado && r.resultado.erro) || r.erros || 'Não foi possível mover.' };
  gravar([...ler(), { de, para, bytes: r.resultado.bytes, quando: new Date().toISOString() }]);
  return { ok: true, ...r.resultado, para };
}

async function voltar(de, aoProgresso) {
  const m = ler().find((x) => x.de === de);
  if (!m) return { ok: false, erro: 'Não encontrei este registro.' };
  const r = await rodar(PS_VOLTAR, { entrada: { de: m.de, para: m.para }, aoProgresso, tempoMax: 6 * 60 * 60 * 1000 });
  if (!r.ok || !r.resultado.ok) return { ok: false, erro: (r.resultado && r.resultado.erro) || r.erros || 'Não foi possível voltar.' };
  gravar(ler().filter((x) => x.de !== de));
  return { ok: true };
}

module.exports = { mover, voltar, ler, motivoProibido, PS_MOVER, PS_VOLTAR };
