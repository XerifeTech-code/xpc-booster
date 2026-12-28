// XPC Booster — Xerife Tech
const { app, BrowserWindow, ipcMain, shell, Menu, dialog, Notification, session, net, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const catalogo = require('./src/catalogo');
const motor = require('./src/motor');
const sistema = require('./src/sistema');
const limpeza = require('./src/limpeza');
const drivers = require('./src/drivers');
const inicializacao = require('./src/inicializacao');
const apps = require('./src/apps');
const ferramentas = require('./src/ferramentas');
const saude = require('./src/saude');
const tela = require('./src/tela');
const jogos = require('./src/jogos');
const arquivos = require('./src/arquivos');
const programas = require('./src/programas');
const benchmark = require('./src/benchmark');
const relatorio = require('./src/relatorio');
const manutencao = require('./src/manutencao');
const posformatacao = require('./src/posformatacao');
const atualizador = require('./src/atualizador');
const apoio = require('./src/apoio');
const extras = require('./src/extras');
const registro = require('./src/registro');
const admin = require('./src/admin');
const { criar: criarConfig, deveAbrirCanal } = require('./src/config');

const CANAL = 'https://www.youtube.com/@xerifetech';
// Anúncio (banner 728x90) carregado de uma página do site, num iframe isolado.
const ANUNCIO_URL = process.env.XPC_AD_URL || 'https://xerifetech.com/xpc-anuncio-728';
const ANUNCIO_POS_PADRAO = ['inicio', 'espera'];   // espera = só na busca/instalação de drivers
let ultimoCliqueAnuncio = 0;

app.setAppUserModelId('tech.xerife.xpcbooster');
const MODO_MANUT = process.argv.includes('--manutencao');
const MODO_BANDEJA = process.argv.includes('--bandeja');   // aberto pelo Windows: só o ícone perto do relógio
let saindo = false;
if (!app.requestSingleInstanceLock()) { app.quit(); }
let saudeCache = null;

let janela = null;
let cfg = null;
let infoCache = null;
let ocupado = false;

function progresso(t) { if (janela && !janela.isDestroyed()) janela.webContents.send('progresso', t); }

// Só guarda leitura que deu certo: uma falha (PC ocupado, WMI demorando) é tentada de novo na próxima vez.
// "admin" vem sempre do Windows direto, mesmo quando o resto da leitura falha.
let infoLendo = null;
async function obterInfo(forcar) {
  if (infoCache && !forcar) return infoCache;
  if (!infoLendo) infoLendo = (async () => {
    let i = await sistema.info();
    if (i.erro) i = await sistema.info();
    i = { ...i, admin: admin.ehAdmin(), jaTentouAdmin: process.argv.includes(admin.MARCA) };
    if (i.erro) registro.anotar('info', i.erro); else infoCache = i;
    return i;
  })().finally(() => { infoLendo = null; });
  return infoLendo;
}

// Uma tarefa pesada por vez (evita duas mexendo no sistema ao mesmo tempo)
function exclusivo(fn) {
  return async (...args) => {
    if (ocupado) return { ok: false, erro: 'Espere a tarefa atual terminar.' };
    ocupado = true;
    try { return await fn(...args); } finally { ocupado = false; progresso(''); }
  };
}

function criarJanela() {
  Menu.setApplicationMenu(null);
  janela = new BrowserWindow({
    width: 1180, height: 760, minWidth: 900, minHeight: 600,
    backgroundColor: '#070b12', title: 'XPC Booster',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  janela.once('ready-to-show', () => { janela.webContents.setZoomFactor(cfg.get().letra || 1); janela.show(); });

  // Modo de teste (só desenvolvimento): XPC_PRINT=pasta tira print de cada tela e fecha, sem abrir o canal
  if (process.env.XPC_PRINT && !app.isPackaged) {
    const fs = require('fs');
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    janela.webContents.once('did-finish-load', async () => {
      fs.mkdirSync(process.env.XPC_PRINT, { recursive: true });
      await espera(30000);
      for (const t of (process.env.XPC_TELAS || 'inicio,tela,otimizar,limpeza,drivers,inicializacao,apps,ferramentas,sobre').split(',')) {
        const [tela, botao] = t.split('+');
        await janela.webContents.executeJavaScript(`document.querySelector('[data-tela="${tela}"]').click()`);
        await espera(tela === 'apps' || tela === 'inicializacao' || tela === 'tela' ? 6000 : 1500);
        if (botao) { await janela.webContents.executeJavaScript(`document.querySelector('#${botao}').click()`); await espera(7000); }
        const img = await janela.webContents.capturePage();
        fs.writeFileSync(path.join(process.env.XPC_PRINT, `${t.replace('+', '-')}.png`), img.toPNG());
      }
      janela.destroy();
      app.quit();
    });
  }
  janela.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // Janelas novas: só abre no navegador se veio de um clique de verdade (até 3 s depois).
  // Anúncio que tentar abrir janela sozinho (popunder) é bloqueado.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    const cliqueRecente = Date.now() - ultimoCliqueAnuncio < 3000;
    if (/^https?:\/\//.test(url) && cliqueRecente) { ultimoCliqueAnuncio = 0; shell.openExternal(url); }
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (e) => e.preventDefault());

  // Canal da Xerife Tech: abre uma vez por semana, quando a pessoa fecha o app
  janela.on('close', (e) => {
    if (process.env.XPC_PRINT && !app.isPackaged) return;
    const c = cfg.get();
    if (deveAbrirCanal(c.ultimoCanal)) {
      cfg.set({ ultimoCanal: Date.now() });
      shell.openExternal(CANAL);
    }
    if (c.relogio && !saindo) {   // continua perto do relógio
      e.preventDefault();
      janela.webContents.send('janela-visivel', false);
      janela.hide();
      if (!c.avisoRelogio) { cfg.set({ avisoRelogio: true }); extras.avisar('continuo por aqui', 'O programa ficou perto do relógio. Para fechar de vez, clique com o botão direito no ícone e escolha Sair.'); }
    } else saindo = true;
  });
  janela.on('show', () => janela.webContents.send('janela-visivel', true));
  janela.on('restore', () => janela.webContents.send('janela-visivel', true));
  janela.on('minimize', () => janela.webContents.send('janela-visivel', false));
  janela.on('closed', () => { janela = null; if (saindo) app.quit(); });
}

/** Traz a janela para a frente (cria se não existir) e, se pedir, abre uma tela */
function mostrarJanela(tela) {
  if (!janela || janela.isDestroyed()) {
    criarJanela();
    if (typeof tela === 'string') janela.webContents.once('did-finish-load', () => setTimeout(() => janela && janela.webContents.send('ir-para', tela), 800));
    return;
  }
  if (janela.isMinimized()) janela.restore();
  janela.show(); janela.focus();
  if (typeof tela === 'string') janela.webContents.send('ir-para', tela);
}

app.on('second-instance', (_e, argv) => {
  if ((argv || []).includes('--manutencao')) { rodarManutencao(); return; }
  if ((argv || []).includes('--bandeja')) return;
  mostrarJanela();
});

// Manutenção semanal (chamada pela tarefa agendada): limpeza segura + check-up + aviso no canto da tela
async function rodarManutencao() {
  if (ocupado) return;
  ocupado = true;
  try {
    const l = await limpeza.executar('limpar', manutencao.LIMPEZA_AUTO, null);
    const liberado = l.ok ? l.resultados.reduce((s, x) => s + (Number(x.liberado) || 0), 0) : 0;
    const s = await saude.verificar(null, cfg.get().saudeIgnorados || []);
    if (s.ok) saudeCache = s;
    const c = cfg.get();
    cfg.set({ totalLiberado: (c.totalLiberado || 0) + liberado, ultimaLimpeza: Date.now(), ultimaManutencao: Date.now() });
    const mb = liberado / 1048576;
    const txt = `Limpeza: ${mb >= 1024 ? (mb / 1024).toFixed(1).replace('.', ',') + ' GB' : Math.round(mb) + ' MB'} liberados` + (s.ok ? ` • Saúde: ${s.nota} (${s.rotulo.toLowerCase()})` : '');
    if (Notification.isSupported()) {
      const n = new Notification({ title: extras.idioma.t('XPC Booster — manutenção semanal concluída'), body: extras.idioma.t(txt), icon: path.join(__dirname, 'assets', 'icon.png') });
      n.on('click', () => mostrarJanela());
      n.show();
    }
  } finally { ocupado = false; }
}

// Libera a vez para a cópia nova (só uma pode ficar aberta) e pede a permissão ao Windows
function reabrirComoAdmin() {
  app.releaseSingleInstanceLock();
  if (admin.reabrir(process.env.PORTABLE_EXECUTABLE_FILE || process.execPath)) return true;
  app.requestSingleInstanceLock();
  return false;
}

app.whenReady().then(() => {
  // Abriu sem administrador: pede sozinho, uma vez, antes de mostrar a janela
  if (app.isPackaged && !MODO_MANUT && !MODO_BANDEJA && !process.argv.includes(admin.MARCA) && !admin.ehAdmin() && reabrirComoAdmin()) { app.exit(0); return; }
  cfg = criarConfig(app.getPath('userData'));
  extras.idioma.usar(cfg.get().idioma || extras.idioma.padrao(app));

  // Todo erro de um canal vai para o registro local (sem dados pessoais), usado só no "Relatar problema"
  const handle0 = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (canal, fn) => handle0(canal, async (...a) => {
    try { const r = await fn(...a); if (r && r.ok === false && r.erro) registro.anotar(canal, r.erro); return r; }
    catch (e) { registro.anotar(canal, e); throw e; }
  });

  // Nada dentro do programa (nem o anúncio) pode pedir notificação, câmera, microfone, localização etc.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.on('will-download', (e, item) => { if (!/^https?:\/\/(github\.com|objects\.githubusercontent\.com)\//.test(item.getURL())) e.preventDefault(); });

  ipcMain.handle('anuncio-config', async () => {
    const c = cfg.get();
    if (c.anuncios === false) return null;
    if (await apoio.apoiador(net)) return null;   // este PC apoiou com Pix: sem anúncios
    try {
      const r = await net.fetch(ANUNCIO_URL, { method: 'GET', cache: 'no-store' });
      if (!r.ok) return null;
    } catch (_) { return null; }   // sem internet ou página fora do ar: sem anúncio
    const pos = (process.env.XPC_AD_POS ? process.env.XPC_AD_POS.split(',') : null) || c.anuncioPosicoes || ANUNCIO_POS_PADRAO;
    return { url: ANUNCIO_URL, posicoes: pos };
  });
  ipcMain.handle('anuncio-clique', () => { ultimoCliqueAnuncio = Date.now(); return true; });
  // Pix de apoio (tira os anúncios deste PC)
  ipcMain.handle('apoio-pix', async () => { try { return await apoio.criarPix(net); } catch (e) { return { ok: false, mensagem: 'Sem conexão com o site agora. Tente de novo em instantes.' }; } });
  ipcMain.handle('apoio-status', async (_e, id) => { try { return await apoio.status(net, String(id || '')); } catch (_) { return { ok: false }; } });
  ipcMain.handle('copiar', (_e, texto) => { clipboard.writeText(String(texto || '')); return true; });

  ipcMain.handle('info', async (_e, forcar) => obterInfo(forcar));

  ipcMain.handle('catalogo', async () => {
    const info = await obterInfo();
    const filtrados = catalogo.filtrar(info);
    const itens = filtrados.map(catalogo.resumo);
    const doXPC = motor.aplicados().map((x) => x.id);
    const noSistema = await motor.conferirSistema(filtrados);
    const aplicados = [...new Set([...doXPC, ...noSistema])];
    const gpuTodos = catalogo.ITENS.filter((i) => i.cat === 'gpu').map(catalogo.resumo);
    return { categorias: catalogo.CATEGORIAS, perfis: catalogo.PERFIS, itens, aplicados, doXPC, gpuTodos };
  });

  ipcMain.handle('aplicar', exclusivo(async (_e, ids, ponto) => {
    const info = await obterInfo();
    const itens = catalogo.filtrar(info).filter((it) => ids.includes(it.id));
    let msgPonto = null;
    if (ponto) {
      progresso('Criando ponto de restauração (segurança)...');
      const p = await ferramentas.executar('ponto_restauracao', progresso);
      msgPonto = p && p.msg;
    }
    const r = await extras.executarMotor('aplicar', itens, progresso);
    cfg.set({ ultimaOtimizacao: Date.now() });
    return { ...r, ponto: msgPonto, reinicio: itens.some((i) => i.reinicio) };
  }));

  ipcMain.handle('desfazer', exclusivo(async (_e, ids) => {
    const todos = catalogo.ITENS;
    const salvos = motor.aplicados().map((x) => x.id);
    const alvo = (ids && ids.length ? ids : salvos).filter((id) => salvos.includes(id));
    const itens = alvo.map((id) => todos.find((t) => t.id === id) || { id, nome: id });
    return extras.executarMotor('desfazer', itens, progresso);
  }));

  ipcMain.handle('limpeza-lista', () => limpeza.lista());
  ipcMain.handle('limpeza', exclusivo(async (_e, acao, ids) => {
    const r = await limpeza.executar(acao === 'limpar' ? 'limpar' : 'analisar', ids || [], progresso);
    if (r.ok && acao === 'limpar') {
      const liberado = r.resultados.reduce((s, x) => s + (Number(x.liberado) || 0), 0);
      const c = cfg.get();
      cfg.set({ totalLiberado: (c.totalLiberado || 0) + liberado, ultimaLimpeza: Date.now() });
    }
    return r;
  }));

  ipcMain.handle('drivers-buscar', exclusivo(() => drivers.buscar(progresso)));
  ipcMain.handle('drivers-instalar', exclusivo((_e, ids) => drivers.instalar(ids || [], progresso)));

  ipcMain.handle('inicializacao', () => inicializacao.listar());
  ipcMain.handle('inicializacao-alterar', (_e, item, ligar) => inicializacao.alterar(item, ligar));

  ipcMain.handle('apps', () => apps.listar());
  ipcMain.handle('apps-remover', exclusivo((_e, ids) => apps.remover(ids || [], progresso)));

  ipcMain.handle('ferramentas', () => ferramentas.lista());
  ipcMain.handle('ferramenta', exclusivo((_e, id) => ferramentas.executar(id, progresso)));

  // ───────── Saúde
  ipcMain.handle('saude', exclusivo(async () => { const r = await saude.verificar(progresso, cfg.get().saudeIgnorados || []); if (r.ok) saudeCache = r; return r; }));
  ipcMain.handle('saude-ignorar', (_e, id, ignorar) => {
    const lista = new Set(cfg.get().saudeIgnorados || []);
    if (ignorar) lista.add(id); else lista.delete(id);
    cfg.set({ saudeIgnorados: [...lista] });
    if (saudeCache) saudeCache = saude.aplicarIgnorados(saudeCache, [...lista]);
    return saudeCache;
  });

  // ───────── Jogos
  let jogosCache = [];
  ipcMain.handle('jogos-detectar', exclusivo(async () => {
    const r = await jogos.detectar(progresso);
    jogosCache = r.jogos || [];
    if (r.ok) extras.guardarJogos(jogosCache);
    const feitos = motor.aplicados().map((x) => x.id);
    return { ...r, jogos: jogosCache.map((j) => ({ ...j, otimizado: feitos.includes(j.id) })) };
  }));
  ipcMain.handle('jogos-otimizar', exclusivo(async (_e, ids) => {
    const itens = jogosCache.filter((j) => ids.includes(j.id)).map(jogos.itemDoJogo);
    return extras.executarMotor('aplicar', itens, progresso);
  }));
  ipcMain.handle('jogos-desfazer', exclusivo(async (_e, ids) => extras.executarMotor('desfazer', ids.filter((i) => /^jogo:/.test(i)).map((id) => ({ id, nome: id })), progresso)));
  ipcMain.handle('turbo-processos', () => jogos.processos());
  ipcMain.handle('turbo-estado', () => jogos.turboAtivo());
  ipcMain.handle('turbo-ligar', exclusivo(async (_e, fechar) => { const r = await jogos.turboLigar(fechar || [], progresso); extras.atualizarBandeja(); return r; }));
  ipcMain.handle('turbo-desligar', exclusivo(async (_e, reabrir) => { const r = await jogos.turboDesligar(reabrir, progresso); cfg.set({ turboPorAuto: false }); extras.atualizarBandeja(); return r; }));
  ipcMain.handle('dns-testar', exclusivo(() => jogos.dnsTestar(progresso)));
  ipcMain.handle('dns-aplicar', exclusivo((_e, adaptador, nome) => jogos.dnsAplicar(adaptador, nome)));

  // ───────── Arquivos (tudo vai para a Lixeira)
  ipcMain.handle('arquivos-grandes', exclusivo((_e, minMB, extras) => arquivos.grandes(minMB, extras || [], progresso)));
  ipcMain.handle('arquivos-duplicados', exclusivo((_e, extras) => arquivos.duplicados(extras || [], progresso)));
  ipcMain.handle('arquivos-downloads', exclusivo((_e, dias) => arquivos.downloadsVelhos(dias)));
  ipcMain.handle('arquivos-lixeira', exclusivo((_e, caminhos, extras) => arquivos.paraLixeira(caminhos || [], extras || [])));

  // ───────── Programas
  let progCache = [];
  ipcMain.handle('programas-listar', async () => { progCache = await programas.listar(); return progCache; });
  ipcMain.handle('programas-desinstalar', exclusivo(async (_e, chave) => {
    const p = progCache.find((x) => x.chave === chave);
    if (!p) return { ok: false, erro: 'Programa não encontrado. Atualize a lista.' };
    return programas.desinstalar(p, progresso);
  }));
  ipcMain.handle('programas-sobras', exclusivo((_e, sobras) => programas.apagarSobras(sobras || [])));
  ipcMain.handle('programas-atualizacoes', exclusivo(() => programas.atualizacoes(progresso)));
  ipcMain.handle('pos-catalogo', () => posformatacao.catalogo());
  ipcMain.handle('pos-instalados', exclusivo(() => posformatacao.instalados(progresso)));
  ipcMain.handle('pos-instalar', exclusivo((_e, ids) => posformatacao.instalar(ids || [], progresso)));
  ipcMain.handle('programas-atualizar', exclusivo((_e, ids) => programas.atualizar(ids || [], progresso)));

  // ───────── Teste de velocidade e relatório
  ipcMain.handle('bench-medir', exclusivo(() => benchmark.medir(progresso)));
  ipcMain.handle('bench-historico', () => { const h = benchmark.historico(); return { historico: h, comparacao: h.length > 1 ? benchmark.comparar(h[0], h[h.length - 1]) : null }; });
  ipcMain.handle('bench-limpar', () => benchmark.limpar());
  ipcMain.handle('relatorio', exclusivo(async () => {
    const info = await obterInfo();
    if (!saudeCache) { const s = await saude.verificar(progresso, cfg.get().saudeIgnorados || []); if (s.ok) saudeCache = s; }
    const h = benchmark.historico();
    const filtrados = catalogo.filtrar(info);
    const ativos = new Set([...motor.aplicados().map((x) => x.id), ...(await motor.conferirSistema(filtrados))]);
    const nomes = filtrados.filter((i) => ativos.has(i.id)).map((i) => i.nome).concat(motor.aplicados().filter((x) => /^jogo:/.test(x.id)).map((x) => 'Jogo otimizado: ' + x.id.slice(5).split('\\').pop()));
    const html = extras.idioma.html(relatorio.gerar({ info, saude: saudeCache, comparacao: h.length > 1 ? benchmark.comparar(h[0], h[h.length - 1]) : null, ultimaMedicao: h[h.length - 1], aplicados: nomes, versao: app.getVersion() }));
    const d = new Date();
    const padrao = path.join(app.getPath('desktop'), `Relatório do PC - ${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}.html`);
    const r = await dialog.showSaveDialog(janela, { title: 'Salvar relatório do PC', defaultPath: padrao, filters: [{ name: 'Página (HTML)', extensions: ['html'] }] });
    if (r.canceled || !r.filePath) return { ok: false, cancelado: true };
    fs.writeFileSync(r.filePath, html, 'utf8');
    shell.openPath(r.filePath);
    return { ok: true, caminho: r.filePath };
  }));

  // ───────── Manutenção semanal
  ipcMain.handle('manut-estado', () => manutencao.estado());
  ipcMain.handle('manut-ligar', exclusivo(async (_e, dia, hora) => {
    if (!app.isPackaged) return { ok: false, erro: 'Disponível só no programa instalado/portátil.' };
    const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
    return manutencao.ligar(exe, dia, hora);
  }));
  ipcMain.handle('manut-desligar', exclusivo(() => manutencao.desligar()));

  // ───────── Tela: teste de Hz com volta automática
  let pendente = null;   // { m, hz, hzAntes, criou, timer }
  const SEGUNDOS_TESTE = 15;

  async function monitor(dispositivo) {
    const i = await tela.info();
    return (i.monitores || []).find((x) => x.dispositivo === dispositivo);
  }
  const maisPerto = (taxas, alvo) => taxas.reduce((a, b) => (Math.abs(b - alvo) < Math.abs(a - alvo) ? b : a), taxas[0]);

  async function desfazerTeste(motivo) {
    const p = pendente;
    if (!p) return { ok: true };
    pendente = null;
    clearTimeout(p.timer);
    let hzVolta = p.hzAntes;
    let disp = p.m.dispositivo;
    if (p.criou) {
      const r = await tela.reverterModo(p.m, progresso);
      if (r && r.dispositivo) disp = r.dispositivo;
      if (r && r.hzAntes && (r.taxas || []).length) hzVolta = maisPerto(r.taxas, r.hzAntes);
      else if (r && (r.taxas || []).length) hzVolta = maisPerto(r.taxas, p.hzAntes);
    }
    await tela.mudarHz(disp, hzVolta, true);
    progresso('');
    if (motivo === 'tempo' && janela && !janela.isDestroyed()) janela.webContents.send('tela-revertida', hzVolta);
    return { ok: true, hz: hzVolta };
  }

  ipcMain.handle('tela-info', async () => { const r = await tela.info(); delete r._bruto; return r; });

  ipcMain.handle('tela-testar', exclusivo(async (_e, dispositivo, alvo) => {
    if (pendente) await desfazerTeste('novo');
    let m = await monitor(dispositivo);
    if (!m) return { ok: false, erro: 'Monitor não encontrado.' };
    alvo = Math.round(Number(alvo));
    if (!(alvo >= 30 && alvo <= 360)) return { ok: false, erro: 'Taxa inválida.' };
    let taxas = m.taxas;
    let criou = false;
    if (!taxas.some((t) => Math.abs(t - alvo) <= 1)) {
      const r = await tela.criarModo(m, alvo, progresso);
      if (!r.ok) return { ok: false, erro: r.erro };
      criou = true;
      taxas = r.taxas;
      if (r.dispositivo) { dispositivo = r.dispositivo; m = { ...m, dispositivo }; }
      if (!taxas.some((t) => Math.abs(t - alvo) <= 1)) {
        pendente = { m, hz: alvo, hzAntes: m.hz, criou, timer: null };
        await desfazerTeste('recusado');
        return { ok: false, recusado: true, erro: `A placa de vídeo não aceitou ${alvo} Hz neste monitor. Voltei ao normal.` };
      }
    }
    const hz = maisPerto(taxas, alvo);
    progresso(`Mudando para ${hz} Hz...`);
    const mu = await tela.mudarHz(dispositivo, hz, false);
    pendente = { m, hz, hzAntes: m.hz, criou, timer: null };
    if (!mu.ok) { await desfazerTeste('recusado'); return { ok: false, erro: `O Windows não conseguiu usar ${hz} Hz (código ${mu.codigo}). Voltei ao normal.` }; }
    // segurança: se ninguém confirmar (tela preta, travou), volta sozinho
    pendente.timer = setTimeout(() => { desfazerTeste('tempo'); }, (SEGUNDOS_TESTE + 5) * 1000);
    return { ok: true, hz, segundos: SEGUNDOS_TESTE, criou };
  }));

  ipcMain.handle('tela-confirmar', async (_e, manter) => {
    if (!pendente) return { ok: false };
    if (!manter) return desfazerTeste('usuario');
    const p = pendente; pendente = null; clearTimeout(p.timer);
    await tela.mudarHz(p.m.dispositivo, p.hz, true);
    if (p.criou) tela.confirmarModo(p.m, p.hz);
    return { ok: true, hz: p.hz };
  });

  ipcMain.handle('tela-mudar', exclusivo(async (_e, dispositivo, hz) => tela.mudarHz(dispositivo, hz, true)));

  ipcMain.handle('tela-remover', exclusivo(async (_e, dispositivo) => {
    const m = await monitor(dispositivo);
    if (!m) return { ok: false, erro: 'Monitor não encontrado.' };
    const r = await tela.restaurarOverride(m, progresso);
    const taxas = r.taxas && r.taxas.length ? r.taxas : m.taxas;
    const hz = maisPerto(taxas, r.hzAntes || m.nativo || 60);
    await tela.mudarHz(r.dispositivo || dispositivo, hz, true);
    return { ok: r.ok, hz };
  }));

  ipcMain.handle('tela-cor', exclusivo(async (_e, p) => {
    const dados = { k: Number(p.k) || 6500, brilho: Math.min(1, Math.max(0.5, Number(p.brilho) || 1)), contraste: Math.min(0.3, Math.max(0, Number(p.contraste) || 0)), aoLigar: !!p.aoLigar, padrao: !!p.padrao };
    const r = await tela.cor(dados);
    cfg.set({ cor: dados.padrao ? null : dados });
    return r;
  }));

  ipcMain.handle('versao', () => app.getVersion());
  // Reabre o próprio programa pedindo administrador (quando foi aberto sem).
  ipcMain.handle('reabrir-admin', () => {
    if (!app.isPackaged) return { ok: false, erro: 'Só no programa compilado.' };
    if (!reabrirComoAdmin()) return { ok: false, erro: 'O Windows não deu a permissão (clique em Sim no aviso).' };
    setTimeout(() => { extras.encerrar(); app.exit(0); }, 300);
    return { ok: true };
  });

  // ───────── Atualizador (versões do GitHub)
  // XPC_FINGIR_VERSAO=1.0.0 faz o programa achar que é mais antigo (só para testar a atualização).
  const versaoAtual = () => process.env.XPC_FINGIR_VERSAO || app.getVersion();
  let ultimaVerificacao = null;
  ipcMain.handle('atualizacao-verificar', async () => {
    if (!app.isPackaged && !process.env.XPC_FINGIR_VERSAO) return { temNova: false, desenvolvimento: true, atual: versaoAtual() };
    try { ultimaVerificacao = await atualizador.verificar(net, versaoAtual()); return ultimaVerificacao; }
    catch (e) { return { temNova: false, erro: String(e.message || e), atual: versaoAtual() }; }
  });
  ipcMain.handle('atualizacao-aplicar', exclusivo(async () => {
    try {
      if (!ultimaVerificacao || !ultimaVerificacao.temNova) ultimaVerificacao = await atualizador.verificar(net, versaoAtual());
      if (!ultimaVerificacao.temNova) return { ok: false, erro: 'Você já está na versão mais nova.' };
      const trocar = await atualizador.preparar(net, ultimaVerificacao, progresso);
      progresso('Instalando a versão nova... o XPC Booster vai fechar e abrir de novo.');
      setTimeout(() => { extras.encerrar(); trocar(); app.exit(0); }, 1200);
      return { ok: true };
    } catch (e) { return { ok: false, erro: String(e.message || e) }; }
  }));
  ipcMain.handle('config', () => cfg.get());
  ipcMain.handle('config-salvar', (_e, p) => cfg.set({ pontoAntes: !!(p && p.pontoAntes) }));
  ipcMain.handle('abrir-canal', () => shell.openExternal(CANAL));
  ipcMain.handle('reiniciar-pc', () => { spawn('shutdown.exe', ['/r', '/t', '5', '/c', 'XPC Booster: reiniciando para concluir as otimizações.'], { detached: true, windowsHide: true }); return true; });

  extras.registrar({
    cfg, exclusivo, progresso, versao: app.getVersion(), canal: CANAL,
    janela: () => janela, mostrar: mostrarJanela, info: () => obterInfo(), saude: () => saudeCache,
    sair: () => { saindo = true; app.quit(); },
  });
  if (MODO_MANUT) { Promise.all([rodarManutencao(), extras.rodarVigia().catch(() => {})]).finally(() => setTimeout(() => { if (!janela) app.quit(); }, 10000)); return; }
  extras.ligarFundo();
  if (!MODO_BANDEJA) criarJanela();
});

app.on('before-quit', () => { saindo = true; });
app.on('will-quit', () => extras.encerrar());
app.on('window-all-closed', () => { if (saindo) app.quit(); });
