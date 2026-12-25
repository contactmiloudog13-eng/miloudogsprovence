#!/usr/bin/env python3
"""Prévient Bing (et les moteurs reliés à IndexNow) des pages nouvelles ou modifiées.
À lancer APRÈS la mise en ligne, jamais avant : les moteurs viennent lire tout de suite.

    python3 outils/indexnow.py            pages dont la date du sitemap est celle d'aujourd'hui
    python3 outils/indexnow.py --tout     toutes les pages du sitemap
    python3 outils/indexnow.py --essai    montre la liste sans rien envoyer

La clé est publique par principe : elle prouve seulement que le site est à nous."""
import datetime, json, os, re, sys, urllib.request
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOTE, CLE = 'miloudogsprovence.fr', '6bac055d0c6bb0fe6d82840966bd3efe'

carte = open(os.path.join(R, 'sitemap.xml'), encoding='utf8').read()
pages = re.findall(r'<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>', carte)
jour = datetime.date.today().isoformat()
urls = [u for u, d in pages if '--tout' in sys.argv or d == jour]
print(len(urls), 'page(s)')
if '--essai' in sys.argv or not urls:
    print('\n'.join(urls)); sys.exit()
corps = json.dumps({'host': HOTE, 'key': CLE, 'keyLocation': f'https://{HOTE}/{CLE}.txt', 'urlList': urls}).encode()
q = urllib.request.Request('https://api.indexnow.org/indexnow', corps, {'Content-Type': 'application/json; charset=utf-8'})
with urllib.request.urlopen(q, timeout=30) as r: print('réponse', r.status, '(200 ou 202 : reçu)')
