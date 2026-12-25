// Mapa do disco: mede as pastas de um disco inteiro e devolve uma árvore só com o que pesa.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { rodar } = require('./powershell');

const PS = String.raw`
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Threading.Tasks;
public class XpcNo { public string n; public long b; public bool arq; public List<XpcNo> f; }
public static class XpcMapa {
  [StructLayout(LayoutKind.Sequential, Pack = 4, CharSet = CharSet.Unicode)] struct FD { public uint attr; public long c, a, w; public uint hi, lo, r0, r1; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string nome; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)] public string alt; }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr FindFirstFileExW(string n, int nivel, out FD d, int op, IntPtr f, int fl);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool FindNextFileW(IntPtr h, out FD d);
  [DllImport("kernel32.dll")] static extern bool FindClose(IntPtr h);
  public static long Arquivos;
  static readonly IntPtr RUIM = new IntPtr(-1);
  public static XpcNo Medir(string dir, string nome, int prof) {
    XpcNo no = new XpcNo(); no.n = nome; no.f = new List<XpcNo>(); if (prof > 150) return no; FD d; List<string> subs = new List<string>(); List<XpcNo> arqs = new List<XpcNo>();
    IntPtr h = FindFirstFileExW(@"\\?\" + dir.TrimEnd('\\') + @"\*", 1, out d, 0, IntPtr.Zero, 2); if (h == RUIM) return no;
    try { do {
      if (d.nome == "." || d.nome == "..") continue;
      if ((d.attr & 0x10) != 0) { if ((d.attr & 0x400) == 0) subs.Add(d.nome); }
      else { if ((d.attr & 0x400) != 0 && (d.attr & 0x1000) != 0) continue; long t = ((long)d.hi << 32) | (long)d.lo; no.b += t; Interlocked.Increment(ref Arquivos); if (prof <= 7 && t > 52428800) { XpcNo a = new XpcNo(); a.n = d.nome; a.b = t; a.arq = true; arqs.Add(a); } }
    } while (FindNextFileW(h, out d)); } finally { FindClose(h); }
    XpcNo[] r = new XpcNo[subs.Count];
    if (prof <= 2) Parallel.For(0, subs.Count, delegate(int i) { r[i] = Medir(dir.TrimEnd('\\') + "\\" + subs[i], subs[i], prof + 1); });
    else for (int i = 0; i < subs.Count; i++) r[i] = Medir(dir + "\\" + subs[i], subs[i], prof + 1);
    foreach (XpcNo x in r) { if (x == null) continue; no.b += x.b; no.f.Add(x); }
    no.f.AddRange(arqs);
    if (prof > 7) no.f = null;
    return no; }
  static void Esc(StringBuilder s, string t) { s.Append('"'); foreach (char c in t) { if (c == '"' || c == '\\') s.Append('\\').Append(c); else if (c < 32 || (c >= 0xD800 && c <= 0xDFFF)) s.Append('?'); else s.Append(c); } s.Append('"'); }
  static void Json(StringBuilder s, XpcNo n, long min) {
    s.Append("{\"n\":"); Esc(s, n.n); s.Append(",\"b\":").Append(n.b); if (n.arq) s.Append(",\"a\":1");
    if (n.f != null && n.f.Count > 0) { n.f.Sort(delegate(XpcNo x, XpcNo y) { return y.b.CompareTo(x.b); }); int k = 0; s.Append(",\"f\":["); foreach (XpcNo x in n.f) { if (x.b < min || k >= 40) break; if (k > 0) s.Append(','); Json(s, x, min); k++; } s.Append(']'); }
    s.Append('}'); }
  public static void Salvar(string raiz, string saida) { Arquivos = 0; XpcNo n = Medir(raiz, raiz, 0); StringBuilder s = new StringBuilder(); Json(s, n, Math.Max(10485760, n.b / 2000)); File.WriteAllText(saida, s.ToString(), new UTF8Encoding(false)); }
}
'@
$ps = [PowerShell]::Create().AddScript({ param($r, $s) [XpcMapa]::Salvar($r, $s) }).AddArgument($Entrada.raiz).AddArgument($Entrada.saida)
$h = $ps.BeginInvoke()
while (-not $h.IsCompleted) { Start-Sleep -Milliseconds 700; Prog "Medindo o disco: $([XpcMapa]::Arquivos.ToString('N0')) arquivos..." }
$erro = $null; try { $ps.EndInvoke($h) } catch { $erro = $_.Exception.Message }
Fim @{ ok = (Test-Path -LiteralPath $Entrada.saida); arquivos = [XpcMapa]::Arquivos; erro = $erro }
`;

async function medir(letra, aoProgresso) {
  const l = String(letra || 'C').replace(/[^A-Za-z]/g, '').slice(0, 1).toUpperCase();
  if (!l) return { ok: false, erro: 'Disco inválido.' };
  const saida = path.join(os.tmpdir(), `xpc-mapa-${Date.now()}.json`);
  const r = await rodar(PS, { entrada: { raiz: `${l}:\\`, saida }, aoProgresso, tempoMax: 20 * 60 * 1000 });
  try {
    const arvore = JSON.parse(fs.readFileSync(saida, 'utf8'));
    return { ok: true, arvore, arquivos: (r.resultado && r.resultado.arquivos) || 0 };
  } catch (_) { return { ok: false, erro: (r.resultado && r.resultado.erro) || r.erros || 'Não consegui medir este disco.' }; }
  finally { try { fs.unlinkSync(saida); } catch (_) {} }
}

module.exports = { medir, PS };
