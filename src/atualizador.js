// Atualizador automático: compara a versão do programa com a última versão (Release) do GitHub,
// baixa o arquivo certo (instalador ou portátil), confere o SHA-256 publicado e troca a versão.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const REPO = 'XerifeTech-code/xpc-booster';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const PASTA = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'XPC Booster', 'atualizacao');

// "v1.10.2" > "v1.9.9"
function comparar(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}

// Portátil: o electron-builder informa o .exe original nesta variável
function tipoInstalacao() { return process.env.PORTABLE_EXECUTABLE_FILE ? 'portatil' : 'instalado'; }

async function verificar(net, versaoAtual) {
  const r = await net.fetch(API, { headers: { 'User-Agent': 'XPC-Booster-atualizador', Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  const rel = await r.json();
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

function trocar(tipo, arq) {
  if (tipo === 'instalado') {
    // Instalador do electron-builder em silêncio; --force-run reabre o programa no fim.
    spawn(arq, ['/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    return;
  }
  // Portátil: um ajudante espera o programa fechar, troca o .exe e abre de novo.
  const alvo = process.env.PORTABLE_EXECUTABLE_FILE;
  const cmd = path.join(PASTA, 'trocar.cmd');
  fs.writeFileSync(cmd, [
    '@echo off',
    'chcp 65001 >nul',
    'set /a n=0',
    ':tentar',
    'timeout /t 2 /nobreak >nul',
    `copy /y "${arq}" "${alvo}" >nul 2>nul`,
    'if errorlevel 1 (',
    '  set /a n+=1',
    '  if %n% lss 60 goto tentar',
    '  exit /b 1',
    ')',
    `start "" "${alvo}"`,
    `del /q "${arq}" >nul 2>nul`,
    '(goto) 2>nul & del "%~f0"',
  ].join('\r\n'), 'utf8');
  spawn('cmd.exe', ['/c', cmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

module.exports = { verificar, preparar, comparar, tipoInstalacao, REPO };
