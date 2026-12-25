/* Le robot du site répond-il à côté ?   node tests/test-robot.js
   Une question de client par ligne, et le début de la réponse attendue. */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'chatbot.js'), 'utf8');
const f = new Function('window', 'CARNET_ON', src.slice(src.indexOf('const REPONSES'), src.indexOf('// ── STYLES')) + ';return repondre;')({}, false);
const CAS = [
  ['je viens de Lyon', '🧳'], ['je prends l avion a Marignane', '🧳'], ['visio possible ?', '🧳'], ['on habite Genève', '🧳'],
  ['vous gardez les chats ?', '🐱'], ['garde de chat à Istres', '🐱'], ['mon chat mange des croquettes, vous passez ?', '🍖'],
  ['combien coûte une semaine', '🐾 Nos tarifs'], ['prix pension', '🐾 Nos tarifs'], ['💰 Tarifs', '🐾 Nos tarifs'], ['tarif Noël', '🎄'],
  ['vous êtes assurés ?', '🛡️'], ['êtes-vous déclarés', '🛡️'], ['vous acceptez les chiots', '🐶'], ['un acompte ?', '💳'],
  ['mon chien prend des médicaments', '💊'], ['transport du chien', '🚗'], ['vous venez le chercher ?', '🚗'], ['promenade à Salon', '🦮'], ['prix toilettage', '🛁'],
  ['🐕 Combien de chiens ?', '🐕 Nous accueillons maximum'], ['💉 Vaccins requis ?', '💉'], ['🎁 Parrainage', '🎁'], ['📞 Contact', '📞'], ['📅 Réserver', '📅 Pour réserver'],
  ['vous gardez des poules ?', '🏡'], ['lapin', '🏡'], ['il dort où ?', '🏠'], ['vous êtes ouverts le dimanche ?', '🕐'], ['où êtes-vous situés', '📍'],
  ['deux chiens, une réduction ?', '🐾 Plusieurs'], ['une promo ?', '💰'], ['et si mon chien est malade', '🚨'], ['mon chien fait pipi', '🧼'], ['c est quoi le test 24h', '🐣'], ['vous avez de la place en août', '📅 Les places']];
let ko = 0;
for (const [q, debut] of CAS) { const r = f(q); if (!r.startsWith(debut)) { ko++; console.log('KO', q, '→', r.split('\n')[0]); } }
console.log(ko ? ko + ' réponse(s) à côté sur ' + CAS.length : CAS.length + ' questions, toutes comprises'); process.exit(ko ? 1 : 0);
