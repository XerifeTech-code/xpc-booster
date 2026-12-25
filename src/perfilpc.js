// Exportar e importar as configurações (para usar em outro PC). Só leva a lista de otimizações e preferências.
const FORMATO = 'xpc-booster-config';

function exportar({ versao, aplicados, cfg, manutencao, idsCatalogo }) {
  return JSON.stringify({
    formato: FORMATO, versaoFormato: 1, programa: versao, quando: new Date().toISOString(),
    otimizacoes: aplicados.filter((id) => idsCatalogo.includes(id)),
    preferencias: { pontoAntes: cfg.pontoAntes !== false, cor: cfg.cor || null, tema: cfg.tema, destaque: cfg.destaque, letra: cfg.letra, idioma: cfg.idioma, avisos: cfg.avisos !== false },
    manutencao: !!(manutencao && manutencao.ligada),
  }, null, 2);
}

/** Lê e confere o arquivo. Só aceita valores conhecidos (o arquivo pode ter vindo de qualquer lugar). */
function ler(texto, idsCatalogo) {
  let d;
  try { d = JSON.parse(String(texto).replace(/^\ufeff/, '')); } catch (_) { return { ok: false, erro: 'Este arquivo não é uma configuração do XPC Booster.' }; }
  if (!d || d.formato !== FORMATO || !Array.isArray(d.otimizacoes)) return { ok: false, erro: 'Este arquivo não é uma configuração do XPC Booster.' };
  const p = d.preferencias || {};
  const pref = { pontoAntes: p.pontoAntes !== false, avisos: p.avisos !== false };
  if (['escuro', 'claro', 'auto'].includes(p.tema)) pref.tema = p.tema;
  if (['ciano', 'verde', 'roxo', 'laranja', 'rosa'].includes(p.destaque)) pref.destaque = p.destaque;
  if ([1, 1.12, 1.25].includes(p.letra)) pref.letra = p.letra;
  if (['pt', 'en', 'es'].includes(p.idioma)) pref.idioma = p.idioma;
  const c = p.cor;
  if (c && c.k >= 3000 && c.k <= 9000) pref.cor = { k: Number(c.k), brilho: Math.min(1, Math.max(0.5, Number(c.brilho) || 1)), contraste: Math.min(0.3, Math.max(0, Number(c.contraste) || 0)), aoLigar: !!c.aoLigar, padrao: false };
  const ids = [...new Set(d.otimizacoes.map(String))];
  return { ok: true, ids: ids.filter((i) => idsCatalogo.includes(i)), desconhecidas: ids.filter((i) => !idsCatalogo.includes(i)).length, preferencias: pref, manutencao: d.manutencao === true, quando: String(d.quando || '') };
}

module.exports = { exportar, ler, FORMATO };
