// Recursos da 1.7.0: liga os módulos novos à interface (canais IPC), ao ícone perto do relógio e aos avisos.
const { app, BrowserWindow, ipcMain, shell, Menu, Tray, dialog, Notification, net, nativeImage, clipboard, globalShortcut, screen } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const monitor = require('./monitor');
const lentidao = require('./lentidao');
const telaazul = require('./telaazul');
const seguranca = require('./seguranca');
const ping = require('./ping');
const fps = require('./fps');
const turboauto = require('./turboauto');
const mapa = require('./mapa');
const mover = require('./mover');
const sugestoes = require('./sugestoes');
const historico = require('./historico');
const registro = require('./registro');
const vigia = require('./vigia');
const perfilpc = require('./perfilpc');
const driversbackup = require('./driversbackup');
const iniciarjunto = require('./iniciarjunto');
const idioma = require('./idioma');
const catalogo = require('./catalogo');
const motor = require('./motor');
const jogos = require('./jogos');
const limpeza = require('./limpeza');
const ferramentas = require('./ferramentas');
const manutencao = require('./manutencao');
const tela = require('./tela');
const apoio = require('./apoio');
const atualizador = require('./atualizador');

const t = idioma.t;
const ICONE = path.join(__dirname, '..', 'assets', 'icon.png');
const PAGINA = 'https://github.com/XerifeTech-code/xpc-booster';
const NOVIDADES = 'https://raw.githubusercontent.com/XerifeTech-code/xpc-booster/main/novidades.json';
const nomeItem = (id) => { const i = catalogo.ITENS.find((x) => x.id === id); return i ? i.nome : null; };

let C = null;            // { cfg, janela(), mostrar(tela), exclusivo, progresso, info, saude(), versao }
let bandeja = null, janFps = null;

// ───────── histórico: envolve o motor para anotar tudo que for aplicado ou desfeito
async function executarMotor(acao, itens, aoProgresso) {
  const antes = Object.fromEntries(motor.lerBackup().filter(Boolean).map((b) => [b.id, b.nome]));
  const r = await motor.executar(acao, itens, aoProgresso);
  if (r.ok) {
    historico.anotar(acao, r.resultados, (id) => nomeItem(id) || (itens.find((i) => i.id === id && i.nome !== id) || {}).nome || antes[id]);
    for (const x of r.resultados) if (!x.ok) registro.anotar(`${acao}:${/^(jogo|seg):/.test(x.id) ? x.id.split(':')[0] : x.id}`, [].concat(x.erros || []).join(' | '));
  } else registro.anotar(acao, r.erro);
  return r;
}

function avisar(titulo, texto, aoClicar) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: `XPC Booster: ${t(titulo)}`, body: t(texto), icon: ICONE });
  if (aoClicar) n.on('click', aoClicar);
  n.show();
}
const mandar = (canal, dado) => { const j = C.janela(); if (j && !j.isDestroyed()) j.webContents.send(canal, dado); };
const exeAtual = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;

// Tenta até o programa ficar livre (o Turbo automático pode chegar no meio de outra tarefa)
async function quandoLivre(fn, tentativas = 24, pausa = 5000) {
  for (let i = 0; i < tentativas; i++) {
    const r = await C.exclusivo(fn)();
    if (!(r && r.ok === false && /Espere a tarefa atual/.test(r.erro || ''))) return r;
    await new Promise((ok) => setTimeout(ok, pausa));
  }
  return { ok: false, erro: 'Espere a tarefa atual terminar.' };
}

// ───────── Turbo automático
let jogoAberto = null;
async function aoMudarJogo(nome) {
  jogoAberto = nome;
  const cfg = C.cfg;
  if (nome) {
    if (jogos.turboAtivo()) return;
    const r = await quandoLivre(() => jogos.turboLigar(cfg.get().turboFechar || [], null));
    if (r && r.ok) { cfg.set({ turboPorAuto: true }); avisar('Turbo ligado', `${nome} foi aberto. Bom jogo!`); }
    if (!jogoAberto) aoMudarJogo(null);   // o jogo fechou enquanto o Turbo ligava
  } else if (cfg.get().turboPorAuto && jogos.turboAtivo()) {
    const r = await quandoLivre(() => jogos.turboDesligar(true, null));
    if (r && r.ok) { cfg.set({ turboPorAuto: false }); avisar('Turbo desligado', 'O jogo foi fechado e tudo voltou ao normal.'); }
  }
  atualizarBandeja(); mandar('turbo-mudou', true);
}
function aplicarTurboAuto() {
  const c = C.cfg.get();
  turboauto.parar();
  if (!c.turboAuto) return;
  turboauto.iniciar(c.jogosExes || [], aoMudarJogo);
  // sobrou ligado de uma vez em que o PC ou o programa fechou no meio do jogo
  if (c.turboPorAuto) setTimeout(() => { if (!jogoAberto) aoMudarJogo(null); }, 20000);
}

// ───────── FPS na tela
function posicionarFps() {
  if (!janFps || janFps.isDestroyed()) return;
  const [w, h] = janFps.getSize();
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
  const k = C.cfg.get().fpsCanto || 'se';
  janFps.setPosition(k[1] === 'e' ? d.x + 4 : d.x + d.width - w - 4, k[0] === 's' ? d.y + 4 : d.y + d.height - h - 4);
}
function criarJanFps() {
  if (janFps && !janFps.isDestroyed()) return;
  janFps = new BrowserWindow({ width: 190, height: 74, frame: false, transparent: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, show: false, hasShadow: false, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, '..', 'renderer', 'fps-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  janFps.setIgnoreMouseEvents(true);
  janFps.setAlwaysOnTop(true, 'screen-saver');
  janFps.loadFile(path.join(__dirname, '..', 'renderer', 'fps.html'));
  janFps.once('ready-to-show', () => { posicionarFps(); janFps.showInactive(); });
}
let cpuFps = null, ultPos = 0;
function ligarFps() {
  if (fps.ligado()) return;
  criarJanFps();
  cpuFps = monitor.leitorCpu();
  fps.iniciar({
    ctx: () => ({ otimizacoes: motor.aplicados().length }),
    aoQuadro(q) {
      if (!janFps || janFps.isDestroyed()) return;
      if (q && Date.now() - ultPos > 5000) { ultPos = Date.now(); posicionarFps(); janFps.moveTop(); }
      const cpu = cpuFps();
      janFps.webContents.send('fps', q ? { fps: q.fps, linha: `${t('média')} ${q.media}  ·  1% ${q.baixo}  ·  CPU ${cpu}%` } : null);
    },
    aoSessao(s) { avisar('Partida medida', `${s.jogo}: média de ${s.media} FPS.`); mandar('fps-sessao', s); },
    aoErro(e) { registro.anotar('fps', e); desligarFps(); C.cfg.set({ fpsLigado: false }); mandar('fps-erro', e); atualizarBandeja(); },
  });
}
function desligarFps() { fps.parar(); if (janFps && !janFps.isDestroyed()) janFps.destroy(); janFps = null; }
function mudarFps(ligar) {
  C.cfg.set({ fpsLigado: !!ligar });
  if (ligar) ligarFps(); else desligarFps();
  atualizarBandeja(); mandar('fps-mudou', !!ligar);
  return !!ligar;
}

// ───────── ícone perto do relógio
function atualizarBandeja() {
  if (!bandeja) return;
  const turbo = !!jogos.turboAtivo();
  const acao = (nome, fn) => async () => { const r = await C.exclusivo(fn)(); avisar(nome, (r && (r.msg || r.erro)) || (r && r.ok ? 'Concluído.' : 'Não foi possível agora.')); atualizarBandeja(); mandar('turbo-mudou', true); };
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: t('Abrir o XPC Booster'), click: () => C.mostrar() },
    { type: 'separator' },
    { label: turbo ? t('Desligar Turbo') : t('Ligar Turbo'), click: acao('Turbo de jogo', async () => {
      if (turbo) { const r = await jogos.turboDesligar(true, null); C.cfg.set({ turboPorAuto: false }); return { ...r, msg: r.ok ? 'Turbo desligado. Tudo voltou ao normal.' : r.erro }; }
      const r = await jogos.turboLigar(C.cfg.get().turboFechar || [], null); return { ...r, msg: r.ok ? 'Turbo ligado. Bom jogo!' : r.erro };
    }) },
    { label: t('Limpeza rápida'), click: acao('Limpeza rápida', async () => {
      const r = await limpeza.executar('limpar', manutencao.LIMPEZA_AUTO, null);
      const b = r.ok ? r.resultados.reduce((s, x) => s + (Number(x.liberado) || 0), 0) : 0;
      if (r.ok) C.cfg.set({ totalLiberado: (C.cfg.get().totalLiberado || 0) + b, ultimaLimpeza: Date.now() });
      return { ok: r.ok, msg: r.ok ? `${Math.round(b / 1048576)} MB liberados.` : r.erro };
    }) },
    { label: t('Liberar memória RAM'), click: acao('Memória', () => ferramentas.executar('liberar_ram', null)) },
    { label: t('FPS na tela'), type: 'checkbox', checked: fps.ligado(), click: (i) => mudarFps(i.checked) },
    { type: 'separator' },
    { label: t('Sair'), click: () => C.sair() },
  ]));
  bandeja.setToolTip('XPC Booster' + (turbo ? ` · ${t('Turbo ligado')}` : ''));
}
function criarBandeja() {
  if (bandeja) return;
  bandeja = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.ico')));
  bandeja.on('click', () => C.mostrar());
  atualizarBandeja();
}

// ───────── avisos de disco
async function rodarVigia() {
  const c = C.cfg.get();
  if (c.avisos === false) return;
  const vistos = { ...(c.avisosVistos || {}) };
  const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;
  for (const a of await vigia.verificar()) {
    if (Date.now() - (vistos[a.id] || 0) < TRES_DIAS) continue;
    vistos[a.id] = Date.now();
    avisar(a.titulo, a.texto, () => C.mostrar(a.tela));
  }
  C.cfg.set({ avisosVistos: vistos });
}

function publicos() {
  const c = C.cfg.get();
  return { tema: c.tema, destaque: c.destaque, letra: c.letra, idioma: idioma.dados().id, avisos: c.avisos !== false, relogio: !!c.relogio, turboAuto: !!c.turboAuto, turboFechar: c.turboFechar || [], jogosLista: (c.jogosExes || []).length, fpsLigado: fps.ligado(), fpsCanto: c.fpsCanto, guia: !!c.guiaVisto, idiomas: idioma.LISTA };
}

function registrar(ctx) {
  C = ctx;
  const { exclusivo, progresso, cfg } = C;
  const h = (canal, fn) => ipcMain.handle(canal, fn);
  const naVez = (fn) => (...a) => quandoLivre(() => fn(...a), 90, 1000);   // só leitura: espera a tarefa atual (ex.: o check-up ao abrir)
  const escolherPasta = async (titulo) => { const r = await dialog.showOpenDialog(C.janela(), { title: t(titulo), properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; };

  h('idioma', () => idioma.dados());
  h('ajustes', () => publicos());
  h('ajustes-salvar', async (_e, p) => {
    p = p || {};
    const n = {};
    if (['escuro', 'claro', 'auto'].includes(p.tema)) n.tema = p.tema;
    if (['ciano', 'verde', 'roxo', 'laranja', 'rosa'].includes(p.destaque)) n.destaque = p.destaque;
    if ([1, 1.12, 1.25].includes(p.letra)) { n.letra = p.letra; const j = C.janela(); if (j) j.webContents.setZoomFactor(p.letra); }
    if (idioma.LISTA.some((x) => x[0] === p.idioma)) { n.idioma = p.idioma; idioma.usar(p.idioma); }
    for (const k of ['avisos', 'relogio']) if (typeof p[k] === 'boolean') n[k] = p[k];
    if (['se', 'sd', 'ie', 'id'].includes(p.fpsCanto)) n.fpsCanto = p.fpsCanto;
    if (Array.isArray(p.turboFechar)) n.turboFechar = p.turboFechar.map(String).slice(0, 40);
    cfg.set(n);
    if (n.fpsCanto) posicionarFps();
    atualizarBandeja();
    return publicos();
  });
  h('junto-estado', () => iniciarjunto.estado());
  h('junto-mudar', exclusivo(async (_e, ligar) => {
    if (!ligar) return iniciarjunto.desligar();
    if (!app.isPackaged) return { ok: false, erro: 'Disponível só no programa instalado/portátil.' };
    const r = await iniciarjunto.ligar(exeAtual());
    if (r.ok) cfg.set({ relogio: true });
    return r;
  }));

  // Monitor
  h('monitor-iniciar', () => { monitor.iniciar((d) => mandar('monitor', d), (f) => { if (!f.parado && f.erros) registro.anotar('monitor', f.erros); }); return true; });
  h('monitor-parar', () => { monitor.parar(); return true; });

  // Diagnóstico
  h('lento-verificar', naVez(() => lentidao.verificar(progresso)));
  h('fechar-programa', exclusivo((_e, nome) => lentidao.fechar(String(nome || ''))));
  h('tela-azul', () => telaazul.verificar());
  h('protecoes', () => seguranca.protecoes());
  h('anticheat-aviso', async (_e, ids) => {
    if (!(ids || []).some((i) => seguranca.ITENS_SENSIVEIS.includes(i))) return null;
    const a = seguranca.avisosAnticheat(ids, await seguranca.protecoes());
    return a && { ...a, itens: a.itens.map(nomeItem) };
  });
  let suspCache = [];
  h('suspeitos', naVez(async () => { const r = await seguranca.suspeitos(progresso); suspCache = r.lista || []; return r; }));
  h('suspeitos-desligar', exclusivo(async (_e, ids) => executarMotor('aplicar', suspCache.filter((s) => (ids || []).includes(s.id)).map(seguranca.itemDoMotor), progresso)));
  h('antivirus-verificar', exclusivo(() => { seguranca.varrerDefender.aoProgresso = progresso; return seguranca.varrerDefender(); }));

  // Histórico
  h('historico', () => ({ ativos: historico.ativos(motor.lerBackup(), nomeItem), eventos: historico.ler().slice(-150).reverse() }));

  // Jogos
  h('turbo-auto', async (_e, ligar) => {
    if (ligar && !(cfg.get().jogosExes || []).length) return { ok: false, semJogos: true, erro: 'Procure os jogos instalados primeiro.' };
    cfg.set({ turboAuto: !!ligar, ...(ligar ? { relogio: true } : {}) });
    aplicarTurboAuto(); atualizarBandeja();
    return { ok: true };
  });
  h('fps-mudar', (_e, ligar) => mudarFps(ligar));
  h('fps-lista', () => fps.comparar(fps.ler()));
  h('fps-apagar', () => fps.apagar());
  h('ping-testar', naVez(() => ping.testar(progresso)));
  h('sugestoes', async (_e, nomes) => {
    const i = await C.info();
    let hz = 60;
    try { hz = Math.max(...((await tela.info()).monitores || []).map((m) => m.hz || 60), 60); } catch (_) {}
    return [].concat(nomes || []).slice(0, 200).map((n) => ({ nome: String(n), ...sugestoes.sugerir(String(n), i.gpus, hz, i.ramGB) }));
  });

  // Arquivos
  h('mapa', naVez((_e, letra) => mapa.medir(letra, progresso)));
  h('abrir-local', (_e, p) => { const c = path.win32.normalize(String(p || '')); if (/^[A-Za-z]:\\/.test(c) && fs.existsSync(c)) { shell.showItemInFolder(c); return true; } return false; });
  h('mover-lista', () => mover.ler());
  h('mover-escolher', async () => { const p = await escolherPasta('Escolha a pasta para mover'); return p ? { pasta: p, erro: mover.motivoProibido(p) } : null; });
  h('mover', exclusivo((_e, de, disco) => mover.mover(de, disco, progresso)));
  h('mover-voltar', exclusivo((_e, de) => mover.voltar(de, progresso)));

  // Drivers
  h('drivers-salvar', async () => { const p = await escolherPasta('Onde guardar a cópia dos drivers? (use outro disco ou pendrive)'); return p ? exclusivo(() => driversbackup.salvar(p, progresso))() : { ok: false, cancelado: true }; });
  h('drivers-restaurar', async () => { const p = await escolherPasta('Escolha a pasta "Drivers do PC"'); return p ? exclusivo(() => driversbackup.restaurar(p, progresso))() : { ok: false, cancelado: true }; });

  // Exportar e importar configurações
  const ids = catalogo.ITENS.map((i) => i.id);
  h('config-exportar', async () => {
    const r = await dialog.showSaveDialog(C.janela(), { title: t('Salvar minhas configurações'), defaultPath: path.join(app.getPath('desktop'), 'Minhas configuracoes.xpc.json'), filters: [{ name: 'XPC Booster', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false, cancelado: true };
    const aplicados = motor.aplicados().map((x) => x.id);
    fs.writeFileSync(r.filePath, perfilpc.exportar({ versao: C.versao, aplicados, cfg: { ...cfg.get(), idioma: idioma.dados().id }, manutencao: await manutencao.estado(), idsCatalogo: ids }), 'utf8');
    return { ok: true, qtd: aplicados.filter((i) => ids.includes(i)).length };
  });
  let importando = null;
  h('config-importar', async () => {
    const r = await dialog.showOpenDialog(C.janela(), { title: t('Escolha o arquivo de configurações'), properties: ['openFile'], filters: [{ name: 'XPC Booster', extensions: ['json'] }] });
    if (r.canceled) return { ok: false, cancelado: true };
    if (fs.statSync(r.filePaths[0]).size > 1048576) return { ok: false, erro: 'Este arquivo não é uma configuração do XPC Booster.' };
    const d = perfilpc.ler(fs.readFileSync(r.filePaths[0], 'utf8'), ids);
    if (!d.ok) return d;
    const servem = new Set(catalogo.filtrar(await C.info()).map((i) => i.id));
    const ja = new Set(motor.aplicados().map((x) => x.id));
    importando = { ...d, aplicar: d.ids.filter((i) => servem.has(i) && !ja.has(i)) };
    return { ok: true, aplicar: importando.aplicar, nomes: importando.aplicar.map(nomeItem), naoServem: d.ids.filter((i) => !servem.has(i)).length + d.desconhecidas, jaTem: d.ids.filter((i) => ja.has(i)).length, manutencao: d.manutencao };
  });
  h('config-importar-preferencias', async () => {
    if (!importando) return publicos();
    const p = importando.preferencias; importando = null;
    cfg.set(p);
    if (p.idioma) idioma.usar(p.idioma);
    if (p.letra) C.janela().webContents.setZoomFactor(p.letra);
    if (p.cor) { try { await tela.cor(p.cor); } catch (_) {} }
    atualizarBandeja();
    return publicos();
  });

  // Chave de apoio
  h('chave-usar', async (_e, chave) => { try { return await apoio.usarChave(net, chave); } catch (_) { return { ok: false, mensagem: 'Sem conexão com o site agora. Tente de novo em instantes.' }; } });
  h('chave-ver', () => { const d = apoio.ler(); return d ? { apoiou: true, chave: d.chave || null } : { apoiou: false }; });

  // Novidades da versão
  h('novidades', async (_e, sempre) => {
    const c = cfg.get();
    const nova = c.versaoVista !== C.versao;
    const jaUsava = !!(c.versaoVista || c.ultimoCanal || c.ultimaOtimizacao || c.ultimaLimpeza);
    if (nova) cfg.set({ versaoVista: C.versao });
    if (!sempre && !(nova && jaUsava)) return null;
    let video = null;
    try {
      const j = await (await net.fetch(NOVIDADES, { cache: 'no-store', signal: AbortSignal.timeout(5000) })).json();
      const u = String((j[C.versao] || {}).video || '');
      if (/^https:\/\/(www\.youtube\.com|youtu\.be|youtube\.com)\//.test(u)) video = u;
    } catch (_) {}
    videoAtual = video;
    return { versao: C.versao, temVideo: !!video };
  });
  let videoAtual = null;
  h('novidades-video', () => shell.openExternal(videoAtual || C.canal));

  // Cartão para compartilhar
  const imagem = (d) => { const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(d || '')); return m ? Buffer.from(m[1], 'base64') : null; };
  h('cartao-salvar', async (_e, d) => {
    const b = imagem(d); if (!b) return { ok: false };
    const r = await dialog.showSaveDialog(C.janela(), { title: t('Salvar cartão'), defaultPath: path.join(app.getPath('pictures'), 'Nota do meu PC.png'), filters: [{ name: 'PNG', extensions: ['png'] }] });
    if (r.canceled || !r.filePath) return { ok: false, cancelado: true };
    fs.writeFileSync(r.filePath, b); shell.showItemInFolder(r.filePath);
    return { ok: true };
  });
  h('cartao-copiar', (_e, d) => { const b = imagem(d); if (!b) return false; clipboard.writeImage(nativeImage.createFromBuffer(b)); return true; });

  // Relatar problema
  h('relato-montar', async (_e, descricao) => registro.montar({ versao: C.versao, tipo: atualizador.tipoInstalacao(), info: await C.info(), saude: C.saude(), aplicados: motor.aplicados().map((x) => x.id), descricao: String(descricao || '').slice(0, 2000), idioma: idioma.dados().id }));
  h('relato-salvar', async (_e, texto) => {
    const r = await dialog.showSaveDialog(C.janela(), { title: t('Salvar relato'), defaultPath: path.join(app.getPath('desktop'), 'Relato XPC Booster.txt'), filters: [{ name: 'Texto', extensions: ['txt'] }] });
    if (r.canceled || !r.filePath) return { ok: false, cancelado: true };
    fs.writeFileSync(r.filePath, '\ufeff' + registro.limpar(String(texto || '').slice(0, 300000)), 'utf8'); shell.showItemInFolder(r.filePath);
    return { ok: true };
  });
  h('relato-pagina', () => shell.openExternal(`${PAGINA}/issues/new`));

  // Voltar para a versão anterior
  let ant = null;
  h('versao-anterior', async () => { try { ant = await atualizador.anterior(net, C.versao); return { ok: true, versao: ant && ant.versao, tamanhoMB: ant && ant.tamanhoMB }; } catch (e) { return { ok: false, erro: 'Não consegui ver as versões agora. Confira a internet.' }; } });
  h('versao-voltar', exclusivo(async () => {
    if (!app.isPackaged) return { ok: false, erro: 'Só no programa compilado.' };
    if (!ant) return { ok: false, erro: 'Não há versão anterior disponível.' };
    try {
      const trocar = await atualizador.preparar(net, ant, progresso);
      setTimeout(() => { encerrar(); trocar(); app.exit(0); }, 1200);
      return { ok: true };
    } catch (e) { return { ok: false, erro: String(e.message || e) }; }
  }));

}

/** Ícone perto do relógio, Turbo automático, FPS e avisos (não entra na manutenção semanal) */
function ligarFundo() {
  const { cfg } = C;
  criarBandeja();
  aplicarTurboAuto();
  if (cfg.get().fpsLigado) ligarFps();
  try { globalShortcut.register('CommandOrControl+Shift+F10', () => mudarFps(!fps.ligado())); } catch (_) {}
  setTimeout(() => rodarVigia().catch(() => {}), 2 * 60 * 1000);
  setInterval(() => rodarVigia().catch(() => {}), 6 * 60 * 60 * 1000);
}

/** Lista de jogos encontrada: guarda os executáveis para o Turbo automático */
function guardarJogos(lista) {
  C.cfg.set({ jogosExes: [...new Set(lista.flatMap((j) => j.exes))].slice(0, 300) });
  aplicarTurboAuto();
}
function encerrar() { monitor.parar(); turboauto.parar(); desligarFps(); try { globalShortcut.unregisterAll(); } catch (_) {} if (bandeja) { bandeja.destroy(); bandeja = null; } }

module.exports = { registrar, ligarFundo, executarMotor, guardarJogos, encerrar, atualizarBandeja, rodarVigia, avisar, idioma };
