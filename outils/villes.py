#!/usr/bin/env python3
"""Pages villes : un fichier texte par page (outils/villes/*.txt) -> le HTML du site.

    python3 outils/villes.py            régénère toutes les pages villes, la page
                                        des communes desservies et la liste de l'accueil
    python3 outils/villes.py istres     seulement les pages dont le nom contient « istres »

On corrige le texte ici, jamais dans le HTML : il serait écrasé.
Règle du projet : deux pages ne se ressemblent pas à plus de 14 % (tests/similarite.py).
Le menu, le pied de page et les polices sont repris de promenade-chien.html.

Écriture des textes : « ## » titre, « - » liste, « ?? » question (réponse dessous),
« ! IMG_1075 | description | légende » photo, [texte](lien), **gras**.
Prix calculés, qui suivent l'administration quand le tarif du déplacement change :
  {km} {min} {depl}                distance, durée, déplacement d'une journée
  {chat} {chien} {chat2} {chien2}  un ou deux passages le même jour, trajet compris
  {=25;r10;x7;p95}                 25 € de visites par jour sur 7 jours, plus 95 € de pension, −10 %
"""
import json, re, html, os, sys, glob, datetime, urllib.parse
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(ICI)
SITE = 'https://miloudogsprovence.fr/'
C = json.load(open(os.path.join(ICI, 'communes.json'), encoding='utf8'))
AVIS = json.load(open(os.path.join(ICI, 'avis.json'), encoding='utf8'))
FIXE, PAR_KM, CHAT, CHIEN = 10, .5, 12, 15     # tarifs de l'administration à la génération
JOUR = datetime.date.today().isoformat()

cadre = open(os.path.join(R, 'promenade-chien.html'), encoding='utf8').read()
POLICES = re.search(r'<style>@font-face.*?</style>', cadre, re.S).group(0)
MENU = re.search(r'<body>\n(<nav>.*?</nav>)', cadre, re.S).group(1)
PIED = re.search(r'(<footer.*?</footer>)', cadre, re.S).group(1)
FIN = cadre[cadre.index('</footer>') + 9:]

CSS = '''<style>
.v-hero{margin-top:70px;background:linear-gradient(135deg,#2d1f4e 0%,#4A3F72 100%);color:#fff;padding:26px 5% 52px;}
.v-in{max-width:1080px;margin:0 auto;}
.v-fil{font-size:.8rem;line-height:1.6;color:rgba(255,255,255,.72);padding:0;}
.v-fil a{color:#F5C84A;text-underline-offset:3px;}
.v-hero h1{font-size:clamp(1.95rem,4.8vw,3.05rem);line-height:1.16;color:#fff;margin:22px 0 0;max-width:22ch;text-wrap:balance;}
.v-chapo{font-size:1.08rem;line-height:1.7;color:rgba(255,255,255,.88);max-width:62ch;margin-top:16px;}
.v-faits{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin-top:20px;}
.v-faits li{border:1px solid rgba(245,200,74,.55);border-radius:20px;padding:6px 13px;font-size:.85rem;font-weight:700;line-height:1.35;}
.v-btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px;}
.v-btns a{border-radius:32px;padding:14px 26px;font-weight:700;font-size:.96rem;text-decoration:none;border:1.5px solid rgba(255,255,255,.4);color:#fff;}
.v-btns a.v-or{background:#F5C84A;border-color:#F5C84A;color:#1a0e00;}
.v-corps{display:grid;grid-template-columns:minmax(0,1fr) 316px;gap:56px;max-width:1080px;margin:0 auto;padding:54px 5% 60px;box-sizing:content-box;align-items:start;}
.v-texte h2{font-size:1.58rem;line-height:1.28;color:var(--lavande-dark);margin:40px 0 12px;text-wrap:balance;}
.v-texte h2:first-child{margin-top:0;}
.v-texte p,.v-texte li{font-size:1.01rem;line-height:1.75;color:var(--text);max-width:66ch;}
.v-texte p{margin:0 0 14px;}
.v-texte ul,.v-texte ol{margin:0 0 16px;padding-left:20px;}
.v-texte li{margin-bottom:6px;}
.v-texte a,.v-carte a.v-lien{color:var(--lavande);font-weight:700;text-underline-offset:3px;}
.v-carte{position:sticky;top:92px;background:#fff;border:1px solid var(--border);border-radius:18px;padding:22px;}
.v-carte h2{font-size:1.12rem;color:var(--lavande-dark);margin:0 0 8px;}
.v-carte dl{margin:0;}
.v-carte dl div{display:flex;justify-content:space-between;gap:14px;padding:10px 0;border-bottom:1px solid var(--border);font-size:.92rem;line-height:1.4;}
.v-carte dt{color:var(--text-muted);}
.v-carte dd{margin:0;font-weight:700;color:var(--lavande-dark);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;}
.v-carte p{font-size:.84rem;line-height:1.55;color:var(--text-muted);margin:12px 0 0;}
.v-carte .btn-primary{display:block;text-align:center;margin-top:16px;padding:13px 18px;}
.v-photo{margin:26px 0 30px;max-width:640px;}
.v-photo img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:16px;background:var(--lavande-light);}
.v-photo figcaption{margin-top:8px;font-size:.86rem;line-height:1.5;color:var(--text-muted);}
.v-table{width:100%;max-width:640px;border-collapse:collapse;margin:6px 0 20px;font-size:.95rem;}
.v-table th,.v-table td{text-align:left;padding:11px 10px 11px 0;border-bottom:1px solid var(--border);line-height:1.4;font-variant-numeric:tabular-nums;}
.v-table th{color:var(--text-muted);font-size:.82rem;font-weight:700;}
.v-table td:not(:first-child),.v-table th:not(:first-child){text-align:right;white-space:nowrap;}
.v-avis{margin:32px 0;padding:4px 0 4px 20px;border-left:3px solid var(--soleil);}
.v-avis blockquote{margin:0;font-family:'Playfair Display',serif;font-style:italic;font-size:1.12rem;line-height:1.6;color:var(--lavande-dark);max-width:58ch;}
.v-avis figcaption{margin-top:8px;font-size:.86rem;color:var(--text-muted);}
.v-texte details{background:#fff;border:1px solid var(--border);border-radius:14px;margin-bottom:10px;max-width:70ch;}
.v-texte summary{cursor:pointer;padding:15px 18px;font-weight:700;color:var(--lavande-dark);line-height:1.45;}
.v-texte details p{padding:0 18px 16px;margin:0;}
.v-pres{background:var(--lavande-light);padding:44px 5%;}
.v-pres h2{font-size:1.3rem;color:var(--lavande-dark);margin-bottom:14px;}
.v-pres ul{list-style:none;display:flex;flex-wrap:wrap;gap:9px;}
.v-pres a{display:block;background:#fff;border:1px solid var(--border);border-radius:22px;padding:9px 16px;font-size:.9rem;font-weight:700;color:var(--lavande-dark);text-decoration:none;}
.v-pres small{font-weight:400;color:var(--text-muted);}
@media(max-width:860px){.v-corps{grid-template-columns:1fr;gap:30px;padding:30px 5% 46px;}.v-carte{position:static;order:-1;}.v-btns a{flex:1 1 100%;text-align:center;}.v-hero{padding-bottom:36px;}}
</style>'''

# Les mots des blocs communs changent d'une page à l'autre
CARTE = [
 dict(t='Depuis {v}', route='Route', chat='Visite, un chat', chat2='Deux visites le même jour', chien='Visite, un chien', cherche='Venir le chercher', note='Déplacement compris. Il ne compte qu\'une fois par jour.'),
 dict(t='{v} en chiffres', route='Trajet', chat='Un passage pour un chat', chat2='Matin et soir', chien='Un passage pour un chien', cherche='On passe le prendre', note='Prix d\'une journée, trajet inclus, pour une adresse au centre.'),
 dict(t='Ce que ça coûte à {v}', route='Jusqu\'à la pension', chat='Chat : une visite', chat2='Chat : deux visites', chien='Chien : une visite', cherche='Transport aller', note='Notre route est comprise dans ces montants. L\'adresse exacte affine le calcul.'),
 dict(t='Prix et trajet, {v}', route='En voiture', chat='Chat, 30 minutes sur place', chat2='Chat, 2 × 30 minutes', chien='Chien, 30 minutes sur place', cherche='Prise en charge chez vous', note='Tout est inclus, y compris nos kilomètres, comptés pour la journée.'),
 dict(t='Repères pour {v}', route='Distance', chat='Nourrir un chat', chat2='Nourrir un chat, 2 fois', chien='Sortir un chien', cherche='Aller le chercher', note='Estimation depuis le centre-ville, frais de route ajoutés.'),
]
PENSION = ['Pension, la nuit', 'Une nuit de pension', 'Pension : la nuit', 'Nuit en pension', 'Dormir chez nous']
BTN1 = ['Voir les dates et le prix', 'Réserver sa place', 'Demander une garde', 'Choisir mes dates', 'Réserver en ligne']
BTN2 = ['Écrire sur WhatsApp', 'Question sur WhatsApp', 'Nous écrire sur WhatsApp', 'WhatsApp', 'En parler sur WhatsApp']
QUEST = ['Questions fréquentes', 'On nous demande souvent', 'Vos questions', 'Bon à savoir avant de réserver', 'Avant de vous décider']
PRES = ['Les communes voisines', 'Autour de {v}', 'Aussi dans le secteur', 'Vous habitez à côté ?', 'Nos autres communes']
FAITS = [['{r}', '25 € la nuit', '5,0 · 89 avis Google'], ['Sans box ni cage', '{r}', 'Noté 5/5 sur Google'], ['8 chiens au plus', '{r}', '★ 5,0 sur Google'],
         ['2 000 m² clôturés', 'dès 25 €', '{r}'], ['{r}', 'Photos chaque jour', '89 avis, 5 étoiles']]
FAITS_CHAT = [['12 € la visite', 'Photos à chaque passage', '★ 5,0 sur Google'], ['Il reste chez lui', '30 min sur place', '89 avis, 5 étoiles'], ['Dès 12 €', 'Litière comprise', 'Noté 5/5 sur Google'],
              ['1 à 3 visites par jour', '12 € les 30 min', '5,0 · 89 avis Google'], ['Repas, litière, jeux', 'Dès 12 €', '★ 5,0 sur Google']]


def prix(x):
    x = round(x, 2)
    return (f'{int(x)}' if x == int(x) else f'{x:.2f}'.replace('.', ',')) + ' €'


def valeurs(ville):
    """Texte simple et version « vivante » (span recalculé si le tarif change)."""
    c = C[ville]; km = c['km']; d = 0 if ville == 'Miramas' else FIXE + 2 * km * PAR_KM
    brut = {'km': f'{km} km', 'min': f"{c['min']} minutes", 'depl': prix(d), 'chat': prix(CHAT + d), 'chien': prix(CHIEN + d),
            'chat2': prix(2 * CHAT + d), 'chien2': prix(2 * CHIEN + d), 'chercher': prix(d), 'cp': c['cp'], 'v': ville}
    base = {'depl': 0, 'chat': CHAT, 'chien': CHIEN, 'chat2': 2 * CHAT, 'chien2': 2 * CHIEN, 'chercher': 0}
    vif = dict(brut)
    for k, b in base.items():
        if d: vif[k] = f'<span data-km="{km}" data-base="{b}">{brut[k]}</span>'
    brut['_d'] = vif['_d'] = d; vif['_km'] = km
    return brut, vif


def calc(m, v):
    """{=BASE;rREMISE;xJOURS;pPENSION} : même arrondi que le formulaire (remise arrondie à l'euro)."""
    b = int(m.group(1)); r = int(m.group(2) or 0); n = int(m.group(3) or 1); plus = int(m.group(4) or 0)
    s = (v['_d'] + b) * n + plus; p = prix(s - int(s * r / 100 + .5))
    if '_km' in v and v['_d']:
        return f'<span data-km="{v["_km"]}" data-base="{b}" data-r="{r}" data-n="{n}" data-p="{plus}">{p}</span>'
    return p


FORMULE = re.compile(r'\{=(\d+)(?:;r(\d+))?(?:;x(\d+))?(?:;p(\d+))?\}')


def typo(t):
    t = re.sub(r' ([?!:;€%»])', '\u00a0\\1', t).replace('« ', '«\u00a0')
    return re.sub(r'(\d) (km|min|minutes|heures|nuits|chiens|m²|h\b|€)', '\\1\u00a0\\2', t)


def en_ligne(t, v):
    t = html.escape(t, quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: f'<a href="{m.group(2)}"' + (' target="_blank" rel="noopener"' if m.group(2).startswith('http') else '') + f'>{m.group(1)}</a>', t)
    t = FORMULE.sub(lambda m: calc(m, v), t)
    return typo(re.sub(r'\{(\w+)\}', lambda m: v[m.group(1)], t))


def nu(t, brut):
    t = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', t).replace('**', '')
    t = FORMULE.sub(lambda m: calc(m, brut), t)
    return re.sub(r'\{(\w+)\}', lambda m: brut[m.group(1)], t)


def photo(b, v):
    f, alt, leg = [x.strip() for x in b[1:].split('|')]
    grand = f + '-800.webp'; petit = f + '-500.webp'
    return (f'<figure class="v-photo"><img src="{petit}" srcset="{petit} 500w, {grand} 800w" sizes="(max-width:860px) 90vw, 640px" width="800" height="600" '
            f'alt="{html.escape(alt, quote=True)}" loading="lazy" decoding="async"><figcaption>{en_ligne(leg, v)}</figcaption></figure>')


def lire(p):
    tete, corps = open(p, encoding='utf8').read().split('\n---\n', 1)
    d = dict(l.split(': ', 1) for l in tete.strip().split('\n'))
    d['slug'] = os.path.basename(p)[:-4]; d['corps'] = corps.strip()
    return d


def de(v):   # d'Istres, de Grans
    return ("d'" if v[0] in 'AEIOUÉÈHaeiou' else 'de ') + v


def page(d, i, toutes):
    v = d['ville']; genre = d['genre']; visites = d.get('visites') != 'non'
    brut, vif = valeurs(v); c = C[v]
    k = CARTE[i % 5]; url = SITE + d['slug'] + '.html'
    route = 'À Miramas même' if v == 'Miramas' else f"{brut['km']} · {c['min']} min"
    # corps
    out, faq, liste = [], [], False
    blocs = [b.strip() for b in re.split(r'\n\s*\n', d['corps'])]
    avis = AVIS[d['avis']] if d.get('avis') else None
    place = max(2, sum(1 for b in blocs if not b.startswith('??')) // 2)
    n = 0
    for b in blocs:
        if b.startswith('?? '):
            q, r = b[3:].split('\n', 1); faq.append((q.strip(), ' '.join(r.split('\n')).strip())); continue
        if avis and n >= place and b.startswith('## '):
            out.append(f'<figure class="v-avis"><blockquote>«\u00a0{typo(html.escape(avis["t"], quote=False))}\u00a0»</blockquote><figcaption>{avis["n"]}, avis Google{" pour la garde de son chien" if genre == "chat" else ""}</figcaption></figure>'); avis = None
        n += 1
        if b.startswith('## '): out.append(f'<h2>{en_ligne(b[3:], vif)}</h2>')
        elif b.startswith('! '): out.append(photo(b, vif)); n -= 1
        elif b.startswith('1. '): out.append('<ol>' + ''.join(f'<li>{en_ligne(re.sub(r"^[0-9]+[.] ", "", x), vif)}</li>' for x in b.split('\n')) + '</ol>')
        elif b.startswith('- '): out.append('<ul>' + ''.join(f'<li>{en_ligne(x[2:], vif)}</li>' for x in b.split('\n')) + '</ul>')
        else: out.append(f'<p>{en_ligne(" ".join(b.split(chr(10))), vif)}</p>')
    if avis: out.append(f'<figure class="v-avis"><blockquote>«\u00a0{typo(html.escape(avis["t"], quote=False))}\u00a0»</blockquote><figcaption>{avis["n"]}, avis Google{" pour la garde de son chien" if genre == "chat" else ""}</figcaption></figure>')
    if faq:
        out.append(f'<h2>{QUEST[i % 5]}</h2>')
        out += [f'<details><summary>{en_ligne(q, vif)}</summary><p>{en_ligne(r, vif)}</p></details>' for q, r in faq]
    # carte de prix
    L = []
    if v != 'Miramas': L.append((k['route'], route))
    if genre != 'chat': L.append((PENSION[i % 5], '25 €'))
    if visites and genre != 'chien': L += [(k['chat'], vif['chat']), (k['chat2'], vif['chat2'])]
    if visites and genre != 'chat': L.append((k['chien'], vif['chien']))
    if genre != 'chat' and v != 'Miramas' and visites: L.append((k['cherche'], vif['chercher']))
    note = k['note'] if visites and v != 'Miramas' else ('Miramas est notre commune : aucun frais de route.' if v == 'Miramas' else d.get('note', ''))
    lien = 'reservation.html?animal=chat' if genre == 'chat' else 'reservation.html?service=pension'
    carte = (f'<aside class="v-carte"><h2>{typo(k["t"].format(v=v))}</h2><dl>' + ''.join(f'<div><dt>{typo(a)}</dt><dd>{typo(b)}</dd></div>' for a, b in L) + '</dl>'
             + (f'<p>{typo(note)}</p>' if note else '') + f'<a class="btn-primary" href="{lien}">{BTN1[(i + 2) % 5]}</a></aside>')
    faits = [typo(x.format(r=route if v != 'Miramas' else 'À Miramas')) for x in (FAITS_CHAT if genre == 'chat' else FAITS)[i % 5]]
    btns = f'<a class="v-or" href="{lien}">{BTN1[i % 5]}</a>'
    if genre == 'mixte': btns += '<a href="reservation.html?animal=chat">Faire garder un chat</a>'
    wa = 'https://wa.me/33777234088?text=' + urllib.parse.quote(f"Bonjour, j'habite {'à ' if not v.startswith(('La ', 'Le ')) else 'à '}{v} et je cherche une garde pour mon {'chat' if genre == 'chat' else 'animal'}.")
    btns += f'<a href="{wa}" target="_blank" rel="noopener">{BTN2[i % 5]}</a>'
    # voisines : les pages les plus proches, à vol d'oiseau
    def dist(o):
        a, b = c['pos'], C[o['ville']]['pos']; return ((a[0] - b[0]) * 111) ** 2 + ((a[1] - b[1]) * 80) ** 2
    vus, pres = {v}, []
    for o in sorted((o for o in toutes if (o['genre'] == 'chat') == (genre == 'chat')), key=dist):
        if o['ville'] in vus: continue
        vus.add(o['ville']); pres.append(o)
        if len(pres) == 6: break
    jumelle = [o for o in toutes if o['ville'] == v and o['slug'] != d['slug']]
    puces = [f'<li><a href="{o["slug"]}.html">{"Garde de chat" if o["genre"] == "chat" else "Garde de chien"} à {v}</a></li>' for o in jumelle]
    puces += [f'<li><a href="{o["slug"]}.html">{o["ville"]}</a></li>' for o in pres] + ['<li><a href="zone-desservie.html">Toutes les communes</a></li>']
    # données structurées
    pro = {"@type": "LocalBusiness", "@id": SITE + "#entreprise", "name": "Milou Dogs Provence", "url": SITE, "telephone": "+33777234088", "image": SITE + "hero-banner.webp",
           "priceRange": "8 € – 35 €", "address": {"@type": "PostalAddress", "addressLocality": "Miramas", "postalCode": "13140", "addressRegion": "Bouches-du-Rhône", "addressCountry": "FR"}}
    def offre(n, p, u=None): return {"@type": "Offer", "name": n, "price": p, "priceCurrency": "EUR", "url": SITE + (u or d['slug'] + '.html')}
    offres = ([offre('Pension pour chien, la nuit', '25'), offre('Garderie pour chien, la journée', '20', 'garderie-chien.html')] if genre != 'chat' else [])
    if visites and genre != 'chien': offres.append(offre('Visite à domicile pour un chat, 30 minutes, hors déplacement', '12'))
    if visites and genre != 'chat': offres.append(offre('Visite à domicile pour un chien, 30 minutes, hors déplacement', '15'))
    fil = [('Accueil', '')] + ([('Garde de chat à domicile', 'garde-chat-domicile.html')] if genre == 'chat' else [('Communes desservies', 'zone-desservie.html')]) + [(v, d['slug'] + '.html')]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url, "url": url, "name": d['titre'], "description": nu(d['desc'], brut), "inLanguage": "fr-FR", "dateModified": JOUR, "about": {"@id": SITE + "#entreprise"}},
        {"@type": "Service", "name": nu(d['h1'], brut), "serviceType": d['service'], "provider": pro,
         "areaServed": {"@type": "City", "name": v, "containedInPlace": {"@type": "AdministrativeArea", "name": 'Vaucluse' if c['insee'].startswith('84') else "Bouches-du-Rhône"}}, "offers": offres},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": a + 1, "name": n_, "item": SITE + u_} for a, (n_, u_) in enumerate(fil)]}]}
    if faq: ld["@graph"].append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": nu(q, brut), "acceptedAnswer": {"@type": "Answer", "text": nu(r, brut)}} for q, r in faq]})
    ariane = ' › '.join([f'<a href="{u_ or "index.html"}">{n_}</a>' for n_, u_ in fil[:-1]] + [f'<span>{v}</span>'])
    e = lambda t: html.escape(nu(t, brut), quote=True)
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>{e(d['titre'])}</title>
<meta name="description" content="{e(d['desc'])}">
<link rel="canonical" href="{url}">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:locale" content="fr_FR"><meta property="og:url" content="{url}">
<meta property="og:title" content="{e(d['titre'])}">
<meta property="og:description" content="{e(d['desc'])}">
<meta property="og:image" content="{SITE}hero-banner.png">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False, separators=(',', ':'))}</script>
{POLICES}
<link rel="stylesheet" href="style.css">
{CSS}
</head>
<body>
<!-- Page écrite par outils/villes.py à partir de outils/villes/{d['slug']}.txt : corriger le texte là-bas. -->
{MENU}
<main id="contenu">
<div class="v-hero"><div class="v-in">
  <nav aria-label="Fil d'ariane" class="v-fil">{ariane}</nav>
  <h1>{en_ligne(d['h1'], vif)}</h1>
  <p class="v-chapo">{en_ligne(d['chapo'], vif)}</p>
  <ul class="v-faits">{''.join(f'<li>{x}</li>' for x in faits)}</ul>
  <div class="v-btns">{btns}</div>
</div></div>
<div class="v-corps">
<div class="v-texte">
{chr(10).join(out)}
</div>
{carte}
</div>
<div class="v-pres"><div class="v-in">
  <h2>{PRES[i % 5].format(v=v)}</h2>
  <ul>{''.join(puces)}</ul>
</div></div>
</main>
{PIED}''' + FIN.replace('</body>', '''<script>
/* Déplacement : si le tarif change dans l'administration, les prix de cette page suivent. */
document.addEventListener('DOMContentLoaded',function(){try{MDPdb.lire('site_config/tarifs').then(function(t){
  if(!t||t.deplFixe==null) return;
  var f=Number(t.deplFixe),k=Number(t.deplKm==null?.5:t.deplKm);
  document.querySelectorAll('[data-km]').forEach(function(e){var s=(f+2*e.dataset.km*k+Number(e.dataset.base))*(e.dataset.n||1)+Number(e.dataset.p||0),p=Math.round((s-Math.round(s*(e.dataset.r||0)/100))*100)/100;e.textContent=String(p%1?p.toFixed(2):p).replace('.',',')+'\\u00a0€';});
}).catch(function(){});}catch(e){}});
</script>
</body>''')


def ordre(D): return sorted(D, key=lambda d: (C[d['ville']]['km'], d['genre'] == 'chat'))


if __name__ == '__main__':
    filtre = sys.argv[1] if len(sys.argv) > 1 else ''
    D = ordre([lire(p) for p in glob.glob(os.path.join(ICI, 'villes', '*.txt'))])
    n = 0
    for i, d in enumerate(D):
        if filtre and filtre not in d['slug']: continue
        open(os.path.join(R, d['slug'] + '.html'), 'w', encoding='utf8').write(page(d, i, D)); n += 1
    print(n, 'pages écrites')
    try:
        import zone; zone.ecrire(D, C, R)
    except ImportError: pass
