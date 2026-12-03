// Tela: monitores, troca de taxa (Hz), overclock por EDID com volta automática, e cor (temperatura/brilho/contraste).
const fs = require('fs');
const path = require('path');
const { rodar, PASTA_DADOS } = require('./powershell');
const edid = require('./edid');

const ARQ_TELA = path.join(PASTA_DADOS, 'tela.json');

// Funções nativas do Windows usadas pelos scripts (modo de vídeo e gamma)
const NATIVO = String.raw`
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class XTela {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmFormName;
    public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
  }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
  public struct DISPLAY_DEVICE {
    public int cb;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string DeviceName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string DeviceString;
    public int StateFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string DeviceID;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=128)] public string DeviceKey;
  }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool EnumDisplaySettingsW(string dev, int mode, ref DEVMODE dm);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int ChangeDisplaySettingsExW(string dev, ref DEVMODE dm, IntPtr hwnd, uint flags, IntPtr p);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool EnumDisplayDevicesW(string dev, uint i, ref DISPLAY_DEVICE dd, uint flags);
  [DllImport("gdi32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr CreateDCW(string drv, string dev, string o, IntPtr dm);
  [DllImport("gdi32.dll")] public static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] public static extern bool SetDeviceGammaRamp(IntPtr dc, ushort[] ramp);

  public static DEVMODE Novo() { var d = new DEVMODE(); d.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE)); return d; }
  public static DEVMODE Atual(string dev) { var d = Novo(); EnumDisplaySettingsW(dev, -1, ref d); return d; }
  public static int[] Taxas(string dev, int w, int h) {
    var l = new List<int>(); var d = Novo(); int i = 0;
    while (EnumDisplaySettingsW(dev, i++, ref d)) { if (d.dmPelsWidth == w && d.dmPelsHeight == h && d.dmBitsPerPel == 32 && !l.Contains(d.dmDisplayFrequency)) l.Add(d.dmDisplayFrequency); }
    l.Sort(); return l.ToArray();
  }
  public static int Mudar(string dev, int hz, bool salvar) {
    var d = Atual(dev); d.dmDisplayFrequency = hz; d.dmFields = 0x80000 | 0x100000 | 0x400000;
    int t = ChangeDisplaySettingsExW(dev, ref d, IntPtr.Zero, 2, IntPtr.Zero);
    if (t != 0) return t;
    return ChangeDisplaySettingsExW(dev, ref d, IntPtr.Zero, salvar ? 1u : 0u, IntPtr.Zero);
  }
  public static List<string[]> Monitores() {
    var r = new List<string[]>();
    for (uint a = 0; a < 16; a++) {
      var ad = new DISPLAY_DEVICE(); ad.cb = Marshal.SizeOf(ad);
      if (!EnumDisplayDevicesW(null, a, ref ad, 0)) break;
      if ((ad.StateFlags & 1) == 0) continue;            // só saídas ligadas à área de trabalho
      var mo = new DISPLAY_DEVICE(); mo.cb = Marshal.SizeOf(mo);
      if (!EnumDisplayDevicesW(ad.DeviceName, 0, ref mo, 1)) continue;   // 1 = nome da interface (tem o ID do monitor)
      r.Add(new string[] { ad.DeviceName, ad.DeviceString, ad.DeviceID, mo.DeviceString, mo.DeviceID, ((ad.StateFlags & 4) != 0) ? "1" : "0" });
    }
    return r;
  }
  public static bool Gamma(string dev, ushort[] ramp) { IntPtr dc = CreateDCW("DISPLAY", dev, null, IntPtr.Zero); if (dc == IntPtr.Zero) return false; bool ok = SetDeviceGammaRamp(dc, ramp); DeleteDC(dc); return ok; }
}
'@
function Caminho-Enum([string]$interface) {
    # \\?\DISPLAY#CMN15E6#5&21c71fe&0&UID256#{guid}  ->  DISPLAY\CMN15E6\5&21c71fe&0&UID256
    $p = $interface -replace '^\\\\\?\\', '' -replace '#\{[^}]+\}$', ''
    return ($p -replace '#', '\')
}
function Ler-Bin($chave, $nome) { $v = (Get-ItemProperty -LiteralPath $chave -Name $nome -ErrorAction SilentlyContinue).$nome; if ($v) { ([BitConverter]::ToString([byte[]]$v)) -replace '-', '' } else { $null } }
function Bytes([string]$h) { [byte[]]($h -split '(..)' | Where-Object { $_ } | ForEach-Object { [Convert]::ToByte($_, 16) }) }
function Reiniciar-Placa([string]$pciId) {
    $alvo = Get-PnpDevice -Class Display -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like ($pciId + '*') -and $_.Status -eq 'OK' }
    if (-not $alvo) { $alvo = Get-PnpDevice -Class Display -Status OK -ErrorAction SilentlyContinue }
    foreach ($g in $alvo) { & pnputil.exe /restart-device "$($g.InstanceId)" | Out-Null }
    Start-Sleep -Seconds 3
}
# Espera a tela voltar depois de reiniciar a placa (até 40 s): modo atual válido e lista de taxas estável
# Depois de reiniciar a placa o Windows pode dar outro nome à saída (\\.\DISPLAY1 -> \\.\DISPLAY2): reencontra pelo monitor.
function Esperar-Tela([string]$enum, [string]$devAntigo) {
    $ant = ''; $iguais = 0; $dev = $devAntigo
    for ($i = 0; $i -lt 40; $i++) {
        $achado = $null
        foreach ($m in [XTela]::Monitores()) { if ((Caminho-Enum $m[4]) -eq $enum) { $achado = $m[0]; break } }
        if ($achado) {
            $dev = $achado
            $d = [XTela]::Atual($dev)
            if ($d.dmPelsWidth -gt 0) {
                $tx = ([XTela]::Taxas($dev, $d.dmPelsWidth, $d.dmPelsHeight)) -join ','
                if ($tx -and $tx -eq $ant) { $iguais++; if ($iguais -ge 2) { return $dev } } else { $iguais = 0 }
                $ant = $tx
            }
        }
        Start-Sleep -Seconds 1
    }
    return $dev
}
`;

const PS_INFO = NATIVO + String.raw`
$l = New-Object System.Collections.ArrayList
foreach ($m in [XTela]::Monitores()) {
    $d = [XTela]::Atual($m[0])
    $enum = Caminho-Enum $m[4]
    $dp = "HKLM:\SYSTEM\CurrentControlSet\Enum\$enum\Device Parameters"
    [void]$l.Add(@{
        dispositivo = $m[0]; placa = $m[1]; placaId = $m[2]; nome = $m[3]; enum = $enum; principal = ($m[5] -eq '1')
        largura = $d.dmPelsWidth; altura = $d.dmPelsHeight; hz = $d.dmDisplayFrequency
        taxas = @([XTela]::Taxas($m[0], $d.dmPelsWidth, $d.dmPelsHeight))
        edid = (Ler-Bin $dp 'EDID')
        override = @((Ler-Bin "$dp\EDID_OVERRIDE" '0'), (Ler-Bin "$dp\EDID_OVERRIDE" '1'))
        temOverride = (Test-Path -LiteralPath "$dp\EDID_OVERRIDE")
    })
}
Fim @{ monitores = @($l) }
`;

// Troca a taxa (sem salvar = teste; salvar = fica após reiniciar)
const PS_MUDAR = NATIVO + String.raw`
$r = -1
for ($i = 0; $i -lt 10; $i++) {
    $r = [XTela]::Mudar($Entrada.dispositivo, [int]$Entrada.hz, [bool]$Entrada.salvar)
    if ($r -eq 0) { break }
    Start-Sleep -Seconds 1
}
$d = [XTela]::Atual($Entrada.dispositivo)
Fim @{ ok = ($r -eq 0); codigo = $r; hz = $d.dmDisplayFrequency }
`;

// Grava (ou apaga) o EDID_OVERRIDE e reinicia a placa de vídeo para o driver ler a ficha nova
const PS_OVERRIDE = NATIVO + String.raw`
$dp = "HKLM:\SYSTEM\CurrentControlSet\Enum\$($Entrada.enum)\Device Parameters\EDID_OVERRIDE"
try {
    if ($Entrada.blocos -and @($Entrada.blocos).Count) {
        if (-not (Test-Path -LiteralPath $dp)) { New-Item -Path $dp -Force | Out-Null }
        Remove-ItemProperty -LiteralPath $dp -Name '1', '2', '3' -ErrorAction SilentlyContinue
        $i = 0
        foreach ($h in @($Entrada.blocos)) { if ($h) { New-ItemProperty -LiteralPath $dp -Name ([string]$i) -Value (Bytes $h) -PropertyType Binary -Force | Out-Null }; $i++ }
    } else {
        Remove-Item -LiteralPath $dp -Recurse -Force -ErrorAction SilentlyContinue
    }
    Prog 'Reiniciando a placa de vídeo (a tela vai piscar)...'
    Reiniciar-Placa $Entrada.placaId
    Prog 'Esperando a tela voltar...'
    $dev = Esperar-Tela $Entrada.enum $Entrada.dispositivo
    $d = [XTela]::Atual($dev)
    Fim @{ ok = $true; dispositivo = $dev; taxas = @([XTela]::Taxas($dev, $d.dmPelsWidth, $d.dmPelsHeight)); hz = $d.dmDisplayFrequency }
} catch { Fim @{ ok = $false; erro = $_.Exception.Message } }
`;

// Cor: rampa de gamma (temperatura, brilho, contraste) em todos os monitores
const PS_COR_CORPO = String.raw`
function Kelvin-RGB([double]$k) {
    $t = $k / 100
    if ($t -le 66) { $r = 255 } else { $r = 329.698727446 * [math]::Pow($t - 60, -0.1332047592) }
    if ($t -le 66) { $g = 99.4708025861 * [math]::Log($t) - 161.1195681661 } else { $g = 288.1221695283 * [math]::Pow($t - 60, -0.0755148492) }
    if ($t -ge 66) { $b = 255 } elseif ($t -le 19) { $b = 0 } else { $b = 138.5177312231 * [math]::Log($t - 10) - 305.0447927307 }
    $n = { param($x) [math]::Max(0, [math]::Min(255, $x)) / 255 }
    # normaliza para 6500K = branco puro
    return @((& $n $r), (& $n $g), (& $n $b))
}
function Aplicar-Cor($k, $brilho, $contraste) {
    $m = Kelvin-RGB $k; $ref = Kelvin-RGB 6500
    $mult = @(($m[0] / $ref[0]), ($m[1] / $ref[1]), ($m[2] / $ref[2]))
    $mx = ($mult | Measure-Object -Maximum).Maximum; $mult = $mult | ForEach-Object { $_ / $mx }
    $ramp = New-Object 'UInt16[]' 768
    for ($c = 0; $c -lt 3; $c++) {
        for ($i = 0; $i -lt 256; $i++) {
            $x = $i / 255
            if ($contraste -gt 0) { $s = $x - 0.5; $x = 0.5 + $s * (1 + $contraste) - 4 * $contraste * $s * $s * $s; $x = [math]::Max(0, [math]::Min(1, $x)) }
            $v = $x * $mult[$c] * $brilho
            $ramp[$c * 256 + $i] = [uint16]([math]::Max(0, [math]::Min(65535, [math]::Round($v * 65535))))
        }
    }
    $ok = $true
    foreach ($mo in [XTela]::Monitores()) { if (-not [XTela]::Gamma($mo[0], $ramp)) { $ok = $false } }
    return $ok
}
`;

const PS_COR = NATIVO + PS_COR_CORPO + String.raw`
$icm = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ICM'
if (-not (Test-Path $icm)) { New-Item $icm -Force | Out-Null }
New-ItemProperty $icm -Name GdiIcmGammaRange -Value 256 -PropertyType DWord -Force | Out-Null
$ok = Aplicar-Cor ([double]$Entrada.k) ([double]$Entrada.brilho) ([double]$Entrada.contraste)
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$arq = Join-Path $Entrada.pasta 'cor-ao-ligar.ps1'
if ($Entrada.aoLigar -and -not $Entrada.padrao) {
    $txt = $Entrada.nativo + $Entrada.corpo + "Start-Sleep -Seconds 8; [void](Aplicar-Cor $($Entrada.k) $($Entrada.brilho) $($Entrada.contraste))"
    [IO.File]::WriteAllText($arq, $txt, (New-Object Text.UTF8Encoding $true))
    New-ItemProperty $run -Name 'XPC Booster Cor' -Value ("powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File " + [char]34 + $arq + [char]34) -PropertyType String -Force | Out-Null
} else {
    Remove-ItemProperty $run -Name 'XPC Booster Cor' -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $arq -Force -ErrorAction SilentlyContinue
}
Fim @{ ok = $ok }
`;

// ───────── estado salvo (o que existia antes do XPC mexer)
function lerEstado() { try { return JSON.parse(fs.readFileSync(ARQ_TELA, 'utf8')); } catch (_) { return {}; } }
function salvarEstado(e) { fs.mkdirSync(PASTA_DADOS, { recursive: true }); fs.writeFileSync(ARQ_TELA, JSON.stringify(e, null, 2)); }

async function info() {
  const r = await rodar(PS_INFO, { tempoMax: 60000 });
  if (!r.ok) return { ok: false, erro: r.erros || 'Não consegui ler os monitores.', monitores: [] };
  const est = lerEstado();
  const lista = [].concat(r.resultado.monitores || []).map((m) => {
    const base = est[m.enum] && est[m.enum].base;
    const b = base || m.edid;
    let nativo = null, nomeEdid = null;
    try { const bb = edid.hexParaBytes(b); const t = edid.lerDTD(bb, 54); if (t) nativo = Math.round(t.hz); nomeEdid = edid.nome(bb); } catch (_) {}
    return {
      dispositivo: m.dispositivo, placa: m.placa, placaId: m.placaId, nome: nomeEdid || m.nome, enum: m.enum, principal: m.principal,
      largura: m.largura, altura: m.altura, hz: m.hz, taxas: [].concat(m.taxas || []), nativo,
      overclockXPC: !!(est[m.enum] && est[m.enum].ativo), temOverride: !!m.temOverride, temEdid: !!m.edid,
    };
  });
  return { ok: true, monitores: lista, _bruto: r.resultado.monitores };
}

async function mudarHz(dispositivo, hz, salvar) {
  const r = await rodar(PS_MUDAR, { entrada: { dispositivo, hz, salvar: !!salvar }, tempoMax: 30000 });
  return r.ok ? r.resultado : { ok: false, codigo: -1 };
}

function blocosDe(bytes) {
  const n = 1 + (bytes[126] || 0);
  const out = [];
  for (let i = 0; i < n && (i + 1) * 128 <= bytes.length; i++) out.push(edid.bytesParaHex(bytes.slice(i * 128, (i + 1) * 128)));
  return out;
}

// Cria o modo extra (override) para o monitor. Guarda o estado original na primeira vez.
async function criarModo(m, alvoHz, aoProgresso) {
  const r = await rodar(PS_INFO, { tempoMax: 60000 });
  const bruto = [].concat((r.resultado && r.resultado.monitores) || []).find((x) => x.enum === m.enum);
  if (!bruto || !bruto.edid) return { ok: false, erro: 'Não encontrei a ficha (EDID) deste monitor.' };
  const est = lerEstado();
  if (!est[m.enum]) {
    est[m.enum] = { base: bruto.edid, overrideAntes: bruto.temOverride ? [].concat(bruto.override).filter(Boolean) : null, hzAntes: m.hz, ativo: false };
    salvarEstado(est);
  }
  const montado = edid.comModoExtra(edid.hexParaBytes(est[m.enum].base), alvoHz);
  if (montado.erro) return { ok: false, erro: montado.erro };
  aoProgresso && aoProgresso(`Criando o modo de ${alvoHz} Hz...`);
  const w = await rodar(PS_OVERRIDE, { entrada: { enum: m.enum, placaId: m.placaId, dispositivo: m.dispositivo, blocos: blocosDe(montado.bytes) }, aoProgresso, tempoMax: 120000 });
  if (!w.ok || !w.resultado.ok) return { ok: false, erro: (w.resultado && w.resultado.erro) || w.erros || 'Falha ao gravar.' };
  est[m.enum].ativo = true; est[m.enum].ultimo = blocosDe(montado.bytes); salvarEstado(est);
  return { ok: true, dispositivo: w.resultado.dispositivo || m.dispositivo, taxas: [].concat(w.resultado.taxas || []), info: montado.info };
}

// Usuário aprovou o teste: a ficha nova vira a "confirmada"
function confirmarModo(m, hz) {
  const est = lerEstado();
  if (est[m.enum] && est[m.enum].ultimo) { est[m.enum].confirmado = { blocos: est[m.enum].ultimo, hz }; salvarEstado(est); }
}

// Teste reprovado (ou sem resposta): volta para a última ficha confirmada, ou para a original
async function reverterModo(m, aoProgresso) {
  const est = lerEstado();
  const e = est[m.enum];
  if (!e) return { ok: true };
  if (!e.confirmado) return restaurarOverride(m, aoProgresso);
  aoProgresso && aoProgresso('Voltando para a última taxa aprovada...');
  const w = await rodar(PS_OVERRIDE, { entrada: { enum: m.enum, placaId: m.placaId, dispositivo: m.dispositivo, blocos: e.confirmado.blocos }, aoProgresso, tempoMax: 120000 });
  return { ok: !!(w.ok && w.resultado.ok), dispositivo: (w.resultado && w.resultado.dispositivo) || m.dispositivo, taxas: [].concat((w.resultado && w.resultado.taxas) || []), hzAntes: e.confirmado.hz };
}

// Volta a ficha do monitor como era antes do XPC Booster
async function restaurarOverride(m, aoProgresso) {
  const est = lerEstado();
  const e = est[m.enum];
  if (!e) return { ok: true, taxas: m.taxas };
  aoProgresso && aoProgresso('Voltando a tela ao original...');
  const w = await rodar(PS_OVERRIDE, { entrada: { enum: m.enum, placaId: m.placaId, dispositivo: m.dispositivo, blocos: e.overrideAntes || [] }, aoProgresso, tempoMax: 120000 });
  delete est[m.enum]; salvarEstado(est);
  return { ok: !!(w.ok && w.resultado.ok), dispositivo: (w.resultado && w.resultado.dispositivo) || m.dispositivo, taxas: [].concat((w.resultado && w.resultado.taxas) || []), hzAntes: e.hzAntes };
}

async function cor({ k, brilho, contraste, aoLigar, padrao }) {
  const r = await rodar(PS_COR, {
    entrada: { k, brilho, contraste, aoLigar: !!aoLigar, padrao: !!padrao, pasta: PASTA_DADOS, nativo: NATIVO, corpo: PS_COR_CORPO },
    tempoMax: 60000,
  });
  return { ok: !!(r.ok && r.resultado.ok) };
}

module.exports = { info, mudarHz, criarModo, confirmarModo, reverterModo, restaurarOverride, cor, lerEstado, PS_INFO, PS_MUDAR, PS_OVERRIDE, PS_COR, ARQ_TELA };
