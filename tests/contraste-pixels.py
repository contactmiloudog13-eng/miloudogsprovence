"""Contraste réel, mesuré sur les pixels.

axe (a11y.js) s'abstient dès qu'un texte est posé sur un dégradé ou une photo : des textes
trop pâles y sont restés des mois. Ici, on photographie la page sans son texte et on compare.

    python3 tests/serveur.py &
    CHROME=<chrome> python3 tests/contraste-pixels.py index.html avis.html …

Seuil : 4,5 (3 pour un gros texte). Le grand « 404 » décoratif est le seul écart voulu.
Une dizaine de pages par commande ; il faut Pillow (pip install pillow)."""
import glob, json, os, re, subprocess, sys, tempfile
from PIL import Image
Image.MAX_IMAGE_PIXELS = None


def lum(c):
    v=[(x/255/12.92 if x/255<=.03928 else ((x/255+.055)/1.055)**2.4) for x in c[:3]]; return .2126*v[0]+.7152*v[1]+.0722*v[2]
def ctr(a,b):
    a,b=lum(a),lum(b); return (max(a,b)+.05)/(min(a,b)+.05)
ICI = os.path.dirname(os.path.abspath(__file__)); D = tempfile.mkdtemp()
subprocess.run(['node', os.path.join(ICI, 'contraste-pixels.js'), *sys.argv[1:]], check=True, env={**os.environ, 'SORTIE': D})
G={}
for j in glob.glob(D + '/ctr-*.json'):
    d=json.load(open(j)); im=Image.open(j[:-5]).convert('RGB'); W,H=im.size
    for t in d['T']:
        m=re.findall(r'[\d.]+',t['c']); c=[float(x) for x in m[:3]]; a=(float(m[3]) if len(m)>3 else 1)*t['op']
        pire=99
        for i in range(1,6):
            for k in (.25,.75):
                x=int(t['x']+t['w']*i/6); y=int(t['y']+t['h']*k)
                if not(0<=x<W and 0<=y<H): continue
                f=im.getpixel((x,y)); v=[c[q]*a+f[q]*(1-a) for q in range(3)]; pire=min(pire,ctr(v,f))
        grand=t['fs']>=24 or (t['fs']>=18.66 and t['fw']>=700); seuil=3 if grand else 4.5
        if pire<seuil: G.setdefault((t['s'],t['c']),[]).append((round(pire,1),t['t'],round(t['fs']),d['f']))
for k,l in sorted(G.items(),key=lambda z:min(z[1])[0]):
    print(min(l)[0],k[0][:70],k[1],'|',l[0][1],'|',l[0][2],'px |',len(l),'fois |',' '.join(sorted({x[3] for x in l}))[:90])
print(len(G),'styles trop pâles')
sys.exit(1 if [k for k in G if 'nf-404' not in k[0]] else 0)
