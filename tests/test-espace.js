/* L'espace client, avec un compte et des réservations (base en mémoire). Cette page
 * n'était testée que déconnectée : du 5 août à décembre 2026, elle affichait
 * « Chargement… » à la place des réservations sans qu'aucun test ne le voie.
 * Puis les six écrans de l'application, avec le même compte.
 *   CHROME=<chrome> node tests/test-espace.js */
const { chromium } = require('playwright-core'); const { ouvre } = require('./faux-firebase.js'); const fs = require('fs');
const LOU = { prenom: 'Lou', nom: 'Martin', email: 'lou@exemple.fr', telephone: '06 12 34 56 78', adresse: '1 rue des Pins', codePostal: '13800', ville: 'Istres' };
const j = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const DEVIS = '🏠 2 nuits · du 06/02 au 07/02 — 25€ × 2 | 50€<br>🚗 Transport à domicile — Aller-retour · 8.7 km | 37.4€<br>Total | Total à régler87.4 €<br>🚗 Aller-retour : 12 Rue des Lilas 13800 Istres (8.7 km)';
const X = '<img src=x onerror="window.__xss=1">', R = (s, o) => Object.assign({ userId: 'u1', email: 'lou@exemple.fr', client: LOU, statut: s, service: '🏠 Pension', chien: { nom: "L'As" }, nbChiens: '1 chien', prix: DEVIS, createdAt: Date.now() }, o);
const RESAS = { attente: R('en-attente', { dateArrivee: j(20), dateDepart: j(22) }), venir: R('confirmé', { dateArrivee: j(5), dateDepart: j(7) }), finie: R('confirmé', { dateArrivee: j(-9), dateDepart: j(-7) }), refus: R('refusé', { dateArrivee: j(3), messageRefus: 'Complet ce jour-là' }),
  invite: { email: 'lou@exemple.fr', client: LOU, statut: 'invité', service: '🐕 Promenade', dateArrivee: j(8), prix: '15', createdAt: 5 }, chat: R('confirmé', { dateArrivee: j(-3), dateDepart: j(-1), service: '🏡 Visite', nbChiens: '0 chien', prix: '45' }), pirate: R('invité', { dateArrivee: X, heureArrivee: X, nbChiens: X, service: X, prix: X, messageRefus: X, chien: { nom: X, race: X } }), ["x');window.__xss=1;('"]: R('en-attente', { dateArrivee: j(9), service: 'clé piégée' }) };
let ok = 0, ko = 0; const T = (n, c, d) => { c ? ok++ : ko++; console.log((c ? '  ✅ ' : '  ❌ ') + n + (c || d == null ? '' : '  → ' + String(d).slice(0, 300))); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const p = await ouvre(b, 'espace-client.html', { base: { users: { u1: Object.assign({ chiens: { a: { nom: 'Rex', race: 'Beagle' }, b: { nom: "L'As", espece: 'chat' } } }, LOU) }, reservations: RESAS, sejour_journal: { finie: { e1: { ts: 5, note: X + ' belle balade' } } } }, compte: { uid: 'u1', email: 'lou@exemple.fr', emailVerified: true } });
  await p.waitForTimeout(700); await p.evaluate(() => showTab('reservations', document.getElementById('tab-resa')));
  const cartes = await p.$$eval('.resa-card', l => l.map(e => ({ t: e.innerText.replace(/\s+/g, ' '), avis: e.querySelectorAll('button.btn-avis').length, google: e.querySelectorAll('a[href*="g.page"]').length, wa: e.querySelectorAll('a[href*="wa.me"]').length, annule: e.querySelectorAll('.btn-cancel').length, detail: (e.querySelector('.resa-devis') || {}).textContent || '' })));
  const de = f => cartes.find(c => f.test(c.t)) || {};
  T('toutes ses réservations s\'affichent', cartes.length === 8, cartes.length + ' carte(s), liste : ' + await p.innerText('#resa-list'));
  T('le total est lisible, en euros français', /87,40 €/.test(de(/En attente/).t) && !/\|/.test(de(/En attente/).t), de(/En attente/).t);
  T('le détail du prix, une ligne par poste', /2 nuits/.test(de(/En attente/).detail) && /37,40€/.test(de(/En attente/).detail) && /8,7 km/.test(de(/En attente/).detail) && !/Total/.test(de(/En attente/).detail.replace('Le détail du prix', '')), de(/En attente/).detail);
  const venir = cartes.filter(c => /Confirmée/.test(c.t) && c.wa), finies = cartes.filter(c => /Confirmée/.test(c.t) && c.avis);
  T('une garde à venir : pas d\'avis demandé, un contact pour changer', venir.length === 1 && !venir[0].google && !venir[0].avis, JSON.stringify(venir)); T('une garde finie : avis Google et avis sur le site', finies.length === 2 && finies.every(c => c.google === 1 && !c.wa), JSON.stringify(finies));
  T('un chat gardé chez lui : « 45 € », pas de « 0 chien »', /45 €/.test(de(/Visite/).t) && !/0 chien/.test(de(/Visite/).t), de(/Visite/).t); T('une demande faite sans compte est retrouvée, et peut s\'annuler', p.base.reservations.invite.userId === 'u1' && de(/Promenade/).annule === 1, JSON.stringify(p.base.reservations.invite)); T('un refus montre son message', /Complet ce jour-là/.test(de(/Refusée/).t), de(/Refusée/).t); T('le journal du séjour s\'affiche', /belle balade/.test(await p.innerText('#resa-list')), '');
  await p.evaluate(() => document.querySelectorAll('.btn-cancel').forEach(x => x.getAttribute('onclick').includes('piégée') || 0)); await p.waitForTimeout(200);
  T('rien de ce que tape un client ne s\'exécute', await p.evaluate(() => !window.__xss && !document.querySelector('#resa-list img[src="x"], .chien-mini-card img[src="x"]')), 'code exécuté');
  for (const x of await p.$$('.btn-cancel')) if (/xss/.test(await x.getAttribute('onclick'))) await x.click(); await p.waitForTimeout(200); T('une clé piégée non plus', !(await p.evaluate(() => window.__xss)), 'code exécuté');
  await p.click('button.btn-avis >> nth=0'); await p.waitForTimeout(150); T('la fenêtre d\'avis s\'ouvre', await p.isVisible('#avis-modal') && /Pension|Visite/.test(await p.innerText('#avis-modal-sub')), ''); await p.fill('#avis-texte', 'Très bien'); await p.click('#avis-modal .btn-save'); await p.waitForTimeout(300); T('l\'avis est enregistré', Object.keys(p.base.avis || {}).length === 1, await p.innerText('#avis-feedback')); await p.waitForTimeout(1600);
  // ── Ses animaux ──
  await p.evaluate(() => { const t = [...document.querySelectorAll('.dash-tab')].find(x => /chien|anima/i.test(x.getAttribute('onclick') || '')); t.click(); }); await p.waitForTimeout(150);
  T('ses deux animaux s\'affichent', (await p.$$eval('.chien-mini-name', l => l.map(e => e.textContent).join())) === "Rex,L'As", await p.$$eval('.chien-mini-name', l => l.map(e => e.textContent).join()));
  await p.click('.chien-mini-card:has-text("L\'As")'); T('on passe d\'une fiche à l\'autre', await p.inputValue('#c-nom') === "L'As" && await p.inputValue('#c-espece') === 'chat', '');
  await p.fill('#c-race', 'Européen'); await p.click('#btn-save-chien'); await p.waitForTimeout(250); T('une fiche modifiée est enregistrée', p.base.users.u1.chiens.b.race === 'Européen' && Object.keys(p.base.users.u1.chiens).length === 2, JSON.stringify(p.base.users.u1.chiens));
  await p.click('.btn-add-chien'); T('« Ajouter » ouvre une fiche vide', await p.inputValue('#c-nom') === '' && await p.inputValue('#c-espece') === 'chien' && await p.$$eval('.chien-mini-card.active', l => l.length) === 0, ''); await p.fill('#c-nom', 'Max'); await p.click('#btn-save-chien'); await p.waitForTimeout(250); T('le nouvel animal est ajouté', Object.values(p.base.users.u1.chiens).map(c => c.nom).join() === "Rex,L'As,Max", JSON.stringify(p.base.users.u1.chiens));
  // ── Son profil ──
  await p.evaluate(() => { [...document.querySelectorAll('.dash-tab')].find(x => /profil/i.test(x.getAttribute('onclick') || '')).click(); }); await p.fill('#f-ville', 'Fos-sur-Mer'); await p.click('#btn-save-profile'); await p.waitForTimeout(250); T('le profil se modifie', p.base.users.u1.ville === 'Fos-sur-Mer', p.base.users.u1.ville);
  T('aucune erreur JavaScript', !p.err.length, p.err.join(' | '));
  // ── Accessibilité et débordements de chaque onglet, avec des données ──
  const axe = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8'); await p.evaluate(axe);
  for (const id of await p.$$eval('.dash-tab', l => l.filter(e => e.offsetParent).map((e, i) => { e.dataset.n = i; return i; }))) { await p.click('.dash-tab[data-n="' + id + '"]'); await p.waitForTimeout(600);
    const r = await p.evaluate(async () => ({ v: (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(v => v.id + ' ' + v.nodes[0].target + ' ' + (v.nodes[0].any[0] || {}).message), d: document.documentElement.scrollWidth - innerWidth })); T('onglet « ' + (await p.innerText('.dash-tab[data-n="' + id + '"]')).trim() + ' » : accessible, sans débordement', !r.v.length && r.d <= 0, JSON.stringify(r)); }
  // ── L'application, avec le même compte ──
  const m = await ouvre(b, 'app/index.html', { base: { users: { u1: LOU }, reservations: Object.assign({ annulee: R('annulée', { dateArrivee: j(2) }) }, RESAS), avis: { v: { nom: X, texte: X, note: 5, ts: 1 } }, gallery_photos: { g: { url: 'x.webp', caption: X, ts: 1 } } }, compte: { uid: 'u1', email: 'lou@exemple.fr', emailVerified: true } });
  await m.waitForFunction(() => typeof App !== 'undefined' && App.getUser && App.getUser() && App.getResaList().length); await m.waitForTimeout(400);
  for (const v of ['home', 'reservation', 'chiens', 'galerie', 'avis', 'profil']) { await m.evaluate(v => App.go(v), v); await m.waitForTimeout(250); const t = (await m.innerText('#view-' + v)).replace(/\s+/g, ' ');
    if (v === 'home') T('application : le prochain séjour est une garde confirmée, pas un refus', /prochain séjour 📅 🏠 Pension ✅/i.test(t), t.slice(0, 200)); if (v === 'reservation') T('application : statuts et montant lisibles', /Annulée/.test(t) && /Refusée/.test(t) && /Montant 87,40 €/.test(t) && !/\| 50€/.test(t), t.slice(-500));
    T('application, écran « ' + v + ' » : ni erreur, ni débordement, ni code exécuté', !m.err.length && await m.evaluate(() => !window.__xss && document.documentElement.scrollWidth <= innerWidth), m.err.join(' | ')); }
  await b.close(); console.log('\nRESULTAT : ' + ok + ' reussis, ' + ko + ' echec(s)'); process.exit(ko ? 1 : 0);
})();
