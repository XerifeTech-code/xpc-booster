// TESTE REAL (precisa de administrador): cria um modo extra na ficha do monitor e depois volta tudo ao original.
// Uso: node test/test-overclock-real.js <hz> <arquivo-de-log>
const fs = require('fs');
const t = require('../src/tela');
const { rodar } = require('../src/powershell');
const alvo = Number(process.argv[2] || 85);
const log = process.argv[3] || 'overclock-teste.log';
const L = (x) => { fs.appendFileSync(log, x + '\n'); console.log(x); };

const lerOverride = async (en) => (await rodar(String.raw`
$dp = "HKLM:\SYSTEM\CurrentControlSet\Enum\$($Entrada.e)\Device Parameters\EDID_OVERRIDE"
$v = (Get-ItemProperty -LiteralPath $dp -ErrorAction SilentlyContinue).'0'
Fim @{ h = if ($v) { ([BitConverter]::ToString([byte[]]$v)) -replace '-', '' } else { '' } }`, { entrada: { e: en } })).resultado.h;

(async () => {
  fs.writeFileSync(log, `teste ${new Date().toISOString()} alvo ${alvo} Hz\n`);
  const tela0 = fs.existsSync(t.ARQ_TELA) ? fs.readFileSync(t.ARQ_TELA, 'utf8') : null;
  const m = (await t.info()).monitores.find((x) => x.principal);
  L(`monitor ${m.nome} ${m.enum} agora ${m.hz} Hz taxas ${m.taxas}`);
  const antes = await lerOverride(m.enum);
  const r = await t.criarModo(m, alvo, (p) => L('  ' + p));
  L(`criarModo: ok=${r.ok} taxas=${r.taxas} erro=${r.erro || ''} info=${JSON.stringify(r.info || {})}`);
  if (r.ok && r.taxas.some((x) => Math.abs(x - alvo) <= 1)) {
    const hz = r.taxas.find((x) => Math.abs(x - alvo) <= 1);
    L('mudar para ' + hz + ' em ' + r.dispositivo + ': ' + JSON.stringify(await t.mudarHz(r.dispositivo, hz, false)));
    await new Promise((s) => setTimeout(s, 4000));
  }
  const v = await t.reverterModo(m, (p) => L('  ' + p));
  L(`reverter: ok=${v.ok} taxas=${v.taxas}`);
  L('volta ' + m.hz + ' em ' + v.dispositivo + ': ' + JSON.stringify(await t.mudarHz(v.dispositivo || m.dispositivo, m.hz, true)));
  const depois = await lerOverride(m.enum);
  L(`override igual ao de antes: ${antes === depois}`);
  // não deixa rastro do teste no estado do app
  if (tela0 === null) { try { fs.unlinkSync(t.ARQ_TELA); } catch (_) {} } else fs.writeFileSync(t.ARQ_TELA, tela0);
  const fim = (await t.info()).monitores.find((x) => x.principal);
  L(`final: ${fim.hz} Hz taxas ${fim.taxas}`);
  L('FIM');
})().catch((e) => { L('ERRO ' + e.stack); });
