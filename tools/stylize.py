#!/usr/bin/env python3
"""Retouche commune de tous les sprites de img/ pour leur donner l'identité visuelle du jeu.

Les planches de départ sont des illustrations brutes. Ce script les retravaille toutes de la même façon :
  1. nettoyage du grain de l'image (filtre bilatéral) et palette du jeu (tons chauds, saturation unifiée) ;
  2. ombrage unique pour tout le jeu : lumière venant du haut à gauche (reflet clair en haut à gauche,
     ombre propre en bas à droite, calculés à partir de la silhouette) ;
  3. contour brun foncé d'épaisseur régulière autour de chaque silhouette (le « trait » du jeu).
Les tuiles de sol (ground_*, water*) gardent leur bord, sans contour, pour rester raccordables.

  python3 tools/stylize.py            # traite tous les fichiers de img/ qui ne l'ont pas encore été
  python3 tools/stylize.py apple wolf # seulement ces fichiers
Un fichier déjà traité est marqué (bloc texte PNG « wolf-style ») et n'est jamais retraité.
"""
import sys, os, glob
import numpy as np, cv2
from PIL import Image, PngImagePlugin

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, 'img')
NO_OUTLINE = ('ground_', 'water')
INK = np.array([59, 36, 20], np.float32)  # #3b2414 (RVB)
MARK = 'wolf-style'

def grade(bgr):
    # palette du jeu : léger lissage, tons un peu plus chauds, saturation unifiée
    sm = cv2.bilateralFilter(bgr, 5, 28, 5)
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV).astype(np.float32)
    s = hsv[..., 1]; hsv[..., 1] = np.clip(s * 0.9 + 22, 0, 255) * (s > 8) + s * (s <= 8)
    out = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    out[..., 2] *= 1.035; out[..., 0] *= 0.97
    # aplats façon dessin animé : les valeurs sont regroupées par paliers, mélangées à 35 %
    hsv2 = cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    v = hsv2[..., 2]; hsv2[..., 2] = v * .65 + (np.round(v / 255 * 7) / 7 * 255) * .35
    out = cv2.cvtColor(np.clip(hsv2, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    return np.clip(out, 0, 255)

def shade(bgr, a):
    h, w = a.shape; d = max(2, int(round(max(h, w) * 0.03)))
    m = (a > 40).astype(np.float32)
    k = d * 2 + 1
    ul = cv2.GaussianBlur(np.roll(np.roll(m, d, 0), d, 1), (k, k), 0)    # silhouette décalée vers le bas-droite
    br = cv2.GaussianBlur(np.roll(np.roll(m, -d, 0), -d, 1), (k, k), 0)  # silhouette décalée vers le haut-gauche
    dark = np.clip(m - br, 0, 1) * m   # bords bas-droite
    lite = np.clip(m - ul, 0, 1) * m   # bords haut-gauche
    yy = np.linspace(0, 1, h)[:, None]
    grad = 1.04 - 0.10 * yy            # lumière générale plus forte en haut
    out = bgr * grad[..., None]
    out = out * (1 - 0.38 * dark[..., None])
    out = out + (255 - out) * (0.26 * lite[..., None])
    return np.clip(out, 0, 255)

def outline(rgba):
    h, w = rgba.shape[:2]; t = max(2, int(round(max(h, w) * 0.014)))
    pad = t + 2
    big = np.zeros((h + pad * 2, w + pad * 2, 4), np.float32); big[pad:pad + h, pad:pad + w] = rgba
    a = big[..., 3]
    m = (a > 60).astype(np.uint8)
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (t * 2 + 1, t * 2 + 1))
    ring = cv2.dilate(m, ker).astype(np.float32)
    ring = cv2.GaussianBlur(ring, (3, 3), 0)
    base = np.zeros_like(big); base[..., :3] = INK; base[..., 3] = ring * 255
    fa = a[..., None] / 255.0
    out = np.empty_like(big)
    out[..., :3] = big[..., :3] * fa + base[..., :3] * (1 - fa)
    out[..., 3] = np.maximum(a, base[..., 3])
    return out

def process(path):
    im = Image.open(path)
    if im.info.get(MARK): return False
    name = os.path.basename(path)
    rgba = np.array(im.convert('RGBA')).astype(np.float32)
    bgr = rgba[..., [2, 1, 0]].copy(); a = rgba[..., 3]
    g = grade(bgr.astype(np.uint8))
    if not name.startswith(NO_OUTLINE): g = shade(g, a)
    res = np.dstack([g[..., 2], g[..., 1], g[..., 0], a])
    if not name.startswith(NO_OUTLINE): res = outline(res)
    out = Image.fromarray(np.clip(res, 0, 255).astype(np.uint8), 'RGBA')
    q = out.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
    info = PngImagePlugin.PngInfo(); info.add_text(MARK, '1')
    q.save(path, pnginfo=info)
    return True

if __name__ == '__main__':
    names = sys.argv[1:]
    files = [os.path.join(IMG, n + '.png') for n in names] if names else sorted(glob.glob(os.path.join(IMG, '*.png')))
    n = sum(process(f) for f in files)
    print(f'{n} sprite(s) retravaillé(s)')
