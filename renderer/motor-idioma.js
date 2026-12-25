// Tradutor da interface (usado pela tela e pelo processo principal). O programa é escrito em português;
// o dicionário leva do texto em português para o idioma escolhido. Textos com partes variáveis usam {0}, {1}...
(function (raiz) {
  function criar(dic) {
    const exatos = new Map(), modelos = [], cache = new Map();
    for (const [k, v] of Object.entries(dic || {})) {
      if (!/\{\d+\}/.test(k)) { exatos.set(k, v); continue; }
      const ordem = [], letras = k.replace(/\{\d+\}/g, '').replace(/[^\p{L}]/gu, '').length;
      const re = k.split(/(\{\d+\})/).map((p) => { const m = /^\{(\d+)\}$/.exec(p); if (m) { ordem.push(m[1]); return '([\\s\\S]*?)'; } return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
      modelos.push({ re: new RegExp('^' + re + '$'), v, ordem, peso: k.replace(/\{\d+\}/g, '').length, solto: letras < 5 || (k.startsWith('{0}') && letras < 10) });
    }
    modelos.sort((a, b) => b.peso - a.peso);
    function nucleo(t, fundo) {
      if (exatos.has(t)) return exatos.get(t);
      if (fundo > 2) return null;
      for (const m of modelos) {
        const r = m.re.exec(t);
        if (!r) continue;
        if (m.solto && !r.slice(1).every((x) => /\d/.test(x) && x.length < 24)) continue;   // padrão curto ("{0} de {1}") só vale para números
        const val = {};
        m.ordem.forEach((n, i) => { val[n] = traduzir(r[i + 1], fundo + 1); });
        return m.v.replace(/\{(\d+)\}/g, (_x, n) => (n in val ? val[n] : ''));
      }
      return null;
    }
    function traduzir(texto, fundo = 0) {
      if (texto === null || texto === undefined) return texto;
      const t = String(texto);
      if (!exatos.size || !/\p{L}{2}/u.test(t) || t.length > 3000) return t;
      if (cache.has(t)) return cache.get(t);
      const [, ini, meio, fim] = /^(\s*)([\s\S]*?)(\s*)$/.exec(t);
      const liso = meio.replace(/\s+/g, ' ');
      const m = /^([^\p{L}\p{N}"'({]+)([\s\S]+)$/u.exec(liso);   // emoji ou marcador do começo
      let r = exatos.has(liso) ? exatos.get(liso) : m && exatos.has(m[2]) ? m[1] + exatos.get(m[2]) : null;
      if (r === null && m) { const x = nucleo(m[2], fundo); if (x !== null) r = m[1] + x; }
      if (r === null) r = nucleo(liso, fundo);
      if (r === null && fundo < 2) {   // partes separadas por • · — são traduzidas uma a uma
        const partes = liso.split(/( [•·—|] )/);
        if (partes.length > 1) r = partes.map((p, i) => (i % 2 ? p : traduzir(p, fundo + 1))).join('');
      }
      const saida = r === null ? t : ini + r + fim;
      if (cache.size > 5000) cache.clear();
      cache.set(t, saida);
      return saida;
    }
    const html = (h) => String(h).replace(/>([^<]+)</g, (_m, t) => '>' + traduzir(t) + '<');
    return { t: (x) => traduzir(x), html, vazio: !exatos.size };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { criar };
  else raiz.XpcIdioma = { criar };
})(typeof globalThis !== 'undefined' ? globalThis : this);
