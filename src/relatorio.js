// Relatório do PC em uma página HTML única (abre em qualquer navegador, dá para imprimir em PDF).
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (s) => String(s ?? '').replace(/(\d)\.(\d)/g, '$1,$2');
const COR = { ok: '#1fbf75', atencao: '#e0a800', problema: '#e0435f' };

function gerar({ info, saude, comparacao, ultimaMedicao, aplicados, versao }) {
  const data = new Date().toLocaleString('pt-BR');
  const linhasPC = info && !info.erro ? [
    ['Computador', `${info.fabricante || ''} ${info.modelo || ''}`],
    ['Windows', `${info.windows} ${info.versao || ''} (build ${info.build})`],
    ['Processador', `${info.cpu} — ${info.nucleos} núcleos / ${info.threads} threads`],
    ['Memória RAM', `${num(info.ramGB)} GB`],
    ['Placa de vídeo', (info.gpus || []).join(' + ')],
    ['Discos', (info.discos || []).map((d) => `${d.nome} (${d.tipo}, ${d.gb} GB)`).join('<br>')],
  ] : [];
  const checks = saude && saude.itens ? saude.itens.map((i) => `<tr><td><span class="b" style="background:${COR[i.status]}"></span>${esc(i.titulo)}</td><td><b>${esc(num(i.valor))}</b></td><td>${esc(num(i.detalhe))}</td></tr>`).join('') : '';
  const comp = comparacao && comparacao.itens.length ? comparacao.itens.map((i) => `<tr><td>${esc(i.nome)}</td><td>${num(i.antes)} ${esc(i.un)}</td><td>${num(i.depois)} ${esc(i.un)}</td><td style="color:${i.ganho >= 0 ? COR.ok : COR.problema}"><b>${i.ganho >= 0 ? '+' : ''}${num(i.ganho)}%</b></td></tr>`).join('') : '';
  const med = !comp && ultimaMedicao ? Object.entries({
    'Processador (1 núcleo)': [ultimaMedicao.cpuUm, 'MB/s'], 'Processador (todos)': [ultimaMedicao.cpuTodos, 'MB/s'],
    'Disco aleatório': [ultimaMedicao.discoAleatorio, 'MB/s'], 'Disco contínuo': [ultimaMedicao.discoSequencial, 'MB/s'],
    'Memória': [ultimaMedicao.memoria, 'MB/s'], 'Tempo para ligar': [ultimaMedicao.boot, 's'],
  }).filter(([, v]) => v[0]).map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${num(v[0])} ${v[1]}</b></td></tr>`).join('') : '';

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório do PC — XPC Booster</title>
<style>
body{font:14px/1.5 "Segoe UI",system-ui,sans-serif;color:#1b2430;background:#f3f6fa;margin:0;padding:32px}
.pg{max-width:900px;margin:0 auto;background:#fff;border-radius:16px;box-shadow:0 8px 30px #0001;overflow:hidden}
header{background:linear-gradient(135deg,#071420,#0d2a3a);color:#fff;padding:28px 32px;display:flex;justify-content:space-between;align-items:center;gap:20px}
header h1{margin:0;font-size:26px}header h1 span{color:#22e1ff}header p{margin:4px 0 0;color:#9fb6cc}
.nota{text-align:center;min-width:120px}.nota b{display:block;font-size:44px;color:${saude ? COR[saude.nota >= 75 ? 'ok' : saude.nota >= 55 ? 'atencao' : 'problema'] : '#fff'}}
section{padding:22px 32px;border-top:1px solid #e6ecf2}h2{margin:0 0 12px;font-size:17px;color:#0b6e8a}
table{width:100%;border-collapse:collapse}td{padding:7px 8px;border-bottom:1px solid #eef2f6;vertical-align:top}td:first-child{color:#5b6b7c;width:34%}
.b{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}
.geral{font-size:22px;font-weight:700;color:${comparacao && comparacao.geral >= 0 ? COR.ok : COR.problema}}
ul{margin:0;padding-left:18px;columns:2}footer{padding:16px 32px;color:#7a8a9a;font-size:12px;background:#f8fafc}
@media print{body{background:#fff;padding:0}.pg{box-shadow:none}}
</style></head><body><div class="pg">
<header><div><h1>Relatório do PC — XPC <span>Booster</span></h1><p>Gerado em ${esc(data)}</p></div>
${saude ? `<div class="nota"><b>${saude.nota}</b>Saúde: ${esc(saude.rotulo)}</div>` : ''}</header>
${linhasPC.length ? `<section><h2>Computador</h2><table>${linhasPC.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${a === 'Discos' ? b : esc(b)}</td></tr>`).join('')}</table></section>` : ''}
${checks ? `<section><h2>Check-up de saúde</h2><table>${checks}</table></section>` : ''}
${comp ? `<section><h2>Velocidade: antes × depois</h2><p class="geral">${comparacao.geral >= 0 ? '+' : ''}${num(comparacao.geral)}% de ganho médio</p><table><tr><td></td><td><b>Antes</b></td><td><b>Depois</b></td><td><b>Ganho</b></td></tr>${comp}</table></section>` : ''}
${med ? `<section><h2>Teste de velocidade</h2><table>${med}</table></section>` : ''}
${aplicados && aplicados.length ? `<section><h2>Otimizações ativas (${aplicados.length})</h2><ul>${aplicados.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></section>` : ''}
<footer>XPC Booster ${esc(versao || '')} — fabricado por Xerife Tech • youtube.com/@xerifetech</footer>
</div></body></html>`;
}

module.exports = { gerar };
