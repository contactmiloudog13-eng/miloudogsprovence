/* Le simulateur de l'accueil et le formulaire doivent annoncer le même prix.
   node tests/test-simulateur.js   (serveur de test sur :8899)
   Compare les deux sur 1 à 14 nuits × 1 à 3 chiens × arrivée et départ matin / après-midi. */
const { chromium } = require('playwright');
const B = process.env.BASE || 'http://localhost:8899/';
(async () => {
  const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
  const a = await ctx.newPage(); await a.goto(B + 'index.html', { waitUntil: 'domcontentloaded' });
  await a.waitForFunction(() => typeof simuCalc === 'function');
  const cas = [];
  for (const nuits of [1, 2, 3, 4, 7, 10, 14]) for (const chiens of [1, 2, 3]) for (const arr of ['am', 'pm']) for (const dep of ['am', 'pm']) cas.push({ nuits, chiens, arr, dep });
  const simu = await a.evaluate(cas => cas.map(c => {
    const s = (i, v) => { const e = document.getElementById(i); e.value = String(v); if (e.value !== String(v)) { const o = document.createElement('option'); o.value = v; e.appendChild(o); e.value = String(v); } };
    s('simu-nuits', c.nuits); s('simu-chiens', c.chiens); s('simu-arr', c.arr); s('simu-dep', c.dep); simuCalc();
    return { total: document.getElementById('simu-total').textContent.trim(), lien: document.getElementById('simu-lien').getAttribute('href') };
  }), cas);
  let ko = 0; const lots = 4, idx = [...cas.keys()];
  await Promise.all([...Array(lots).keys()].map(async l => {
    const p = await ctx.newPage();
    for (const i of idx.filter(x => x % lots === l)) {
      const c = cas[i], d = new Date(Date.UTC(2027, 4, 11)), f = new Date(d); f.setUTCDate(f.getUTCDate() + c.nuits);
      const iso = x => x.toISOString().slice(0, 10);
      await p.goto(B + simu[i].lien + '&du=' + iso(d) + '&au=' + iso(f), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => /\d+ €/.test((document.getElementById('price-total') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
      const t = await p.evaluate(() => ((document.getElementById('price-total').textContent.match(/(\d+)\s*€/) || [])[1] || '?') + '€');
      if (t !== simu[i].total) { ko++; console.log('KO', JSON.stringify(c), 'accueil', simu[i].total, 'formulaire', t); }
    }
  }));
  console.log(ko ? ko + ' écart(s)' : cas.length + ' cas : le simulateur et le formulaire donnent le même prix');
  await nav.close(); process.exit(ko ? 1 : 0);
})();
