/* Menu du haut : une seule ligne, rien de coupé, à 21 largeurs et dans 3 états
   (visiteur, cliente connectée, Firebase absent).   node tests/menu.js [dossier-captures] */
const { chromium } = require('playwright-core');
const PORT = process.env.PORT || 8899, CAPTURES = process.argv[2];
const STUB = `window.firebase={apps:[],initializeApp:function(){},
    auth:Object.assign(function(){return{setPersistence:function(){return Promise.resolve();},onAuthStateChanged:function(cb){setTimeout(function(){cb(window.__faussSession||null);},600);},
                            getRedirectResult:function(){return Promise.resolve(null);}};},{Auth:{Persistence:{LOCAL:'local',SESSION:'session',NONE:'none'}},Persistence:{LOCAL:'local',SESSION:'session',NONE:'none'},GoogleAuthProvider:function(){}}),
    database:function(){return{ref:function(){return{get:function(){return Promise.resolve({exists:function(){return true;},val:function(){return {prenom:'Lilou'};}});},
      once:function(){return Promise.resolve({val:function(){return null;},exists:function(){return false;},forEach:function(){}});},
      on:function(){},orderByChild:function(){return this;}};}};}};`;
const LARGEURS = [761, 820, 1000, 1023, 1024, 1100, 1129, 1130, 1180, 1219, 1220, 1280, 1366, 1399, 1400, 1440, 1536, 1600, 1760, 1761, 1920];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' }); let ko = 0;
  await Promise.all(['absent', 'visiteur', 'cliente'].map(async (etat) => {
    const c = await b.newContext({ viewport: { width: 1350, height: 700 } }), p = await c.newPage();
    await p.route('**/firebasejs/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: etat === 'absent' ? 'window.firebase=undefined;' : STUB }));
    await p.goto('http://localhost:' + PORT + '/services.html', { waitUntil: 'load' }); await p.waitForTimeout(900);
    if (etat !== 'absent') await p.evaluate((x) => { if (x) _dessinerConnecte('Marie-Christine'); else _updateNav(null); }, etat === 'cliente');
    for (const w of LARGEURS) {
      await p.setViewportSize({ width: w, height: 700 }); await p.waitForTimeout(50);
      const r = await p.evaluate(() => {
        const n = document.querySelector('nav'), R = (e) => e.getBoundingClientRect();
        const E = [n.querySelector('.nav-logo'), ...n.querySelectorAll('.nav-links>li>a'), ...n.querySelectorAll('#nav-desktop-auth>*'), n.querySelector('.nav-cta'), n.querySelector('.hamburger')]
          .filter((e) => e && e.offsetParent).map(R).sort((x, y) => x.left - y.left);
        let ecart = 99; for (let i = 1; i < E.length; i++) ecart = Math.min(ecart, E[i].left - E[i - 1].right);
        return { elements: E.length, hauteur: Math.max(...E.map((e) => Math.round(e.height))), ecart: Math.round(ecart), droite: Math.round(innerWidth - E[E.length - 1].right), deborde: document.documentElement.scrollWidth - innerWidth };
      });
      const mauvais = r.hauteur > 46 || r.ecart < 8 || r.droite < 10 || r.deborde > 0;
      if (mauvais) { ko++; console.log('❌', etat, w + ' px', JSON.stringify(r)); }
      if (CAPTURES && [820, 1024, 1366].includes(w)) await p.screenshot({ path: CAPTURES + '/m-' + etat + '-' + w + '.png', clip: { x: 0, y: 0, width: w, height: 90 } });
    }
    if (CAPTURES && etat === 'visiteur') { await p.setViewportSize({ width: 820, height: 1100 }); await p.click('.hamburger'); await p.waitForTimeout(500); await p.screenshot({ path: CAPTURES + '/m-ouvert.png' }); }
    await c.close();
  }));
  console.log(ko ? ko + ' défaut(s)' : '✅ menu sur une ligne, rien de coupé : ' + LARGEURS.length + ' largeurs × 3 états');
  await b.close(); process.exit(ko ? 1 : 0);
})();
