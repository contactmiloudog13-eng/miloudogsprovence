/* Les prix écrits dans les articles et les pages « vacances » sont-ils ceux du formulaire ?
   node tests/test-prix-articles.js   (serveur de test sur :8899)
   À relancer après tout changement de tarif : une ligne « KO » donne la page à corriger
   (outils/articles/*.txt, puis python3 outils/articles.py). */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const B = process.env.BASE || 'http://localhost:8899/', R = path.join(__dirname, '..');
// page, chiens, nuits, arrivée, départ, prix annoncé
const CAS = [];
const grille = { 1: [20, 36, 51], 2: [45, 81, 115], 7: [170, 306, 433], 10: [245, 441, 625], 14: [345, 621, 880], 21: [520, 936, 1326] };
for (const n in grille) grille[n].forEach((p, i) => CAS.push(['prix-pension-chien', i + 1, +n, 'pm', 'am', p]));
[[3, 85, 95], [4, 110, 120], [7, 185, 195], [10, 260, 270], [14, 360, 370]].forEach(([n, a, b]) => {
  CAS.push(['garde-chien-croisiere-marseille', 1, n, 'am', 'am', a]); CAS.push(['garde-chien-croisiere-marseille', 1, n + 1, 'pm', 'am', b]);
});
CAS.push(['pension-chien-aeroport-marseille', 1, 3, 'pm', 'am', 70], ['pension-chien-aeroport-marseille', 1, 8, 'pm', 'pm', 210], ['pension-chien-aeroport-marseille', 1, 15, 'pm', 'am', 370],
  ['pension-chien-sud-de-la-france', 1, 14, 'pm', 'am', 345], ['pension-chien-sud-de-la-france', 2, 14, 'pm', 'am', 621], ['garde-chien-village-des-marques-miramas', 1, 1, 'pm', 'am', 20], ['services', 1, 2, 'pm', 'pm', 60], ['services', 2, 7, 'am', 'am', 333]);
(async () => {
  const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
  let ko = 0; const lots = 4;
  await Promise.all([...Array(lots).keys()].map(async l => {
    const p = await ctx.newPage();
    for (let i = l; i < CAS.length; i += lots) {
      const [page, chiens, nuits, arr, dep, prix] = CAS[i], d = new Date(Date.UTC(2027, 4, 11)), f = new Date(d); f.setUTCDate(f.getUTCDate() + nuits);
      const iso = x => x.toISOString().slice(0, 10);
      await p.goto(`${B}reservation.html?service=pension&chiens=${chiens}&arr=${arr}&dep=${dep}&du=${iso(d)}&au=${iso(f)}`, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => /\d+ €/.test((document.getElementById('price-total') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
      const t = await p.evaluate(() => +((document.getElementById('price-total').textContent.match(/(\d+)\s*€/) || [])[1] || 0));
      const ecrit = fs.readFileSync(path.join(R, page + '.html'), 'utf8').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/(\d) (\d{3}) €/g, '$1$2 €').includes(prix + ' €');
      if (t !== prix || !ecrit) { ko++; console.log('KO', page, `${chiens} chien(s), ${nuits} nuit(s), ${arr}→${dep} : page ${ecrit ? prix : 'sans ' + prix} €, formulaire ${t} €`); }
    }
  }));
  console.log(ko ? ko + ' écart(s)' : CAS.length + ' prix vérifiés : pages et formulaire identiques');
  await nav.close(); process.exit(ko ? 1 : 0);
})();
