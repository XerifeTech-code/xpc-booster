// Registro de erros do programa e o arquivo de "Relatar problema". Tudo sem dados pessoais:
// nomes de usuário, do computador, e-mails, endereços de rede e chaves são trocados antes de gravar.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PASTA_DADOS } = require('./powershell');

const ARQ = path.join(PASTA_DADOS, 'erros.log');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function limpar(texto) {
  let t = String(texto ?? '');
  t = t.replace(/([A-Za-z]:\\+(?:Users|Usuários)\\+)[^\\\r\n"']+/gi, '$1<usuário>');
  for (const n of [os.userInfo().username, os.hostname()]) if (n && n.length > 2) t = t.replace(new RegExp(escRe(n), 'gi'), '<oculto>');
  return t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<e-mail>')
    .replace(/XRF(-[A-Z0-9]{4}){4}/gi, '<chave>')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '<ip>')
    .replace(/\b(?:[0-9A-F]{2}[:-]){5}[0-9A-F]{2}\b/gi, '<mac>')
    .replace(/\b[0-9a-f]{32,}\b/gi, '<código>');
}

function anotar(onde, erro) {
  try {
    fs.mkdirSync(PASTA_DADOS, { recursive: true });
    let ant = '';
    try { ant = fs.readFileSync(ARQ, 'utf8'); } catch (_) {}
    const linha = `${new Date().toISOString()} [${onde}] ${limpar(erro && erro.stack ? erro.stack : erro).replace(/\s+/g, ' ').slice(0, 600)}\n`;
    fs.writeFileSync(ARQ, (ant + linha).slice(-100000));
  } catch (_) {}
}
function ultimos(n = 40) { try { return fs.readFileSync(ARQ, 'utf8').trim().split('\n').slice(-n); } catch (_) { return []; } }

function montar({ versao, tipo, info, saude, aplicados, descricao, idioma }) {
  const i = info || {};
  const l = [
    'XPC Booster - relato de problema', `Data: ${new Date().toISOString()}`, `Versão: ${versao} (${tipo})`, `Idioma: ${idioma}`, '',
    'O que aconteceu:', limpar(descricao || '(não informado)'), '',
    'Computador:', `  Windows: ${i.windows || '?'} ${i.versao || ''} (${i.build || '?'})`, `  Processador: ${i.cpu || '?'}`, `  Placa de vídeo: ${(i.gpus || []).join(' + ') || '?'}`,
    `  Memória: ${i.ramGB || '?'} GB`, `  Windows em SSD: ${i.sistemaSSD ? 'sim' : 'não'}`, `  Tipo: ${i.notebook ? 'notebook' : 'desktop'}`, `  Administrador: ${i.admin ? 'sim' : 'não'}`, '',
    'Check-up:', ...((saude && saude.itens) || []).map((x) => `  ${x.titulo.replace(/^Disco: .*/, 'Disco')}: ${x.valor} (${x.status})`), '',
    'Otimizações aplicadas:', `  ${(aplicados || []).filter((a) => !/^(jogo|seg):/.test(a)).join(', ') || 'nenhuma'}`, '',
    'Últimos erros:', ...(ultimos().length ? ultimos().map((x) => '  ' + x) : ['  nenhum']),
  ];
  return limpar(l.join('\r\n'));
}

module.exports = { anotar, ultimos, montar, limpar, ARQ };
