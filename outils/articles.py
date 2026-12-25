#!/usr/bin/env python3
"""Articles de conseils et pages « vacances » : un fichier texte par page
(outils/articles/*.txt) -> le HTML du site.

    python3 outils/articles.py             toutes les pages
    python3 outils/articles.py chaleur     seulement celles dont le nom contient « chaleur »

Même écriture que outils/villes.py. En tête de fichier :
  titre, desc, h1, chapo, rubrique
  publie: 2026-06-30          date de première publication
  genre: article | service    « service » ajoute la fiche entreprise et le prix
  carte: titre | phrase | texte du bouton | lien          l'encadré de droite
  chiffres: Une nuit = 25 € ; Une semaine = 170 €         facultatif, dans l'encadré
  voir: page.html = Texte du lien ; autre.html = Autre texte
  avis, questions             facultatifs
  rayon: Services = services.html    l'étage du fil d'Ariane (« Conseils » par défaut, « - » pour aucun)
  service: Garde de lapin à domicile | Visite pour un lapin = 10 ; Visite d'une heure = 15
                              ce que Google et les IA lisent comme service et comme prix
  schema: AboutPage           la page parle de l'entreprise, ce n'est pas un article
  signature: -                pas de ligne « Par … Publié le … »
Règle du projet : deux pages ne se ressemblent pas à plus de 14 % (tests/similarite.py).
"""
import os, sys, re, json, html, glob, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import villes as V

MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
MOIS_EN = 'January February March April May June July August September October November December'.split()


def date_fr(j):
    a, m, d = j.split('-'); return f"{'1er' if d == '01' else int(d)} {MOIS[int(m) - 1]} {a}"


def page(d, ancien):
    url = V.SITE + d['slug'] + '.html'; e = lambda t: html.escape(t.replace('**', ''), quote=True)
    out, faq = V.rendre(d, {})
    nu = lambda t: re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', t).replace('**', '')
    ct, cp, cb, cl = [x.strip() for x in d['carte'].split('|')]
    chiffres = [x.split('=', 1) for x in d['chiffres'].split(';')] if d.get('chiffres') else []
    carte = (f'<aside class="v-carte"><h2>{V.typo(ct)}</h2>'
             + ('<dl>' + ''.join(f'<div><dt>{V.typo(a.strip())}</dt><dd>{V.typo(b.strip())}</dd></div>' for a, b in chiffres) + '</dl>' if chiffres else '')
             + f'<p>{V.en_ligne(cp, {})}</p><a class="btn-primary" href="{cl}">{V.typo(cb)}</a></aside>')
    voir = [[y.strip() for y in x.split('=', 1)] for x in d['voir'].split(';')]
    service = d.get('genre') == 'service'
    # la date de mise à jour ne bouge que si le texte a bougé
    maj = V.JOUR
    if ancien:
        m = re.search(r'"dateModified":"([^"]+)"', ancien)
        if m: maj = m.group(1)
    def fabrique(maj):
        en = d.get('langue', 'fr').startswith('en')
        maj = max(maj, d.get('publie') or maj)  # jamais « modifié » avant d'être publié
        rayon = [] if d.get('rayon') == '-' else [tuple(x.strip() for x in (d.get('rayon') or ('Advice' if en else 'Conseils') + ' = blog.html').split('='))]
        fil = [('Home' if en else 'Accueil', '')] + rayon + [(d.get('court') or d['h1'], d['slug'] + '.html')]
        G = [{"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": a + 1, "name": n, "item": V.SITE + u} for a, (n, u) in enumerate(fil)]}]
        art = {"@type": "Article" if service else "BlogPosting", "@id": url + "#article", "headline": nu(d['h1']), "description": d['desc'], "inLanguage": d.get('langue', 'fr-FR'),
               "datePublished": d.get('publie'), "dateModified": maj, "author": {"@type": "Person", "name": "Lilou Houssard", "url": V.SITE + "a-propos.html"},
               "publisher": {"@type": "Organization", "@id": V.SITE + "#entreprise", "name": "Milou Dogs Provence", "url": V.SITE},
               "mainEntityOfPage": url, "image": V.SITE + (d.get('image') or 'hero-banner.webp')}
        if d.get('schema'):
            G.insert(0, {"@type": d['schema'], "@id": url, "url": url, "name": nu(d['h1']), "description": d['desc'], "inLanguage": "fr-FR", "dateModified": maj, "mainEntity": V.PRO,
                         "about": {"@type": "Person", "name": "Lilou Houssard", "jobTitle": "Pet sitter", "worksFor": {"@id": V.SITE + "#entreprise"}, "url": V.SITE + "a-propos.html"}})
        elif not d.get('service'): G.insert(0, art)
        else: G.insert(0, {"@type": "WebPage", "@id": url, "url": url, "name": nu(d['titre']), "description": d['desc'], "inLanguage": "fr-FR", "dateModified": maj, "isPartOf": {"@type": "WebSite", "name": "Milou Dogs Provence", "url": V.SITE}})
        if service:
            quoi, prix = [x.strip() for x in (d.get('service') or 'Pension pour chien | Pension pour chien, la nuit = 25 ; Garderie pour chien, la journée = 20').split('|')]
            G.append({"@type": "Service", "name": nu(d['h1']), "serviceType": quoi, "provider": V.PRO, "areaServed": "Bouches-du-Rhône",
                      "offers": [{"@type": "Offer", "name": n.strip(), "price": x.strip(), "priceCurrency": "EUR", "url": url} for n, x in (y.split('=') for y in prix.split(';'))]})
        if faq: G.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": nu(q), "acceptedAnswer": {"@type": "Answer", "text": nu(r)}} for q, r in faq]})
        ld = json.dumps({"@context": "https://schema.org", "@graph": G}, ensure_ascii=False, separators=(',', ':'))
        ariane = ' › '.join([f'<a href="{u or "index.html"}">{n}</a>' for n, u in fil[:-1]] + [f'<span>{V.typo(html.escape(fil[-1][0], quote=False))}</span>'])
        quand = '' if d.get('signature') else f"Publié le {date_fr(d['publie'])}" + (f", mis à jour le {date_fr(maj)}" if maj > d['publie'] else '')
        # « {publie} » dans une signature écrite à la main : la date de publication, en anglais
        J = datetime.date.fromisoformat(d['publie']) if d.get('publie') else None
        signature = (d.get('signature') or '').replace('{publie}', f'{J.day} {MOIS_EN[J.month - 1]} {J.year}' if J else '')
        return f'''<!DOCTYPE html>
<html lang="{d.get('langue', 'fr-FR')[:2]}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>{e(d['titre'])}</title>
<meta name="description" content="{e(d['desc'])}">
<link rel="canonical" href="{url}">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:type" content="article"><meta property="og:locale" content="{d.get('langue', 'fr-FR').replace('-', '_')}"><meta property="og:url" content="{url}">
<meta property="og:title" content="{e(d['titre'])}">
<meta property="og:description" content="{e(d['desc'])}">
<meta property="og:image" content="{V.SITE}{d.get('image') or 'hero-banner.jpg'}">
<script type="application/ld+json">{ld}</script>
{V.POLICES}
<link rel="stylesheet" href="style.css">
{V.CSS.replace('</style>', '.v-hero .v-date{font-size:.84rem;color:rgba(255,255,255,.72);margin-top:16px;}.v-texte h3{font-size:1.1rem;color:var(--lavande-dark);margin:24px 0 8px;}</style>')}
</head>
<body>
<!-- Page écrite par outils/articles.py à partir de outils/articles/{d['slug']}.txt : corriger le texte là-bas. -->
{V.MENU}
<main id="contenu">
<div class="v-hero"><div class="v-in">
  <nav aria-label="{'Breadcrumb' if en else "Fil d'ariane"}" class="v-fil">{ariane}</nav>
  <h1>{V.en_ligne(d['h1'], {})}</h1>
  <p class="v-chapo">{V.en_ligne(d['chapo'], {})}</p>
{'' if d.get('signature') == '-' else '  <p class="v-date">' + (signature or 'Par Lilou Houssard. ' + quand + '.') + '</p>' + chr(10)}</div></div>
<div class="v-corps">
<div class="v-texte">
{chr(10).join(out)}
</div>
{carte}
</div>
<div class="v-pres"><div class="v-in">
  <h2>{V.typo(d.get('suite') or 'À lire ensuite')}</h2>
  <ul>{''.join(f'<li><a href="{a}">{V.typo(b)}</a></li>' for a, b in voir)}</ul>
</div></div>
</main>
{V.PIED}''' + V.FIN
    neuf = fabrique(maj)
    if ancien is None or neuf != ancien: neuf = fabrique(V.JOUR)
    return neuf


if __name__ == '__main__':
    filtre = sys.argv[1] if len(sys.argv) > 1 else ''; n = 0
    for p in sorted(glob.glob(os.path.join(V.ICI, 'articles', '*.txt'))):
        d = V.lire(p)
        if filtre and filtre not in d['slug']: continue
        c = os.path.join(V.R, d['slug'] + '.html'); ancien = open(c, encoding='utf8').read() if os.path.exists(c) else None
        neuf = page(d, ancien)
        if neuf != ancien: open(c, 'w', encoding='utf8').write(neuf); n += 1
    D = V.ordre([V.lire(p) for p in glob.glob(os.path.join(V.ICI, 'villes', '*.txt'))]); V.ecrire_sitemap(D)
    print(n, 'page(s) écrite(s)')
