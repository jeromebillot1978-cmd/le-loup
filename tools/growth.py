#!/usr/bin/env python3
"""Crée les états de croissance de chaque culture à partir de son image mûre (img/c_<id>.png) :
  c_<id>_1.png  jeune pousse, teintée du feuillage propre à la culture ;
  c_<id>_2.png  plante en croissance : même port que la plante mûre, fruits et épis encore verts.
À lancer AVANT tools/stylize.py (qui retravaille ensuite toutes les images, y compris celles-ci).
"""
import os, glob
import numpy as np, cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'img')

def load(p):
    a = np.array(Image.open(p).convert('RGBA')); return cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA)
def save(p, bgra): Image.fromarray(cv2.cvtColor(bgra, cv2.COLOR_BGRA2RGBA)).save(p)

def leaf_hue(bgra):
    hsv = cv2.cvtColor(bgra[..., :3], cv2.COLOR_BGR2HSV); m = (bgra[..., 3] > 100) & (hsv[..., 0] >= 28) & (hsv[..., 0] <= 90) & (hsv[..., 1] > 60)
    return float(np.median(hsv[..., 0][m])) if m.sum() > 30 else 50.0

def unripe(bgra, lh):
    hsv = cv2.cvtColor(bgra[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    fruit = ((h < 28) | (h > 95)) & (s > 50) & (v > 125)  # le sol brun, plus sombre, reste tel quel
    h2 = np.where(fruit, h * .25 + (lh - 6) * .75, h); s2 = np.where(fruit, s * .7, s); v2 = np.where(fruit, v * .92, v)
    out = cv2.cvtColor(np.dstack([h2, s2, v2]).clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
    return np.dstack([out, bgra[..., 3]])

def sprout(base, lh):
    hsv = cv2.cvtColor(base[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32)
    green = (hsv[..., 0] >= 25) & (hsv[..., 0] <= 95)
    hsv[..., 0] = np.where(green, hsv[..., 0] + (lh - 50) * .8, hsv[..., 0])
    out = cv2.cvtColor(hsv.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
    return np.dstack([out, base[..., 3]])

if __name__ == '__main__':
    sp = load(os.path.join(IMG, 'sprout.png')); n = 0
    for p in sorted(glob.glob(os.path.join(IMG, 'c_*.png'))):
        b = os.path.basename(p)[:-4]
        if b.endswith(('_1', '_2')): continue
        im = load(p); lh = leaf_hue(im)
        save(os.path.join(IMG, b + '_2.png'), unripe(im, lh))
        save(os.path.join(IMG, b + '_1.png'), sprout(sp, lh)); n += 1
    print(n, 'cultures : états de croissance créés')
