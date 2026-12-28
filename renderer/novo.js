// Telas e recursos da 1.7.0
import { $, esc, api, fmtBytes, num, toast, trabalhando, modal, perguntarReinicio, irPara, aplicar, desfazer, manutCarregar, turboTela, TELAS, AO_ENTRAR, estado, abrirApoio, digitarChave, comecar } from './app.js';

const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const hora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dica = (t) => `<p class="dica">${t}</p>`;
async function comStatus(texto, fn) { trabalhando(texto); try { return await fn(); } finally { trabalhando(''); } }
const semAdmin = () => { if (estado.INFO && estado.INFO.admin === false) { toast('Abra o XPC Booster como administrador.', true); return true; } return false; };

// ───────── idioma: traduz os textos conforme aparecem na tela
let motorIdioma = null, observador = null;
const ATRIBUTOS = ['title', 'placeholder'];
function pular(el) { return !el || !!el.closest('[data-sem-traducao], script, style, textarea, code'); }
function traduzirNo(no) {
  if (no.nodeType === 3) {
    if (pular(no.parentElement)) return;
    const n = motorIdioma.t(no.data);
    if (n !== no.data) no.data = n;
    return;
  }
  if (no.nodeType !== 1 || pular(no)) return;
  for (const el of [no, ...no.querySelectorAll('[title], [placeholder]')]) for (const a of ATRIBUTOS) { const v = el.getAttribute(a); if (v) { const n = motorIdioma.t(v); if (n !== v) el.setAttribute(a, n); } }
  const w = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
  const l = [];
  while (w.nextNode()) l.push(w.currentNode);
  l.forEach(traduzirNo);
}
async function ligarIdioma() {
  const { id, dic } = await api.idioma();
  document.documentElement.lang = id === 'pt' ? 'pt-BR' : id;
  motorIdioma = globalThis.XpcIdioma.criar(dic);
  if (motorIdioma.vazio) return;
  traduzirNo(document.body);
  observador = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') traduzirNo(m.target); else m.addedNodes.forEach(traduzirNo); } });
  observador.observe(document.body, { childList: true, subtree: true, characterData: true });
}
const tr = (s) => (motorIdioma ? motorIdioma.t(s) : s);

// ───────── aparência
let AJ = {};
const escuroSo = matchMedia('(prefers-color-scheme: light)');
function aparencia() {
  const claro = AJ.tema === 'claro' || (AJ.tema === 'auto' && escuroSo.matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
  document.documentElement.dataset.destaque = AJ.destaque || 'ciano';
}
escuroSo.addEventListener('change', aparencia);

// ───────── ajustes
function pintarOpcoes() {
  $$('[data-aj]').forEach((g) => $$('button', g).forEach((b) => b.classList.toggle('ativo', String(AJ[g.dataset.aj]) === b.dataset.v)));
  $('#aj-relogio').checked = AJ.relogio; $('#aj-avisos').checked = AJ.avisos;
}
async function salvar(p) { AJ = await api.salvarAjustes(p); aparencia(); pintarOpcoes(); }
$$('[data-aj] button').forEach((b) => b.addEventListener('click', () => { const k = b.parentElement.dataset.aj; salvar({ [k]: k === 'letra' ? Number(b.dataset.v) : b.dataset.v }); }));
$('#aj-relogio').addEventListener('change', async (e) => {
  if (!e.target.checked && AJ.turboAuto) { toast('O Turbo automático precisa do ícone perto do relógio. Desligue o Turbo automático primeiro.', true); e.target.checked = true; return; }
  await salvar({ relogio: e.target.checked });
});
$('#aj-avisos').addEventListener('change', (e) => salvar({ avisos: e.target.checked }));
$('#aj-junto').addEventListener('change', async (e) => {
  const l = e.target.checked;
  const r = await comStatus('Salvando...', () => api.juntoMudar(l));
  if (!r.ok) { e.target.checked = !l; toast(r.erro || 'Não foi possível salvar.', true); return; }
  AJ = await api.ajustes(); pintarOpcoes();
});
$('#aj-idioma').addEventListener('change', async (e) => { await api.salvarAjustes({ idioma: e.target.value }); location.reload(); });
async function desenharChave() {
  const c = await api.chaveVer();
  $('#chave-estado').innerHTML = c.apoiou
    ? `<p>💚 <b>Obrigado! Este computador está sem anúncios.</b></p>${c.chave ? `<p class="chave-grande" data-sem-traducao>${esc(c.chave)}</p><button class="sec pequeno" id="btn-chave-copiar">Copiar chave</button>` : ''}`
    : '<div class="acoes"><button class="sec" id="btn-chave-apoiar">💚 Apoiar com Pix</button><button class="sec" id="btn-chave-tenho">Tenho uma chave</button></div>';
  $('#btn-chave-copiar')?.addEventListener('click', async () => { await api.copiar(c.chave); toast('Chave copiada.'); });
  $('#btn-chave-apoiar')?.addEventListener('click', abrirApoio);
  $('#btn-chave-tenho')?.addEventListener('click', digitarChave);
}
document.addEventListener('apoio-mudou', desenharChave);
TELAS.ajustes = async () => {
  manutCarregar();
  $('#aj-idioma').innerHTML = AJ.idiomas.map(([i, n]) => `<option value="${i}" ${i === AJ.idioma ? 'selected' : ''}>${n}</option>`).join('');
  pintarOpcoes(); desenharChave();
  $('#aj-junto').checked = await api.juntoEstado();
};
$('#btn-exportar').addEventListener('click', async () => { const r = await api.configExportar(); if (r.ok) toast(`Configurações salvas (${r.qtd} otimizações).`); });
$('#btn-importar').addEventListener('click', async () => {
  if (semAdmin()) return;
  const r = await api.configImportar();
  if (r.cancelado) return;
  if (!r.ok) { toast(r.erro, true); return; }
  const html = (r.nomes.length ? `<p class="sub">${r.nomes.length} otimizações serão aplicadas neste PC:</p><ul class="lista-curta">${r.nomes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="sub">Este PC já tem todas as otimizações do arquivo que servem para ele.</p>')
    + (r.jaTem ? dica(`${r.jaTem} já estavam aplicadas.`) : '') + (r.naoServem ? dica(`${r.naoServem} não servem para este computador e foram deixadas de fora.`) : '');
  if (!await modal('Aplicar configurações do arquivo?', html, [['Cancelar', false], ['Aplicar', true, 'prim']])) return;
  const idiomaAntes = AJ.idioma;
  AJ = await api.configPreferencias(); aparencia(); pintarOpcoes();
  if (r.aplicar.length) await aplicar(r.aplicar); else toast('Preferências aplicadas.');
  if (AJ.idioma !== idiomaAntes && !r.aplicar.length) location.reload();
});

// ───────── novidades
const NOVIDADES = [
  ['🛡️', 'Administrador sem aviso repetido', 'O programa já abre com a permissão e não pede de novo depois que você clica em Sim.'],
  ['📊', 'Monitor ao vivo', 'Processador, memória, placa de vídeo, disco, internet e temperaturas em tempo real.'],
  ['🐢', 'Por que meu PC está lento?', 'Um botão que acha o culpado e já oferece a correção.'],
  ['🎮', 'Turbo automático e FPS na tela', 'O Turbo liga quando o jogo abre. O contador guarda a média de cada partida para comparar antes e depois.'],
  ['📶', 'Teste de conexão e ajustes por jogo', 'Ping, oscilação e perda de pacotes, e a configuração sugerida para a sua placa de vídeo.'],
  ['🗺️', 'Mapa do disco e mover jogos', 'Veja o que ocupa espaço e passe jogos para outro disco sem reinstalar.'],
  ['🟦', 'Tradutor de tela azul', 'Cada erro explicado em português simples, com o que fazer.'],
  ['🔧', 'Consertos rápidos', 'Som, impressora, Bluetooth, Microsoft Store e atualizações do Windows.'],
  ['🕘', 'Histórico', 'Tudo que foi mudado, com data e botão para voltar cada item.'],
  ['🧳', 'Antes de formatar', 'Guarde os drivers e leve as suas configurações para outro PC.'],
  ['🎨', 'Novos perfis, temas e idiomas', 'PC fraco, Trabalho e Notebook na bateria. Tema claro, cores, letras maiores, inglês e espanhol.'],
];
async function mostrarNovidades(sempre) {
  const n = await api.novidades(sempre);
  if (!n) return;
  const html = `<div class="novidades">${NOVIDADES.map(([i, t, d]) => `<div><span>${i}</span><p><b>${t}</b><br>${d}</p></div>`).join('')}</div>`;
  if (await modal(`Novidades do XPC Booster ${n.versao}`, html, [[n.temVideo ? '▶ Ver o vídeo' : '▶ Ver no canal', true], ['Começar a usar', false, 'prim']])) api.novidadesVideo();
}
$('#btn-novidades').addEventListener('click', () => mostrarNovidades(true));

// ───────── relatar problema e versão anterior
$('#btn-relatar').addEventListener('click', async () => {
  if (!await modal('Relatar problema', '<p class="sub">Conte o que aconteceu. Não escreva senhas nem dados pessoais.</p><textarea id="relato-desc" class="campo alto" maxlength="2000" placeholder="Ex.: cliquei em Limpar e a tela fechou"></textarea>', [['Cancelar', false], ['Continuar', true, 'prim']])) return;
  const texto = await comStatus('Montando o relato...', () => api.relatoMontar($('#relato-desc').value));
  if (!await modal('Confira antes de salvar', `<p class="sub">Este é o arquivo inteiro. Nada foi enviado.</p><textarea class="campo alto mono" readonly>${esc(texto)}</textarea>`, [['Cancelar', false], ['Salvar arquivo', true, 'prim']])) return;
  const r = await api.relatoSalvar(texto);
  if (r.ok && await modal('Relato salvo', '<p class="sub">Para enviar, abra a página do XPC Booster no GitHub (precisa de uma conta grátis) e arraste o arquivo. A página é pública. Se preferir, mande pelo canal da Xerife Tech.</p>', [['Fechar', false, 'prim'], ['Abrir a página', true]])) api.relatoPagina();
});
$('#btn-voltar-versao').addEventListener('click', async () => {
  const r = await comStatus('Vendo as versões...', () => api.versaoAnterior());
  if (!r.ok || !r.versao) { toast(r.erro || 'Não há versão anterior disponível.', true); return; }
  if (!await modal(`Voltar para a versão ${r.versao}?`, `<p class="sub">O XPC Booster baixa a versão ${esc(r.versao)} oficial (${r.tamanhoMB} MB), confere o arquivo e troca. Suas otimizações continuam. Os recursos novos somem até você atualizar de novo.</p>`, [['Cancelar', false], ['Voltar versão', true, 'perigo']])) return;
  trabalhando('Baixando a versão anterior...');
  const v = await api.versaoVoltar();
  if (!v.ok) { trabalhando(''); toast(v.erro || 'Não foi possível voltar.', true); }
});

// ───────── monitor ao vivo
const MED = [
  ['cpu', 'Processador', '%'], ['gpu', 'Placa de vídeo', '%'], ['ram', 'Memória', '%'], ['disco', 'Disco', '%'], ['net', 'Internet', ''],
];
const serie = Object.fromEntries(MED.map(([k]) => [k, []]));
let telaAtual = 'inicio', monitorOn = false;
const taxa = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB/s` : `${Math.round((b || 0) / 1024)} KB/s`);
function grafico(cv, l, max) {
  const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  cv.width = w * r; cv.height = h * r;
  const c = cv.getContext('2d'); c.scale(r, r);
  const cor = getComputedStyle(document.documentElement).getPropertyValue('--ciano').trim();
  const n = 60, x = (i) => ((i + n - l.length) / (n - 1)) * w, y = (v) => h - 2 - (Math.min(v, max) / max) * (h - 4);
  if (l.length < 2) return;
  c.beginPath(); l.forEach((v, i) => (i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))));
  c.strokeStyle = cor; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
  c.lineTo(w, h); c.lineTo(x(0), h); c.closePath(); c.globalAlpha = 0.14; c.fillStyle = cor; c.fill();
}
TELAS.monitor = () => {
  $('#medidores').innerHTML = MED.map(([k, n]) => `<div class="medidor" id="med-${k}"><div><small>${n}</small><b>--</b></div><canvas></canvas><p></p></div>`).join('');
};
function topo(el, l, f, max) {
  el.innerHTML = [].concat(l || []).map((p) => `<div><span data-sem-traducao>${esc(p.nome)}</span><div class="barra"><i></i></div><b>${f(p.v)}</b></div>`).join('') || dica('Nada por aqui.');
  $$('.barra i', el).forEach((i, n) => { i.style.width = `${Math.max(2, Math.min(100, (l[n].v / max) * 100))}%`; });
}
api.ao('monitor', (d) => {
  if (telaAtual !== 'monitor') return;
  const v = { cpu: d.cpu, gpu: d.gpu, ram: Math.round((d.ram / d.ramTotal) * 100), disco: d.disco, net: d.baixa || 0 };
  const extra = {
    cpu: [d.mhz ? `${(d.mhz / 1000).toFixed(2).replace('.', ',')} GHz` : '', d.temp ? `${d.temp} °C` : ''],
    gpu: [d.vram ? `${fmtBytes(d.vram)} de vídeo` : '', d.gpuTemp ? `${d.gpuTemp} °C` : ''],
    ram: [`${fmtBytes(d.ram)} de ${fmtBytes(d.ramTotal)}`],
    disco: [`Lendo ${taxa(d.discoLe)}`, `Gravando ${taxa(d.discoGrava)}`, d.discoTemp ? `${d.discoTemp} °C` : ''],
    net: [`Enviando ${taxa(d.envia)}`],
  };
  for (const [k, , un] of MED) {
    const el = $(`#med-${k}`); if (!el) continue;
    const s = serie[k]; s.push(v[k] || 0); if (s.length > 60) s.shift();
    el.querySelector('b').textContent = v[k] === undefined ? '—' : k === 'net' ? taxa(v[k]) : `${v[k]}${un}`;
    el.querySelector('p').innerHTML = extra[k].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
    el.classList.toggle('alto', k !== 'net' && v[k] >= 90);
    grafico(el.querySelector('canvas'), s, k === 'net' ? Math.max(131072, ...s) : 100);
  }
  topo($('#top-cpu'), d.topCpu, (x) => `${String(x).replace('.', ',')}%`, 100);
  topo($('#top-mem'), d.topMem, fmtBytes, d.ramTotal);
});
function cuidarMonitor(visivel) {
  const quer = visivel && telaAtual === 'monitor';
  if (quer && !monitorOn) { monitorOn = true; api.monitorIniciar(); } else if (!quer && monitorOn) { monitorOn = false; api.monitorParar(); }
}
AO_ENTRAR.push((t) => { telaAtual = t; $(`.nav[data-tela="${t}"]`)?.scrollIntoView({ block: 'nearest' }); cuidarMonitor(true); if (t === 'historico') desenharHistorico(); if (t === 'jogos') desenharFps(); });
api.ao('janela-visivel', (v) => cuidarMonitor(v));
api.ao('ir-para', (t) => irPara(t));

// ───────── diagnóstico
async function agir(a) {
  if (a.tipo === 'tela') return irPara(a.alvo);
  if (a.tipo === 'reiniciar') return perguntarReinicio('Salve o que estiver fazendo antes de reiniciar.');
  if (a.tipo === 'otimizar') return aplicar([a.alvo]);
  if (a.tipo === 'ferramenta') {
    if (a.alvo !== 'teste_memoria' && semAdmin()) return;
    const r = await comStatus('Trabalhando...', () => api.ferramenta(a.alvo));
    toast((r && r.msg) || 'Concluído.', !(r && r.ok)); return;
  }
  if (a.tipo === 'fechar') {
    if (!await modal(`Fechar ${a.alvo}?`, '<p class="sub">O que não foi salvo nesse programa será perdido.</p>', [['Cancelar', false], ['Fechar programa', true, 'perigo']])) return;
    const r = await comStatus('Fechando...', () => api.fecharPrograma(a.alvo));
    toast(r.ok ? 'Programa fechado.' : r.erro, !r.ok);
  }
}
const NIVEL = { alto: ['problema', 'Grave'], medio: ['atencao', 'Atenção'], baixo: ['leve', 'Dica'] };
function causas(el, l) {
  el.innerHTML = l.map((c, i) => `<div class="causa ${NIVEL[c.nivel][0]}"><span class="selo">${NIVEL[c.nivel][1]}</span><div><b>${esc(c.titulo)}</b><p>${esc(c.detalhe)}</p></div>${c.acao ? `<button class="sec pequeno" data-i="${i}">${esc(c.acao.rotulo)}</button>` : ''}</div>`).join('');
  $$('[data-i]', el).forEach((b) => b.addEventListener('click', () => agir(l[Number(b.dataset.i)].acao)));
}
async function descobrirLento() {
  const r = await comStatus('Observando o computador por alguns segundos...', () => api.lento());
  const el = $('#lento-res');
  if (!r.ok) { el.innerHTML = dica(esc(r.erro)); return; }
  if (!r.causas.length) { el.innerHTML = '<div class="causa bom"><span class="selo ok">✔</span><div><b>Nada segurando o seu PC agora</b><p>Processador, memória e disco estão tranquilos. Se a lentidão for só em um programa, teste de novo com ele aberto.</p></div></div>'; return; }
  causas(el, r.causas);
}
$('#btn-lento').addEventListener('click', descobrirLento);
$('#btn-lento-ja').addEventListener('click', () => { irPara('diagnostico'); descobrirLento(); });
$('#btn-azul').addEventListener('click', async () => {
  const r = await comStatus('Lendo os registros do Windows...', () => api.telaAzul());
  const el = $('#azul-res');
  if (!r.ok) { el.innerHTML = dica(esc(r.erro)); return; }
  const l = r.telas.map((t) => ({ nivel: t.vezes > 1 ? 'alto' : 'medio', titulo: `${t.causa}`, detalhe: t.fazer, acao: t.acao, t }));
  causas(el, l);
  $$('.causa', el).forEach((c, i) => c.querySelector('div').insertAdjacentHTML('beforeend', `<small><span data-sem-traducao>${esc(l[i].t.hex)} ${esc(l[i].t.nome)}</span> <span>${l[i].t.vezes === 1 ? 'Aconteceu 1 vez.' : `Aconteceu ${l[i].t.vezes} vezes.`}</span> <span>Última: ${hora(l[i].t.ultima)}</span></small>`));
  if (!l.length) el.innerHTML = '<div class="causa bom"><span class="selo ok">✔</span><div><b>Nenhuma tela azul nos últimos 6 meses</b><p>O Windows não registrou nenhum erro grave.</p></div></div>';
  if (r.quedas.length) el.insertAdjacentHTML('beforeend', `<div class="causa leve"><span class="selo">Dica</span><div><b>O PC desligou de repente ${r.quedas.length} vez(es)</b><p>Sem tela azul, isso costuma ser falta de energia, botão segurado, fonte fraca ou calor. Última: ${hora(r.quedas[0])}</p></div></div>`);
  if (r.apps.length) el.insertAdjacentHTML('beforeend', `<div class="causa leve"><span class="selo">Dica</span><div><b>Programas que mais travaram em 30 dias</b><p data-sem-traducao>${r.apps.map((a) => `${esc(a.nome)} (${a.vezes}×)`).join(', ')}</p></div></div>`);
});
$('#btn-prot').addEventListener('click', async () => {
  const p = await comStatus('Verificando as proteções...', () => api.protecoes());
  const el = $('#prot-res');
  if (!p.ok) { el.innerHTML = dica(esc(p.erro)); return; }
  const c = (st, t, v, d) => `<div class="check ${st}"><small>${t}</small><b>${v}</b><p>${d}</p></div>`;
  const bl = { ligado: ['ok', 'Ligado', 'Seus arquivos estão protegidos se o PC for roubado. Guarde a chave de recuperação da sua conta Microsoft.'], suspenso: ['atencao', 'Pausado', 'O disco está criptografado, mas a proteção está pausada.'], desligado: ['ok', 'Desligado', 'Normal em muitos PCs. O disco não está criptografado.'], desconhecido: ['ok', 'Não informado', 'O Windows não informou. Abra como administrador para ver.'] }[p.bitlocker];
  el.innerHTML = c(p.secureBoot ? 'ok' : 'atencao', 'Inicialização segura', p.secureBoot ? 'Ligada' : 'Desligada', p.secureBoot ? 'Só o Windows verdadeiro inicia neste PC.' : p.uefi ? 'Ligue na BIOS, na opção Secure Boot. Alguns jogos online exigem.' : 'Este Windows foi instalado no modo antigo (Legacy), que não tem essa proteção.')
    + c(p.tpm ? 'ok' : 'atencao', 'TPM', p.tpm ? `Versão ${esc(p.tpmVersao || '2.0')}` : p.tpmErro ? 'Não informado' : 'Não encontrado', p.tpm ? 'Atende ao Windows 11 se for a versão 2.0.' : p.tpmErro ? 'O Windows não informou. Abra como administrador para ver.' : 'Procure por TPM, fTPM ou PTT na BIOS e ligue.')
    + c(bl[0], 'BitLocker (criptografia)', bl[1], bl[2])
    + c('ok', 'Isolamento do núcleo (VBS)', p.vbs ? 'Ligado' : 'Desligado', p.vbs ? 'Protege mais, mas pode tirar um pouco de FPS.' : 'O PC ganha um pouco de FPS, com menos proteção.')
    + c('ok', 'Jogos com anticheat', p.anticheats.length ? esc(p.anticheats.join(', ')) : 'Nenhum encontrado', p.anticheats.length ? 'Não desligue as proteções acima sem ler o aviso.' : 'Nenhum serviço de anticheat instalado.');
});
$('#btn-susp').addEventListener('click', procurarSuspeitos);
async function procurarSuspeitos() {
  const r = await comStatus('Procurando programas suspeitos...', () => api.suspeitos());
  const el = $('#susp-res');
  if (!r.ok) { el.innerHTML = dica(esc(r.erro)); return; }
  if (!r.lista.length) { el.innerHTML = `<div class="causa bom"><span class="selo ok">✔</span><div><b>Nada suspeito</b><p>${r.verificados} itens conferidos na inicialização e nas tarefas.</p></div></div>`; return; }
  const NV = { alto: ['problema', 'Muito suspeito'], medio: ['atencao', 'Vale conferir'], sobra: ['leve', 'Sobra'] };
  el.innerHTML = r.lista.map((s, i) => `<div class="causa ${NV[s.nivel][0]}"><span class="selo">${NV[s.nivel][1]}</span><div><b data-sem-traducao>${esc(s.nome)}</b><p>${s.motivos.map((m) => `<span>${esc(m)}</span>`).join(', ')}</p><small data-sem-traducao>${esc(s.comando.slice(0, 220))}</small></div><div class="acao-linha">${s.existe ? `<button class="sec pequeno" data-abrir="${i}">Ver arquivo</button>` : ''}<button class="perigo pequeno" data-desl="${i}">Desligar</button></div></div>`).join('');
  $$('[data-abrir]', el).forEach((b) => b.addEventListener('click', () => api.abrirLocal(r.lista[b.dataset.abrir].arquivo)));
  $$('[data-desl]', el).forEach((b) => b.addEventListener('click', async () => {
    if (semAdmin()) return;
    const s = r.lista[b.dataset.desl];
    const x = await comStatus('Desligando...', () => api.suspeitosDesligar([s.id]));
    if (x.ok && x.resultados.every((y) => y.ok)) { b.closest('.causa').remove(); toast('Desligado. Para voltar, use o Histórico.'); } else toast('Não foi possível desligar.', true);
  }));
}
$('#btn-antivirus').addEventListener('click', async () => {
  if (semAdmin()) return;
  const r = await comStatus('O antivírus do Windows está verificando o PC (alguns minutos)...', () => api.antivirus());
  toast(r.msg || r.erro || 'Concluído.', !r.ok);
});

// ───────── histórico
async function desenharHistorico() {
  const h = await api.historico();
  $('#hist-ativos').innerHTML = h.ativos.length ? h.ativos.map((a) => `<div class="linha-lista sem-check"><div><b>${esc(a.nome)}</b><p><span>${a.quando ? hora(a.quando) : ''}</span>${a.mudancas ? ` · <span>${a.mudancas} ajuste(s) guardado(s)</span>` : ''}</p></div><button class="sec pequeno" data-desfazer="${esc(a.id)}">↩ Desfazer</button></div>`).join('') : dica('Nenhuma otimização aplicada pelo XPC Booster neste PC.');
  $$('#hist-ativos [data-desfazer]').forEach((b) => b.addEventListener('click', async () => {
    if (semAdmin() || estado.ocupado) return;
    await desfazer([b.dataset.desfazer]); desenharHistorico();
  }));
  $('#hist-eventos').innerHTML = h.eventos.length ? h.eventos.map((e) => `<div class="${e.ok ? '' : 'falha'}"><time>${hora(e.quando)}</time><span class="selo ${e.acao === 'aplicar' ? 'ok' : ''}">${e.acao === 'aplicar' ? 'Aplicado' : 'Desfeito'}</span><span>${esc(e.nome)}</span>${e.ok ? '' : '<em>com aviso</em>'}</div>`).join('') : dica('As próximas mudanças aparecem aqui com data e hora.');
}

// ───────── jogos: Turbo automático, FPS, conexão e sugestões
async function desenharAuto() {
  AJ = await api.ajustes();
  $('#turbo-auto').checked = AJ.turboAuto; $('#fps-ligar').checked = AJ.fpsLigado;
  $('#turbo-auto-lista').classList.toggle('oculto', !AJ.turboAuto);
  $('#turbo-auto-fechar').checked = AJ.turboFechar.length > 0;
  $$('#fps-canto button').forEach((b) => b.classList.toggle('ativo', b.dataset.v === AJ.fpsCanto));
}
$('#turbo-auto').addEventListener('change', async (e) => {
  if (semAdmin()) { e.target.checked = false; return; }
  let r = await api.turboAuto(e.target.checked);
  if (r.semJogos) {
    if (!estado.ocupado) await comStatus('Procurando os jogos instalados...', () => api.jogosDetectar());
    r = await api.turboAuto(true);
    if (!r.ok) toast('Não encontrei jogos instalados neste PC.', true);
  }
  await desenharAuto();
  if (r.ok) toast(AJ.turboAuto ? `Turbo automático ligado para ${AJ.jogosLista} programa(s) de jogos.` : 'Turbo automático desligado.');
});
$('#turbo-auto-fechar').addEventListener('change', (e) => { salvar({ turboFechar: e.target.checked ? $$('#turbo-procs input:checked').map((i) => i.value) : [] }); });
api.ao('turbo-mudou', () => { if (telaAtual === 'jogos') turboTela(); });
$('#fps-ligar').addEventListener('change', async (e) => { if (semAdmin()) { e.target.checked = false; return; } await api.fpsMudar(e.target.checked); toast(e.target.checked ? 'FPS ligado. Abra um jogo para ver o número.' : 'FPS desligado.'); });
api.ao('fps-mudou', (l) => { $('#fps-ligar').checked = l; });
api.ao('fps-erro', () => { $('#fps-ligar').checked = false; toast('Não consegui medir o FPS neste Windows. Abra o programa como administrador e tente de novo.', true); });
api.ao('fps-sessao', () => { if (telaAtual === 'jogos') desenharFps(); });
$$('#fps-canto button').forEach((b) => b.addEventListener('click', async () => { await salvar({ fpsCanto: b.dataset.v }); desenharAuto(); }));
async function desenharFps() {
  const l = await api.fpsLista();
  $('#fps-lista').innerHTML = l.length ? `<table class="tabela"><tr><th>Jogo</th><th>Primeira partida</th><th>Última partida</th><th>Ganho</th></tr>${l.map((j) => `<tr><td data-sem-traducao>${esc(j.jogo)}</td><td>${j.antes.media} FPS <small>(1%: ${j.antes.baixo})</small></td><td>${j.partidas > 1 ? `${j.depois.media} FPS <small>(1%: ${j.depois.baixo})</small>` : '—'}</td><td class="ganho ${j.ganho < 0 ? 'neg' : ''}">${j.ganho === null ? '—' : `${j.ganho >= 0 ? '+' : ''}${j.ganho}%`}</td></tr>`).join('')}</table><p class="dica">Para comparar de verdade, jogue no mesmo lugar e com a mesma qualidade gráfica.</p><div class="acoes"><button class="sec pequeno" id="btn-fps-zerar">Apagar medições</button></div>`
    : dica('Jogue por mais de 1 minuto com o FPS ligado. Depois otimize e jogue de novo para ver o ganho.');
  $('#btn-fps-zerar')?.addEventListener('click', async () => { if (await modal('Apagar medições?', '<p class="sub">A próxima partida vira a nova "primeira partida".</p>', [['Cancelar', false], ['Apagar medições', true, 'perigo']])) { await api.fpsApagar(); desenharFps(); } });
}
$('#btn-ping').addEventListener('click', async () => {
  const r = await comStatus('Testando a conexão...', () => api.ping());
  const st = { bom: 'bom', medio: 'atencao', ruim: 'problema' }[r.veredito.nivel];
  $('#ping-res').innerHTML = `<div class="causa ${st}"><span class="selo">${r.wifi ? 'Wi-Fi' : 'Cabo'}</span><div><b>${esc(r.veredito.texto)}</b></div></div><table class="tabela"><tr><th>Onde</th><th>Ping</th><th>Oscilação</th><th>Perda</th></tr>${r.linhas.map((l) => `<tr><td>${esc(l.nome)}</td><td>${l.ping === null ? 'sem resposta' : `${l.ping} ms`}</td><td>${l.oscila === null ? '—' : `${num(l.oscila)} ms`}</td><td>${l.perda}%</td></tr>`).join('')}</table>`;
});
$('#btn-sugestoes').addEventListener('click', async () => {
  const l = await api.sugestoes(estado.JOGOS.map((j) => j.nome));
  $('#lista-sugestoes').innerHTML = (l.length ? `<p class="sub">Placa de vídeo: <b>${esc(l[0].nivel)}</b>. <span>São pontos de partida: mude dentro do jogo e ajuste ao seu gosto.</span></p>` : '') + l.map((s) => `<div class="linha-lista sem-check"><div><b data-sem-traducao>${esc(s.nome)}</b><p><span>Resolução: ${esc(s.resolucao)}</span> · <span>Qualidade: ${esc(s.qualidade)}</span></p>${s.dicas.map((d) => `<p>💡 <span>${esc(d)}</span></p>`).join('')}</div></div>`).join('');
});

// ───────── mapa do disco
let mapaPilha = [];
const discos = async () => (estado.INFO || await api.info()).volumes || [];
async function telaArquivosNova() {
  const v = await discos();
  $('#mapa-disco').innerHTML = v.map((x) => `<option value="${esc(x.letra)}">${esc(x.letra)}: ${esc(x.nome || '')}</option>`).join('');
  desenharMovidos();
}
/** Mapa de quadros proporcional (squarified) */
function quadros(itens, x, y, w, h) {
  const saida = [];
  const l = itens.filter((i) => i.b > 0);
  let soma = l.reduce((s, i) => s + i.b, 0);
  let i = 0;
  while (i < l.length && w > 1 && h > 1) {
    const lado = Math.min(w, h), escala = (w * h) / soma;
    let fila = [], area = 0, pior = Infinity;
    while (i + fila.length < l.length) {
      const a = l[i + fila.length].b * escala, na = area + a;
      const todos = [...fila.map((f) => f.a), a], esp = na / lado;
      const p = Math.max(...todos.map((q) => Math.max((q / esp) / esp, esp / (q / esp))));
      if (p > pior) break;
      fila.push({ i: l[i + fila.length], a }); area = na; pior = p;
    }
    const esp = area / lado;
    let pos = 0;
    for (const f of fila) { const c = f.a / esp; saida.push(w >= h ? { i: f.i, x, y: y + pos, w: esp, h: c } : { i: f.i, x: x + pos, y, w: c, h: esp }); pos += c; soma -= f.i.b; }
    if (w >= h) { x += esp; w -= esp; } else { y += esp; h -= esp; }
    i += fila.length;
  }
  return saida;
}
const caminhoMapa = () => mapaPilha.map((n, i) => (i ? n.n : n.n.replace(/\\$/, ''))).join('\\') + (mapaPilha.length === 1 ? '\\' : '');
function desenharMapa() {
  const no = mapaPilha[mapaPilha.length - 1];
  const f = no.f || [], resto = no.b - f.reduce((s, x) => s + x.b, 0);
  const itens = [...f, ...(resto > no.b * 0.005 ? [{ n: 'Outros arquivos pequenos', b: resto, resto: true }] : [])];
  const el = $('#mapa'); el.innerHTML = '';
  const w = el.clientWidth, h = el.clientHeight;
  for (const q of quadros([...itens].sort((a, b) => b.b - a.b), 0, 0, w, h)) {
    const d = document.createElement(q.i.f && q.i.f.length ? 'button' : 'div');
    d.className = `quadro ${q.i.resto ? 'resto' : q.i.a ? 'arquivo' : 'pasta'}`;
    Object.assign(d.style, { left: `${q.x}px`, top: `${q.y}px`, width: `${q.w - 2}px`, height: `${q.h - 2}px` });
    d.style.setProperty('--forca', `${Math.round(18 + 50 * Math.sqrt(q.i.b / no.b))}%`);
    d.title = `${q.i.n} — ${fmtBytes(q.i.b)}`;
    if (q.w > 62 && q.h > 34) { d.innerHTML = `<b ${q.i.resto ? '' : 'data-sem-traducao'}>${esc(q.i.n)}</b><span>${fmtBytes(q.i.b)}</span>`; }
    if (d.tagName === 'BUTTON') d.addEventListener('click', () => { mapaPilha.push(q.i); desenharMapa(); });
    el.appendChild(d);
  }
  $('#mapa-trilha').innerHTML = mapaPilha.map((n, i) => `<button data-n="${i}" data-sem-traducao>${esc(n.n)}</button>`).join('<span>›</span>');
  $$('#mapa-trilha button').forEach((b) => b.addEventListener('click', () => { mapaPilha = mapaPilha.slice(0, Number(b.dataset.n) + 1); desenharMapa(); }));
  $('#mapa-info').textContent = `${fmtBytes(no.b)} nesta pasta`;
}
$('#btn-mapa').addEventListener('click', async () => {
  const r = await comStatus('Medindo o disco...', () => api.mapa($('#mapa-disco').value));
  if (!r.ok) { toast(r.erro || 'Não consegui medir este disco.', true); return; }
  mapaPilha = [r.arvore]; $('#mapa-res').classList.remove('oculto'); desenharMapa();
});
$('#btn-mapa-abrir').addEventListener('click', () => api.abrirLocal(caminhoMapa()));
let tmMapa = null;
addEventListener('resize', () => { clearTimeout(tmMapa); tmMapa = setTimeout(() => { if (mapaPilha.length && telaAtual === 'arquivos') desenharMapa(); }, 150); });

// ───────── mover para outro disco
async function desenharMovidos() {
  const l = await api.moverLista();
  $('#mover-lista').innerHTML = l.map((m, i) => `<div class="linha-lista sem-check"><div><b data-sem-traducao>${esc(m.de.split('\\').pop())}</b><p data-sem-traducao>${esc(m.de)} → ${esc(m.para)}</p></div><div class="acao-linha"><span class="tam">${fmtBytes(m.bytes)}</span><button class="sec pequeno" data-v="${i}">↩ Trazer de volta</button></div></div>`).join('');
  $$('#mover-lista [data-v]').forEach((b) => b.addEventListener('click', async () => {
    if (semAdmin()) return;
    const m = l[b.dataset.v];
    const r = await comStatus('Trazendo de volta...', () => api.moverVoltar(m.de));
    toast(r.ok ? 'Pronto: a pasta voltou para o lugar original.' : r.erro, !r.ok); desenharMovidos();
  }));
}
async function moverPasta(pasta, nome) {
  if (semAdmin()) return;
  const v = (await discos()).filter((x) => x.letra.toUpperCase() !== pasta[0].toUpperCase());
  if (!v.length) { toast('Este PC só tem um disco. Para mover, é preciso ter outro.', true); return; }
  const ok = await modal('Mover para qual disco?', `<p class="sub"><b data-sem-traducao>${esc(nome)}</b></p>${v.map((x, i) => `<label class="chave"><input type="radio" name="destino" value="${esc(x.letra)}" ${i ? '' : 'checked'}> <span data-sem-traducao>${esc(x.letra)}: ${esc(x.nome || '')}</span> <span class="dica">${num(x.livreGB)} GB livres</span></label>`).join('')}<p class="dica">Feche o jogo e a loja dele antes. A pasta original só é apagada depois de a cópia ser conferida.</p>`, [['Cancelar', false], ['Mover', true, 'prim']]);
  if (!ok) return;
  const disco = $('#modal-corpo input:checked').value;
  const r = await comStatus('Movendo...', () => api.mover(pasta, disco));
  toast(r.ok ? `Pronto: ${fmtBytes(r.bytes)} foram para o disco ${disco}:` : r.erro, !r.ok);
  desenharMovidos();
}
$('#btn-mover-pasta').addEventListener('click', async () => { const p = await api.moverEscolher(); if (!p) return; if (p.erro) { toast(p.erro, true); return; } moverPasta(p.pasta, p.pasta); });
$('#btn-mover-jogo').addEventListener('click', async () => {
  const r = await comStatus('Procurando os jogos instalados...', () => api.jogosDetectar());
  const l = (r.jogos || []).filter((j) => j.pasta);
  if (!l.length) { toast('Não encontrei jogos instalados. Use "Escolher pasta".', true); return; }
  if (!await modal('Qual jogo?', `<div class="rolar">${l.map((j, i) => `<label class="chave"><input type="radio" name="jogo" value="${i}" ${i ? '' : 'checked'}> <span data-sem-traducao>${esc(j.nome)}</span> <span class="dica" data-sem-traducao>${esc(j.loja)} · ${esc(j.pasta[0])}:</span></label>`).join('')}</div>`, [['Cancelar', false], ['Continuar', true, 'prim']])) return;
  const j = l[Number($('#modal-corpo input:checked').value)];
  moverPasta(j.pasta, j.nome);
});

// ───────── cópia dos drivers
$('#btn-drv-salvar').addEventListener('click', async () => {
  if (semAdmin()) return;
  const r = await comStatus('Copiando os drivers...', () => api.driversSalvar());
  if (r.cancelado) return;
  if (!r.ok) { toast(r.erro || 'Falhou.', true); return; }
  await modal('Drivers guardados', `<p>✔ <b>${r.qtd} drivers copiados (${fmtBytes(r.bytes)}).</b></p><p class="sub" data-sem-traducao>${esc(r.pasta)}</p><p class="sub">Leve esta pasta em um pendrive. Depois de formatar, abra o XPC Booster e clique em "Instalar os drivers guardados".</p>`, [['Fechar', true, 'prim']]);
});
$('#btn-drv-restaurar').addEventListener('click', async () => {
  if (semAdmin()) return;
  const r = await comStatus('Instalando os drivers guardados...', () => api.driversRestaurar());
  if (r.cancelado) return;
  toast(r.ok ? `${r.qtd} de ${r.total} drivers instalados.` : (r.erro || 'Falhou.'), !r.ok);
  if (r.reiniciar) perguntarReinicio('Os drivers terminam de instalar depois de reiniciar o computador.');
});

// ───────── cartão com a nota do PC
async function desenharCartao() {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080;
  const c = cv.getContext('2d'), s = estado.SAUDE, i = estado.INFO || {}, cat = estado.CAT;
  const g = c.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#0b1a2b'); g.addColorStop(1, '#070b12'); c.fillStyle = g; c.fillRect(0, 0, 1080, 1080);
  const b = c.createRadialGradient(540, 420, 60, 540, 420, 520); b.addColorStop(0, '#22e1ff33'); b.addColorStop(1, '#22e1ff00'); c.fillStyle = b; c.fillRect(0, 0, 1080, 1080);
  const F = (p, n) => { c.font = `${p} ${n}px "Segoe UI", sans-serif`; };
  const logo = new Image(); logo.src = '../assets/icon.png'; await logo.decode().catch(() => {});
  c.drawImage(logo, 70, 62, 92, 92);
  c.textBaseline = 'alphabetic'; c.fillStyle = '#e6f1ff'; F('700', 50); c.fillText('XPC Booster', 184, 112); c.fillStyle = '#8ea3bf'; F('400', 28); c.fillText('Xerife Tech', 186, 150);
  const cor = s.nota >= 75 ? '#3dff9a' : s.nota >= 55 ? '#ffd34d' : '#ff4d7d';
  c.lineWidth = 34; c.lineCap = 'round'; c.strokeStyle = '#1c2a40'; c.beginPath(); c.arc(540, 420, 190, 0, 7); c.stroke();
  c.strokeStyle = cor; c.shadowColor = cor; c.shadowBlur = 30; c.beginPath(); c.arc(540, 420, 190, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.nota / 100); c.stroke(); c.shadowBlur = 0;
  c.textAlign = 'center'; c.fillStyle = '#fff'; F('800', 150); c.fillText(String(s.nota), 540, 462); c.fillStyle = '#8ea3bf'; F('400', 30); c.fillText(tr('de 100'), 540, 512);
  c.fillStyle = cor; F('700', 48); c.fillText(tr(`Saúde ${s.rotulo.toLowerCase()}`), 540, 700);
  const cabe = (t, w) => { let x = String(t || '—'); while (c.measureText(x).width > w && x.length > 4) x = x.slice(0, -2) + '…'; return x.replace(/(…)+$/, '…'); };
  const linhas = [['Processador', i.cpu], ['Placa de vídeo', (i.gpus || []).find((x) => /nvidia|geforce|radeon|amd|intel|arc/i.test(x)) || (i.gpus || [])[0]], ['Memória', `${num(i.ramGB)} GB`], ['Otimizações ativas', cat ? String(cat.aplicados.length) : '—']];
  linhas.forEach(([t, v], n) => { const y = 780 + n * 54; c.textAlign = 'left'; c.fillStyle = '#8ea3bf'; F('400', 28); c.fillText(tr(t), 110, y); c.textAlign = 'right'; c.fillStyle = '#e6f1ff'; F('600', 28); c.fillText(cabe(v, 600), 970, y); });
  c.textAlign = 'center'; c.fillStyle = '#22e1ff'; F('600', 30); c.fillText('xerifetech.com  ·  youtube.com/@xerifetech', 540, 1022);
  return cv.toDataURL('image/png');
}
$('#btn-cartao').addEventListener('click', async () => {
  if (!estado.SAUDE) { toast('Espere o check-up terminar.', true); return; }
  const d = await desenharCartao();
  const r = await modal('Compartilhar a nota do PC', `<img class="cartao-previa" src="${d}" alt="">`, [['Fechar', false], ['Copiar imagem', 'copiar'], ['Salvar imagem', 'salvar', 'prim']]);
  if (r === 'copiar') { await api.cartaoCopiar(d); toast('Imagem copiada. Cole no WhatsApp ou onde quiser.'); }
  if (r === 'salvar') { const x = await api.cartaoSalvar(d); if (x.ok) toast('Imagem salva.'); }
});

// ───────── começo
AO_ENTRAR.push((t) => {
  if (t === 'jogos') desenharAuto();
  if (t === 'arquivos') telaArquivosNova();
});
(async () => {
  AJ = await api.ajustes();
  aparencia();
  await ligarIdioma();
  comecar();
  setTimeout(() => { if ($('#modal').classList.contains('oculto')) mostrarNovidades(false); }, 2500);
})();
