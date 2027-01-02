#!/usr/bin/env python3
"""Découpe une planche d'images (générée sur fond magenta uni) en sprites PNG transparents dans img/.

  python3 tools/slice.py planche.png apple bread carrot ...   # noms dans l'ordre de lecture (gauche→droite, haut→bas)
  python3 tools/slice.py planche.png --preview                  # numérote les objets trouvés sans rien écrire

Puis ART_LIST de game.js est remis à jour avec tous les fichiers présents dans img/.
"""
import sys, os, re, glob
import cv2, numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX = {**{k: 420 for k in 'barn cabin chalet igloo crystalcave lavahouse beachhut warehouse bakery pastry kitchen workshop construction'.split()}, 'den': 512, 'hill_big': 360, 'cliff': 360, 'pond': 320, 'flowerhill': 340, 'meadow': 300, 'relay_post': 300, 'relay_well': 300, 'sailboat': 360, 'pier': 420, 'rowboat': 300, 'castle_full': 1100, 'lighthouse': 300, 'd_fountain': 256, 'd_lighttree': 300, 'd_royalmill': 300, 'house': 420, 'mill': 420, 'castle': 512, 'stall': 360, 'tree': 400, 'pine': 400, 'fruittree': 400, **{k: 360 for k in 'sakura_big sakura_small lavtree bamboo_big bamboo_small mosstree maple_red maple_orange birch_gold'.split()}, **{k: 420 for k in 'teahouse farmstone bamboohut watermill_moss autumncabin'.split()}, 'redbridge': 320, **{k: 360 for k in 'poplar willow palm_big palm_small baobab acacia jungletree bananatree snowpine'.split()}, **{k: 420 for k in 'tulipmill dutchhouse beachhut savannahut jungletemple fjordhouse'.split()}, 'vikingboat': 320, 'canalboat': 300, 'tuliprowred': 260, 'tuliprowyellow': 260, 'waterfall': 380, 'koipond': 320, 'lavrow': 260}

BLUE = False   # --blue : planche sur fond bleu pur (#0000FF), pour les images roses ou violettes

def mask_of(img):
    b, g, r = [img[:, :, i].astype(np.int16) for i in range(3)]
    if BLUE:
        fg = (~((b > 150) & (b - np.maximum(r, g) > 95))).astype(np.uint8) * 255
        return cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # magenta : rouge et bleu forts, vert faible
    mag = (r - g > 70) & (b - g > 70) & (np.abs(r - b) < 90)
    fg = (~mag).astype(np.uint8) * 255
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return fg

def despill(img, alpha):
    out = img.copy().astype(np.int16)
    b, g, r = out[:, :, 0], out[:, :, 1], out[:, :, 2]
    if BLUE:   # retire le bleu des bords, sans toucher au violet de l'intérieur
        edge = cv2.dilate(255 - alpha, np.ones((5, 5), np.uint8)) > 0
        b[edge] = np.minimum(b[edge], np.maximum(r[edge], g[edge]) + 12)
        return np.clip(out, 0, 255).astype(np.uint8)
    lim = np.maximum(g, np.minimum(r, b) - 25)  # retire le rose des bords
    edge = cv2.dilate(255 - alpha, np.ones((5, 5), np.uint8)) > 0
    r[edge] = np.minimum(r[edge], np.maximum(lim[edge] + 40, g[edge] + 40))
    b[edge] = np.minimum(b[edge], np.maximum(lim[edge] + 20, g[edge] + 20))
    return np.clip(out, 0, 255).astype(np.uint8)

def soft_key(crop, al):
    # halos lumineux sur fond magenta : bord extérieur rendu translucide et couleur « dé-mélangée » du magenta
    c = crop.astype(np.float32); b, g, r = c[:, :, 0], c[:, :, 1], c[:, :, 2]
    pink = np.clip(np.minimum(r, b) - g, 0, 255)
    dist = cv2.distanceTransform((al > 0).astype(np.uint8), cv2.DIST_L2, 5)
    band = np.clip(1 - dist / 30, 0, 1)                      # 1 au bord, 0 à 30 px à l'intérieur
    a = np.clip(1 - (pink - 35) / 170, 0, 1)
    a = 1 - band * (1 - a)
    a = np.where(al > 0, a, 0).astype(np.float32)
    M = np.array([255, 0, 255], np.float32)
    aa = np.maximum(a, .05)[:, :, None]
    col = np.clip((c - (1 - aa) * M) / aa, 0, 255)
    return col.astype(np.uint8), (a * al.astype(np.float32)).astype(np.uint8)

def objects(img):
    fg = mask_of(img)
    big = cv2.dilate(fg, np.ones((15, 15), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(big)
    area_min = img.shape[0] * img.shape[1] * 0.0015
    boxes = [tuple(st[i][:4]) for i in range(1, n) if st[i][4] > area_min]
    # ordre de lecture : on regroupe par lignes
    boxes.sort(key=lambda b: b[1] + b[3] / 2)
    rows, cur = [], []
    for b in boxes:
        if cur and (b[1] + b[3] / 2) > np.mean([c[1] + c[3] for c in cur]):
            rows.append(cur); cur = []
        cur.append(b)
    if cur: rows.append(cur)
    out = []
    for r in rows: out += sorted(r, key=lambda b: b[0])
    return fg, out

def main():
    global BLUE
    a = sys.argv[1:]
    BLUE = '--blue' in a; a = [x for x in a if x != '--blue']
    if not a: print(__doc__); return
    soft = '--soft' in a; a = [x for x in a if x != '--soft']
    src = a[0]; names = a[1:]
    img = cv2.imread(src, cv2.IMREAD_COLOR)
    fg, boxes = objects(img)
    if not names or names == ['--preview']:
        pv = img.copy()
        for i, (x, y, w, h) in enumerate(boxes):
            cv2.rectangle(pv, (x, y), (x + w, y + h), (0, 255, 0), 3)
            cv2.putText(pv, str(i + 1), (x + 6, y + 40), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 5)
            cv2.putText(pv, str(i + 1), (x + 6, y + 40), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (255, 255, 255), 2)
        dst = os.path.splitext(src)[0] + '_preview.png'; cv2.imwrite(dst, pv)
        print(f'{len(boxes)} objets trouvés → {dst}'); return
    if len(names) != len(boxes):
        print(f'⚠ {len(boxes)} objets trouvés pour {len(names)} noms : lance --preview pour vérifier'); sys.exit(1)
    os.makedirs(os.path.join(ROOT, 'img'), exist_ok=True)
    for name, (x, y, w, h) in zip(names, boxes):
        if name in ('-', '_'): continue
        crop = img[y:y + h, x:x + w]; al = fg[y:y + h, x:x + w]
        # ne garder que le plus gros morceau (évite les miettes des voisins)
        n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(al, np.ones((9, 9), np.uint8)))
        if n > 2:
            keep = 1 + int(np.argmax(st[1:, 4])); al = np.where(lab == keep, al, 0).astype(np.uint8)
        al = cv2.GaussianBlur(al, (3, 3), 0)
        ys, xs = np.where(al > 10); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        if soft: crop, al = soft_key(crop, al)
        crop, al = despill(crop, al)[y0:y1, x0:x1], al[y0:y1, x0:x1]
        rgba = np.dstack([crop, al])
        m = MAX.get(name, 300 if name in ('wolf', 'dog', 'fox', 'badger') else 192)
        f = min(1, m / max(rgba.shape[:2]))
        if f < 1: rgba = cv2.resize(rgba, (round(rgba.shape[1] * f), round(rgba.shape[0] * f)), interpolation=cv2.INTER_AREA)
        save_small(rgba, os.path.join(ROOT, 'img', name + '.png'))
        print('✔', name, rgba.shape[1], 'x', rgba.shape[0])
    update_list()

def save_small(bgra, path):
    # palette de 256 couleurs : 6 fois plus léger, différence invisible à l'œil
    from PIL import Image
    im = Image.fromarray(cv2.cvtColor(bgra, cv2.COLOR_BGRA2RGBA))
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)

def update_list():
    names = sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(ROOT, 'img', '*.png')))
    gj = os.path.join(ROOT, 'game.js'); s = open(gj, encoding='utf8').read()
    s2 = re.sub(r"const ART_LIST = \[[^\]]*\];", 'const ART_LIST = [' + ', '.join(f"'{n}'" for n in names) + '];', s, count=1)
    open(gj, 'w', encoding='utf8').write(s2)
    print(f'ART_LIST : {len(names)} images')

if __name__ == '__main__': main()
