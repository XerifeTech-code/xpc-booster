// Configurações simples em JSON na pasta do usuário do app.
const fs = require('fs');
const path = require('path');

const PADRAO = {
  pontoAntes: true,       // criar ponto de restauração antes de otimizar
  ultimoCanal: 0,         // última vez que o canal foi aberto (ms)
  totalLiberado: 0,       // bytes liberados pela limpeza (histórico)
  ultimaOtimizacao: 0,
  ultimaLimpeza: 0,
  tema: 'escuro', destaque: 'ciano', letra: 1, idioma: '',   // idioma vazio = pergunta/segue o Windows
  avisos: true,           // avisos de disco cheio ou com falha
  relogio: false,         // continuar perto do relógio ao fechar
  turboAuto: false, turboFechar: [], jogosExes: [],
  fpsLigado: false, fpsCanto: 'se',
  versaoVista: '',
};

const SEMANA = 7 * 24 * 60 * 60 * 1000;

function criar(pasta) {
  const arq = path.join(pasta, 'config.json');
  let dados = { ...PADRAO };
  try { dados = { ...PADRAO, ...JSON.parse(fs.readFileSync(arq, 'utf8')) }; } catch (_) {}
  return {
    get: () => ({ ...dados }),
    set(parcial) {
      dados = { ...dados, ...parcial };
      try { fs.mkdirSync(pasta, { recursive: true }); fs.writeFileSync(arq, JSON.stringify(dados, null, 2)); } catch (_) {}
      return { ...dados };
    },
  };
}

// O canal abre no máximo uma vez por semana (e na primeira vez que o app é usado).
function deveAbrirCanal(ultimo, agora = Date.now()) {
  return !ultimo || agora - ultimo >= SEMANA;
}

module.exports = { criar, deveAbrirCanal, SEMANA };
