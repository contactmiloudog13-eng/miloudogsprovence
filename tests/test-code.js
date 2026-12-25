/* Le code de toutes les pages, sans navigateur : une seconde.
 *   node tests/test-code.js
 * Une fonction écrite dans une balise <script src="…"> n'est jamais lue : c'est ce qui a
 * vidé l'espace client du 5 août à décembre 2026, sans le moindre message. */
const fs = require('fs'), vm = require('vm'), path = require('path'), racine = path.join(__dirname, '..'); let ko = 0, n = 0;
const non = (f, m) => { ko++; console.log('  ❌ ' + f + '  → ' + m); };
for (const d of ['', 'app/']) for (const f of fs.readdirSync(path.join(racine, d)).filter(x => /\.(html|js)$/.test(x))) {
  const t = fs.readFileSync(path.join(racine, d, f), 'utf8'); n++;
  if (/\.js$/.test(f)) { try { new vm.Script(t); } catch (e) { non(d + f, e.message); } continue; }
  let i = 0; for (const [, attr, code] of t.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) { i++;
    const src = (attr.match(/\bsrc="([^"]+)"/) || [])[1];
    if (src) { if (code.trim()) non(d + f, 'du code dans <script src="' + src + '"> : il ne s\'exécute jamais');
      if (!/^(https?:)?\/\//.test(src) && !fs.existsSync(path.join(racine, src[0] === '/' ? '' : d, src.split('?')[0]))) non(d + f, 'script introuvable : ' + src); continue; }
    try { if (/json/.test(attr)) JSON.parse(code); else if (!/type="(module|text\/(?!javascript))/.test(attr)) new vm.Script(code); } catch (e) { non(d + f, 'script n° ' + i + ' : ' + e.message); } }
}
console.log((ko ? '' : '  ✅ ') + n + ' fichiers lus, ' + ko + ' erreur(s)'); process.exit(ko ? 1 : 0);
