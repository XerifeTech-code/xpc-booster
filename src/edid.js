// Leitura e montagem de EDID (ficha técnica do monitor) para criar modos de taxa de atualização extras.
// Lógica pura (sem Windows), testável com node.

const hexParaBytes = (h) => Uint8Array.from((String(h).match(/../g) || []).map((x) => parseInt(x, 16)));
const bytesParaHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0').toUpperCase()).join('');

function lerDTD(b, o) {
  const pc = b[o] | (b[o + 1] << 8);              // em 10 kHz
  if (!pc) return null;
  const ha = b[o + 2] | ((b[o + 4] >> 4) << 8);
  const hb = b[o + 3] | ((b[o + 4] & 0xF) << 8);
  const va = b[o + 5] | ((b[o + 7] >> 4) << 8);
  const vb = b[o + 6] | ((b[o + 7] & 0xF) << 8);
  const hfp = b[o + 8] | (((b[o + 11] >> 6) & 3) << 8);
  const hsw = b[o + 9] | (((b[o + 11] >> 4) & 3) << 8);
  const vfp = (b[o + 10] >> 4) | (((b[o + 11] >> 2) & 3) << 4);
  const vsw = (b[o + 10] & 0xF) | ((b[o + 11] & 3) << 4);
  const hz = (pc * 10000) / ((ha + hb) * (va + vb));
  return { pc, ha, hb, va, vb, hfp, hsw, vfp, vsw, hz, resto: Array.from(b.slice(o + 12, o + 18)) };
}

function escreverDTD(t) {
  const b = new Uint8Array(18);
  b[0] = t.pc & 0xFF; b[1] = (t.pc >> 8) & 0xFF;
  b[2] = t.ha & 0xFF; b[3] = t.hb & 0xFF; b[4] = ((t.ha >> 8) << 4) | ((t.hb >> 8) & 0xF);
  b[5] = t.va & 0xFF; b[6] = t.vb & 0xFF; b[7] = ((t.va >> 8) << 4) | ((t.vb >> 8) & 0xF);
  b[8] = t.hfp & 0xFF; b[9] = t.hsw & 0xFF;
  b[10] = ((t.vfp & 0xF) << 4) | (t.vsw & 0xF);
  b[11] = (((t.hfp >> 8) & 3) << 6) | (((t.hsw >> 8) & 3) << 4) | (((t.vfp >> 4) & 3) << 2) | ((t.vsw >> 4) & 3);
  t.resto.forEach((x, i) => { b[12 + i] = x; });   // tamanho físico e sinais iguais ao modo original
  return b;
}

function checksum(b, inicio = 0) {
  let s = 0;
  for (let i = inicio; i < inicio + 127; i++) s += b[i];
  b[inicio + 127] = (256 - (s % 256)) % 256;
}

function validar(b) {
  if (!b || b.length < 128) return 'ficha do monitor incompleta';
  const cab = [0, 255, 255, 255, 255, 255, 255, 0];
  if (cab.some((x, i) => b[i] !== x)) return 'ficha do monitor inválida';
  if (!lerDTD(b, 54)) return 'o monitor não informa o modo nativo';
  return null;
}

// Lista os modos (DTD) presentes no bloco principal
function modos(b) {
  return [54, 72, 90, 108].map((o) => lerDTD(b, o)).filter(Boolean).map((t) => ({ largura: t.ha, altura: t.va, hz: Math.round(t.hz * 100) / 100 }));
}

// Monta um EDID novo com o modo nativo + um modo extra em `alvoHz` (mesma resolução e mesmos intervalos do nativo).
// Devolve { bytes, info } ou { erro }.
function comModoExtra(original, alvoHz) {
  const erro = validar(original);
  if (erro) return { erro };
  const b = Uint8Array.from(original);
  const nat = lerDTD(b, 54);
  const total = (nat.ha + nat.hb) * (nat.va + nat.vb);
  const pc = Math.ceil((total * alvoHz) / 10000);   // arredonda para cima: o Windows mostra a taxa sem cair para alvo-1
  if (pc > 0xFFFF) return { erro: 'taxa alta demais para este monitor' };
  const novo = escreverDTD({ ...nat, pc });

  // escolhe onde colocar: texto/descritor livre, nunca o de limites (0xFD)
  const prefer = [0xFE, 0x10, 0xFF, 0xFC];
  let slot = null;
  for (const tag of prefer) {
    slot = [72, 90, 108].find((o) => b[o] === 0 && b[o + 1] === 0 && b[o + 3] === tag);
    if (slot) break;
  }
  if (!slot) {
    // sem descritor livre: troca o modo extra (DTD) de maior taxa, nunca o nativo
    const dtds = [72, 90, 108].filter((o) => lerDTD(b, o) && b[o + 3] !== 0xFD);
    if (!dtds.length) return { erro: 'sem espaço na ficha do monitor' };
    slot = dtds.sort((x, y) => lerDTD(b, y).hz - lerDTD(b, x).hz)[0];
  }
  b.set(novo, slot);

  // descritor de limites (se existir): amplia para aceitar a taxa nova
  const hKHz = Math.ceil((pc * 10000) / (nat.ha + nat.hb) / 1000);
  for (const o of [72, 90, 108]) {
    if (b[o] === 0 && b[o + 1] === 0 && b[o + 3] === 0xFD && b[o + 4] === 0) {
      b[o + 6] = Math.min(255, Math.max(b[o + 6], Math.ceil(alvoHz)));
      b[o + 8] = Math.min(255, Math.max(b[o + 8], hKHz));
      b[o + 9] = Math.min(255, Math.max(b[o + 9], Math.ceil(pc / 1000)));
    }
  }
  checksum(b, 0);
  const real = (pc * 10000) / total;
  return { bytes: b, info: { largura: nat.ha, altura: nat.va, hzNativo: nat.hz, hzReal: real, pixelClockMHz: pc / 100, slot } };
}

// Nome do monitor gravado na ficha (descritor 0xFC; se não houver, o primeiro texto 0xFE)
function nome(b) {
  let achado = null;
  for (const tag of [0xFC, 0xFE]) {
    for (const o of [54, 72, 90, 108]) {
      if (b[o] === 0 && b[o + 1] === 0 && b[o + 3] === tag) {
        const t = String.fromCharCode(...b.slice(o + 5, o + 18)).split('\n')[0].trim();
        if (t && !achado) achado = t;
      }
    }
    if (achado) return achado;
  }
  return null;
}

module.exports = { nome, hexParaBytes, bytesParaHex, lerDTD, escreverDTD, validar, modos, comModoExtra, checksum };
