/* L'ordre des étapes : le séjour et son prix, puis les coordonnées, puis l'envoi.
 * Firebase est remplacé par une base factice : rien n'est lu ni écrit en ligne.
 *   CHROME=<chrome> node tests/test-etapes.js */
const { chromium } = require('playwright-core');
const BASE = 'http://localhost:' + (process.env.PORT || 8899) + '/reservation.html';
let ok = 0, ko = 0;
const journal = titre => { const l = ['\n▌ ' + titre];
  return { l, T: (n, c, d) => { c ? ok++ : ko++; l.push((c ? '  ✅ ' : '  ❌ ') + n + (d ? '  → ' + d : '')); } }; };
const SEJOUR = '?service=pension&chiens=1&du=2027-02-06&au=2027-02-13&arr=am&dep=am';   // 7 nuits, départ à 10 h : 185 €

// Base factice : un client connu au 06 12 34 56 78, et un compte connecté si demandé
const FAUX = (compte) => `window.firebase=(function(){
  var B=${JSON.stringify({ 'clients/0612345678': { nbResas: 3 }, 'users/u1': compte || null })};
  function lit(c){ var v=B[c]; if(v===undefined){ var p=c.split('/'), k=p.pop(), o=B[p.join('/')]; v=o&&o[k]!==undefined?o[k]:null; } return {exists:function(){return v!=null;},val:function(){return v;},forEach:function(){}}; }
  function ref(c){ var r={get:function(){return Promise.resolve(lit(c));},once:function(e,f){var s=lit(c); if(f) f(s); return Promise.resolve(s);},on:function(e,f){ f&&f(lit(c)); },off:function(){},
    set:function(){window.__ecrit=(window.__ecrit||0)+1;return Promise.resolve();},update:function(){window.__ecrit=(window.__ecrit||0)+1;return Promise.resolve();},push:function(){window.__ecrit=(window.__ecrit||0)+1;return ref(c);},
    child:function(x){return ref(c+'/'+x);},orderByChild:function(){return r;},orderByKey:function(){return r;},limitToLast:function(){return r;},equalTo:function(){return r;},startAt:function(){return r;},endAt:function(){return r;}}; return r; }
  var u=${compte ? "{uid:'u1',email:'client@exemple.fr'}" : 'null'};
  var a={currentUser:u,onAuthStateChanged:function(f){setTimeout(function(){f(u);},60);return function(){};},signOut:function(){return Promise.resolve();},setPersistence:function(){return Promise.resolve();}};
  var auth=function(){return a;}; auth.Auth={Persistence:{LOCAL:1}}; auth.GoogleAuthProvider=function(){};
  var db=function(){return {ref:ref};}; db.ServerValue={increment:function(n){return n;}};
  return {apps:[1],initializeApp:function(){},app:function(){return {};},auth:auth,database:db};
})();`;

async function ouvrir(b, q, compte) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.erreurs = []; p.on('pageerror', e => p.erreurs.push(e.message));
  let premier = true;
  await p.route(/firebasejs|firebase-app|firebase-database|firebase-auth-compat/, r => { const c = premier ? FAUX(compte) : ''; premier = false; r.fulfill({ contentType: 'application/javascript', body: c }); });
  await p.route(/firebaseio|firebasedatabase|googleapis|emailjs|web3forms/, r => r.abort());
  await p.goto(BASE + q, { waitUntil: 'load' }); await p.waitForTimeout(700);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  return p;
}
const etat = p => p.evaluate(() => ({
  etape: [1, 2, 3].filter(i => document.getElementById('step-panel-' + i).style.display !== 'none').join(),
  faits: [...document.querySelectorAll('.step-prog-item.done')].map(e => e.dataset.step).join(),
  total: (e => e && e.offsetParent ? e.textContent.trim() : null)(document.querySelector('#price-total .dv-tv')),
  attente: (e => e.offsetParent ? e.innerText : null)(document.getElementById('prix-attente')),
  note: document.getElementById('note-connu').offsetParent !== null,
  barre: getComputedStyle(document.getElementById('barre-prix')).display !== 'none',
  msg: (e => e.offsetParent ? e.textContent : '')(document.getElementById('error-msg')),
}));

const SCENARIOS = [
  ['Un visiteur arrive sans rien', async (b, T) => {
    let p, e;
    p = await ouvrir(b, ''); e = await etat(p);
    T('il commence par le séjour, pas par ses coordonnées', e.etape === '1' && await p.isVisible('.service-tag[data-kind="pension"]') && !(await p.isVisible('#prenom')));
    T('aucun prix tant que rien n\'est choisi', e.total === null && /Choisissez un service/.test(e.attente), e.attente);
    await p.click('.service-tag[data-kind="pension"]'); e = await etat(p);
    T('la pension sans dates ne montre pas un faux total', e.total === null && /date de départ/.test(e.attente), e.attente);
    await p.click('#btn-etape-1'); e = await etat(p);
    T('impossible d\'avancer sans dates, avec un message', e.etape === '1' && !!e.msg, e.msg);
  }],
  ['Il arrive du simulateur, avec ses dates', async (b, T) => {
    let p, e;
    p = await ouvrir(b, SEJOUR); e = await etat(p);
    T('le prix est là dès la première étape', e.etape === '1' && /185/.test(e.total || ''), e.total);
    T('sur téléphone, le total reste visible en bas de l\'écran', e.barre);
    await p.click('#barre-prix button'); e = await etat(p);
    T('un appui mène aux coordonnées', e.etape === '2' && e.faits === '1' && !e.barre);
    T('le prix y est rappelé', /185/.test(await p.innerText('#prix-rappel')), await p.innerText('#prix-rappel'));
    await p.click('#step-panel-2 .step-next-btn'); e = await etat(p);
    T('sans coordonnées, on n\'avance pas', e.etape === '2' && /prénom/.test(e.msg), e.msg);
    await p.fill('#prenom', 'Essai'); await p.fill('#tel', '+41 79 000 00 00'); await p.fill('#chien', 'Rex');
    await p.click('#step-panel-2 .step-next-btn'); e = await etat(p);
    T('un numéro suisse passe', e.etape === '3' && e.faits === '1,2');
    T('même prix à l\'envoi', /185/.test(e.total || '') && !e.note, e.total);
    await p.click('#step-panel-3 .step-back-btn'); await p.click('#step-panel-2 .step-back-btn'); e = await etat(p);
    T('retour possible jusqu\'au séjour, prix compris', e.etape === '1' && /185/.test(e.total || ''));
    T('aucune erreur JavaScript', !p.erreurs.length, p.erreurs[0] || '');
  }],
  ['Un traitement à donner : 2 € par jour et par chien', async (b, T) => {
    let p, e; const coche = () => p.click('#traitement-card .addon-check');
    p = await ouvrir(b, SEJOUR);
    T('la case est proposée pour une pension', await p.isVisible('#traitement-card') && !(await p.isVisible('#traitement-detail')));
    T('décochée, rien dans l\'e-mail', await p.evaluate(() => !new FormData(document.getElementById('reservation-form')).has('Traitement')));
    await coche(); e = await etat(p);
    T('7 nuits : 14 € de plus', /199/.test(e.total || ''), e.total);
    await p.click('#btn-etape-1'); e = await etat(p);
    T('il faut dire quel traitement', e.etape === '1' && /quel traitement/.test(e.msg), e.msg);
    await p.fill('#traitement-detail', 'Cardalis <b>1</b> | matin et soir');
    T('le détail part, sans balise', await p.evaluate(() => _detailTraitement()) === 'Cardalis b 1 /b matin et soir', await p.evaluate(() => _detailTraitement()));
    await p.evaluate(() => { setNbChiens(2); }); e = await etat(p);
    T('2 chiens dont un traité : (370 + 14) − 10 %', await p.isVisible('#traitement-nb') && /346/.test(e.total || ''), e.total);
    await p.selectOption('#traitement-nb', '2'); e = await etat(p);
    T('les deux traités : (370 + 28) − 10 %', /358/.test(e.total || ''), e.total);
    await p.evaluate(() => { setNbChiens(1); }); e = await etat(p);
    T('retour à un chien : le nombre suit', /199/.test(e.total || ''), e.total);
    await p.click('#btn-etape-1'); await p.fill('#prenom', 'Essai'); await p.fill('#tel', '0600000000'); await p.fill('#chien', 'Rex');
    await p.click('#step-panel-2 .step-next-btn');
    const d = await p.evaluate(() => { document.getElementById('cgv-accept').checked = document.getElementById('sante-accept').checked = true; prepareSubmit(); return [document.getElementById('hidden-devis').value, new FormData(document.getElementById('reservation-form')).get('Traitement'), _texteDemande()]; });
    T('la ligne est dans le devis', /💊 Traitement à donner · 7 jours[^|]*\| 14€/.test(d[0]) && /Total \| .*199 €/.test(d[0]), d[0].slice(0, 260));
    T('le traitement est dans l\'e-mail et dans le message WhatsApp', /Cardalis/.test(d[1]) && /Traitement : Cardalis/.test(d[2]));
    await p.evaluate(() => { _montreEtape(1); const t = document.querySelector('.service-tag[data-kind="promenade"]'); toggleTag(t); });
    T('une promenade seule : la case disparaît et se décoche', !(await p.isVisible('#traitement-card')) && await p.evaluate(() => !window.__traitement.active));
    T('aucune erreur JavaScript', !p.erreurs.length, p.erreurs[0] || '');
    p = await ouvrir(b, SEJOUR); await coche();
    const g = await p.evaluate(() => ['2026-12-31', '2027-01-01'].map(a => { const m = (i, v) => { document.getElementById(i).value = v; }; m('date-debut', a); m('date-fin', '2027-01-05'); toggleTraitement(false); const sans = +document.querySelector('.dv-tv').dataset.brut; toggleTraitement(true); return [+document.querySelector('.dv-tv').dataset.brut - sans, /gratuit/.test(document.getElementById('price-detail').textContent)].join(); }));
    T('gratuit si la garde commence le 31 décembre, 8 € pour 4 nuits dès le 1er janvier', g.join(' ') === '0,true 8,false', g.join(' '));
    p = await ouvrir(b, '?animal=chat');
    T('pour un chat gardé chez lui, pas de case', !(await p.isVisible('#traitement-card')));
  }],
  ['Un client déjà venu, sans compte : son numéro arrive après le séjour', async (b, T) => {
    let p, e;
    p = await ouvrir(b, SEJOUR);
    T('le test est d\'abord proposé', await p.isVisible('#test-prealable'));
    await p.fill('#test-date', '2027-01-20'); await p.evaluate(() => majTestPrealable()); e = await etat(p);
    T('le test choisi est compté', /210/.test(e.total || ''), e.total);
    await p.click('#btn-etape-1'); await p.fill('#prenom', 'Essai'); await p.fill('#tel', '06 12 34 56 78'); await p.fill('#chien', 'Rex'); await p.waitForTimeout(300);
    await p.click('#step-panel-2 .step-next-btn'); e = await etat(p);
    T('reconnu : le test disparaît du prix, et on lui dit pourquoi', /185/.test(e.total || '') && e.note, e.total);
    p = await ouvrir(b, '?service=test24&chiens=1&du=2027-02-06&arr=am');
    await p.click('#btn-etape-1'); await p.fill('#prenom', 'Essai'); await p.fill('#tel', '0612345678'); await p.fill('#chien', 'Rex'); await p.waitForTimeout(300);
    await p.click('#step-panel-2 .step-next-btn'); e = await etat(p);
    T('« Test 24 h » redemandé par un client connu : la demande passe en pension', await p.evaluate(() => document.querySelector('.service-tag.active').dataset.kind) === 'pension' && e.note, e.total);
  }],
  ['Un client connecté', async (b, T) => {
    let p, e;
    p = await ouvrir(b, SEJOUR, { prenom: 'Lou', nom: 'Essai', telephone: '0611111111', nbResas: 2, chien: { nom: 'Rex', race: 'Beagle' } }); e = await etat(p);
    T('il commence par le séjour, ses infos déjà faites', e.etape === '1' && e.faits === '2' && await p.isVisible('#connected-banner'));
    T('on ne lui propose pas de se connecter', !(await p.isVisible('#ligne-compte')));
    await p.click('#btn-etape-1'); e = await etat(p);
    T('il passe directement à l\'envoi', e.etape === '3' && /185/.test(e.total || ''), e.total);
    await p.click('#step-panel-3 .step-back-btn'); e = await etat(p);
    T('et revient directement au séjour', e.etape === '1');
    T('aucune erreur JavaScript', !p.erreurs.length, p.erreurs[0] || '');
    p = await ouvrir(b, SEJOUR, { prenom: 'Lou', chien: { nom: 'Rex' } });
    await p.click('#btn-etape-1'); e = await etat(p);
    T('profil sans téléphone : l\'étape 2 le demande, le reste est pré-rempli', e.etape === '2' && await p.inputValue('#prenom') === 'Lou' && await p.inputValue('#tel') === '');
    await p.click('#step-panel-2 .step-next-btn'); e = await etat(p);
    T('et ne laisse pas partir une demande sans numéro', e.etape === '2' && !!e.msg, e.msg);
  }],
  ['Un chat, visité chez lui', async (b, T) => {
    let p, e;
    p = await ouvrir(b, '?animal=chat'); e = await etat(p);
    T('on lui demande les dates et l\'adresse, pas une heure d\'arrivée', /premier passage/.test(e.attente || '') && /adresse/.test(e.attente || '') && !/heure/.test(e.attente || ''), e.attente);
    await p.evaluate(() => { document.getElementById('visite-start').value = '2027-02-06'; document.getElementById('visite-end').value = '2027-02-08'; document.getElementById('visite-addr').value = 'Miramas'; window.__visite.km = 0; window.__visite.city = 'Miramas'; visiteRecalc(); });
    e = await etat(p); T('trois jours à Miramas : 36 €', /36/.test(e.total || ''), e.total);
    T('rien n\'a été écrit en base', !(await p.evaluate(() => window.__ecrit)));
  }],
];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const pages = await Promise.all(SCENARIOS.map(async ([titre, joue]) => {
    const j = journal(titre);
    try { await joue(b, j.T); } catch (x) { j.T('scénario interrompu', false, String(x.message).split('\n')[0]); }
    return j.l.join('\n');
  }));
  console.log(pages.join('\n'));
  console.log('\nRESULTAT : ' + ok + ' reussis, ' + ko + ' echec(s)');
  await b.close(); process.exit(ko ? 1 : 0);
})();
