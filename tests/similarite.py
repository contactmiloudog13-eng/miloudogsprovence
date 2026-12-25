#!/usr/bin/env python3
"""Ressemblance entre les pages du site.  Règle du projet : 14 % maximum.

    python3 tests/similarite.py              toutes les pages publiques
    python3 tests/similarite.py garde-chien  seulement celles qui commencent ainsi

Mesure : part des suites de 4 mots de la page A que l'on retrouve à l'identique
dans la page B (la plus petite des deux sert de référence, donc c'est la mesure
la plus sévère). Le menu et le pied de page sont mis de côté : ils sont communs
à tout le site par construction, et Google les ignore. La colonne « tout
compris » les réintègre, pour information.
"""
import re, sys, glob, os, html, itertools

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEUIL = 14.0
HORS = {'espace-client.html', 'connexion.html', 'inscription.html', 'merci.html',
        'preview-design.html', 'reservation.html'}   # outils, ou non indexées


def texte(t, entier=False):
    t = re.sub(r'<!--.*?-->', ' ', t, flags=re.S)
    t = re.sub(r'<(script|style|svg|noscript|template)\b.*?</\1>', ' ', t, flags=re.S | re.I)
    b = re.search(r'<body.*?>(.*)</body>', t, re.S | re.I)
    t = b.group(1) if b else t
    if not entier:
        t = re.sub(r'<(nav|footer)\b.*?</\1>', ' ', t, flags=re.S | re.I)
    t = html.unescape(re.sub(r'<[^>]+>', ' ', t)).lower().replace('’', "'")
    return re.findall(r"[a-zàâäéèêëîïôöùûüçœæ0-9]+", t)


def suites(mots, n=4):
    return {tuple(mots[i:i + n]) for i in range(len(mots) - n + 1)}


def compare(a, b):
    p = min(len(a), len(b))
    return 100.0 * len(a & b) / p if p else 0.0


if __name__ == '__main__':
    prefixe = sys.argv[1] if len(sys.argv) > 1 else ''
    pages = {}
    for f in sorted(glob.glob(os.path.join(ICI, '*.html'))):
        n = os.path.basename(f)
        if n in HORS or not n.startswith(prefixe):
            continue
        t = open(f, encoding='utf8').read()
        if re.search(r'http-equiv=["\']refresh', t, re.I):
            continue
        m = texte(t)
        pages[n] = (suites(m), suites(texte(t, True)), len(m))
    paires = []
    for a, b in itertools.combinations(pages, 2):
        paires.append((compare(pages[a][0], pages[b][0]), compare(pages[a][1], pages[b][1]), a, b))
    paires.sort(reverse=True)
    trop = [p for p in paires if p[0] > SEUIL]
    print(f'{len(pages)} pages, {len(paires)} comparaisons. Limite : {SEUIL:.0f} %\n')
    print('ressemblance   tout compris   pages')
    for s, e, a, b in (trop[:40] or paires[:12]):
        print(f'   {s:5.1f} %        {e:5.1f} %      {a}  ×  {b}')
    pire = {}
    for s, e, a, b in paires:
        for x in (a, b):
            if s > pire.get(x, 0): pire[x] = s
    mauvaises = [x for x in pire if pire[x] > SEUIL]
    print(f'\n{len(trop)} comparaison(s) au-dessus de {SEUIL:.0f} %, {len(mauvaises)} page(s) concernée(s).')
    courtes = [f'{n} ({v[2]})' for n, v in pages.items() if v[2] < 300]
    if courtes: print('Pages de moins de 300 mots :', ', '.join(courtes))
    sys.exit(1 if trop else 0)
