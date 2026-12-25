/* Accessibilité de ce qui s'ouvre ou n'apparaît qu'en faisant défiler : barre du bas,
 * menu, robot, questions, photo en grand, recherche de commune. a11y.js ne voit que la
 * page telle qu'elle arrive : une barre trop pâle est restée ainsi des mois.
 *   CHROME=<chrome> node tests/a11y-ouvert.js                 les pages types
 *   CHROME=<chrome> node tests/a11y-ouvert.js --defile a.html  seulement défilées (rapide) */
const { chromium } = require('playwright-core'); const { ouvre } = require('./faux-firebase.js'); const fs = require('fs');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8'); let ko = 0;
const passe = async (p, n) => { await p.waitForTimeout(650); if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(AXE); const r = await p.evaluate(async () => ({ v: (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(v => v.id + ' (' + v.nodes.length + ') ' + v.nodes.slice(0, 3).map(x => x.target + ' « ' + x.html.slice(0, 100) + ' » ' + ((x.any[0] || {}).message || '').slice(0, 150)).join(' || ')), d: document.documentElement.scrollWidth - innerWidth })); const mal = r.v.length || r.d > 0 || p.err.length; if (mal) ko++; if (mal || !DEFILE) console.log((mal ? '❌ ' : '✅ ') + n + (r.d > 0 ? ' déborde de ' + r.d : '') + (p.err.length ? ' ERREUR ' + p.err[0] : '') + (r.v.length ? '\n     ' + r.v.join('\n     ') : '')); };
const DEFILE = process.argv.includes('--defile'), CHOIX = process.argv.slice(2).filter(x => x !== '--defile');
const PAGES = CHOIX.length ? CHOIX : ['index.html', 'services.html', 'faq.html', 'zone-desservie.html', 'galerie.html', 'garde-chien-istres.html', 'garde-chat-domicile.html'];
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  for (const f of PAGES) { const p = await ouvre(b, f);
    const h = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 700) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(40); }
    await p.evaluate(() => scrollTo(0, 1500)); await passe(p, f + ' défilée'); if (DEFILE) { await p.context().close(); continue; }
    const m = await p.$('.nav-burger, .hamburger, #burger, .menu-btn, .nav-toggle'); if (m && await m.isVisible()) { await p.evaluate(() => scrollTo(0, 0)); await m.click(); await passe(p, f + ' menu ouvert'); const pl = await p.$('.nav-plus-btn, .plus-btn, [data-plus]'); if (pl && await pl.isVisible()) { await pl.click(); await passe(p, f + ' menu « Plus »'); } await m.click(); }
    const r = await p.$('#mdp-btn'); if (r && await r.isVisible()) { await r.click(); await p.waitForTimeout(400); const i = await p.$('#mdp-input, #mdp-box input'); if (i) { await i.fill('Combien coûte une nuit ?'); await i.press('Enter'); await p.waitForTimeout(1200); } await passe(p, f + ' robot ouvert'); await r.click().catch(() => 0); }
    if (/faq/.test(f)) { await p.evaluate(() => document.querySelectorAll('.faq-q, .faq-item button').forEach(x => x.click())); await passe(p, f + ' questions ouvertes'); }
    if (/zone/.test(f)) { await p.fill('#z-ville', 'Pélissanne'); await passe(p, f + ' commune trouvée'); await p.fill('#z-ville', 'Paris'); await passe(p, f + ' commune inconnue'); }
    if (/galerie/.test(f)) { const g = await p.$('.gal-item img, .fan-card'); if (g) { await g.scrollIntoViewIfNeeded(); await g.click({ force: true }); await passe(p, f + ' photo en grand'); } }
    await p.context().close(); }
  await b.close(); console.log('\nRESULTAT : ' + ko + ' état(s) en défaut'); process.exit(ko ? 1 : 0); })();
