/* Une demande ne se perd jamais, et la fiche d'un client n'est jamais écrasée.
 * Réservation, Forfait Évasion et application, avec la base de données et l'e-mail
 * en panne chacun leur tour, puis ensemble ; inscriptions par e-mail et par Google.
 *   CHROME=<chrome> node tests/test-pannes.js [envois|fiches]
 * Rien ne part : la base est en mémoire (faux-firebase.js), les e-mails sont captés. */
const { chromium } = require('playwright-core'); const { ouvre } = require('./faux-firebase.js');
let ok = 0, ko = 0;
// Un client déjà venu trois fois : deux chiens, une note de la gérance, son test passé
const FICHE = { prenom: 'Lou', nom: 'Martin', email: 'lou@exemple.fr', telephone: '0612345678', nbResas: 3, testFait: true, createdAt: 1000, adresse: '1 rue des Pins', notes: 'Rex a peur des orages',
  cgv: { acceptees: true, date: '2026-01-01' }, chiens: { a: { nom: 'Rex', race: 'Beagle', infos: 'dort en boule' }, b: { nom: 'Luna' } } };
const LOU = { prenom: 'Lou', nom: 'Martin', email: 'lou@exemple.fr', telephone: '06 12 34 56 78', adresse: '1 rue des Pins', codePostal: '13800', ville: 'Istres' };
const garde = f => f && f.notes === FICHE.notes && f.testFait === true && f.chiens && Object.values(f.chiens).some(c => c.nom === 'Luna') && Object.values(f.chiens).some(c => c.nom === 'Rex' && c.infos === 'dort en boule') && f.createdAt === 1000;

const lien = async (p, id) => decodeURIComponent(((await p.getAttribute(id, 'href').catch(() => '')) || '').split('text=')[1] || '');

// ── Les trois façons de demander une garde ──
const DEMANDES = {
  'réservation': { page: 'reservation.html?service=pension&chiens=1&du=2027-02-06&au=2027-02-13&arr=am&dep=am', secours: '#envoi-secours', bouton: '#btn-submit', noeud: 'reservations', attendu: /Lou Martin, 0612345678[\s\S]*Rex[\s\S]*Pension[\s\S]*06\/02\/2027 à 09h00 au 13\/02\/2027 à 10h00[\s\S]*185/,
    remplit: async p => { await p.click('#btn-etape-1'); await p.fill('#prenom', 'Lou'); await p.fill('#nom', 'Martin'); await p.fill('#tel', '0612345678'); await p.fill('#email', 'lou@exemple.fr'); await p.fill('#chien', 'Rex'); await p.click('#step-panel-2 .step-next-btn');
      await p.evaluate(() => { ['cgv-accept', 'sante-accept'].forEach(i => document.getElementById(i).checked = true); }); },
    fini: p => /merci\.html/.test(p.url()) },
  'Évasion': { page: 'forfait-evasion.html', secours: '#ev-secours', bouton: '#ev-submit', noeud: 'evasion', attendu: /Forfait Évasion[\s\S]*Samedi \d+[\s\S]*Lou Martin, 06\.12\.34\.56\.78[\s\S]*Rex[\s\S]*Prix annoncé/,
    remplit: async p => { await p.click('.ev-date:not(.off)'); for (const [i, v] of [['prenom', 'Lou'], ['nom', 'Martin'], ['tel', '06.12.34.56.78'], ['email', 'lou@exemple.fr'], ['chien', 'Rex <b>']]) await p.fill('#ev-' + i, v);
      await p.selectOption('#ev-taille', 'moyen'); await p.evaluate(() => { [1, 2, 5].forEach(i => document.getElementById('ev-c' + i).checked = true); }); },
    fini: p => p.isVisible('#ev-succes') },
  'application': { page: 'app/index.html', secours: '#r-secours', bouton: '#r-btn', noeud: 'reservations', compte: true, attendu: /Lou Martin[\s\S]*Rex : 🏠 Pension[\s\S]*Total estimé/,
    remplit: async p => { await p.waitForFunction(() => typeof App !== 'undefined' && App.getUser && App.getUser() && App.renderReservation); await p.evaluate(() => { App.go('reservation'); App.resaSvc('pension');
      const m = (i, v) => { document.getElementById(i).value = v; }; m('r-chien', 'Rex'); m('r-arr', '2027-02-06'); m('r-dep', '2027-02-08'); m('r-arrh', '09:00'); m('r-deph', '10:00'); App.resaCalc(); }); },
    fini: p => p.evaluate(() => /Demande envoyée/.test((document.getElementById('r-msg-out') || {}).textContent || '')) },
};
const nbDemandes = (n, x) => n === 'evasion' ? Object.values((x.evasion || {}).inscriptions || {}).reduce((s, j) => s + Object.keys(j).length, 0) : Object.keys(x.reservations || {}).length;
const PANNES = [['tout marche', {}, true], ['base muette', { mode: 'muette' }, true], ['base qui refuse', { mode: 'refuse' }, true], ['Firebase bloqué', { absente: true }, true], ['e-mail coupé', { mail: false }, true],
  ['tout est coupé', { mode: 'muette', mail: false }, false], ['Firebase bloqué et e-mail coupé', { absente: true, mail: false }, false]];

async function envoi(b, T, nom, [panne, o, passe]) {
  const D = DEMANDES[nom], compte = D.compte ? { uid: 'u1', email: 'lou@exemple.fr' } : null;
  if (D.compte && o.absente) return null;                      // l'application a besoin d'un compte
  const p = await ouvre(b, D.page, Object.assign({ base: { users: { u1: LOU }, clients: { '0612345678': FICHE } }, compte }, o, D.compte ? { mode: 'ok' } : {}));
  if (D.compte) { await D.remplit(p); await p.evaluate(m => { window.__mode = m; }, o.mode || 'ok'); } else await D.remplit(p);
  await p.click(D.bouton);
  const fin = Date.now() + 24000; let fait = false, secours = false;
  while (Date.now() < fin && !fait && !secours) { fait = await D.fini(p); secours = await p.isVisible(D.secours).catch(() => false); await p.waitForTimeout(150); }
  if (passe) {
    T('la demande aboutit', fait && !secours, fait ? '' : 'bloquée');
    if (o.mail !== false) T('la gérance reçoit un e-mail complet', p.mails.length === 1 && /Lou/.test(p.mails[0]) && /Rex/.test(p.mails[0]) && /12.?34.?56.?78/.test(p.mails[0]), p.mails.length + ' e-mail(s)');
    if (!o.mode && !o.absente) { T('elle est enregistrée une seule fois', nbDemandes(D.noeud, p.base) === 1, nbDemandes(D.noeud, p.base)); T('la fiche du client garde tout', garde(p.base.clients['0612345678']) && p.base.clients['0612345678'].nbResas === (D.compte ? 4 : 3), JSON.stringify(p.base.clients || {}).slice(0, 200)); }
    if (nom !== 'application') T('le client reçoit son accusé', p.recus.length === 1 && p.recus[0].to_email === 'lou@exemple.fr' && !!p.recus[0].prix, p.recus.length + ' accusé(s)');
    if (nom === 'Évasion' && !o.mode && !o.absente) T('la sortie apparaît aussi dans les réservations, la place est comptée', Object.keys(p.base.reservations || {}).length === 1 && Object.values(p.base.evasion.sorties)[0].pris === 1, '');
  } else {
    T('aucun faux « envoyé »', !fait && secours, fait ? 'annonce un succès' : 'bloquée sans message');
    const t = await lien(p, D.secours); T('le message WhatsApp contient toute la demande', D.attendu.test(t), t.replace(/\n/g, ' / '));
    T('on peut réessayer', await p.isEnabled(D.bouton), 'bouton éteint');
    if (!o.absente) {                                           // le réseau revient
      p.mail = true; await p.evaluate(() => __retour()); await p.waitForTimeout(300); await p.click(D.bouton);
      let bon = false; for (let i = 0; i < 80 && !bon; i++) { bon = await D.fini(p); await p.waitForTimeout(100); }
      T('au retour du réseau, elle part, sans doublon', bon && nbDemandes(D.noeud, p.base) === 1, (bon ? '' : 'ne part pas, ') + nbDemandes(D.noeud, p.base) + ' demande(s)');
    }
  }
  T('aucune erreur JavaScript', !p.err.length, p.err[0]); await p.context().close();
}

// ── Les fiches clients ──
const remplit = async (p, tel) => { for (const [i, v] of [['prenom', 'Lou'], ['nom', 'Martin'], ['email', 'lou@exemple.fr'], ['telephone', tel], ['password', 'secret12'], ['password2', 'secret12']]) await p.fill('#' + i, v); await p.evaluate(() => { document.getElementById('cgu').checked = true; }); };
const etape2 = p => p.waitForFunction(() => document.getElementById('step-chien').style.display === 'block', null, { timeout: 8000 }).then(() => true, () => false);
const FICHES = [
  ...['06 12 34 56 78', '06.12.34.56.78', '+33 6 12 34 56 78', '06-12-34-56-78'].map(tel => ['un ancien client crée son compte (' + tel + ')', async (b, T) => {
    const p = await ouvre(b, 'inscription.html', { base: { clients: { '0612345678': FICHE } } }); await remplit(p, tel); await p.click('#btn-register');
    T('l\'inscription passe à la suite', await etape2(p), (await p.innerText('#alert-error').catch(() => '')).slice(0, 120));
    const c = p.base.clients || {}; T('une seule fiche, complète', Object.keys(c).length === 1 && garde(c['0612345678']), JSON.stringify(c).slice(0, 260));
    T('ses 3 séjours ne sont pas oubliés', (c['0612345678'] || {}).nbResas === 3, (c['0612345678'] || {}).nbResas); T('aucune erreur JavaScript', !p.err.length, p.err[0]);
    await p.fill('#c-nom', 'Rex'); await p.click('#btn-save-chien'); await p.waitForURL(/espace-client/, { timeout: 8000 }).catch(() => {}); T('puis arrive dans son espace', /espace-client/.test(p.url()), p.url()); await p.context().close(); }]),
  ['un nouveau client crée son compte', async (b, T) => {
    const p = await ouvre(b, 'inscription.html'); await remplit(p, '+41 79 123 45 67'); await p.click('#btn-register'); T('l\'inscription passe à la suite', await etape2(p), '');
    const c = Object.values(p.base.clients || {})[0] || {}; T('sa fiche est créée à zéro séjour', c.nbResas === 0 && c.prenom === 'Lou' && c.createdAt > 1e12, JSON.stringify(c)); await p.context().close(); }],
  ['le réseau coupe juste après la création du compte', async (b, T) => {
    const p = await ouvre(b, 'inscription.html'); await remplit(p, '0612345678'); await p.evaluate(() => { const a = firebase.auth(), f = a.createUserWithEmailAndPassword; a.createUserWithEmailAndPassword = m => f(m).then(r => { window.__mode = 'refuse'; return r; }); });
    await p.click('#btn-register'); await p.waitForFunction(() => /compte est créé/.test(document.getElementById('alert-error').textContent)).catch(() => {});
    T('le message dit la vérité', /compte est créé/.test(await p.innerText('#alert-error')), await p.innerText('#alert-error')); await p.evaluate(() => { window.__mode = 'ok'; });
    await p.fill('#adresse', '1 rue des Pins'); await p.fill('#codepostal', '13800'); await p.fill('#ville', 'Istres'); await p.click('#btn-register'); T('le même bouton termine l\'inscription', await etape2(p), await p.innerText('#alert-error').catch(() => ''));
    T('le profil est enregistré', ((p.base.users || {}).n1 || {}).telephone === '0612345678', JSON.stringify(p.base.users || {})); await p.context().close(); }],
  ['un ancien client crée son compte avec Google', async (b, T) => {
    const p = await ouvre(b, 'inscription.html', { google: { uid: 'g1', displayName: 'Lou Martin', email: 'lou@exemple.fr', emailVerified: true }, base: { clients: { '0612345678': FICHE }, reservations: { r1: { email: 'lou@exemple.fr', statut: 'confirmé' }, r2: { email: 'lou@exemple.fr', statut: 'invité' } } } });
    await p.evaluate(() => registerGoogle()); await p.waitForFunction(() => window._googleMode); await p.waitForTimeout(200);
    const r = p.base.reservations || {}; T('sa réservation confirmée reste confirmée', r.r1.statut === 'confirmé' && r.r1.userId === 'g1', JSON.stringify(r)); T('l\'autre est rattachée, en attente', r.r2.statut === 'en-attente' && r.r2.userId === 'g1', '');
    for (const [i, v] of [['telephone', '06.12.34.56.78'], ['adresse', '1 rue des Pins'], ['codepostal', '13800'], ['ville', 'Istres']]) await p.fill('#' + i, v); await p.evaluate(() => { document.getElementById('cgu').checked = true; }); await p.click('#btn-register');
    T('l\'inscription passe à la suite', await etape2(p), await p.innerText('#alert-error').catch(() => '')); const c = p.base.clients['0612345678']; T('sa fiche garde tout', garde(c) && c.nbResas === 3 && c.ville === 'Istres', JSON.stringify(c).slice(0, 200)); await p.context().close(); }],
  ['un client connecté réserve à nouveau', async (b, T) => {
    const p = await ouvre(b, DEMANDES['réservation'].page, { base: { users: { u1: Object.assign({ chiens: { x: { nom: 'Rex', race: 'Beagle' } } }, LOU) }, clients: { '0612345678': FICHE } }, compte: { uid: 'u1', email: 'lou@exemple.fr' } });
    await p.waitForTimeout(500); await p.click('#btn-etape-1'); T('ses coordonnées et son chien sont connus : étape 2 sautée', await p.evaluate(() => _currentStep) === 3, 'étape ' + await p.evaluate(() => _currentStep));
    T('le test 24 h ne lui est pas redemandé', !(await p.isVisible('#test-prealable')), 'redemandé'); await p.evaluate(() => { ['cgv-accept', 'sante-accept'].forEach(i => document.getElementById(i).checked = true); }); await p.click('#btn-submit'); await p.waitForURL(/merci/, { timeout: 9000 }).catch(() => {});
    const c = p.base.clients['0612345678']; T('sa fiche garde ses deux chiens, son adresse et vos notes', garde(c) && c.adresse === '1 rue des Pins' && Object.keys(c.chiens).length === 2, JSON.stringify(c).slice(0, 300)); T('un séjour de plus', c.nbResas === 4, c.nbResas); await p.context().close(); }],
  ...[['deux chiens au compte, un seul vient', 1, async p => { await p.click('#mes-animaux-l button:has-text("Luna")'); await p.click('#step-panel-2 .step-next-btn'); }, 'Luna', 2], ['deux chiens au compte, les deux viennent', 2, null, 'Rex, Luna', 2],
    ['un nouveau chien, absent du compte', 1, async p => { await p.fill('#chien', 'Max'); await p.click('#step-panel-2 .step-next-btn'); }, 'Max', 3]].map(([n, nb, geste, nom, fiches]) => ['un client connecté : ' + n, async (b, T) => {
    const p = await ouvre(b, DEMANDES['réservation'].page.replace('chiens=1', 'chiens=' + nb), { base: { users: { u1: Object.assign({ chiens: { x: { nom: 'Rex', race: 'Beagle' }, y: { nom: 'Luna', race: 'Caniche' } } }, LOU) }, clients: { '0612345678': FICHE } }, compte: { uid: 'u1', email: 'lou@exemple.fr' } });
    await p.waitForTimeout(500); await p.click('#btn-etape-1'); T(geste ? 'on lui demande quel animal vient' : 'rien à demander : étape 2 sautée', await p.evaluate(() => _currentStep) === (geste ? 2 : 3), 'étape ' + await p.evaluate(() => _currentStep)); if (geste) await geste(p);
    await p.evaluate(() => { ['cgv-accept', 'sante-accept'].forEach(i => document.getElementById(i).checked = true); }); await p.click('#btn-submit'); await p.waitForURL(/merci/, { timeout: 9000 }).catch(() => {});
    const r = Object.values(p.base.reservations || {})[0] || { chien: {} }, c = p.base.clients['0612345678']; T('la gérance reçoit le bon nom', r.chien.nom === nom && p.mails.length === 1 && p.mails[0].includes(nom), r.chien.nom); T('la bonne race', (r.chien.race || '') === ({ Luna: 'Caniche', Max: '' }[nom] ?? 'Beagle'), r.chien.race);
    T('une fiche par animal, rien d\'effacé', garde(c) && Object.keys(c.chiens).length === fiches, JSON.stringify(c.chiens)); T('aucune erreur JavaScript', !p.err.length, p.err[0]); await p.context().close(); }]),
  ['un client venu sans compte, puis connecté', async (b, T) => {
    const p = await ouvre(b, 'reservation.html?service=pension&chiens=1&du=2027-02-06&au=2027-02-13&arr=am&dep=am', { base: { users: { u1: LOU }, reservations: { r1: { userId: 'u1', statut: 'confirmé' } } }, compte: { uid: 'u1', email: 'lou@exemple.fr' } }); await p.waitForTimeout(800);
    T('il est reconnu : pas de test 24 h', await p.evaluate(() => window.__nouveauClient === false), 'pris pour un nouveau'); await p.context().close(); }],
  ['un client annule depuis son espace', async (b, T) => {
    const p = await ouvre(b, 'espace-client.html', { base: { users: { u1: LOU }, reservations: { r1: { userId: 'u1', statut: 'en-attente', email: 'lou@exemple.fr', client: LOU, service: 'Pension', dateArrivee: '2027-02-06', createdAt: 5 } } }, compte: { uid: 'u1', email: 'lou@exemple.fr' } }); await p.waitForTimeout(600);
    await p.evaluate(() => cancelReservation('r1')); await p.waitForTimeout(400); T('la réservation est annulée', ((p.base.reservations || {}).r1 || {}).statut === 'annulée', JSON.stringify(p.base.reservations || {})); T('la gérance est prévenue', p.mails.length === 1 && /Annulation/.test(p.mails[0]) && /2027-02-06/.test(p.mails[0]), p.mails.length + ' e-mail(s)'); await p.context().close(); }],
];

(async () => {
  const quoi = process.argv[2], b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] }), file = [];
  if (quoi !== 'fiches') for (const nom of Object.keys(DEMANDES)) for (const x of PANNES) if (!(DEMANDES[nom].compte && x[1].absente)) file.push([nom + ' : ' + x[0], (T) => envoi(b, T, nom, x)]);
  if (quoi !== 'envois') for (const [n, f] of FICHES) file.push([n, (T) => f(b, T)]);
  const rendu = new Array(file.length); let n = 0;
  await Promise.all([...Array(6)].map(async () => { while (n < file.length) { const k = n++, l = []; const T = (t, c, d) => { c ? ok++ : ko++; l.push((c ? '     ✅ ' : '     ❌ ') + t + (c || !d ? '' : '  → ' + d)); };
    try { await file[k][1](T); } catch (e) { T('scénario interrompu', false, String(e.message).split('\n')[0]); } rendu[k] = '\n▌ ' + file[k][0] + '\n' + l.join('\n'); } }));
  await b.close(); console.log(rendu.join('\n')); console.log('\nRESULTAT : ' + ok + ' reussis, ' + ko + ' echec(s)'); process.exit(ko ? 1 : 0);
})();
