// Interface do XPC Booster
const api = window.api;
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtBytes = (b) => {
  b = Number(b) || 0;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  if (b < 1024 ** 3) return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  return `${(b / 1024 ** 3).toFixed(2).replace('.', ',')} GB`;
};

let INFO = null;
let CAT = null;
let ocupado = false;

// ───────── utilidades de interface
function toast(msg, erro = false) {
  const d = document.createElement('div');
  d.className = 'toast' + (erro ? ' erro' : '');
  d.textContent = msg;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), 6500);
}
let travados = [];
function trabalhando(texto) {
  ocupado = !!texto;
  $('#status').classList.toggle('oculto', !texto);
  anuncioEspera(!!texto);
  if (texto) {
    $('#status-texto').textContent = texto;
    travados = [...document.querySelectorAll('main button, .heroi button')].filter((b) => !b.disabled);
    travados.forEach((b) => { b.disabled = true; });
  } else {
    travados.forEach((b) => { b.disabled = false; });
    travados = [];
  }
}
api.aoProgresso((t) => { if (t) $('#status-texto').textContent = t; });

let fecharModal = () => {};
function modal(titulo, html, botoes) {
  return new Promise((ok) => {
    fecharModal = (v) => { $('#modal').classList.add('oculto'); ok(v); };
    $('#modal-titulo').textContent = titulo;
    $('#modal-corpo').innerHTML = html;
    const ac = $('#modal-acoes'); ac.innerHTML = '';
    for (const [rotulo, valor, classe] of botoes) {
      const b = document.createElement('button');
      b.className = classe || 'sec'; b.textContent = rotulo;
      b.onclick = () => { $('#modal').classList.add('oculto'); ok(valor); };
      ac.appendChild(b);
    }
    $('#modal').classList.remove('oculto');
  });
}
async function perguntarReinicio(motivo) {
  const r = await modal('Reiniciar o computador?', `<p class="sub">${esc(motivo)}</p>`, [['Depois', false], ['Reiniciar agora', true, 'prim']]);
  if (r) api.reiniciarPC();
}

// ───────── navegação
const carregadas = new Set();
export const TELAS = {};       // telas dos módulos novos: { nome: função que carrega na primeira vez }
export const AO_ENTRAR = [];   // avisos de troca de tela
function irPara(tela) {
  document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('ativo', b.dataset.tela === tela));
  document.querySelectorAll('.tela').forEach((s) => s.classList.toggle('oculto', s.id !== `tela-${tela}`));
  setTimeout(ajustarAnuncios, 0);
  if (!carregadas.has(tela)) { carregadas.add(tela); ({ otimizar: telaOtimizar, limpeza: telaLimpeza, inicializacao: telaInic, apps: telaApps, tela: telaTela, gpu: telaGpu, jogos: telaJogos, velocidade: telaVelocidade, arquivos: telaArquivos, programas: telaProgramas, ferramentas: telaFerr, sobre: telaSobre, ...TELAS }[tela] || (() => {}))(); }
  document.querySelector('main').scrollTop = 0;
  AO_ENTRAR.forEach((f) => f(tela));
}
document.querySelectorAll('.nav').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.tela)));
$('#link-canal').addEventListener('click', (e) => { e.preventDefault(); api.abrirCanal(); });

// ───────── início
function mostrarAdmin() {
  const falta = !!INFO && INFO.admin === false;
  $('#aviso-admin').classList.toggle('oculto', !falta);
  if (!falta) return;
  if (INFO.jaTentouAdmin) {   // já reabriu pedindo a permissão e o Windows não deu: a conta não é de administrador
    $('#aviso-admin').textContent = '⚠️ Esta conta do Windows não tem permissão de administrador. Entre no Windows com uma conta de administrador para usar todas as funções.';
    return;
  }
  toast('Abra como administrador para usar todas as funções: clique em "Reabrir como administrador".', true);
}
async function telaInicio() {
  checkup();
  INFO = await api.info();
  mostrarAdmin();
  if (!INFO || INFO.erro) { $('#pc-nome').textContent = 'Não consegui ler as informações do PC.'; return; }
  $('#pc-nome').textContent = `${INFO.fabricante || ''} ${INFO.modelo || ''} • ${INFO.windows} ${INFO.versao || ''} (build ${INFO.build})`;
  const discoSis = (INFO.discos || []).map((d) => `${d.tipo} ${d.gb} GB`).join(' + ') || '—';
  const cards = [
    ['Processador', INFO.cpu, `${INFO.nucleos} núcleos / ${INFO.threads} threads`],
    ['Memória RAM', `${String(INFO.ramGB).replace('.', ',')} GB`, `${String(INFO.ramLivreGB).replace('.', ',')} GB livres agora`],
    ['Placa de vídeo', (INFO.gpus || []).join(' + ') || '—', ''],
    ['Armazenamento', discoSis, INFO.sistemaSSD ? 'Windows em SSD ✔' : 'Windows em HD'],
    ['Tipo', INFO.notebook ? 'Notebook' : 'Desktop', `Ligado há ${String(INFO.ligadoHa).replace('.', ',')} h`],
  ];
  $('#cards-pc').innerHTML = cards.map(([t, v, s]) => `<div class="mini"><small>${esc(t)}</small><b>${esc(v)}</b><small>${esc(s)}</small></div>`).join('');
  $('#lista-volumes').innerHTML = (INFO.volumes || []).map((v) => {
    const usado = v.totalGB ? Math.round(((v.totalGB - v.livreGB) / v.totalGB) * 100) : 0;
    return `<div class="vol"><b>${esc(v.letra)}:</b><div class="barra ${usado > 90 ? 'cheio' : ''}"><i data-w="${usado}"></i></div><span>${String(v.livreGB).replace('.', ',')} GB livres de ${String(v.totalGB).replace('.', ',')} GB</span></div>`;
  }).join('') || '<p class="dica">Nenhum disco encontrado.</p>';
  document.querySelectorAll('#lista-volumes i[data-w]').forEach((i) => { i.style.width = i.dataset.w + '%'; });
  await atualizarNota();
}

async function atualizarNota() {
  CAT = await api.catalogo();
  const rec = CAT.itens.filter((i) => i.perfis.includes('recomendado'));
  const feitos = rec.filter((i) => CAT.aplicados.includes(i.id)).length;
  const nota = rec.length ? Math.round((feitos / rec.length) * 100) : 0;
  $('#otim-pct').textContent = `${nota}%`;
  $('#otim-barra').style.width = `${nota}%`;
  $('#resumo-otim').textContent = nota >= 100
    ? `Tudo do perfil Recomendado já está ativo (${CAT.aplicados.length} otimizações no total). Tudo pode ser desfeito.`
    : `${feitos} de ${rec.length} otimizações recomendadas ativas. "Otimizar agora" completa o resto com segurança.`;
}

// ───────── check-up de saúde
const num = (s) => String(s ?? '').replace(/(\d)\.(\d)/g, '$1,$2');
function anelSaude(n, status) {
  const circ = 2 * Math.PI * 52;
  const anel = $('#anel-valor');
  anel.style.strokeDasharray = circ;
  anel.style.strokeDashoffset = circ * (1 - n / 100);
  anel.style.stroke = status === 'ok' ? 'var(--verde)' : status === 'atencao' ? 'var(--amarelo)' : 'var(--rosa)';
  $('#nota').textContent = n;
}
async function checkup() {
  $('#checks').innerHTML = Array(8).fill('<div class="esqueleto"></div>').join('');
  $('#saude-rotulo').textContent = 'Fazendo o check-up do PC...';
  $('#saude-rotulo').className = 'saude-titulo';
  $('#btn-checkup').disabled = true;
  const r = await api.saude();
  $('#btn-checkup').disabled = false;
  if (!r.ok) { $('#checks').innerHTML = `<p class="dica">${esc(r.erro || 'Não foi possível fazer o check-up agora.')}</p>`; return; }
  desenharSaude(r);
}

let SAUDE = null;
function desenharSaude(r) {
  SAUDE = r;
  const geral = r.nota >= 75 ? 'ok' : r.nota >= 55 ? 'atencao' : 'problema';
  anelSaude(r.nota, geral);
  $('#saude-rotulo').textContent = `Saúde ${r.rotulo.toLowerCase()}`;
  $('#saude-rotulo').className = `saude-titulo ${geral}`;
  const contam = r.itens.filter((i) => !i.ignorado);
  const ign = r.itens.length - contam.length;
  const probs = contam.filter((i) => i.status === 'problema').length;
  const atenc = contam.filter((i) => i.status === 'atencao').length;
  $('#saude-resumo').textContent = (probs + atenc
    ? `${contam.length} verificações: ${probs ? `${probs} problema(s)` : ''}${probs && atenc ? ' e ' : ''}${atenc ? `${atenc} ponto(s) de atenção` : ''}. Veja abaixo o que resolver.`
    : `${contam.length} verificações e tudo em ordem. Seu PC está em ótima forma.`) + (ign ? ` (${ign} ignorada(s) por você.)` : '');
  const ordem = { problema: 0, atencao: 1, ok: 2 };
  const itens = [...r.itens].sort((a, b) => (a.ignorado - b.ignorado) || (ordem[a.status] - ordem[b.status]));
  $('#checks').innerHTML = itens.map((i) => `<div class="check ${i.ignorado ? 'ignorado' : i.status}"><small>${esc(i.titulo)}</small><b>${esc(num(i.valor))}</b><p>${esc(num(i.detalhe))}</p><div class="botoes">${i.ignorado ? `<button class="ignorar" data-voltar="${esc(i.id)}" title="Voltar a contar na nota">↺ Voltar a contar</button>`
      : `${i.acao && i.status !== 'ok' ? `<button data-ir="${esc(i.acao)}">Resolver →</button>` : ''}${i.status !== 'ok' ? `<button class="ignorar" data-ignorar="${esc(i.id)}" title="Não contar este item na nota (ex.: você usa assim de propósito)">Ignorar</button>` : ''}`}</div></div>`).join('');
  document.querySelectorAll('#checks button[data-ir]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.ir)));
  document.querySelectorAll('#checks button[data-ignorar]').forEach((b) => b.addEventListener('click', async () => { const n = await api.saudeIgnorar(b.dataset.ignorar, true); if (n) desenharSaude(n); }));
  document.querySelectorAll('#checks button[data-voltar]').forEach((b) => b.addEventListener('click', async () => { const n = await api.saudeIgnorar(b.dataset.voltar, false); if (n) desenharSaude(n); }));
  $('#checkup-quando').textContent = `Feito às ${new Date(r.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}
$('#btn-checkup').addEventListener('click', () => { if (!ocupado) checkup(); });

$('#btn-otimizar-ja').addEventListener('click', async () => {
  if (!CAT) return;
  const ids = CAT.itens.filter((i) => i.perfis.includes('recomendado') && !CAT.aplicados.includes(i.id)).map((i) => i.id);
  if (!ids.length) { toast('Seu PC já está com todas as otimizações recomendadas. ✔'); return; }
  await aplicar(ids);
});
$('#btn-limpar-ja').addEventListener('click', async () => {
  irPara('limpeza');
  await analisarLimpeza();
  const sel = marcadosLimpeza();
  if (sel.length) await limpar(sel);
});
$('#btn-drivers-ja').addEventListener('click', () => { irPara('drivers'); buscarDrivers(); });

// ───────── otimizações
let perfilAtivo = null;
async function telaOtimizar() {
  if (!CAT) CAT = await api.catalogo();
  $('#perfis').innerHTML = CAT.perfis.map((p) => `<button class="perfil" data-perfil="${p.id}"><b>${esc(p.nome)}</b><small>${esc(p.desc)}</small></button>`).join('');
  document.querySelectorAll('[data-perfil]').forEach((b) => b.addEventListener('click', () => marcarPerfil(b.dataset.perfil)));
  desenharLista();
  const c = await api.config();
  $('#chk-ponto').checked = c.pontoAntes !== false;
}

function desenharLista() {
  const marcados = new Set([...document.querySelectorAll('#lista-otim input:checked')].map((i) => i.value));
  $('#lista-otim').innerHTML = CAT.categorias.map((cat) => {
    if (cat.id === 'gpu') return '<p class="dica">🎴 Os ajustes da placa de vídeo ficam na aba <b>Placa de vídeo</b>.</p>';
    const itens = CAT.itens.filter((i) => i.cat === cat.id);
    if (!itens.length) return '';
    return `<div class="grupo"><div class="grupo-titulo">${cat.icone} ${esc(cat.nome)}<button data-cat="${cat.id}">marcar todos</button></div>` +
      itens.map((i) => {
        const feito = CAT.aplicados.includes(i.id);
        return `<label class="item"><input type="checkbox" value="${i.id}" ${marcados.has(i.id) ? 'checked' : ''}>
          <div><b>${esc(i.nome)}</b><p>${esc(i.desc)}</p></div>
          <div class="selos">${feito ? (CAT.doXPC.includes(i.id) ? '<span class="selo ok">✔ aplicado</span>' : '<span class="selo ok" title="Já estava assim no Windows">✔ já ativo</span>') : ''}${i.nivel === 'avancado' ? '<span class="selo av">avançado</span>' : ''}${i.reinicio ? '<span class="selo rei">pede reinício</span>' : ''}</div></label>`;
      }).join('') + '</div>';
  }).join('');
  document.querySelectorAll('.grupo-titulo button').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    const caixas = [...document.querySelectorAll('#lista-otim input')].filter((i) => CAT.itens.find((x) => x.id === i.value).cat === b.dataset.cat);
    const todos = caixas.every((c) => c.checked);
    caixas.forEach((c) => { c.checked = !todos; });
  }));
}

function marcarPerfil(p) {
  perfilAtivo = p;
  document.querySelectorAll('[data-perfil]').forEach((b) => b.classList.toggle('ativo', b.dataset.perfil === p));
  document.querySelectorAll('#lista-otim input').forEach((c) => { c.checked = CAT.itens.find((x) => x.id === c.value).perfis.includes(p); });
}

const marcadosOtim = () => [...document.querySelectorAll('#lista-otim input:checked')].map((i) => i.value);

async function aplicar(ids) {
  if (ocupado) return;
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador para aplicar.', true); return; }
  const ac = await api.anticheatAviso(ids);
  if (ac) {
    const html = `<p class="sub">Você marcou: <b>${ac.itens.map(esc).join('</b>, <b>')}</b></p>` + (ac.anticheats.length
      ? `<p>⚠️ <b>Este PC tem jogos com proteção contra trapaça:</b></p><ul>${ac.anticheats.map((x) => `<li><b>${esc(x.nome)}</b>: <span>${esc(x.texto)}</span></li>`).join('')}</ul><p class="sub">Desligando essas proteções, o jogo pode não abrir. Se isso acontecer, volte pelo Histórico e reinicie.</p>`
      : '<p class="sub">Alguns jogos online (Valorant, FACEIT, Battlefield, Call of Duty) podem não abrir sem essas proteções. Não encontrei nenhum neste PC, mas, se instalar depois, volte pelo Histórico.</p>');
    if (!await modal('Atenção: jogos com anticheat', html, [['Cancelar', false], ['Aplicar mesmo assim', true, 'perigo']])) return;
  }
  const ponto = $('#chk-ponto') && carregadas.has('otimizar') ? $('#chk-ponto').checked : (await api.config()).pontoAntes !== false;
  trabalhando('Aplicando otimizações...');
  const r = await api.aplicar(ids, ponto);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Não foi possível aplicar.', true); return; }
  const falhas = r.resultados.filter((x) => !x.ok);
  toast(`✔ ${r.resultados.length - falhas.length} otimizações aplicadas${falhas.length ? `, ${falhas.length} com aviso` : ''}.`);
  if (falhas.length) console.warn(falhas);
  await atualizarNota();
  if (carregadas.has('otimizar')) desenharLista();
  if (carregadas.has('gpu')) desenharGpu();
  if (r.reinicio) perguntarReinicio('Algumas otimizações só fazem efeito completo depois de reiniciar o computador.');
}

$('#btn-aplicar').addEventListener('click', () => {
  const ids = marcadosOtim();
  if (!ids.length) { toast('Marque pelo menos uma otimização (ou escolha um perfil).', true); return; }
  aplicar(ids);
});
$('#btn-desfazer').addEventListener('click', async () => {
  const ids = marcadosOtim().filter((id) => CAT.doXPC.includes(id));
  if (!ids.length) { toast('Nenhum dos itens marcados foi aplicado pelo XPC Booster (os "já ativos" vieram assim do Windows ou de outro programa).', true); return; }
  await desfazer(ids);
});
$('#btn-desfazer-tudo').addEventListener('click', async () => {
  if (!CAT.doXPC.length) { toast('Não há otimizações do XPC Booster para desfazer.'); return; }
  const ok = await modal('Desfazer tudo?', `<p class="sub">Volta as ${CAT.doXPC.length} otimizações aplicadas pelo XPC Booster exatamente como estavam antes.</p>`, [['Cancelar', false], ['Desfazer tudo', true, 'perigo']]);
  if (ok) await desfazer([]);
});
export async function desfazer(ids) {
  trabalhando('Desfazendo...');
  const r = await api.desfazer(ids);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Não foi possível desfazer.', true); return; }
  toast(`↩ ${r.resultados.length} otimizações desfeitas.`);
  await atualizarNota();
  if (carregadas.has('otimizar')) desenharLista();
  if (carregadas.has('gpu')) desenharGpu();
  return true;
}
$('#chk-ponto').addEventListener('change', (e) => api.salvarConfig({ pontoAntes: e.target.checked }));

// ───────── limpeza
let LIMP = [];
async function telaLimpeza() {
  LIMP = await api.limpezaLista();
  $('#lista-limpeza').innerHTML = LIMP.map((c) => `<label class="linha-lista"><input type="checkbox" value="${c.id}" ${c.marcado ? 'checked' : ''}>
    <div><b>${esc(c.nome)}</b><p>${esc(c.desc)}</p></div><span class="tam" id="tam-${c.id}">—</span></label>`).join('');
  const cfg = await api.config();
  if (cfg.totalLiberado) $('#hist-limpeza').textContent = `Total já liberado pelo XPC Booster: ${fmtBytes(cfg.totalLiberado)}.`;
}
const marcadosLimpeza = () => [...document.querySelectorAll('#lista-limpeza input:checked')].map((i) => i.value);
async function analisarLimpeza() {
  if (!LIMP.length) await telaLimpeza();
  trabalhando('Analisando...');
  const r = await api.limpeza('analisar', LIMP.map((c) => c.id));
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Falha na análise.', true); return; }
  let total = 0;
  for (const x of r.resultados) {
    const el = $(`#tam-${x.id}`);
    if (el) el.textContent = x.id === 'dns' ? '—' : fmtBytes(x.bytes);
    if (marcadosLimpeza().includes(x.id)) total += Number(x.bytes) || 0;
  }
  $('#total-limpeza').textContent = fmtBytes(total);
}
async function limpar(ids) {
  trabalhando('Limpando...');
  const r = await api.limpeza('limpar', ids);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Falha na limpeza.', true); return; }
  const lib = r.resultados.reduce((s, x) => s + (Number(x.liberado) || 0), 0);
  for (const x of r.resultados) { const el = $(`#tam-${x.id}`); if (el && x.id !== 'dns') el.textContent = fmtBytes(x.bytes); }
  $('#total-limpeza').textContent = `${fmtBytes(lib)} liberados`;
  toast(`🧹 Limpeza concluída: ${fmtBytes(lib)} liberados.`);
  const cfg = await api.config();
  $('#hist-limpeza').textContent = `Total já liberado pelo XPC Booster: ${fmtBytes(cfg.totalLiberado)}. Alguns arquivos em uso por programas abertos ficam para a próxima.`;
}
$('#btn-analisar').addEventListener('click', analisarLimpeza);
$('#btn-limpar').addEventListener('click', () => { const s = marcadosLimpeza(); if (!s.length) { toast('Marque o que deseja limpar.', true); return; } limpar(s); });

// ───────── drivers
let DRV = [];
async function buscarDrivers() {
  if (ocupado) return;
  trabalhando('Procurando drivers...');
  $('#lista-drivers').innerHTML = '<p class="dica">Procurando drivers para o seu hardware...</p>';
  const r = await api.driversBuscar();
  trabalhando('');
  if (!r.ok) { $('#lista-drivers').innerHTML = `<p class="dica">Não foi possível procurar agora: ${esc(r.erro || 'sem resposta')}. Verifique a internet e tente de novo.</p>`; return; }
  DRV = r.drivers;
  $('#btn-instalar-drivers').disabled = !DRV.length;
  if (!DRV.length) { $('#lista-drivers').innerHTML = '<p class="dica">✔ Todos os drivers estão em dia. Nenhuma atualização encontrada.</p>'; return; }
  $('#lista-drivers').innerHTML = `<p class="dica">${DRV.length} driver(s) encontrados:</p>` + DRV.map((d) => `<label class="linha-lista"><input type="checkbox" value="${esc(d.id)}" ${/firmware/i.test(d.classe) ? '' : 'checked'}>
    <div><b>${esc(d.titulo)}</b><p>${esc([d.fabricante, d.classe, d.data && `versão de ${d.data}`].filter(Boolean).join(' • '))}</p>${/firmware/i.test(d.classe) ? '<p class="aviso-fw">⚠️ Firmware/BIOS: instale só com o notebook na tomada e não desligue o PC durante a atualização.</p>' : ''}</div><span class="tam">${d.mb ? `${String(d.mb).replace('.', ',')} MB` : ''}</span></label>`).join('');
}
$('#btn-buscar-drivers').addEventListener('click', buscarDrivers);
$('#btn-instalar-drivers').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#lista-drivers input:checked')].map((i) => i.value);
  if (!ids.length) { toast('Marque os drivers que deseja atualizar.', true); return; }
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador para instalar drivers.', true); return; }
  trabalhando('Atualizando drivers...');
  const r = await api.driversInstalar(ids);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Falha ao atualizar drivers.', true); return; }
  const ok = r.resultados.filter((x) => x.ok).length;
  toast(`🧩 ${ok} de ${r.resultados.length} drivers atualizados.`, ok < r.resultados.length);
  $('#lista-drivers').innerHTML = r.resultados.map((x) => `<div class="linha-lista sem-check"><div><b>${esc(x.titulo)}</b><p>${x.ok ? 'Atualizado' : esc(x.erro || 'Não foi possível instalar')}</p></div><span class="selo ${x.ok ? 'ok' : 'av'}">${x.ok ? '✔' : '!'}</span></div>`).join('');
  $('#btn-instalar-drivers').disabled = true;
  if (r.reiniciar) perguntarReinicio('Os drivers novos terminam de instalar depois de reiniciar o computador.');
});

// ───────── inicialização
async function telaInic() {
  $('#lista-inic').innerHTML = '<p class="dica">Carregando...</p>';
  const itens = await api.inicializacao();
  if (!itens.length) { $('#lista-inic').innerHTML = '<p class="dica">Nenhum programa na inicialização.</p>'; return; }
  $('#lista-inic').innerHTML = itens.map((it, n) => `<div class="linha-lista sem-check"><div><b>${esc(it.nome)}</b><p>${esc(it.onde)} — ${esc(it.comando)}</p></div>
    <label class="interruptor"><input type="checkbox" data-n="${n}" ${it.ligado ? 'checked' : ''}><span></span></label></div>`).join('');
  document.querySelectorAll('#lista-inic input').forEach((c) => c.addEventListener('change', async () => {
    const it = itens[Number(c.dataset.n)];
    const r = await api.inicializacaoAlterar(it, c.checked);
    if (r.ok) toast(`${it.nome}: ${c.checked ? 'vai abrir com o Windows' : 'não abre mais com o Windows'}.`);
    else { c.checked = !c.checked; toast('Não foi possível alterar (precisa de administrador).', true); }
  }));
}

// ───────── apps
async function telaApps() {
  $('#lista-apps').innerHTML = '<p class="dica">Procurando apps pré-instalados...</p>';
  const lista = await api.apps();
  $('#btn-remover-apps').disabled = !lista.length;
  $('#lista-apps').innerHTML = lista.length
    ? lista.map((a) => `<label class="linha-lista"><input type="checkbox" value="${esc(a.id)}"><div><b>${esc(a.nome)}</b><p>${esc(a.id)}</p></div><span class="dica">${esc(a.versao)}</span></label>`).join('')
    : '<p class="dica">✔ Nenhum app desnecessário encontrado.</p>';
}
$('#btn-remover-apps').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#lista-apps input:checked')].map((i) => i.value);
  if (!ids.length) { toast('Marque os apps que deseja remover.', true); return; }
  const ok = await modal('Remover apps?', `<p class="sub">Serão removidos ${ids.length} app(s). Eles podem ser reinstalados pela Microsoft Store.</p>`, [['Cancelar', false], ['Remover', true, 'perigo']]);
  if (!ok) return;
  trabalhando('Removendo apps...');
  const r = await api.appsRemover(ids);
  trabalhando('');
  if (!r.ok) { toast('Falha ao remover apps.', true); return; }
  toast(`📦 ${r.resultados.filter((x) => x.ok).length} app(s) removidos.`);
  telaApps();
});

// ───────── ferramentas
async function telaFerr() {
  const lista = await api.ferramentas();
  for (const [grupo, alvo] of [['consertos', '#grade-consertos'], ['manutencao', '#grade-ferr']]) $(alvo).innerHTML = lista.filter((f) => f.grupo === grupo).map((f) => `<div class="ferr"><span class="ic">${f.icone}</span><b>${esc(f.nome)}</b><p>${esc(f.desc)}</p><button class="sec" data-id="${f.id}">Executar</button></div>`).join('');
  document.querySelectorAll('.ferr button').forEach((b) => b.addEventListener('click', async () => {
    if (ocupado) return;
    if (INFO && INFO.admin === false && !['limpeza_disco', 'teste_memoria'].includes(b.dataset.id)) { toast('Abra o XPC Booster como administrador.', true); return; }
    trabalhando(`${b.parentElement.querySelector('b').textContent}...`);
    const r = await api.ferramenta(b.dataset.id);
    trabalhando('');
    toast(r && r.msg ? r.msg : (r && r.ok ? 'Concluído.' : 'Falhou.'), !(r && r.ok));
    if (r && r.reiniciar) perguntarReinicio('Reinicie para concluir o reparo da internet.');
  }));
}

// ───────── sobre
async function telaSobre() {
  api.versao().then((v) => { $('#versao').textContent = v; });
  const c = await api.config();
  $('#cfg-ponto').checked = c.pontoAntes !== false;
  $('#cfg-ponto').addEventListener('change', (e) => { api.salvarConfig({ pontoAntes: e.target.checked }); if ($('#chk-ponto')) $('#chk-ponto').checked = e.target.checked; });
}
$('#btn-canal').addEventListener('click', () => api.abrirCanal());

// ───────── tela (Hz e cor)
let MONS = [];
const ESCADA = [65, 70, 75, 80, 85, 90, 100, 110, 120, 144, 165];
async function telaTela() {
  const r = await api.telaInfo();
  MONS = r.monitores || [];
  if (!MONS.length) { $('#monitores').innerHTML = `<p class="dica">${esc(r.erro || 'Nenhum monitor encontrado.')}</p>`; return; }
  $('#monitores').innerHTML = MONS.map((m, n) => {
    const max = Math.max(...m.taxas);
    const opc = ESCADA.filter((h) => h > max).map((h) => `<option value="${h}">${h} Hz</option>`).join('');
    return `<div class="monitor"><div class="monitor-ic">🖥️</div><div class="monitor-info">
      <div><h2>${esc(m.nome)}${m.principal ? ' <span class="selo">principal</span>' : ''}</h2><p class="dica">${esc(m.placa)} • ${m.largura}×${m.altura}${m.nativo ? ` • padrão de fábrica ${m.nativo} Hz` : ''}</p></div>
      <div><span class="hz-grande">${m.hz} Hz</span> <span class="dica">agora</span></div>
      <div class="chips">${m.taxas.map((h) => `<button class="chip ${h === m.hz ? 'ativo' : ''}" data-m="${n}" data-hz="${h}">${h} Hz</button>`).join('')}</div>
      <div class="overclock">
        <b>🚀 Overclock de tela</b>
        <select id="oc-${n}">${opc}</select>
        <button class="sec" data-testar="${n}">Testar</button>
        <button class="prim" data-auto="${n}">🤖 Achar o máximo sozinho</button>
        ${m.overclockXPC ? `<button class="perigo" data-remover="${n}">Remover overclock</button>` : ''}
      </div>
      <p class="dica">O teste automático sobe de 5 em 5 Hz. A cada passo você confirma se está tudo normal; se não confirmar, ele volta para o último que funcionou.</p>
    </div></div>`;
  }).join('');
  document.querySelectorAll('.chip[data-hz]').forEach((b) => b.addEventListener('click', () => testarHz(MONS[b.dataset.m], Number(b.dataset.hz), false)));
  document.querySelectorAll('[data-testar]').forEach((b) => b.addEventListener('click', () => { const v = Number($(`#oc-${b.dataset.testar}`).value); if (v) testarHz(MONS[b.dataset.testar], v, false); }));
  document.querySelectorAll('[data-auto]').forEach((b) => b.addEventListener('click', () => autoHz(MONS[b.dataset.auto])));
  document.querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', async () => {
    const ok = await modal('Remover overclock?', '<p class="sub">A tela volta exatamente como era antes do XPC Booster. Ela vai piscar por alguns segundos.</p>', [['Cancelar', false], ['Remover', true, 'perigo']]);
    if (!ok) return;
    trabalhando('Voltando a tela ao original...');
    const r2 = await api.telaRemover(MONS[b.dataset.remover].dispositivo);
    trabalhando('');
    toast(r2.ok ? `Tela de volta ao original (${r2.hz} Hz).` : 'Não foi possível remover.', !r2.ok);
    telaTela();
  }));
  const c = (await api.config()).cor;
  if (c) { $('#cor-k').value = c.k; $('#cor-b').value = Math.round(c.brilho * 100); $('#cor-c').value = Math.round(c.contraste * 100); $('#cor-ligar').checked = c.aoLigar; }
  valoresCor();
}

// Mostra o painel de confirmação e espera a resposta (ou o tempo acabar)
function confirmarTeste(hz, segundos, botoes) {
  return new Promise((ok) => {
    $('#teste-hz').textContent = `${hz} Hz`;
    $('#teste-tela').classList.remove('oculto');
    let s = segundos;
    $('#teste-seg').textContent = s;
    const fim = (v) => { clearInterval(it); $('#teste-tela').classList.add('oculto'); ok(v); };
    const it = setInterval(() => { s -= 1; $('#teste-seg').textContent = s; if (s <= 0) fim('tempo'); }, 1000);
    const ac = $('#teste-acoes'); ac.innerHTML = '';
    for (const [rot, val, cls] of botoes) { const b = document.createElement('button'); b.className = cls; b.textContent = rot; b.onclick = () => fim(val); ac.appendChild(b); }
  });
}

async function testarHz(m, alvo, auto) {
  if (ocupado) return null;
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador.', true); return null; }
  trabalhando(`Preparando ${alvo} Hz...`);
  const r = await api.telaTestar(m.dispositivo, alvo);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Não funcionou.', true); return { ok: false, recusado: true }; }
  const botoes = auto
    ? [['↩ Voltar', 'voltar', 'sec'], ['✔ Manter e parar', 'parar', 'sec'], ['✔ Perfeito, subir mais', 'subir', 'prim']]
    : [['↩ Voltar', 'voltar', 'sec'], [`✔ Manter ${r.hz} Hz`, 'manter', 'prim']];
  const resp = await confirmarTeste(r.hz, Math.min(15, r.segundos || 15), botoes);
  const manter = resp === 'manter' || resp === 'parar' || resp === 'subir';
  trabalhando(manter ? 'Salvando...' : 'Voltando...');
  const c = await api.telaConfirmar(manter);
  trabalhando('');
  if (!auto) { toast(manter ? `✔ Tela em ${r.hz} Hz.` : `↩ Voltou para ${c.hz || ''} Hz.`, !manter); telaTela(); }
  return { ok: manter, resp, hz: r.hz };
}

async function autoHz(m) {
  const ok = await modal('Achar o máximo sozinho?', `<p class="sub">O XPC Booster vai subir a taxa de 5 em 5 Hz a partir de ${Math.max(...m.taxas)} Hz. A cada passo a tela pisca e aparece uma contagem: se estiver tudo normal, clique em <b>Perfeito, subir mais</b>. Se a tela ficar preta ou estranha, não faça nada: em 15 segundos ela volta sozinha para o último valor bom.</p>`, [['Cancelar', false], ['Começar', true, 'prim']]);
  if (!ok) return;
  let melhor = null;
  let base = Math.max(...m.taxas);
  for (let alvo = base + 5; alvo <= 240; alvo += 5) {
    const r = await testarHz(m, alvo, true);
    if (!r || !r.ok) break;
    melhor = r.hz;
    if (r.resp === 'parar') break;
    m = (await api.telaInfo()).monitores.find((x) => x.dispositivo === m.dispositivo) || m;
  }
  toast(melhor ? `🚀 Máximo estável encontrado: ${melhor} Hz (já ficou salvo).` : 'Seu monitor ficou na taxa que já tinha: ele não aceitou subir mais.', !melhor);
  telaTela();
}

function valoresCor() {
  $('#v-k').textContent = `${$('#cor-k').value} K`;
  $('#v-b').textContent = `${$('#cor-b').value}%`;
  $('#v-c').textContent = $('#cor-c').value;
}
['#cor-k', '#cor-b', '#cor-c'].forEach((s) => $(s).addEventListener('input', valoresCor));
document.querySelectorAll('#cor-presets .perfil').forEach((b) => b.addEventListener('click', () => {
  $('#cor-k').value = b.dataset.k; $('#cor-b').value = b.dataset.b; $('#cor-c').value = b.dataset.c; valoresCor(); aplicarCor(false);
}));
async function aplicarCor(padrao) {
  if (ocupado) return;
  trabalhando('Ajustando a cor...');
  const r = await api.telaCor({ k: Number($('#cor-k').value), brilho: Number($('#cor-b').value) / 100, contraste: Number($('#cor-c').value) / 100, aoLigar: $('#cor-ligar').checked, padrao });
  trabalhando('');
  toast(r.ok ? (padrao ? 'Cor de volta ao padrão.' : '🎨 Cor aplicada.') : 'A placa de vídeo recusou esse ajuste. Tente um valor mais perto do padrão.', !r.ok);
}
$('#btn-cor').addEventListener('click', () => aplicarCor(false));
$('#btn-cor-padrao').addEventListener('click', () => { $('#cor-k').value = 6500; $('#cor-b').value = 100; $('#cor-c').value = 0; valoresCor(); aplicarCor(true); });
api.aoTelaRevertida((hz) => { $('#teste-tela').classList.add('oculto'); toast(`↩ Sem confirmação: a tela voltou sozinha para ${hz} Hz.`, true); if (carregadas.has('tela')) telaTela(); });

// ───────── jogos: turbo, detector e DNS
const fmtMB = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${Math.round(mb)} MB`);
async function telaJogos() { turboTela(); }
async function turboTela() {
  const e = await api.turboEstado();
  $('#turbo-estado').innerHTML = e ? `<span class="turbo-on">● Turbo ligado desde ${new Date(e.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>` : 'Desligado';
  $('#btn-turbo-ligar').disabled = !!e; $('#btn-turbo-desligar').disabled = !e;
  if (e) { $('#turbo-procs').innerHTML = '<p class="dica">Bom jogo! Quando terminar, clique em "Desligar Turbo".</p>'; return; }
  $('#turbo-procs').innerHTML = '<p class="dica">Vendo o que está aberto...</p>';
  const ps = await api.turboProcessos();
  $('#turbo-procs').innerHTML = ps.length ? '<p class="dica">Programas abertos (marque o que pode fechar durante o jogo):</p>' + ps.map((p) => `<label class="linha-lista"><input type="checkbox" value="${esc(p.nome)}" ${p.marcado ? 'checked' : ''}><div><b>${esc(p.titulo || p.nome)}</b><p>${esc(p.nome)}${p.qtd > 1 ? ` • ${p.qtd} processos` : ''}</p></div><span class="tam">${fmtMB(p.mb)}</span></label>`).join('') : '<p class="dica">Nenhum programa pesado aberto.</p>';
}
$('#btn-turbo-ligar').addEventListener('click', async () => {
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador.', true); return; }
  const fechar = [...document.querySelectorAll('#turbo-procs input:checked')].map((i) => i.value);
  trabalhando('Ligando o Turbo...');
  const r = await api.turboLigar(fechar);
  trabalhando('');
  toast(r.ok ? `🚀 Turbo ligado: ${r.fechados} programa(s) fechado(s), ${fmtMB(r.liberadoMB || 0)} de RAM liberados.` : (r.erro || 'Não foi possível ligar.'), !r.ok);
  turboTela();
});
$('#btn-turbo-desligar').addEventListener('click', async () => {
  trabalhando('Desligando o Turbo...');
  const r = await api.turboDesligar($('#turbo-reabrir').checked);
  trabalhando('');
  toast(r.ok ? `Turbo desligado. Tudo voltou ao normal${r.reabertos ? ` (${r.reabertos} programa(s) reaberto(s))` : ''}.` : 'Falha ao desligar.', !r.ok);
  turboTela();
});

let JOGOS = [];
async function buscarJogos() {
  trabalhando('Procurando jogos...');
  const r = await api.jogosDetectar();
  trabalhando('');
  JOGOS = r.jogos || [];
  $('#btn-jogos-otim').disabled = $('#btn-jogos-desf').disabled = !JOGOS.length;
  $('#lista-jogos').innerHTML = JOGOS.length ? JOGOS.map((j) => `<label class="linha-lista"><input type="checkbox" value="${esc(j.id)}" ${j.otimizado ? '' : 'checked'}><div><b>${esc(j.nome)}</b><p>${esc(j.loja)} • ${esc(j.exes.map((x) => x.split('\\').pop()).join(', '))}</p></div>${j.otimizado ? '<span class="selo ok">✔ otimizado</span>' : '<span class="selo">' + esc(j.loja) + '</span>'}</label>`).join('') : `<p class="dica">${esc(r.erro || 'Nenhum jogo encontrado nas lojas conhecidas.')}</p>`;
}
$('#btn-jogos-buscar').addEventListener('click', buscarJogos);
$('#btn-jogos-otim').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#lista-jogos input:checked')].map((i) => i.value);
  if (!ids.length) { toast('Marque os jogos.', true); return; }
  trabalhando('Otimizando jogos...');
  const r = await api.jogosOtimizar(ids);
  trabalhando('');
  toast(r.ok ? `🎯 ${r.resultados.length} jogo(s) otimizado(s).` : (r.erro || 'Falhou.'), !r.ok);
  buscarJogos();
});
$('#btn-jogos-desf').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#lista-jogos input:checked')].map((i) => i.value).filter((id) => JOGOS.find((j) => j.id === id && j.otimizado));
  if (!ids.length) { toast('Marque jogos que já estão otimizados.', true); return; }
  trabalhando('Desfazendo...');
  await api.jogosDesfazer(ids);
  trabalhando('');
  toast('↩ Ajustes dos jogos desfeitos.');
  buscarJogos();
});

$('#btn-dns').addEventListener('click', async () => {
  trabalhando('Testando DNS...');
  $('#lista-dns').innerHTML = '<p class="dica">Medindo cada servidor com 8 sites...</p>';
  const r = await api.dnsTestar();
  trabalhando('');
  if (!r.ok) { $('#lista-dns').innerHTML = `<p class="dica">${esc(r.erro || 'Não foi possível testar.')}</p>`; return; }
  const max = Math.max(...r.resultados.map((x) => x.ms), 1);
  $('#lista-dns').innerHTML = `<p class="dica">DNS atual: ${esc(r.atuais.join(', ') || 'automático')}</p>` + r.resultados.map((x, i) => `<div class="linha-lista sem-check"><div><b>${i === 0 ? '🏆 ' : ''}${esc(x.nome)}</b><p>${esc(x.ip)}${x.falhas ? ` • ${x.falhas} falha(s)` : ''}</p></div>
    <div class="acao-linha"><div class="dns-barra ${x.ms > 60 ? 'lento' : ''}"><i data-w="${Math.max(4, Math.round((x.ms / max) * 100))}"></i></div><b>${x.ms} ms</b><button class="${i === 0 ? 'prim' : 'sec'}" data-dns="${esc(x.nome)}">Usar</button></div></div>`).join('');
  document.querySelectorAll('#lista-dns i[data-w]').forEach((i) => { i.style.width = i.dataset.w + '%'; });
  document.querySelectorAll('[data-dns]').forEach((b) => b.addEventListener('click', async () => {
    trabalhando('Trocando o DNS...');
    const a = await api.dnsAplicar(r.adaptador, b.dataset.dns);
    trabalhando('');
    toast(a.ok ? `🌐 DNS trocado para ${b.dataset.dns}.` : 'Não foi possível trocar o DNS.', !a.ok);
  }));
});

// ───────── teste de velocidade e relatório
const fmtNum = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
function desenharBench(h, comp) {
  const el = $('#bench-res');
  if (!h || !h.length) { el.innerHTML = '<p class="dica">Nenhuma medição ainda. Clique em "Medir agora" antes de otimizar.</p>'; return; }
  if (comp && comp.itens.length) {
    el.innerHTML = `<div class="bench-geral"><b class="${comp.geral < 0 ? 'neg' : ''}">${comp.geral >= 0 ? '+' : ''}${fmtNum(comp.geral)}%</b><span class="sub">de ganho médio entre ${new Date(comp.antes).toLocaleDateString('pt-BR')} (antes) e ${new Date(comp.depois).toLocaleDateString('pt-BR')} (depois)</span></div>
      <table class="tabela"><tr><th>Medição</th><th>Antes</th><th>Depois</th><th>Ganho</th></tr>${comp.itens.map((i) => `<tr><td>${esc(i.nome)}</td><td>${fmtNum(i.antes)} ${esc(i.un)}</td><td>${fmtNum(i.depois)} ${esc(i.un)}</td><td class="ganho ${i.ganho < 0 ? 'neg' : ''}">${i.ganho >= 0 ? '+' : ''}${fmtNum(i.ganho)}%</td></tr>`).join('')}</table>
      <p class="dica">Diferenças de até 5% são normais entre uma medição e outra.</p>`;
    return;
  }
  const m = h[h.length - 1];
  const linhas = [['Processador (1 núcleo)', m.cpuUm, 'MB/s'], ['Processador (todos os núcleos)', m.cpuTodos, 'MB/s'], ['Disco: leitura aleatória', m.discoAleatorio, 'MB/s'], ['Disco: leitura contínua', m.discoSequencial, 'MB/s'], ['Memória RAM', m.memoria, 'MB/s'], ['Tempo para ligar', m.boot, 's'], ['RAM ocupada parado', m.ramUsoMB, 'MB'], ['Processos rodando', m.processos, '']].filter((x) => x[1]);
  el.innerHTML = `<p class="sub">✔ Medição "antes" guardada em ${new Date(m.quando).toLocaleString('pt-BR')}. Agora otimize, reinicie o PC e meça de novo para ver o ganho.</p><table class="tabela">${linhas.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td><b>${fmtNum(b)} ${c}</b></td></tr>`).join('')}</table>`;
}
async function telaVelocidade() { const r = await api.benchHistorico(); desenharBench(r.historico, r.comparacao); }
$('#btn-bench').addEventListener('click', async () => {
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador para medir o disco.', true); }
  trabalhando('Medindo...');
  const r = await api.benchMedir();
  trabalhando('');
  if (!r.ok) { toast('Falha na medição.', true); return; }
  desenharBench(r.historico, r.comparacao);
  toast(r.comparacao ? `📈 Ganho médio: ${r.comparacao.geral >= 0 ? '+' : ''}${fmtNum(r.comparacao.geral)}%` : '📈 Medição "antes" guardada.');
});
$('#btn-bench-zerar').addEventListener('click', async () => {
  const ok = await modal('Começar do zero?', '<p class="sub">Apaga as medições guardadas. A próxima medição vira o novo "antes".</p>', [['Cancelar', false], ['Apagar medições', true, 'perigo']]);
  if (ok) { await api.benchLimpar(); desenharBench([], null); }
});
async function gerarRelatorio() {
  trabalhando('Montando o relatório...');
  const r = await api.relatorio();
  trabalhando('');
  if (r.ok) toast('📄 Relatório salvo e aberto no navegador.'); else if (!r.cancelado) toast(r.erro || 'Falha ao gerar o relatório.', true);
}
$('#btn-relatorio').addEventListener('click', gerarRelatorio);
$('#btn-relatorio-ini').addEventListener('click', gerarRelatorio);

// ───────── arquivos
const extrasDiscos = () => [...document.querySelectorAll('#arq-discos input:checked')].map((i) => i.value);
async function telaArquivos() {
  if (!INFO || INFO.erro) INFO = await api.info();
  const sis = INFO.letraSistema || 'C';
  const outros = (INFO.volumes || []).filter((v) => v.letra !== sis);
  $('#arq-discos').innerHTML = outros.map((v) => `<label class="chave"><input type="checkbox" value="${esc(v.letra)}:\\"> incluir disco ${esc(v.letra)}:</label>`).join(' ');
}
function listaArquivos(el, arquivos, vazio) {
  if (!arquivos.length) { el.innerHTML = `<p class="dica">${vazio}</p>`; return; }
  const total = arquivos.reduce((s, a) => s + a.bytes, 0);
  el.innerHTML = `<p class="dica">${arquivos.length} arquivo(s), ${fmtBytes(total)} no total.</p>` + arquivos.map((a) => `<label class="linha-lista"><input type="checkbox" value="${esc(a.caminho)}"><div><b>${esc(a.nome)}</b><p>${esc(a.caminho)} • ${esc(a.data)}</p></div><span class="tam">${fmtBytes(a.bytes)}</span></label>`).join('')
    + '<div class="acoes"><button class="perigo" data-lixeira="1">Mandar marcados para a Lixeira</button></div>';
  el.querySelector('[data-lixeira]').addEventListener('click', () => lixeira(el));
}
async function lixeira(el, depois) {
  const sel = [...el.querySelectorAll('input:checked')].map((i) => i.value);
  if (!sel.length) { toast('Marque os arquivos.', true); return; }
  const ok = await modal('Mandar para a Lixeira?', `<p class="sub">${sel.length} arquivo(s) vão para a Lixeira. Dá para recuperar de lá se precisar.</p>`, [['Cancelar', false], ['Mandar para a Lixeira', true, 'perigo']]);
  if (!ok) return;
  trabalhando('Movendo para a Lixeira...');
  const r = await api.arqLixeira(sel, extrasDiscos());
  trabalhando('');
  toast(r.ok ? `🗑️ ${r.ok} arquivo(s) na Lixeira (${fmtBytes(r.bytes)}).${r.falhas.length ? ` ${r.falhas.length} não puderam ser movidos.` : ''}` : 'Falhou.', !r.ok);
  sel.forEach((c) => { const i = [...el.querySelectorAll('input')].find((x) => x.value === c); if (i && !r.falhas.includes(c)) i.closest('label').remove(); });
}
$('#btn-arq-grandes').addEventListener('click', async () => {
  trabalhando('Procurando arquivos grandes...');
  const r = await api.arqGrandes(Number($('#arq-min').value), extrasDiscos());
  trabalhando('');
  listaArquivos($('#lista-grandes'), r.arquivos || [], 'Nenhum arquivo desse tamanho.');
});
$('#btn-arq-down').addEventListener('click', async () => {
  trabalhando('Procurando downloads velhos...');
  const r = await api.arqDownloads(30);
  trabalhando('');
  listaArquivos($('#lista-down'), r.arquivos || [], '✔ Nenhum instalador velho na pasta Downloads.');
  $('#lista-down').querySelectorAll('input').forEach((i) => { i.checked = true; });
});
$('#btn-arq-dup').addEventListener('click', async () => {
  trabalhando('Procurando duplicados (pode levar alguns minutos)...');
  const r = await api.arqDuplicados(extrasDiscos());
  trabalhando('');
  const el = $('#lista-dup');
  const g = r.grupos || [];
  if (!g.length) { el.innerHTML = '<p class="dica">✔ Nenhum arquivo duplicado encontrado.</p>'; return; }
  const sobra = g.reduce((s, x) => s + x.bytes * (x.copias.length - 1), 0);
  el.innerHTML = `<p class="dica">${g.length} grupo(s) de arquivos iguais. Dá para liberar ${fmtBytes(sobra)}.</p>` + g.map((x) => `<div class="grupo-dup"><b>${fmtBytes(x.bytes)} × ${x.copias.length} cópias</b>${x.copias.map((c, i) => `<label><input type="checkbox" value="${esc(c.caminho)}" ${i === 0 ? '' : 'checked'}><span>${esc(c.caminho)}</span><span>${i === 0 ? 'mais antiga (manter)' : esc(c.data)}</span></label>`).join('')}</div>`).join('')
    + '<div class="acoes"><button class="perigo" id="btn-dup-lixeira">Mandar marcados para a Lixeira</button></div>';
  $('#btn-dup-lixeira').addEventListener('click', () => lixeira(el));
});

// ───────── programas
let PROGS = [];
// ───────── pós-formatação
let POS = null, POS_INST = [];
async function posCarregar() {
  POS = await api.posCatalogo();
  $('#pos-kits').innerHTML = POS.kits.map((k) => `<button class="perfil" data-kit="${k.id}"><b>${esc(k.nome)}</b><small>${esc(k.desc)}</small></button>`).join('');
  document.querySelectorAll('[data-kit]').forEach((b) => b.addEventListener('click', () => {
    const kit = POS.kits.find((k) => k.id === b.dataset.kit);
    document.querySelectorAll('#pos-grupos input').forEach((i) => { if (kit.ids.includes(i.value) && !POS_INST.includes(i.value)) i.checked = true; });
    document.querySelectorAll('[data-kit]').forEach((x) => x.classList.toggle('ativo', x === b));
  }));
  posDesenhar();
}
function posDesenhar() {
  const marcados = new Set([...document.querySelectorAll('#pos-grupos input:checked')].map((i) => i.value));
  $('#pos-grupos').innerHTML = POS.grupos.map((g) => `<div class="grupo"><div class="grupo-titulo">${g.icone} ${esc(g.nome)}</div><div class="pos-grade">${g.itens.map((i) => {
    const tem = POS_INST.includes(i.id);
    return `<label class="pos-item ${tem ? 'tem' : ''}"><input type="checkbox" value="${esc(i.id)}" ${marcados.has(i.id) && !tem ? 'checked' : ''} ${tem ? 'disabled' : ''}><span><b>${esc(i.nome)}</b>${i.desc ? `<small>${esc(i.desc)}</small>` : ''}</span>${tem ? '<em>✔ instalado</em>' : ''}</label>`;
  }).join('')}</div></div>`).join('');
}
$('#btn-pos-ver').addEventListener('click', async () => {
  trabalhando('Vendo o que já está instalado...');
  const r = await api.posInstalados();
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Não foi possível verificar.', true); return; }
  POS_INST = r.ids;
  posDesenhar();
  const n = POS.grupos.flatMap((g) => g.itens).filter((i) => POS_INST.includes(i.id)).length;
  $('#pos-info').textContent = `${n} da lista já instalado(s)`;
});
$('#btn-pos-limpar').addEventListener('click', () => { document.querySelectorAll('#pos-grupos input').forEach((i) => { i.checked = false; }); document.querySelectorAll('[data-kit]').forEach((x) => x.classList.remove('ativo')); });
$('#btn-pos-instalar').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#pos-grupos input:checked')].map((i) => i.value);
  if (!ids.length) { toast('Marque os programas ou escolha um kit.', true); return; }
  if (INFO && INFO.admin === false) { toast('Abra o XPC Booster como administrador.', true); return; }
  const ok = await modal('Instalar programas?', `<p class="sub">${ids.length} programa(s) serão baixados e instalados, um de cada vez. Pode levar alguns minutos; dá para usar o PC enquanto isso.</p>`, [['Cancelar', false], ['Instalar', true, 'prim']]);
  if (!ok) return;
  trabalhando('Instalando programas...');
  const r = await api.posInstalar(ids);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Falha na instalação.', true); return; }
  const bons = r.resultados.filter((x) => x.ok);
  const ruins = r.resultados.filter((x) => !x.ok);
  POS_INST = [...new Set([...POS_INST, ...bons.map((x) => x.id)])];
  posDesenhar();
  toast(`📦 ${bons.length} de ${r.resultados.length} instalado(s).${ruins.length ? ' Não deu: ' + ruins.map((x) => x.nome).join(', ') : ''}`, !!ruins.length);
});

async function telaProgramas() {
  if (!POS) posCarregar();
  $('#lista-prog').innerHTML = '<p class="dica">Carregando...</p>';
  PROGS = await api.progListar();
  desenharProgs();
}
function desenharProgs() {
  const q = ($('#prog-busca').value || '').toLowerCase();
  const l = PROGS.filter((p) => !q || (p.nome + ' ' + p.editora).toLowerCase().includes(q));
  $('#lista-prog').innerHTML = l.length ? l.map((p) => `<div class="linha-lista sem-check"><div><b>${esc(p.nome)}</b><p>${esc([p.editora, p.versao && 'versão ' + p.versao, p.data && 'instalado em ' + p.data].filter(Boolean).join(' • '))}</p></div>
    <div class="acao-linha">${p.mb ? `<span class="tam">${fmtMB(p.mb)}</span>` : ''}<button class="perigo" data-chave="${esc(p.chave)}">Desinstalar</button></div></div>`).join('') : '<p class="dica">Nenhum programa encontrado.</p>';
  document.querySelectorAll('[data-chave]').forEach((b) => b.addEventListener('click', () => desinstalar(b.dataset.chave)));
}
$('#prog-busca').addEventListener('input', desenharProgs);
async function desinstalar(chave) {
  const p = PROGS.find((x) => x.chave === chave);
  const ok = await modal(`Desinstalar ${p.nome}?`, '<p class="sub">O desinstalador do próprio programa vai abrir. Siga os passos dele. Quando terminar, o XPC Booster procura as sobras.</p>', [['Cancelar', false], ['Desinstalar', true, 'perigo']]);
  if (!ok) return;
  trabalhando(`Desinstalando ${p.nome}...`);
  const r = await api.progDesinstalar(chave);
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Falhou.', true); return; }
  if (!r.removido) toast('O programa ainda aparece como instalado (talvez a desinstalação tenha sido cancelada).', true);
  if (r.sobras.length) {
    const html = '<p class="sub">Sobras encontradas (vão para a Lixeira; as do registro são apagadas):</p>' + r.sobras.map((s, i) => `<label class="chave"><input type="checkbox" data-s="${i}" checked> ${esc(s.caminho)} ${s.mb ? `(${fmtMB(s.mb)})` : ''}</label>`).join('');
    const ap = await modal('Apagar sobras?', html, [['Manter', false], ['Apagar marcadas', true, 'perigo']]);
    if (ap) {
      const marc = [...document.querySelectorAll('#modal-corpo input:checked')].map((i) => r.sobras[Number(i.dataset.s)]);
      const a = await api.progSobras(marc);
      toast(`🧹 ${a.apagadas || 0} sobra(s) apagada(s).`);
    }
  } else if (r.removido) toast(`✔ ${p.nome} desinstalado, sem sobras.`);
  telaProgramas();
}
$('#btn-prog-upd').addEventListener('click', async () => {
  trabalhando('Verificando atualizações...');
  const r = await api.progAtualizacoes();
  trabalhando('');
  const el = $('#lista-upd');
  if (!r.ok) { el.innerHTML = `<p class="dica">${esc(r.erro || 'Não foi possível verificar.')}</p>`; return; }
  el.innerHTML = r.programas.length ? r.programas.map((p) => `<label class="linha-lista"><input type="checkbox" value="${esc(p.id)}" checked><div><b>${esc(p.nome)}</b><p>${esc(p.versao)} → <b>${esc(p.nova)}</b></p></div><span class="selo">${esc(p.id)}</span></label>`).join('') + '<div class="acoes"><button class="prim" id="btn-upd-todos">⬆️ Atualizar marcados</button></div>' : '<p class="dica">✔ Todos os programas estão atualizados.</p>';
  const b = $('#btn-upd-todos');
  if (b) b.addEventListener('click', async () => {
    const ids = [...el.querySelectorAll('input:checked')].map((i) => i.value);
    if (!ids.length) return;
    trabalhando('Atualizando programas...');
    const u = await api.progAtualizar(ids);
    trabalhando('');
    const ok = (u.resultados || []).filter((x) => x.ok).length;
    toast(`⬆️ ${ok} de ${ids.length} programa(s) atualizado(s).`, ok < ids.length);
  });
});

// ───────── manutenção semanal
async function manutCarregar() {
  const e = await api.manutEstado();
  $('#manut-ligada').checked = !!e.ligada;
  $('#manut-info').textContent = e.ligada ? `Próxima: ${e.proxima}` : 'Desligada';
}
async function manutSalvar() {
  trabalhando('Salvando manutenção...');
  const r = $('#manut-ligada').checked ? await api.manutLigar($('#manut-dia').value, $('#manut-hora').value) : await api.manutDesligar();
  trabalhando('');
  if (!r.ok) { toast(r.erro || 'Não foi possível salvar (precisa de administrador).', true); }
  manutCarregar();
}
['#manut-ligada', '#manut-dia', '#manut-hora'].forEach((s) => $(s).addEventListener('change', manutSalvar));

// ───────── placa de vídeo
const MARCAS = [['amd', 'AMD (Radeon)', /amd|radeon|ati /i], ['nvidia', 'NVIDIA (GeForce)', /nvidia|geforce|quadro|rtx/i], ['intel', 'Intel', /intel/i]];
async function telaGpu() {
  if (!CAT) CAT = await api.catalogo();
  if (!INFO || INFO.erro) INFO = await api.info();
  const gpus = INFO.gpus || [];
  $('#gpu-placas').innerHTML = gpus.map((g) => { const m = MARCAS.find((x) => x[2].test(g)); return `<div class="mini gpu-card"><span class="gpu-marca ${m ? m[0] : 'outra'}">${m ? m[0].toUpperCase() : 'GPU'}</span><b>${esc(g)}</b></div>`; }).join('') || '<p class="dica">Nenhuma placa de vídeo encontrada.</p>';
  desenharGpu();
}
function desenharGpu() {
  const gpus = (INFO && INFO.gpus) || [];
  const todas = $('#gpu-todas').checked;
  const lista = CAT.gpuTodos || CAT.itens.filter((i) => i.cat === 'gpu');
  const marcados = new Set([...document.querySelectorAll('#gpu-lista input:checked')].map((i) => i.value));
  const grupos = [...MARCAS.map(([id, nome, re]) => ({ id, nome, tem: gpus.some((g) => re.test(g)) })), { id: null, nome: 'Qualquer placa de vídeo', tem: true }];
  $('#gpu-lista').innerHTML = grupos.map((g) => {
    const itens = lista.filter((i) => (i.requer || null) === g.id);
    if (!itens.length || (!g.tem && !todas)) return '';
    return `<div class="grupo ${g.tem ? '' : 'indisponivel'}"><div class="grupo-titulo">${g.id ? `<span class="gpu-marca ${g.id}">${g.id.toUpperCase()}</span>` : '🎴'} ${esc(g.nome)}${g.tem ? '' : ' — não encontrada neste PC'}</div>` +
      itens.map((i) => {
        const feito = CAT.aplicados.includes(i.id);
        return `<label class="item"><input type="checkbox" value="${i.id}" ${g.tem ? '' : 'disabled'} ${marcados.has(i.id) ? 'checked' : ''}>
          <div><b>${esc(i.nome)}</b><p>${esc(i.desc)}</p></div>
          <div class="selos">${feito ? (CAT.doXPC.includes(i.id) ? '<span class="selo ok">✔ aplicado</span>' : '<span class="selo ok">✔ já ativo</span>') : ''}${i.nivel === 'avancado' ? '<span class="selo av">avançado</span>' : ''}${i.reinicio ? '<span class="selo rei">pede reinício</span>' : ''}</div></label>`;
      }).join('') + '</div>';
  }).join('');
}
$('#gpu-todas').addEventListener('change', desenharGpu);
$('#btn-gpu-aplicar').addEventListener('click', () => {
  const ids = [...document.querySelectorAll('#gpu-lista input:checked')].map((i) => i.value);
  if (!ids.length) { toast('Marque pelo menos um ajuste da placa de vídeo.', true); return; }
  aplicar(ids);
});
$('#btn-gpu-desfazer').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('#gpu-lista input:checked')].map((i) => i.value).filter((id) => CAT.doXPC.includes(id));
  if (!ids.length) { toast('Nenhum dos marcados foi aplicado pelo XPC Booster.', true); return; }
  await desfazer(ids);
  desenharGpu();
});
$('#btn-gpu-shaders').addEventListener('click', async () => {
  trabalhando('Limpando o cache de sombreadores...');
  const r = await api.limpeza('limpar', ['shaders']);
  trabalhando('');
  const lib = r.ok ? r.resultados.reduce((s, x) => s + (Number(x.liberado) || 0), 0) : 0;
  toast(r.ok ? `🧽 Cache de sombreadores limpo: ${fmtBytes(lib)} liberados.` : 'Não foi possível limpar.', !r.ok);
});
$('#btn-gpu-reiniciar').addEventListener('click', async () => {
  const ok = await modal('Reiniciar o driver de vídeo?', '<p class="sub">A tela vai ficar preta e piscar por alguns segundos. Salve o que estiver fazendo antes.</p>', [['Cancelar', false], ['Reiniciar driver', true, 'prim']]);
  if (!ok) return;
  trabalhando('Reiniciando o driver de vídeo...');
  const r = await api.ferramenta('reiniciar_video');
  trabalhando('');
  toast(r && r.msg ? r.msg : 'Concluído.', !(r && r.ok));
});

// ───────── anúncio (banner 728x90 do site, iframe isolado)
let ANUNCIO = null;
function montarAnuncio(el) {
  if (!ANUNCIO || el.dataset.montado) return;
  el.dataset.montado = '1';
  el.innerHTML = '<div class="anuncio-topo"><span class="anuncio-rotulo">Patrocinado · o XPC Booster é grátis e completo</span>'
    + '<button class="anuncio-fechar" title="Fechar anúncio">✕ Fechar anúncio</button></div><div class="anuncio-caixa"></div>';
  const f = document.createElement('iframe');
  f.src = ANUNCIO.url;
  f.title = 'Anúncio';
  f.setAttribute('scrolling', 'no');
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  el.querySelector('.anuncio-caixa').appendChild(f);
  ajustarAnuncios();
}
function ajustarAnuncios() {
  document.querySelectorAll('.anuncio .anuncio-caixa').forEach((c) => {
    const larg = c.parentElement.parentElement.clientWidth || c.parentElement.clientWidth;
    if (!larg) return;   // tela escondida: ajusta quando aparecer
    const esc = Math.min(1, (larg - 16) / 728);
    c.style.transform = esc < 1 ? `scale(${esc})` : '';
    c.style.marginBottom = esc < 1 ? `${-90 * (1 - esc)}px` : '';
  });
}
window.addEventListener('resize', ajustarAnuncios);
// clique no anúncio: a janela perde o foco para o iframe -> avisa o programa (só assim o navegador pode abrir)
window.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') { api.anuncioClique(); document.activeElement.blur(); } }, 0); });
async function iniciarAnuncios() {
  try { ANUNCIO = await api.anuncioConfig(); } catch (_) { ANUNCIO = null; }
  if (!ANUNCIO) return;
  for (const pos of ANUNCIO.posicoes) {
    const el = document.querySelector(`.anuncio[data-pos="${pos}"]`);
    if (el && pos !== 'espera') montarAnuncio(el);
  }
  if (ANUNCIO.posicoes.includes('rodape')) document.querySelector('main').style.paddingBottom = '150px';
}
// ───────── Pix de apoio: o X do anúncio. Não é versão paga; o Pix substitui o patrocínio e os anúncios somem deste PC.
document.addEventListener('click', (e) => {
  if (e.target.closest('.anuncio-fechar')) abrirApoio();
  if (e.target.id === 'tenho-chave') { e.preventDefault(); fecharModal('chave'); }
});
let apoioAberto = false;
export async function abrirApoio() {
  if (apoioAberto) return;
  apoioAberto = true;
  try { await fluxoApoio(); } finally { apoioAberto = false; }
}
async function fluxoApoio() {
  const sim = await modal('Fechar os anúncios', `
    <p><b>O XPC Booster é gratuito e completo. Não existe versão paga nem versão Pro.</b></p>
    <p class="sub">Os anúncios são dos patrocinadores. Com um Pix de apoio de <b>R$ 10,00</b> você ganha uma chave que tira os anúncios <b>em qualquer computador</b>.</p>
    <p class="dica">O Pix aparece no nome do responsável pela Xerife Tech. <a href="#" id="tenho-chave">Tenho uma chave</a></p>`,
    [['Agora não', false], ['Apoiar com Pix de R$ 10,00', true, 'prim']]);
  if (sim === 'chave') return digitarChave();
  if (!sim) return;
  modal('Gerando o Pix…', '<p class="sub">Só um instante.</p>', []);
  const r = await api.apoioPix();
  if (!r || !r.ok) {
    await modal('Não deu certo agora', `<p class="sub">${esc((r && r.mensagem) || 'Tente de novo em instantes.')}</p>`, [['Fechar', true, 'prim']]);
    return;
  }
  if (r.pago) return apoioConcluido(r.chave);
  const valor = 'R$ ' + Number(r.valor || 10).toFixed(2).replace('.', ',');
  const qr = r.qr ? `<img class="pix-qr" src="data:image/png;base64,${esc(r.qr)}" alt="QR Code Pix">`
    : '<div class="pix-qr pix-qr-teste">PIX DE<br>TESTE<small>aprova sozinho</small></div>';
  let parar = false;
  modal(`Pix de apoio · ${valor}`, `
    <div class="pix">${qr}
      <div class="pix-lado">
        <p class="sub">No app do seu banco, escolha <b>Pix › Ler QR Code</b>, ou copie o código abaixo e use o <b>Pix Copia e Cola</b>.</p>
        <textarea class="pix-codigo" readonly>${esc(r.copia_cola)}</textarea>
        <button class="sec" id="pix-copiar">Copiar código Pix</button>
        <p class="pix-espera"><span class="pix-ponto"></span> Aguardando o pagamento…</p>
      </div>
    </div>
    <p class="sub pix-nota">Não é versão paga: é um apoio que só tira os anúncios. Depois de pagar, a sua chave aparece aqui.</p>`,
    [['Cancelar', false]]).then(() => { parar = true; });
  $('#pix-copiar').onclick = async () => { await api.copiar(r.copia_cola); toast('Código Pix copiado.'); };
  const fim = r.expira ? r.expira * 1000 : Date.now() + 30 * 60 * 1000;
  while (!parar && Date.now() < fim) {
    await new Promise((ok) => setTimeout(ok, 4000));
    if (parar) return;
    const s = await api.apoioStatus(r.id);
    if (s && s.pago) { parar = true; $('#modal').classList.add('oculto'); return apoioConcluido(s.chave); }
  }
  if (!parar) { $('#modal').classList.add('oculto'); toast('O Pix venceu. Se quiser, gere outro no ✕ do anúncio.', true); }
}
export async function digitarChave() {
  for (;;) {
    const ok = await modal('Tenho uma chave', '<p class="sub">Digite ou cole a chave que você recebeu ao apoiar.</p><input id="campo-chave" class="campo" maxlength="30" placeholder="XRF-XXXX-XXXX-XXXX-XXXX" spellcheck="false" data-sem-traducao>', [['Cancelar', false], ['Usar chave', true, 'prim']]);
    if (!ok) return;
    const r = await api.chaveUsar($('#campo-chave').value);
    if (r && r.ok) return apoioConcluido(r.chave);
    toast((r && r.mensagem) || 'Não foi possível conferir a chave agora.', true);
  }
}
async function apoioConcluido(chave) {
  ANUNCIO = null;
  clearTimeout(esperaTimer);
  document.querySelectorAll('.anuncio').forEach((el) => { el.innerHTML = ''; delete el.dataset.montado; });
  document.querySelector('.anuncio-espera')?.classList.add('oculto');
  document.querySelector('main').style.paddingBottom = '';
  const copiar = await modal('Obrigado pelo apoio! 💚', `
    <p><b>Pronto: os anúncios foram removidos.</b></p>
    ${chave ? `<p class="sub">Esta é a sua chave. Guarde: ela também tira os anúncios em outros computadores.</p><p class="chave-grande" data-sem-traducao>${esc(chave)}</p>` : ''}
    <p class="sub">Seu apoio ajuda a manter o XPC Booster grátis e sempre atualizado.</p>`,
    chave ? [['Fechar', false], ['Copiar chave', true, 'prim']] : [['Fechar', false, 'prim']]);
  if (copiar) { await api.copiar(chave); toast('Chave copiada.'); }
  document.dispatchEvent(new Event('apoio-mudou'));
}

// telas de espera: o banner aparece só se a tarefa demorar mais de 3 s
let esperaTimer = null;
function anuncioEspera(ligado) {
  const el = document.querySelector('.anuncio[data-pos="espera"]');
  if (!el || !ANUNCIO || !ANUNCIO.posicoes.includes('espera')) return;
  clearTimeout(esperaTimer);
  const naTelaDrivers = !document.querySelector('#tela-drivers').classList.contains('oculto');
  if (ligado && naTelaDrivers) esperaTimer = setTimeout(() => { montarAnuncio(el); el.classList.remove('oculto'); ajustarAnuncios(); }, 3000);
  else el.classList.add('oculto');
}

// ───────── atualização automática (GitHub)
let ATUAL = null;
async function verificarAtualizacao(manual) {
  const r = await api.atualizacaoVerificar();
  ATUAL = r;
  const info = $('#atualizacao-info');
  if (info) info.textContent = r.temNova ? `Versão ${r.versao} disponível.` : r.erro ? `Não consegui verificar agora (${r.erro}).` : r.desenvolvimento ? 'Modo de desenvolvimento: atualização desligada.' : `Você está na versão mais nova (${r.atual}).`;
  if (!r.temNova) { if (manual) toast(info ? info.textContent : 'Sem atualização.', !!r.erro); return; }
  if (!manual && !r.obrigatoria && sessionStorage.getItem('xpc-depois') === r.versao) return;
  const el = $('#atualizacao');
  el.className = 'atualizacao' + (r.obrigatoria ? ' obrigatoria' : '');
  el.innerHTML = `<span class="atu-ic">🚀</span><div class="txt"><div><b>XPC Booster ${esc(r.versao)} disponível</b> · você está na ${esc(r.atual)}${r.obrigatoria ? ' · <b style="color:var(--rosa)">atualização importante</b>' : ''} · ${r.tamanhoMB} MB</div>${r.notas ? `<details><summary>O que mudou</summary><pre>${esc(r.notas)}</pre></details>` : ''}</div>
    ${r.obrigatoria ? '' : '<button class="sec pequeno" id="btn-atu-depois">Depois</button>'}<button class="prim" id="btn-atu-agora">Atualizar agora</button>`;
  const d = $('#btn-atu-depois');
  if (d) d.addEventListener('click', () => { sessionStorage.setItem('xpc-depois', r.versao); el.classList.add('oculto'); });
  $('#btn-atu-agora').addEventListener('click', aplicarAtualizacao);
}
async function aplicarAtualizacao() {
  if (ocupado) { toast('Espere a tarefa atual terminar.', true); return; }
  trabalhando('Baixando a atualização...');
  const r = await api.atualizacaoAplicar();
  if (!r.ok) { trabalhando(''); toast(r.erro || 'Não foi possível atualizar.', true); }
  // ok: o programa fecha sozinho e abre de novo na versão nova
}
$('#btn-atualizacao').addEventListener('click', () => verificarAtualizacao(true));
setTimeout(() => verificarAtualizacao(false), 4000);
setInterval(() => verificarAtualizacao(false), 6 * 60 * 60 * 1000);

$('#btn-reabrir-admin').addEventListener('click', async () => {
  const r = await api.reabrirAdmin();
  if (!r.ok) toast(r.erro || 'Não foi possível reabrir.', true);
});

export { $, esc, api, fmtBytes, num, toast, trabalhando, modal, perguntarReinicio, irPara, aplicar, manutCarregar, turboTela };
export const estado = { get INFO() { return INFO; }, get CAT() { return CAT; }, get JOGOS() { return JOGOS; }, get ocupado() { return ocupado; }, get SAUDE() { return SAUDE; } };
export function comecar() { telaInicio(); iniciarAnuncios(); }
