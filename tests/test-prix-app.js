/* L'application (app/) et le site doivent annoncer le même prix pour la même garde.
   node tests/test-prix-app.js      (serveur de test sur :8899)
   Firebase et le réseau sont simulés : rien n'est lu ni écrit ailleurs. */
const { chromium } = require('playwright');
const B = process.env.BASE || 'http://localhost:8899/';
// service, chiens, arrivée, heure, départ, heure
const CAS = [];
for (const chiens of [1, 2, 3]) for (const [ha, hd] of [['09:00', '08:00'], ['09:00', '10:30'], ['17:00', '10:00'], ['19:00', '17:30'], ['13:30', '13:45']])
  for (const n of [1, 3, 7]) CAS.push(['pension', chiens, n, ha, hd, '2027-05-10']);
CAS.push(['pension', 1, 3, '17:00', '10:00', '2027-12-23'], ['pension', 2, 4, '10:00', '17:00', '2027-12-30'], ['test24', 1, 1, '10:00', '10:00', '2027-05-10'], ['test24', 2, 1, '16:00', '16:00', '2027-05-10'],
  ['garderie', 1, 0, '08:30', '18:00', '2027-05-10'], ['garderie', 2, 0, '08:30', '17:00', '2027-05-10']);
// Septième valeur : chiens sous traitement (2 € par jour et par chien)
CAS.push(['pension', 1, 7, '09:00', '08:00', '2027-05-10', 1], ['pension', 2, 3, '17:00', '10:00', '2027-05-10', 1], ['pension', 3, 7, '09:00', '17:00', '2027-05-10', 3], ['test24', 1, 1, '10:00', '10:00', '2027-05-10', 1], ['pension', 1, 5, '09:00', '08:00', '2026-12-31', 1], ['garderie', 2, 0, '08:30', '17:00', '2027-05-10', 2]);
const fin = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const FAUX = () => {
  const snap = { val: () => null, exists: () => false, forEach: () => {}, key: null };
  const ref = () => { const r = { on: (e, cb) => { setTimeout(() => cb && cb(snap), 0); return r; }, off: () => {}, once: () => Promise.resolve(snap), get: () => Promise.resolve(snap), push: () => { throw Error('écriture interdite en test'); },
    orderByChild: () => r, equalTo: () => r, limitToLast: () => r, limitToFirst: () => r, child: () => r, update: () => Promise.reject(Error('non')), set: () => Promise.reject(Error('non')) }; return r; };
  const auth = () => ({ setPersistence: () => Promise.resolve(), onAuthStateChanged: () => {}, currentUser: null, getRedirectResult: () => Promise.resolve({}) }); auth.Auth = { Persistence: { LOCAL: 'local' } }; auth.GoogleAuthProvider = function () {};
  window.firebase = { apps: [1], initializeApp: () => {}, auth, database: () => ({ ref }) };
};
(async () => {
  const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
  const app = await ctx.newPage(), err = []; app.on('pageerror', e => err.push(e.message)); await app.addInitScript(FAUX);
  await app.goto(B + 'app/index.html', { waitUntil: 'load' });
  await app.evaluate(() => App.renderReservation());
  const prixApp = await app.evaluate(L => L.map(([s, c, a, ha, d, hd, tr]) => {
    App.resaSvc(s); const m = (i, v) => { document.getElementById(i).value = v; };
    m('r-nb', String(c)); m('r-arr', a); m('r-dep', d); m('r-arrh', ha); m('r-deph', hd); document.getElementById('r-trait').checked = !!tr; App.resaTrait(); if (tr) m('r-trait-nb', String(tr)); App.resaCalc();
    return +document.getElementById('r-estimate').dataset.total;
  }), CAS.map(([s, c, n, ha, hd, a, tr]) => [s, c, a, ha, fin(a, n), hd, tr]));
  let ko = 0; const lots = 4, kind = { garderie: 'garderie-jour' };
  await Promise.all([...Array(lots).keys()].map(async l => {
    const p = await ctx.newPage(); await p.goto(B + 'reservation.html', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof calcPrice === 'function');
    for (let i = l; i < CAS.length; i += lots) {
      const [s, c, n, ha, hd, a, tr] = CAS[i];
      const t = await p.evaluate(([k, c, a, d, ha, hd, tr]) => {
        document.querySelectorAll('.service-tag.active').forEach(x => x.classList.remove('active'));
        setNbChiens(c); document.querySelectorAll('.service-tag.active').forEach(x => x.classList.remove('active'));
        document.querySelector(`.service-tag[data-kind="${k}"]`).classList.add('active');
        const m = (i, v) => { document.getElementById(i).value = v; }; const [h1, m1] = ha.split(':'), [h2, m2] = hd.split(':');
        m('date-debut', a); m('date-fin', d); m('heure-debut-h', h1); m('heure-debut-m', m1); m('heure-fin-h', h2); m('heure-fin-m', m2); syncOptions(); toggleTraitement(!!tr); if (tr) m('traitement-nb', String(tr)); calcPrice();
        return +((document.getElementById('price-total').textContent.replace(/\s/g, '').match(/(\d+(?:,\d+)?)€/) || [])[1] || '0').replace(',', '.');
      }, [kind[s] || s, c, a, fin(a, n), ha, hd, tr]);
      if (t !== prixApp[i] || !t) { ko++; console.log('KO', CAS[i].join(' '), '→ site', t, '€, application', prixApp[i], '€'); }
    }
  }));
  // Adresse d'une visite et d'un transport : connue, introuvable, service en panne. Elle ne bloque jamais la demande.
  const lieu = (label, score) => ({ features: [{ properties: { label, city: 'Istres', postcode: '13800', score }, geometry: { coordinates: [4.987, 43.513] } }] });
  for (const [nom, rep, attendu] of [['connue', lieu('12 Rue des Lilas 13800 Istres', 0.95), /déplacement|récupération/], ['introuvable', { features: [] }, /Adresse notée/], ['en panne', null, /Adresse notée/]]) {
    const J = (r, x) => x ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) }) : r.abort();
    await app.unroute(/geopf|osrm/).catch(() => {}); await app.route(/geopf/, r => J(r, rep)); await app.route(/osrm/, r => J(r, { routes: [{ distance: 12000, duration: 700 }] }));
    for (const [svc, champ, res] of [['visite', 'v-addr', 'v-addr-res'], ['pension', 'r-pickup-addr', 'r-pickup-res']]) {
      await app.evaluate(([svc, champ]) => { App.renderReservation(); App.resaSvc(svc); if (svc === 'pension') { document.getElementById('r-pickup').checked = true; App.resaPickup(); }
        const e = document.getElementById(champ); e.value = '12 rue des lilas <b>istres</b>'; e.dispatchEvent(new Event('change')); }, [svc, champ]);
      await app.waitForTimeout(350);
      const t = await app.evaluate(([svc, res]) => { if (svc === 'visite') { document.getElementById('v-start').value = '2027-02-06'; document.getElementById('v-end').value = '2027-02-08'; App.resaCalc(); } else { document.getElementById('r-chien').value = 'Rex'; document.getElementById('r-arr').value = '2027-02-06'; document.getElementById('r-dep').value = '2027-02-08'; App.resaCalc(); }
        App.resaSubmit().catch(() => {}); return document.getElementById(res).textContent + ' | ' + document.getElementById('r-msg-out').textContent; }, [svc, res]);
      const bon = attendu.test(t) && !/Indiquez|se calcule/.test(t); if (!bon) ko++;
      console.log((bon ? '  ✅ ' : '  ❌ ') + 'application, ' + svc + ', adresse ' + nom + '  → ' + t.slice(0, 120));
    }
  }
  if (err.length) { ko++; console.log('erreurs', err.slice(0, 3)); }
  console.log(ko ? ko + ' écart(s)' : CAS.length + ' gardes comparées : application et site identiques');
  await nav.close(); process.exit(ko ? 1 : 0);
})();
