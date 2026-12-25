// Ajustes sugeridos por jogo, conforme a placa de vídeo. São pontos de partida: a pessoa ajusta dentro do jogo.
const NIVEIS = [
  { n: 4, re: /(rtx\s*(5070|5080|5090|40[789]0|4070|3090|3080)|rx\s*(9070|7900|7800|6950|6900|6800))/i },
  { n: 3, re: /(rtx\s*(5050|5060|4060|4050|3070|3060|2080|2070)|rx\s*(9060|7700|7600|6750|6700|6650|6600|5700)|gtx\s*1080|arc.*(a7\d0|b5\d0))/i },
  { n: 2, re: /(rtx\s*(3050|2060|2050)|gtx\s*(1070|1060|16\d0|980|970)|rx\s*(6500|5600|5500|590|580|570|480|470|vega\s*(56|64))|arc.*(a5\d0|a3\d0))/i },
  { n: 1, re: /(gtx\s*\d+|gt\s*\d+|mx\s*\d+|rx\s*(6400|560|550|460)|radeon.*(780m|760m|890m|880m|680m|660m)|arc.*graphics)/i },
];
const NOME_NIVEL = ['Vídeo integrado', 'Entrada', 'Intermediária', 'Forte', 'Topo de linha'];

function nivelGpu(gpus) { return Math.max(0, ...[].concat(gpus || []).map((g) => (NIVEIS.find((x) => x.re.test(g)) || { n: 0 }).n)); }

// peso: 0 leve/competitivo, 1 médio, 2 pesado
const JOGOS = [
  [/counter-?strike|cs2/i, 0, 'Ligue "NVIDIA Reflex" ou "AMD Anti-Lag" e deixe as sombras no médio para enxergar os inimigos.'],
  [/valorant/i, 0, 'Deixe "Renderização em vários núcleos" ligada e a qualidade dos materiais no baixo.'],
  [/league of legends/i, 0, 'Desligue as sombras: é o que mais pesa nas lutas em equipe.'],
  [/dota/i, 0, 'Use Vulkan se tiver AMD e desligue "Sombras do mundo" se faltar FPS.'],
  [/rocket league/i, 0, 'Desligue "Profundidade de campo" e "Raios de luz".'],
  [/roblox/i, 0, 'Coloque a qualidade gráfica no manual, entre 3 e 6.'],
  [/minecraft/i, 0, 'Diminua a distância de renderização antes de qualquer outra coisa. Na versão Java, o mod Sodium ajuda muito.'],
  [/fortnite/i, 1, 'Use o "Modo Desempenho" em PC fraco. Malhas no baixo e distância de visão no médio.'],
  [/overwatch/i, 0, 'Deixe a escala de renderização em 100% e desligue os reflexos dinâmicos.'],
  [/apex/i, 1, 'Orçamento de textura conforme a memória da placa. Sombras no baixo.'],
  [/pubg/i, 1, 'Texturas no alto se a placa tiver 6 GB. Sombras, efeitos e folhagem no muito baixo.'],
  [/rainbow six|siege/i, 1, 'Use Vulkan se disponível e a oclusão de ambiente desligada.'],
  [/grand theft auto v|gta ?v|gta 5/i, 1, 'Grama no normal ou alto e MSAA desligado: são os que mais pesam.'],
  [/ea sports fc|fifa/i, 1, 'Limite os quadros na taxa da sua tela e deixe a qualidade da torcida no baixo.'],
  [/forza/i, 1, 'Desligue MSAA e use o ajuste dinâmico na taxa da sua tela.'],
  [/call of duty|warzone/i, 2, 'Deixe o cache de sombreadores terminar antes de jogar. Texturas conforme a memória da placa.'],
  [/battlefield/i, 2, 'Malha no médio, resto no baixo. Use DLSS, FSR ou XeSS no modo Qualidade.'],
  [/cyberpunk/i, 2, 'Ray tracing desligado até sobrar FPS. Reflexos em espaço de tela no baixo.'],
  [/red dead/i, 2, 'Qualidade da água e volumétricos no médio: são os que mais pesam.'],
  [/elden ring/i, 2, 'O jogo é limitado a 60 FPS. Grama e sombras no médio evitam quedas.'],
  [/witcher/i, 2, 'Desligue HairWorks e use a versão DirectX 11 em placas mais antigas.'],
  [/hogwarts/i, 2, 'Ray tracing desligado e texturas conforme a memória da placa.'],
  [/baldur/i, 1, 'Nas cidades quem pesa é o processador: diminua a qualidade das multidões.'],
  [/helldivers/i, 2, 'Volumétricos e sombras no médio. Escala de renderização em Qualidade.'],
  [/god of war|spider-?man|horizon|last of us/i, 2, 'Texturas conforme a memória da placa e DLSS, FSR ou XeSS no modo Qualidade.'],
];
const TABELA = {
  // [resolução, qualidade, recurso de escala] por nível da placa
  0: [['1920 × 1080', 'Alto'], ['1920 × 1080', 'Alto'], ['1920 × 1080', 'Alto'], ['2560 × 1440', 'Alto'], ['2560 × 1440 ou 4K', 'Alto']],
  1: [['1280 × 720', 'Baixo'], ['1920 × 1080', 'Baixo'], ['1920 × 1080', 'Médio a alto'], ['1920 × 1080 ou 1440p', 'Alto'], ['2560 × 1440 ou 4K', 'Alto']],
  2: [['1280 × 720 com FSR', 'Baixo'], ['1280 × 720 ou 1080p com FSR', 'Baixo'], ['1920 × 1080', 'Médio'], ['1920 × 1080', 'Alto'], ['2560 × 1440', 'Alto']],
};
TABELA[0][0] = ['1920 × 1080 ou 1600 × 900', 'Baixo a médio'];

function sugerir(nome, gpus, hz, ramGB) {
  const nivel = nivelGpu(gpus);
  const j = JOGOS.find((x) => x[0].test(nome));
  const peso = j ? j[1] : 1;
  const [resolucao, qualidade] = TABELA[peso][nivel];
  const dicas = [];
  if (j) dicas.push(j[2]);
  if (peso === 0 && hz > 60) dicas.push(`Sua tela é de ${Math.round(hz)} Hz: deixe a taxa do jogo igual ou acima disso.`);
  if (peso > 0 && nivel <= 2) dicas.push('Se faltar FPS, diminua primeiro sombras, reflexos e efeitos volumétricos.');
  if (ramGB && ramGB < 12 && peso === 2) dicas.push('Com menos de 12 GB de memória, feche o navegador antes de abrir este jogo.');
  return { nivel: NOME_NIVEL[nivel], conhecido: !!j, resolucao, qualidade, dicas };
}

module.exports = { sugerir, nivelGpu, NOME_NIVEL };
