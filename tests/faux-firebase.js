/* Une fausse base Firebase, en mémoire, pour les tests : elle garde vraiment ce qu'on
 * lui écrit (set remplace, update complète) et refuse les mêmes clés que la vraie.
 *   faux({ base, compte, google }) rend le script à servir à la place du SDK.
 * Dans la page : __B = la base ; __mode = 'ok', 'muette' (ne répond jamais, comme sans
 * réseau) ou 'refuse' (droits insuffisants). __retour() rétablit le réseau.
 * En mode 'ok', droit() applique les règles de la vraie base (celles de juillet, plus ce
 * qu'en disent les commentaires du 4 août 2026) : un visiteur ne lit ni les comptes ni les
 * fiches, un client ne lit que les siennes. Les refus sont notés dans __refus. Si les
 * règles changent dans Firebase, les changer ici.
 *   ouvre(navigateur, page, { …, absente: SDK bloqué, mail: false, rest: { google_avis: … } })
 * (rest = ce que rend la lecture simple de db-rest.js) ouvre une page avec
 * cette base ; la page rendue porte .base, .mails, .recus (accusés) et .err. */
const faux = ({ base = {}, compte = null, google = null, mode = 'ok' } = {}) => `window.firebase=(function(){
  var B=window.__B=${JSON.stringify(base)}, n=0; window.__mode=window.__mode||${JSON.stringify(mode)};
  function clone(v){ return v==null?null:JSON.parse(JSON.stringify(v)); }
  function verif(c){ if(!c||/[.#$\\[\\]]/.test(c)) throw new Error('child failed: path argument was an invalid path = "'+c+'"'); return c.split('/').filter(Boolean); }
  function lit(c){ return verif(c).reduce(function(o,k){ return o==null?null:o[k]; },B); }
  function pose(c,v){ var p=verif(c), k=p.pop(), o=B; p.forEach(function(x){ o=o[x]=(o[x]&&typeof o[x]==='object')?o[x]:{}; });
    if(v&&v['.sv']&&v['.sv'].increment!=null) v=(Number(o[k])||0)+v['.sv'].increment;
    if(v&&typeof v==='object'){ var w={}; Object.keys(v).forEach(function(i){ var y=v[i]; if(y===undefined) throw new Error('set failed: value argument contains undefined in property '+i);
      if(y&&y['.sv']&&y['.sv'].increment!=null) y=(o[k]&&Number(o[k][i])||0)+y['.sv'].increment; if(y!==null) w[i]=clone(y); }); v=w; }
    if(v==null) delete o[k]; else o[k]=v; if(window.__noter) window.__noter(JSON.stringify(B)); clearTimeout(reveil); reveil=setTimeout(function(){ ecoutes.slice().forEach(function(x){ x(); }); },5); }
  var ecoutes=[], reveil;                                       // on('value') est rappelé à chaque écriture, comme la vraie
  function photo(c,v){ var k=c.split('/').pop(); return {key:k,exists:function(){return v!=null&&(typeof v!=='object'||Object.keys(v).length>0);},val:function(){return clone(v);},
    forEach:function(f){ if(v&&typeof v==='object') Object.keys(v).some(function(i){ return f(photo(c+'/'+i,v[i]))===true; }); }}; }
  window.__refus=[];
  function droit(op,c,q){ var u=a.currentUser, p=c.split('/'), n=p[0], moi=!!u&&p[1]===u.uid, la=lit(c);
    if(op==='lit') switch(n){
      case 'gallery_photos': case 'avis': case 'google_avis': case 'closures': case 'site_images': case 'site_config': case 'availability': return true;
      case 'evasion': return p[1]==='config'||p[1]==='sorties'||!!u;
      case 'users': case 'carnets': case 'carnet_requests': return moi;
      case 'clients': case 'phones': case 'sejour_journal': return !!u&&p.length>1;
      case 'announcements': return !!u;
      case 'reservations': return !!u&&((q.par==='userId'&&q.egal===u.uid)||(q.par==='email'&&q.egal===u.email&&u.emailVerified)||(q.par==='parrainage'&&q.egal===((B.users||{})[u.uid]||{}).codeParrain));
      default: return false; }
    switch(n){
      case 'users': case 'carnet_requests': return moi;
      case 'phones': return !!u&&(la==null||la===u.uid);
      case 'clients': return p.length>1;
      case 'reservations': var r=(B.reservations||{})[p[1]]; return p.length>1&&(r==null||(!!u&&(r.userId===u.uid||(!r.userId&&r.email===u.email&&!!u.emailVerified))));
      case 'avis': return !!u&&la==null;
      case 'newsletter': return !!u||la==null;
      case 'google_avis': case 'push_subscriptions': return !!u;
      case 'evasion': return (p[1]==='sorties'&&p[3]==='pris')||((p[1]==='inscriptions'||p[1]==='attente')&&p.length===4&&la==null);
      case 'analytics': return true;
      default: return false; } }
  function agit(f,op,c,q){ var m=window.__mode; if(m==='ok'&&![].concat(c).every(function(x){ return droit(op,x,q||{}); })) { window.__refus.push(op+' '+c); return Promise.reject(new Error('PERMISSION_DENIED: Permission denied')); }
    if(m==='muette') return new Promise(function(ok){ (window.__attente=window.__attente||[]).push(function(){ ok(f()); }); });
    if(m==='refuse') return Promise.reject(new Error('PERMISSION_DENIED: Permission denied')); return new Promise(function(ok,non){ setTimeout(function(){ try{ ok(f()); }catch(e){ non(e); } },5); }); }
  function ref(c,q){ c=c||''; if(c) verif(c); q=q||{};
    function vue(){ var v=c?lit(c):B; if(q.par&&v){ var w={}; Object.keys(v).forEach(function(k){ if(q.egal===undefined||(v[k]||{})[q.par]===q.egal) w[k]=v[k]; }); v=w; } return photo(c,v); }
    var r={ key:c.split('/').pop(), get:function(){return agit(vue,'lit',c,q);}, once:function(e,f){ var p=agit(vue,'lit',c,q); if(f) p.then(f,function(){}); return p; }, on:function(e,f,non){ var x=function(){ f(vue()); }; x.de=r; agit(vue,'lit',c,q).then(function(v){ ecoutes.push(x); f(v); },non||function(){}); return f; }, off:function(){ ecoutes=ecoutes.filter(function(x){ return x.de!==r; }); },
      set:function(v){ verif(c); clone(v); return agit(function(){ pose(c,v); },'ecrit',c); },
      update:function(v){ Object.keys(v).forEach(function(k){ verif((c?c+'/':'')+k); if(v[k]===undefined) throw new Error('update failed: undefined in property '+k); }); return agit(function(){ Object.keys(v).forEach(function(k){ pose((c?c+'/':'')+k,v[k]); }); },'ecrit',c||Object.keys(v)); },
      remove:function(){ return agit(function(){ pose(c,null); },'ecrit',c); }, transaction:function(f){ return agit(function(){ pose(c,f(lit(c))); return {committed:true,snapshot:vue()}; },'ecrit',c); },
      push:function(v){ var x=ref(c+'/-cle'+(++n)); if(v!==undefined){ var p=x.set(v); x.then=function(a,b){ return p.then(function(){ return a&&a({key:x.key}); },b); }; x.catch=function(b){ return p.catch(b); }; } return x; },
      child:function(k){ return ref(c+'/'+k); }, orderByChild:function(k){ return ref(c,Object.assign({},q,{par:k})); }, equalTo:function(v){ return ref(c,Object.assign({},q,{egal:v})); } };
    ['orderByKey','limitToLast','limitToFirst','startAt','endAt'].forEach(function(m){ r[m]=function(){return r;}; }); return r; }
  function personne(x){ return Object.assign({ updateProfile:function(){return Promise.resolve();}, delete:function(){a.currentUser=null;return Promise.resolve();}, sendEmailVerification:function(){return Promise.resolve();}, getIdToken:function(){return Promise.resolve('x');} },x); }
  var suit=[], a={ currentUser:${JSON.stringify(compte)}?personne(${JSON.stringify(compte)}):null, onAuthStateChanged:function(f){ suit.push(f); setTimeout(function(){ f(a.currentUser); },30); return function(){}; },
    signOut:function(){return Promise.resolve();}, setPersistence:function(){return Promise.resolve();}, getRedirectResult:function(){return Promise.resolve({});}, fetchSignInMethodsForEmail:function(m){ return Promise.resolve((window.__comptes||[]).indexOf(m)>=0?['password']:[]); },
    createUserWithEmailAndPassword:function(m){ if((window.__comptes=window.__comptes||[]).indexOf(m)>=0) return Promise.reject({code:'auth/email-already-in-use'}); window.__comptes.push(m); a.currentUser=personne({uid:'n1',email:m,emailVerified:false}); return Promise.resolve({user:a.currentUser}); },
    signInWithPopup:function(){ var g=${JSON.stringify(google)}; a.currentUser=personne(g); return Promise.resolve({user:a.currentUser,additionalUserInfo:{isNewUser:true}}); } };
  var auth=function(){return a;}; auth.Auth={Persistence:{LOCAL:'local'}}; auth.GoogleAuthProvider=function(){ this.setCustomParameters=function(){}; };
  var database=function(){ return {ref:function(c){ return ref(c||''); },useEmulator:function(){}}; }; database.ServerValue={increment:function(x){ return {'.sv':{increment:x}}; },TIMESTAMP:1};
  a.useEmulator=function(){}; window.__retour=function(){ window.__mode='ok'; var l=window.__attente||[]; window.__attente=[]; l.forEach(function(f){ f(); }); };
  return {apps:[1],initializeApp:function(){},app:function(){return {};},auth:auth,database:database};
})();`;

async function ouvre(b, page, o = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'fr-FR', serviceWorkers: 'block' });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.err = []; p.mails = []; p.recus = []; p.base = {}; p.mail = o.mail !== false; p.on('pageerror', e => p.err.push(e.message));
  p.on('dialog', d => { p.alerte = d.message(); d.accept(); });
  await p.exposeFunction('__noter', x => { p.base = JSON.parse(x); });
  let un = true; const sdk = o.absente ? '' : faux(o), B = 'http://localhost:' + (process.env.PORT || 8899) + '/';
  await p.route('**/*', r => { const u = r.request().url();
    if (/firebasejs/.test(u)) { const x = un ? sdk : ''; un = false; return r.fulfill({ contentType: 'application/javascript', body: x }); }
    if (/web3forms/.test(u)) { if (!p.mail) return r.abort(); p.mails.push(r.request().postData() || ''); return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":true}' }); }
    if (/emailjs/.test(u) && r.request().method() === 'GET') return r.fulfill({ contentType: 'application/javascript', body: 'window.emailjs={init(){},send(s,t,v){window.__recu&&window.__recu(JSON.stringify(v));return Promise.resolve({status:200});}};' });
    if (/firebasedatabase|firebaseio/.test(u)) return r.request().method() === 'GET' ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify((o.rest || {})[new URL(u).pathname.slice(1).replace('.json', '')] || null) }) : r.abort();
    return u.startsWith(B) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort(); });
  await p.exposeFunction('__recu', x => { p.recus.push(JSON.parse(x)); });
  await p.goto(B + page, { waitUntil: 'load' }); await p.waitForTimeout(400); return p;
}

module.exports = { faux, ouvre };
