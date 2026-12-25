/* ============================================================
   Milou Dogs — Application mobile (PWA)
   Phase 1 : Firebase, authentification, navigation, accueil.
   ============================================================ */
'use strict';

const firebaseConfig = {
  apiKey: "AIzaSyBdjT1i0BAwmZ3R4FYCcGMyyRmkBx6E-pk",
  authDomain: "milou-dogs.firebaseapp.com",
  databaseURL: "https://milou-dogs-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "milou-dogs",
  storageBucket: "milou-dogs.firebasestorage.app",
  messagingSenderId: "574605669289",
  appId: "1:574605669289:web:af278e11680c9ed1138ab8"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

const App = (function () {
  // ── État ──────────────────────────────────────────────────
  let _user = null;
  let _profile = {};
  let _chiens = {};          // { id: dog }
  let _selectedChienId = null;
  let _resaList = [];
  let _currentView = 'home';
  let _builtViews = {};      // vues déjà rendues une fois

  // ── Helpers DOM ───────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), 2600);
  }
  // Firebase ne répond jamais sans réseau : au-delà de ms, on rend la main avec un message.
  function borne(p, ms) {
    return Promise.race([p, new Promise((_, non) => setTimeout(() => non(new Error('la connexion ne répond pas. Vérifiez votre réseau.')), ms || 12000))]);
  }
  function openLightbox(src) { if (!src) return; $('lightbox-img').src = src; $('lightbox').classList.add('show'); }
  function closeLightbox() { $('lightbox').classList.remove('show'); $('lightbox-img').src = ''; }

  // ── Utilitaires métier ────────────────────────────────────
  function fmtDate(s) {
    if (!s) return '';
    const d = new Date(s);
    if (isNaN(d)) return s;
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function computeAge(naissance) {
    if (!naissance) return '';
    const d = new Date(naissance); if (isNaN(d)) return '';
    const now = new Date();
    let m = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (now.getDate() < d.getDate()) m--;
    if (m < 0) return '';
    if (m < 12) return m + ' mois';
    const a = Math.floor(m / 12), r = m % 12;
    return r ? a + ' an' + (a > 1 ? 's' : '') + ' et ' + r + ' mois' : a + ' an' + (a > 1 ? 's' : '');
  }
  // Anniversaire du chien : jours restants + âge qu'il va fêter
  function birthdayInfo(naissance) {
    if (!naissance) return null;
    const b = new Date(naissance); if (isNaN(b)) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    if (next < today) next = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
    const days = Math.round((next - today) / 86400000);
    return { days: days, isToday: days === 0, turning: next.getFullYear() - b.getFullYear() };
  }

  function initials(p, n) { return ((String(p || '')[0] || '') + (String(n || '')[0] || '')).toUpperCase() || '🐾'; }
  function serviceClass(s) {
    s = (s || '').toLowerCase();
    if (s.includes('garderie')) return 'garderie';
    if (s.includes('promenade') || s.includes('balade')) return 'promenade';
    return 'pension';
  }
  function fileToDataURL(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }
  function compressImage(file, maxW, quality) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality || 0.8));
      };
      img.onerror = reject;
      const r = new FileReader(); r.onload = () => { img.src = r.result; }; r.onerror = reject; r.readAsDataURL(file);
    });
  }

  // ── Authentification ──────────────────────────────────────
  function showAuthTab(which) {
    const login = which === 'login';
    $('tab-login').classList.toggle('active', login);
    $('tab-signup').classList.toggle('active', !login);
    $('form-login').classList.toggle('hidden', !login);
    $('form-signup').classList.toggle('hidden', login);
    $('auth-msg').textContent = '';
  }
  function authMsg(text, ok) { const m = $('auth-msg'); m.textContent = text; m.className = 'auth-msg ' + (ok ? 'ok' : 'err'); }

  function login(e) {
    e.preventDefault();
    const btn = $('lg-btn'); btn.disabled = true;
    authMsg('');
    auth.signInWithEmailAndPassword($('lg-email').value.trim(), $('lg-pwd').value)
      .catch((err) => { authMsg(authError(err)); btn.disabled = false; });
    return false;
  }
  function phoneKey(tel) { return (tel || '').replace(/\D/g, '').replace(/^0033/, '').replace(/^33/, '').replace(/^0/, ''); }
  async function signup(e) {
    e.preventDefault();
    const btn = $('su-btn'); btn.disabled = true; authMsg('');
    const prenom = $('su-prenom').value.trim(), nom = $('su-nom').value.trim();
    const email = $('su-email').value.trim(), tel = $('su-tel').value.trim(), pwd = $('su-pwd').value;
    try {
      const cred = await auth.createUserWithEmailAndPassword(email, pwd);
      const uid = cred.user.uid;
      // Numéro déjà utilisé par un autre compte ? → on annule la création
      const pk = phoneKey(tel);
      if (pk) {
        const snap = await db.ref('phones/' + pk).get();
        if (snap.exists() && snap.val() !== uid) {
          await cred.user.delete().catch(() => {});
          authMsg('Ce numéro de téléphone est déjà associé à un compte.');
          btn.disabled = false; return false;
        }
        await db.ref('phones/' + pk).set(uid);
      }
      await db.ref('users/' + uid).update({ prenom, nom, email, telephone: tel, createdAt: Date.now() });
      await cred.user.updateProfile({ displayName: prenom });
    } catch (err) { authMsg(authError(err)); btn.disabled = false; }
    return false;
  }
  function _googleProvider() {
    const p = new firebase.auth.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    return p;
  }
  function _doRedirect() {
    authMsg('⏳ Redirection vers Google…');
    try { sessionStorage.setItem('gRedirect', '1'); } catch (e) {}
    auth.signInWithRedirect(_googleProvider()).catch((e2) => authMsg(authError(e2)));
  }
  function loginGoogle() {
    authMsg('⏳ Connexion Google…');
    // La POPUP renvoie le résultat directement (sans passer par un stockage
    // inter-domaines) → elle marche là où la redirection échoue silencieusement.
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
      .then(() => auth.signInWithPopup(_googleProvider()))
      .then((res) => {
        if (res && res.additionalUserInfo && res.additionalUserInfo.isNewUser && res.user) {
          const u = res.user; const parts = (u.displayName || '').trim().split(' ');
          return db.ref('users/' + u.uid).update({ prenom: parts.shift() || '', nom: parts.join(' '), email: u.email || '', createdAt: Date.now() });
        }
      })
      .then(() => { authMsg(''); })
      .catch((err) => {
        const c = (err && err.code) || '';
        if (c.includes('popup-closed-by-user') || c.includes('cancelled-popup-request')) { authMsg(''); return; }
        if (c.includes('operation-not-allowed')) { authMsg('⚠️ Connexion Google non activée dans Firebase.'); return; }
        if (c.includes('unauthorized-domain')) { authMsg('⚠️ Domaine non autorisé pour Google.'); return; }
        // Popup bloquée/impossible → dernier recours : la redirection
        if (c.includes('popup-blocked') || c.includes('popup') || c.includes('operation-not-supported') || c.includes('web-storage')) {
          _doRedirect(); return;
        }
        authMsg('Connexion Google impossible : ' + authError(err));
      });
    return false;
  }
  function resetPwd() {
    const email = ($('lg-email').value || '').trim();
    if (!email) { authMsg('Entrez votre e-mail puis recliquez.'); return false; }
    auth.sendPasswordResetEmail(email)
      .then(() => authMsg('E-mail de réinitialisation envoyé ✓', true))
      .catch((err) => authMsg(authError(err)));
    return false;
  }
  function authError(err) {
    const c = (err && err.code) || '';
    if (c.includes('wrong-password') || c.includes('invalid-credential') || c.includes('invalid-login-credentials')
        || /INVALID_LOGIN_CREDENTIALS/.test((err && err.message) || '')) return 'E-mail ou mot de passe incorrect.';
    if (c.includes('user-not-found')) return 'Aucun compte avec cet e-mail.';
    if (c.includes('email-already-in-use')) return 'Un compte existe déjà avec cet e-mail.';
    if (c.includes('weak-password')) return 'Mot de passe trop court (min. 6 caractères).';
    if (c.includes('invalid-email')) return 'Adresse e-mail invalide.';
    if (c.includes('too-many-requests')) return 'Trop de tentatives, réessayez plus tard.';
    return (err && err.message) || 'Une erreur est survenue.';
  }
  function logout() { if (confirm('Se déconnecter ?')) auth.signOut(); }

  // ── Démarrage / état de connexion ─────────────────────────
  function boot() {
    // Retour d'une connexion Google par redirection → créer le profil si nouveau
    let cameFromRedirect = false;
    try { cameFromRedirect = sessionStorage.getItem('gRedirect') === '1'; sessionStorage.removeItem('gRedirect'); } catch (e) {}
    auth.getRedirectResult().then((res) => {
      if (res && res.user) {
        if (res.additionalUserInfo && res.additionalUserInfo.isNewUser) {
          const u = res.user; const parts = (u.displayName || '').trim().split(' ');
          db.ref('users/' + u.uid).update({ prenom: parts.shift() || '', nom: parts.join(' '), email: u.email || '', createdAt: Date.now() });
        }
      } else if (cameFromRedirect) {
        // On revient d'une redirection Google mais sans utilisateur → échec silencieux
        try { authMsg('La connexion Google n\'a pas abouti. Réessayez, ou créez un compte avec votre e-mail.'); } catch (e) {}
      }
    }).catch((err) => {
      if (cameFromRedirect) { try { authMsg('Connexion Google impossible : ' + authError(err)); } catch (e) {} }
    });
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        _user = user;
        try { const s = await db.ref('users/' + user.uid).get(); _profile = s.exists() ? s.val() : {}; }
        catch (e) { _profile = {}; }
        enterApp();
      } else {
        _user = null; _profile = {}; _chiens = {}; _resaList = [];
        $('app').classList.add('hidden');
        $('auth-screen').classList.remove('hidden');
        hideSplash();
      }
    });
  }
  function hideSplash() {
    const sp = $('splash'); if (!sp || sp.classList.contains('gone')) return;
    sp.classList.add('gone'); setTimeout(() => sp.remove(), 450);
  }
  function enterApp() {
    $('auth-screen').classList.add('hidden');
    $('app').classList.remove('hidden');
    updateAvatar();
    listenChiens();
    listenReservations();
    _builtViews = {};
    go(_currentView || 'home');
    renderHome();
    hideSplash();
  }
  function updateAvatar() {
    const av = $('tb-avatar');
    const dog = Object.values(_chiens)[0];
    if (dog && dog.photoUrl) { av.innerHTML = '<img src="' + esc(dog.photoUrl) + '" alt="">'; }
    else { av.textContent = initials(_profile.prenom, _profile.nom); }
  }

  // ── Données temps réel ────────────────────────────────────
  function listenChiens() {
    db.ref('users/' + _user.uid + '/chiens').on('value', (snap) => {
      _chiens = {};
      snap.forEach((c) => { _chiens[c.key] = c.val(); });
      updateAvatar();
      if (_currentView === 'chiens' && App.renderChiens) App.renderChiens();
      if (_currentView === 'home') renderHome();
    });
  }
  function listenReservations() {
    // ⚠️ Confidentialité : on ne lit PLUS toute la table « reservations » pour
    // filtrer ensuite côté navigateur — ça exposait les réservations de tous les
    // clients à quiconque crée un compte. On fait deux requêtes CIBLÉES (par uid
    // et par email, pour retrouver aussi les réservations faites en invité) que
    // les règles Firebase sont les seules à autoriser, puis on fusionne.
    const merged = {};
    const apply = () => {
      const list = Object.keys(merged).map((k) => Object.assign({ id: k }, merged[k]));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      _resaList = list;
      if (_currentView === 'home') renderHome();
      if (_currentView === 'reservation' && App.renderReservationList) App.renderReservationList();
    };
    const collect = (snap) => { snap.forEach((c) => { merged[c.key] = c.val(); }); apply(); };
    db.ref('reservations').orderByChild('userId').equalTo(_user.uid).on('value', collect);
    // ⚠️ La requête par email exige un email VÉRIFIÉ depuis le 04/08 (sans quoi
    // s'inscrire avec l'adresse d'un client donnait accès à ses réservations
    // faites en invité). La lancer sans vérification renverrait une erreur de
    // permission : on ne l'ajoute donc que si l'adresse est prouvée.
    if (_user.email && _user.emailVerified) {
      db.ref('reservations').orderByChild('email').equalTo(_user.email).on('value', collect);
    }
  }

  // ── Navigation ────────────────────────────────────────────
  const TITLES = { home: 'Accueil', reservation: 'Réservation', chiens: 'Mes animaux', galerie: 'Galerie', avis: 'Avis', profil: 'Mon profil' };
  function go(view) {
    _currentView = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const sec = $('view-' + view); if (sec) sec.classList.add('active');
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === view));
    $('tb-title').textContent = TITLES[view] || 'Milou Dogs';
    window.scrollTo({ top: 0 });
    renderView(view);
  }
  function renderView(view) {
    if (view === 'home') return renderHome();
    if (view === 'chiens' && App.renderChiens) return App.renderChiens();
    if (view === 'reservation' && App.renderReservation) return App.renderReservation();
    if (view === 'galerie' && App.renderGalerie) return App.renderGalerie();
    if (view === 'avis' && App.renderAvis) return App.renderAvis();
    if (view === 'profil' && App.renderProfil) return App.renderProfil();
    // Placeholder pour les vues pas encore construites
    const el = $(view + '-body');
    if (el && !_builtViews[view]) {
      el.innerHTML = '<div class="card"><div class="empty">🚧 Bientôt disponible dans l\'application.<br>Cette section arrive très vite !</div></div>';
    }
  }

  // ── Accueil ───────────────────────────────────────────────
  function renderHome() {
    $('home-name').textContent = 'Bonjour ' + (_profile.prenom || '') + ' !';
    const nbChiens = Object.keys(_chiens).length;
    $('home-sub').textContent = nbChiens
      ? (nbChiens + ' compagnon' + (nbChiens > 1 ? 's' : '') + ' enregistré' + (nbChiens > 1 ? 's' : '') + ' 🐾')
      : 'Ajoutez le profil de votre chien pour commencer.';

    // Prochaine réservation à venir
    const now = Date.now();
    const upcoming = _resaList
      .filter((r) => { const d = new Date(r.dateArrivee || r["Date d'arrivée"] || 0).getTime(); return d && d >= now - 86400000 && !/refus|annul/i.test(r.statut || r._statut || ''); })
      .sort((a, b) => new Date(a.dateArrivee || a["Date d'arrivée"]) - new Date(b.dateArrivee || b["Date d'arrivée"]))[0];

    // Cartes anniversaire (chiens dont le rappel est activé)
    let bday = '';
    const todayDogs = [];
    Object.entries(_chiens).forEach(([id, d]) => {
      if ((d.birthdayReminder || 'Oui') === 'Non') return;
      const info = birthdayInfo(d.naissance);
      if (!info) return;
      const nom = esc(d.nom || 'Votre chien');
      const ans = info.turning + ' an' + (info.turning > 1 ? 's' : '');
      if (info.isToday) {
        bday += '<div class="bday-card" onclick="App.wishBirthday(\'' + id + '\')" style="cursor:pointer;"><div class="bday-emoji">🎂</div>' +
          '<div style="flex:1;min-width:0;"><div class="bday-title">Joyeux anniversaire ' + nom + ' !</div>' +
          '<div class="bday-sub">Toute l\'équipe Milou Dogs lui souhaite une belle journée 🎉 (' + ans + ')</div></div></div>';
        todayDogs.push(id);
      } else if (info.days <= 7) {
        bday += '<div class="bday-card soft"><div class="bday-emoji">🎈</div>' +
          '<div style="flex:1;min-width:0;"><div class="bday-title">' + nom + ' fêtera bientôt ses ' + ans + '</div>' +
          '<div class="bday-sub">Dans ' + info.days + ' jour' + (info.days > 1 ? 's' : '') + '</div></div></div>';
      }
    });
    if (bday) bday = '<div class="section-label">🎂 Anniversaires</div>' + bday;

    const host = $('home-next');
    host.innerHTML = bday;

    // Animation festive jouée automatiquement le jour J (une fois par chien par jour)
    if (todayDogs.length) {
      const dayKey = new Date().toISOString().slice(0, 10);
      for (let ti = 0; ti < todayDogs.length; ti++) {
        const flag = 'bdayShown_' + todayDogs[ti] + '_' + dayKey;
        let seen = false; try { seen = !!localStorage.getItem(flag); } catch (e) {}
        if (!seen) {
          try { localStorage.setItem(flag, '1'); } catch (e) {}
          (function (did) { setTimeout(function () { wishBirthday(did); }, 600); })(todayDogs[ti]);
          break;
        }
      }
    }
    if (upcoming) {
      const svc = upcoming.service || upcoming['Service souhaité'] || 'Séjour';
      const arr = upcoming.dateArrivee || upcoming["Date d'arrivée"];
      const dep = upcoming.dateDepart || upcoming['Date de départ'];
      const dog = upcoming.chien && upcoming.chien.nom ? upcoming.chien.nom : (upcoming['Nom du chien'] || '');
      const st = (upcoming.statut || upcoming._statut || '').toLowerCase();
      const stPill = st.includes('confirm') ? '<span class="pill ok">✅ Confirmée</span>'
        : '<span class="pill attente">⏳ En attente</span>';
      host.innerHTML +=
        '<div class="section-label">Prochain séjour</div>' +
        '<div class="card"><div class="card-title">📅 ' + esc(svc) + ' ' + stPill + '</div>' +
        (dog ? '<div style="font-size:.88rem;margin-bottom:6px;">🐕 ' + esc(dog) + '</div>' : '') +
        '<div style="font-size:.85rem;color:var(--text-muted);">Du <b style="color:var(--text)">' + fmtDate(arr) + '</b>' +
        (dep ? ' au <b style="color:var(--text)">' + fmtDate(dep) + '</b>' : '') + '</div></div>';
    } else {
      host.innerHTML +=
        '<div class="section-label">Prochain séjour</div>' +
        '<div class="card"><div class="empty">Aucune réservation à venir.<br><button class="btn btn-sm" style="margin-top:12px" onclick="App.go(\'reservation\')">📅 Réserver un séjour</button></div></div>';
    }
    // Aperçu galerie (photos récentes)
    if (App.galeriePreview) App.galeriePreview('home-gallery');
  }

  // Animation festive « Joyeux anniversaire »
  function showBirthdayOverlay(nom, turning, photoUrl) {
    const old = document.getElementById('bday-overlay'); if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'bday-overlay';
    let confetti = '';
    const colors = ['#E8A84C', '#7B6FA0', '#5A7A4A', '#F5C84A', '#C0392B', '#4A3F72'];
    for (let i = 0; i < 60; i++) {
      const c = colors[i % colors.length];
      const left = Math.random() * 100;
      const delay = (Math.random() * 1.2).toFixed(2);
      const dur = (2.4 + Math.random() * 1.6).toFixed(2);
      const size = (6 + Math.random() * 8).toFixed(0);
      confetti += '<span class="confetti" style="left:' + left + '%;background:' + c + ';width:' + size + 'px;height:' + size + 'px;animation-delay:' + delay + 's;animation-duration:' + dur + 's;"></span>';
    }
    const ans = turning ? turning + ' an' + (turning > 1 ? 's' : '') : '';
    ov.innerHTML = confetti +
      '<div class="bday-pop">' +
      (photoUrl ? '<div class="bday-photo"><img src="' + esc(photoUrl) + '" alt="Photo de ' + esc(nom) + '"></div>' : '<div class="bday-photo">🐶</div>') +
      '<div class="bday-pop-title">🎉 Joyeux anniversaire</div>' +
      '<div class="bday-pop-name">' + esc(nom) + '</div>' +
      (ans ? '<div class="bday-pop-sub">' + ans + ' aujourd\'hui 🎂</div>' : '') +
      '<div class="bday-pop-brand">🐾 De la part de toute l\'équipe Milou Dogs Provence</div>' +
      '<button class="btn btn-soleil" style="margin-top:16px;" onclick="document.getElementById(\'bday-overlay\').remove()">Fermer 🎈</button>' +
      '</div>';
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }
  function wishBirthday(id) {
    const d = _chiens[id] || {};
    const info = birthdayInfo(d.naissance) || {};
    showBirthdayOverlay(d.nom || 'votre chien', info.turning || '', d.photoUrl);
  }

  // ── API publique ──────────────────────────────────────────
  return {
    boot, go, showAuthTab, login, signup, resetPwd, logout, loginGoogle,
    toast, openLightbox, closeLightbox, renderHome, wishBirthday,
    // utils exposés pour les phases suivantes
    _state: () => ({ user: _user, profile: _profile, chiens: _chiens, resaList: _resaList, get selectedChienId() { return _selectedChienId; }, set selectedChienId(v) { _selectedChienId = v; } }),
    _db: () => db, _auth: () => auth,
    esc, borne, fmtDate, computeAge, initials, serviceClass, fileToDataURL, compressImage,
    setProfile: (p) => { _profile = p; }, getProfile: () => _profile,
    getUser: () => _user, getChiens: () => _chiens, getResaList: () => _resaList,
    setSelectedChien: (id) => { _selectedChienId = id; }, getSelectedChien: () => _selectedChienId,
    updateAvatar
  };
})();

// Lightbox délégué (images .zoomable)
document.addEventListener('click', (e) => {
  const z = e.target.closest && e.target.closest('img.zoomable');
  if (z) { e.preventDefault(); App.openLightbox(z.src); }
});

App.boot();
