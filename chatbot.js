(function(){

// Carnet Malin : offre pilotée par l'interrupteur de site-flags.js.
// Sans le fichier (ou avec le drapeau à false), le chatbot n'en parle jamais.
const CARNET_ON = !!(window.MDP_FLAGS && window.MDP_FLAGS.carnetMalin);

const REPONSES = [
  // ── NOMBRE DE CHIENS ─────────────────────────────────────
  {
    mots: ['chien','max','maximum','nombre','limite','simultane','capacite','combien de chiens'],
    rep: `🐕 Nous accueillons maximum {MAX} chiens en même temps.\n\nPas de box, pas de cage : ils vivent dans la maison, avec un terrain clôturé de 2 000 m².`
  },
  // ── TARIFS ───────────────────────────────────────────────
  {
    mots: ['tarif','prix','cout','coute','cher','combien','nuit','journee','demi','pension','euro','garderie','semaine','seance','devis'],
    rep: `🐾 Nos tarifs :\n\n🏠 Pension (nuit + journée) : 25€/nuit, et 10€ la première nuit si vous arrivez après 13h30\n☀️ Garderie journée : 20€\n🌤️ Garderie demi-journée : 10€\n🐣 Test 24 h (avant la 1re garde) : 25€\n🦮 Promenade : 15€\n🛁 Toilettage : 30€\n🏡 Visite à domicile : dès 8€/passage (selon l'animal)\n\n💡 Réductions : 2 animaux −10%, 3 animaux et + −15% (chiens, chats, lapins… tout compte)${CARNET_ON ? '\n🎟️ Carnet Malin : 10 nuits prépayées à prix réduit' : ''}\n\n🎄 Fêtes de fin d'année : la pension reste à 25€/nuit pendant les vacances de Noël, seules les nuits des 24, 25, 31 déc et 1er janv sont à 30€.\n\nUn devis instantané est calculé sur la page Réservation !`
  },
  // ── FÊTES DE FIN D'ANNÉE (majoration) ────────────────────
  {
    poids: 2, // « tarif Noël » demande les fêtes, pas la grille
    mots: ['noel','noël','fete','fetes','fêtes','reveillon','réveillon','jour de l an','nouvel an','decembre','décembre','janvier','24','25','31','majoration','vacances de noel'],
    rep: `🎄 Fêtes de fin d'année :\n\n✅ Pendant les vacances de Noël, la pension garde son tarif habituel de 25€/nuit.\n\nSeules 4 nuits passent à 30€ : celles des 24, 25, 31 décembre et 1er janvier — les jours les plus demandés de l'année.\n\nChaque nuit est facturée au tarif de son jour d'arrivée : un séjour qui contient un jour de fête est calculé jour par jour, sans majoration sur les autres nuits. La garderie, les promenades, les visites et le toilettage ne sont pas concernés.\n\nLes places partent vite sur ces dates — mieux vaut réserver tôt !`
  },
  // ── PROPRETÉ / DÉGÂTS ────────────────────────────────────
  {
    mots: ['propre','proprete','propreté','pipi','caca','crotte','accident','sale','salit','degat','dégât','degats','dégâts','casse','cassé','abime','abîme','detruit','détruit','ronge','abimer','responsabilite','responsabilité'],
    rep: `🧼 Propreté :\n\nChaque déjection — pipi ou caca — faite à l'intérieur est facturée 5€ pour la remise en état. Le décompte se fait par déjection, dès la première heure du séjour. On vous prévient le jour même, photos à l'appui, et on arrête le total ensemble à la restitution.\n\n🔨 Dégâts :\n\nSi le chien casse ou abîme quelque chose, c'est à la charge de son propriétaire : coût réel de la réparation ou du remplacement, avec justificatif à l'appui.\n\n💡 Et si ça arrive, aucune gêne à avoir : un chien parfaitement propre et sage chez lui peut ne pas l'être en pension — lieu inconnu, autres chiens, absence de ses maîtres. C'est très fréquent et ça n'a rien d'anormal. C'est simplement pour ça que ça se base sur ce qui se passe pendant le séjour, et vous êtes prévenu tout de suite.\n\nPensez à vérifier que votre assurance responsabilité civile couvre votre animal. Tout est détaillé dans nos conditions générales (articles 12 et 13).`
  },
  // ── CARNET MALIN (prépayé) — retirée du tableau si l'offre est désactivée.
  // Une question sur « le carnet » bascule alors sur la réponse vaccins,
  // qui liste déjà ce mot-clé pour le carnet de santé. C'est le bon repli.
  ...(CARNET_ON ? [{
    mots: ['carnet','malin','prepaye','prepayer','abonnement','forfait','pack nuit','10 nuits','fidelite','avance','credit'],
    rep: `🎟️ Le Carnet Malin :\n\nVous achetez 10 nuits d'avance à prix réduit, à utiliser quand vous voulez sur 1 an. Zéro paperasse à chaque garde, et c'est cumulable avec la réduction multi-chiens.\n\n⚠️ Une fois réglé, le carnet est ferme et définitif (pas de remboursement) — mais rien ne se perd tant qu'il vous reste des nuits.`
  }] : []),
  // ── VISITE À DOMICILE (tous animaux) ─────────────────────
  {
    mots: ['domicile','maison','chez moi','passage','passer','visite','lapin','furet','poule','rongeur','hamster','oiseau','tortue','poisson','nac','animaux'],
    rep: `🏡 La visite à domicile :\n\nVotre animal reste chez lui, nous passons nous en occuper (repas, eau, soins, câlins). Chiens, chats, lapins, poules, furets, rongeurs, oiseaux, tortues, poissons — pas de serpents 🙂\n\nSur la page Réservation, vous choisissez : l'animal, les dates (du… au…), et la fréquence (ex : 2 passages par semaine, ou 2 par jour). Le total et le déplacement se calculent tout seuls. Dès 8€/passage.`
  },
  // ── CHAT ─────────────────────────────────────────────────
  {
    mots: ['chat','chats','chaton','minou','felin','litiere','cat sitter','garder mon chat','garde chat','pension chat'],
    rep: `🐱 La garde de chat :\n\nOn ne fait pas de pension pour chat, et c'est volontaire : un chat tient à son territoire bien plus qu'aux voyages.\n\nIl reste donc chez lui et c'est nous qui venons : repas, eau, litière nettoyée, traitements si besoin, un vrai moment de présence, et des photos après chaque passage.\n\n💰 12€ la visite de 30 min, 17€ pour 1 heure. Jusqu'à 3 passages par jour.\n\n👉 Tout est détaillé sur la page « Garde de chat à domicile ».`
  },
  // ── RÉCUPÉRATION À DOMICILE ──────────────────────────────
  {
    mots: ['recuperation','recuperer','chercher','venir chercher','deplacement','kilometre','transport','ramener','emmener','conduire'],
    rep: `🚗 Transport à domicile :\n\nNous pouvons venir chercher votre chien et le ramener, jusqu'à une soixantaine de kilomètres. À Miramas, c'est offert, gare comprise. Ailleurs, le prix dépend de la distance : il s'affiche tout seul dans le devis de la page Réservation dès que vous tapez votre adresse.`
  },
  // ── PLUSIEURS ANIMAUX ────────────────────────────────────
  {
    mots: ['pack','duo','deux animaux','2 animaux','plusieurs animaux','chien et chat','combiner','ensemble','reduction','remise'],
    rep: `🐾 Plusieurs animaux, une seule réservation :\n\nVotre chien peut être en pension chez nous pendant que le chat reste chez vous et reçoit ses visites — tout se réserve d'un coup.\n\n💡 Une réduction s'applique automatiquement sur le total : −10% à partir de 2 animaux, −15% à partir de 3. Chiens, chats, lapins, poules : tout compte.\n\nEt si plusieurs animaux vivent au même endroit, un seul déplacement est facturé.`
  },
  // ── RÉSERVATION ──────────────────────────────────────────
  {
    mots: ['reserver','reserv','reservation','reserver','booker','prendre','rendez','comment','inscrire','inscription'],
    rep: `📅 Pour réserver :\n\n1. Remplissez le formulaire sur la page Réservation\n2. Ou appelez-nous / WhatsApp : 07 77 23 40 88\n\nLe prix s'affiche avant l'envoi, et rien n'est à payer en ligne : le règlement se fait à la fin du séjour.\n\n🐣 Avant la toute première garde, votre chien passe un Test 24 h chez nous (25€, nuit comprise).`
  },
  // ── DISPONIBILITÉS ───────────────────────────────────────
  {
    mots: ['dispo','disponible','disponibilite','place','libre','occupe','complet','plein','juillet','aout','vacances','ete','paques','ferie'],
    rep: `📅 Les places libres sont en direct sur la page Réservation : ouvrez « Voir les disponibilités en direct » à l'étape des dates.\n\nUne date serrée ? Appelez ou écrivez sur WhatsApp : 07 77 23 40 88. On vous répond sous 24 h.`
  },
  // ── TEST 24 H AVANT LA PREMIÈRE GARDE ────────────────────
  {
    mots: ['test','essai','24 h','24h','presentation','rencontre','premiere','premier','avant','decouvrir','connaitre','visiter la pension'],
    rep: `🐣 Avant la première garde, votre chien passe 24 h chez nous, nuit comprise : c'est le Test 24 h (25€).\n\nIl découvre la maison et les autres chiens, et on voit comment il vit la nuit. Il ne se fait qu'une seule fois.\n\nPas de date en tête ? Envoyez quand même votre demande : on vous appelle pour le fixer ensemble.\n\nUn chat, un lapin ou des poules gardés chez vous n'ont pas de test à faire.`
  },
  // ── VACCINS / SANTÉ ──────────────────────────────────────
  {
    mots: ['vaccin','vaccine','sante','obligatoire','carnet','puce','tique','traitement','vermifuge','antiparasitaire','chppil','non vaccine','pas vaccine','sans vaccin'],
    rep: `💉 Oui, les vaccins sont obligatoires !\n\nVotre chien doit être :\n• À jour de ses vaccins (CHPPiL minimum)\n• Identifié (puce ou tatouage)\n• Traité contre les puces, les tiques et les vers\n\nApportez son carnet de santé le jour du dépôt.`
  },
  // ── PHOTOS / NOUVELLES ───────────────────────────────────
  {
    mots: ['photo','nouvelle','suivi','whatsapp','sms','message','video','info','rassurer','nouvelles','quotidien'],
    rep: `📸 Oui, vous recevez des photos et un message chaque jour !\n\nVia WhatsApp, Facebook ou SMS selon votre préférence. Vous partez l'esprit tranquille 😊`
  },
  // ── NOURRITURE / ALIMENTATION ────────────────────────────
  {
    mots: ['nourriture','croquette','alimentation','repas','manger','nourrir','gamelle','regime','allergie','kibble'],
    rep: `🍖 Vous apportez la nourriture habituelle de votre chien !\n\nCela évite tout changement alimentaire et les problèmes digestifs. Nous gardons ses horaires et ses quantités.`
  },
  // ── MÉDICAMENTS ──────────────────────────────────────────
  {
    mots: ['medicament','traitement','comprime','pilule','soin','medical','ordonnance'],
    rep: `💊 Oui, pour les comprimés, les gouttes et les pommades. Pour une garde chez nous, à partir du 1er janvier 2027 : 2€ par jour et par chien.\n\nCochez la case « traitement » dans la réservation, puis apportez l'ordonnance, la boîte d'origine et un pilulier rempli jour par jour. \n\n🧀 Pour un comprimé, apportez obligatoirement de quoi le lui faire avaler, pour tout le séjour : Kiri, pâtée, jambon, friandises à creuser… Sans cela, nous ne pouvons pas le donner.\n\nSans ordonnance, nous ne donnons rien.\n\nPas de piqûres, insuline comprise. Si le traitement est trop lourd pour nous, on vous le dit avant de confirmer.`
  },
  // ── RACES / TAILLES ──────────────────────────────────────
  {
    mots: ['race','taille','grand','petit','gros','labrador','berger','bouledogue','chihuahua','epagneul','golden','husky','categorie','dangereux','1ere','2eme','agressif','mechant'],
    rep: `🐕 Nous accueillons presque tous les chiens, toutes races et toutes tailles !\n\nSeuls les chiens avec une agressivité avérée envers d'autres animaux ou humains ne peuvent pas être acceptés. Le Test 24 h permet de voir ça ensemble, sereinement.`
  },
  // ── CHIOT / VIEUX CHIEN ──────────────────────────────────
  {
    mots: ['chiot','bebe','jeune','vieux','vieille','age','senior','fragile','handicap'],
    rep: `🐶 Les chiots comme les seniors sont les bienvenus !\n\nChaque chien reçoit une attention adaptée à son âge et ses besoins. On en parle avec vous avant le Test 24 h.`
  },
  // ── PARRAINAGE ───────────────────────────────────────────
  {
    mots: ['parrain','parrainage','filleul','ami','recommande','recommandation','sponsor','offre','bon plan','gagne','gagner','combien gagne','si je parraine'],
    rep: `🎁 Notre offre parrainage :\n\n→ Vous parrainez un ami = 10€ offerts pour VOUS sur votre prochaine garde !\n→ Votre ami veut aussi une réduction ? Il n'a qu'à parrainer quelqu'un à son tour 😊\n\nIl suffit que votre ami entre votre code parrain en réservant. Votre code est dans votre espace client.`
  },
  // ── RÉDUCTIONS / PROMOS ──────────────────────────────────
  {
    mots: ['reduction','remise','promo','promotion','offre','gratuit','cadeau','nuit offerte'],
    rep: `💰 Comment payer moins cher :\n\n🐾 2 animaux : −10%, 3 animaux et plus : −15% (calculé tout seul dans le devis)\n🎴 Carte de fidélité : 1 demi-journée offerte à la 10e visite\n🤝 Parrainage : 10€ pour vous quand un ami réserve avec votre code`
  },
  // ── PAIEMENT ─────────────────────────────────────────────
  {
    mots: ['paiem','payer','virement','paypal','espece','cb','carte','cheque','acompte','depot','reglement'],
    rep: `💳 Modes de paiement acceptés :\n\n• Espèces\n• Virement bancaire\n• PayPal\n\nLe règlement se fait à la fin du séjour, quand vous récupérez votre chien. Aucun acompte n'est demandé pour réserver.`
  },
  // ── URGENCE VÉTÉRINAIRE ──────────────────────────────────
  {
    mots: ['urgence','veterinaire','accident','blesse','blessure','malade','maladie','probleme','sante','clinique','frais'],
    rep: `🚨 En cas d'urgence, nous vous appelons immédiatement.\n\nSi vous n'êtes pas joignable, votre chien est emmené chez le vétérinaire de votre choix (indiqué à la réservation) ou le plus proche.\n\nLes frais vétérinaires restent à votre charge.`
  },
  // ── TERRAIN / ESPACE ─────────────────────────────────────
  {
    mots: ['terrain','jardin','cloture','espace','superficie','2000','m2','exterieur','grand','nature','securise'],
    rep: `🏡 Notre terrain fait 2 000 m², entièrement clôturé et sécurisé.\n\nLes chiens sont en liberté toute la journée et ont accès à la maison la nuit. Pas de box, pas de cage !`
  },
  // ── VIE DANS LA MAISON ───────────────────────────────────
  {
    mots: ['maison','interieur','box','cage','chenil','conditions','dort','nuit','famille','ambiance'],
    rep: `🏠 Les chiens vivent vraiment dans la maison !\n\nPas de box, pas de cage. Ils dorment à l'intérieur la nuit et profitent du terrain de 2 000 m² la journée. Une vraie vie de famille 🐾`
  },
  // ── PLUSIEURS CHIENS MÊME FAMILLE ───────────────────────
  {
    mots: ['deux','2','plusieurs','frere','soeur','ensemble','meme famille','meme maison'],
    rep: `🐕🐕 Oui, plusieurs chiens de la même famille peuvent venir !\n\nIls restent ensemble, et la réduction se calcule toute seule dans le devis : −10% à 2, −15% à partir de 3.`
  },
  // ── CONTACT / TÉLÉPHONE ──────────────────────────────────
  {
    mots: ['contact','telephone','appel','appeler','joindre','numero','whatsapp','facebook','tiktok','reseau','mail','email'],
    rep: `📞 Contactez-nous :\n\n• Téléphone / WhatsApp : 07 77 23 40 88\n• Facebook : Milou Dogs Provence\n• TikTok : @miloudogs_provence\n\nOuvert 7j/7, de 8h à 12h et de 13h30 à 19h 🐾`
  },
  // ── HORAIRES ─────────────────────────────────────────────
  {
    mots: ['horaire','heure','ouvert','ouverture','ferme','quand','matin','soir','weekend','dimanche','samedi'],
    rep: `🕐 Nous sommes ouverts 7j/7, de 8h à 12h et de 13h30 à 19h.\n\n📞 07 77 23 40 88`
  },
  // ── LOCALISATION ─────────────────────────────────────────
  {
    mots: ['miramas','adresse','localisation','lieu','situe','trouve','ville','13','bouches','rhone','provence','trajet','distance','loin'],
    rep: `📍 Nous sommes à Miramas (13140), dans les Bouches-du-Rhône.\n\n🚗 11 min d'Istres, 18 min de Salon-de-Provence, 21 min de Fos-sur-Mer, 27 min de Martigues.\n\nL'adresse exacte vous est donnée à la confirmation. Toutes les communes : miloudogsprovence.fr/zone-desservie.html`
  },
  // ── PROMENADE ────────────────────────────────────────────
  {
    mots: ['promen','balade','sortie','marche','randon','foret','nature','dehors'],
    rep: `🦮 Promenades en pleine nature provençale : 15€\n\n30 à 60 minutes, seul ou en petit groupe, dans les environs de Miramas 🌿\n\nNous pouvons aussi venir le promener dans votre quartier : 15€ les 30 min, 20€ l'heure (déplacement offert à Miramas).`
  },
  // ── TOILETTAGE ───────────────────────────────────────────
  {
    mots: ['toilett','bain','brossage','poil','propre','coiffure','seche','shampoo','shampooing'],
    rep: `🛁 Toilettage simple : 30€ la séance (chiens de petite et moyenne taille).\n\nBain, séchage, brossage et nettoyage des oreilles — seul, ou pendant une pension ou une garderie.\n\nTous les détails : miloudogsprovence.fr/toilettage-chien.html`
  },
  // ── AVIS / RÉPUTATION ────────────────────────────────────
  {
    mots: ['avis','note','google','commentaire','reputation','etoile','stars','confiance','serieux','fiable'],
    rep: `⭐ Nous avons 5,0/5 sur Google avec {AVIS} avis.\n\nVous pouvez les lire sur notre page Avis 😊`
  },
  // ── VOUS VENEZ DE LOIN ───────────────────────────────────
  {
    mots: ['loin','lyon','geneve','suisse','paris','grenoble','toulouse','montpellier','nimes','visio','aeroport','avion','marignane','vitrolles','gare','train','croisiere','en vacances dans le sud','route des vacances','autoroute'],
    rep: `🧳 Vous venez de loin ? Pas besoin de faire la route deux fois.\n\nNous faisons connaissance en visio, et les 24 premières heures du séjour servent de test.\n\n📍 Miramas : 15 à 20 min de l'A7, 34 km de l'aéroport de Marseille. À la gare de Miramas, nous venons chercher votre chien gratuitement.\n\nTout est expliqué ici : miloudogsprovence.fr/pension-chien-sud-de-la-france.html`
  },
  // ── ASSURANCE ────────────────────────────────────────────
  {
    mots: ['assurance','assure','responsabilite','garantie','couvert','declare','siret','acaced','diplome'],
    rep: `🛡️ Oui : micro-entreprise déclarée, assurance responsabilité civile professionnelle et attestation ACACED pour les chiens.\n\nNos papiers, un par un : miloudogsprovence.fr/a-propos.html\nLes documents sont envoyés sur demande au 07 77 23 40 88.`
  },
];

const DEFAUT = `Je n'ai pas bien compris 😊\n\nEnvoyez-nous la question sur WhatsApp avec le bouton juste dessous : une vraie personne vous répond.\n\nMoi, je sais parler des tarifs${CARNET_ON ? ', du Carnet Malin' : ''}, des chats, des visites à domicile, du transport, des vaccins et du parrainage.\n\n📞 07 77 23 40 88`;

function normalise(t){
  return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ');
}
function repondre(msg){
  const m = normalise(msg), L = m.split(' ').filter(Boolean);
  let bestScore=0, bestRep=null;
  for(const r of REPONSES){
    // Un mot-clé compte s'il commence un mot du message (« ete » ne doit pas reconnaître « êtes »),
    // et il pèse sa longueur : « médicament » l'emporte sur « chien ».
    const vus=[...new Set(r.mots.map(x=>normalise(x).trim()))].filter(k=>
      k.includes(' ') ? m.includes(k) : k.length<4 ? L.includes(k) : L.some(x=>x.startsWith(k)));
    const score=vus.reduce((s,k)=>s+(k==='chien'?1:k.length),0)*(r.poids||1);
    if(score>bestScore){bestScore=score;bestRep=r.rep;}
  }
  // {MAX} et {AVIS} : valeurs de l'admin (posées par firebase-auth.js), sinon repli
  return (bestScore>0 ? bestRep : DEFAUT)
    .replace('{MAX}', window.MDP_MAX_CHIENS||8).replace('{AVIS}', window.MDP_NB_AVIS||99);
}

// ── STYLES ───────────────────────────────────────────────────
const css=`
#mdp-btn{position:fixed;bottom:24px;right:24px;z-index:9999;width:62px;height:62px;border-radius:50%;background:linear-gradient(135deg,#F5C84A,#E8A030);display:flex;align-items:center;justify-content:center;font-size:1.55rem;cursor:pointer;border:none;box-shadow:0 6px 24px rgba(232,160,48,0.5);transition:transform .3s;animation:mdppulse 2.8s ease-in-out infinite;}
#mdp-btn:hover{transform:scale(1.1);}
@keyframes mdppulse{0%,100%{box-shadow:0 6px 24px rgba(245,200,74,0.55);}50%{box-shadow:0 6px 36px rgba(232,160,48,0.9),0 0 0 10px rgba(245,200,74,0.08);}}
#mdp-notif{position:fixed;bottom:92px;right:24px;z-index:9998;background:white;border-radius:16px 16px 4px 16px;padding:12px 16px 12px 14px;box-shadow:0 8px 32px rgba(74,63,114,0.22);font-family:'Lato','Lato secours','Lato Android',sans-serif;font-size:.88rem;color:#2C2A26;max-width:220px;line-height:1.5;border:1px solid #E5E0D8;display:none;cursor:pointer;}
#mdp-notif strong{color:#4A3F72;}
#mdp-notif-close{float:right;background:none;border:none;font-size:.9rem;cursor:pointer;color:#6B6760;margin-left:8px;line-height:1;}
#mdp-box{position:fixed;bottom:92px;right:24px;z-index:9999;width:340px;max-width:calc(100vw - 32px);background:white;border-radius:20px;box-shadow:0 16px 56px rgba(74,63,114,0.25);border:1px solid #E5E0D8;display:none;flex-direction:column;overflow:hidden;font-family:'Lato','Lato secours','Lato Android',sans-serif;animation:mdpboxin .35s cubic-bezier(.23,1,.32,1);}
@keyframes mdpboxin{from{opacity:0;transform:translateY(16px) scale(.97);}to{opacity:1;transform:translateY(0) scale(1);}}
#mdp-head{background:linear-gradient(135deg,#2d1f4e,#4A3F72);padding:14px 16px;display:flex;align-items:center;gap:10px;}
#mdp-head-txt{flex:1;}
#mdp-head-txt span{color:white;font-weight:700;font-size:.95rem;display:block;}
#mdp-head-txt small{color:rgba(255,255,255,.7);font-size:.72rem;}
#mdp-close{background:none;border:none;color:rgba(255,255,255,.8);font-size:1.1rem;cursor:pointer;padding:0 4px;}
#mdp-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;max-height:340px;min-height:80px;scroll-behavior:smooth;}
.mdp-msg{max-width:84%;padding:10px 14px;border-radius:16px;font-size:.87rem;line-height:1.6;word-break:break-word;white-space:pre-wrap;}
.mdp-msg.bot{background:#F0EDF8;color:#2C2A26;border-radius:4px 16px 16px 16px;align-self:flex-start;}
.mdp-msg.bot a{color:#4A3F72;font-weight:700;text-decoration:underline;}
.mdp-msg.bot a[href^="tel:"]{white-space:nowrap;}
.mdp-acts{display:flex;flex-wrap:wrap;gap:8px;}
.mdp-acts a{padding:10px 14px;border-radius:20px;font-size:.84rem;font-weight:800;text-decoration:none;}
.mdp-acts .ma-resa{background:linear-gradient(135deg,#F5C84A,#E8A030);color:#1a0e00;}
.mdp-acts .ma-wa{background:#0F7A40;color:#fff;}
.mdp-msg.user{background:linear-gradient(135deg,#7B6FA0,#4A3F72);color:white;border-radius:16px 4px 16px 16px;align-self:flex-end;}
#mdp-suggestions{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 10px;}
.mdp-sug{background:#F0EDF8;border:1px solid #D8D2EE;color:#4A3F72;border-radius:20px;padding:6px 12px;font-size:.78rem;cursor:pointer;font-family:'Lato','Lato secours','Lato Android',sans-serif;transition:background .2s;white-space:nowrap;}
.mdp-sug:hover{background:#D8D2EE;}
#mdp-form{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #E5E0D8;}
#mdp-input{flex:1;border:1px solid #E5E0D8;border-radius:24px;padding:9px 14px;font-family:'Lato','Lato secours','Lato Android',sans-serif;font-size:.87rem;outline:none;color:#2C2A26;}
#mdp-input:focus{border-color:#7B6FA0;box-shadow:0 0 0 3px rgba(123,111,160,0.12);}
#mdp-send{background:linear-gradient(135deg,#7B6FA0,#4A3F72);border:none;border-radius:50%;width:36px;height:36px;flex-shrink:0;cursor:pointer;color:white;font-size:.9rem;}
@media(max-width:400px){#mdp-box,#mdp-notif{right:12px;width:calc(100vw - 24px);}#mdp-btn{right:12px;bottom:16px;}}
/* Mobile : robot discret — petit, sans pulsation ni bulle intrusive */
@media(max-width:760px){
  #mdp-btn{width:44px;height:44px;font-size:1.05rem;bottom:14px;right:12px;animation:none;box-shadow:0 4px 14px rgba(232,160,48,0.4);opacity:.92;}
  #mdp-notif{display:none!important;}
  #mdp-box{bottom:70px;}
  body.mdp-cta-on #mdp-btn{bottom:76px;}
  body.mdp-cta-on #mdp-box{bottom:130px;}
}
`;
const st=document.createElement('style');
st.textContent=css;
document.head.appendChild(st);

// ── HTML ─────────────────────────────────────────────────────
const notif=document.createElement('div');
notif.id='mdp-notif';
notif.innerHTML=`<button id="mdp-notif-close" aria-label="Fermer">✕</button><strong>🐾 Besoin d'aide ?</strong><br>Notre assistant répond à vos questions !`;
document.body.appendChild(notif);

// Page en anglais : le robot ne parle que français, WhatsApp le remplace
const EN=/^en/.test(document.documentElement.lang);
const btn=document.createElement('button');
if(EN) btn.style.display='none';
btn.id='mdp-btn';btn.title='Assistant Milou Dogs';btn.textContent='🤖';
btn.setAttribute('aria-label','Assistant Milou Dogs');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','mdp-box');
document.body.appendChild(btn);


const box=document.createElement('div');
box.id='mdp-box';box.setAttribute('role','dialog');box.setAttribute('aria-label','Assistant Milou Dogs');
box.innerHTML=`
<div id="mdp-head">
  <span style="font-size:1.4rem">🐾</span>
  <div id="mdp-head-txt"><span>Assistant Milou Dogs</span><small>Répond instantanément</small></div>
  <button id="mdp-close" aria-label="Fermer">✕</button>
</div>
<div id="mdp-msgs" role="log" aria-label="Conversation" tabindex="0"></div>
<div id="mdp-suggestions">
  <button class="mdp-sug">💰 Tarifs</button>
  <button class="mdp-sug">📅 Réserver</button>
  <button class="mdp-sug">🐕 Combien de chiens ?</button>
  <button class="mdp-sug">💉 Vaccins requis ?</button>
  <button class="mdp-sug">🎁 Parrainage</button>
  <button class="mdp-sug">📞 Contact</button>
</div>
<div id="mdp-form">
  <input id="mdp-input" type="text" placeholder="Posez votre question…" aria-label="Votre question" autocomplete="off">
  <button id="mdp-send" aria-label="Envoyer">➤</button>
</div>`;
document.body.appendChild(box);

// ── LOGIQUE ──────────────────────────────────────────────────
const msgs=document.getElementById('mdp-msgs');
const input=document.getElementById('mdp-input');
let open=false,notifDone=false,started=false;

// Pages, numéro : tout se touche. Un client sur téléphone ne recopie pas une adresse.
// Le texte est posé tel quel, sans HTML ; sur la page de réservation, pas de lien vers
// elle-même : il viderait le formulaire en cours.
const PAGE_ICI=location.pathname.split('/').pop()||'index.html';
function avecLiens(d,text){
  const re=/miloudogsprovence\.fr\/([a-z0-9-]+\.html)|07 77 23 40 88|page Réservation|page Avis|« Garde de chat à domicile »/g;
  let i=0,m;
  while((m=re.exec(text))){
    const cible=m[1]||{'07 77 23 40 88':'tel:0777234088','page Réservation':'reservation.html','page Avis':'avis.html'}[m[0]]||'garde-chat-domicile.html';
    if(cible===PAGE_ICI&&!m[1]) continue;
    d.append(text.slice(i,m.index));
    const a=document.createElement('a');
    a.href=cible.indexOf('tel:')===0?cible:'/'+cible;a.textContent=m[1]?'voir la page':m[0];
    d.append(a);i=m.index+m[0].length;
  }
  d.append(text.slice(i));
}
// Sous la dernière réponse : réserver, ou poser la même question à une vraie personne
function boutons(question){
  const vieux=msgs.querySelector('.mdp-acts');if(vieux)vieux.remove();
  const z=document.createElement('div');z.className='mdp-acts';
  const lien=(c,href,txt)=>{const a=document.createElement('a');a.className=c;a.href=href;a.textContent=txt;if(/^https/.test(href)){a.target='_blank';a.rel='noopener';}z.append(a);};
  if(PAGE_ICI!=='reservation.html') lien('ma-resa','/reservation.html','📅 Voir mon prix');
  lien('ma-wa','https://wa.me/33777234088?text='+encodeURIComponent('Bonjour, une question : '+question),'💬 Demander sur WhatsApp');
  // On montre le début de la réponse, pas sa fin
  const rep=msgs.lastElementChild;
  msgs.appendChild(z);if(rep)msgs.scrollTop=rep.offsetTop-msgs.offsetTop-10;
}
function addMsg(text,role){
  const d=document.createElement('div');
  d.className='mdp-msg '+role;
  if(role==='bot') avecLiens(d,text); else d.textContent=text;
  msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;
}
function send(text){
  text=text.trim();if(!text)return;
  input.value='';
  if(!started){document.getElementById('mdp-suggestions').style.display='none';started=true;}
  addMsg(text,'user');
  setTimeout(()=>{addMsg(repondre(text),'bot');boutons(text);},350);
}
function openChat(){
  open=true;box.style.display='flex';notif.style.display='none';notifDone=true;btn.textContent='✕';btn.setAttribute('aria-expanded','true');
  if(!started)addMsg("Bonjour ! 🐾 Comment puis-je vous aider ?",'bot');
  setTimeout(()=>input.focus(),100);
}
function closeChat(){open=false;box.style.display='none';btn.textContent='🤖';btn.setAttribute('aria-expanded','false');}

btn.addEventListener('click',()=>open?closeChat():openChat());
document.getElementById('mdp-close').addEventListener('click',closeChat);
document.getElementById('mdp-send').addEventListener('click',()=>send(input.value));
input.addEventListener('keydown',e=>{if(e.key==='Enter')send(input.value);});
box.addEventListener('keydown',e=>{if(e.key==='Escape'){closeChat();btn.focus();}});
notif.addEventListener('click',openChat);
document.getElementById('mdp-notif-close').addEventListener('click',e=>{e.stopPropagation();notif.style.display='none';notifDone=true;});
document.querySelectorAll('.mdp-sug').forEach(b=>b.addEventListener('click',()=>{openChat();send(b.textContent);}));

// Notification auto désactivée — trop intrusive sur mobile

// Masquer le bouton chatbot quand un champ de saisie est actif (mobile)
document.addEventListener('focusin', function(e){
  if(e.target.matches('input,textarea,select')){
    btn.style.opacity='0';btn.style.pointerEvents='none';
    notif.style.display='none';
  }
});
document.addEventListener('focusout', function(){
  setTimeout(function(){ btn.style.opacity='1';btn.style.pointerEvents=''; },300);
});

// Pas de bandeau cookies : le site ne dépose aucun traceur publicitaire ou
// d'audience tiers. L'ancien bloc Google Analytics n'a jamais eu d'identifiant
// (G-XXXXXXXXXX) et le bandeau couvrait le bas de l'écran pour rien. Avant de
// remettre un traceur, il faudra remettre un bandeau de consentement.

// ── Barre CTA sticky (mobile) : Réserver + WhatsApp + Appeler ──
(function(){
  const page=(location.pathname.split('/').pop()||'index.html');
  const skip=['reservation.html','espace-client.html','connexion.html','inscription.html','merci.html'];
  // Le Forfait Évasion a sa propre barre, avec son prix et son formulaire : la nôtre la cachait
  if(skip.indexOf(page)!==-1||document.querySelector('.ev-barre')) return;
  const css=`
  #mdp-cta-bar{position:fixed;bottom:0;left:0;right:0;z-index:9990;display:none;gap:0;background:rgba(26,22,37,.97);backdrop-filter:blur(10px);padding:10px 12px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -4px 24px rgba(0,0,0,.28);}
  #mdp-cta-bar a{flex:1;text-align:center;padding:13px 4px;border-radius:12px;font-family:'Lato','Lato secours','Lato Android',sans-serif;font-weight:800;font-size:.86rem;text-decoration:none;white-space:nowrap;}
  #mdp-cta-bar .cta-resa{background:linear-gradient(135deg,#F5C84A,#E8A030);color:#1a0e00;margin-right:8px;}
  #mdp-cta-bar .cta-wa{background:#0F7A40;color:#fff;margin-right:8px;}
  #mdp-cta-bar .cta-tel{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25);}
  @media(max-width:760px){
    #mdp-cta-bar.show{display:flex;}
    body{padding-bottom:calc(66px + env(safe-area-inset-bottom));}
    body.mdp-cta-on #mdp-btn{bottom:86px;}
    body.mdp-cta-on #mdp-top{bottom:158px;}
    body.mdp-cta-on #mdp-notif,body.mdp-cta-on #mdp-box{bottom:156px;}
  }`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const bar=document.createElement('div');
  bar.id='mdp-cta-bar';
  const T=EN?['📅 Book','Hello, I would like to book a stay for my dog. My dates: ','📞 Call','Book or contact us','+33777234088']
    :['📅 Réserver','Bonjour, je voudrais faire garder mon animal. Mes dates : ','📞 Appeler','Réserver ou nous joindre','0777234088'];
  bar.innerHTML='<a class="cta-resa" href="reservation.html">'+T[0]+'</a>'+
    '<a class="cta-wa" href="https://wa.me/33777234088?text='+encodeURIComponent(T[1])+'" target="_blank" rel="noopener">💬 WhatsApp</a>'+
    '<a class="cta-tel" href="tel:'+T[4]+'">'+T[2]+'</a>';
  bar.setAttribute('role','region');
  bar.setAttribute('aria-label',T[3]);
  document.body.appendChild(bar);
  let shown=false;
  window.addEventListener('scroll',function(){
    const want=window.scrollY>420;
    if(want!==shown){
      shown=want;
      bar.classList.toggle('show',want);
      document.body.classList.toggle('mdp-cta-on',want);
    }
  },{passive:true});
})();

// ── Bouton retour en haut ─────────────────────────────────────
(function(){
  const css2=`#mdp-top{position:fixed;bottom:96px;right:24px;z-index:9998;width:42px;height:42px;border-radius:50%;background:white;border:1.5px solid var(--border,#E5E0D8);color:#4A3F72;font-size:1.1rem;display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 16px rgba(74,63,114,0.18);transition:all .3s;}
  #mdp-top:hover{background:#4A3F72;color:white;border-color:#4A3F72;}
  @media(max-width:400px){#mdp-top{right:12px;}}`;
  const st2=document.createElement('style');st2.textContent=css2;document.head.appendChild(st2);
  const topBtn=document.createElement('button');
  topBtn.id='mdp-top';topBtn.title='Retour en haut';topBtn.innerHTML='↑';topBtn.style.display='none';
  document.body.appendChild(topBtn);
  topBtn.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  window.addEventListener('scroll',()=>{
    topBtn.style.display=window.scrollY>400?'flex':'none';
  },{passive:true});
})();

// ── Lien Google Maps dans le footer ──────────────────────────
(function(){
  const footer=document.querySelector('footer');
  if(!footer)return;
  const socialLinks=footer.querySelector('.social-links');
  if(!socialLinks)return;
  if(socialLinks.querySelector('[href*="google.com/maps"],[href*="maps.google"]'))return; // déjà ajouté
  const a=document.createElement('a');
  a.href='https://www.google.com/maps?cid=15388702352928937936';
  a.target='_blank';a.rel='noopener';a.textContent='📍 Miramas (Google Maps)';
  socialLinks.appendChild(a);
})();

})();

/* ── Carte Google à la demande : rien n'est demandé à Google avant le clic. Sans
   JavaScript, le lien ouvre simplement la fiche Google Maps. ── */
document.addEventListener('click',function(e){
  var a=e.target.closest && e.target.closest('.carte-clic a'); if(!a) return;
  e.preventDefault();
  var b=a.closest('.carte-clic'), f=document.createElement('iframe');
  f.title='Carte : Milou Dogs Provence à Miramas';
  f.width='100%'; f.height=b.getAttribute('data-hauteur')||'320'; f.style.cssText='border:0;display:block;';
  f.src='https://maps.google.com/maps?q=Rond-Point%20des%20Quatre%20Chemins,%20Miramas%2013140&z=12&output=embed';
  b.classList.add('ouverte'); b.textContent=''; b.appendChild(f);
});

/* ── MENU MOBILE : ordre imposé + « Plus » + Mon espace / Déconnexion ─────────
   Ne s'exécute QUE sur téléphone → le menu de l'ordinateur reste intact. */
(function(){
  try{
    var ul=document.getElementById('navlinks');
    if(!ul || ul.dataset.simpl) return;
    if(!window.matchMedia('(max-width:1023px)').matches) return; // ordi : on ne touche à rien
    ul.dataset.simpl='1';

    function liByHref(fn){
      var lis=[].slice.call(ul.querySelectorAll('li'));
      for(var i=0;i<lis.length;i++){
        var a=lis[i].querySelector('a'); if(!a) continue;
        var h=(a.getAttribute('href')||'').split('/').pop().split('#')[0];
        if(h===fn) return lis[i];
      }
      return null;
    }
    function mkLi(cls,href,icon,txt,onclick){
      var li=document.createElement('li'); li.className=cls;
      var a=document.createElement('a'); a.href=href; a.setAttribute('data-icon',icon); a.textContent=txt;
      if(onclick) a.addEventListener('click',onclick);
      li.appendChild(a); return li;
    }

    // Items principaux (dans l'ordre voulu)
    var accueil=liByHref('index.html'), services=liByHref('services.html');
    var reserv=liByHref('reservation.html'), avis=liByHref('avis.html');
    var animaux=liByHref('garde-animaux-domicile-miramas.html');
    // Items secondaires → regroupés sous « Plus »
    var primary=['index.html','services.html','garde-animaux-domicile-miramas.html','avis.html','reservation.html','espace-client.html','connexion.html'];
    var extras=[].slice.call(ul.querySelectorAll('li')).filter(function(li){
      if(li.classList.contains('nav-mobile-cta')) return false;
      var a=li.querySelector('a'); if(!a) return false;
      var h=(a.getAttribute('href')||'').split('/').pop().split('#')[0];
      return primary.indexOf(h)===-1;
    });
    extras.forEach(function(li){ li.classList.add('nav-extra'); });

    // Bouton « Plus ▾ »
    var toggle=document.createElement('li'); toggle.className='nav-more-toggle';
    // C'est un bouton d'interface, pas un lien : un <a href="javascript:..."> est
    // compte par Google comme un lien qui ne mene nulle part, et annonce comme
    // tel par les lecteurs d'ecran.
    var tlink=document.createElement('button'); tlink.type='button';
    tlink.setAttribute('data-icon','➕'); tlink.textContent='Plus de pages';
    tlink.setAttribute('aria-expanded','false');
    tlink.addEventListener('click',function(){ var o=ul.classList.toggle('show-extra');
      tlink.textContent=o?'Moins de pages':'Plus de pages';
      tlink.setAttribute('data-icon',o?'➖':'➕');
      tlink.setAttribute('aria-expanded',o?'true':'false'); });
    toggle.appendChild(tlink);

    // Mon espace / Déconnexion = l'item auth existant (#nav-auth-item), géré par firebase-auth.js
    var monEspace=document.getElementById('nav-auth-item') || liByHref('espace-client.html') || liByHref('connexion.html');

    // Bouton CTA « Réserver » redondant → masqué (on a déjà Réservation dans le menu)
    var cta=ul.querySelector('.nav-mobile-cta'); if(cta) cta.style.display='none';

    // Ré-agencement : Mon espace, Accueil, Services, Chats & NAC, Réservation, Avis, Plus + le reste
    var order=[monEspace, accueil, services, animaux, reserv, avis, toggle].concat(extras);
    order.forEach(function(el){ if(el) ul.appendChild(el); });

    // Styles (une fois)
    if(!document.getElementById('nav-simpl-css')){
      var st=document.createElement('style'); st.id='nav-simpl-css';
      // Le bouton reprend exactement l'apparence d'une entree du menu
      // (meme marge, meme police, pastille d'icone, separateur), plus une
      // fleche a droite qui pivote a l'ouverture.
      st.textContent='.nav-more-toggle button{background:none;border:none;font:inherit;cursor:pointer;width:100%;text-align:left;display:flex;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid var(--border);font-family:Lato,Lato secours,Lato Android,sans-serif;font-size:.78rem;font-weight:700;text-transform:uppercase;letter-spacing:.12em;color:var(--text-muted);}'+
        '.nav-more-toggle button::before{content:attr(data-icon);width:32px;height:32px;border-radius:10px;background:var(--lavande-light);display:flex;align-items:center;justify-content:center;font-size:.9rem;flex-shrink:0;}'+
        '.nav-more-toggle button::after{content:"";margin-left:auto;margin-right:4px;width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .2s;}'+
        '.nav-more-toggle button[aria-expanded=true]::after{transform:rotate(-135deg);}'+
        '.nav-more-toggle button:hover,.nav-more-toggle button[aria-expanded=true]{color:var(--lavande-dark);}'+
        '@media(max-width:1023px){#navlinks{background:#FAF6F0;}.nav-more-toggle{display:block;}#navlinks .nav-extra{display:none!important;}#navlinks.show-extra .nav-extra{display:block!important;}}';
      document.head.appendChild(st);
    }
  }catch(e){}
})();
