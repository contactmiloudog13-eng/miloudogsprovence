/* Le formulaire de réservation, étape par étape et options ouvertes : axe-core et
 * débordements, à 360, 820 et 1366 px. a11y.js ne voit que la page à l'arrivée. */
const { chromium } = require('playwright-core'); const fs=require('fs');
const axe=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8'); let defauts=0;
const U='http://localhost:8899/reservation.html?service=pension&chiens=2&du=2027-02-06&au=2027-02-13&arr=am&dep=am';
(async()=>{ const b=await chromium.launch({executablePath:process.env.CHROME});
 await Promise.all([[360,740,true],[820,1180,true],[1366,768,false]].map(async([w,h,m])=>{
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:m,hasTouch:m}); const p=await ctx.newPage(); await p.goto(U,{waitUntil:'load'}); await p.waitForTimeout(900);
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'}); await p.evaluate(axe);
  const passe=async(nom)=>{ await p.waitForTimeout(350); const r=await p.evaluate(()=>axe.run(document,{resultTypes:['violations']}).then(r=>r.violations.map(v=>v.id+' ×'+v.nodes.length+' '+v.nodes[0].target)));
   const d=await p.evaluate(()=>{const W=innerWidth; return [...document.querySelectorAll('#resa-form *')].filter(e=>{const c=e.getBoundingClientRect(); return e.offsetParent&&c.width>0&&(c.right>W+1||c.left<-1);}).slice(0,4).map(e=>e.tagName+'.'+e.className+'#'+e.id);});
   if(r.length||d.length) defauts++;
   console.log(w+'px',nom.padEnd(22),r.length?'VIOLATIONS '+r.join(' ; '):'0 violation','|',d.length?'DÉBORDE '+d.join(' ; '):'rien ne dépasse'); };
  await passe('étape 1, prix visible');
  await p.evaluate(()=>{['pickup-home','traitement-on','balade-on','evasion-on'].forEach(i=>{const e=document.getElementById(i); if(e&&!e.checked) e.click();});}); await passe('options ouvertes');
  await p.evaluate(()=>{['pickup-home','traitement-on','balade-on','evasion-on'].forEach(i=>{const e=document.getElementById(i); if(e&&e.checked) e.click();}); [...document.querySelectorAll('.service-tag')].find(t=>t.dataset.kind==='visite').click();}); await passe('visite à domicile');
  await p.focus('.service-tag[data-kind="pension"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  console.log(w+'px','clavier :',await p.evaluate(()=>[...document.querySelectorAll('.service-tag')].filter(t=>t.getAttribute('aria-pressed')==='true').map(t=>t.dataset.kind).join())); await p.evaluate(()=>{document.getElementById('date-fin').value='';calcPrice();}); await passe('étape 1, prix attendu');
  await p.evaluate(()=>{document.getElementById('date-fin').value='2027-02-13';calcPrice();goStep(2);}); await passe('étape 2');
  await p.evaluate(()=>{prenom.value='Essai';tel.value='0600000000';chien.value='Rex';goStep(3);document.getElementById('note-connu').style.display='';}); await passe('étape 3 avec note'); await ctx.close(); }));
 console.log(defauts?defauts+' écran(s) en défaut':'✅ aucun défaut'); await b.close(); process.exit(defauts?1:0); })();
