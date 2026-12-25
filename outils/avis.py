#!/usr/bin/env python3
"""Écrit les avis clients dans avis.html, en texte simple, lisible sans JavaScript.

    python3 outils/avis.py             réécrit la page depuis outils/avis-clients.json
    python3 outils/avis.py --relire    va d'abord chercher les avis ajoutés depuis dans
                                       l'administration (lecture seule) et les range dans
                                       le thème « court » : à reclasser ensuite à la main

Pourquoi : Google et les assistants (ChatGPT, Perplexity, Claude…) lisent la page sans
exécuter le JavaScript. Avant, ils n'y voyaient que « Chargement des avis… ».

Les avis sont recopiés tels quels. On n'en corrige aucun, on n'en invente aucun.
Dans le navigateur, un avis supprimé dans l'administration disparaît de la page, et un avis
ajouté après le relevé s'affiche en tête : la page reste juste entre deux générations.

Attention : firebase-auth.js remplace tout « N avis » écrit en chiffres par le nombre
d'avis Google de l'administration. Un autre compte d'avis s'écrit donc en lettres."""
import datetime, html, json, os, re, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from villes import typo_html

ICI = os.path.dirname(os.path.abspath(__file__)); PAGE = os.path.join(os.path.dirname(ICI), 'avis.html'); DATA = os.path.join(ICI, 'avis-clients.json')
BASE = 'https://milou-dogs-default-rtdb.europe-west1.firebasedatabase.app/google_avis.json'
MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
LETTRES = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt'.split()
THEMES = [
    ('premiere', 'La toute première séparation', 'Première fois', "« Va-t-il supporter d'être laissé ? » C'est la question qu'on nous pose le plus au téléphone. Voici ce qu'en disent ceux qui sont passés par là."),
    ('craintif', 'Un chien craintif, ou qui a déjà souffert', 'Chien craintif', "Un cocker qui se méfie de tout, un braque passé par un refuge. Prenez le temps de lire ces deux-là jusqu'au bout."),
    ('photos', 'Les photos et les nouvelles', 'Photos et nouvelles', "Un téléphone qui vibre à la plage, et c'est votre chien couché dans l'herbe."),
    ('lieu', "L'endroit et les balades", 'Le lieu, les balades', "La maison, le terrain, la campagne autour."),
    ('court', 'En deux lignes', 'En deux lignes', "Tout le monde n'aime pas écrire. Ceux-là sont allés droit au but."),
]


def lettres(n):
    if n <= 20: return LETTRES[n]
    d, u = divmod(n, 10); D = {2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante'}[d]
    return D + ('' if u == 0 else ' et un' if u == 1 else '-' + LETTRES[u])


def relire(J):
    neuf = json.load(urllib.request.urlopen(BASE)); connus = {a['cle'] for a in J['avis']}; n = 0
    for cle, v in neuf.items():
        if cle in connus or v.get('ts', 0) <= J['releve']: continue
        j = datetime.date.fromtimestamp(v['ts'] / 1000); m = re.search(r'(\d+) (semaine|mois|jour)', str(v.get('date', '')).lower())
        if m: j -= datetime.timedelta(days=int(m.group(1)) * {'jour': 1, 'semaine': 7, 'mois': 30}[m.group(2)])
        J['avis'].append({'cle': cle, 'nom': v['nom'].strip(), 'mois': f"{MOIS[j.month-1]} {j.year}", 'jour': j.isoformat(), 'note': v.get('note', 5), 'theme': 'court', 'parle': [], 'texte': v['texte'].strip()}); n += 1
    J['releve'] = max([J['releve']] + [v.get('ts', 0) for v in neuf.values()])
    json.dump(J, open(DATA, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(n, 'nouvel(s) avis : à classer dans outils/avis-clients.json (theme, parle)')


def carte(a, i):
    p = a['nom'].split(); ini = (p[0][0] + (p[1][0] if len(p) > 1 else '')).upper(); note = int(a['note'])
    texte = html.escape(a['texte'], quote=False).replace('\n\n', '<br><br>').replace('\n', '<br>')
    return (f'''      <article class="avis-card-new" data-cle="{a['cle']}">
        <div class="ac-header">
          <div class="ac-avatar av{i % 5 + 1}" aria-hidden="true">{html.escape(ini)}</div>
          <div><h3 class="ac-name">{html.escape(a['nom'])}</h3><p class="ac-date">{a['mois']}, sur Google</p></div>
        </div>
        <p class="ac-stars" role="img" aria-label="{note} étoiles sur 5">{'★' * note}{'☆' * (5 - note)}</p>
        <p class="ac-text clamp">{texte}</p>
        <button type="button" class="ac-more" onclick="toggleMore(this)">Lire la suite</button>
      </article>''')


def principal(J):
    A = J['avis']; n = len(A); compte = lambda t: sum(t in a['parle'] for a in A)
    dates = sorted(a['jour'] for a in A); d0, d1 = [datetime.date.fromisoformat(x) for x in (dates[0], dates[-1])]
    periode = f"entre {MOIS[d0.month-1]} et {MOIS[d1.month-1]} {d1.year}" if d0.year == d1.year else f"entre {MOIS[d0.month-1]} {d0.year} et {MOIS[d1.month-1]} {d1.year}"
    blocs, i = [], 0
    for cle, titre, _, intro in THEMES:
        L = [a for a in A if a['theme'] == cle]
        if not L: continue
        cartes = []
        for a in L: cartes.append(carte(a, i)); i += 1
        blocs.append(f'''  <section class="avis-theme" id="{cle}">
    <h2>{titre}</h2>
    <p class="avis-intro">{intro}</p>
    <div class="avis-masonry">
{chr(10).join(cartes)}
    </div>
  </section>''')
    puces = ''.join(f'<a class="avis-filter-btn" href="#{c}">{court}</a>' for c, _, court, _ in THEMES if any(a['theme'] == c for a in A))
    return f'''<main id="contenu">
<header class="avis-hero">
  <p class="avis-fil"><a href="/">Accueil</a> › Avis</p>
  <h1>Ils sont venus, ils racontent</h1>
  <p>Voici les mots de nos clients, fautes de frappe comprises. Cherchez un chien qui ressemble au vôtre.</p>
  <div class="hero-note-card">
    <div class="hero-note-big">5/5</div>
    <div class="hero-stars-row" aria-hidden="true">★★★★★</div>
    <div class="hero-note-sub"><span class="avis-count-live" id="total-count">89</span> avis sur Google</div>
  </div>
</header>
<div class="avis-hero-wave" aria-hidden="true">
  <svg viewBox="0 0 1440 60" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" height="60"><path d="M0,60 C360,0 1080,60 1440,20 L1440,60 Z" fill="#f8f6ff"/></svg>
</div>

<section class="avis-wall" id="avis-wall" aria-hidden="true">
  <div class="aw-stage" id="aw-stage">
    <div class="aw-plane">
      <div class="aw-col" data-dir="down"></div>
      <div class="aw-col" data-dir="up"></div>
      <div class="aw-col" data-dir="down"></div>
    </div>
    <div class="aw-fade aw-fade-t"></div>
    <div class="aw-fade aw-fade-b"></div>
  </div>
</section>

<div class="avis-page-body"><div class="avis-page-inner">
  <section class="avis-resume">
    <h2>De quoi parlent-ils ?</h2>
    <p>Nous avons recopié {lettres(n)} avis sur cette page. {lettres(compte('essai')).capitalize()} racontent un premier essai. {lettres(compte('photos')).capitalize()} parlent des photos et des nouvelles reçues pendant la garde. {lettres(compte('retour')).capitalize()} décrivent un chien retrouvé en pleine forme. Et {lettres(compte('cadeau'))} mentionnent un détail que nous n'avions jamais mis en avant : le petit cadeau offert au nouvel arrivant.</p>
    <div class="avis-filters" role="navigation" aria-label="Thèmes des avis">{puces}</div>
  </section>

  <section class="avis-theme" id="derniers" style="display:none;">
    <h2>Les derniers arrivés</h2>
    <div class="avis-masonry" id="google-avis-grid"></div>
  </section>

  <section class="avis-theme" id="fb-avis-section" style="display:none;">
    <h2>Déposés dans l'espace client</h2>
    <div class="avis-masonry" id="fb-avis-grid"></div>
  </section>

{chr(10).join(blocs)}

  <section class="avis-resume">
    <h2>D'où viennent ces avis ?</h2>
    <p>De notre fiche Google. Des clients les y ont publiés {periode}, avec leur compte, et nous les avons recopiés sans rien retoucher. Google ne nous permet ni de les modifier ni de les effacer. La liste complète, dans l'ordre d'arrivée, <a href="https://www.google.com/maps?cid=15388702352928937936" target="_blank" rel="noopener">se lit sur Google</a>.</p>
    <p>Presque tous parlent de chiens. Si nous avons gardé <a href="garde-chat-domicile.html">votre chat</a>, <a href="garde-lapin-rongeur-domicile.html">votre lapin</a> ou <a href="garde-poules-basse-cour-domicile.html">vos poules</a>, votre témoignage manque ici.</p>
    <p>Une question à laquelle personne n'a répondu ? <a href="faq.html">La FAQ</a> et <a href="a-propos.html">la page qui nous présente</a> complètent la lecture.</p>
  </section>

  <div class="avis-cta">
    <h2>Et le vôtre, comment s'appelle-t-il ?</h2>
    <p>Le premier séjour commence par un essai de 24 heures à 25 €. Vous saurez vite s'il se plaît chez nous.</p>
    <div class="avis-cta-btns">
      <a class="btn-white" href="reservation.html">Choisir une date</a>
      <a class="btn-google-new" href="https://g.page/r/CdAXjNRBp4_VEBM/review" target="_blank" rel="noopener">Écrire un avis sur Google</a>
    </div>
    <!-- Un avis qui nomme le service et la commune aide la fiche Google à ressortir sur ces
         recherches. On suggère, on n'écrit pas à la place des gens. -->
    <div class="avis-aide">
      <p class="avis-aide-t">Vous êtes déjà client ?</p>
      <p class="avis-aide-p">Deux détails aident les familles qui nous cherchent : <strong>le service</strong> que vous avez utilisé et <strong>votre commune</strong>.</p>
      <p class="avis-aide-ex">« Visite à domicile pour notre chat à Istres pendant nos vacances » · « Garderie à la journée, nous habitons Salon »</p>
      <p class="avis-aide-p" style="margin-top:10px;">Avec vos mots, et seulement si c'est vrai.</p>
    </div>
  </div>
</div></div>
</main>'''


J = json.load(open(DATA, encoding='utf8'))
if '--relire' in sys.argv: relire(J)
t = open(PAGE, encoding='utf8').read()
neuf = re.sub(r'<main id="contenu">.*?</main>', lambda m: typo_html(principal(J)), t, count=1, flags=re.S)
neuf = re.sub(r'var AVIS_RELEVE = \d+;', f"var AVIS_RELEVE = {J['releve']};", neuf)
if neuf != t: open(PAGE, 'w', encoding='utf8').write(neuf); print('avis.html écrit,', len(J['avis']), 'avis')
else: print('avis.html déjà à jour')
