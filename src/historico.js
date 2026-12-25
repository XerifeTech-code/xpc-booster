// Histórico do que o XPC Booster mudou no PC, com data. O "desfazer" de cada item usa a cópia de segurança do motor.
const fs = require('fs');
const path = require('path');
const { PASTA_DADOS } = require('./powershell');

const ARQ = path.join(PASTA_DADOS, 'historico.json');
function ler() { try { const d = JSON.parse(fs.readFileSync(ARQ, 'utf8')); return Array.isArray(d) ? d : []; } catch (_) { return []; } }

function anotar(acao, resultados, nomeDe) {
  const quando = new Date().toISOString();
  const novos = [].concat(resultados || []).filter((r) => r && !r.aviso).map((r) => ({ quando, acao, id: r.id, nome: nomeDe(r.id) || r.id, ok: !!r.ok }));
  if (!novos.length) return;
  try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify([...ler(), ...novos].slice(-600))); } catch (_) {}
}

/** Itens ainda aplicados (da cópia de segurança), do mais novo para o mais antigo */
function ativos(backup, nomeDe) {
  return backup.filter((r) => r && r.id).map((r) => ({
    id: r.id, nome: nomeDe(r.id) || r.nome || r.id, quando: r.quando || '',
    mudancas: [].concat(r.regs || []).length + [].concat(r.svcs || []).length + [].concat(r.tarefas || []).length,
  })).sort((a, b) => (a.quando < b.quando ? 1 : -1));
}

module.exports = { anotar, ler, ativos };
