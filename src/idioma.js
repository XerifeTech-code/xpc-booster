// Idiomas: português (original), inglês e espanhol.
const fs = require('fs');
const path = require('path');
const { criar } = require('../renderer/motor-idioma');

const PASTA = path.join(__dirname, '..', 'idiomas');
const LISTA = [['pt', 'Português'], ['en', 'English'], ['es', 'Español']];
let atual = 'pt', motor = criar({}), dic = {};

/** Primeira vez: segue o Windows. Países de língua portuguesa ficam sempre em português. */
function padrao(app) {
  const pais = String(app.getLocaleCountryCode ? app.getLocaleCountryCode() : '').toUpperCase();
  if (['BR', 'PT', 'AO', 'MZ', 'CV', 'GW', 'ST', 'TL'].includes(pais)) return 'pt';
  const l = String((app.getPreferredSystemLanguages && app.getPreferredSystemLanguages()[0]) || app.getLocale() || 'pt').slice(0, 2).toLowerCase();
  return l === 'pt' ? 'pt' : l === 'es' ? 'es' : 'en';
}
function usar(id) {
  atual = LISTA.some((x) => x[0] === id) ? id : 'pt';
  dic = {};
  if (atual !== 'pt') { try { dic = JSON.parse(fs.readFileSync(path.join(PASTA, `${atual}.json`), 'utf8')); } catch (_) {} }
  motor = criar(dic);
  return atual;
}
module.exports = { usar, padrao, LISTA, t: (x) => motor.t(x), html: (h) => motor.html(h), dados: () => ({ id: atual, dic }) };
