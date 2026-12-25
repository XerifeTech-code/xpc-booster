// Atualizador automático: compara a versão do programa com a última versão (Release) do GitHub,
// baixa o arquivo certo (instalador ou portátil), confere o SHA-256 publicado e troca a versão.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO = 'XerifeTech-code/xpc-booster';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const PASTA = process.env.XPC_ATUALIZACAO_PASTA || path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'XPC Booster', 'atualizacao');   // a variável é só para testes

// "v1.10.2" > "v1.9.9"
function comparar(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}

// Portátil: o electron-builder informa o .exe original nesta variável
function tipoInstalacao() { return process.env.PORTABLE_EXECUTABLE_FILE ? 'portatil' : 'instalado'; }

// A API do GitHub só aceita 60 consultas por hora de cada internet. Quando ela recusa, usa o feed público, que não tem limite.
const CAB = { 'User-Agent': 'XPC-Booster-atualizador', Accept: 'application/vnd.github+json' };
const FEED = `https://github.com/${REPO}/releases.atom`;
const limparHtml = (h) => String(h || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<li>/gi, '• ').replace(/<[^>]+>/g, '').replace(/\n\s*\n+/g, '\n\n').trim();
/** Lê o feed e devolve as versões no mesmo formato da API (os arquivos têm sempre o mesmo nome) */
function lerFeed(xml) {
  return String(xml || '').split('<entry>').slice(1).map((e) => {
    const tag = (/releases\/tag\/([\w.-]+)/.exec(e) || [])[1];
    if (!tag) return null;
    const arq = (n) => ({ name: n, size: 0, browser_download_url: `https://github.com/${REPO}/releases/download/${tag}/${n}` });
    return { tag_name: tag, body: limparHtml((/<content[^>]*>([\s\S]*?)<\/content>/.exec(e) || [])[1]), assets: ['XPC-Booster-Instalador.exe', 'XPC-Booster-Portatil.exe'].flatMap((n) => [arq(n), arq(n + '.sha256')]) };
  }).filter(Boolean);
}
async function listar(net) {
  try {
    const r = await net.fetch(API.replace('/latest', '?per_page=20'), { headers: CAB, cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch (_) {}
  const r = await net.fetch(FEED, { headers: { 'User-Agent': CAB['User-Agent'] }, cache: 'no-store' });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  return lerFeed(await r.text());
}
/** Confere se o arquivo existe mesmo e descobre o tamanho (o feed não informa) */
async function completar(net, info) {
  if (!info || !info.url || info.tamanhoMB) return info;
  const r = await net.fetch(info.url, { method: 'HEAD', headers: { 'User-Agent': CAB['User-Agent'] } });
  if (!r.ok) return null;
  return { ...info, tamanhoMB: Math.round((Number(r.headers.get('content-length')) || 0) / 1048576) };
}

async function verificar(net, versaoAtual) {
  const lista = [].concat(await listar(net)).filter((x) => x && !x.draft && !x.prerelease).sort((a, b) => comparar(b.tag_name, a.tag_name));
  if (!lista.length) throw new Error('nenhuma versão publicada');
  const d = descrever(lista[0], versaoAtual);
  return (d.temNova && await completar(net, d)) || { ...d, temNova: false };
}

function descrever(rel, versaoAtual) {
  const versao = String(rel.tag_name || '').replace(/^v/i, '');
  const tipo = tipoInstalacao();
  const nome = tipo === 'portatil' ? 'XPC-Booster-Portatil.exe' : 'XPC-Booster-Instalador.exe';
  const ativo = (rel.assets || []).find((a) => a.name === nome);
  const hash = (rel.assets || []).find((a) => a.name === nome + '.sha256');
  const notas = String(rel.body || '');
  return {
    temNova: !!(versao && ativo && comparar(versao, versaoAtual) > 0),
    versao, atual: versaoAtual, tipo,
    obrigatoria: /\[obrigat[óo]ria\]/i.test(notas),
    notas: notas.replace(/\[obrigat[óo]ria\]/ig, '').trim().slice(0, 4000),
    tamanhoMB: ativo ? Math.round(ativo.size / 1048576) : 0,
    url: ativo && ativo.browser_download_url, urlHash: hash && hash.browser_download_url, nome,
  };
}

/** Versão publicada logo antes da atual (para voltar se uma atualização der problema). */
async function anterior(net, versaoAtual) { return completar(net, escolherAnterior(await listar(net), versaoAtual)); }
function escolherAnterior(lista, versaoAtual) {
  return [].concat(lista || []).filter((x) => x && !x.draft && !x.prerelease).map((x) => descrever(x, versaoAtual))
    .filter((x) => x.url && x.urlHash && comparar(x.versao, versaoAtual) < 0 && comparar(x.versao, '1.5.1') >= 0)   // antes da 1.5.1 o portátil não abria como administrador
    .sort((a, b) => comparar(b.versao, a.versao))[0] || null;
}

async function baixar(net, url, destino, aoProgresso) {
  const r = await net.fetch(url, { headers: { 'User-Agent': 'XPC-Booster-atualizador' } });
  if (!r.ok || !r.body) throw new Error(`download falhou (${r.status})`);
  const total = Number(r.headers.get('content-length')) || 0;
  const tmp = destino + '.baixando';
  const out = fs.createWriteStream(tmp);
  const leitor = r.body.getReader();
  let feito = 0, ultimo = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    if (!out.write(Buffer.from(value))) await new Promise((ok) => out.once('drain', ok));
    feito += value.length;
    if (aoProgresso && Date.now() - ultimo > 400) { ultimo = Date.now(); aoProgresso(total ? `Baixando atualização: ${Math.round((feito / total) * 100)}%` : `Baixando atualização: ${Math.round(feito / 1048576)} MB`); }
  }
  await new Promise((ok, erro) => out.end((e) => (e ? erro(e) : ok())));
  fs.renameSync(tmp, destino);
}

function sha256(arq) {
  return new Promise((ok, erro) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(arq).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex').toUpperCase())).on('error', erro);
  });
}

// Baixa, confere e deixa tudo pronto. Devolve uma função que troca a versão (chamar e depois fechar o app).
async function preparar(net, info, aoProgresso) {
  if (!info || !info.url) throw new Error('não há atualização para baixar');
  if (!info.urlHash) throw new Error('a versão nova não tem o arquivo de conferência (SHA-256): por segurança não vou instalar');
  fs.mkdirSync(PASTA, { recursive: true });
  for (const f of fs.readdirSync(PASTA)) { try { fs.rmSync(path.join(PASTA, f), { force: true }); } catch (_) {} }
  const arq = path.join(PASTA, `${info.versao}-${info.nome}`);
  aoProgresso && aoProgresso('Conferindo a versão nova...');
  const rh = await net.fetch(info.urlHash, { headers: { 'User-Agent': 'XPC-Booster-atualizador' } });
  const esperado = (await rh.text()).trim().split(/\s+/)[0].toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(esperado)) throw new Error('arquivo de conferência inválido');
  await baixar(net, info.url, arq, aoProgresso);
  aoProgresso && aoProgresso('Conferindo o arquivo baixado...');
  const real = await sha256(arq);
  if (real !== esperado) { fs.rmSync(arq, { force: true }); throw new Error('o arquivo baixado não confere com o oficial (SHA-256). Nada foi instalado.'); }
  return () => trocar(info.tipo, arq);
}

// A troca é feita por uma TAREFA AGENDADA de uso único: ela roda separada do programa (que vai fechar),
// na sessão do usuário (o programa reabre visível) e se apaga no fim. Funciona mesmo quando o Windows
// encerra os processos filhos junto com o programa.
function trocar(tipo, arq) {
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const tarefa = 'XPC Booster - atualizar';
  const script = path.join(PASTA, 'trocar.ps1');
  const corpo = [
    `$pidVelho = ${process.pid}`,
    `$novo = ${q(arq)}`,
    `$alvo = ${q(process.env.PORTABLE_EXECUTABLE_FILE || '')}`,
    `$tipo = ${q(tipo)}`,
    `$tarefa = ${q(tarefa)}`,
    `Start-Transcript -LiteralPath ${q(path.join(PASTA, 'trocar.log'))} -Force | Out-Null`,
    'try {',
    '  try { Wait-Process -Id $pidVelho -Timeout 90 -ErrorAction SilentlyContinue } catch {}',
    '  if ($tipo -eq \'instalado\') {',
    '    Start-Process -FilePath $novo -ArgumentList \'/S\', \'--force-run\' -Wait',
    '  } else {',
    '    $ok = $false',
    '    for ($i = 0; $i -lt 60 -and -not $ok; $i++) { try { Copy-Item -LiteralPath $novo -Destination $alvo -Force -ErrorAction Stop; $ok = $true } catch { Start-Sleep -Seconds 2 } }',
    '    if ($ok) { try { Start-Process -FilePath $alvo -Verb RunAs -ErrorAction Stop } catch { Start-Process -FilePath $alvo } }',
    '  }',
    '  Remove-Item -LiteralPath $novo -Force -ErrorAction SilentlyContinue',
    '} finally {',
    '  Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false -ErrorAction SilentlyContinue',
    '}',
  ].join('\r\n');
  fs.writeFileSync(script, '\ufeff' + corpo, 'utf8');
  const registrar = [
    `$script = ${q(script)}`,
    `$tarefa = ${q(tarefa)}`,
    '$eu = [Security.Principal.WindowsIdentity]::GetCurrent()',
    '$admin = ([Security.Principal.WindowsPrincipal]$eu).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)',
    '$acao = New-ScheduledTaskAction -Execute \'powershell.exe\' -Argument (\'-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "\' + $script + \'"\')',
    '$quem = New-ScheduledTaskPrincipal -UserId $eu.Name -LogonType Interactive -RunLevel $(if ($admin) { \'Highest\' } else { \'Limited\' })',
    '$cfg = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 15)',
    'Register-ScheduledTask -TaskName $tarefa -Action $acao -Principal $quem -Settings $cfg -Force | Out-Null',
    'Start-ScheduledTask -TaskName $tarefa',
  ].join('\n');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(registrar, 'utf16le').toString('base64')], { windowsHide: true, encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) throw new Error('não consegui agendar a troca da versão: ' + String(r.stderr || r.error || '').slice(0, 300));
}

module.exports = { lerFeed, anterior, escolherAnterior, verificar, preparar, comparar, tipoInstalacao, REPO };
