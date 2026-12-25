#!/usr/bin/env python3
"""Écrit faq.html depuis outils/faq.txt : les questions affichées et les données lues par Google
et les IA (FAQPage) viennent du même texte, elles ne peuvent plus se contredire.

    python3 outils/faq.py

    # rubrique | emoji | Titre de la rubrique
    ? emoji | Question ?
    Réponse, avec **gras** et [liens](page.html). Une ligne vide sépare deux paragraphes."""
import html, json, os, re
import villes as V

PAGE = os.path.join(V.R, 'faq.html'); TEXTE = os.path.join(V.ICI, 'faq.txt')
CHIPS = {'sejour': 'Séjour', 'pratique': 'Prix et réservation', 'animaux': 'Chats et autres animaux', 'loin': 'Vous venez de loin', 'sante': 'Santé et urgences', 'evasion': 'Forfait Évasion', 'nous': 'Qui nous sommes'}

S = []
for l in open(TEXTE, encoding='utf8').read().split('\n'):
    if l.startswith('# '): c, e, t = [x.strip() for x in l[2:].split('|')]; S.append((c, e, t, []))
    elif l.startswith('? '): e, q = [x.strip() for x in l[2:].split('|', 1)]; S[-1][3].append([e, q, []])
    elif S and S[-1][3]: S[-1][3][-1][2].append(l)
for *_, Q in S:
    for x in Q: x[2] = [p.strip() for p in '\n'.join(x[2]).strip().split('\n\n')]

blocs, ld = [], []
for c, e, t, Q in S:
    items = []
    for ic, q, R in Q:
        items.append(f'''        <details class="faq-item" data-cat="{c}">
          <summary class="faq-q"><span class="faq-ico" aria-hidden="true">{ic}</span><span class="faq-txt">{V.typo(html.escape(q, quote=False))}</span><span class="faq-arrow" aria-hidden="true">▾</span></summary>
          <div class="faq-a-inner">{''.join(f'<p>{V.en_ligne(p, {})}</p>' for p in R)}</div>
        </details>''')
        ld.append({"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": ' '.join(V.nu(p, {}) for p in R)}})
    fixe = ' data-capacite-fixe' if c == 'evasion' else ''
    blocs.append(f'''      <div class="faq-section" id="{c}" data-cat="{c}"{fixe}>
        <h2 class="faq-section-title"><span aria-hidden="true">{e}</span> {t}</h2>
{chr(10).join(items)}
      </div>''')
puces = '\n'.join(f'''      <button type="button" class="faq-cat-btn" onclick="filterCat('{c}',this)"><span class="cat-ico" aria-hidden="true">{e}</span> {CHIPS[c]}</button>''' for c, e, *_ in S)

t = open(PAGE, encoding='utf8').read(); avant = t
t = re.sub(r'<script type="application/ld\+json">\{"@context":"https://schema.org","@type":"FAQPage".*?</script>',
           lambda m: '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": ld}, ensure_ascii=False, separators=(',', ':')) + '</script>', t, count=1, flags=re.S)
t = V.entre(t, '<!-- questions -->', '<!-- /questions -->', '\n' + '\n'.join(blocs) + '\n      ')
t = V.entre(t, '<!-- rubriques -->', '<!-- /rubriques -->', '\n' + puces + '\n      ')
if t != avant: open(PAGE, 'w', encoding='utf8').write(t)
print(len(ld), 'questions', '(faq.html écrite)' if t != avant else '(rien à changer)')
