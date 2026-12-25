// Contador de FPS: escuta os avisos de "quadro pronto" que o próprio Windows publica (ETW: DXGI, D3D9 e DxgKrnl).
// Não entra no jogo nem mexe na memória dele. Precisa de administrador.
const fs = require('fs');
const path = require('path');
const { continuo, PASTA_DADOS } = require('./powershell');

const ARQ = path.join(PASTA_DADOS, 'fps.json');

const PS = String.raw`
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Threading; using System.Text; using System.Globalization;
public static class XpcFps {
  const string NOME = "XPCBoosterFPS";
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern uint StartTraceW(out ulong h, string n, IntPtr p);
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern uint ControlTraceW(ulong h, string n, IntPtr p, uint c);
  [DllImport("advapi32.dll")] static extern uint EnableTraceEx2(ulong h, ref Guid g, uint c, byte nivel, ulong any, ulong all, uint t, IntPtr p);
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern ulong OpenTraceW(IntPtr f);
  [DllImport("advapi32.dll")] static extern uint ProcessTrace(ulong[] h, uint n, IntPtr a, IntPtr b);
  [DllImport("advapi32.dll")] static extern uint CloseTrace(ulong h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out uint p);
  [UnmanagedFunctionPointer(CallingConvention.Winapi)] delegate void Rec(IntPtr r);
  static Guid DXGI = new Guid("CA11C036-0102-4A2D-A6AD-F03CFED5D3C9"), D3D9 = new Guid("783ACA0A-790E-4D7F-8451-AA850511C6B9"), KRNL = new Guid("802EC45A-1E99-4B83-9920-87C98277BA9D");
  static Rec manter; static ulong sessao, leitura; static object trava = new object();
  class Fila { public List<long> t = new List<long>(8192); }
  static Dictionary<long, Fila> filas = new Dictionary<long, Fila>();
  static IntPtr Props() { int tam = 120 + 2048; IntPtr p = Marshal.AllocHGlobal(tam); for (int i = 0; i < tam; i++) Marshal.WriteByte(p, i, 0);
    Marshal.WriteInt32(p, 0, tam); Marshal.WriteInt32(p, 40, 1); Marshal.WriteInt32(p, 44, 0x20000); Marshal.WriteInt32(p, 48, 64); Marshal.WriteInt32(p, 52, 8); Marshal.WriteInt32(p, 56, 64); Marshal.WriteInt32(p, 64, 0x100); Marshal.WriteInt32(p, 68, 1); Marshal.WriteInt32(p, 116, 120); return p; }
  static void Ligar(Guid g, ushort[] ids) {
    int n = 4 + ids.Length * 2; IntPtr f = Marshal.AllocHGlobal(n); Marshal.WriteByte(f, 0, 1); Marshal.WriteByte(f, 1, 0); Marshal.WriteInt16(f, 2, (short)ids.Length); for (int i = 0; i < ids.Length; i++) Marshal.WriteInt16(f, 4 + i * 2, (short)ids[i]);
    IntPtr d = Marshal.AllocHGlobal(16); Marshal.WriteInt64(d, 0, f.ToInt64()); Marshal.WriteInt32(d, 8, n); Marshal.WriteInt32(d, 12, unchecked((int)0x80000200));
    IntPtr p = Marshal.AllocHGlobal(48); for (int i = 0; i < 48; i++) Marshal.WriteByte(p, i, 0); Marshal.WriteInt32(p, 0, 2); Marshal.WriteInt64(p, 32, d.ToInt64()); Marshal.WriteInt32(p, 40, 1);
    EnableTraceEx2(sessao, ref g, 1, 5, 0, 0, 0, p); }
  public static uint Iniciar() {
    Parar();
    uint r = StartTraceW(out sessao, NOME, Props()); if (r != 0) return r;
    Ligar(DXGI, new ushort[] { 42, 55 }); Ligar(D3D9, new ushort[] { 1 }); Ligar(KRNL, new ushort[] { 184 });
    IntPtr lf = Marshal.AllocHGlobal(448); for (int i = 0; i < 448; i++) Marshal.WriteByte(lf, i, 0);
    Marshal.WriteInt64(lf, 8, Marshal.StringToHGlobalUni(NOME).ToInt64()); Marshal.WriteInt32(lf, 28, 0x10000100);
    manter = new Rec(Evento); Marshal.WriteInt64(lf, 424, Marshal.GetFunctionPointerForDelegate(manter).ToInt64());
    leitura = OpenTraceW(lf); if (leitura == ulong.MaxValue) return 1;
    Thread th = new Thread(delegate() { ProcessTrace(new ulong[] { leitura }, 1, IntPtr.Zero, IntPtr.Zero); }); th.IsBackground = true; th.Start(); return 0; }
  static void Evento(IntPtr r) { try {
    int pid = Marshal.ReadInt32(r, 12); long t = Marshal.ReadInt64(r, 16); int a = Marshal.ReadInt32(r, 24); int id = (ushort)Marshal.ReadInt16(r, 40); int fonte;
    if (a == unchecked((int)0xCA11C036)) { fonte = 0; if (id == 42 && Marshal.ReadInt16(r, 86) >= 12) { IntPtr u = Marshal.ReadIntPtr(r, 96); if ((Marshal.ReadInt32(u, 8) & 1) != 0) return; } }
    else if (a == 0x783ACA0A) fonte = 1; else fonte = 2;
    long k = (long)pid * 4L + (long)fonte; lock (trava) { Fila f; if (!filas.TryGetValue(k, out f)) { f = new Fila(); filas[k] = f; } if (f.t.Count < 20000) f.t.Add(t); } } catch { } }
  // quadros do programa que está na frente desde a última leitura: "pid;fonte;t1,t2..." (tempos entre quadros em centésimos de ms)
  static Dictionary<long, long> ultimo = new Dictionary<long, long>();
  public static string Ler() {
    uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); StringBuilder sb = new StringBuilder();
    lock (trava) {
      int melhor = -1; for (int f = 0; f < 3 && melhor < 0; f++) { Fila x; if (filas.TryGetValue((long)pid * 4L + (long)f, out x) && x.t.Count > 2) melhor = f; }
      sb.Append(pid).Append(';').Append(melhor).Append(';');
      if (melhor >= 0) { long k = (long)pid * 4L + (long)melhor; List<long> t = filas[k].t; t.Sort(); long ant; if (!ultimo.TryGetValue(k, out ant)) ant = 0; bool pri = true;
        foreach (long v in t) { if (ant > 0 && v > ant && v - ant < 20000000) { if (!pri) sb.Append(','); sb.Append((v - ant) / 100); pri = false; } ant = v; } ultimo[k] = ant; }
      filas.Clear(); }
    return sb.ToString(); }
  public static void Parar() { ControlTraceW(0, NOME, Props(), 1); if (leitura != 0 && leitura != ulong.MaxValue) CloseTrace(leitura); leitura = 0; }
}
'@
$e = [XpcFps]::Iniciar()
if ($e -ne 0) { Manda @{ erro = [int]$e }; return }
$nomes = @{}
try {
    while (Continua) {
        Start-Sleep -Milliseconds 1000
        $p = [XpcFps]::Ler() -split ';'
        $id = [int]$p[0]
        if (-not $nomes[$id]) { $nomes[$id] = [string](Get-Process -Id $id -ErrorAction SilentlyContinue).ProcessName }
        Manda @{ pid = $id; nome = $nomes[$id]; fonte = [int]$p[1]; q = [string]$p[2] }
    }
} finally { [XpcFps]::Parar() }
`;

// Programas comuns que também desenham na tela, mas não são jogos
const NAO_JOGO = /^(|idle|dwm|explorer|searchhost|startmenuexperiencehost|shellexperiencehost|textinputhost|applicationframehost|systemsettings|lockapp|chrome|msedge|msedgewebview2|firefox|opera|brave|vivaldi|discord|telegram|whatsapp.*|spotify|steam|steamwebhelper|epicgameslauncher|riotclientux|eadesktop|obs64|obs32|code|electron|xpc booster|xpc-booster.*|taskmgr|notepad|windowsterminal|powershell|vlc|mpc-hc64|capcut|resolve|adobe.*|afterfx|photoshop|premiere.*|teams|ms-teams|slack|zoom|winword|excel|powerpnt|outlook|olk)$/i;

/** Estatística de uma lista de tempos entre quadros (ms): média e 1% pior */
function estatistica(tempos) {
  if (!tempos.length) return { media: 0, baixo: 0 };
  const total = tempos.reduce((s, x) => s + x, 0);
  const ord = [...tempos].sort((a, b) => b - a);
  const n = Math.max(1, Math.ceil(ord.length * 0.01));
  const pior = ord.slice(0, n).reduce((s, x) => s + x, 0) / n;
  return { media: Math.round((tempos.length * 1000) / total), baixo: Math.round(1000 / pior) };
}

function ler() { try { const d = JSON.parse(fs.readFileSync(ARQ, 'utf8')); return Array.isArray(d) ? d : []; } catch (_) { return []; } }
function gravar(l) { try { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ, JSON.stringify(l.slice(-200))); } catch (_) {} }
function apagar(id) { gravar(id ? ler().filter((s) => s.id !== id) : []); return true; }

/** Compara a primeira partida guardada de cada jogo com a última */
function comparar(lista) {
  const m = new Map();
  for (const s of lista) { if (!m.has(s.jogo)) m.set(s.jogo, []); m.get(s.jogo).push(s); }
  return [...m.entries()].map(([jogo, l]) => {
    const a = l[0], d = l[l.length - 1];
    return { jogo, partidas: l.length, antes: a, depois: d, ganho: l.length > 1 && a.media ? Math.round(((d.media - a.media) / a.media) * 100) : null };
  }).sort((x, y) => (x.depois.quando < y.depois.quando ? 1 : -1));
}

const MIN_SEGUNDOS = 60;
let atual = null, sessao = null, contexto = () => ({});
function fecharSessao() {
  const s = sessao; sessao = null;
  if (!s || s.segundos < MIN_SEGUNDOS) return null;
  // ignora os 10 primeiros segundos (carregamento)
  const e = estatistica(s.tempos);
  if (e.media < 5) return null;
  const reg = { id: `${s.inicio}`, jogo: s.nome, quando: new Date(s.inicio).toISOString(), segundos: s.segundos, media: e.media, baixo: e.baixo, ...contexto() };
  gravar([...ler(), reg]);
  return reg;
}

/** aoQuadro({ nome, fps, media, baixo } | null) a cada segundo; aoSessao(registro) quando uma partida termina */
function iniciar({ aoQuadro, aoSessao, aoErro, ctx }) {
  if (atual) return;
  if (ctx) contexto = ctx;
  let fora = 0;
  const este = continuo(PS, {
    aoDado(d) {
      if (d.erro) { if (aoErro) aoErro(d.erro); return; }
      const t = d.q ? String(d.q).split(',').map((x) => Number(x) / 100).filter((x) => x > 0) : [];
      const jogo = !NAO_JOGO.test(d.nome || '') && t.length >= 5;
      if (!jogo) {
        fora++;
        if (fora >= 2 && aoQuadro) aoQuadro(null);
        if (sessao && fora >= 45) { const r = fecharSessao(); if (r && aoSessao) aoSessao(r); }
        return;
      }
      fora = 0;
      if (sessao && sessao.pid !== d.pid) { const r = fecharSessao(); if (r && aoSessao) aoSessao(r); }
      if (!sessao) sessao = { pid: d.pid, nome: d.nome, inicio: Date.now(), segundos: 0, tempos: [], janela: [] };
      sessao.segundos++;
      if (sessao.segundos > 10 && sessao.tempos.length < 2000000) for (const x of t) sessao.tempos.push(x);
      sessao.janela.push(t); if (sessao.janela.length > 60) sessao.janela.shift();
      const e = estatistica(sessao.janela.flat());
      if (aoQuadro) aoQuadro({ nome: d.nome, fps: estatistica(t).media, media: e.media, baixo: e.baixo });
    },
    aoFim(f) {
      if (atual === este) atual = null;
      const r = fecharSessao(); if (r && aoSessao) aoSessao(r);
      if (!f.parado && f.erros && aoErro) aoErro(f.erros);
    },
  });
  atual = este;
}
function parar() { if (atual) { const a = atual; atual = null; const r = fecharSessao(); a.parar(); return r; } return null; }
const ligado = () => !!atual;

module.exports = { iniciar, parar, ligado, estatistica, comparar, ler, apagar, NAO_JOGO, PS };
