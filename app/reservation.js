/* ============================================================
   Milou Dogs — Vue « Réserver » v2
   Toutes les fonctionnalités du site : tarifs pilotés depuis
   l'admin (site_config/tarifs), visite à domicile tous animaux
   (période du/au + fréquence /jour ou /semaine), récupération à
   domicile, remises multi-animaux, disponibilités en
   direct, devis détaillé, journal de séjour, factures.
   ============================================================ */
(function () {
  const esc = App.esc;
  const db = App._db();

  /* ── Tarifs pilotés depuis l'admin (temps réel) ── */
  const T = {
    pension: 25, garderie: 20, demi: 10, promenade: 15, toilettage: 30,
    remise2: 10, remise3: 15,
    deplMiramas: 0, deplFixe: 10, deplKm: 0.5,
    vChien: 15, vChat: 12, vFuret: 13, vPoules: 13, vLapin: 10,
    vRongeur: 10, vOiseau: 10, vTortue: 10, vPoisson: 8, vSupp1h: 5
  };
  try {
    db.ref('site_config/tarifs').on('value', (s) => {
      const t = s.val() || {};
      Object.keys(t).forEach((k) => { if (t[k] != null && k in T) T[k] = Number(t[k]); });
      if (t.visite != null && t.vChien == null) T.vChien = Number(t.visite);
      if (document.getElementById('r-estimate')) updateEstimate();
    });
  } catch (e) {}

  const ANIMALS = [
    { id: 'chien', n: '🐶 Chien', k: 'vChien' }, { id: 'chat', n: '🐱 Chat', k: 'vChat' },
    { id: 'furet', n: '🦡 Furet', k: 'vFuret' }, { id: 'poules', n: '🐔 Poules / basse-cour', k: 'vPoules' },
    { id: 'lapin', n: '🐰 Lapin', k: 'vLapin' }, { id: 'rongeur', n: '🐹 Rongeur', k: 'vRongeur' },
    { id: 'oiseau', n: '🦜 Oiseau', k: 'vOiseau' }, { id: 'tortue', n: '🐢 Tortue / reptile', k: 'vTortue' },
    { id: 'poisson', n: '🐠 Poissons', k: 'vPoisson' }
  ];

  function SERVICES() {
    return [
      { id: 'pension', label: '🏠 Pension (nuit & journée)', price: T.pension, unit: 'nuit', range: true },
      { id: 'garderie', label: '☀️ Garderie journée', price: T.garderie, unit: 'jour', range: true },
      { id: 'demi', label: '🌤️ Garderie demi-journée', price: T.demi, unit: 'fixe', range: false },
      { id: 'test24', label: '🐣 Test 24 h', price: T.pension, unit: 'nuit', range: true },
      { id: 'promenade', label: '🦮 Promenade', price: T.promenade, unit: 'fixe', range: false },
      { id: 'toilettage', label: '🛁 Toilettage', price: T.toilettage, unit: 'fixe', range: false },
      { id: 'visite', label: '🏡 Visite à domicile', price: 0, unit: 'visite', range: false }
    ];
  }
  let _svc = null;
  // Traitement à donner : € par jour et par chien, gratuit pour une garde commencée avant TRAIT_DES (comme sur le site)
  const TRAIT = 2, TRAIT_DES = '2027-01-01';
  const V = { animal: 'chien', dur: 30, freq: 1, unit: 'jour', km: null, city: '', address: '' };
  const PK = { on: false, km: null, city: '', address: '', price: 0 };

  /* ── Géocodage (BAN) + distance depuis chez Milou ── */
  const HOME = atob('NS4wMTMzNzMsNDMuNTcwMTc2').split(',').map(Number);   // position confidentielle, jamais en clair
  function havKm(a, b) {
    const R = 6371, dLa = (b[1] - a[1]) * Math.PI / 180, dLo = (b[0] - a[0]) * Math.PI / 180;
    const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * Math.PI / 180) * Math.cos(b[1] * Math.PI / 180) * Math.sin(dLo / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }
  // Service d'adresses de l'IGN (l'ancien, api-adresse.data.gouv.fr, est arrêté depuis
  // le 31 janvier 2026). cb(null) : adresse introuvable ou service en panne ; la
  // demande part quand même, le déplacement est chiffré avec la réponse.
  function geocode(q, cb) {
    let fini = false; const rends = (g) => { if (!fini) { fini = true; clearTimeout(garde); cb(g); } };
    const garde = setTimeout(() => rends(null), 8000);
    fetch('https://data.geopf.fr/geocodage/search?limit=1&lat=43.58&lon=5&q=' + encodeURIComponent(q))
      .then((r) => r.json()).then((j) => {
        const f = j && j.features && j.features[0];
        const loin = f && havKm([5, 43.58], f.geometry.coordinates) > 120;
        if (!f || f.properties.score < (loin ? 0.9 : 0.5)) return rends(null);
        const c = f.geometry.coordinates;
        // Rue mal reconnue mais ville trouvée : on garde l'adresse telle qu'elle est tapée
        const fin = (km) => rends({ km: Math.round(km * 10) / 10, city: f.properties.city || '', label: f.properties.score >= 0.8 ? f.properties.label : propre(q) });
        // Vraie distance par la route, comme sur le site ; à défaut, une estimation
        fetch('https://router.project-osrm.org/route/v1/driving/' + HOME.join(',') + ';' + c.join(',') + '?overview=false&alternatives=3')
          .then((x) => x.json()).then((x) => { const m = metresRoute(x); fin(m ? m / 1000 : havKm(HOME, c) * 1.3); })
          .catch(() => fin(havKm(HOME, c) * 1.3));
      }).catch(() => rends(null));
  }
  // Une adresse tapée part vers l'administration : ni balise ni séparateur de devis
  function propre(q, max) { return String(q).replace(/[<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 160); }
  const NOTEE = '📍 Adresse notée. Le prix du déplacement vous est donné avec notre réponse.';
  /* La plus courte des routes rapides (même choix que reservation.html) */
  function metresRoute(j) {
    const R = (j && j.routes) || []; if (!R.length) return null;
    const vite = Math.min(...R.map((x) => x.duration));
    const ok = R.filter((x) => x.duration <= vite * 1.1);
    return (ok.length ? ok : [R[0]]).sort((a, b) => a.distance - b.distance)[0].distance;
  }
  function travelPrice(km, city) {
    if (/miramas/i.test(city || '')) return T.deplMiramas;
    const ar = Math.round(km * 2 * 10) / 10;
    return Math.round((T.deplFixe + ar * T.deplKm) * 100) / 100;
  }

  /* ── Vue principale ── */
  App.renderReservation = function () {
    const body = document.getElementById('reservation-body');
    const ds = App.getChiens();
    const dogOpts = Object.values(ds).map((d) => '<option value="' + esc(d.nom) + '">' + esc(d.nom) + '</option>').join('');
    const today = new Date().toISOString().slice(0, 10);
    const aniOpts = ANIMALS.map((a) => '<option value="' + a.id + '">' + a.n + ' — dès ' + T[a.k] + '€</option>').join('');

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-title">📅 Nouvelle réservation</div>' +
      '<div class="field"><label id="svc-l">Prestation</label><div id="svc-chips" class="dog-chips" role="group" aria-labelledby="svc-l" style="flex-wrap:wrap;">' +
      SERVICES().map((s) => '<button type="button" class="dog-chip" data-svc="' + s.id + '" onclick="App.resaSvc(\'' + s.id + '\')">' + esc(s.label) + '</button>').join('') +
      '</div></div>' +

      // ── Bloc garde classique ──
      '<div id="r-classic">' +
      '<div class="field"><label for="r-chien">Pour quel animal ?</label>' +
      (dogOpts ? '<select id="r-chien">' + dogOpts + '</select>'
        : '<input type="text" id="r-chien" placeholder="Nom de votre animal"><div style="font-size:.74rem;color:var(--text-muted);margin-top:6px;">💡 Ajoutez son profil dans « Mes animaux » pour transmettre carnet & vaccins.</div>') +
      '</div>' +
      '<div class="field"><label for="r-nb">Nombre de chiens</label><select id="r-nb" onchange="App.resaCalc()">' +
      '<option value="1">1 chien</option><option value="2">2 chiens (−' + (T.remise2 || 10) + '%)</option><option value="3">3 chiens (−' + (T.remise3 || 15) + '%)</option></select></div>' +
      '<div class="row-2">' +
      '<div class="field"><label for="r-arr">Date d\'arrivée</label><input type="date" id="r-arr" min="' + today + '"></div>' +
      '<div class="field"><label for="r-arrh">Heure</label><input type="time" id="r-arrh"></div>' +
      '</div>' +
      '<div class="row-2" id="r-dep-field">' +
      '<div class="field"><label for="r-dep">Date de fin</label><input type="date" id="r-dep" min="' + today + '"></div>' +
      '<div class="field"><label for="r-deph">Heure de départ</label><input type="time" id="r-deph"></div>' +
      '</div>' +
      // Traitement à donner (pension, garderie, test)
      '<div class="field" id="r-trait-wrap" style="display:none;"><label style="display:flex;align-items:center;gap:8px;">' +
      '<input type="checkbox" id="r-trait" style="width:18px;height:18px;" onchange="App.resaTrait()"> 💊 Un traitement à lui donner (' + TRAIT + '€ par jour et par chien, dès le 1ᵉʳ janvier 2027)</label>' +
      '<div id="r-trait-panel" style="display:none;margin-top:8px;">' +
      '<textarea id="r-trait-d" rows="2" maxlength="300" aria-label="Quel traitement, et à quelles heures" placeholder="Lequel, et à quelles heures ? Ex : un comprimé pour le cœur, matin et soir"></textarea>' +
      '<div id="r-trait-nb-l" style="margin-top:8px;"><label for="r-trait-nb">Combien de chiens concernés</label><select id="r-trait-nb" onchange="App.resaCalc()"><option value="1">1 chien</option><option value="2">2 chiens</option><option value="3">3 chiens</option></select></div>' +
      '<div style="font-size:.78rem;color:var(--text-muted);margin-top:6px;line-height:1.6;">À apporter : l\'ordonnance, un pilulier que vous avez rempli jour par jour, et la boîte d\'origine. Sans ordonnance, nous ne donnons rien. <b>🧀 Obligatoire pour un comprimé : de quoi le lui faire avaler</b>, pour tout le séjour. Un Kiri, de la pâtée, du jambon, des friandises à creuser : ce qu\'il accepte déjà chez vous. Sans cela, nous ne pouvons pas donner le comprimé. Pas de piqûre, insuline comprise, ni de soins la nuit. Si le traitement est trop lourd pour nous, nous vous le disons avant de confirmer.</div></div></div>' +
      // Récupération à domicile
      '<div class="field" id="r-pickup-wrap"><label style="display:flex;align-items:center;gap:8px;">' +
      '<input type="checkbox" id="r-pickup" style="width:18px;height:18px;" onchange="App.resaPickup()"> 🚗 Récupération à domicile</label>' +
      '<div id="r-pickup-panel" style="display:none;margin-top:8px;">' +
      '<input type="text" id="r-pickup-addr" aria-label="Votre adresse" placeholder="Votre adresse (ex : 5 rue des Écoles, Istres)" onchange="App.resaPickupAddr()">' +
      '<div id="r-pickup-res" style="font-size:.78rem;color:var(--text-muted);margin-top:6px;"></div></div></div>' +
      '</div>' +

      // ── Bloc visite à domicile ──
      '<div id="r-visite" style="display:none;">' +
      '<div class="field"><label for="v-animal">Quel animal dois-je garder ?</label><select id="v-animal" onchange="App.resaCalc()">' + aniOpts + '</select></div>' +
      '<div class="field"><label id="dur-l">Durée par passage</label><div class="dog-chips" role="group" aria-labelledby="dur-l">' +
      '<button type="button" class="dog-chip active" id="v-d30" onclick="App.resaDur(30)">30 min</button>' +
      '<button type="button" class="dog-chip" id="v-d60" onclick="App.resaDur(60)">1 heure (+' + T.vSupp1h + '€)</button></div></div>' +
      '<div class="row-2">' +
      '<div class="field"><label for="v-start">Du (1ᵉʳ passage)</label><input type="date" id="v-start" min="' + today + '" onchange="App.resaCalc()"></div>' +
      '<div class="field"><label for="v-end">Au (dernier)</label><input type="date" id="v-end" min="' + today + '" onchange="App.resaCalc()"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label for="v-freq">Passages</label><select id="v-freq" onchange="App.resaCalc()"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></div>' +
      '<div class="field"><label for="v-unit">Fréquence</label><select id="v-unit" onchange="App.resaCalc()"><option value="jour">par jour</option><option value="semaine">par semaine</option></select></div>' +
      '</div>' +
      '<div class="field"><label for="v-addr">Adresse où je dois passer</label><input type="text" id="v-addr" placeholder="Adresse complète" onchange="App.resaVisiteAddr()">' +
      '<div id="v-addr-res" style="font-size:.78rem;color:var(--text-muted);margin-top:6px;"></div></div>' +
      '<div id="v-summary" style="display:none;background:var(--lavande-light);border-radius:10px;padding:9px 12px;margin-bottom:12px;font-size:.8rem;color:var(--lavande-dark);font-weight:700;line-height:1.5;"></div>' +
      '</div>' +


      '<div class="field"><label for="r-msg">Message (facultatif)</label><textarea id="r-msg" rows="2" placeholder="Précisions, habitudes, besoins…"></textarea></div>' +
      '<div class="field"><label for="r-parrain">Code parrainage (facultatif)</label><input type="text" id="r-parrain" placeholder="Code de votre ami"></div>' +

      '<div id="r-estimate" style="font-size:.85rem;color:var(--lavande-dark);font-weight:700;margin-bottom:12px;line-height:1.7;"></div>' +
      '<button class="btn btn-soleil" id="r-btn" onclick="App.resaSubmit()">📩 Envoyer la demande</button>' +
      '<div class="auth-msg" id="r-msg-out"></div>' +
      '</div>' +

      // ── Disponibilités en direct ──
      '<div class="section-label">📅 Disponibilités</div>' +
      '<div class="card"><div id="r-dispo" style="font-size:.78rem;color:var(--text-muted);">Chargement…</div></div>' +

      // ── Carnet Malin (affiché seulement si l'interrupteur est armé, cf. site-flags.js) ──
      (window.mdpFlag && window.mdpFlag('carnetMalin') ?
        '<div class="card" style="background:linear-gradient(135deg,#F4F0FA,#FAF6F0);">' +
        '<div class="card-title">🎟️ Le Carnet Malin</div>' +
        '<div style="font-size:.82rem;color:var(--text-muted);line-height:1.6;">10 nuits de pension prépayées à <b style="color:var(--lavande-dark);">prix réduit</b>, valables 1 an — zéro paperasse à chaque garde. Ferme et définitif une fois réglé.<br>📞 Intéressé ? Appelez le <a href="tel:0777234088" style="color:var(--lavande);font-weight:700;">07 77 23 40 88</a></div></div>'
        : '') +

      '<div class="section-label">Mes réservations</div>' +
      '<div id="resa-list"></div>' +
      '<div class="section-label">🧾 Mes factures</div>' +
      '<div id="factures-list"></div>';

    _svc = null; PK.on = false; PK.km = null; V.km = null; PK.aConfirmer = false; V.aConfirmer = false;
    ['r-arr', 'r-dep', 'r-arrh', 'r-deph'].forEach((id) => { const e = document.getElementById(id); if (e) e.addEventListener('change', updateEstimate); });
    App.renderReservationList();
    loadDispo();
  };

  /* ── Sélection de prestation ── */
  App.resaSvc = function (id) {
    _svc = SERVICES().find((s) => s.id === id);
    document.querySelectorAll('#svc-chips .dog-chip').forEach((c) => c.classList.toggle('active', c.dataset.svc === id));
    const isVisite = id === 'visite';
    document.getElementById('r-classic').style.display = isVisite ? 'none' : '';
    document.getElementById('r-visite').style.display = isVisite ? '' : 'none';
    document.getElementById('r-dep-field').style.display = (_svc && _svc.range) ? '' : 'none';
    const pk = document.getElementById('r-pickup-wrap');
    if (pk) pk.style.display = isVisite ? 'none' : '';
    document.getElementById('r-trait-wrap').style.display = chezNous() ? '' : 'none';
    updateEstimate();
  };
  App.resaDur = function (m) {
    V.dur = m;
    document.getElementById('v-d30').classList.toggle('active', m === 30);
    document.getElementById('v-d60').classList.toggle('active', m === 60);
    updateEstimate();
  };
  App.resaCalc = updateEstimate;

  // Un traitement ne se donne que pendant une garde chez nous
  function chezNous() { return !!_svc && ['pension', 'garderie', 'demi', 'test24'].includes(_svc.id); }
  function traitement() {
    const c = document.getElementById('r-trait');
    if (!c || !c.checked || !chezNous()) return null;
    const nb = parseInt((document.getElementById('r-nb') || {}).value) || 1, sel = document.getElementById('r-trait-nb');
    Array.from(sel.options).forEach((o) => { o.disabled = o.hidden = +o.value > nb; });
    if (+sel.value > nb) sel.value = String(nb);
    document.getElementById('r-trait-nb-l').style.display = nb > 1 ? '' : 'none';
    return { nb: +sel.value, detail: propre(document.getElementById('r-trait-d').value, 300) };
  }
  App.resaTrait = function () {
    const on = document.getElementById('r-trait').checked, d = document.getElementById('r-trait-d');
    document.getElementById('r-trait-panel').style.display = on ? '' : 'none';
    if (on && !d.value) {
      const nom = document.getElementById('r-chien').value.trim().toLowerCase();
      const f = Object.values(App.getChiens()).find((x) => (x.nom || '').trim().toLowerCase() === nom);
      if (f && f.traitement === 'Oui') d.value = (f.traitementDetail || '').slice(0, 300);
    }
    updateEstimate();
  };

  App.resaPickup = function () {
    PK.on = document.getElementById('r-pickup').checked;
    document.getElementById('r-pickup-panel').style.display = PK.on ? '' : 'none';
    if (PK.on) {
      const p = App.getProfile();
      const inp = document.getElementById('r-pickup-addr');
      if (!inp.value && p.adresse) inp.value = p.adresse + ' ' + (p.codePostal || '') + ' ' + (p.ville || '');
      if (inp.value) App.resaPickupAddr();
    } else { PK.km = null; PK.aConfirmer = false; }
    updateEstimate();
  };
  App.resaPickupAddr = function () {
    const q = document.getElementById('r-pickup-addr').value.trim();
    const res = document.getElementById('r-pickup-res');
    PK.km = null; PK.aConfirmer = false;
    if (q.length < 4) return;
    res.textContent = '⏳ Calcul…';
    geocode(q, (g) => {
      if (q !== document.getElementById('r-pickup-addr').value.trim()) return;
      if (!g) { res.textContent = NOTEE; PK.km = null; PK.address = propre(q); PK.aConfirmer = true; updateEstimate(); return; }
      PK.km = g.km; PK.city = g.city; PK.address = g.label;
      PK.price = travelPrice(g.km, g.city);
      res.innerHTML = '✅ ' + esc(g.city || g.label) + ' → récupération <b>' + String(PK.price).replace('.', ',') + '€</b>';
      updateEstimate();
    });
  };
  App.resaVisiteAddr = function () {
    const q = document.getElementById('v-addr').value.trim();
    const res = document.getElementById('v-addr-res');
    V.km = null; V.aConfirmer = false;
    if (q.length < 4) return;
    res.textContent = '⏳ Calcul du déplacement…';
    geocode(q, (g) => {
      if (q !== document.getElementById('v-addr').value.trim()) return;
      if (!g) { res.textContent = NOTEE; V.km = null; V.address = propre(q); V.aConfirmer = true; updateEstimate(); return; }
      V.km = g.km; V.city = g.city; V.address = g.label;
      const per = travelPrice(g.km, g.city);
      res.innerHTML = '✅ ' + esc(g.city || g.label) + ' — déplacement <b>' + String(per).replace('.', ',') + '€</b> par jour de passage';
      updateEstimate();
    });
  };

  /* ── Calculs ── */
  function daysBetween(a, b) {
    if (!a || !b) return 0;
    const n = Math.round((new Date(b) - new Date(a)) / 86400000) + 1;
    return n > 0 ? n : 0;
  }
  function nights() {
    const a = document.getElementById('r-arr'), d = document.getElementById('r-dep');
    if (!a || !d || !a.value || !d.value) return 0;
    const n = Math.round((new Date(d.value) - new Date(a.value)) / 86400000);
    return n > 0 ? n : 0;
  }
  // Une remise laissée à 0 dans l'administration vaut 10 % et 15 %, comme sur le site
  function discRate(nb) { return nb >= 3 ? (T.remise3 || 15) / 100 : nb === 2 ? (T.remise2 || 10) / 100 : 0; }
  function minutes(id) { const v = ((document.getElementById(id) || {}).value || '').split(':'); return v.length === 2 ? v[0] * 60 + +v[1] : null; }

  /* Majorations des périodes de forte affluence (cf. tarifs-fetes.js).
     Pension à la nuit uniquement — la garderie et les autres services
     gardent leur tarif habituel. Renvoie null hors période. */
  function nuitsMajorees(base, n) {
    const a = document.getElementById('r-arr'), F = window.MDP_FETES;
    if (!F || !a || !a.value || !(n > 0)) return null;
    const prix = F.tarifsSejour(a.value, n, base);
    return prix.some((p) => p !== base) ? prix : null;
  }
  function chiens(nb) { return nb > 1 ? ' × ' + nb + ' chiens' : ''; }
  function detailNuits(prix) {
    const grp = {};
    prix.forEach((p) => { grp[p] = (grp[p] || 0) + 1; });
    return Object.keys(grp).sort((x, y) => x - y)
      .map((p) => grp[p] + ' nuit' + (grp[p] > 1 ? 's' : '') + ' × ' + p + '€').join(' + ');
  }
  function majorationNote(n, base) {
    const p = periodeSejour(n);
    return p
      ? '🎄 <b>Tarif ' + p.label + '</b> — majoration appliquée uniquement ' + p.libelleCourt + '. Le reste de l\'année, la nuit reste à ' + base + '€.'
      : '';
  }
  function periodeSejour(n) {
    const a = document.getElementById('r-arr'), F = window.MDP_FETES;
    if (!F || !a || !a.value) return null;
    const dates = F.datesNuits(a.value, n);
    for (let i = 0; i < dates.length; i++) { const p = F.periodeDe(dates[i]); if (p) return p; }
    return null;
  }

  function visiteCalc() {
    V.freq = parseInt((document.getElementById('v-freq') || {}).value) || 1;
    V.unit = (document.getElementById('v-unit') || {}).value || 'jour';
    // Trois passages par jour au plus, comme sur le site ; quatre n'a de sens que « par semaine »
    const f4 = document.querySelector('#v-freq option[value="4"]');
    if (f4) f4.disabled = f4.hidden = V.unit === 'jour';
    if (V.unit === 'jour' && V.freq > 3) { V.freq = 3; document.getElementById('v-freq').value = '3'; }
    const start = (document.getElementById('v-start') || {}).value || '';
    const end = (document.getElementById('v-end') || {}).value || '';
    const days = daysBetween(start, end);
    let passages, travelDays;
    if (V.unit === 'jour') { passages = V.freq * Math.max(1, days); travelDays = Math.max(1, days); }
    else { const w = Math.max(1, Math.ceil(Math.max(1, days) / 7)); passages = V.freq * w; travelDays = passages; }
    const ani = ANIMALS.find((a) => a.id === (document.getElementById('v-animal') || {}).value) || ANIMALS[0];
    const unitPrice = T[ani.k] + (V.dur === 60 ? T.vSupp1h : 0);
    const travelPer = V.km != null ? travelPrice(V.km, V.city) : 0;
    const sum = document.getElementById('v-summary');
    if (sum) {
      if (days > 0) {
        sum.style.display = '';
        sum.innerHTML = '📅 ' + days + ' jour' + (days > 1 ? 's' : '') + ' · 🔁 ' + V.freq + ' passage' + (V.freq > 1 ? 's' : '') + ' ' + (V.unit === 'jour' ? 'par jour' : 'par semaine') + ' → <b>' + passages + ' passage' + (passages > 1 ? 's' : '') + ' au total</b>';
      } else sum.style.display = 'none';
    }
    return { days, passages, travelDays, ani, unitPrice, travelPer, start, end,
      visites: unitPrice * passages, travel: Math.round(travelPer * travelDays * 100) / 100 };
  }

  function updateEstimate() {
    const el = document.getElementById('r-estimate');
    if (!el || !_svc) { if (el) el.textContent = ''; return; }
    const lines = []; let total = 0;
    const nb = parseInt((document.getElementById('r-nb') || {}).value) || 1;
    const disc = discRate(nb);

    if (_svc.id === 'visite') {
      const v = visiteCalc();
      lines.push('🏡 ' + v.ani.n + ' — ' + v.unitPrice + '€ × ' + v.passages + ' passage' + (v.passages > 1 ? 's' : '') + ' = <b>' + v.visites + '€</b>');
      total += v.visites;
      if (V.km != null && v.travel > 0) { lines.push('🚗 Déplacement — <b>' + String(v.travel).replace('.', ',') + '€</b> (' + String(v.travelPer).replace('.', ',') + '€ × ' + v.travelDays + ')'); total += v.travel; }
      else if (V.km == null) lines.push(V.aConfirmer ? '🚗 <small>Déplacement à ajouter : son prix vous est donné avec notre réponse</small>' : '🚗 <small>Saisissez l\'adresse pour le déplacement</small>');
    } else if (_svc.id === 'garderie') {
      // En garderie, chaque jour compte, du premier au dernier
      const n = daysBetween((document.getElementById('r-arr') || {}).value, (document.getElementById('r-dep') || {}).value) || 1, sub = _svc.price * n * nb;
      lines.push(_svc.label + ' — ' + _svc.price + '€ × ' + n + ' jour' + (n > 1 ? 's' : '') + chiens(nb) + ' = <b>' + sub + '€</b>');
      total += sub;
    } else if (_svc.range) {
      /* Même règle que le formulaire du site (reservation.html, calcPrice) :
         arrivée à partir de 13 h 30 → première nuit à 10 € (sauf nuit de fête) ;
         départ à 8 h → rien, dans la matinée → 10 €, à partir de 14 h → une journée.
         Un test de 24 h coûte une nuit, sans rien d'autre. */
      const base = _svc.price, test = _svc.id === 'test24', n = test ? 1 : (nights() || 1);
      const a = minutes('r-arrh'), d = minutes('r-deph'), F = window.MDP_FETES;
      const maj = nuitsMajorees(base, n), prix = maj ? maj.slice() : Array(n).fill(base);
      if (!test && a >= 13 * 60 + 30 && a <= 19 * 60 && prix[0] === base) prix[0] = 10;
      const sub = prix.reduce((x, y) => x + y, 0) * nb;
      lines.push(_svc.label + ' — ' + detailNuits(prix) + chiens(nb) + ' = <b>' + sub + '€</b>');
      total += sub;
      if (!test && d != null) {
        const jour = (document.getElementById('r-dep') || {}).value;
        const plus = d >= 14 * 60 ? (F && jour ? F.tarifNuit(jour, base) : base) : d >= 9 * 60 ? 10 : 0;
        if (plus) { lines.push('➕ ' + (d >= 14 * 60 ? 'Journée de départ' : 'Matinée de départ') + ' — <b>' + plus * nb + '€</b>'); total += plus * nb; }
      }
      if (maj) lines.push(majorationNote(n, base));
    } else {
      const sub = _svc.price * nb;
      lines.push(_svc.label + chiens(nb) + ' — <b>' + sub + '€</b>');
      total += sub;
    }
    const tr = traitement();
    if (tr && ((document.getElementById('r-arr') || {}).value || TRAIT_DES) < TRAIT_DES) lines.push('💊 <small>Traitement à donner : gratuit pour les gardes qui commencent avant le 1ᵉʳ janvier 2027</small>');
    else if (tr) {
      const j = _svc.id === 'pension' ? (nights() || 1) : _svc.id === 'garderie' ? (daysBetween((document.getElementById('r-arr') || {}).value, (document.getElementById('r-dep') || {}).value) || 1) : 1;
      lines.push('💊 Traitement à donner — ' + TRAIT + '€ × ' + j + ' jour' + (j > 1 ? 's' : '') + chiens(tr.nb) + ' = <b>' + TRAIT * j * tr.nb + '€</b>');
      total += TRAIT * j * tr.nb;
    }
    if (PK.on && PK.km != null && _svc.id !== 'visite') {
      lines.push('🚗 Récupération à domicile — <b>' + String(PK.price).replace('.', ',') + '€</b>');
      total += PK.price;
    }
    // Remise sur l'ensemble, arrondie une seule fois, comme sur le site
    if (disc && _svc.id !== 'visite') {
      const moins = Math.round(total * disc);
      lines.push('🤍 Remise ' + nb + ' chiens (−' + Math.round(disc * 100) + '%) — <b>−' + moins + '€</b>');
      total -= moins;
    }
    total = Math.round(total * 100) / 100;
    el.innerHTML = lines.join('<br>') + '<br><span style="font-size:1.05rem;">💶 Total estimé : <b>' + String(total).replace('.', ',') + '€</b></span> <small style="color:var(--text-muted);">· à confirmer</small>';
    el.dataset.total = total;
    el.dataset.detail = lines.join(' | ').replace(/<[^>]+>/g, '');
  }

  /* ── Disponibilités (14 prochains jours) ── */
  function loadDispo() {
    const host = document.getElementById('r-dispo'); if (!host) return;
    Promise.all([db.ref('availability').get(), db.ref('closures').get()]).then(([a, c]) => {
      const av = a.val() || {}, cl = c.val() || {};
      const cap = av.capacity || 8, days = av.days || {};
      let html = '<div tabindex="0" role="group" aria-label="Places libres, les quatorze prochains jours" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;">';
      const now = new Date();
      for (let i = 0; i < 14; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
        const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        const closed = !!cl[key];
        const used = days[key] || 0, left = cap - used;
        let bg = '#DCEFD8', co = '#2f5a24', txt = left + ' pl.';
        if (closed) { bg = '#3a3530'; co = '#fff'; txt = 'Congés'; }
        else if (left <= 0) { bg = '#F8D3CE'; co = '#8a2c20'; txt = 'Complet'; }
        else if (left <= 2) { bg = '#FDEBC8'; co = '#7a5a1a'; txt = left + ' pl.'; }
        html += '<div style="flex-shrink:0;text-align:center;background:' + bg + ';color:' + co + ';border-radius:10px;padding:7px 9px;min-width:52px;">' +
          '<div style="font-weight:800;font-size:.72rem;">' + d.toLocaleDateString('fr-FR', { weekday: 'short' }) + '</div>' +
          '<div style="font-size:.85rem;font-weight:800;">' + d.getDate() + '/' + (d.getMonth() + 1) + '</div>' +
          '<div style="font-size:.62rem;font-weight:700;">' + txt + '</div></div>';
      }
      host.innerHTML = html + '</div>';
    }).catch(() => { host.textContent = 'Disponibilités indisponibles — appelez-nous !'; });
  }

  /* ── Envoi ── */
  // Clé d'une fiche client : dix chiffres, quelle que soit l'écriture du numéro (comme sur le site)
  function telKey(t) {
    let d = String(t || '').replace(/\D/g, '');
    if (d.indexOf('33') === 0 && d.length === 11) d = '0' + d.slice(2);
    return d.slice(-10);
  }
  // true si la promesse aboutit avant ms, false sinon. Firebase ne répond jamais sans réseau.
  function aboutit(p, ms) {
    return Promise.race([Promise.resolve(p).then(() => true, (e) => { console.warn('Envoi :', e); return false; }), new Promise((r) => setTimeout(() => r(false), ms))]);
  }
  // Prévient la gérance par e-mail, comme le formulaire du site. true si le message est parti.
  function previens(d) {
    const f = new FormData(), c = d.client;
    const champs = { access_key: '5a89e49c-e26e-4e6f-8c5a-5d80a63551d5', subject: '🐾 Nouvelle réservation (application) – Milou Dogs Provence',
      'Prénom': c.prenom, 'Nom': c.nom, 'Téléphone': c.telephone, 'Email': c.email, 'Animal': d.chien.nom, 'Race': d.chien.race, 'Service': d.service, 'Nombre de chiens': d.nbChiens,
      'Date arrivée': App.fmtDate(d.dateArrivee), 'Heure arrivée': d.heureArrivee, 'Date départ': d.dateDepart ? App.fmtDate(d.dateDepart) : '', 'Heure départ': d.heureDepart,
      'Devis': d.devis, 'Total': d.prix ? d.prix + ' €' : '', 'Message': d.message, 'Code parrainage': d.parrainage };
    Object.keys(champs).forEach((k) => { if (champs[k]) f.append(k, champs[k]); });
    return aboutit(fetch('https://api.web3forms.com/submit', { method: 'POST', body: f }).then((r) => r.json()).then((j) => { if (!j || !j.success) throw new Error('e-mail refusé'); }), 10000);
  }
  // Ni la base ni l'e-mail n'ont répondu : la demande part par WhatsApp, déjà écrite
  function pasPartie(out, d) {
    const c = d.client;
    const texte = ['Bonjour, voici ma demande de garde. L\'application n\'a pas réussi à l\'envoyer.', '',
      (c.prenom + ' ' + c.nom).trim() + (c.telephone ? ', ' + c.telephone : ''), (d.chien.nom || '') + ' : ' + d.service,
      (d.dateDepart ? 'Du ' : 'Le ') + App.fmtDate(d.dateArrivee) + (d.heureArrivee ? ' à ' + d.heureArrivee : '') + (d.dateDepart ? ' au ' + App.fmtDate(d.dateDepart) + (d.heureDepart ? ' à ' + d.heureDepart : '') : ''),
      d.devis, d.prix ? 'Total estimé : ' + String(d.prix).replace('.', ',') + ' €' : '', d.message ? 'Message : ' + d.message : ''].filter((l, i) => l || i === 1).join('\n');
    out.classList.add('err');
    out.innerHTML = 'Votre demande n\'est pas partie : la connexion a coupé. Rien n\'est perdu, le message est déjà écrit :' +
      '<a id="r-secours" target="_blank" rel="noopener" style="display:block;margin:10px 0;padding:12px;border-radius:40px;background:#1b6b43;color:#fff;font-weight:800;text-align:center;text-decoration:none;">💬 Envoyer par WhatsApp</a>' +
      'ou appelez le <a href="tel:0777234088" style="color:inherit;font-weight:700;">07 77 23 40 88</a>.';
    document.getElementById('r-secours').href = 'https://wa.me/33777234088?text=' + encodeURIComponent(texte);
  }
  let _refResa = null, _resaEnBase = false;   // une seconde tentative réécrit la même demande

  App.resaSubmit = async function () {
    const out = document.getElementById('r-msg-out');
    out.className = 'auth-msg';
    if (!_svc) { out.classList.add('err'); out.textContent = 'Choisissez une prestation.'; return; }
    const isVisite = _svc.id === 'visite';

    let chienNom = '', arr = '', dep = '';
    if (isVisite) {
      const v = visiteCalc();
      if (!v.start || !v.end || v.days < 1) { out.classList.add('err'); out.textContent = 'Indiquez les dates de début et de fin.'; return; }
      if (V.km == null && !V.aConfirmer) { out.classList.add('err'); out.textContent = document.getElementById('v-addr').value.trim().length >= 4 ? 'Le déplacement se calcule. Réessayez dans deux secondes.' : 'Indiquez l\'adresse de la visite.'; return; }
      chienNom = v.ani.n; arr = v.start; dep = v.end;
    } else {
      const chienEl = document.getElementById('r-chien');
      chienNom = (chienEl.value || '').trim();
      arr = document.getElementById('r-arr').value;
      dep = _svc.range ? document.getElementById('r-dep').value : '';
      if (!chienNom) { out.classList.add('err'); out.textContent = 'Indiquez votre animal.'; return; }
      if (!arr) { out.classList.add('err'); out.textContent = 'Choisissez une date d\'arrivée.'; return; }
      if (_svc.range && !dep) { out.classList.add('err'); out.textContent = 'Indiquez la date de fin.'; return; }
      // L'iPhone ignore min : une fin avant l'arrivee passait (19/02 -> 21/12).
      if (_svc.range && dep && (dep < arr || (_svc.unit === 'nuit' && dep === arr))) {
        out.classList.add('err'); out.textContent = 'La date de fin doit être après la date d\'arrivée. Vérifiez le mois et l\'année.'; return;
      }
    }

    if (PK.on && !isVisite && PK.km == null && !PK.aConfirmer) {
      out.classList.add('err'); out.textContent = document.getElementById('r-pickup-addr').value.trim().length >= 4 ? 'Le trajet se calcule. Réessayez dans deux secondes.' : 'Indiquez votre adresse pour la récupération, ou décochez cette option.'; return;
    }

    const tr = traitement();
    if (tr && !tr.detail) { out.classList.add('err'); out.textContent = 'Dites-nous quel traitement donner et à quelles heures, ou décochez cette option.'; return; }

    const btn = document.getElementById('r-btn'); btn.disabled = true;
    const p = App.getProfile(); const user = App.getUser();
    const ds = App.getChiens();
    const match = Object.values(ds).find((d) => (d.nom || '').trim().toLowerCase() === chienNom.toLowerCase());
    const chien = match ? Object.assign({}, match) : { nom: chienNom };
    const est = document.getElementById('r-estimate');

    let extra = '';
    if (isVisite) {
      const v = visiteCalc();
      extra = ' | 🏡 Visite (' + v.ani.n + ') à : ' + V.address + ' — ' + V.freq + '× ' + (V.unit === 'jour' ? 'par jour' : 'par semaine') + ' = ' + v.passages + ' passages (' + (V.dur === 60 ? '1h' : '30 min') + ')';
    }
    if (PK.on && (PK.km != null || PK.aConfirmer)) extra += ' | 🚗 Récupération à : ' + PK.address + (PK.aConfirmer ? ' (prix du trajet à donner)' : '');

    const fbData = {
      userId: user.uid,
      statut: 'en-attente',
      email: p.email || user.email || '',
      client: { prenom: p.prenom || '', nom: p.nom || '', telephone: p.telephone || '', email: p.email || user.email || '' },
      chien: chien,
      service: _svc.label,
      // Un chat gardé chez lui ne prend pas une place de chien à la pension
      nbChiens: isVisite && visiteCalc().ani.id !== 'chien' ? '0 chien' : (isVisite ? '1' : (document.getElementById('r-nb') || { value: '1' }).value) + ' chien(s)',
      dateArrivee: arr,
      heureArrivee: isVisite ? '' : (document.getElementById('r-arrh') || {}).value || '',
      dateDepart: dep,
      heureDepart: isVisite ? '' : (document.getElementById('r-deph') || {}).value || '',
      prix: est.dataset.total || '',
      devis: (est.dataset.detail || '') + extra,
      message: (tr ? '💊 Traitement à donner : ' + tr.detail + '\n' : '') + document.getElementById('r-msg').value.trim(),
      parrainage: (document.getElementById('r-parrain') || {}).value || '',
      source: 'app',
      createdAt: Date.now()
    };

    try {
      // Deux chemins à la fois, la base de données et l'e-mail : un seul suffit
      const mail = previens(fbData);
      const lent = setTimeout(() => { out.textContent = '⏳ Connexion lente, encore quelques secondes…'; }, 5000);
      if (!_refResa) _refResa = db.ref('reservations').push();
      await aboutit(_refResa.set(fbData).then(() => { _resaEnBase = true; }), 12000);
      const parti = _resaEnBase || await mail;
      clearTimeout(lent); out.textContent = '';
      if (!parti) { pasPartie(out, fbData); btn.disabled = false; return; }
      if (_resaEnBase) await aboutit((async () => {
        const tel = p.telephone || '';
        const key = telKey(tel) || ((p.prenom || '') + '_' + (p.nom || '')).toLowerCase().replace(/[\s.#$\[\]\/]/g, '_');
        const ref = db.ref('clients/' + key);
        const snap = await ref.get(); const ex = snap.val() || {};
        await ref.update({
          prenom: p.prenom || '', nom: p.nom || '', email: p.email || user.email || '',
          telephone: tel, adresse: p.adresse || '', codePostal: p.codePostal || '', ville: p.ville || '',
          createdAt: ex.createdAt || Date.now(), updatedAt: Date.now(), nbResas: (ex.nbResas || 0) + 1
        });
      })(), 8000);
      _refResa = null; _resaEnBase = false;
      out.classList.add('ok'); out.textContent = '✓ Demande envoyée ! Nous revenons vers vous sous 24h.';
      App.toast('Réservation envoyée 🎉');
      setTimeout(() => App.renderReservation(), 1500);
    } catch (e) {
      out.classList.add('err'); out.textContent = 'Erreur : ' + (e.message || 'envoi impossible');
      btn.disabled = false;
    }
  };

  /* ── Liste des réservations + journal de séjour ── */
  // Une demande faite sur le site enregistre son devis entier (« libellé | montant<br>…
  // Total | … ») : on n'affiche que le total. Une demande de l'application, un nombre.
  function montant(r) {
    const p = String(r.prix || r.montant || r.total || '');
    const l = p.includes('|') ? p.split(/<br\s*\/?>/).find((x) => /^\s*Total\s*\|/.test(x)) || '' : p;
    const m = l.match(/\d+(?:[.,]\d+)?/); if (!m) return '—';
    const n = parseFloat(m[0].replace(',', '.'));
    return (n % 1 ? n.toFixed(2).replace('.', ',') : n) + ' €';
  }

  App.renderReservationList = function () {
    const host = document.getElementById('resa-list'); if (!host) return;
    const list = App.getResaList();
    if (!list.length) { host.innerHTML = '<div class="card"><div class="empty">Aucune réservation pour le moment.</div></div>'; App.renderFacturesList(); return; }
    host.innerHTML = list.map((r) => {
      const svc = r.service || r['Service souhaité'] || 'Séjour';
      const arr = r.dateArrivee || r["Date d'arrivée"];
      const dep = r.dateDepart || r['Date de départ'];
      const dog = (r.chien && r.chien.nom) || r['Nom du chien'] || '';
      const st = (r.statut || r._statut || '').toLowerCase();
      const pill = st.includes('confirm') ? '<span class="pill ok">✅ Confirmée</span>'
        : st.includes('refus') ? '<span class="pill refus">❌ Refusée</span>'
          : st.includes('annul') ? '<span class="pill refus">✕ Annulée</span>'
            : '<span class="pill attente">⏳ En attente</span>';
      return '<div class="card"><div class="card-title" style="justify-content:space-between;">' +
        '<span>' + esc(svc) + '</span>' + pill + '</div>' +
        (dog ? '<div style="font-size:.85rem;margin-bottom:4px;">🐾 ' + esc(dog) + '</div>' : '') +
        '<div style="font-size:.82rem;color:var(--text-muted);">Du <b style="color:var(--text)">' + App.fmtDate(arr) + '</b>' +
        (dep ? ' au <b style="color:var(--text)">' + App.fmtDate(dep) + '</b>' : '') + '</div>' +
        (st.includes('confirm') && r.key ? '<div class="resa-journal" id="jr-' + esc(r.key) + '"></div>' : '') +
        '</div>';
    }).join('');
    // Journal de séjour (notes + photos publiées depuis l'admin)
    list.filter((r) => (r.statut || '').toLowerCase().includes('confirm') && r.key).forEach((r) => {
      db.ref('sejour_journal/' + r.key).get().then((s) => {
        const j = s.val(); if (!j) return;
        const el = document.getElementById('jr-' + r.key); if (!el) return;
        const items = Object.values(j).sort((a, b) => (a.ts || 0) - (b.ts || 0));
        el.innerHTML = '<div style="border-top:1px dashed var(--border);margin-top:8px;padding-top:8px;">' +
          '<div style="font-size:.76rem;font-weight:800;color:#8a6d1f;margin-bottom:6px;">📔 Journal de séjour</div>' +
          items.map((it) => '<div style="font-size:.8rem;margin-bottom:6px;">' +
            (it.note ? esc(it.note) + '<br>' : '') +
            (it.url ? '<img src="' + esc(it.url) + '" alt="Photo du séjour" style="width:100%;max-width:220px;border-radius:10px;margin-top:4px;" onclick="App.openLightbox(this.src)">' : '') +
            '</div>').join('') + '</div>';
      }).catch(() => {});
    });
    App.renderFacturesList();
  };

  /* ── Factures ── */
  App.renderFacturesList = function () {
    const host = document.getElementById('factures-list'); if (!host) return;
    const confirmed = App.getResaList().filter((r) => {
      const st = (r.statut || r._statut || '').toLowerCase();
      return st.includes('confirm') || st.includes('accept');
    });
    if (!confirmed.length) {
      host.innerHTML = '<div class="card"><div class="empty">Vos factures apparaîtront ici une fois vos réservations acceptées.</div></div>';
      return;
    }
    host.innerHTML = confirmed.map((r) => {
      const svc = r.service || r['Service souhaité'] || 'Séjour';
      const arr = r.dateArrivee || r["Date d'arrivée"];
      const dep = r.dateDepart || r['Date de départ'];
      const dog = (r.chien && r.chien.nom) || r['Nom du chien'] || '';
      const num = 'MDP-' + String(r.createdAt || r.key || Date.now()).replace(/[^0-9]/g, '').slice(-6);
      return '<div class="card">' +
        '<div class="card-title" style="justify-content:space-between;"><span>🧾 ' + esc(svc) + '</span>' +
        '<span class="pill ok">✅ Acceptée</span></div>' +
        '<div style="font-family:monospace;font-size:.74rem;color:var(--text-muted);margin-bottom:6px;">N° ' + esc(num) + '</div>' +
        (dog ? '<div style="font-size:.85rem;margin-bottom:4px;">🐾 ' + esc(dog) + '</div>' : '') +
        '<div style="font-size:.82rem;color:var(--text-muted);margin-bottom:8px;">Du <b style="color:var(--text)">' + App.fmtDate(arr) + '</b>' +
        (dep ? ' au <b style="color:var(--text)">' + App.fmtDate(dep) + '</b>' : '') + '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);padding-top:8px;">' +
        '<span style="font-size:.78rem;color:var(--text-muted);">Montant</span>' +
        '<span style="font-size:1.1rem;font-weight:800;color:var(--lavande-dark);">' + montant(r) + '</span>' +
        '</div></div>';
    }).join('');
  };
})();
