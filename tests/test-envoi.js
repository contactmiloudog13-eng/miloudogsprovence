/* Tout ce qu'une demande envoie (base de données, e-mail de confirmation, e-mail à
 * la gérante) pour 11 demandes types, comparé à envoi-reference.json. L'administration
 * lit ces champs : toute différence doit être voulue.
 *   node tests/test-envoi.js             compare
 *   node tests/test-envoi.js --ecrire    enregistre la nouvelle référence
 * Rien ne part : Firebase, EmailJS et Web3Forms sont remplacés par des faux. */
const { chromium } = require('playwright-core'); const fs = require('fs');
const REF = __dirname + '/envoi-reference.json', PORT = process.env.PORT || 8899;
const FAUX=(compte)=>`(function(){ window.__envois={push:function(x){window.__noter(JSON.stringify(x));}}; var B=${JSON.stringify({'users/u1':compte||null})};
 function lit(c){var v=B[c]; if(v===undefined){var p=c.split('/'),k=p.pop(),o=B[p.join('/')]; v=o&&o[k]!==undefined?o[k]:null;} return {exists:()=>v!=null,val:()=>v,forEach:()=>{}};}
 function ref(c){var r={get:()=>Promise.resolve(lit(c)),once:(e,f)=>{var s=lit(c); if(f) f(s); return Promise.resolve(s);},on:(e,f)=>{f&&f(lit(c));},off(){},
  set:v=>{__envois.push(['set',c,v]);return Promise.resolve();},update:v=>{__envois.push(['update',c,v]);return Promise.resolve();},push:v=>{__envois.push(['push',c,v]);return Object.assign(Promise.resolve({key:'k1'}),{key:'k1',set:v=>{__envois.push(['pushset',c,v]);return Promise.resolve();}});},
  transaction:f=>{__envois.push(['transaction',c]);return Promise.resolve({committed:true,snapshot:lit(c)});},child:x=>ref(c+'/'+x),orderByChild:()=>r,orderByKey:()=>r,limitToLast:()=>r,limitToFirst:()=>r,equalTo:()=>r,startAt:()=>r,endAt:()=>r}; return r;}
 var u=${compte?"{uid:'u1',email:'client@exemple.fr',getIdToken:()=>Promise.resolve('x')}":'null'}; var a={currentUser:u,onAuthStateChanged:f=>{setTimeout(()=>f(u),60);return ()=>{};},signOut:()=>Promise.resolve(),setPersistence:()=>Promise.resolve(),getRedirectResult:()=>Promise.resolve(null)};
 var auth=()=>a; auth.Auth={Persistence:{LOCAL:1}}; auth.GoogleAuthProvider=function(){}; var db=()=>({ref}); db.ServerValue={increment:n=>({inc:n}),TIMESTAMP:'ts'}; window.firebase={apps:[1],initializeApp(){},app(){return {}},auth,database:db};})();`;
const P={prenom:'Essai',nom:'Dupont',tel:'0600000000',email:'essai@exemple.fr',chien:'Rex',race:'Beagle'};
const S=[
 ['pension 1 chien, test choisi',{nc:1,s:'pension',d1:'2027-02-06',h1:'09',d2:'2027-02-13',h2:'10',test:['2027-01-20','09']}],
 ['pension 2 chiens, balades, toilettage, message',{nc:2,s:'pension',d1:'2027-03-05',h1:'15',d2:'2027-03-08',h2:'16',bal:1,toil:1,msg:'Peur des orages'}],
 ['pension de loin',{nc:1,s:'pension',d1:'2027-04-10',h1:'14',d2:'2027-04-20',h2:'08',loin:1}],
 ['pension, test déjà fait, Noël',{nc:1,s:'pension',d1:'2027-12-23',h1:'09',d2:'2027-12-27',h2:'09',deja:1}],
 ['garderie journée',{nc:1,s:'garderie-jour',d1:'2027-02-09',h1:'08',h2:'18',deja:1}],
 ['demi-journée',{nc:1,s:'garderie-demi',d1:'2027-02-09',h1:'08',deja:1}],
 ['test 24 h',{nc:1,s:'test24',d1:'2027-02-09',h1:'10'}],
 ['promenade',{nc:1,s:'promenade',d1:'2027-02-09',h1:'10'}],
 ['visite 2 chats',{nc:0,esp:{chat:2},v:['2027-02-06','2027-02-08']}],
 ['pension 1 chien + visite 1 chat',{nc:1,esp:{chat:1},s:'pension',d1:'2027-02-06',h1:'09',d2:'2027-02-08',h2:'09',deja:1,v:['2027-02-06','2027-02-08']}],
 ['client connecté',{nc:1,s:'pension',d1:'2027-02-06',h1:'09',d2:'2027-02-08',h2:'09',compte:{prenom:'Lou',nom:'Essai',telephone:'0611111111',nbResas:2,chien:{nom:'Rex',race:'Beagle'}}}],
];
async function joue(b,c){ const ctx=await b.newContext({viewport:{width:390,height:844}}); const p=await ctx.newPage(); const err=[], notes=[]; await p.exposeFunction('__noter',x=>{notes.push(JSON.parse(x));}); p.on('pageerror',e=>err.push(e.message)); p.on('dialog',d=>{err.push('alerte: '+d.message().slice(0,80)); d.dismiss();});
 let un=true; await p.route(/firebasejs|firebase-app|firebase-database|firebase-auth-compat/,r=>{const x=un?FAUX(c.compte):''; un=false; r.fulfill({contentType:'application/javascript',body:x});});
 await p.route(/firebasedatabase|firebaseio|googleapis|openrouteservice|osrm|script\.google/,r=>r.abort());
 await p.route(/emailjs/,r=>r.request().method()==='GET'?r.fulfill({contentType:'application/javascript',body:'window.emailjs={init(){},send(s,t,v){__envois.push(["emailjs",t,v]);return Promise.resolve({status:200});}};'}):r.abort());
 await p.route(/web3forms/,async r=>{ notes.push(['web3forms','',(r.request().postData()||'').split(/------?WebKit\w+/).map(s=>s.replace(/\r/g,'').trim()).filter(Boolean).map(s=>s.replace(/^Content-Disposition: form-data; /,'').replace(/\n+/,' = '))]); r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"success":true}'}); });
 await p.route(/merci\.html/,r=>r.fulfill({contentType:'text/html',body:'<title>merci</title>'}));
 await p.addInitScript(()=>{ try{sessionStorage.setItem('mdp_acct','1');}catch(e){} });
 await p.goto('http://localhost:'+PORT+'/reservation.html',{waitUntil:'load'}); await p.waitForTimeout(700);
 const r=await p.evaluate(async([c,P])=>{ const dort=ms=>new Promise(r=>setTimeout(r,ms)), $=i=>document.getElementById(i), ev=(e,t)=>e.dispatchEvent(new Event(t,{bubbles:true}));
  if(!c.compte) for(const k in P) $(k).value=P[k]; if(c.msg) $('message').value=c.msg; await dort(50);
  setNbChiens(c.nc); for(const k in (c.esp||{})){ toggleAnimal(k,true); window.__animaux[k]=c.esp[k]; const cb=document.querySelector('#autres-animaux input[onchange*="\''+k+'\'"]'); if(cb) cb.checked=true; } if(typeof majServices==='function') majServices(); await dort(80);
  if(c.s){ const t=document.querySelector('.service-tag[data-kind="'+c.s+'"]'); if(!t.classList.contains('active')) toggleTag(t); } await dort(60);
  if(c.d1){ $('date-debut').value=c.d1; ev($('date-debut'),'input'); ev($('date-debut'),'change'); $('heure-debut-h').value=c.h1; ev($('heure-debut-h'),'change'); if(c.d2){ $('date-fin').value=c.d2; ev($('date-fin'),'input'); } if(c.h2){ $('heure-fin-h').value=c.h2; ev($('heure-fin-h'),'change'); } }
  if(c.v){ $('visite-start').value=c.v[0]; $('visite-end').value=c.v[1]; $('visite-addr').value='1 place de la Mairie, Miramas'; window.__visite.address='1 place de la Mairie, Miramas'; window.__visite.km=0; window.__visite.city='Miramas'; window.__visite.travelPerDay=0; window.__visite.travelTotal=0; visiteRecalc(); }
  await dort(80); if(c.test){ $('test-date').value=c.test[0]; $('test-h').value=c.test[1]; majTestPrealable(); }
  if(c.loin){ $('test-loin').checked=true; testLoin(true); } if(c.deja){ $('test-deja').checked=true; testDejaFait(true); }
  if(c.bal){ $('balade-on').checked=true; baladeToggle($('balade-on')); } if(c.toil){ $('toilettage-on').checked=true; toggleToilettage(true); }
  calcPrice(); await dort(80); goStep(2); await dort(80); goStep(3); await dort(120);
  const etape=[1,2,3].filter(i=>$('step-panel-'+i).style.display!=='none').join(), msg=$('error-msg').style.display!=='none'?$('error-msg').textContent:'';
  $('cgv-accept').checked=true; $('sante-accept').checked=true; setTimeout(()=>submitReservation(),30);
  return {etape,msg,total:($('price-total').innerText.match(/\d+[,.]?\d* €/)||[])[0]}; },[c,P]).catch(e=>({plante:String(e).slice(0,120)}));
 await p.waitForTimeout(1500); r.E=notes; r.fin=p.url().replace(/^.*\//,'').slice(0,40); await ctx.close(); r.err=err; return r; }
// Les instants changent à chaque essai ; la clé du service d'e-mail n'a rien à faire ici
const net = r => (r.E || []).map(e => JSON.parse(JSON.stringify(e).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '(instant)').replace(/(name=\\"access_key\\" = )[^"]+/g, '$1(clé)'),
  // L'adresse exacte est confidentielle : jamais dans un fichier du dépôt, qui est public
  (k, v) => k === 'adresse' && v ? '(confidentielle)' : ['createdAt', 'updatedAt', 'date', 'dateLisible', 'timestamp'].includes(k) ? undefined : v)).map(x => JSON.stringify(x, null, 1)).sort();
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
  const vu = {}; let ko = 0; const file = S.slice();
  await Promise.all([0, 1, 2, 3].map(async () => { let x; while ((x = file.shift())) { const r = await joue(b, x[1]); vu[x[0]] = { etape: r.etape, message: r.msg, total: r.total, arrivee: r.fin, erreurs: r.err, envois: net(r).map(t => JSON.parse(t)) }; } }));
  await b.close();
  if (process.argv.includes('--ecrire')) { fs.writeFileSync(REF, JSON.stringify(Object.fromEntries(S.map(([n]) => [n, vu[n]])), null, 1) + '\n'); console.log('référence enregistrée : ' + S.length + ' demandes'); return; }
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  for (const [n] of S) {
    const a = JSON.stringify(ref[n], null, 1).split('\n'), z = JSON.stringify(vu[n], null, 1).split('\n');
    const d = a.map((l, i) => l === z[i] ? null : '     attendu ' + l.trim().slice(0, 140) + '\n     obtenu  ' + (z[i] || '').trim().slice(0, 140)).filter(Boolean);
    const ok = !d.length && a.length === z.length && vu[n].etape === '3' && vu[n].envois.length > 0; if (!ok) ko++;
    console.log((ok ? '  ✅ ' : '  ❌ ') + n + '  → ' + vu[n].total + ', ' + vu[n].envois.length + ' envois'); d.slice(0, 6).forEach(l => console.log(l));
  }
  console.log('\n' + (ko ? ko + ' demande(s) différente(s)' : S.length + ' demandes identiques à la référence')); process.exit(ko ? 1 : 0);
})();
