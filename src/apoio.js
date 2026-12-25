// Apoio por Pix: tira os anúncios (não é versão paga; o programa é o mesmo para todos).
// Desde a 1.7.0 o apoio gera uma CHAVE XRF-XXXX-XXXX-XXXX-XXXX que vale em qualquer PC e em outros programas da Xerife Tech.
// Quem apoiou antes (só naquele PC, token sem chave) continua sem anúncios.
// O site (plugin Xerife Vendas) gera o Pix no Mercado Pago e diz quando foi pago.
// Fica salvo em C:\ProgramData\XPC Booster\apoio.json (vale para o PC inteiro, qualquer usuário).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const SITE = process.env.XPC_APOIO_SITE || 'https://xerifetech.com';
const SIMULAR = process.env.XPC_APOIO_SIMULAR === '1';   // teste sem internet nem site: aprova em 8 s
const PROGRAMA = 'XPC Booster';
const REVER = 7 * 24 * 60 * 60 * 1000;                  // confere no site 1x por semana

const pasta = () => path.join(process.env.ProgramData || 'C:\\ProgramData', 'XPC Booster');
const arquivo = () => path.join(pasta(), 'apoio.json');

// Id do aparelho: hash do MachineGuid do Windows (não dá para voltar ao número original).
let idCache = null;
function idAparelho() {
  if (idCache) return idCache;
  let base = '';
  try {
    const saida = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], { encoding: 'utf8', windowsHide: true });
    const m = saida.match(/MachineGuid\s+REG_SZ\s+([0-9a-f-]+)/i);
    if (m) base = m[1].toLowerCase();
  } catch (_) {}
  if (!base) base = os.hostname() + '|' + (os.cpus()[0] || {}).model;
  idCache = crypto.createHash('sha256').update('xpc-booster|' + base).digest('hex').slice(0, 48);
  return idCache;
}

function ler() {
  try {
    const d = JSON.parse(fs.readFileSync(arquivo(), 'utf8'));
    return d && d.aparelho === idAparelho() && d.token ? d : null;   // cópia de outro PC não vale
  } catch (_) { return null; }
}
function gravar(d) {
  try { fs.mkdirSync(pasta(), { recursive: true }); fs.writeFileSync(arquivo(), JSON.stringify(d, null, 2)); return true; } catch (_) { return false; }
}
function apagar() { try { fs.unlinkSync(arquivo()); } catch (_) {} }

async function post(net, rota, corpo) {
  const r = await net.fetch(`${SITE}/?rest_route=/xerife-vendas/v1/apoio/${rota}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(corpo),
    cache: 'no-store',
  });
  let j = null;
  try { j = await r.json(); } catch (_) {}
  if (!j) throw new Error(`O site respondeu ${r.status}.`);
  j.http = r.status;
  return j;
}

/** Este PC apoiou? Confere no site no máximo 1x por semana; sem internet continua valendo. */
async function apoiador(net) {
  const d = ler();
  if (!d) return false;
  if (SIMULAR || d.teste || Date.now() - (d.conferido || 0) < REVER) return true;
  try {
    const j = await post(net, 'checar', { aparelho: d.aparelho, token: d.token, ...(d.chave ? { chave: d.chave, nome: os.hostname(), programa: PROGRAMA } : {}) });
    if (j.ok) gravar({ ...d, conferido: Date.now() });
    else if (j.http === 401 || j.http === 403) { apagar(); return false; }   // apoio removido no painel
  } catch (_) {}
  return true;
}

let simulado = null;
async function criarPix(net) {
  if (SIMULAR) {
    simulado = { id: 'SIMULADO', desde: Date.now() };
    return { ok: true, id: 'SIMULADO', valor: 10, teste: true, copia_cola: '00020126PIX-DE-TESTE-DO-XPC-BOOSTER', qr: '', expira: Math.floor(Date.now() / 1000) + 1800 };
  }
  const j = await post(net, 'pix', { aparelho: idAparelho(), nome: os.hostname(), tipo: 'chave', programa: PROGRAMA });
  if (j.ok && j.pago && j.token) concluir(j.token, false, j.chave);
  return j;
}

function concluir(token, teste, chave) {
  const ant = ler();
  gravar({ aparelho: idAparelho(), token, chave: chave || (ant && ant.chave) || undefined, desde: Date.now(), conferido: Date.now(), teste: !!teste });
}

/** "Tenho uma chave": ativa neste PC uma chave de apoio já paga */
async function usarChave(net, chave) {
  const c = String(chave || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^XRF/, '');
  if (c.length !== 16) return { ok: false, mensagem: 'A chave tem o formato XRF-XXXX-XXXX-XXXX-XXXX.' };
  const certa = 'XRF-' + c.match(/.{4}/g).join('-');
  if (SIMULAR) { concluir('simulado', true, certa); return { ok: true, chave: certa }; }
  const j = await post(net, 'chave', { chave: certa, aparelho: idAparelho(), nome: os.hostname(), programa: PROGRAMA });
  if (j.ok && j.token) concluir(j.token, false, j.chave || certa);
  return j;
}

async function status(net, id) {
  if (SIMULAR) {
    const pago = !!simulado && simulado.id === id && Date.now() - simulado.desde > 8000;
    if (pago) concluir('simulado', true, 'XRF-TEST-TEST-TEST-TEST');
    return { ok: true, pago, chave: pago ? 'XRF-TEST-TEST-TEST-TEST' : undefined };
  }
  const j = await post(net, 'status', { aparelho: idAparelho(), id });
  if (j.ok && j.pago && j.token) concluir(j.token, false, j.chave);
  return j;
}

module.exports = { idAparelho, apoiador, criarPix, status, usarChave, ler, apagar };
