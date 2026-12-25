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
  const prixApp = await app.evaluate(L => L.map(([s, c, a, ha, d, hd]) => {
    App.resaSvc(s); const m = (i, v) => { document.getElementById(i).value = v; };
    m('r-nb', String(c)); m('r-arr', a); m('r-dep', d); m('r-arrh', ha); m('r-deph', hd); App.resaCalc();
    return +document.getElementById('r-estimate').dataset.total;
  }), CAS.map(([s, c, n, ha, hd, a]) => [s, c, a, ha, fin(a, n), hd]));
  let ko = 0; const lots = 4, kind = { garderie: 'garderie-jour' };
  await Promise.all([...Array(lots).keys()].map(async l => {
    const p = await ctx.newPage(); await p.goto(B + 'reservation.html', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof calcPrice === 'function');
    for (let i = l; i < CAS.length; i += lots) {
      const [s, c, n, ha, hd, a] = CAS[i];
      const t = await p.evaluate(([k, c, a, d, ha, hd]) => {
        document.querySelectorAll('.service-tag.active').forEach(x => x.classList.remove('active'));
        setNbChiens(c); document.querySelectorAll('.service-tag.active').forEach(x => x.classList.remove('active'));
        document.querySelector(`.service-tag[data-kind="${k}"]`).classList.add('active');
        const m = (i, v) => { document.getElementById(i).value = v; }; const [h1, m1] = ha.split(':'), [h2, m2] = hd.split(':');
        m('date-debut', a); m('date-fin', d); m('heure-debut-h', h1); m('heure-debut-m', m1); m('heure-fin-h', h2); m('heure-fin-m', m2); calcPrice();
        return +((document.getElementById('price-total').textContent.replace(/\s/g, '').match(/(\d+(?:,\d+)?)€/) || [])[1] || '0').replace(',', '.');
      }, [kind[s] || s, c, a, fin(a, n), ha, hd]);
      if (t !== prixApp[i] || !t) { ko++; console.log('KO', CAS[i].join(' '), '→ site', t, '€, application', prixApp[i], '€'); }
    }
  }));
  if (err.length) { ko++; console.log('erreurs', err.slice(0, 3)); }
  console.log(ko ? ko + ' écart(s)' : CAS.length + ' gardes comparées : application et site identiques');
  await nav.close(); process.exit(ko ? 1 : 0);
})();
