/* Donner son adresse, pour une visite à domicile ou un transport : neuf façons de
 * faire, de la proposition choisie au service en panne. Règle : une adresse ne
 * bloque jamais une demande, et la visite part avec SES dates, pas celle du jour.
 *   CHROME=<chrome> node tests/test-adresse.js [visite|transport]
 * Les services d'adresses et de distance sont remplacés par des faux. */
const { chromium } = require('playwright-core');
const F=(label,city,cp,score,c)=>({features:[{properties:{label,city,postcode:cp,score,type:'housenumber'},geometry:{coordinates:c}}]});
const ISTRES=F('12 Rue des Lilas 13800 Istres','Istres','13800',.95,[4.987,43.513]), FLOU=F('Route du mas Saint Claude 13310 Saint-Martin-de-Crau','Saint-Martin-de-Crau','13310',.59,[4.81,43.64]), LOIN=F('Rue des Lilas 69008 Lyon','Lyon','69008',.69,[4.87,45.73]);
const CAS=[
 ['propose, choisit','12 rue des lilas',ISTRES,'choisit'],['tape, puis « suivant » aussitôt','12 rue des lilas istres',ISTRES,'direct'],['tape, puis quitte le champ','12 rue des lilas istres',ISTRES,'blur'],
 ['rue inconnue, ville trouvée','mas de la crau saint martin de crau',FLOU,'direct'],['adresse lointaine douteuse','12 rue des lilas lyon',LOIN,'direct'],['rien trouvé','chez ma mère <b>x</b>',{features:[]},'direct'],
 ['adresses en panne','12 rue des lilas istres',null,'direct'],['service muet (jamais de réponse)','12 rue des lilas istres','muet','direct'],['route en panne','12 rue des lilas istres',ISTRES,'direct','route'],
];
const CONNUE = /^(propose|tape)/, NOTEE = /^(adresse lointaine|rien|adresses en panne|service muet)/;
let ok = 0, ko = 0;
async function joue(b, mode, [nom, texte, rep, geste, route]) {
  const l = [], T = (n, c, d) => { c ? ok++ : ko++; if (!c) l.push('     ❌ ' + n + '  → ' + d); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const p = await ctx.newPage(), err = []; p.setDefaultTimeout(8000); p.on('pageerror', e => err.push(e.message));
  const J = (r, x) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
  await p.route(/firebasejs/, r => r.fulfill({ contentType: 'application/javascript', body: 'window.firebase=undefined;' }));
  await p.route(/firebasedatabase|emailjs|web3forms/, r => r.abort());
  await p.route(/geopf/, r => { if (rep === null) return r.abort(); if (rep === 'muet') return; setTimeout(() => J(r, rep).catch(() => {}), 200); });
  await p.route(/project-osrm/, r => route ? r.abort() : J(r, { code: 'Ok', routes: [{ distance: 12000, duration: 700, legs: [] }] }));
  try {
    await p.goto('http://localhost:' + (process.env.PORT || 8899) + '/reservation.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
    T('aucune date choisie à la place du client', await p.inputValue('#date-debut') === '', await p.inputValue('#date-debut'));
    if (mode === 'visite') {
      await p.click('#row-nb-chiens [data-n="0"]'); await p.click('#autres-animaux label:has-text("Chat")');
      await p.fill('#visite-start', '2027-02-05'); await p.fill('#visite-start', '2027-02-06'); await p.fill('#visite-end', '2027-02-08');
      await p.click('.vdur-btn[data-min="60"]');
      T('« Aucun » chien reste coché', await p.$eval('#row-nb-chiens [data-n="0"]', e => e.classList.contains('active')), 'éteint');
    } else {
      await p.click('.service-tag[data-kind="pension"]'); await p.fill('#date-debut', '2027-02-06'); await p.selectOption('#heure-debut-h', '09');
      await p.fill('#date-fin', '2027-02-08'); await p.selectOption('#heure-fin-h', '09'); await p.click('#pickup-card label.addon-check');
      await p.click('#btn-etape-1'); T('transport sans adresse : refusé', await p.evaluate(() => _currentStep) === 1, 'accepté');
    }
    const champ = mode === 'visite' ? '#visite-addr' : '#pickup-addr', liste = champ.replace('addr', 'suggest') + ' div';
    await p.type(champ, texte, { delay: 5 });
    if (geste === 'choisit') { await p.waitForSelector(liste); await p.click(liste); await p.waitForTimeout(500); }
    if (geste === 'blur') { await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(900); }
    await p.click('#btn-etape-1');
    await p.waitForFunction(() => _currentStep === 2, null, { timeout: 8000 }).catch(() => {});
    T('la demande avance', await p.evaluate(() => _currentStep) === 2, 'bloquée : ' + await p.evaluate(() => document.getElementById('error-msg').textContent));
    const rappel = await p.innerText('#prix-rappel'), adresse = await p.inputValue(champ);
    if (NOTEE.test(nom)) T('déplacement annoncé « à ajouter »', /\+ déplacement/.test(rappel) && adresse === texte, rappel + ' | ' + adresse);
    else T('déplacement compté', !/\+ déplacement/.test(rappel) && !/\d\.\d/.test(rappel), rappel);
    if (CONNUE.test(nom)) T('adresse complétée', adresse === '12 Rue des Lilas 13800 Istres', adresse);
    if (/^rue inconnue/.test(nom)) T('rue inconnue : on garde ce que le client a tapé', adresse === texte, adresse);
    await p.fill('#prenom', 'Essai'); await p.fill('#tel', '0600000000'); await p.fill('#chien', 'Mina'); await p.click('#step-panel-2 .step-next-btn');
    const e = await p.evaluate(() => { document.getElementById('cgv-accept').checked = document.getElementById('sante-accept').checked = true; prepareSubmit(); const v = i => document.getElementById(i).value; return { d: v('date-debut') + ' → ' + v('date-fin'), s: v('hidden-service'), q: v('hidden-devis') }; });
    T('bonnes dates', e.d === '2027-02-06 → 2027-02-08', e.d);
    T('service sans « ✕ »', !/✕/.test(e.s + e.q), e.s);
    T('adresse transmise, sans balise', e.q.includes(adresse.replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim()) && !/<b>/.test(e.q), e.q);
    if (mode === 'visite') T('l\'animal est un chat', /Visite \(Chat\)/.test(e.q) && !/Chien/.test(e.q), e.q);
  } catch (x) { T('scénario interrompu', false, String(x.message).split('\n')[0]); }
  T('aucune erreur JavaScript', !err.length, err[0]);
  await ctx.close(); return (l.length ? '  ❌ ' : '  ✅ ') + mode + ' : ' + nom + (l.length ? '\n' + l.join('\n') : '');
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const modes = process.argv[2] ? [process.argv[2]] : ['visite', 'transport'];
  const file = modes.flatMap(m => CAS.map(c => [m, c])), rendu = new Array(file.length); let n = 0;
  await Promise.all([1, 2, 3, 4, 5].map(async () => { while (n < file.length) { const k = n++; rendu[k] = await joue(b, ...file[k]); } }));
  await b.close(); console.log(rendu.join('\n')); console.log('\nRESULTAT : ' + ok + ' reussis, ' + ko + ' echec(s)'); process.exit(ko ? 1 : 0);
})();
