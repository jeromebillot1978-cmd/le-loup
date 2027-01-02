/* Le Loup des Bonnes Affaires — jeu HTML5 (canvas 2D, sans dépendance) */
'use strict';
(async () => {
// Plateforme initialisée avant tout le reste : la langue du joueur vient uniquement d'elle (anglais par défaut)
// CrazyGames SDK v3 (si chargé et actif sur ce domaine), sinon Playgama Bridge, sinon mode « web » sans pub
const CG = await (async () => { try { const sdk = window.CrazyGames && window.CrazyGames.SDK; if (sdk) { await sdk.init(); if (sdk.environment && sdk.environment !== 'disabled') return sdk; } } catch (e) { console.warn('CrazyGames SDK', e); } return null; })();
const GAME_VERSION = '1.14.0';
const RAIN_SLOW_AFTER = 25 * 60;   // pluie d'or : intervalle doublé après 25 min de jeu actif dans la session
const BRIDGE_READY = !CG && await (async () => { try { if (window.bridge && bridge.initialize) { try { bridge.gameVersion = GAME_VERSION; } catch (e) { } await bridge.initialize(); return true; } } catch (e) { console.warn('Bridge', e); } return false; })();
// Playgama : la langue choisie et la sauvegarde sont lues en une seule fois dans le stockage de la Bridge (jamais dans localStorage)
const PG_PRE = BRIDGE_READY ? await (async () => { for (let i = 0; i < 3; i++) { try { const d = await bridge.storage.get(['loup-lang', 'save', 'save_pc', 'save_tel']); return Array.isArray(d) ? d : null; } catch (e) { console.warn('storage.get', e); await new Promise(r => setTimeout(r, 600 * (i + 1))); } } return null; })() : null;
const PLAT_LANG = (() => { try { if (CG) return (CG.user && CG.user.systemInfo && CG.user.systemInfo.locale) || 'en'; if (BRIDGE_READY) return bridge.platform.language || 'en'; } catch (e) { } return 'en'; })();
// langue choisie par le joueur dans les Réglages (prioritaire), sinon celle de la plateforme
const LANG_KEY = 'loup-lang';
// langues du jeu : le français et l'anglais sont écrits dans le code ; les autres sont des traductions de l'anglais (fichiers lang/xx.json)
const LANGS = [['fr', 'Français'], ['en', 'English'], ['ru', 'Русский'], ['pt', 'Português'], ['es', 'Español'], ['tr', 'Türkçe'], ['de', 'Deutsch']];
const LANG_OK = v => LANGS.some(l => l[0] === v);
const LANG_PICK = (() => { try { const v = BRIDGE_READY ? (PG_PRE && PG_PRE[0]) : localStorage.getItem(LANG_KEY); return LANG_OK(v) ? v : null; } catch (e) { return null; } })();
const LANG = (() => { if (LANG_PICK) return LANG_PICK; const c = String(PLAT_LANG).toLowerCase().slice(0, 2); return LANG_OK(c) ? c : 'en'; })();
// traduction : on part du texte anglais (déjà rempli par le jeu) et on cherche sa traduction ; les morceaux variables ({0}, {1}…) sont repris tels quels
let TRD = null;
if (LANG !== 'fr' && LANG !== 'en') { try { const r = await fetch('lang/' + LANG + '.json?v=' + GAME_VERSION); if (r.ok) TRD = await r.json(); } catch (e) { console.warn('lang', e); } }
const TR = (() => {
  if (!TRD) return s => s;
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), pats = [];
  for (const k in TRD) {
    if (!/\{\d+\}/.test(k) || !/[A-Za-z]{2}/.test(k.replace(/\{\d+\}|<[^>]*>/g, ''))) continue;
    const st = k.split(/\{\d+\}/);
    pats.push({ pre: st[0], suf: st[st.length - 1], re: new RegExp('^' + st.map(esc).join('([\\s\\S]*?)') + '$'), out: TRD[k], w: k.replace(/\{\d+\}/g, '').length });
  }
  pats.sort((a, b) => b.w - a.w);   // les modèles les plus précis d'abord
  const cache = new Map();
  // morceau variable inséré dans une phrase : traduit tel quel, sinon sans majuscule (« golden chest »), sans ponctuation autour, ou élément par élément d'une liste
  const low = x => x.charAt(0).toLowerCase() + x.slice(1), cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const trPart = (c, d = 0) => {
    if (d > 6 || (/^[a-z-]+$/.test(c) && c !== 's')) return c;   // un seul mot en minuscules = nom de classe CSS (red, gray…) ou déjà traduit
    if (TRD[c] !== undefined) return TRD[c];
    if (TRD[cap(c)] !== undefined) return low(TRD[cap(c)]);
    const each = (parts, f) => parts.map((x, i) => i % 2 || !x ? x : f(x)).join('');
    // suite de blocs HTML (<p>…</p><p>…</p>, lignes de tableau…) : chaque bloc à part
    if (c.split(/(?=<(?:p|tr|li|div|span)[\s>])/).length > 1) return c.split(/(?=<(?:p|tr|li|div|span)[\s>])/).map(x => trPart(x, d + 1)).join('');
    const tags = /</.test(c), list = x => /, | · /.test(x) ? x.split(/(?=, | · )/).map(y => trPart(y, d + 1)).join('') : x;
    let v;
    if (!tags) { v = list(c); if (v !== c) return v; }
    v = tr(c); if (v !== c) return v;
    if (tags) { v = list(c); if (v !== c) return v; v = each(c.split(/(<[^>]*>)/), x => /[A-Za-z]{2}/.test(x) ? x.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, t, z) => t === c ? t : a + trPart(t, d + 1) + z) : x); if (v !== c) return v; }
    const m = /^([^A-Za-z]*)([\s\S]*?)([^A-Za-z]*)$/.exec(c);
    if (m && m[2] && m[2] !== c) { const t = trPart(m[2], d + 1); if (t !== m[2]) return m[1] + t + m[3]; }
    return c;
  };
  const tr = s => {
    if (typeof s !== 'string' || !s) return s;
    let v = cache.get(s); if (v !== undefined) return v;
    v = TRD[s];
    if (v === undefined) {
      v = s;
      for (const p of pats) {
        if (s.length < p.pre.length + p.suf.length || !s.startsWith(p.pre) || !s.endsWith(p.suf)) continue;
        const m = p.re.exec(s); if (!m) continue;
        v = p.out.replace(/\{(\d+)\}/g, (_, i) => { const c = m[+i + 1] || ''; return c !== s && (/[A-Za-z]{2}/.test(c) || c === 's') ? trPart(c) : c; });
        break;
      }
    }
    if (cache.size > 5000) cache.clear();
    cache.set(s, v); return v;
  };
  return tr;
})();
const L = (fr, en) => LANG === 'fr' ? fr : LANG === 'en' ? en : TR(en);
document.documentElement.lang = LANG;
// textes fixes de index.html (écrits en français) : version anglaise
if (LANG !== 'fr') {
  const T = (sel, html) => { const e = document.querySelector(sel); if (e) e.innerHTML = TR(html); };
  document.title = TR('The Wolf of Great Deals');
  T('.logo-top', 'The Wolf'); T('.logo-ribbon', 'of Great Deals');
  T('.tagline', 'Snatch the tastiest bites, grab the deals before anyone else and turn your little den into a gourmet palace!');
  T('#btn-play', '▶ Play');
  T('.controls-help', '<span><kbd>WASD</kbd>/<kbd>↑←↓→</kbd> move</span><span><kbd>Shift</kbd> sprint</span><span><kbd>Space</kbd> dash</span><span><kbd>E</kbd> lure</span><span><kbd>R</kbd> shadow</span><span><kbd>F</kbd> sniff</span>');
  const pn = document.querySelector('.pname'); if (pn && pn.firstChild) pn.firstChild.textContent = TR('The Wolf') + ' ';
  const RES = { 'h-coins': 'Coins', 'h-wood': 'Wood', 'h-stone': 'Stone', 'h-bones': 'Golden bones', 'h-water': 'Watering can water', 'h-wheat': 'Wheat', 'h-frag': 'Deco Fragments (1 per ad watched)' };
  for (const id in RES) { const e = document.getElementById(id); if (e && e.parentElement) e.parentElement.title = TR(RES[id]); }
  const MENU = { guide: 'Tutorial', den: 'Den', farm: 'Farm', works: 'Workshops', book: 'Book', quests: 'Quests', wardrobe: 'Wardrobe', troc: 'Barter', defis: 'Challenges', ach: 'Achievements', settings: 'Settings' };
  document.querySelectorAll('.menu-btns button').forEach(b => { const t = TR(MENU[b.dataset.panel]); if (!t) return; b.title = t; const sp = b.querySelector('span'); if (sp) sp.textContent = t; });
  const PW = { 'pw-sprint': 'Sprint', 'pw-flair': 'Sniff', 'pw-shadow': 'Shadow', 'pw-lure': 'Lure', 'pw-dash': 'Dash' };
  for (const id in PW) { const sm = document.querySelector('#' + id + ' small'); if (sm) sm.textContent = TR(PW[id]); }
  const kd = document.querySelector('#pw-dash kbd'); if (kd) kd.textContent = TR('Space');
}
// libellé affiché d'une rareté de décoration (la clé reste en français)
const decoRar = r => L(r, TR({ Commune: 'Common', Rare: 'Rare', 'Épique': 'Epic', 'Légendaire': 'Legendary', Exclusive: 'Exclusive' }[r] || r));
const $ = s => document.querySelector(s);
const cvs = $('#game'), ctx = cvs.getContext('2d');
const mm = $('#minimap'), mctx = mm.getContext('2d');
let VW = 0, VH = 0, DPR = 1, SCALE = 1;
const TAU = Math.PI * 2;

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    if (Array.isArray(r)) r = r[0];
    r = Math.min(r || 0, w / 2, h / 2);
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}

/* ================= Utilitaires ================= */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b, c, d) => Math.hypot(c - a, d - b);
const R = Math.random;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const fmt = n => { n = Math.floor(n); if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1).replace('.0', '') + 'k'; return String(n); };
const dayNum = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
function shade(hex, amt) {
  const c = parseInt(hex.slice(1), 16); let r = c >> 16, g = (c >> 8) & 255, b = c & 255;
  if (amt > 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; } else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}

/* ================= Données ================= */
const W_WORLD = 3600, H_WORLD = 5100;   // une rangée de grands territoires ajoutée au sud (y 3600 à 5100)
const X_MIN = -1400;   // territoires nature ajoutés à l'ouest (janv. 2027) : la tanière se retrouve plus au centre de la carte
const Y_MIN = -1200;   // territoires du nord (janv. 2027, niveaux 22 à 26)
const DEN_MAX = 26;   // 26 niveaux, 26 territoires : chaque achat de tanière en ouvre un
const RARITY = [
  { n: L('Commun', 'Common'), c: '#9aa5b1', w: 62 },
  { n: L('Rare', 'Rare'), c: '#3fa7ff', w: 26 },
  { n: L('Épique', 'Epic'), c: '#b05cff', w: 9 },
  { n: L('Légendaire', 'Legendary'), c: '#ffb21e', w: 1.6 },
];
const ITEMS = {
  apple: { n: L('Pomme', 'Apple'), e: '🍎', r: 0, v: 3 }, bread: { n: L('Baguette', 'Baguette'), e: '🥖', r: 0, v: 4 }, carrot: { n: L('Carotte', 'Carrot'), e: '🥕', r: 0, v: 3 },
  egg: { n: L('Œuf frais', 'Fresh egg'), e: '🥚', r: 0, v: 4 }, corn: { n: L('Épi de maïs', 'Corn cob'), e: '🌽', r: 0, v: 4 }, mushroom: { n: L('Champignon', 'Mushroom'), e: '🍄', r: 0, v: 5 },
  cherries: { n: L('Cerises', 'Cherries'), e: '🍒', r: 0, v: 4 }, fish: { n: L('Poisson', 'Fish'), e: '🐟', r: 0, v: 6 }, milk: { n: L('Lait', 'Milk'), e: '🥛', r: 0, v: 5 },
  grapes: { n: L('Raisin', 'Grapes'), e: '🍇', r: 0, v: 5 },
  cheese: { n: L('Fromage', 'Cheese'), e: '🧀', r: 1, v: 14 }, croissant: { n: L('Croissant', 'Croissant'), e: '🥐', r: 1, v: 12 }, drumstick: { n: L('Pilon rôti', 'Roast drumstick'), e: '🍗', r: 1, v: 15 },
  sausage: { n: L('Saucisse', 'Sausage'), e: '🌭', r: 1, v: 13 }, shrimp: { n: L('Crevette', 'Shrimp'), e: '🦐', r: 1, v: 16 }, chestnut: { n: L('Châtaigne', 'Chestnut'), e: '🌰', r: 1, v: 11 },
  strawberry: { n: L('Fraise', 'Strawberry'), e: '🍓', r: 1, v: 12 }, pretzel: { n: L('Bretzel', 'Pretzel'), e: '🥨', r: 1, v: 13 },
  pie: { n: L('Tarte aux pommes', 'Apple pie'), e: '🥧', r: 2, v: 38 }, honey: { n: L('Pot de miel', 'Honey pot'), e: '🍯', r: 2, v: 42 }, lobster: { n: L('Homard', 'Lobster'), e: '🦞', r: 2, v: 50 },
  cake: { n: L('Part de gâteau', 'Slice of cake'), e: '🍰', r: 2, v: 40 }, steak: { n: L('Steak juteux', 'Juicy steak'), e: '🥩', r: 2, v: 45 }, chocolate: { n: L('Chocolat', 'Chocolate'), e: '🍫', r: 2, v: 36 },
  sushi: { n: L('Sushi', 'Sushi'), e: '🍣', r: 2, v: 48 },
  royalcake: { n: L('Pièce montée', 'Tiered cake'), e: '🎂', r: 3, v: 180 }, gigot: { n: L('Gigot royal', 'Royal leg of lamb'), e: '🍖', r: 3, v: 220 }, turkey: { n: L('Dinde dorée', 'Golden turkey'), e: '🦃', r: 3, v: 200 },
  crystal: { n: L('Sucre de cristal', 'Crystal sugar'), e: '🍬', r: 3, v: 190 }, amphora: { n: L('Miel antique', 'Ancient honey'), e: '🏺', r: 3, v: 240 }, oyster: { n: L('Huître perlière', 'Pearl oyster'), e: '🦪', r: 3, v: 260 },
  flan: { n: L('Flan doré', 'Golden flan'), e: '🍮', r: 3, v: 280 },
  // ---- territoires nature (ouest)
  onigiri: { n: L('Onigiri', 'Onigiri'), e: '🍘', r: 0, v: 7 }, sakuramochi: { n: L('Mochi au cerisier', 'Sakura mochi'), e: '🍡', r: 1, v: 18 },
  lavcookie: { n: L('Biscuit à la lavande', 'Lavender cookie'), e: '🥮', r: 0, v: 8 }, lavhoney: { n: L('Miel de lavande', 'Lavender honey'), e: '🫙', r: 2, v: 52 },
  bamboobun: { n: L('Brioche vapeur', 'Steamed bun'), e: '🥟', r: 0, v: 11 }, springroll: { n: L('Rouleau de printemps', 'Spring roll'), e: '🌯', r: 1, v: 24 },
  watercress: { n: L('Cresson', 'Watercress'), e: '🥗', r: 0, v: 11 }, trout: { n: L('Truite', 'Trout'), e: '🐡', r: 1, v: 26 },
  roastchestnuts: { n: L('Châtaignes grillées', 'Roasted chestnuts'), e: '🥜', r: 0, v: 12 }, maplesyrup: { n: L('Sirop d\'érable', 'Maple syrup'), e: '🥞', r: 2, v: 62 },
  goldlotus: { n: L('Lotus d\'or', 'Golden lotus'), e: '🎗️', r: 3, v: 340 },
  // ---- territoires du nord
  stroopwafel: { n: L('Gaufre au caramel', 'Caramel waffle'), e: '🧇', r: 0, v: 13 }, goudawheel: { n: L('Meule de gouda', 'Gouda wheel'), e: '🛞', r: 1, v: 28 },
  pineapple: { n: L('Ananas doré', 'Golden pineapple'), e: '🍍', r: 0, v: 13 }, coconutdrink: { n: L('Noix de coco fraîche', 'Fresh coconut drink'), e: '🥥', r: 1, v: 30 },
  mangoslice: { n: L('Mangue', 'Mango'), e: '🥭', r: 0, v: 14 }, honeycomb: { n: L('Rayon de miel', 'Honeycomb'), e: '🟨', r: 2, v: 66 },
  passionfruit: { n: L('Fruit de la passion', 'Passion fruit'), e: '🟣', r: 0, v: 15 }, cacaobar: { n: L('Tablette de chocolat', 'Chocolate bar'), e: '🟫', r: 1, v: 32 },
  smokedsalmon: { n: L('Saumon fumé', 'Smoked salmon'), e: '🔪', r: 1, v: 34 }, cloudberryjam: { n: L('Confiture de mûres arctiques', 'Cloudberry jam'), e: '🧉', r: 2, v: 72 },
  aurorapearl: { n: L('Perle d\'aurore', 'Aurora pearl'), e: '🪩', r: 3, v: 420 },
};
const ITEM_KEYS = Object.keys(ITEMS);
const RES = { wood: { n: L('Bois', 'Wood'), e: '🪵' }, stone: { n: L('Pierre', 'Stone'), e: '🪨' }, coin: { n: L('Pièces', 'Coins'), e: '🪙' } };

const ZONES = [
  { n: L('Le Village', 'The Village'), ico: '🏘️', x: 0, y: 900, w: 1400, h: 900, lvl: 1, tier: 0, g: '#7da65a', d: [], ground: 'grass', style: 'house', nb: 7, nt: 16, nbush: 10, guards: 1, rivals: ['🐷', '🐰'], tree: 'round',
    items: ['apple', 'bread', 'carrot', 'egg', 'cherries', 'cheese', 'croissant', 'pretzel', 'pie', 'cake', 'royalcake'], res: { wood: 2, stone: 1, coin: 3 } },
  { n: L('Le Marché', 'The Market'), ico: '🛒', x: 1400, y: 900, w: 1200, h: 900, lvl: 2, tier: 1, g: '#b8a984', d: [], ground: 'plaza', style: 'stall', nb: 13, nt: 6, nbush: 6, guards: 2, rivals: ['🐷', '🐔', '🐮'], tree: 'round',
    items: ['bread', 'grapes', 'apple', 'milk', 'cheese', 'sausage', 'croissant', 'pretzel', 'chocolate', 'cake', 'steak', 'crystal'], res: { wood: 1, stone: 2, coin: 5 } },
  { n: L('La Ferme', 'The Farm'), ico: '🌾', x: 0, y: 0, w: 1400, h: 900, lvl: 3, tier: 1, g: '#8aac5c', d: [], ground: 'grass', style: 'barn', nb: 4, nt: 12, nbush: 10, guards: 2, fields: 6, rivals: ['🐔', '🐮', '🐑'], tree: 'round',
    items: ['egg', 'corn', 'milk', 'carrot', 'drumstick', 'strawberry', 'cheese', 'honey', 'steak', 'turkey'], res: { wood: 2, stone: 1, coin: 2 } },
  { n: L('La Forêt Profonde', 'The Deep Forest'), ico: '🌲', x: 0, y: 1800, w: 1400, h: 900, lvl: 4, tier: 2, g: '#3f6b3a', d: [], ground: 'forest', style: 'cabin', nb: 3, nt: 55, nbush: 22, guards: 2, rivals: ['🐻', '🦔', '🦉'], tree: 'pine',
    items: ['mushroom', 'cherries', 'apple', 'chestnut', 'strawberry', 'honey', 'pie', 'amphora'], res: { wood: 6, stone: 1, coin: 2 } },
  { n: L('Le Port', 'The Harbor'), ico: '⚓', x: 2600, y: 900, w: 1000, h: 900, lvl: 6, tier: 3, g: '#c9ba93', d: [], ground: 'sand', style: 'warehouse', nb: 5, nt: 6, nbush: 6, guards: 2, water: true, rivals: ['🦆', '🐧', '🦭'], tree: 'palm',
    items: ['fish', 'bread', 'milk', 'shrimp', 'sausage', 'lobster', 'sushi', 'oyster'], res: { wood: 2, stone: 2, coin: 4 } },
  { n: L('Le Château Gourmand', 'The Gourmet Castle'), ico: '🏰', x: 1400, y: 0, w: 2200, h: 900, lvl: 8, tier: 4, g: '#84a462', d: [], ground: 'grass', style: 'castle', nb: 6, nt: 22, nbush: 14, guards: 3, rivals: ['🦚', '🐴', '🦢'], tree: 'round',
    items: ['grapes', 'bread', 'cherries', 'cheese', 'drumstick', 'croissant', 'cake', 'chocolate', 'steak', 'gigot'], res: { wood: 1, stone: 4, coin: 5 } },
  { n: L('Les Collines Dorées', 'The Golden Hills'), ico: '🌻', x: 1400, y: 1800, w: 2200, h: 900, lvl: 10, tier: 5, g: '#bca468', d: [], ground: 'meadow', style: 'mill', nb: 5, nt: 20, nbush: 12, guards: 3, fields: 8, rivals: ['🐑', '🐐', '🦙'], tree: 'golden',
    items: ['corn', 'grapes', 'apple', 'egg', 'strawberry', 'chestnut', 'pretzel', 'honey', 'pie', 'sushi', 'flan'], res: { wood: 2, stone: 4, coin: 4 }, legend: 'prism' },
  { n: L('La Montagne', 'The Mountain'), ico: '⛰️', x: 0, y: 2700, w: 720, h: 900, lvl: 5, tier: 2, g: '#8c9483', d: [], ground: 'rock', style: 'chalet', nb: 3, nt: 18, nbush: 6, guards: 2, rivals: ['🐐', '🦅', '🐏'], tree: 'snowpine',
    items: ['mushroom', 'cherries', 'milk', 'chestnut', 'cheese', 'honey', 'gigot'], res: { wood: 2, stone: 5, coin: 2 }, ings: ['peaksalt', 'peaksalt', 'thunderberry'] },
  { n: L('Le Marais', 'The Marsh'), ico: '🐸', x: 720, y: 2700, w: 720, h: 900, lvl: 7, tier: 3, g: '#57704b', d: [], ground: 'marsh', style: 'hut', nb: 4, nt: 16, nbush: 16, guards: 2, rivals: ['🐸', '🦆', '🐊'], tree: 'willow', pools: 5, pool: 'swamp',
    items: ['fish', 'mushroom', 'shrimp', 'sausage', 'sushi', 'lobster', 'oyster'], res: { wood: 3, stone: 1, coin: 3 }, ings: ['swampherb', 'swampherb', 'ghostmist'] },
  { n: L('La Grotte de Cristal', 'The Crystal Cave'), ico: '💎', x: 1440, y: 2700, w: 720, h: 900, lvl: 9, tier: 4, g: '#4a4350', d: [], ground: 'cave', style: 'crystal', nb: 9, nt: 14, nbush: 4, guards: 3, rivals: ['🦇', '🐌', '🐛'], tree: 'shroom', pools: 2, pool: 'crystal',
    items: ['mushroom', 'chestnut', 'honey', 'chocolate', 'amphora'], res: { wood: 1, stone: 6, coin: 4 }, ings: ['glowspore', 'glowspore', 'moonflower'] },
  { n: L('Les Neiges Éternelles', 'The Eternal Snows'), ico: '❄️', x: 2160, y: 2700, w: 720, h: 900, lvl: 11, tier: 5, g: '#dde5ec', d: [], ground: 'snow', style: 'igloo', nb: 4, nt: 22, nbush: 4, guards: 3, rivals: ['🐧', '🦭', '🦌'], tree: 'snowpine', pools: 3, pool: 'ice',
    items: ['fish', 'milk', 'cheese', 'lobster', 'sushi', 'oyster'], res: { wood: 2, stone: 3, coin: 4 }, ings: ['icefruit', 'icefruit', 'snowflake'] },
  { n: L('Le Volcan Gourmand', 'The Gourmet Volcano'), ico: '🌋', x: 2880, y: 2700, w: 720, h: 900, lvl: 13, tier: 6, g: '#45383a', d: [], ground: 'ash', style: 'lavarock', nb: 6, nt: 12, nbush: 3, guards: 3, rivals: ['🦎', '🐉', '🦂'], tree: 'dead', pools: 5, pool: 'lava',
    items: ['steak', 'gigot', 'drumstick', 'sausage', 'turkey'], res: { wood: 1, stone: 5, coin: 5 }, ings: ['lavapepper', 'lavapepper', 'ember'], legend: 'phoenix' },
  // ---- rangée sud (déc. 2026) : territoires de fin de partie, tanière 14 à 19 ----
  { n: L('Les Vergers Sucrés', 'The Candy Orchards'), ico: '🍰', x: 0, y: 3600, w: 900, h: 1500, lvl: 14, tier: 6, g: '#a9b86a', d: [], ground: 'meadow', style: 'house', nb: 10, nt: 20, nbush: 14, guards: 5, rivals: ['🐰', '🦋', '🐝'], tree: 'golden',
    items: ['strawberry', 'cherries', 'cake', 'chocolate', 'pie', 'honey', 'crystal', 'royalcake', 'flan'], res: { wood: 3, stone: 3, coin: 6 } },
  { n: L('Le Désert des Épices', 'The Spice Desert'), ico: '🏺', x: 900, y: 3600, w: 900, h: 1500, lvl: 15, tier: 6, g: '#d2b779', d: [], ground: 'sand', style: 'warehouse', nb: 10, nt: 8, nbush: 5, guards: 5, rivals: ['🦎', '🦂', '🦅'], tree: 'palm', pools: 5, pool: 'ice',
    items: ['sausage', 'drumstick', 'chestnut', 'pretzel', 'steak', 'amphora', 'gigot', 'turkey'], res: { wood: 1, stone: 5, coin: 6 } },
  { n: L('La Cité des Nuages', 'The Cloud City'), ico: '☁️', x: 1800, y: 3600, w: 900, h: 1500, lvl: 17, tier: 7, g: '#dfe6ef', d: [], ground: 'snow', style: 'chalet', nb: 10, nt: 14, nbush: 8, guards: 6, rivals: ['🦢', '🦉', '🦅'], tree: 'golden',
    items: ['croissant', 'milk', 'cake', 'honey', 'oyster', 'crystal', 'royalcake', 'flan'], res: { wood: 2, stone: 4, coin: 7 } },
  { n: L('Le Grand Festin du Roi', 'The King\'s Great Feast'), ico: '👑', x: 2700, y: 3600, w: 900, h: 1500, lvl: 19, tier: 7, g: '#c9b07c', d: [], ground: 'plaza', style: 'stall', nb: 24, nt: 8, nbush: 8, guards: 6, rivals: ['🦚', '🐴', '🦁'], tree: 'golden',
    items: ['lobster', 'sushi', 'steak', 'cake', 'royalcake', 'gigot', 'turkey', 'oyster', 'amphora', 'flan'], res: { wood: 2, stone: 4, coin: 9 } },
  // ---- colonne ouest (janv. 2027) : cinq territoires nature, à gauche de la tanière. Toujours ajouter à la FIN : les sauvegardes utilisent les numéros.
  // trees = arbres peints, blds = [image, largeur, hauteur au sol, nombre], tint = force de la teinte du sol, flowers = couleurs des fleurs
  { n: L('Le Jardin des Cerisiers', 'The Cherry Blossom Garden'), ico: '🎎', x: -1400, y: 900, w: 1400, h: 900, lvl: 12, tier: 5, g: '#a9bd78', d: [], ground: 'grass', tint: .3, style: 'nature', nb: 0, nt: 34, nbush: 12, guards: 4, rivals: ['🦩', '🐢', '🦥'], trees: ['sakura_big', 'sakura_big', 'sakura_small'],
    blds: [['pond+redbridge', 250, 130, 1], ['teahouse', 150, 84, 3], ['koipond', 170, 78, 2]], flowers: ['#f7b6cf', '#ffd9e6', '#f4f0e6', '#e88fb2'],
    items: ['onigiri', 'cherries', 'grapes', 'sakuramochi', 'strawberry', 'sushi', 'cake', 'oyster'], res: { wood: 4, stone: 2, coin: 4 } },
  { n: L('La Vallée des Lavandes', 'The Lavender Valley'), ico: '🪻', x: -1400, y: 1800, w: 1400, h: 900, lvl: 16, tier: 7, g: '#8fae62', d: [], ground: 'grass', tint: .22, style: 'nature', nb: 0, nt: 12, nbush: 12, guards: 5, rivals: ['🐝', '🦋', '🦔'], trees: ['lavtree'],
    blds: [['farmstone', 140, 84, 3]], flowers: ['#9a7fd0', '#b79be8', '#7f63b8', '#f0e6ff'],
    items: ['lavcookie', 'bread', 'cheese', 'croissant', 'lavhoney', 'honey', 'pie', 'amphora'], res: { wood: 2, stone: 4, coin: 5 } },
  { n: L('La Forêt de Bambous', 'The Bamboo Forest'), ico: '🐼', x: -1400, y: 0, w: 1400, h: 900, lvl: 18, tier: 7, g: '#6f9a52', d: [], ground: 'forest', tint: .34, style: 'nature', nb: 0, nt: 58, nbush: 14, guards: 6, rivals: ['🐼', '🐨', '🐒'], trees: ['bamboo_big', 'bamboo_big', 'bamboo_small'],
    blds: [['pond+', 210, 105, 2], ['bamboohut', 120, 80, 3]], flowers: ['#e8f0c8', '#f4f0e6', '#c8e09a'],
    items: ['bamboobun', 'mushroom', 'springroll', 'shrimp', 'sushi', 'lobster', 'goldlotus'], res: { wood: 7, stone: 2, coin: 7 } },
  { n: L('Les Cascades d\'Émeraude', 'The Emerald Falls'), ico: '🏞️', x: -1400, y: 2700, w: 1400, h: 1200, lvl: 20, tier: 8, g: '#5f9a6a', d: [], ground: 'grass', tint: .36, style: 'nature', nb: 0, nt: 32, nbush: 16, guards: 6, rivals: ['🦦', '🐸', '🐦'], trees: ['mosstree'],
    blds: [['pond+waterfall', 250, 130, 3], ['watermill_moss', 150, 88, 3]], flowers: ['#bfe8f0', '#f4f0e6', '#9adbb0'],
    items: ['watercress', 'fish', 'trout', 'shrimp', 'lobster', 'sushi', 'oyster', 'goldlotus'], res: { wood: 3, stone: 7, coin: 8 } },
  { n: L('Le Bois d\'Automne', 'The Autumn Woods'), ico: '🍁', x: -1400, y: 3900, w: 1400, h: 1200, lvl: 21, tier: 8, g: '#b9813f', d: [], ground: 'forest', tint: .42, style: 'nature', nb: 0, nt: 60, nbush: 16, guards: 6, rivals: ['🐈', '🦌', '🐿️'], trees: ['maple_red', 'maple_orange', 'birch_gold', 'maple_red'],
    blds: [['autumncabin', 140, 84, 5]], flowers: ['#e8a33d', '#d9622b', '#f0cc5a'],
    items: ['roastchestnuts', 'mushroom', 'apple', 'chestnut', 'maplesyrup', 'pie', 'gigot', 'turkey', 'goldlotus'], res: { wood: 8, stone: 4, coin: 9 } },
  // ---- rangée nord (janv. 2027, niveaux 22 à 26), au-dessus de la Ferme et du Château. pond = couleur des plans d'eau
  { n: L('Le Pays des Tulipes', 'The Tulip Country'), ico: '🎡', x: -400, y: -1200, w: 1000, h: 1200, lvl: 22, tier: 8, g: '#93bb5c', d: [], ground: 'grass', tint: .24, style: 'nature', nb: 0, nt: 15, nbush: 10, guards: 5, rivals: ['🪿', '🐁', '🦤'], trees: ['poplar', 'poplar', 'willow'],
    blds: [['pond+canalboat', 250, 110, 1], ['tulipmill', 130, 84, 2], ['dutchhouse', 104, 80, 2]], flowers: ['#e0453a', '#f4cf3a', '#f08a3a', '#ffffff'],
    items: ['stroopwafel', 'bread', 'milk', 'goudawheel', 'cheese', 'croissant', 'cake', 'lavhoney', 'amphora'], res: { wood: 4, stone: 3, coin: 9 } },
  { n: L('Le Lagon Tropical', 'The Tropical Lagoon'), ico: '🏝️', x: 600, y: -1200, w: 1000, h: 1200, lvl: 23, tier: 9, g: '#f0d9a0', d: [], ground: 'sand', tint: .2, style: 'nature', nb: 0, nt: 24, nbush: 10, guards: 5, rivals: ['🦜', '🦀', '🐋'], trees: ['palm_big', 'palm_big', 'palm_small'], pond: 'lagoon',
    blds: [['pond+', 300, 150, 2], ['beachhut', 130, 84, 3]], flowers: ['#f47a8c', '#ffffff', '#ffd76a'],
    items: ['pineapple', 'fish', 'coconutdrink', 'shrimp', 'lobster', 'sushi', 'oyster', 'aurorapearl'], res: { wood: 4, stone: 2, coin: 10 } },
  { n: L('La Savane Dorée', 'The Golden Savanna'), ico: '🐆', x: 1600, y: -1200, w: 1000, h: 1200, lvl: 24, tier: 9, g: '#e6c878', d: [], ground: 'meadow', tint: .4, style: 'nature', nb: 0, nt: 15, nbush: 10, guards: 5, rivals: ['🐆', '🦒', '🦫'], trees: ['acacia', 'acacia', 'baobab'],
    blds: [['pond+', 220, 105, 1], ['savannahut', 120, 80, 3]], flowers: ['#f0c850', '#e08a3a', '#f4ead0'],
    items: ['mangoslice', 'apple', 'drumstick', 'honeycomb', 'steak', 'gigot', 'turkey', 'goldlotus'], res: { wood: 3, stone: 6, coin: 10 } },
  { n: L('La Jungle Perdue', 'The Lost Jungle'), ico: '🛕', x: -1400, y: -1200, w: 1000, h: 1200, lvl: 25, tier: 10, g: '#3f7d3c', d: [], ground: 'forest', tint: .36, style: 'nature', nb: 0, nt: 34, nbush: 12, guards: 6, rivals: ['🦆', '🦘', '🦖'], trees: ['jungletree', 'bananatree', 'jungletree'],
    blds: [['pond+', 220, 105, 1], ['jungletemple', 150, 92, 2]], flowers: ['#f0503c', '#ffd04a', '#c8e66a'],
    items: ['passionfruit', 'mushroom', 'cacaobar', 'mangoslice', 'honey', 'shrimp', 'aurorapearl', 'goldlotus'], res: { wood: 9, stone: 5, coin: 11 } },
  { n: L('Le Fjord des Aurores', 'The Aurora Fjord'), ico: '🌌', x: 2600, y: -1200, w: 1000, h: 1200, lvl: 26, tier: 10, g: '#7fa39a', d: [], ground: 'grass', tint: .46, style: 'nature', nb: 0, nt: 28, nbush: 10, guards: 6, rivals: ['🦬', '🐓', '🦈'], trees: ['snowpine'], pond: 'fjord',
    blds: [['pond+vikingboat', 310, 140, 1], ['fjordhouse', 136, 84, 3]], flowers: ['#dcefff', '#ffffff', '#a8c8e8'],
    items: ['smokedsalmon', 'fish', 'cheese', 'lobster', 'cloudberryjam', 'oyster', 'turkey', 'aurorapearl'], res: { wood: 6, stone: 8, coin: 12 } },
];
ZONES.forEach(z => { z.d = [shade(z.g, -.08), shade(z.g, .07), shade(z.g, -.16)]; });
ZONES[3].ings = ['berries', 'berries', 'berries'];
ZONES[2].ings = ['berries'];
const DEN = { x: 120, y: 1215, w: 210, h: 125, kind: 'den' };
const DEPOSIT = { x: 240, y: 1430, r: 85 };
// terriers relais : un point de dépôt toutes les 2 zones (placé dans la zone débloquée en premier)
const LAV_FIELDS = [[-636, 1828, 300, 160], [-290, 1990, 270, 190], [-1390, 2310, 210, 130], [-950, 2306, 190, 180], [-1380, 2550, 220, 130], [-200, 2310, 190, 190], [-640, 2305, 380, 100], [-384, -520, 400, 210, 'tuliprowred', 21], [-384, -262, 400, 215, 'tuliprowyellow', 21], [170, -520, 400, 200, 'tuliprowyellow', 21], [170, -1180, 400, 150, 'tuliprowred', 21]].map(([x, y, w, h, art, zi]) => ({ x, y, w, h, art: art || 'lavrow', zi: zi || 17 }));
const RELAYS = [
  { x: 450, y: 2600, zi: 3, n: L('Forêt · Montagne', 'Forest · Mountain') },
  { x: 2200, y: 1700, zi: 1, n: L('Marché · Collines', 'Market · Hills') },
  { x: 2950, y: 1010, zi: 4, n: L('Port · Château', 'Harbor · Castle') },
  { x: 1320, y: 3010, zi: 8, n: L('Marais · Grotte', 'Marsh · Cave') },
  { x: 2770, y: 3010, zi: 10, n: L('Neiges · Volcan', 'Snows · Volcano') },
  { x: 830, y: 4250, zi: 12, n: L('Vergers · Désert', 'Orchards · Desert') },
  { x: 2630, y: 4250, zi: 14, n: L('Nuages · Festin', 'Clouds · Feast') },
  { x: 1350, y: 4950, zi: 13, n: L('Désert des Épices', 'Spice Desert') },
  { x: 3250, y: 4950, zi: 15, n: L('Grand Festin', 'Great Feast') },
  { x: -1050, y: 1650, zi: 16, n: L('Cerisiers', 'Cherry Trees') },
  { x: -1050, y: 2500, zi: 17, n: L('Lavandes', 'Lavender') },
  { x: -1050, y: 720, zi: 18, n: L('Bambous', 'Bamboo') },
  { x: -1050, y: 3620, zi: 19, n: L('Cascades', 'Falls') },
  { x: -1050, y: 4640, zi: 20, n: L('Automne', 'Autumn') },
  { x: 400, y: -820, zi: 21, n: L('Tulipes', 'Tulips') },
  { x: 850, y: -900, zi: 22, n: L('Lagon', 'Lagoon') },
  { x: 1790, y: -900, zi: 23, n: L('Savane', 'Savanna') },
  { x: -550, y: -900, zi: 24, n: L('Jungle', 'Jungle') },
  { x: 2800, y: -900, zi: 25, n: L('Fjord', 'Fjord') },
];
RELAYS.forEach(r => { r.r = 70; r.area = { x: r.x - 90, y: r.y - 110, w: 180, h: 200 }; });
const depots = () => [DEPOSIT, ...RELAYS.filter(r => S.den >= ZONES[r.zi].lvl)];
const nearDepot = (x, y, d) => depots().some(p => dist(x, y, p.x, p.y) < d);
const ROADS = [{ x1: 330, y1: 1430, x2: 3260, y2: 1430 }, { x1: 700, y1: 0, x2: 700, y2: 5100 }, { x1: 2000, y1: 0, x2: 2000, y2: 5100 }, { x1: 60, y1: 3150, x2: 3540, y2: 3150 }, { x1: 60, y1: 4050, x2: 3540, y2: 4050 }, { x1: 60, y1: 4760, x2: 3540, y2: 4760 },
  // chemins de l'ouest
  { x1: -1340, y1: 1430, x2: 330, y2: 1430 }, { x1: -700, y1: 0, x2: -700, y2: 5100 }, { x1: -1340, y1: 450, x2: -60, y2: 450 }, { x1: -1340, y1: 2250, x2: -60, y2: 2250 }, { x1: -1340, y1: 3150, x2: 60, y2: 3150 }, { x1: -1340, y1: 4050, x2: 60, y2: 4050 }, { x1: -1340, y1: 4760, x2: 60, y2: 4760 },
  // chemins du nord
  { x1: -1340, y1: -600, x2: 3540, y2: -600 }, { x1: -700, y1: -1160, x2: -700, y2: 0 }, { x1: 100, y1: -600, x2: 100, y2: -40 }, { x1: 700, y1: -1160, x2: 700, y2: 0 }, { x1: 2000, y1: -1160, x2: 2000, y2: 0 }, { x1: 3100, y1: -600, x2: 3100, y2: -40 }];
// Ferme du loup et ateliers (au village, autour de la tanière)
const FARM = { x: 30, y: 1540, w: 615, h: 245 };
const WORKS = { x: 30, y: 940, w: 615, h: 185 };
const PLOT_N = 18;
const plotRect = i => ({ x: 52 + (i % 6) * 84, y: 1560 + Math.floor(i / 6) * 72, w: 72, h: 58 });
const WELL = { x: 586, y: 1572, w: 50, h: 38, kind: 'well' };
// Vergers magiques : les graines rares, épiques et légendaires deviennent des arbres qui donnent des pièces
const ORCH_N = 8, TREE_MAX = 5;   // 8 emplacements par verger (4 avant le 25/12) ; l'arbre meurt après sa récolte
const ORCHS = [
  { id: 'rare', n: L('Verger magique', 'Magic Orchard'), ico: '✨', seed: 'rareseed', zi: 0, rect: { x: 745, y: 1480, w: 480, h: 290 }, hours: 24, mult: 1, water: 3, scale: 1,
    cost: [0, 3000, 15000, 50000], where: L('à droite de ta ferme, au Village', 'right of your farm, in the Village'), col: '#e0b45a', aura: '255,224,120', fruit: ['#f5c542', '#9a6a12'], ground: 'rgba(70,110,50,.35)',
    pal: [
      { n: L('Chêne d\'or', 'Golden Oak'), leaf: ['#b88a2c', '#e2b54c', '#f6dc86'], trunk: '#6a4a30' },
      { n: L('Cerisier de lune', 'Moon Cherry'), leaf: ['#b56a8c', '#e39ab9', '#f7cfe0'], trunk: '#5a4038' },
      { n: L('Saule d\'azur', 'Azure Willow'), leaf: ['#2f7f7a', '#4fb3aa', '#9be0d6'], trunk: '#4e4438' },
      { n: L('Érable améthyste', 'Amethyst Maple'), leaf: ['#5e4796', '#8f72cf', '#c7b2f0'], trunk: '#4a3a40' }] },
  { id: 'epic', n: L('Bosquet épique', 'Epic Grove'), ico: '💜', seed: 'epicseed', zi: 3, rect: { x: 150, y: 1900, w: 480, h: 290 }, hours: 48, mult: 3, water: 4, scale: 1.07, bones: 6,
    cost: [0, 25000, 90000, 250000], where: L('dans la Forêt Profonde', 'in the Deep Forest'), col: '#b98cff', aura: '190,140,255', fruit: ['#c9a2ff', '#5d3a9a'], ground: 'rgba(80,60,120,.32)',
    pal: [
      { n: L('Arbre de cristal', 'Crystal Tree'), leaf: ['#4a6fa8', '#7fa6e0', '#cfe3ff'], trunk: '#3f3a52' },
      { n: L('Glycine royale', 'Royal Wisteria'), leaf: ['#7a4fb0', '#a97de0', '#e2ccff'], trunk: '#4d3a44' },
      { n: L('Pin d\'aurore', 'Dawn Pine'), leaf: ['#2f8a6e', '#58c49c', '#c4f5dc'], trunk: '#3e3a30' },
      { n: L('Saule spectral', 'Ghost Willow'), leaf: ['#5d7d8f', '#94b8c8', '#e4f4fb'], trunk: '#44464e' }] },
  { id: 'leg', n: L('Jardin légendaire', 'Legendary Garden'), ico: '👑', seed: 'legseed', zi: 5, rect: { x: 2470, y: 545, w: 480, h: 290 }, hours: 72, mult: 8, water: 6, scale: 1.13, frag: 3, bones: 15,
    cost: [0, 150000, 500000, 1500000], where: L('au pied du Château Gourmand', 'at the foot of the Gourmet Castle'), col: '#ffb21e', aura: '255,190,60', fruit: ['#ffcf3a', '#a8560c'], ground: 'rgba(120,90,30,.3)',
    pal: [
      { n: L('Arbre-phénix', 'Phoenix Tree'), leaf: ['#b8341c', '#ef6a2a', '#ffc35a'], trunk: '#4a2a1e' },
      { n: L('Chêne du Roi', 'King\'s Oak'), leaf: ['#a8801a', '#e2b52c', '#fff0a0'], trunk: '#5a3f22' },
      { n: L('Arbre céleste', 'Celestial Tree'), leaf: ['#9fb3c8', '#d8e4f0', '#ffffff'], trunk: '#6a6460' },
      { n: L('Arbre des étoiles', 'Star Tree'), leaf: ['#1e2f6e', '#3a56b0', '#a8c0ff'], trunk: '#2c2a3e' }] },
  { id: 'myth', n: L('Jardin des Merveilles', 'Wonder Garden'), ico: '🌠', seed: 'mythseed', zi: 12, rect: { x: 110, y: 3690, w: 480, h: 290 }, hours: 48, mult: 22, water: 8, scale: 1.2, frag: 6, bones: 30,
    cost: [0, 400000, 1200000, 3000000], where: L('dans les Vergers Sucrés', 'in the Candy Orchards'), col: '#ff7ac8', aura: '255,140,210', fruit: ['#ff9be0', '#a0287a'], ground: 'rgba(140,60,120,.3)',
    pal: [
      { n: L('Arbre-arc-en-ciel', 'Rainbow Tree'), leaf: ['#d0406a', '#f2a03a', '#f9e870'], trunk: '#5a3a46' },
      { n: L('Arbre de sucre filé', 'Cotton Candy Tree'), leaf: ['#e07ab8', '#f7b0dc', '#fff0fa'], trunk: '#6a4a58' },
      { n: L('Arbre-comète', 'Comet Tree'), leaf: ['#3a3f9e', '#6f7ff0', '#e4e8ff'], trunk: '#33304a' },
      { n: L('Arbre-soleil', 'Sun Tree'), leaf: ['#d8781a', '#ffc23a', '#fff6c0'], trunk: '#5e3e1c' }] },
  // ---- un verger par territoire nature (les noms ne doivent pas finir par un chiffre)
  { id: 'rareb', n: L('Verger des Pétales', 'Petal Orchard'), ico: '✨', seed: 'rareseed', zi: 16, rect: { x: -1300, y: 970, w: 480, h: 290 }, hours: 24, mult: 1, water: 3, scale: 1,
    cost: [0, 3000, 15000, 50000], where: L('dans le Jardin des Cerisiers', 'in the Cherry Blossom Garden'), col: '#f0a8c4', aura: '255,190,215', fruit: ['#ffd0e0', '#b0487a'], ground: 'rgba(200,120,150,.28)',
    pal: [
      { n: L('Cerisier du matin', 'Morning Cherry'), leaf: ['#d0789c', '#f3aac6', '#ffe0ec'], trunk: '#5a4038' },
      { n: L('Prunier blanc', 'White Plum'), leaf: ['#b8a8b4', '#e8dce6', '#ffffff'], trunk: '#4e4038' },
      { n: L('Pommier rose', 'Pink Apple Tree'), leaf: ['#b5485c', '#e8788a', '#ffc0c8'], trunk: '#5e4630' },
      { n: L('Pin zen', 'Zen Pine'), leaf: ['#3f6e4a', '#6aa070', '#b8dca8'], trunk: '#5a4430' }] },
  { id: 'epicb', n: L('Bosquet mauve', 'Mauve Grove'), ico: '💜', seed: 'epicseed', zi: 17, rect: { x: -1300, y: 1870, w: 480, h: 290 }, hours: 48, mult: 3, water: 4, scale: 1.07, bones: 6,
    cost: [0, 25000, 90000, 250000], where: L('dans la Vallée des Lavandes', 'in the Lavender Valley'), col: '#a98ae0', aura: '190,150,255', fruit: ['#d8baff', '#5d3a9a'], ground: 'rgba(110,80,160,.3)',
    pal: [
      { n: L('Arbre à miel', 'Honey Tree'), leaf: ['#b8862a', '#e8bc4e', '#fff0b0'], trunk: '#5a4028' },
      { n: L('Lilas géant', 'Giant Lilac'), leaf: ['#8058b4', '#b48ae4', '#ecd8ff'], trunk: '#4d3a44' },
      { n: L('Olivier d\'argent', 'Silver Olive'), leaf: ['#6f8478', '#a4b8a8', '#e4f0e0'], trunk: '#5a5044' },
      { n: L('Arbre du soir', 'Evening Tree'), leaf: ['#48408c', '#7a70c8', '#c8c0ff'], trunk: '#3a3446' }] },
  { id: 'legb', n: L('Clairière légendaire', 'Legendary Glade'), ico: '👑', seed: 'legseed', zi: 18, rect: { x: -1300, y: 70, w: 480, h: 290 }, hours: 72, mult: 8, water: 6, scale: 1.13, frag: 3, bones: 15,
    cost: [0, 150000, 500000, 1500000], where: L('dans la Forêt de Bambous', 'in the Bamboo Forest'), col: '#f0c040', aura: '220,255,140', fruit: ['#ffe060', '#6a8a1c'], ground: 'rgba(90,120,40,.32)',
    pal: [
      { n: L('Bambou de jade', 'Jade Bamboo'), leaf: ['#1e7a54', '#3cba84', '#b4f4d4'], trunk: '#3e5a30' },
      { n: L('Arbre du panda', 'Panda Tree'), leaf: ['#4a4e54', '#9aa2a8', '#ffffff'], trunk: '#2c2c30' },
      { n: L('Arbre-lanterne', 'Lantern Tree'), leaf: ['#b8401c', '#f0803a', '#ffd880'], trunk: '#4a2e1e' },
      { n: L('Arbre du dragon', 'Dragon Tree'), leaf: ['#8a1c2c', '#d43c3c', '#ffb060'], trunk: '#3a2420' }] },
  { id: 'mythb', n: L('Jardin des Eaux', 'Water Garden'), ico: '🌠', seed: 'mythseed', zi: 19, rect: { x: -1300, y: 2770, w: 480, h: 290 }, hours: 48, mult: 22, water: 8, scale: 1.2, frag: 6, bones: 30,
    cost: [0, 400000, 1200000, 3000000], where: L('aux Cascades d\'Émeraude', 'at the Emerald Falls'), col: '#5ad0c0', aura: '140,255,230', fruit: ['#a0fff0', '#1c7a80'], ground: 'rgba(40,120,120,.3)',
    pal: [
      { n: L('Arbre d\'émeraude', 'Emerald Tree'), leaf: ['#0e7a50', '#2cc488', '#b8ffe0'], trunk: '#3a4a34' },
      { n: L('Arbre-cascade', 'Waterfall Tree'), leaf: ['#2a78b0', '#5cb8e8', '#dcf6ff'], trunk: '#40464e' },
      { n: L('Arbre de nacre', 'Pearl Tree'), leaf: ['#b0a8c8', '#e4dcf0', '#ffffff'], trunk: '#6a6068' },
      { n: L('Arbre des brumes', 'Mist Tree'), leaf: ['#5a8a8c', '#98c4c4', '#eafcf8'], trunk: '#48504c' }] },
  { id: 'mythc', n: L('Jardin des Feuilles d\'or', 'Golden Leaf Garden'), ico: '🌠', seed: 'mythseed', zi: 20, rect: { x: -1300, y: 4200, w: 480, h: 290 }, hours: 48, mult: 22, water: 8, scale: 1.2, frag: 6, bones: 30,
    cost: [0, 400000, 1200000, 3000000], where: L('dans le Bois d\'Automne', 'in the Autumn Woods'), col: '#ff9a40', aura: '255,190,110', fruit: ['#ffd070', '#a04a10'], ground: 'rgba(160,80,30,.3)',
    pal: [
      { n: L('Érable de feu', 'Fire Maple'), leaf: ['#a8201c', '#e84a2c', '#ffb070'], trunk: '#4a2e20' },
      { n: L('Ginkgo d\'or', 'Golden Ginkgo'), leaf: ['#c08a14', '#f4c62c', '#fff4a0'], trunk: '#5e4826' },
      { n: L('Hêtre de cuivre', 'Copper Beech'), leaf: ['#8a4420', '#c8743c', '#f8c090'], trunk: '#4e3424' },
      { n: L('Arbre du souvenir', 'Memory Tree'), leaf: ['#7a3a6a', '#b8689c', '#f4c0dc'], trunk: '#463040' }] },
  // ---- vergers du nord
  { id: 'rarec', n: L('Verger du Moulin', 'Windmill Orchard'), ico: '✨', seed: 'rareseed', zi: 21, rect: { x: -340, y: -1130, w: 480, h: 290 }, hours: 24, mult: 1, water: 3, scale: 1,
    cost: [0, 8000, 40000, 120000], where: L('au Pays des Tulipes', 'in the Tulip Country'), col: '#f4b64a', aura: '255,220,150', fruit: ['#ffd76a', '#b0502a'], ground: 'rgba(190,120,60,.26)',
    pal: [
      { n: L('Poirier du canal', 'Canal Pear Tree'), leaf: ['#6f9a3c', '#a4cc60', '#e4f4b0'], trunk: '#5e4630' },
      { n: L('Prunier rouge', 'Red Plum Tree'), leaf: ['#8a2c3c', '#c8505c', '#ffb8b0'], trunk: '#4e3830' },
      { n: L('Cerisier orangé', 'Orange Cherry Tree'), leaf: ['#c86a24', '#f4a04a', '#ffe0a8'], trunk: '#5a4030' },
      { n: L('Saule blanc', 'White Willow'), leaf: ['#8aa88a', '#c4dcc0', '#f8fff0'], trunk: '#5a5044' }] },
  { id: 'epicc', n: L('Oasis du Corail', 'Coral Oasis'), ico: '💜', seed: 'epicseed', zi: 22, rect: { x: 1050, y: -1130, w: 480, h: 290 }, hours: 48, mult: 3, water: 4, scale: 1.07, bones: 6,
    cost: [0, 40000, 140000, 400000], where: L('au Lagon Tropical', 'at the Tropical Lagoon'), col: '#4ac8c0', aura: '140,240,240', fruit: ['#ffd0c0', '#d0603c'], ground: 'rgba(60,150,150,.24)',
    pal: [
      { n: L('Arbre-corail', 'Coral Tree'), leaf: ['#c84a4c', '#f4847c', '#ffd8cc'], trunk: '#6a4a40' },
      { n: L('Arbre turquoise', 'Turquoise Tree'), leaf: ['#1c8a90', '#44c8c4', '#c8fff4'], trunk: '#4a4a40' },
      { n: L('Flamboyant', 'Flame Tree'), leaf: ['#b8301c', '#f0602c', '#ffc070'], trunk: '#5a3a28' },
      { n: L('Arbre-coquillage', 'Shell Tree'), leaf: ['#c0a088', '#ecd4bc', '#fffaf0'], trunk: '#6a5a4c' }] },
  { id: 'legc', n: L('Cercle du Lion', 'Lion Circle'), ico: '👑', seed: 'legseed', zi: 23, rect: { x: 2070, y: -1130, w: 480, h: 290 }, hours: 72, mult: 8, water: 6, scale: 1.13, frag: 3, bones: 15,
    cost: [0, 200000, 650000, 1900000], where: L('dans la Savane Dorée', 'in the Golden Savanna'), col: '#f0b030', aura: '255,215,120', fruit: ['#ffe070', '#a86a14'], ground: 'rgba(170,120,40,.3)',
    pal: [
      { n: L('Arbre-crinière', 'Mane Tree'), leaf: ['#b06a18', '#eca838', '#ffe8a0'], trunk: '#5a3c20' },
      { n: L('Arbre du couchant', 'Sunset Tree'), leaf: ['#a83c3c', '#ec7848', '#ffd090'], trunk: '#4c3026' },
      { n: L('Arbre d\'ivoire', 'Ivory Tree'), leaf: ['#b8a888', '#e8dcc0', '#fffdf0'], trunk: '#6a5840' },
      { n: L('Arbre-girafe', 'Giraffe Tree'), leaf: ['#a87828', '#dcb058', '#fff0b8'], trunk: '#6a4624' }] },
  { id: 'mythd', n: L('Jardin du Temple', 'Temple Garden'), ico: '🌠', seed: 'mythseed', zi: 24, rect: { x: -1340, y: -1130, w: 480, h: 290 }, hours: 48, mult: 22, water: 8, scale: 1.2, frag: 6, bones: 30,
    cost: [0, 600000, 1800000, 4500000], where: L('dans la Jungle Perdue', 'in the Lost Jungle'), col: '#60d060', aura: '170,255,150', fruit: ['#d8ff80', '#3c7a1c'], ground: 'rgba(40,110,50,.32)',
    pal: [
      { n: L('Arbre de l\'idole', 'Idol Tree'), leaf: ['#3c6a4c', '#6ca47c', '#c4ecc8'], trunk: '#4a4a40' },
      { n: L('Arbre-orchidée', 'Orchid Tree'), leaf: ['#a03c8c', '#dc70c4', '#ffd0f4'], trunk: '#4a3440' },
      { n: L('Arbre-serpent', 'Serpent Tree'), leaf: ['#1c7a3c', '#4cc45c', '#d8ff9c'], trunk: '#3a4426' },
      { n: L('Arbre du jaguar', 'Jaguar Tree'), leaf: ['#a86a1c', '#e8a83c', '#ffe49c'], trunk: '#2c2420' }] },
  { id: 'mythe', n: L('Jardin des Aurores', 'Aurora Garden'), ico: '🌠', seed: 'mythseed', zi: 25, rect: { x: 3060, y: -1130, w: 480, h: 290 }, hours: 48, mult: 22, water: 8, scale: 1.2, frag: 6, bones: 30,
    cost: [0, 600000, 1800000, 4500000], where: L('au Fjord des Aurores', 'at the Aurora Fjord'), col: '#70e0c0', aura: '150,255,220', fruit: ['#c0ffe8', '#2c6a8a'], ground: 'rgba(50,100,130,.3)',
    pal: [
      { n: L('Arbre d\'aurore', 'Aurora Tree'), leaf: ['#1c8a74', '#50dcb0', '#d8ffe8'], trunk: '#3c4650' },
      { n: L('Arbre polaire', 'Polar Tree'), leaf: ['#4878a8', '#84b8e4', '#eaf8ff'], trunk: '#48505c' },
      { n: L('Arbre du soleil de minuit', 'Midnight Sun Tree'), leaf: ['#b05020', '#f09840', '#ffe8a8'], trunk: '#4a3830' },
      { n: L('Arbre viking', 'Viking Tree'), leaf: ['#8a2c2c', '#c85848', '#ffd0b8'], trunk: '#4c3a2c' }] },
];
const SEEDS_SP = ['rareseed', 'epicseed', 'legseed', 'mythseed'];
const OMAP = Object.fromEntries(ORCHS.map(o => [o.id, o]));
ORCHS.forEach(o => {
  o.well = { x: o.rect.x + o.rect.w - 66, y: o.rect.y + 34, w: 50, h: 38, kind: 'well' };
  o.sign = { x: o.rect.x + 130, y: o.rect.y + 16 };
  o.day = o.hours * 3600 * 1000;
  while (o.cost.length < ORCH_N) o.cost.push(Math.round(o.cost[3] * [1.8, 3, 5, 8][o.cost.length - 4] / 1000) * 1000);   // emplacements 5 à 8
});
const treeSpot = (o, i) => i < 4 ? { x: o.rect.x + 70 + i * 108, y: o.rect.y + 230 } : { x: o.rect.x + 20 + (i - 4) * 108 + (i > 4 ? 0 : 0), y: o.rect.y + 140 };   // 2e rangée derrière, en quinconce
const orchS = o => S.orchards[o.id];
const treeGain = (o, lv) => Math.round((600 + 350 * S.den) * o.mult * (1 + .25 * (lv - 1)) * (1 + deco('harvest')));
const treeExtra = (o, lv) => ({ b: o.bones ? Math.round(o.bones * (1 + .25 * (lv - 1))) : 0, frag: o.frag ? o.frag + (lv >= TREE_MAX ? 1 : 0) : 0, seed: o.seed === 'legseed' ? 1 : 0 });
const extraTxt = x => [x.b ? `${x.b} 🦴` : '', x.frag ? `${x.frag} 🧩` : '', x.seed ? `${x.seed} 🔆` : ''].filter(Boolean).join(' + ');
const fmtDur = sec => { sec = Math.max(0, Math.ceil(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(sec % 60).padStart(2, '0')}` : `${sec} s`; };
const DOG_DET = 150;
const inRect = (x, y, r, pad = 0) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
const inReserved = (x, y, pad = 0) => RELAYS.some(r => inRect(x, y, r.area, pad)) || inRect(x, y, FARM, pad) || inRect(x, y, WORKS, pad) || inRect(x, y, DECO_AREA, pad) || inRect(x, y, BERG, pad + 30) || TBS.some(t => inRect(x, y, t.site, pad + 40)) || ORCHS.some(o => inRect(x, y, o.rect, pad)) || FIELDS.some(f => inRect(x, y, f.rect, pad)) || PATCHES.some(f => inRect(x, y, f.rect, pad));
const WATER = { x: 3260, y: 900, w: 340, h: 900 };

const UPGRADES = [
  { id: 'speed', n: L('Pattes agiles', 'Nimble paws'), e: '👟', d: l => L(`Vitesse +${l * 6}%`, `Speed +${l * 6}%`), base: 40 },
  { id: 'bag', n: L('Grand sac', 'Big bag'), e: '🎒', d: l => L(`+${l * 3} places dans le sac`, `+${l * 3} bag slots`), base: 30 },
  { id: 'magnet', n: L('Museau aimanté', 'Magnet snout'), e: '🧲', d: l => L(`Rayon de ramassage +${l * 12}`, `Pickup range +${l * 12}`), base: 35 },
  { id: 'stealth', n: L('Pas de velours', 'Velvet steps'), e: '🐾', d: l => L(`Détection des chiens -${l * 6}%`, `Dog detection -${l * 6}%`), base: 60 },
  { id: 'stamina', n: L('Souffle du loup', 'Wolf breath'), e: '💨', d: l => L(`Endurance +${l * 15}%`, `Stamina +${l * 15}%`), base: 45 },
  { id: 'haggle', n: L('Marchandage', 'Haggling'), e: '💰', d: l => L(`Valeur du butin +${l * 8}%`, `Loot value +${l * 8}%`), base: 80 },
];
const COSTUMES = [
  { id: 'none', n: L('Loup des bois', 'Forest wolf'), e: '🐺', d: L('Le style au naturel', 'The natural look'), cost: 0, b: {} },
  { id: 'beret', n: L('Béret de gourmet', 'Gourmet beret'), e: '🎨', d: L('+6% valeur du butin', '+6% loot value'), cost: 8, b: { val: .06 } },
  { id: 'straw', n: L('Chapeau de paille', 'Straw hat'), e: '👒', d: L('+5% vitesse', '+5% speed'), cost: 15, b: { speed: .05 } },
  { id: 'chef', n: L('Toque de chef', 'Chef\'s toque'), e: '🍳', d: L('+12% valeur du butin', '+12% loot value'), cost: 25, b: { val: .12 } },
  { id: 'pirate', n: L('Bandana pirate', 'Pirate bandana'), e: '🏴‍☠️', d: L('+20% chance d\'objet rare', '+20% rare item chance'), cost: 35, b: { luck: .2 } },
  { id: 'tophat', n: L('Haut-de-forme', 'Top hat'), e: '🎩', d: L('+30% gains des promos', '+30% deal earnings'), cost: 45, b: { deal: .3 } },
  { id: 'ninja', n: L('Masque de ninja', 'Ninja mask'), e: '🥷', d: L('-15% détection', '-15% detection'), cost: 60, b: { stealth: .15 } },
  { id: 'crown', n: L('Couronne du Roi Loup', 'Wolf King\'s crown'), e: '👑', d: L('+10% valeur, vitesse, chance et discrétion', '+10% value, speed, luck and stealth'), cost: 150, b: { val: .1, speed: .05, luck: .1, stealth: .08 } },
  { id: 'goldtoque', n: L('Toque d\'or', 'Golden toque'), e: '🏆', d: L('+20% valeur du butin et des recettes', '+20% loot and recipe value'), cost: -1, lock: L('Livre des recettes à 75 %', 'Recipe Book at 75%'), b: { val: .2 } },
];
const POWERS = [
  { id: 'dash', n: L('Ruée', 'Dash'), e: '⚡', d: L('Fonce et traverse les chiens sans te faire prendre', 'Rush through the dogs without getting caught'), cost: 0, key: 'Espace', cd: 3 },
  { id: 'lure', n: L('Leurre saucisse', 'Sausage lure'), e: '🌭', d: L('Lance une saucisse : les chiens proches courent la manger', 'Throw a sausage: nearby dogs run to eat it'), cost: 5, key: 'E', cd: 14 },
  { id: 'flair', n: L('Flair', 'Sniff'), e: '👃', d: L('Révèle les objets épiques et légendaires sur la carte (12 s)', 'Reveals epic and legendary items on the map (12 s)'), cost: 10, key: 'F', cd: 30 },
  { id: 'shadow', n: L('Ombre', 'Shadow'), e: '👻', d: L('Deviens invisible pendant 4 secondes', 'Become invisible for 4 seconds'), cost: 18, key: 'R', cd: 22 },
];
const QUEST_TYPES = [
  { id: 'collect', e: '🍎', t: n => L(`Ramasse ${n} aliments`, `Pick up ${n} foods`), n: [15, 30, 50], k: 'pick' },
  { id: 'rare', e: '💎', t: n => L(`Trouve ${n} objets rares ou mieux`, `Find ${n} rare or better items`), n: [3, 6, 10], k: 'pickRare' },
  { id: 'deposit', e: '🏠', t: n => L(`Vends ${n} 🪙 de butin à la tanière`, `Sell ${n} 🪙 of loot at the den`), n: [120, 400, 1200], k: 'depositValue' },
  { id: 'deal', e: '📢', t: n => L(`Rafle ${n} bonne${n > 1 ? 's' : ''} affaire${n > 1 ? 's' : ''}`, `Grab ${n} great deal${n > 1 ? 's' : ''}`), n: [1, 2, 3], k: 'deal' },
  { id: 'escape', e: '🐕', t: n => L(`Échappe ${n} fois aux chiens`, `Escape the dogs ${n} times`), n: [2, 4, 6], k: 'escape' },
  { id: 'wood', e: '🪵', t: n => L(`Récolte ${n} bois`, `Gather ${n} wood`), n: [8, 20, 40], k: 'wood' },
  { id: 'stone', e: '🪨', t: n => L(`Récolte ${n} pierres`, `Gather ${n} stone`), n: [5, 14, 30], k: 'stone' },
  { id: 'dash', e: '⚡', t: n => L(`Utilise ${n} ruées`, `Use ${n} dashes`), n: [5, 10, 20], k: 'dash' },
  { id: 'harvest', e: '🌾', t: n => L(`Récolte ${n} parcelles de blé`, `Harvest ${n} wheat plots`), n: [6, 15, 30], k: 'harvest', farm: true },
  { id: 'water', e: '💧', t: n => L(`Arrose ${n} fois tes cultures`, `Water your crops ${n} times`), n: [10, 25, 50], k: 'water', farm: true },
  { id: 'craft', e: '🍞', t: n => L(`Prépare ${n} recettes dans tes ateliers`, `Cook ${n} recipes in your workshops`), n: [3, 10, 25], k: 'craft', farm: true, req: () => S.works.moulin },
  { id: 'resto', e: '🍽️', t: n => L(`Sers ${n} clients au restaurant`, `Serve ${n} customers at the restaurant`), n: [5, 15, 40], k: 'restoSold', farm: true, req: () => S.works.restaurant },
  { id: 'region', e: '🗺️', t: n => L(`Récolte ${n} fois dans tes champs régionaux`, `Harvest ${n} times in your regional fields`), n: [4, 10, 20], k: 'regionHarvest', farm: true, req: () => S.den >= 3 },
  { id: 'chest', e: '🧰', t: n => L(`Ouvre ${n} coffre${n > 1 ? 's' : ''} rare${n > 1 ? 's' : ''}`, `Open ${n} rare chest${n > 1 ? 's' : ''}`), n: [1, 2, 3], k: 'chest' },
];
const ACH = [
  { id: 'first', e: '🍎', n: L('Premier larcin', 'First heist'), d: L('Ramasse ton premier aliment', 'Pick up your first food'), k: 'pick', g: 1, b: 2 },
  { id: 'p100', e: '😋', n: L('Petit creux', 'Peckish'), d: L('Ramasse 100 aliments', 'Pick up 100 foods'), k: 'pick', g: 100, b: 5 },
  { id: 'p1000', e: '🤤', n: L('Gros appétit', 'Big appetite'), d: L('Ramasse 1 000 aliments', 'Pick up 1,000 foods'), k: 'pick', g: 1000, b: 15 },
  { id: 'p5000', e: '🐺', n: L('Estomac sans fond', 'Bottomless stomach'), d: L('Ramasse 5 000 aliments', 'Pick up 5,000 foods'), k: 'pick', g: 5000, b: 40 },
  { id: 'r10', e: '🔎', n: L('Œil de lynx', 'Lynx eye'), d: L('Trouve 10 objets rares ou mieux', 'Find 10 rare or better items'), k: 'pickRare', g: 10, b: 5 },
  { id: 'r100', e: '💎', n: L('Fin connaisseur', 'Connoisseur'), d: L('Trouve 100 objets rares ou mieux', 'Find 100 rare or better items'), k: 'pickRare', g: 100, b: 15 },
  { id: 'l1', e: '✨', n: L('Trésor de légende', 'Legendary treasure'), d: L('Trouve un objet légendaire', 'Find a legendary item'), k: 'legend', g: 1, b: 8 },
  { id: 'l10', e: '🌟', n: L('Gourmet légendaire', 'Legendary gourmet'), d: L('Trouve 10 objets légendaires', 'Find 10 legendary items'), k: 'legend', g: 10, b: 25 },
  { id: 'd1', e: '📢', n: L('Chasseur de promos', 'Deal hunter'), d: L('Rafle ta première bonne affaire', 'Grab your first great deal'), k: 'deal', g: 1, b: 3 },
  { id: 'd10', e: '🛍️', n: L('Roi des soldes', 'Sale king'), d: L('Rafle 10 bonnes affaires', 'Grab 10 great deals'), k: 'deal', g: 10, b: 10 },
  { id: 'd50', e: '🤑', n: L('Requin des bonnes affaires', 'Deal shark'), d: L('Rafle 50 bonnes affaires', 'Grab 50 great deals'), k: 'deal', g: 50, b: 30 },
  { id: 'e5', e: '💨', n: L('Insaisissable', 'Uncatchable'), d: L('Échappe 5 fois aux chiens', 'Escape the dogs 5 times'), k: 'escape', g: 5, b: 5 },
  { id: 'e50', e: '🥷', n: L('Fantôme du village', 'Village ghost'), d: L('Échappe 50 fois aux chiens', 'Escape the dogs 50 times'), k: 'escape', g: 50, b: 20 },
  { id: 'c1', e: '🙈', n: L('Pris la patte dans le sac', 'Caught red-pawed'), d: L('Te faire attraper par un chien', 'Get caught by a dog'), k: 'caught', g: 1, b: 1 },
  { id: 't3', e: '🏠', n: L('Petit chez-soi', 'Home sweet home'), d: L('Tanière niveau 3', 'Den level 3'), k: 'den', g: 3, b: 5 },
  { id: 't6', e: '🏡', n: L('Belle demeure', 'Fine residence'), d: L('Tanière niveau 6', 'Den level 6'), k: 'den', g: 6, b: 15 },
  { id: 't10', e: '🏰', n: L('Palais du gourmand', 'Gourmet palace'), d: L('Tanière niveau 10', 'Den level 10'), k: 'den', g: 10, b: 50 },
  { id: 'col20', e: '📖', n: L('Collectionneur', 'Collector'), d: L('Découvre 20 objets', 'Discover 20 items'), k: 'disc', g: 20, b: 10 },
  { id: 'colall', e: '📚', n: L('Encyclopédie gourmande', 'Gourmet encyclopedia'), d: L(`Découvre les ${ITEM_KEYS.length} objets`, `Discover all ${ITEM_KEYS.length} items`), k: 'disc', g: ITEM_KEYS.length, b: 60 },
  { id: 'rich', e: '🪙', n: L('Bas de laine', 'Nest egg'), d: L('Gagne 10 000 pièces au total', 'Earn 10,000 coins in total'), k: 'coinsEarned', g: 10000, b: 15 },
  { id: 'rich2', e: '💰', n: L('Magot du siècle', 'Hoard of the century'), d: L('Gagne 250 000 pièces au total', 'Earn 250,000 coins in total'), k: 'coinsEarned', g: 250000, b: 40 },
  { id: 'streak7', e: '📅', n: L('Fidèle au poste', 'Always on duty'), d: L('7 jours de connexion d\'affilée', 'Log in 7 days in a row'), k: 'streak', g: 7, b: 20 },
  { id: 'q10', e: '📜', n: L('Toujours partant', 'Always up for it'), d: L('Termine 10 quêtes', 'Complete 10 quests'), k: 'quests', g: 10, b: 10 },
  { id: 'q50', e: '🎖️', n: L('Héros du quotidien', 'Everyday hero'), d: L('Termine 50 quêtes', 'Complete 50 quests'), k: 'quests', g: 50, b: 30 },
  { id: 'lv10', e: '⭐', n: L('Loup expérimenté', 'Seasoned wolf'), d: L('Atteins le niveau 10', 'Reach level 10'), k: 'lvl', g: 10, b: 10 },
  { id: 'lv30', e: '🌠', n: L('Loup légendaire', 'Legendary wolf'), d: L('Atteins le niveau 30', 'Reach level 30'), k: 'lvl', g: 30, b: 30 },
  { id: 't15', e: '🏯', n: L('Empire du loup', 'Wolf empire'), d: L(`Tanière niveau ${DEN_MAX}`, `Den level ${DEN_MAX}`), k: 'den', g: DEN_MAX, b: 100 },
  { id: 'h1', e: '🌾', n: L('Premier épi', 'First ear'), d: L('Récolte ta première parcelle de blé', 'Harvest your first wheat plot'), k: 'harvest', g: 1, b: 2 },
  { id: 'h100', e: '🧑‍🌾', n: L('Fermier du dimanche', 'Weekend farmer'), d: L('Récolte 100 parcelles', 'Harvest 100 plots'), k: 'harvest', g: 100, b: 10 },
  { id: 'h1000', e: '🚜', n: L('Roi de la moisson', 'Harvest king'), d: L('Récolte 1 000 parcelles', 'Harvest 1,000 plots'), k: 'harvest', g: 1000, b: 40 },
  { id: 'cr10', e: '🍞', n: L('Mitron', 'Baker\'s boy'), d: L('Prépare 10 recettes', 'Cook 10 recipes'), k: 'craft', g: 10, b: 5 },
  { id: 'cr100', e: '👨‍🍳', n: L('Cuisinier', 'Cook'), d: L('Prépare 100 recettes', 'Cook 100 recipes'), k: 'craft', g: 100, b: 15 },
  { id: 'cr1000', e: '🍽️', n: L('Chef étoilé', 'Star chef'), d: L('Prépare 1 000 recettes', 'Cook 1,000 recipes'), k: 'craft', g: 1000, b: 50 },
  { id: 'sec1', e: '🧪', n: L('Apprenti alchimiste', 'Apprentice alchemist'), d: L('Découvre une recette secrète', 'Discover a secret recipe'), k: 'secret', g: 1, b: 10 },
  { id: 'sec8', e: '📜', n: L('Gardien des secrets', 'Keeper of secrets'), d: L('Prépare les 9 recettes secrètes', 'Cook all 9 secret recipes'), k: 'secretBook', g: 9, b: 60 },
  { id: 'crop10', e: '🌱', n: L('Jardinier des royaumes', 'Gardener of the realms'), d: L('Récolte 10 cultures différentes', 'Harvest 10 different crops'), k: 'cropTypes', g: 10, b: 10 },
  { id: 'cropall', e: '🌿', n: L('Botaniste du roi', 'Royal botanist'), d: L('Récolte les 29 cultures', 'Harvest all 29 crops'), k: 'cropTypes', g: 29, b: 50 },
  { id: 'rh100', e: '🗺️', n: L('Fermier sans frontières', 'Farmer without borders'), d: L('Récolte 100 fois dans les champs régionaux', 'Harvest 100 times in regional fields'), k: 'regionHarvest', g: 100, b: 15 },
  { id: 'leg1', e: '👑', n: L('Chef légendaire', 'Legendary chef'), d: L('Prépare une recette légendaire', 'Cook a legendary recipe'), k: 'legendCraft', g: 1, b: 25 },
  { id: 'leg5', e: '🏆', n: L('Légende des fourneaux', 'Legend of the stove'), d: L('Inscris les 5 recettes légendaires au Livre', 'Write all 5 legendary recipes in the Book'), k: 'legendBook', g: 5, b: 100 },
  { id: 'bk50', e: '📕', n: L('Livre à moitié plein', 'Book half full'), d: L('Livre des recettes à 50 %', 'Recipe Book at 50%'), k: 'bookpct', g: 50, b: 20 },
  { id: 'bk100', e: '📚', n: L('Grand Chef du Royaume', 'Grand Chef of the Realm'), d: L('Livre des recettes à 100 %', 'Recipe Book at 100%'), k: 'bookpct', g: 100, b: 100 },
  { id: 'rs100', e: '🧾', n: L('Salle comble', 'Full house'), d: L('Sers 100 clients au restaurant', 'Serve 100 customers at the restaurant'), k: 'restoSold', g: 100, b: 15 },
  { id: 'ch10', e: '🧰', n: L('Chasseur de trésors', 'Treasure hunter'), d: L('Ouvre 10 coffres rares', 'Open 10 rare chests'), k: 'chest', g: 10, b: 10 },
  { id: 'lr5', e: '🌟', n: L('Ressources de légende', 'Legendary resources'), d: L('Obtiens 5 ressources légendaires', 'Get 5 legendary resources'), k: 'legres', g: 5, b: 15 },
  { id: 'deco1', e: '🏛️', n: L('Décorateur', 'Decorator'), d: L('Installe ta première décoration', 'Place your first decoration'), k: 'decoN', g: 1, b: 5 },
  { id: 'deco8', e: '🏰', n: L('Mécène du royaume', 'Patron of the realm'), d: L('Installe les 8 décorations de la boutique', 'Place all 8 shop decorations'), k: 'decoN', g: 8, b: 50 },
  { id: 'gift10', e: '🎁', n: L('Gâté par le royaume', 'Spoiled by the realm'), d: L('Ouvre 10 cadeaux de session', 'Open 10 session gifts'), k: 'gift', g: 10, b: 10 },
  { id: 'cal30', e: '📅', n: L('Loup fidèle', 'Loyal wolf'), d: L('Atteins le jour 30 du calendrier', 'Reach day 30 of the calendar'), k: 'streak', g: 30, b: 40 },
  { id: 'helpall', e: '🐾', n: L('Arche du loup', 'Wolf\'s ark'), d: L('Recrute les 8 assistants animaux', 'Recruit all 8 animal helpers'), k: 'helperTypes', g: 8, b: 30 },
];
const DAILY_EVENTS = [
  { n: L('Grand Marché du Dimanche', 'Big Sunday Market'), d: L('Expérience x2', 'Double experience'), xp: 2 },
  { n: L('Lundi des Promos', 'Deals Monday'), d: L('Bonnes affaires bien plus fréquentes', 'Great deals much more often'), deal: .55 },
  { n: L('Mardi Fromager', 'Cheese Tuesday'), d: L('Fromages partout et +20% de valeur', 'Cheese everywhere and +20% value'), cheese: true },
  { n: L('Mercredi Doré', 'Golden Wednesday'), d: L('Chance d\'objet légendaire x2', 'Double legendary item chance'), leg: 2 },
  { n: L('Jeudi Dodo', 'Sleepy Thursday'), d: L('Les chiens sont somnolents (lents et distraits)', 'Dogs are drowsy (slow and distracted)'), sleep: true },
  { n: L('Vendredi Festin', 'Feast Friday'), d: L('+25% de pièces sur tout le butin', '+25% coins on all loot'), coin: .25 },
  { n: L('Samedi des Os', 'Bone Saturday'), d: L('Os dorés des quêtes x2', 'Double golden bones from quests'), bones: 2 },
];
const EV = DAILY_EVENTS[new Date().getDay()];

/* ================= Ferme, cuisine & recettes ================= */
const ING = {
  wheat: { n: L('Blé', 'Wheat'), e: '🌾', v: 2, r: 0 },
  goldwheat: { n: L('Blé d\'or', 'Golden wheat'), e: '🌟', v: 300, r: 3, leg: true },
  prism: { n: L('Éclat de prisme', 'Prism shard'), e: '🔷', v: 350, r: 3, leg: true },
  phoenix: { n: L('Plume de phénix', 'Phoenix feather'), e: '🪶', v: 500, r: 3, leg: true },
  berries: { n: L('Baies sauvages', 'Wild berries'), e: '🫐', v: 8, r: 0 },
  peaksalt: { n: L('Sel des cimes', 'Summit salt'), e: '🧂', v: 10, r: 0 },
  thunderberry: { n: L('Baie-tonnerre', 'Thunderberry'), e: '⛈️', v: 40, r: 2 },
  swampherb: { n: L('Herbe des marais', 'Marsh herb'), e: '🌿', v: 12, r: 0 },
  ghostmist: { n: L('Brume fantôme', 'Ghost mist'), e: '🌫️', v: 45, r: 2 },
  glowspore: { n: L('Spore lumineuse', 'Glowing spore'), e: '🔮', v: 16, r: 1 },
  moonflower: { n: L('Fleur de lune', 'Moon flower'), e: '🌙', v: 55, r: 2 },
  icefruit: { n: L('Glaçon sucré', 'Sweet icicle'), e: '🧊', v: 18, r: 1 },
  snowflake: { n: L('Flocon éternel', 'Eternal snowflake'), e: '❄️', v: 60, r: 2 },
  lavapepper: { n: L('Piment infernal', 'Infernal pepper'), e: '🌶️', v: 20, r: 1 },
  ember: { n: L('Braise éternelle', 'Eternal ember'), e: '🔥', v: 65, r: 2 },
  barley: { n: L('Orge', 'Barley'), e: '🍚', v: 3, r: 0 }, rye: { n: L('Seigle', 'Rye'), e: '🎋', v: 3, r: 0 },
  edelweiss: { n: L('Edelweiss', 'Edelweiss'), e: '🏵️', v: 14, r: 1 }, mint: { n: L('Menthe', 'Mint'), e: '🍃', v: 7, r: 0 }, potato: { n: L('Pomme de terre', 'Potato'), e: '🥔', v: 6, r: 0 },
  lemon: { n: L('Citron', 'Lemon'), e: '🍋', v: 8, r: 0 }, seaweed: { n: L('Algues', 'Seaweed'), e: '🥬', v: 7, r: 0 }, seaspice: { n: L('Épices marines', 'Sea spices'), e: '🐚', v: 18, r: 1 }, cocoa: { n: L('Cacao', 'Cocoa'), e: '🫘', v: 14, r: 1 },
  blackberry: { n: L('Baie noire', 'Blackberry'), e: '🫒', v: 12, r: 0 }, marshflower: { n: L('Fleur de marais', 'Marsh flower'), e: '🌸', v: 16, r: 1 }, oddroot: { n: L('Racine étrange', 'Odd root'), e: '🧄', v: 22, r: 1 },
  royalgrape: { n: L('Raisin royal', 'Royal grapes'), e: '🍇', v: 20, r: 1 }, truffle: { n: L('Truffe', 'Truffle'), e: '🌰', v: 38, r: 2 }, nobleherb: { n: L('Herbes nobles', 'Noble herbs'), e: '☘️', v: 18, r: 1 },
  sugarcrystal: { n: L('Cristal sucré', 'Sugar crystal'), e: '💎', v: 32, r: 2 },
  sunflower: { n: L('Graines de tournesol', 'Sunflower seeds'), e: '🌻', v: 12, r: 0 }, pumpkin: { n: L('Citrouille', 'Pumpkin'), e: '🎃', v: 22, r: 1 },
  polarberry: { n: L('Baie polaire', 'Polar berry'), e: '💠', v: 28, r: 1 }, frostflower: { n: L('Fleur de givre', 'Frost flower'), e: '💮', v: 34, r: 2 },
  firetomato: { n: L('Tomate de feu', 'Fire tomato'), e: '🍅', v: 26, r: 1 }, rareseed: { n: L('Graine rare', 'Rare seed'), e: '🔆', v: 60, r: 1 }, epicseed: { n: L('Graine épique', 'Epic seed'), e: '💠', v: 300, r: 2 }, legseed: { n: L('Graine légendaire', 'Legendary seed'), e: '🌟', v: 1500, r: 3 }, mythseed: { n: L('Graine exceptionnelle', 'Exceptional seed'), e: '🌠', v: 6000, r: 3 },
  goldberry: { n: L('Fraise d\'or', 'Golden strawberry'), e: '🍓', v: 55, r: 2 }, sugarflower: { n: L('Fleur de sucre', 'Sugar flower'), e: '🌸', v: 62, r: 2 },
  dates: { n: L('Dattes', 'Dates'), e: '🌰', v: 60, r: 2 }, saffron: { n: L('Safran', 'Saffron'), e: '🏵️', v: 75, r: 2 },
  cloudcotton: { n: L('Coton des nuages', 'Cloud cotton'), e: '☁️', v: 80, r: 2 }, skyberry: { n: L('Baie céleste', 'Sky berry'), e: '💠', v: 90, r: 2 },
  kingtruffle: { n: L('Truffe royale', 'Royal truffle'), e: '🌰', v: 110, r: 2 }, goldgrape: { n: L('Raisin d\'or', 'Golden grapes'), e: '🍇', v: 100, r: 2 }, volcspice: { n: L('Épice volcanique', 'Volcanic spice'), e: '♨️', v: 42, r: 2 },
  matcha: { n: L('Thé matcha', 'Matcha tea'), e: '🫛', v: 22, r: 1 }, lavender: { n: L('Lavande', 'Lavender'), e: '🪻', v: 34, r: 1 }, bambooshoot: { n: L('Pousse de bambou', 'Bamboo shoot'), e: '🎍', v: 48, r: 2 },
  lotus: { n: L('Lotus', 'Lotus'), e: '🪴', v: 56, r: 2 }, cranberry: { n: L('Airelle', 'Cranberry'), e: '🔴', v: 62, r: 2 },
  tulip: { n: L('Tulipe', 'Tulip'), e: '🌷', v: 68, r: 2 }, pineappleplant: { n: L('Ananas', 'Pineapple'), e: '🟡', v: 74, r: 2 }, sorghum: { n: L('Sorgho', 'Sorghum'), e: '🟤', v: 80, r: 2 },
  cacao: { n: L('Cacao', 'Cocoa'), e: '🔶', v: 87, r: 2 }, cloudberry: { n: L('Mûre arctique', 'Cloudberry'), e: '🟠', v: 95, r: 2 },
};
// cultures : zi = territoire d'origine (champ régional), t = durée d'un stade après arrosage
const CROPS = [
  { id: 'wheat', n: L('Blé', 'Wheat'), e: '🌾', zi: 2, home: true, t: 45, out: 'wheat', g: 'grain', col: '#e8b33a' },
  { id: 'barley', n: L('Orge', 'Barley'), e: '🍚', zi: 2, t: 50, out: 'barley', g: 'grain', col: '#d9c27a' },
  { id: 'rye', n: L('Seigle', 'Rye'), e: '🎋', zi: 2, t: 55, out: 'rye', g: 'grain', col: '#b8a05a' },
  { id: 'berrybush', n: L('Baies', 'Berries'), e: '🫐', zi: 3, t: 60, out: 'berries' },
  { id: 'mushcrop', n: L('Champignons', 'Mushrooms'), e: '🍄', zi: 3, t: 60, out: 'mushroom' },
  { id: 'honeyflower', n: L('Fleurs à miel', 'Honey flowers'), e: '💐', zi: 3, t: 75, out: 'honey' },
  { id: 'edelweiss', n: L('Edelweiss', 'Edelweiss'), e: '🏵️', zi: 7, t: 80, out: 'edelweiss' },
  { id: 'mint', n: L('Menthe', 'Mint'), e: '🍃', zi: 7, t: 60, out: 'mint' },
  { id: 'potato', n: L('Pomme de terre', 'Potato'), e: '🥔', zi: 7, t: 70, out: 'potato' },
  { id: 'lemon', n: L('Citron', 'Lemon'), e: '🍋', zi: 4, t: 70, out: 'lemon' },
  { id: 'seaweed', n: L('Algues', 'Seaweed'), e: '🥬', zi: 4, t: 60, out: 'seaweed' },
  { id: 'seaspice', n: L('Épices marines', 'Sea spices'), e: '🐚', zi: 4, t: 90, out: 'seaspice' },
  { id: 'cocoa', n: L('Cacao', 'Cocoa'), e: '🫘', zi: 4, t: 100, out: 'cocoa' },
  { id: 'blackberry', n: L('Baie noire', 'Blackberry'), e: '🫒', zi: 8, t: 75, out: 'blackberry' },
  { id: 'marshflower', n: L('Fleur de marais', 'Marsh flower'), e: '🌸', zi: 8, t: 85, out: 'marshflower' },
  { id: 'oddroot', n: L('Racine étrange', 'Odd root'), e: '🧄', zi: 8, t: 95, out: 'oddroot' },
  { id: 'royalgrape', n: L('Raisin royal', 'Royal grapes'), e: '🍇', zi: 5, t: 90, out: 'royalgrape' },
  { id: 'truffle', n: L('Truffe', 'Truffle'), e: '🌰', zi: 5, t: 120, out: 'truffle' },
  { id: 'nobleherb', n: L('Herbes nobles', 'Noble herbs'), e: '☘️', zi: 5, t: 80, out: 'nobleherb' },
  { id: 'sugarcrystal', n: L('Cristal sucré', 'Sugar crystal'), e: '💎', zi: 9, t: 110, out: 'sugarcrystal' },
  { id: 'glowcrop', n: L('Champignon lumineux', 'Glowing mushroom'), e: '🔮', zi: 9, t: 100, out: 'glowspore' },
  { id: 'corncrop', n: L('Maïs', 'Corn'), e: '🌽', zi: 6, t: 70, out: 'corn', g: 'grain', col: '#f2c94c' },
  { id: 'sunflower', n: L('Tournesol', 'Sunflower'), e: '🌻', zi: 6, t: 80, out: 'sunflower' },
  { id: 'pumpkin', n: L('Citrouille', 'Pumpkin'), e: '🎃', zi: 6, t: 100, out: 'pumpkin' },
  { id: 'polarberry', n: L('Baie polaire', 'Polar berry'), e: '💠', zi: 10, t: 110, out: 'polarberry' },
  { id: 'frostflower', n: L('Fleur de givre', 'Frost flower'), e: '💮', zi: 10, t: 120, out: 'frostflower' },
  { id: 'hellpepper', n: L('Piment infernal', 'Infernal pepper'), e: '🌶️', zi: 11, t: 110, out: 'lavapepper' },
  { id: 'firetomato', n: L('Tomate de feu', 'Fire tomato'), e: '🍅', zi: 11, t: 100, out: 'firetomato' },
  // ---- cultures des territoires du sud (déc. 2026) : précieuses, longues à pousser ----
  { id: 'goldberry', n: L('Fraise d\'or', 'Golden strawberry'), e: '🍓', zi: 12, t: 115, out: 'goldberry', art: 'berrybush' },
  { id: 'sugarflower', n: L('Fleur de sucre', 'Sugar flower'), e: '🌸', zi: 12, t: 125, out: 'sugarflower', art: 'honeyflower' },
  { id: 'dates', n: L('Dattier', 'Date palm'), e: '🌰', zi: 13, t: 120, out: 'dates', art: 'cocoa' },
  { id: 'saffron', n: L('Safran', 'Saffron'), e: '🏵️', zi: 13, t: 135, out: 'saffron', art: 'marshflower' },
  { id: 'cloudcotton', n: L('Coton des nuages', 'Cloud cotton'), e: '☁️', zi: 14, t: 130, out: 'cloudcotton', art: 'edelweiss' },
  { id: 'skyberry', n: L('Baie céleste', 'Sky berry'), e: '💠', zi: 14, t: 140, out: 'skyberry', art: 'polarberry' },
  { id: 'kingtruffle', n: L('Truffe royale', 'Royal truffle'), e: '🌰', zi: 15, t: 150, out: 'kingtruffle', art: 'truffle' },
  { id: 'goldgrape', n: L('Raisin d\'or', 'Golden grapes'), e: '🍇', zi: 15, t: 145, out: 'goldgrape', art: 'royalgrape' },
  { id: 'volcspice', n: L('Épice volcanique', 'Volcanic spice'), e: '♨️', zi: 11, t: 130, out: 'volcspice' },
  // ---- cultures des territoires nature
  { id: 'matcha', n: L('Thé matcha', 'Matcha tea'), e: '🫛', zi: 16, t: 85, out: 'matcha' },
  { id: 'lavender', n: L('Lavande', 'Lavender'), e: '🪻', zi: 17, t: 105, out: 'lavender' },
  { id: 'bambooshoot', n: L('Pousse de bambou', 'Bamboo shoot'), e: '🎍', zi: 18, t: 150, out: 'bambooshoot' },
  { id: 'lotus', n: L('Lotus', 'Lotus'), e: '🪴', zi: 19, t: 155, out: 'lotus' },
  { id: 'cranberry', n: L('Airelle', 'Cranberry'), e: '🔴', zi: 20, t: 160, out: 'cranberry' },
  { id: 'tulip', n: L('Tulipe', 'Tulip'), e: '🌷', zi: 21, t: 165, out: 'tulip' },
  { id: 'pineappleplant', n: L('Ananas', 'Pineapple'), e: '🟡', zi: 22, t: 170, out: 'pineappleplant' },
  { id: 'sorghum', n: L('Sorgho', 'Sorghum'), e: '🟤', zi: 23, t: 175, out: 'sorghum' },
  { id: 'cacao', n: L('Cacao', 'Cocoa'), e: '🔶', zi: 24, t: 180, out: 'cacao' },
  { id: 'cloudberry', n: L('Mûre arctique', 'Cloudberry'), e: '🟠', zi: 25, t: 185, out: 'cloudberry' },
];
const CMAP = Object.fromEntries(CROPS.map(c => [c.id, c]));
// champ régional de chaque territoire (coin haut-gauche)
const FIELD_POS = { 12: [80, 4440], 13: [1080, 4250], 14: [2160, 4250], 15: [2960, 4250], 2: [880, 560], 3: [880, 2380], 4: [2700, 1530], 5: [3050, 560], 6: [2300, 2380], 7: [70, 2780], 8: [790, 2780], 9: [1480, 2780], 10: [2200, 2780], 11: [2930, 2780],
  16: [-560, 1560], 17: [-560, 2440], 18: [-560, 620], 19: [-560, 3380], 20: [-560, 4230],
  21: [200, -262], 22: [1180, -262], 23: [2200, -262], 24: [-1300, -262], 25: [2680, -262] };
const FIELD_N = 6, FIELD_FREE = 3;
const FIELDS = Object.entries(FIELD_POS).map(([zi, [x, y]]) => ({ zi: +zi, rect: { x, y, w: 340, h: 180 }, well: { x: x + 276, y: y + 52, w: 50, h: 38, kind: 'well' } }));
// petits potagers répartis sur toute la carte (2 parcelles, gratuits), générés avec le monde
const PATCHES = [], PATCH_N = 2, PATCH_PER_ZONE = 2;
const patchPlotRect = (f, i) => ({ x: f.rect.x + 12 + i * 86, y: f.rect.y + 34, w: 72, h: 58 });
const fPlotRect = (f, i) => ({ x: f.rect.x + 14 + (i % 3) * 84, y: f.rect.y + 36 + Math.floor(i / 3) * 70, w: 72, h: 58 });
const LEG_RES = ['goldwheat', 'prism', 'phoenix'];
// aliments du monde gardés comme ingrédients (une fois le moulin construit)
const FOOD_ING = ['egg', 'honey', 'milk', 'cheese', 'strawberry', 'cherries', 'corn', 'steak', 'mushroom', 'fish'];
const FOOD_KEEP = [...FOOD_ING, 'trout'];   // gardés au dépôt, mais jamais proposés ailleurs (marchand, hibou, cadeaux)
const BUILDINGS = [
  { id: 'moulin', n: L('Moulin', 'Mill'), e: '🌀', den: 1, c: 160, w: 6, s: 0, wall: '#e6dac2', roof: '#94503a' },
  { id: 'boulangerie', n: L('Boulangerie', 'Bakery'), e: '🥖', den: 2, c: 600, w: 14, s: 10, wall: '#e8d6ba', roof: '#a6623f' },
  { id: 'patisserie', n: L('Pâtisserie', 'Pastry shop'), e: '🧁', den: 3, c: 1800, w: 28, s: 35, wall: '#efe0dc', roof: '#a8667a' },
  { id: 'cuisine', n: L('Cuisine', 'Kitchen'), e: '🍳', den: 4, c: 4500, w: 50, s: 70, wall: '#e2d2b6', roof: '#4f6f8a' },
  { id: 'restaurant', n: L('Restaurant', 'Restaurant'), e: '🍽️', den: 5, c: 9000, w: 90, s: 140, wall: '#eadcc2', roof: '#9a4a3c' },
  { id: 'atelier', n: L('Atelier légendaire', 'Legendary workshop'), e: '🔮', den: 6, c: 20000, w: 130, s: 260, wall: '#dcd6e2', roof: '#5f5a86' },
];
const BMAP = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));
const workRect = i => ({ x: 40 + i * 100, y: 1012, w: 86, h: 66 });
const RECIPES = [
  // ---- communes
  { id: 'farine', n: L('Farine', 'Flour'), e: '🥣', b: 'moulin', in: { wheat: 3 }, t: 20, v: 15, tier: 0 },
  { id: 'pain', n: L('Pain', 'Bread'), e: '🍞', b: 'boulangerie', in: { farine: 2 }, t: 40, v: 45, tier: 0 },
  { id: 'sandwich', n: L('Sandwich', 'Sandwich'), e: '🥪', b: 'cuisine', in: { pain: 1 }, t: 45, v: 80, tier: 0 },
  { id: 'biscuits', n: L('Biscuits', 'Cookies'), e: '🍪', b: 'patisserie', in: { farine: 1, honey: 1 }, t: 50, v: 95, tier: 0 },
  { id: 'gateau', n: L('Gâteau', 'Cake'), e: '🍰', b: 'patisserie', in: { farine: 2, egg: 2 }, t: 80, v: 110, tier: 0 },
  { id: 'galette', n: L('Galette d\'orge', 'Barley flatbread'), e: '🫓', b: 'boulangerie', in: { barley: 3 }, t: 45, v: 55, tier: 0 },
  { id: 'painseigle', n: L('Pain de seigle', 'Rye bread'), e: '🥖', b: 'boulangerie', in: { rye: 2, farine: 1 }, t: 50, v: 75, tier: 0 },
  { id: 'confiture', n: L('Confiture de baies', 'Berry jam'), e: '🥫', b: 'patisserie', in: { berries: 3 }, t: 45, v: 50, tier: 0 },
  { id: 'popcorn', n: L('Pop-corn', 'Popcorn'), e: '🍿', b: 'cuisine', in: { corn: 2 }, t: 30, v: 40, tier: 0 },
  { id: 'chocobar', n: L('Chocolat', 'Chocolate'), e: '🍫', b: 'patisserie', in: { cocoa: 2 }, t: 50, v: 60, tier: 0 },
  { id: 'huile', n: L('Huile de tournesol', 'Sunflower oil'), e: '🧴', b: 'moulin', in: { sunflower: 3 }, t: 40, v: 55, tier: 0 },
  { id: 'tisane', n: L('Tisane de menthe', 'Mint tea'), e: '🍵', b: 'cuisine', in: { mint: 2 }, t: 35, v: 40, tier: 0 },
  { id: 'limonade', n: L('Limonade', 'Lemonade'), e: '🥤', b: 'cuisine', in: { lemon: 2, honey: 1 }, t: 40, v: 75, tier: 0 },
  { id: 'frites', n: L('Frites', 'Fries'), e: '🍟', b: 'cuisine', in: { potato: 2, huile: 1 }, t: 50, v: 120, tier: 0 },
  { id: 'soupe', n: L('Soupe de citrouille', 'Pumpkin soup'), e: '🍲', b: 'cuisine', in: { pumpkin: 1, potato: 1 }, t: 70, v: 120, tier: 0 },
  // ---- rares (parchemins)
  { id: 'bretzel', n: L('Bretzel du Loup', 'Wolf\'s Pretzel'), e: '🥨', b: 'boulangerie', in: { farine: 2, egg: 1 }, t: 60, v: 125, tier: 1, cost: 400, den: 2 },
  { id: 'croissantdore', n: L('Croissant Doré', 'Golden Croissant'), e: '🥐', b: 'boulangerie', in: { farine: 2, milk: 1, honey: 1 }, t: 90, v: 190, tier: 1, cost: 900, den: 3 },
  { id: 'pizza', n: L('Pizza Fermière', 'Farmhouse Pizza'), e: '🍕', b: 'cuisine', in: { farine: 2, cheese: 1, corn: 1 }, t: 120, v: 230, tier: 1, cost: 1500, den: 4 },
  { id: 'burger', n: L('Burger du Berger', 'Shepherd\'s Burger'), e: '🍔', b: 'cuisine', in: { pain: 1, steak: 1, cheese: 1 }, t: 120, v: 280, tier: 1, cost: 2200, den: 4 },
  { id: 'tartebaies', n: L('Tarte aux Baies', 'Berry Tart'), e: '🥧', b: 'patisserie', in: { farine: 2, berries: 2 }, t: 100, v: 210, tier: 1, cost: 1800, den: 4 },
  { id: 'the', n: L('Thé des Cimes', 'Summit Tea'), e: '🫖', b: 'cuisine', in: { edelweiss: 1, mint: 1, honey: 1 }, t: 90, v: 230, tier: 1, cost: 2800, den: 5 },
  { id: 'donut', n: L('Donut Arc-en-ciel', 'Rainbow Donut'), e: '🍩', b: 'patisserie', in: { farine: 1, honey: 1, strawberry: 1, cherries: 1 }, t: 140, v: 320, tier: 1, cost: 3000, den: 5 },
  { id: 'sushiroll', n: L('Rouleau des Marées', 'Tide Roll'), e: '🍙', b: 'cuisine', in: { seaweed: 2, fish: 1, lemon: 1 }, t: 110, v: 260, tier: 1, cost: 2500, den: 6 },
  { id: 'chocochaud', n: L('Chocolat Chaud', 'Hot Chocolate'), e: '☕', b: 'patisserie', in: { chocobar: 1, milk: 1 }, t: 60, v: 160, tier: 1, cost: 1500, den: 6 },
  { id: 'muffin', n: L('Muffin à la Baie Noire', 'Blackberry Muffin'), e: '🧁', b: 'patisserie', in: { farine: 1, blackberry: 2, egg: 1 }, t: 90, v: 240, tier: 1, cost: 3200, den: 7 },
  { id: 'risotto', n: L('Risotto à la Truffe', 'Truffle Risotto'), e: '🍛', b: 'cuisine', in: { truffle: 1, nobleherb: 1, barley: 2 }, t: 150, v: 430, tier: 1, cost: 6000, den: 8 },
  { id: 'sucette', n: L('Sucette de Cristal', 'Crystal Lollipop'), e: '🍭', b: 'patisserie', in: { sugarcrystal: 1, honey: 1 }, t: 120, v: 320, tier: 1, cost: 5000, den: 9 },
  { id: 'painmagique', n: L('Pain Magique', 'Magic Bread'), e: '🥯', b: 'boulangerie', in: { pain: 1, glowspore: 1 }, t: 180, v: 480, tier: 1, cost: 6000, den: 9 },
  { id: 'tartecitrouille', n: L('Tarte à la Citrouille', 'Pumpkin Pie'), e: '🎃', b: 'patisserie', in: { farine: 2, pumpkin: 1, egg: 1 }, t: 120, v: 280, tier: 1, cost: 4000, den: 10 },
  { id: 'sorbet', n: L('Sorbet Polaire', 'Polar Sorbet'), e: '🍧', b: 'patisserie', in: { polarberry: 2, frostflower: 1 }, t: 140, v: 440, tier: 1, cost: 8000, den: 11 },
  { id: 'fondue', n: L('Fondue du Volcan', 'Volcano Fondue'), e: '🫕', b: 'cuisine', in: { firetomato: 2, volcspice: 1, potato: 1 }, t: 160, v: 540, tier: 1, cost: 12000, den: 13 },
  { id: 'matchacake', n: L('Gâteau au Matcha', 'Matcha Cake'), e: '🍥', b: 'patisserie', in: { matcha: 2, farine: 1, egg: 1 }, t: 130, v: 500, tier: 1, cost: 10000, den: 12 },
  { id: 'lavicecream', n: L('Glace à la Lavande', 'Lavender Ice Cream'), e: '🍨', b: 'patisserie', in: { lavender: 2, milk: 1, honey: 1 }, t: 120, v: 620, tier: 1, cost: 18000, den: 16 },
  { id: 'bamboosoup', n: L('Soupe du Panda', 'Panda\'s Soup'), e: '🍜', b: 'cuisine', in: { bambooshoot: 2, mushroom: 1, nobleherb: 1 }, t: 170, v: 720, tier: 1, cost: 24000, den: 18 },
  { id: 'troutplate', n: L('Truite des Cascades', 'Trout of the Falls'), e: '🍱', b: 'cuisine', in: { trout: 1, lotus: 2, lemon: 1 }, t: 180, v: 820, tier: 1, cost: 32000, den: 20 },
  { id: 'autumntart', n: L('Tarte d\'Automne', 'Autumn Tart'), e: '🥘', b: 'patisserie', in: { farine: 2, cranberry: 2, egg: 1 }, t: 190, v: 950, tier: 1, cost: 40000, den: 21 },
  { id: 'tulipcake', n: L('Gâteau aux Tulipes', 'Tulip Cake'), e: '🥙', b: 'patisserie', in: { tulip: 2, farine: 2, milk: 1 }, t: 200, v: 1100, tier: 1, cost: 50000, den: 22 },
  { id: 'tropicalpie', n: L('Tarte Tropicale', 'Tropical Pie'), e: '🫔', b: 'patisserie', in: { pineappleplant: 2, farine: 2, lemon: 1 }, t: 210, v: 1250, tier: 1, cost: 62000, den: 23 },
  { id: 'savannastew', n: L('Ragoût de la Savane', 'Savanna Stew'), e: '🍢', b: 'cuisine', in: { sorghum: 2, steak: 1, potato: 1 }, t: 220, v: 1400, tier: 1, cost: 75000, den: 24 },
  { id: 'junglesmoothie', n: L('Smoothie de la Jungle', 'Jungle Smoothie'), e: '🧃', b: 'cuisine', in: { cacao: 2, milk: 1, mint: 1 }, t: 230, v: 1550, tier: 1, cost: 90000, den: 25 },
  { id: 'fjordsoup', n: L('Soupe du Fjord', 'Fjord Soup'), e: '🍝', b: 'cuisine', in: { cloudberry: 2, fish: 1, potato: 1 }, t: 240, v: 1750, tier: 1, cost: 110000, den: 26 },
  // ---- secrètes (chaudron ou parchemin trouvé en explorant)
  { id: 'painarc', n: L('Pain Arc-en-ciel', 'Rainbow Bread'), e: '🌈', in: { pain: 1, prism: 1, strawberry: 1 }, t: 240, v: 1000, zone: 6, hint: L('Un pain qui a capturé toutes les couleurs du ciel… et une touche de fruit rouge.', 'A bread that captured every color of the sky… with a touch of red fruit.') },
  { id: 'painvolcan', n: L('Pain Volcanique', 'Volcanic Bread'), e: '🌋', in: { pain: 1, lavapepper: 1, ember: 1 }, t: 240, v: 900, zone: 11, hint: L('Un pain cuit au cœur de la montagne de feu.', 'A bread baked in the heart of the fire mountain.') },
  { id: 'croissantgele', n: L('Croissant Gelé', 'Frozen Croissant'), e: '🥶', in: { croissantdore: 1, snowflake: 1, icefruit: 1 }, t: 240, v: 1050, zone: 10, hint: L('Un croissant doré qui aurait dormi dans les neiges éternelles.', 'A golden croissant that slept in the eternal snows.') },
  { id: 'biscuitelec', n: L('Biscuit Électrique', 'Electric Cookie'), e: '⚡', in: { biscuits: 1, thunderberry: 1, peaksalt: 1 }, t: 200, v: 800, zone: 7, hint: L('Ça crépite sous la dent, comme l\'orage sur les cimes.', 'It crackles in your mouth, like a storm over the peaks.') },
  { id: 'tartelune', n: L('Tarte de la Pleine Lune', 'Full Moon Tart'), e: '🌕', in: { tartebaies: 1, moonflower: 1, milk: 1 }, t: 260, v: 1100, zone: 9, hint: L('Une tarte aux baies qui brille quand la lune se lève dans la grotte.', 'A berry tart that glows when the moon rises in the cave.') },
  { id: 'painfantome', n: L('Pain Fantôme', 'Ghost Bread'), e: '👻', in: { pain: 1, ghostmist: 1, swampherb: 1 }, t: 220, v: 850, zone: 8, hint: L('Un pain si léger qu\'il flotte au-dessus du marais.', 'A bread so light it floats above the marsh.') },
  { id: 'soupesorciere', n: L('Soupe de la Sorcière', 'Witch\'s Soup'), e: '🧪', in: { oddroot: 1, marshflower: 1, blackberry: 1 }, t: 200, v: 780, zone: 3, hint: L('Une racine bizarre, une fleur des eaux dormantes et une baie couleur nuit…', 'An odd root, a flower from still waters and a night-colored berry…') },
  { id: 'chocoardent', n: L('Chocolat Ardent', 'Blazing Chocolate'), e: '☄️', in: { chocobar: 1, volcspice: 1, lavapepper: 1 }, t: 220, v: 950, zone: 4, hint: L('Du chocolat qui a traversé le feu deux fois : une épice et un piment.', 'Chocolate that went through fire twice: a spice and a pepper.') },
  { id: 'festin', n: L('Banquet du Roi Loup', 'Wolf King\'s Banquet'), e: '🐺', in: { burger: 1, pizza: 1, royalgrape: 1, truffle: 1 }, t: 400, v: 2400, zone: 5, hint: L('Le banquet préféré du roi : burger, pizza, et le meilleur du château (raisin et truffe).', 'The king\'s favorite banquet: burger, pizza, and the best of the castle (grapes and truffle).') },
  // ---- légendaires multi-régions
  { id: 'gateauroi', n: L('Gâteau du Roi Loup', 'Wolf King\'s Cake'), e: '🎂', tier: 3, b: 'atelier', den: 9, in: { gateau: 1, goldwheat: 1, royalgrape: 2, sugarcrystal: 1, honey: 2 }, t: 600, v: 3500 },
  { id: 'pizzacosmique', n: L('Pizza Cosmique', 'Cosmic Pizza'), e: '🪐', tier: 3, b: 'atelier', den: 13, in: { pizza: 1, firetomato: 2, glowspore: 1, seaspice: 1, prism: 1 }, t: 900, v: 6000 },
  { id: 'ambroisie', n: L('Ambroisie Éternelle', 'Eternal Ambrosia'), e: '🍶', tier: 3, b: 'atelier', den: 13, in: { honey: 3, frostflower: 1, edelweiss: 2, marshflower: 1, phoenix: 1 }, t: 1200, v: 9000 },
  { id: 'painanciens', n: L('Pain des Anciens', 'Bread of the Ancients'), e: '🗿', tier: 3, b: 'atelier', den: 13, in: { wheat: 3, barley: 3, rye: 3, oddroot: 1, truffle: 1, prism: 1 }, t: 1200, v: 8500 },
  { id: 'festin12', n: L('Festin des 12 Royaumes', 'Feast of the 12 Realms'), e: '👑', tier: 3, b: 'atelier', den: 13, in: { festin: 1, sorbet: 1, risotto: 1, fondue: 1, tartecitrouille: 1, phoenix: 1 }, t: 1800, v: 25000 },
];
RECIPES.forEach(r => { if (r.hint) { r.tier = 2; r.b = 'atelier'; } });
const RMAP = Object.fromEntries(RECIPES.map(r => [r.id, r]));
// recettes utilisées comme ingrédients des secrets et légendaires : le restaurant en garde toujours 2
const SECRET_ING = new Set(RECIPES.filter(r => r.tier >= 2).flatMap(r => Object.keys(r.in)).filter(k => RMAP[k]));
const TIER_N = [L('Recette commune', 'Common recipe'), L('Recette rare', 'Rare recipe'), L('Recette secrète', 'Secret recipe'), L('Recette légendaire', 'Legendary recipe')];
const info = k => ING[k] || RMAP[k] || ITEMS[k] || { n: k, e: '❔', v: 0, r: 0 };
const HELPERS = [
  { id: 'hen', n: L('Poules pondeuses', 'Laying hens'), e: '🐔', d: L('Pondent des œufs', 'Lay eggs'), max: 5, c: 300, den: 1, prod: 'egg', int: 90 },
  { id: 'frog', n: L('Grenouille arroseuse', 'Watering frog'), e: '🐸', d: L('Arrose toutes les parcelles assoiffées, toutes les 20 min', 'Waters all thirsty plots, every 20 min'), max: 1, c: 900, den: 2, int: 1200, fixed: true },
  { id: 'bee', n: L('Ruche', 'Beehive'), e: '🐝', d: L('Produit du miel', 'Makes honey'), max: 5, c: 700, den: 2, prod: 'honey', int: 150 },
  { id: 'cow', n: L('Vache', 'Cow'), e: '🐮', d: L('Donne du lait', 'Gives milk'), max: 5, c: 1000, den: 3, prod: 'milk', int: 120 },
  { id: 'hedgehog', n: L('Hérisson moissonneur', 'Harvester hedgehog'), e: '🦔', d: L('Récolte le blé mûr et replante', 'Harvests ripe crops and replants'), max: 4, c: 1800, den: 3, int: 8 },
  { id: 'goat', n: L('Chèvre fromagère', 'Cheese goat'), e: '🐐', d: L('Produit du fromage', 'Makes cheese'), max: 4, c: 4000, den: 4, prod: 'cheese', int: 200 },
  { id: 'owl', n: L('Hibou explorateur', 'Explorer owl'), e: '🦉', d: L('Rapporte des ingrédients des territoires débloqués', 'Brings back ingredients from unlocked territories'), max: 4, c: 6000, den: 5, int: 300 },
];
const FARM_UPG = [
  { id: 'can', n: L('Grand arrosoir', 'Big watering can'), e: '🚿', d: l => L(`${15 + 6 * l} gouttes d'eau`, `${15 + 6 * l} water drops`), base: 80, max: 10 },
  { id: 'grow', n: L('Engrais du loup', 'Wolf fertilizer'), e: '🧪', d: l => L(`Croissance +${l * 10}%`, `Growth +${l * 10}%`), base: 150, max: 10 },
  { id: 'yield', n: L('Faux affûtée', 'Sharpened scythe'), e: '🌾', d: l => L(`+${l} blé par récolte`, `+${l} per harvest`), base: 250, max: 8 },
];
const SKINS = [
  { id: 'grey', n: L('Loup gris', 'Grey wolf'), e: '🐺', cost: 0, pal: { body: '#8e9aab', light: '#cdd6e2', body2: '#6c7788', belly: '#f1f3f7', dark: '#2b3140' } },
  { id: 'red', n: L('Loup roux', 'Red wolf'), e: '🦊', cost: 20, pal: { body: '#d9783a', light: '#f5b27a', body2: '#a8562a', belly: '#fff3e6', dark: '#3a1e10' } },
  { id: 'polar', n: L('Loup polaire', 'Polar wolf'), e: '❄️', cost: 40, pal: { body: '#e3eaf2', light: '#ffffff', body2: '#b9c5d4', belly: '#ffffff', dark: '#3a4656' } },
  { id: 'night', n: L('Loup de minuit', 'Midnight wolf'), e: '🌑', cost: 60, pal: { body: '#3e4150', light: '#6d7286', body2: '#262833', belly: '#a0a6ba', dark: '#0e0f14' } },
  { id: 'gold', n: L('Loup doré', 'Golden wolf'), e: '✨', cost: 150, pal: { body: '#e8b33a', light: '#ffe28a', body2: '#b8862a', belly: '#fff6d0', dark: '#4a3008' } },
  { id: 'chef', n: L('Grand Chef Loup', 'Grand Chef Wolf'), e: '🏅', cost: -1, lock: L('Livre des recettes à 50 %', 'Recipe Book at 50%'), pal: { body: '#f0ebe0', light: '#ffffff', body2: '#cfc6b4', belly: '#ffffff', dark: '#3a3020' } },
  { id: 'rainbow', n: L('Loup Arc-en-ciel', 'Rainbow Wolf'), e: '🌈', cost: -1, lock: L('Livre des recettes à 100 %', 'Recipe Book at 100%'), pal: 'rainbow' },
  { id: 'loyal', n: L('Loup Fidèle', 'Loyal Wolf'), e: '🌙', cost: -1, lock: L('Jour 30 du calendrier', 'Calendar day 30'), pal: { body: '#5a6fb0', light: '#aabaf2', body2: '#3a4a80', belly: '#e8eeff', dark: '#161c3a' } },
];
const WEEKLY = [
  { n: L('Semaine des Moissons', 'Harvest Week'), d: L('Les cultures poussent 50 % plus vite et rapportent +1', 'Crops grow 50% faster and yield +1'), grow: 1.5, yield: 1, adx3: true, ad: L('Pub = gains x3', 'Ad = 3x rewards') },
  { n: L('Semaine des Pâtissiers', 'Pastry Week'), d: L('Les ateliers cuisinent 50 % plus vite', 'Workshops cook 50% faster'), craft: 1.5, adRecipe: true, ad: L('Pub = chance de recette exclusive x3', 'Ad = 3x exclusive recipe chance') },
  { n: L('Semaine des Explorateurs', 'Explorer Week'), d: L('Ingrédients rares deux fois plus fréquents', 'Rare ingredients twice as common'), ing: 2, adIng: true, ad: L('Pub = ingrédient rare garanti', 'Ad = guaranteed rare ingredient') },
  { n: L('Semaine des Gourmets', 'Gourmet Week'), d: L('Le restaurant vend 30 % plus cher', 'The restaurant sells 30% higher'), resto: 1.3, adx3: true, ad: L('Pub = gains x3', 'Ad = 3x rewards') },
  { n: L('Semaine des Trésors', 'Treasure Week'), d: L('Coffres rares deux fois plus fréquents', 'Rare chests twice as common'), chest: 2, adChest: true, ad: L('Pub = coffre événementiel en plus', 'Ad = extra event chest') },
];
const weekNum = () => Math.floor((dayNum() + 3) / 7);
const WEV = WEEKLY[weekNum() % WEEKLY.length];
const WEEK_TIERS = [{ g: 60, r: { c: 500, b: 3 }, t: '500 🪙 + 3 🦴' }, { g: 200, r: { c: 2000, b: 6, w: 60, s: 40 }, t: L('2 000 🪙 + 6 🦴 + bois et pierre', '2,000 🪙 + 6 🦴 + wood and stone') }, { g: 500, r: { b: 15, chest: 'gold' }, t: L('15 🦴 + coffre d\'or', '15 🦴 + golden chest') }];
const CHESTS = { wood: { n: L('Coffre en bois', 'Wooden chest'), c: '#b07a3f', w: 60 }, silver: { n: L('Coffre d\'argent', 'Silver chest'), c: '#c9d2dc', w: 30 }, gold: { n: L('Coffre d\'or', 'Golden chest'), c: '#ffc928', w: 10 } };
const BOOK_REW = [
  { p: 25, t: L('10 🦴 + coffre d\'argent', '10 🦴 + silver chest') }, { p: 50, t: L('Skin « Grand Chef Loup » + 20 🦴', '"Grand Chef Wolf" skin + 20 🦴') },
  { p: 75, t: L('Toque d\'or (+20 % valeur) + coffre d\'or', 'Golden toque (+20% value) + golden chest') }, { p: 100, t: L('Skin « Loup Arc-en-ciel » + titre « Grand Chef du Royaume » + 100 🦴', '"Rainbow Wolf" skin + "Grand Chef of the Realm" title + 100 🦴') },
];
const RIVAL_CHEFS = [
  { n: L('Chef Cochon', 'Chef Pig'), e: '🐷', s: 800 }, { n: L('Dame Poule', 'Lady Hen'), e: '🐔', s: 2500 }, { n: L('Baron Ours', 'Baron Bear'), e: '🐻', s: 7000 }, { n: L('Comtesse Renarde', 'Countess Fox'), e: '🦊', s: 18000 },
  { n: L('Maître Hibou', 'Master Owl'), e: '🦉', s: 45000 }, { n: L('Sire Lion', 'Sir Lion'), e: '🦁', s: 110000 }, { n: L('Dragon Gourmet', 'Gourmet Dragon'), e: '🐉', s: 300000 },
];
const LB_ID = 'chef_fermier';
/* ================= Monétisation : fragments, décorations, cadeaux, calendrier ================= */
const DECOS = [
  { id: 'banner', n: L('Bannière du Royaume', 'Realm Banner'), e: '🚩', r: 'Commune', cost: 10, b: { xp: .05 }, d: L('+5 % d\'expérience', '+5% experience') },
  { id: 'trophy', n: L('Trophées de collection', 'Collection trophies'), e: '🏆', r: 'Commune', cost: 10, b: { rare: .05 }, d: L('+5 % de chances d\'objets rares', '+5% rare item chance') },
  { id: 'lighttree', n: L('Arbre Lumineux', 'Glowing Tree'), e: '🌳', r: 'Rare', cost: 50, b: { harvest: .1 }, d: L('+10 % de récolte', '+10% harvest') },
  { id: 'fountain', n: L('Fontaine Dorée', 'Golden Fountain'), e: '⛲', r: 'Rare', cost: 50, b: { storage: .15 }, d: L('+15 % de stockage (sac et arrosoir)', '+15% storage (bag and watering can)') },
  { id: 'royalmill', n: L('Moulin Royal', 'Royal Mill'), e: '🌀', r: 'Épique', cost: 200, b: { craft: .15 }, d: L('+15 % de vitesse de fabrication', '+15% crafting speed') },
  { id: 'statue', n: L('Statue du Grand Loup', 'Great Wolf Statue'), e: '🐺', r: 'Épique', cost: 200, b: { crit: .08, xp: .05 }, d: L('+8 % de taux critique, +5 % d\'XP', '+8% critical rate, +5% XP') },
  { id: 'garden', n: L('Jardin Légendaire', 'Legendary Garden'), e: '🌺', r: 'Légendaire', cost: 500, b: { harvest: .2, disc: .5 }, d: L('+20 % de récolte, +50 % de découverte de recettes', '+20% harvest, +50% recipe discovery') },
  { id: 'throne', n: L('Trône du Roi Loup', 'Wolf King\'s Throne'), e: '👑', r: 'Légendaire', cost: 500, b: { harvest: .1, craft: .1, xp: .1, storage: .1, crit: .05, disc: .25, rare: .1 }, d: L('+10 % à tout et +5 % de critique', '+10% to everything and +5% critical') },
  { id: 'arch', n: L('Arche des Fidèles', 'Arch of the Faithful'), e: '⛩️', r: 'Exclusive', cost: -1, lock: L('Jour 21 du calendrier', 'Calendar day 21'), b: { xp: .05, harvest: .05, craft: .05 }, d: L('+5 % d\'XP, de récolte et de fabrication', '+5% XP, harvest and crafting') },
];
const DECO_COL = { Commune: '#9aa5b1', Rare: '#3fa7ff', 'Épique': '#b05cff', 'Légendaire': '#ffb21e', Exclusive: '#ff4fa8' };
const DECO_AREA = { x: 360, y: 1150, w: 290, h: 220 };
// bergerie du bébé loup : enclos paillé à droite de la route, il arrive après 3 jours de connexion d'affilée
const BERG = { x: 775, y: 1165, w: 300, h: 195 }, PUP_DAYS = 3, PUP_HUNGER = 48 * 3600e3;   // il faut le nourrir au moins toutes les 48 h
const decoPos = i => ({ x: DECO_AREA.x + 40 + (i % 5) * 54, y: DECO_AREA.y + 70 + Math.floor(i / 5) * 100 });
const MERCHANT = { x: 610, y: 1350 };
const GIFTS = [
  { n: L('Petit Cadeau', 'Small Gift'), c: '#c9a46a' }, { n: L('Cadeau Commun', 'Common Gift'), c: '#b07a3f' }, { n: L('Cadeau Amélioré', 'Improved Gift'), c: '#6bd4ff' }, { n: L('Coffre Rare', 'Rare Chest'), c: '#3fa7ff' },
  { n: L('Coffre Premium', 'Premium Chest'), c: '#3fae35' }, { n: L('Coffre Épique', 'Epic Chest'), c: '#b05cff' }, { n: L('Coffre Légendaire', 'Legendary Chest'), c: '#ffc928' }, { n: L('Coffre Mythique', 'Mythic Chest'), c: '#ff4fa8' },
];
const giftTime = i => i < 8 ? 180 + 60 * i : 600 + 600 * (i - 7);
const giftTier = i => i < 8 ? i : ((i - 7) % 3 === 0 ? 7 : 6);
const BUILD_T = { moulin: 20, boulangerie: 120, patisserie: 300, cuisine: 600, restaurant: 1200, atelier: 1800 };


/* ================= Sauvegarde ================= */
const SAVE_KEY = 'loup_bonnes_affaires_v1';
const DEFAULT = () => ({
  v: 1, coins: 0, wood: 0, stone: 0, bones: 0, xp: 0, lvl: 1, den: 1,
  upg: { speed: 0, bag: 0, magnet: 0, stealth: 0, stamina: 0, haggle: 0 },
  bag: [], disc: {}, powers: { dash: true, lure: false, flair: false, shadow: false },
  costumes: { none: true }, costume: 'none', ach: {}, zoneSets: {},
  stats: { pick: 0, pickRare: 0, legend: 0, deal: 0, escape: 0, caught: 0, wood: 0, stone: 0, dash: 0, lure: 0, coinsEarned: 0, quests: 0, deposits: 0, depositValue: 0, regionHarvest: 0, legendCraft: 0, orders: 0, harvest: 0, water: 0, craft: 0, secret: 0, restoSold: 0, chest: 0, legres: 0, experiment: 0 },
  daily: { last: 0, streak: 0, claimed: 0 }, quests: { day: 0, list: [], bonus: false }, ord: { streak: 0, best: 0, done: 0 }, comboBest: 0,
  tut: 0, lastSeen: Date.now(), sound: true, music: true, px: 300, py: 1500, playTime: 0,
  inv: {}, keep: {}, water: 15, plotsOwned: 4, plots: [], works: {}, recipesKnown: {}, book: {}, tried: [], seen: {},
  helpers: {}, hacc: {}, fupg: { can: 0, grow: 0, yield: 0 }, skin: 'grey', skins: { grey: true }, bookRew: {},
  week: { n: 0, pts: 0, got: [] }, ftut: 0, title: '', restoAcc: 0, lbSent: 0,
  homeSel: 'wheat', fields: {}, patches: {}, cropH: {}, cropSets: {}, revealed: {},
  frag: 0, decos: {}, merchant: { t: 0, offers: [] }, adCD: {}, orchards: {},
  pup: 0, pupN: 0, pupNames: [], pupAdd: 0, pupPet: 0, pupFed: 0, pupMeat: 0, pupGone: 0, pupRet: { last: 0, n: 0 }, defis: { st: [] }, tb: {}, intro: 0, uiSeen: {},   // tuto guidé (0 pomme · 1 dépôt · 2 plantation · 3 fini) et menus déjà dévoilés
});
let S = DEFAULT();
// la sauvegarde brute est lue au démarrage (Platform.loadSave) avant d'appeler load()
let RAW_SAVE = null;
function load() {
  try {
    const raw = RAW_SAVE;
    if (raw) {
      const d = JSON.parse(raw), def = DEFAULT();
      S = Object.assign(def, d);
      for (const k of ['upg', 'powers', 'stats', 'daily', 'quests', 'fupg', 'week', 'merchant', 'adCD', 'orchards', 'ord', 'defis']) S[k] = Object.assign(def[k], d[k] || {});
      // partie commencée avant le tuto guidé : on ne le rejoue pas, et les menus déjà utiles apparaissent sans annonce
      if (d.intro === undefined) { S.intro = 3; G.uiQuiet = true; }
    }
  } catch (e) { S = DEFAULT(); }
  G.newPlayer = !RAW_SAVE || (S.intro === 0 && !(S.playTime > 0));   // nouvelle partie : on entre directement dans le jeu
  if (G.newPlayer) G.rainNext = 15;   // nouveau joueur : une pluie d'or dès les premières secondes pour l'accrocher
  if (S.pup && !S.pupFed) S.pupFed = nowMs();
  if ((S.pup || S.pupGone) && !S.pupN) S.pupN = 1;
  if (!S.pup && S.pupGone) { S.pup = S.pupGone; S.pupGone = 0; S.pupFed = nowMs() - PUP_HUNGER - 1; }   // plus de départ : le louveteau parti est de retour, mais affamé   // ancienne sauvegarde : un seul louveteau
  if (!S.pupRet) S.pupRet = { last: 0, n: 0 };
  while (S.plots.length < PLOT_N) S.plots.push({ s: -1, w: false, p: 0 });
  S.plots.forEach(p => { if (!p.c) p.c = 'wheat'; });
  for (const f of FIELDS) {
    const st = S.fields[f.zi] || (S.fields[f.zi] = { own: FIELD_FREE, sel: CROPS.find(c => c.zi === f.zi).id, plots: [] });
    while (st.plots.length < FIELD_N) st.plots.push({ s: -1, w: false, p: 0, c: st.sel });
  }
  // une recette secrète découverte autrefois et devenue légendaire reste acquise
  if (!S.stats.legendCraft) S.stats.legendCraft = 0;
  for (const k in S.works) if (!S.works[k].jobs) S.works[k].jobs = [];
  if (S.orchard && !S.orchards.rare) S.orchards.rare = S.orchard; // ancienne sauvegarde (un seul verger)
  delete S.orchard;
  for (const o of ORCHS) { const O = S.orchards[o.id] = S.orchards[o.id] || { own: 1, trees: [] }; while (O.trees.length < ORCH_N) O.trees.push({ lv: 0, w: false, t: 0 }); }
  if (S.week.n !== weekNum()) S.week = { n: weekNum(), pts: 0, got: [] };
  // janv. 2027 : un territoire par niveau de tanière. Un joueur déjà avancé reçoit les nouveaux sans rien payer (annoncés au démarrage)
  if (S.den > DEN_MAX) S.den = DEN_MAX;
  if (S.zN !== ZONES.length) { G.newZones = S.den > 1 ? ZONES.filter((z, i) => i >= (S.zN || 16) && z.lvl <= S.den) : []; S.zN = ZONES.length; }
  // Écureuil meunier retiré le 26/12 (plus de fabrication automatique) : on rembourse ce qu'il avait coûté
  if (S.helpers && S.helpers.squirrel) { let r = 0; for (let k = 0; k < S.helpers.squirrel; k++) r += Math.round(2500 * Math.pow(2.1, k)); S.coins += r; delete S.helpers.squirrel; G.squirrelRefund = r; }
}
function save(now) {
  if (G.wiping) return;
  S.lastSeen = Date.now(); S.px = P.x; S.py = P.y;
  Platform.store(JSON.stringify(S), now);
}

/* ================= Plateforme : CrazyGames SDK v3 / Playgama Bridge ================= */
// index.html charge le SDK de la plateforme visée (Playgama : playgama-bridge.js ; CrazyGames : sdk.crazygames.com).
// Sans SDK actif (test local, Vercel), le jeu tourne en mode « web » sans publicités : les boutons « ▶ pub »
// sont alors masqués et aucune récompense n'est donnée gratuitement.
const SAVE_STORE_KEY = 'save';
// Playgama : l'ordinateur et le téléphone écrivent chacun dans leur case, donc l'un ne peut plus écraser l'autre.
// Au démarrage, toutes les cases sont lues (« save » = ancienne case commune, encore lue) et la plus avancée est gardée.
const PG_SLOTS = [SAVE_STORE_KEY, 'save_pc', 'save_tel'];
const pgSlot = () => { let t = ''; try { t = bridge.device && bridge.device.type; } catch (e) { } return t === 'mobile' || t === 'tablet' ? 'save_tel' : 'save_pc'; };
const BACKUP_KEY = 'loup_bonnes_affaires_backup';
// avancement d'une sauvegarde : ces compteurs ne font que monter pendant une partie, donc la copie la plus avancée est la bonne
function saveScore(d) { if (!d || typeof d !== 'object') return -1; const st = d.stats || {}; let xp = d.xp || 0; for (let l = 1; l < Math.min(d.lvl || 1, 60); l++) xp += Math.round(40 * Math.pow(1.32, l - 1)); /* xp repart à 0 à chaque niveau : on compte les niveaux déjà passés */ return (st.coinsEarned || 0) + xp * 2 + (d.playTime || 0) + (d.den || 0) * 1000 + Object.keys(d.book || {}).length * 500; }
// écran tactile : le joystick reste affiché même si la plateforme annonce « desktop » (iframe, mode bureau du navigateur…)
const HAS_TOUCH = () => { try { return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } };
const AD_KO = () => toast(L('Publicité indisponible pour le moment', 'Ad unavailable right now'), 'bad');
const Platform = {
  name: 'web', lastWrite: 0, pending: null, timer: 0, playing: false, loading: false,
  get ok() { return this.name !== 'web'; },
  get pg() { return this.name === 'playgama'; },
  get cg() { return this.name === 'crazygames'; },
  async init() {
    this.name = CG ? 'crazygames' : BRIDGE_READY ? 'playgama' : 'web';
    document.documentElement.dataset.platform = this.name;
    if (this.cg) {
      try {
        document.documentElement.dataset.platformLang = PLAT_LANG;
        const dev = CG.user && CG.user.systemInfo && CG.user.systemInfo.device; if (dev && dev.type) document.body.classList.toggle('touch', dev.type !== 'desktop' || HAS_TOUCH());
        // son coupé depuis les réglages de CrazyGames
        const st = s => { G.platMute = !!(s && s.muteAudio); applyMute(); };
        st(CG.game.settings);
        if (CG.game.addSettingsChangeListener) CG.game.addSettingsChangeListener(st);
      } catch (e) { console.warn('CrazyGames setup', e); }
      return;
    }
    if (!this.pg) return;
    try {
      const lang = bridge.platform.language; if (lang) document.documentElement.dataset.platformLang = lang;
      const dt = bridge.device && bridge.device.type; if (dt) document.body.classList.toggle('touch', dt !== 'desktop' || HAS_TOUCH());
      // son et pause imposés par la plateforme (changement d'onglet, publicité…)
      G.platMute = bridge.platform.isAudioEnabled === false; applyMute();
      bridge.platform.on(bridge.EVENT_NAME.AUDIO_STATE_CHANGED, on => { G.platMute = !on; applyMute(); });
      bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, p => { G.platPause = !!p; applyMute(); if (p) save(true); else resumeAfterAd(); });
      G.platPause = !!bridge.platform.isPaused; applyMute();
      const inter = st => { G.interOpen = st === 'opened'; if (G.interOpen) G.interAt = performance.now(); applyMute(); if (st === 'closed' || st === 'failed') resumeAfterAd(); };
      inter(bridge.advertisement.interstitialState);
      bridge.advertisement.on(bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, inter);
    } catch (e) { console.warn('Bridge setup', e); }
  },
  progress(pc) {
    try {
      if (this.pg && bridge.setGameLoadingProgress) bridge.setGameLoadingProgress(pc);
      if (this.cg) {
        if (pc < 100 && !this.loading) { this.loading = true; CG.game.loadingStart(); }
        if (pc >= 100 && this.loading) { this.loading = false; CG.game.loadingStop(); }
      }
    } catch (e) { }
  },
  // lecture de la sauvegarde : on lit TOUTES les copies (plateforme, copie de secours locale, ancienne sauvegarde locale)
  // et on garde la plus avancée. Une lecture qui échoue (réseau pas encore revenu au réveil de l'ordinateur…) est retentée,
  // et une partie vide ne peut plus remplacer une vraie partie.
  async loadSave() {
    const cands = [];
    if (this.cg) { try { const v = CG.data.getItem(SAVE_STORE_KEY); if (v) cands.push(v); } catch (e) { console.warn('data.getItem', e); } }
    if (this.pg && PG_PRE) { for (const v of PG_PRE.slice(1)) if (v) cands.push(typeof v === 'string' ? v : JSON.stringify(v)); this.readOK = true; }
    else if (this.pg) {
      for (let i = 0; i < 4; i++) {
        try { for (const v of await bridge.storage.get(PG_SLOTS)) if (v) cands.push(typeof v === 'string' ? v : JSON.stringify(v)); this.readOK = true; break; }
        catch (e) { console.warn('storage.get', e); await new Promise(r => setTimeout(r, 800 * (i + 1))); }
      }
    }
    // hors Playgama seulement : copie de secours du navigateur (Playgama exige que tout passe par le stockage de la Bridge)
    if (!this.pg) { try { const v = localStorage.getItem(BACKUP_KEY); if (v) cands.push(v); } catch (e) { } try { const v = localStorage.getItem(SAVE_KEY); if (v) cands.push(v); } catch (e) { } }
    let best = null, bs = -1;
    for (const raw of cands) { try { const d = JSON.parse(raw), sc = saveScore(d); if (sc > bs) { bs = sc; best = raw; } } catch (e) { } }
    return best;
  },
  // écriture groupée : au plus toutes les 20 s (Playgama) ou 5 s (CrazyGames), immédiate quand on quitte ou met en pause
  store(json, now) {
    // copie de secours écrite tout de suite dans le navigateur (synchrone : elle survit à une mise en veille brutale)
    if (!this.pg) try { localStorage.setItem(BACKUP_KEY, json); } catch (e) { }
    this.pending = json;
    if (!this.ok) { try { localStorage.setItem(SAVE_KEY, json); } catch (e) { } this.pending = null; return; }
    const wait = now ? 0 : Math.max(0, (this.cg ? 5000 : 20000) - (Date.now() - this.lastWrite));
    if (wait === 0) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), wait);
  },
  flush() {
    clearTimeout(this.timer); this.timer = 0;
    if (!this.pending) return;
    const v = this.pending; this.pending = null; this.lastWrite = Date.now();
    // au démarrage, la sauvegarde de la plateforme n'a pas pu être lue : on revérifie avant d'écrire par-dessus,
    // et si une partie plus avancée y est finalement trouvée, on la recharge au lieu de l'écraser
    if (this.pg && !this.readOK) {
      this.readOK = true;
      return this.remoteScore().then(sc => {
        if (sc > saveScore(JSON.parse(v))) { G.wiping = true; location.reload(); return; }
        this.pending = v; return this.flush();
      }).catch(() => { this.readOK = false; this.pending = this.pending || v; });
    }
    if (this.cg) { try { CG.data.setItem(SAVE_STORE_KEY, v); } catch (e) { console.warn('data.setItem', e); } return; }
    try { const pr = bridge.storage.set([pgSlot()], [v]); if (pr && pr.catch) pr.catch(e => console.warn('storage.set', e)); this.lastPr = pr; return pr; } catch (e) { console.warn('storage.set', e); }
  },
  // avancement de la meilleure partie en ligne. La Bridge garde en mémoire les clés déjà lues : demander en plus une clé
  // jamais lue l'oblige à relire l'état en ligne, et donc à voir ce que l'autre appareil a enregistré entre-temps.
  async remoteScore() {
    const d = await bridge.storage.get(PG_SLOTS.concat('sync_' + Date.now()));
    return Math.max(-1, ...d.slice(0, PG_SLOTS.length).map(x => { try { return saveScore(typeof x === 'string' ? JSON.parse(x) : x); } catch (e) { return -1; } }));
  },
  // retour sur le jeu resté ouvert : si une partie plus avancée a été jouée ailleurs, on la recharge au lieu de continuer l'ancienne
  syncing: false,
  async resync() {
    if (!this.pg || this.syncing || G.wiping || !this.readOK) return;
    this.syncing = true;
    try { if (await this.remoteScore() > saveScore(S) && !G.wiping) { G.wiping = true; this.pending = null; clearTimeout(this.timer); location.reload(); } } catch (e) { console.warn('resync', e); }
    this.syncing = false;
  },
  // attend que la sauvegarde soit vraiment écrite par la plateforme (au plus 3 s) : avant un rechargement de la page
  saveNow() {
    if (this.pending && this.ok) this.flush();
    const pr = this.lastPr; this.lastPr = null;
    return pr && pr.then ? Promise.race([pr.catch(() => { }), new Promise(r => setTimeout(r, 3000))]) : Promise.resolve();
  },
  async wipe() {
    if (this.cg) { try { CG.data.removeItem(SAVE_STORE_KEY); } catch (e) { } }
    if (this.pg) { try { await bridge.storage.delete(PG_SLOTS); } catch (e) { } }
    if (!this.pg) try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(BACKUP_KEY); } catch (e) { }
  },
  msg(m) { try { if (this.pg) bridge.platform.sendMessage(m); } catch (e) { } },
  ready() { this.msg('game_ready'); },
  // CrazyGames : gameplayStart / gameplayStop (partie en cours ou non), sans doublon
  cgPlay(on) { if (!this.cg || this.playing === on) return; this.playing = on; try { on ? CG.game.gameplayStart() : CG.game.gameplayStop(); } catch (e) { } },
  start() { this.msg(G.levelStarted ? 'level_resumed' : 'level_started'); G.levelStarted = true; this.cgPlay(true); },
  stop() { this.msg('level_paused'); this.cgPlay(false); },
  // moment de joie (amélioration de la tanière…) : CrazyGames uniquement
  happy() { try { if (this.cg && CG.game.happytime) CG.game.happytime(); } catch (e) { } },
  // CrazyGames Basic Launch : pubs désactivées par la plateforme, donc aucun bouton « ▶ pub » (build avec LOUP_NO_ADS)
  get cgAds() { return this.cg && !window.LOUP_NO_ADS; },
  adsOK() { try { return this.cgAds || (this.pg && !!bridge.advertisement.isRewardedSupported); } catch (e) { return false; } },
  rewarded(ok0, fail) {
    if (G.adBusy) return;
    if (!this.adsOK()) { AD_KO(); if (fail) fail(); return; }
    G.adBusy = true;
    const ok = () => { G.adBusy = false; this.lastAd = Date.now(); onAdReward(); ok0(); updateHUD(); save(); };
    const wasPlaying = this.playing;
    const resume = () => { G.adPause = false; G.adBusy = false; resumeAfterAd(); if (wasPlaying) this.cgPlay(true); };
    G.adPause = true; applyMute();
    if (this.cg) {
      // la récompense n'est donnée qu'à la fin de la pub (adFinished) ; adError = pas de pub (ou bloqueur)
      // sécurité : si la pub ne démarre pas dans les 10 s (pas de réponse du SDK), on rend la main au joueur
      let done = false, started = false;
      const end = got => { if (done) return; done = true; clearTimeout(guard); resume(); if (got) ok(); else { AD_KO(); if (fail) fail(); } };
      let guard = setTimeout(() => { if (!started) end(false); }, 10000);
      try {
        this.cgPlay(false);
        CG.ad.requestAd('rewarded', { adStarted: () => { started = true; G.adPause = true; applyMute(); clearTimeout(guard); guard = setTimeout(() => end(false), 90000); }, adFinished: () => end(true), adError: e => { console.warn('rewarded', e); end(false); } });
      } catch (e) { console.warn(e); end(false); }
      return;
    }
    try {
      let got = false;
      const ev = bridge.EVENT_NAME.REWARDED_STATE_CHANGED;
      const h = st => {
        if (st === 'rewarded') got = true; // la récompense n'est donnée que dans l'état « rewarded »
        if (st === 'closed' || st === 'failed') { bridge.advertisement.off(ev, h); resume(); if (got) ok(); else { AD_KO(); if (fail) fail(); } }
      };
      bridge.advertisement.on(ev, h); bridge.advertisement.showRewarded();
    } catch (e) { console.warn(e); resume(); AD_KO(); if (fail) fail(); }
  },
  lbType() { try { return this.pg && bridge.leaderboards ? bridge.leaderboards.type : 'not_available'; } catch (e) { return 'not_available'; } },
  submitScore(sc) {
    const t = this.lbType();
    if (t === 'in_game' || t === 'native' || t === 'native_popup') { try { const pr = bridge.leaderboards.setScore(LB_ID, sc); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { } }
  },
  async entries() { if (this.lbType() !== 'in_game') return null; try { return await bridge.leaderboards.getEntries(LB_ID); } catch (e) { return null; } },
  // pub entre deux moments du jeu. Le jeu impose son propre rythme, sans compter sur la plateforme :
  // jamais dans les 3 premières minutes de jeu, puis au plus une toutes les 4 minutes (une pub récompensée compte aussi).
  lastAd: 0, sessionStart: Date.now(),
  adGapOK() { const n = Date.now(); return n - this.sessionStart >= 180000 && n - this.lastAd >= 240000; },
  // Playgama : la Bridge décide seule de la fréquence (minimumDelayBetweenInterstitial dans playgama-bridge-config.json) ; le jeu choisit seulement les moments
  interstitial() {
    if (!this.pg) { if (!this.adGapOK()) return; this.lastAd = Date.now(); }
    if (this.cg) {
      if (G.adBusy || !this.cgAds) return;
      const wasPlaying = this.playing;
      let done = false, started = false;
      const end = () => { if (done) return; done = true; clearTimeout(guard); G.interOpen = false; resumeAfterAd(); if (wasPlaying) this.cgPlay(true); };
      let guard = setTimeout(() => { if (!started) end(); }, 10000);
      try {
        CG.ad.requestAd('midgame', { adStarted: () => { started = true; this.cgPlay(false); G.interOpen = true; applyMute(); clearTimeout(guard); guard = setTimeout(end, 90000); }, adFinished: end, adError: end });
      } catch (e) { end(); }
      return;
    }
    try { if (this.pg && bridge.advertisement.isInterstitialSupported) bridge.advertisement.showInterstitial(); } catch (e) { }
  },
};
/* ================= Télémétrie Playgama (événements du jeu) =================
   Un seul adaptateur envoie les événements propres au jeu via bridge.analytics.send. Noms stables, valeurs bornées,
   aucune donnée personnelle. Les événements que Bridge envoie déjà (session, game_ready, level_started, pubs) ne sont pas doublés.
   Entonnoir : tutorial_step (intro : start, apple, deposit, plant ; farm_guide : farm_plant…farm_flour) → tutorial_completed
   → progression_started/completed/failed (sorties « heist » avec leur zone, niveaux de tanière, défis ; « abandoned » si la page se ferme)
   → day_completed → game_completed, plus performance_sample toutes les ~30 s de jeu actif.
   Niveaux : « den » = un niveau de tanière (started quand il devient l'objectif, completed quand il est atteint, step_index = niveau visé).
   tutorial_stuck : le joueur est resté bloqué trop longtemps sur une étape du début (une seule fois par étape).
   play_sec = temps de jeu total à l'instant de l'événement : Bridge envoie par paquets de 30 s, l'heure de réception n'est donc pas assez précise. */
const Tel = {
  send(name, data) { try { if (Platform.pg && bridge.analytics && bridge.analytics.send) bridge.analytics.send(name, Object.assign({ game_version: GAME_VERSION }, name === 'performance_sample' ? {} : { play_sec: Math.round(Math.min(S.playTime || 0, 1e7)) }, data || {})); } catch (e) { } },
  // une « sortie » (heist) commence quand le sac vide reçoit son premier objet, et finit au dépôt (réussite) ou à la capture (échec)
  // une sortie de moins de 3 s (un objet ramassé au pied du dépôt) n'est pas comptée, sauf si un chien attrape le loup
  heistT: 0, heistOn: false, heistSent: false,
  heistStart() { this.heistSent = true; this.send('progression_started', { step_id: 'heist', den_level: S.den, zone: this.heistZ }); },
  heistTick() {
    if (!this.heistOn) { if (S.bag.length) { this.heistOn = true; this.heistSent = false; this.heistT = G.time; this.heistZ = zoneAt(P.x, P.y); } }
    else if (!this.heistSent && G.time - this.heistT >= 3) this.heistStart();
  },
  heistEnd(ok, items, extra) {
    if (!this.heistOn) return; this.heistOn = false;
    if (!this.heistSent) { if (ok) return; this.heistStart(); }
    this.send(ok ? 'progression_completed' : 'progression_failed', Object.assign({ step_id: 'heist', den_level: S.den, zone: this.heistZ || 0, items: Math.min(items, 99), duration_sec: Math.round(Math.min(3600, G.time - this.heistT)) }, extra || {}));
  },
  // niveau de tanière : début et réussite, avec la durée et le nombre de captures pendant ce niveau
  denTick() {
    if (S.intro < 3 || S.den >= DEN_MAX || (S.telDen && S.telDen.l === S.den)) return;
    const resumed = !S.telDen && S.den > 1;   // partie commencée avant cette version : la durée du niveau n'est pas connue
    S.telDen = { l: S.den, t: Math.round(S.playTime || 0), c: S.stats.caught || 0, r: resumed ? 1 : 0 };
    this.send('progression_started', { step_id: 'den', step_index: S.den + 1, den_level: S.den, resumed });
  },
  denDone() {
    const o = S.telDen, d = { step_id: 'den', step_index: S.den, den_level: S.den, play_min: Math.round((S.playTime || 0) / 60) };
    if (o && o.l === S.den - 1 && !o.r) Object.assign(d, { duration_sec: Math.round(Math.max(0, (S.playTime || 0) - o.t)), caught: Math.min(99, Math.max(0, (S.stats.caught || 0) - o.c)) });
    this.send('progression_completed', d);
  },
  // étapes clés du début de partie (entonnoir) : où en est le joueur, et à quelle étape il quitte
  // stage() = étape en cours, bornée : tutorial (pomme, dépôt, plantation) → farm_guide (planter, arroser, récolter, farine) → den_2 → free
  stage() {
    if (S.intro < 3) return { step_id: 'tutorial', step_index: S.intro };
    if (S.ftut < FTUTO.length) return { step_id: 'farm_guide', step_index: S.ftut };
    if (S.den < 2) return { step_id: 'den_2', step_index: 0 };
    return null;
  },
  FT_IDS: ['farm_plant', 'farm_water', 'farm_harvest', 'farm_flour'],
  lastFt: -1, startSent: false,
  // étape précise attendue du joueur au début : [tuto, étape, numéro]
  waiting() {
    if (S.intro < 3) return ['intro', ['apple', 'deposit', 'plant'][S.intro] || 'other', S.intro + 1];
    if (S.ftut < FTUTO.length) return ['farm_guide', this.FT_IDS[S.ftut] || 'farm_other', S.ftut + 1];
    return null;
  },
  wKey: '', wT: 0,
  stuckTick() {
    const w = this.waiting(); if (!w) return;
    const key = w[0] + '/' + w[1], now = S.playTime || 0;
    if (key !== this.wKey) { this.wKey = key; this.wT = now; return; }
    // le blé met quelques minutes à pousser : on laisse plus de temps à la ferme
    if (now - this.wT < (w[0] === 'intro' ? 45 : 240)) return;
    this.wT = Infinity; S.telStk = S.telStk || {}; if (S.telStk[key]) return; S.telStk[key] = 1;
    this.send('tutorial_stuck', { tutorial: w[0], step_id: w[1], step_index: w[2], den_level: S.den, caught: Math.min(99, S.stats.caught || 0) });
  },
  tick() {
    // première entrée dans le jeu d'un nouveau joueur
    if (!this.startSent && G.state === 'play') { this.startSent = true; if (S.intro === 0 && !S.telStart) { S.telStart = 1; this.send('tutorial_step', { tutorial: 'intro', step_id: 'start', step_index: 0 }); } }
    if (G.state === 'play') { this.denTick(); this.stuckTick(); }
    // guide de la ferme : une étape franchie = un événement (une seule fois par partie)
    if (this.lastFt < 0) this.lastFt = S.ftut;
    while (this.lastFt < S.ftut) {
      const i = this.lastFt; this.lastFt++;
      if ((S.telFt || 0) > i) continue; S.telFt = i + 1;
      this.send('tutorial_step', { tutorial: 'farm_guide', step_id: this.FT_IDS[i] || 'farm_other', step_index: i + 1, den_level: S.den });
      if (i + 1 >= FTUTO.length) this.send('tutorial_completed', { tutorial: 'farm_guide', skipped: false, step_index: i + 1, play_min: Math.round((S.playTime || 0) / 60) });
    }
  },
  // la page se ferme : on note l'étape abandonnée (et la sortie en cours), au mieux, sans garantie d'envoi
  exit() {
    if (this.exited || G.state !== 'play') return; this.exited = true;
    if (this.heistOn) this.heistEnd(false, S.bag.length, { reason: 'abandoned', items_left: Math.min(S.bag.length, 99) });
    if (G.defi) this.send('progression_failed', { step_id: 'challenge', challenge: G.defi.i + 1, stars: 0, den_level: S.den, reason: 'abandoned' });
    const st = this.stage(), w = this.waiting(); if (st) this.send('progression_failed', Object.assign(st, { reason: 'abandoned', waiting_for: w ? w[1] : 'den_2', den_level: S.den, play_min: Math.round((S.playTime || 0) / 60) }));
  },
  // performance_sample : mesures locales, un échantillon agrégé environ toutes les 30 s de jeu actif et visible
  pf: { ft: [], t0: 0, active: 0, last: 0 },
  frame(now, active) {
    const pf = this.pf;
    if (!active || document.hidden) { pf.last = 0; return; }
    if (!pf.t0) pf.t0 = now;
    if (pf.last) { const d = now - pf.last; if (d < 5000) { pf.ft.push(d); pf.active += d; } }
    pf.last = now;
    if (pf.active >= 30000 && pf.ft.length > 10) this.flushPerf(now);
  },
  flushPerf(now) {
    const pf = this.pf, ft = pf.ft.slice().sort((a, b) => a - b), n = ft.length, q = p => ft[Math.min(n - 1, Math.floor(p * n))];
    const fps = ft.map(d => 1000 / d).sort((a, b) => a - b), over = m => ft.filter(d => d > m).length;
    this.send('performance_sample', {
      target_fps: 60, window_ms: Math.round(now - pf.t0), active_ms: Math.round(pf.active), frame_count: n,
      fps_avg: Math.round(n * 1000 / pf.active * 10) / 10, fps_p10: Math.round(fps[Math.floor(.1 * n)] * 10) / 10,
      frame_time_p50_ms: Math.round(q(.5) * 10) / 10, frame_time_p95_ms: Math.round(q(.95) * 10) / 10, frame_time_p99_ms: Math.round(q(.99) * 10) / 10, frame_time_max_ms: Math.round(ft[n - 1]),
      frames_over_50ms: over(50), frames_over_100ms: over(100), frames_over_250ms: over(250), frames_over_500ms: over(500), frames_over_1000ms: over(1000),
    });
    pf.ft = []; pf.t0 = now; pf.active = 0;
  },
};
// après une pub (ou une pause de la plateforme), le jeu repart tout seul : la page hôte garde souvent
// le focus clavier après la pub, on le reprend sans attendre un clic du joueur, et on relâche les touches
function resumeAfterAd() {
  // la pause demandée par la plateforme n'est levée que par la plateforme (PAUSE_STATE_CHANGED = false), jamais par le jeu
  applyMute();
  if (platformHold()) return;
  try { for (const k in keys) keys[k] = false; } catch (e) { }
  try { window.focus(); const cv = document.getElementById('game'); if (cv) { cv.tabIndex = -1; cv.focus({ preventScroll: true }); } } catch (e) { }
  try { if (AC && AC.state === 'suspended') AC.resume().catch(() => { }); } catch (e) { }
  try { last = performance.now(); } catch (e) { }
}
// le jeu se tait quand la plateforme le demande, pendant une pub, ou quand il est en pause
function applyMute() { setMute(!!(G.platMute || G.platPause || G.adPause || G.interOpen)); holdSync(); }
const platformHold = () => !!(G.adPause || G.platPause || G.interOpen);
/* Pause complète (plateforme ou pub) : partie, minuteries, comptes à rebours, animations, son et commandes sont figés,
   puis tout repart exactement au même point. */
let clkOff = 0, clkAt = 0, clkHid = false, pId = 0;
const pTimers = new Map();
// heure du jeu : arrêtée pendant une pause
const nowMs = () => (clkAt || Date.now()) - clkOff;
function pArm(id, o) { o.at = Date.now(); o.h = setTimeout(() => { pTimers.delete(id); o.fn(); }, o.left); }
// comme setTimeout / clearTimeout, mais le temps restant est gardé pendant une pause
function pSet(fn, ms) { const id = ++pId, o = { fn, left: Math.max(0, ms || 0), h: 0, at: 0 }; pTimers.set(id, o); if (!clkAt) pArm(id, o); return id; }
function pClear(id) { const o = pTimers.get(id); if (o) { clearTimeout(o.h); pTimers.delete(id); } }
function holdSync() {
  const h = platformHold();
  document.body.classList.toggle('plat-pause', !!(G.platPause && !G.adPause && !G.interOpen));
  if (h && document.hidden) clkHid = true;
  if (h === !!clkAt) return;
  document.body.classList.toggle('held', h);
  if (h) {
    clkAt = Date.now(); clkHid = document.hidden;
    for (const o of pTimers.values()) { clearTimeout(o.h); o.left = Math.max(0, o.left - (clkAt - o.at)); }
    for (const k in keys) keys[k] = false;
    touchSprint = false; JOY.on = false; JOY.x = JOY.y = 0; joyKnob.style.transform = ''; joyBase.classList.remove('on'); $('#pw-sprint').classList.remove('active');
    if (AC && AC.state === 'running') AC.suspend().catch(() => { });
  } else {
    const d = Date.now() - clkAt; clkAt = 0;
    // onglet caché plus de 5 min : c'est une vraie absence, les longues attentes (arbres, chantiers…) avancent comme jeu fermé
    if (!(clkHid && d > 300000)) clkOff += d;
    for (const [id, o] of [...pTimers]) pArm(id, o);
    last = performance.now();
    if (AC && AC.state === 'suspended' && !document.hidden) AC.resume().catch(() => { });
  }
}

/* ================= Audio =================
   Sons d'origine (bips) remis à la demande du 24/12 ; la musique folk composée a été retirée. */
let AC = null, master = null, musicGain = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 1; master.connect(AC.destination);
      musicGain = AC.createGain(); musicGain.gain.value = .5; musicGain.connect(master);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended' && !platformHold()) AC.resume();
  return AC;
}
function setMute(m) { G.muted = m; if (master) master.gain.value = m ? 0 : 1; }
function tone(f, d, type = 'square', v = .06, delay = 0, slide = 0, out) {
  if (!AC || !S.sound) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out || master); o.start(t); o.stop(t + d + .03);
}
function sfx(k) {
  if (!AC) return;
  switch (k) {
    case 'pick': tone(880, .08, 'square', .04); tone(1320, .08, 'square', .03, .05); break;
    case 'coin': tone(1400, .06, 'square', .03); tone(2000, .1, 'square', .03, .05); break;
    case 'rare': [660, 880, 1100].forEach((f, i) => tone(f, .12, 'triangle', .07, i * .06)); break;
    case 'legend': [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .25, 'triangle', .08, i * .08)); break;
    case 'deposit': [523, 659, 784, 1046].forEach((f, i) => tone(f, .14, 'square', .045, i * .07)); break;
    case 'caught': tone(300, .4, 'sawtooth', .08, 0, .4); break;
    case 'alert': tone(700, .12, 'square', .05); tone(900, .12, 'square', .05, .1); break;
    case 'deal': [784, 988, 784, 988].forEach((f, i) => tone(f, .1, 'square', .05, i * .09)); break;
    case 'level': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, .2, 'triangle', .08, i * .09)); break;
    case 'dash': tone(200, .2, 'sawtooth', .05, 0, 4); break;
    case 'click': tone(600, .05, 'square', .04); break;
    case 'no': tone(200, .15, 'square', .05, 0, .7); break;
    case 'quest': [659, 784, 988, 1318].forEach((f, i) => tone(f, .15, 'triangle', .07, i * .08)); break;
    case 'lose': tone(400, .3, 'triangle', .06, 0, .5); break;
    case 'rainstart': [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => { tone(f, .22, 'triangle', .07, i * .07); tone(f * 1.5, .12, 'square', .025, i * .07 + .03); }); tone(130, .8, 'sawtooth', .05, 0, 2); break;
    case 'jackpot': [1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone(f, .14, 'square', .04, i * .045)); break;
    case 'bark': tone(260, .09, 'sawtooth', .07, 0, .6); tone(220, .12, 'sawtooth', .07, .12, .6); break;
    case 'tree': [392, 494, 587, 784, 988].forEach((f, i) => tone(f, .3, 'sine', .07, i * .1)); break;
  }
}
// petite musique d'ambiance procédurale
const MEL = [0, 2, 4, 2, 4, 7, 4, 2, 0, -1, 0, 2, 4, -1, 2, -1, 4, 5, 7, 5, 4, 2, 0, -1, 2, 4, 2, 0, -3, -1, 0, -1];
const BASS = [0, 0, -3, -3, -7, -7, -5, -5];
let musicNext = 0, musicStep = 0;
function scheduleMusic() {
  if (!AC || !S.music || !S.sound || platformHold()) return;
  const beat = 60 / 112 / 2;
  if (musicNext < AC.currentTime) musicNext = AC.currentTime + .05;
  while (musicNext < AC.currentTime + .25) {
    const i = musicStep % 32, delay = musicNext - AC.currentTime;
    const n = MEL[i];
    if (n !== -1 && (i % 4 !== 3)) tone(523.25 * Math.pow(2, n / 12), beat * 1.6, 'triangle', .035, delay, 0, musicGain);
    if (i % 4 === 0) tone(130.8 * Math.pow(2, BASS[(i / 4) % 8] / 12), beat * 3.5, 'sine', .07, delay, 0, musicGain);
    if (i % 2 === 1) tone(5000, .03, 'square', .006, delay, 0, musicGain);
    musicNext += beat; musicStep++;
  }
}

/* ================= Calque des nuages : ombres qui glissent au-dessus du monde (couche séparée du sol et des objets) ================= */
const CLOUD = document.createElement('canvas'); CLOUD.width = CLOUD.height = 640;
(function () {
  const g = CLOUD.getContext('2d'), r = mulberry(42);
  for (let i = 0; i < 7; i++) {
    const cx = r() * 640, cy = r() * 640, n = 4 + (r() * 4 | 0);
    for (let k = 0; k < n; k++) {
      const x0 = cx + (r() - .5) * 140, y0 = cy + (r() - .5) * 70, rad = 50 + r() * 60;   // même boule sur chaque bord : plus de ligne visible
      for (const ox of [-640, 0, 640]) for (const oy of [-640, 0, 640]) {
        const x = x0 + ox, y = y0 + oy;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(20,40,60,.16)'); gr.addColorStop(1, 'rgba(20,40,60,0)');
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
})();
function drawCloudLayer(vx0, vy0, vx1, vy1) {
  const S2 = 1280, ox = (G.t * 14) % S2, oy = (G.t * 6) % S2;
  ctx.globalAlpha = 1 - NIGHT * .8;
  for (let x = Math.floor((vx0 - ox) / S2) * S2 + ox; x < vx1; x += S2)
    for (let y = Math.floor((vy0 - oy) / S2) * S2 + oy; y < vy1; y += S2) ctx.drawImage(CLOUD, x, y, S2, S2);
  ctx.globalAlpha = 1;
}

/* ================= Fins de cycle : bilan de chaque journée et grande victoire ================= */
function statSnap() { const s = S.stats; return { coins: s.coinsEarned || 0, pick: s.pick || 0, craft: s.craft || 0, harvest: s.harvest || 0, caught: s.caught || 0, escape: s.escape || 0, quests: s.quests || 0 }; }
function endCard(html, cls, ms) {
  let el = document.getElementById('endcard'); if (el) el.remove();
  el = document.createElement('div'); el.id = 'endcard'; el.className = cls || ''; el.innerHTML = html; document.body.appendChild(el);
  const close = () => { el.classList.add('out'); pSet(() => el.remove(), 350); };
  el.addEventListener('click', e => { if (e.target.closest('[data-close]') || !el.classList.contains('big')) close(); });
  if (ms) pSet(close, ms);
  return el;
}
function showDaySummary() {
  if (G.state !== 'play') return;
  const a = G.daySnap || statSnap(), b = statSnap(), d = k => Math.max(0, b[k] - a[k]);
  const day = S.dayN || 1, coins = d('coins');
  const stars = coins >= 2000 ? 3 : coins >= 400 ? 2 : coins > 0 ? 1 : 0;
  Tel.send('day_completed', { day_index: Math.min(day, 30), stars, den_level: S.den, caught: Math.min(d('caught'), 99) });
  // plus de carte « fin de journée » à l'écran (demande du 24/12) : seule la télémétrie reste
}
function newDay() { S.dayN = (S.dayN || 1) + 1; G.daySnap = statSnap(); }
function checkVictory() {
  if (S.wonBook || bookPct() < 100) return;
  S.wonBook = true; pSet(showVictory, 900);
  Tel.send('game_completed', { den_level: S.den, play_min: Math.round((S.playTime || 0) / 60) });
}
function showVictory() {
  const s = S.stats, mins = Math.round((S.playTime || 0) / 60);
  const conf = Array.from({ length: 40 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 10) * .18}s;background:${['#ffd34a', '#e0453a', '#3f86cf', '#4aa86a', '#b28cff'][i % 5]}"></i>`).join('');
  endCard(`<div class="vic-conf">${conf}</div><div class="vic-box">
    <img class="vic-img" src="img/i_ach.png?v=${ART_V}" alt="">
    <h1>${L('Grand Chef du Royaume !', 'Grand Chef of the Realm!')}</h1>
    <p>${L('Le Livre des recettes est complet à 100 %. Du simple chapardage au festin légendaire, le loup est devenu le plus grand chef fermier du royaume.', 'The Recipe Book is 100% complete. From petty snatching to legendary feasts, the wolf has become the greatest farmer chef in the realm.')}</p>
    <div class="eod-g">${[['🪙', fmt(s.coinsEarned || 0), L('pièces gagnées', 'coins earned')], ['🧺', fmt(s.pick || 0), L('objets chapardés', 'items snatched')], ['🍽️', fmt(s.craft || 0), L('plats cuisinés', 'dishes cooked')], ['🏠', S.den, L('niveau de tanière', 'den level')], ['🐕', s.caught || 0, L('fois attrapé', 'times caught')], ['⏱️', mins + ' min', L('de jeu', 'played')]].map(([e, v, l]) => `<div class="eod-r"><span>${e}</span><b>${v}</b><small>${l}</small></div>`).join('')}</div>
    <button class="btn" data-close>${L('Continuer à jouer', 'Keep playing')}</button></div>`, 'big vic');
  sfx('legend'); pSet(() => sfx('level'), 700); pSet(() => sfx('jackpot'), 1400);
}

/* ================= Monde ================= */
const rects = [], trees = [], bushes = [], fields = [], decor = [];
function nearRoad(x, y, pad) {
  for (const r of ROADS) {
    if (r.y1 === r.y2) { if (x >= r.x1 - pad && x <= r.x2 + pad && Math.abs(y - r.y1) < pad) return true; }
    else if (y >= r.y1 - pad && y <= r.y2 + pad && Math.abs(x - r.x1) < pad) return true;
  }
  return false;
}
// accélération du chargement (27/12) : les rectangles et les arbres déjà posés sont rangés dans une grille,
// on ne teste que ceux des cases voisines. Le résultat est exactement le même qu'en testant tout (même monde).
const RF_C = 256, RF = { rects: new Map(), trees: new Map(), nr: 0, nt: 0, big: [], src: null, nres: -1, res: null };
function rfIndex(map, o, x0, y0, x1, y1) {
  for (let cx = Math.floor(x0 / RF_C); cx <= Math.floor(x1 / RF_C); cx++) for (let cy = Math.floor(y0 / RF_C); cy <= Math.floor(y1 / RF_C); cy++) {
    const k = cx * 4096 + cy; let a = map.get(k); if (!a) map.set(k, a = []); a.push(o); }
}
function rfSync() {
  if (RF.nr > rects.length || RF.nt > trees.length) { RF.rects.clear(); RF.trees.clear(); RF.big.length = 0; RF.nr = RF.nt = 0; }
  for (; RF.nr < rects.length; RF.nr++) { const b = rects[RF.nr]; if (!(b.w < 4000 && b.h < 4000) || !isFinite(b.x + b.y)) RF.big.push(b); else rfIndex(RF.rects, b, b.x, b.y, b.x + b.w, b.y + b.h); }
  for (; RF.nt < trees.length; RF.nt++) { const t = trees[RF.nt]; rfIndex(RF.trees, t, t.x, t.y, t.x, t.y); }
}
function rectFree(x, y, w, h, pad) {
  rfSync();
  const x0 = Math.floor((x - pad - 21) / RF_C), x1 = Math.floor((x + w + pad + 21) / RF_C), y0 = Math.floor((y - pad - 21) / RF_C), y1 = Math.floor((y + h + pad + 21) / RF_C);
  for (const b of RF.big) if (x < b.x + b.w + pad && x + w + pad > b.x && y < b.y + b.h + pad && y + h + pad > b.y) return false;
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const k = cx * 4096 + cy, a = RF.rects.get(k), ts = RF.trees.get(k);
    if (a) for (const b of a) if (x < b.x + b.w + pad && x + w + pad > b.x && y < b.y + b.h + pad && y + h + pad > b.y) return false;
    if (ts) for (const t of ts) if (t.x > x - pad - 20 && t.x < x + w + pad + 20 && t.y > y - pad - 20 && t.y < y + h + pad + 20) return false;
  }
  for (const f of fields) if (x < f.x + f.w + pad && x + w + pad > f.x && y < f.y + f.h + pad && y + h + pad > f.y) return false;
  for (const r of ROADS) {
    if (r.y1 === r.y2) { if (x < r.x2 && x + w > r.x1 && y < r.y1 + 42 + pad && y + h > r.y1 - 42 - pad) return false; }
    else if (y < r.y2 && y + h > r.y1 && x < r.x1 + 42 + pad && x + w > r.x1 - 42 - pad) return false;
  }
  if (x < DEN.x + DEN.w + 140 && x + w > DEN.x - 80 && y < DEN.y + DEN.h + 200 && y + h > DEN.y - 100) return false;
  if (RF.nres !== PATCHES.length) { RF.nres = PATCHES.length; RF.res = [FARM, WORKS, DECO_AREA, BERG, ...TBS.map(t => t.site), ...ORCHS.map(o => o.rect), ...FIELDS.map(f => f.rect), ...PATCHES.map(f => f.rect), ...RELAYS.map(x => x.area)]; }
  for (const r of RF.res) if (x < r.x + r.w + pad + 40 && x + w + pad + 40 > r.x && y < r.y + r.h + pad + 50 && y + h + pad > r.y - 60) return false;
  return true;
}
// territoires nature : comme rectFree, mais en respectant aussi les champs de lavande
const natFree = (x, y, w, h, pad) => rectFree(x, y, w, h, pad) && !LAV_FIELDS.some(f => x < f.x + f.w + 8 && x + w + 8 > f.x && y < f.y + f.h + 8 && y + h + 8 > f.y - 10);
// un arbre haut juste devant un champ, un potager ou un verger le cacherait
const hidesPlot = (x, y) => [...FIELDS, ...PATCHES, ...ORCHS].some(f => x > f.rect.x - 50 && x < f.rect.x + f.rect.w + 50 && y > f.rect.y && y < f.rect.y + f.rect.h + 105);
const HOUSE_WALLS = ['#e6d8bf', '#dccab0', '#d4c4a6', '#e8d3b4', '#cfc0a8', '#e2d6c6'];
const HOUSE_ROOFS = ['#9a4b3c', '#a6623f', '#5d6e84', '#6b5876', '#7a5236', '#4f6a52', '#8a4636'];
const DOORS = ['#6b4a2b', '#5a4632', '#4f5e4a', '#7a3e2e', '#3f4f62'];
const AWN = [['#b8483a', '#f2e8d6'], ['#3f6f9a', '#f2e8d6'], ['#4f7f44', '#f2e8d6'], ['#c8892e', '#f2e8d6'], ['#7a5a8a', '#f2e8d6'], ['#2f6a6a', '#efe3cc']];
const STALL_GOODS = ['🍎', '🧀', '🥖', '🍇', '🥕', '🐟', '🍓', '🥐', '🌽'];

const DRY_G = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : DRY_G, set: () => true, apply: () => DRY_G });   // faux pinceau : ne dessine rien
function zonePat(z) {
  if (!z.pat) { const t = groundArtTile(z); if (t) z.pat = ctx.createPattern(t, 'repeat'); else if (z._grec) { let i = 0; const rec = z._grec; z.pat = ctx.createPattern(groundTile(z, () => rec[i++] || 0), 'repeat'); } }
  return z.pat || z.g;
}
function groundTile(z, r, dry) {
  const T = 256, pc = dry ? null : document.createElement('canvas'); if (pc) pc.width = pc.height = T; const g = dry ? DRY_G : pc.getContext('2d');
  g.fillStyle = z.g; g.fillRect(0, 0, T, T);
  const wrap = (fn) => { for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) fn(ox, oy); };
  // grandes taches douces
  for (let i = 0; i < 26; i++) {
    const x = r() * T, y = r() * T, rad = 30 + r() * 60, col = r() < .5 ? z.d[0] : z.d[1];
    wrap((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, col + '66'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); });
  }
  // grain fin
  for (let i = 0; i < 900; i++) { const x = r() * T, y = r() * T; g.fillStyle = (r() < .5 ? z.d[2] : z.d[1]) + '55'; g.fillRect(x, y, 1 + r() * 1.5, 1 + r() * 1.5); }
  const gt = z.ground;
  if (gt === 'grass' || gt === 'forest' || gt === 'meadow' || gt === 'marsh') {
    const n = gt === 'forest' ? 160 : 120;
    for (let i = 0; i < n; i++) {
      const x = r() * T, y = r() * T, h = 4 + r() * 6;
      g.strokeStyle = (r() < .6 ? z.d[2] : z.d[1]) + 'aa'; g.lineWidth = 1;
      wrap((ox, oy) => { if (x + ox < -10 || x + ox > T + 10 || y + oy < -10 || y + oy > T + 10) return; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox - 1.5, y + oy - h); g.moveTo(x + ox + 2, y + oy); g.lineTo(x + ox + 3, y + oy - h * .8); g.stroke(); });
    }
    if (gt === 'forest') for (let i = 0; i < 30; i++) { const x = r() * T, y = r() * T; g.fillStyle = ['#6b5a3a', '#7a6a42', '#5a4a30'][i % 3] + '99'; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.beginPath(); g.ellipse(0, 0, 3, 1.6, 0, 0, TAU); g.fill(); g.restore(); }
    if (gt === 'meadow') for (let i = 0; i < 40; i++) { const x = r() * T, y = r() * T; g.fillStyle = '#e0c56a99'; g.fillRect(x, y, 1.5, 4); }
  } else if (gt === 'plaza') {
    for (let y = 0; y < T; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < T; x += 16) { g.fillStyle = (r() < .5 ? z.d[0] : z.d[1]) + '88'; g.beginPath(); g.roundRect(x + 1, y + 1, 14, 14, 3); g.fill(); g.strokeStyle = z.d[2] + '55'; g.lineWidth = 1; g.stroke(); }
  } else if (gt === 'sand') {
    for (let i = 0; i < 60; i++) { const x = r() * T, y = r() * T; g.strokeStyle = z.d[1] + '88'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 6 + r() * 10, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); }
  } else if (gt === 'rock' || gt === 'cave' || gt === 'ash') {
    for (let i = 0; i < 70; i++) { const x = r() * T, y = r() * T, rad = 2 + r() * 4; g.fillStyle = (r() < .5 ? z.d[1] : z.d[2]) + 'cc'; g.beginPath(); g.ellipse(x, y, rad * 1.3, rad, r(), 0, TAU); g.fill(); }
    if (gt === 'rock') for (let i = 0; i < 50; i++) { const x = r() * T, y = r() * T; g.strokeStyle = '#6f8a5aaa'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1, y - 5); g.stroke(); }
    if (gt === 'ash') for (let i = 0; i < 20; i++) { const x = r() * T, y = r() * T; g.strokeStyle = '#a5503055'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 10, y + r() * 6 - 3); g.stroke(); }
  } else if (gt === 'snow') {
    for (let i = 0; i < 40; i++) { const x = r() * T, y = r() * T; g.fillStyle = '#ffffffaa'; g.beginPath(); g.ellipse(x, y, 8 + r() * 12, 3 + r() * 4, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 20; i++) { const x = r() * T, y = r() * T; g.fillStyle = '#b7c6d455'; g.beginPath(); g.ellipse(x, y + 2, 10 + r() * 10, 2, 0, 0, TAU); g.fill(); }
  }
  return pc;
}
// relief à grande échelle : variations de lumière sur toute la carte (pas de motif répété)
let MACRO = null;
function genMacro() {
  const k = 10, c = document.createElement('canvas'); c.width = W_WORLD / k; c.height = H_WORLD / k; const g = c.getContext('2d');
  const r = mulberry32(4242);
  for (let i = 0; i < 520; i++) {
    const x = r() * c.width, y = r() * c.height, rad = 8 + r() * 28, light = r() < .45;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, light ? 'rgba(255,248,215,.09)' : 'rgba(20,30,10,.13)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // transitions douces entre régions
  ZONES.forEach(z => {
    if (z.x < 0 || z.y < 0) return;
    g.strokeStyle = 'rgba(30,25,15,.10)'; g.lineWidth = 3; g.strokeRect(z.x / k, z.y / k, z.w / k, z.h / k);
  });
  // l'ouest est peint à part, pour que l'ancien monde garde exactement ses ombres
  const W = -X_MIN / k, c2 = document.createElement('canvas'); c2.width = c.width + W; c2.height = c.height; const h = c2.getContext('2d'), r2 = mulberry32(4343);
  for (let i = 0; i < 210; i++) {
    const x = r2() * W, y = r2() * c.height, rad = 8 + r2() * 28, light = r2() < .45;
    const gr = h.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, light ? 'rgba(255,248,215,.10)' : 'rgba(20,30,10,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    h.fillStyle = gr; h.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  h.strokeStyle = 'rgba(30,25,15,.10)'; h.lineWidth = 3; ZONES.forEach(z => { if (z.x < 0 && z.y >= 0) h.strokeRect((z.x - X_MIN) / k, z.y / k, z.w / k, z.h / k); });
  h.drawImage(c, W, 0);
  // le nord, peint à part lui aussi
  const H = -Y_MIN / k, c3 = document.createElement('canvas'); c3.width = c2.width; c3.height = c2.height + H; const q = c3.getContext('2d'), r3 = mulberry32(4444);
  for (let i = 0; i < 170; i++) {
    const x = r3() * c3.width, y = r3() * H, rad = 8 + r3() * 28, light = r3() < .45;
    const gr = q.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, light ? 'rgba(255,248,215,.10)' : 'rgba(20,30,10,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = gr; q.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  q.clearRect(0, H, c3.width, c2.height); q.strokeStyle = 'rgba(30,25,15,.10)'; q.lineWidth = 3; ZONES.forEach(z => { if (z.y < 0) q.strokeRect((z.x - X_MIN) / k, (z.y - Y_MIN) / k, z.w / k, z.h / k); });
  q.drawImage(c2, 0, H);
  MACRO = c3;
}
const hills = [], props = [];
function genWorld() {
  rects.push(DEN);
  BUILDINGS.forEach((b, i) => rects.push(Object.assign({ kind: 'works', id: b.id, zone: 0 }, workRect(i))));
  rects.push(WELL);
  ORCHS.forEach(o => rects.push(Object.assign({ zone: o.zi }, o.well)));
  TBS.forEach(t => rects.push({ kind: 'tbsite', id: t.id, zone: t.zi, x: t.site.x + 24, y: t.site.y + 40, w: t.site.w - 48, h: t.site.h - 46 }));
  FIELDS.forEach(f => rects.push(Object.assign({ field: f.zi, zone: f.zi }, f.well)));
  rects.push({ x: WATER.x, y: WATER.y, w: WATER.w, h: WATER.h, kind: 'water' });
  ZONES.forEach((z, zi) => {
    const r = mulberry32(1000 + zi * 77);
    const m = 70;
    const maxX = z.water ? WATER.x - 40 : z.x + z.w;
    // texture de sol (tuile 256 px sans raccord visible)
    // le sol peint (image) remplace presque toujours le sol dessiné : celui-ci n'est plus dessiné tout de suite (gain au chargement),
    // mais ses tirages au sort sont faits quand même et notés, pour que le monde reste exactement le même ; il sera dessiné plus tard s'il le faut
    { const rec = []; groundTile(z, () => { const v = r(); rec.push(v); return v; }, true); z._grec = rec; z.pat = null; const t = groundArtTile(z); if (t) z.pat = ctx.createPattern(t, 'repeat'); }
    // château
    if (z.style === 'castle') rects.push({ x: 2480, y: 230, w: 460, h: 240, kind: 'castle', zone: zi });
    // territoires nature : bâtiments peints et plans d'eau (« pond+x » = un étang avec x posé dessus)
    const natBuild = early => {
      for (const [art, w, h, cnt] of z.blds || []) if (art.startsWith('pond') === early) for (let n = 0; n < cnt; n++) for (let t = 0; t < 2400; t++) {
        const x = z.x + m + r() * (z.w - 2 * m - w), top = art.startsWith('pond+waterfall') ? 150 : 60, y = z.y + m + top + r() * (z.h - 2 * m - top - h);
        if (!natFree(x, y - (top - 60), w, h + top - 60, t < 600 ? 56 : t < 1200 ? 30 : t < 1800 ? 10 : -14)) continue;
        if (art.startsWith('pond+')) {
          rects.push({ x, y, w, h, kind: 'pool', pool: z.pond || 'clear', zone: zi, ph: r() * TAU });
          const on = art.slice(5);
          if (on === 'canalboat' || on === 'vikingboat') rects.push({ x: x + w / 2 - (on === 'canalboat' ? 60 : 72), y: y + h / 2 - 12, w: on === 'canalboat' ? 120 : 144, h: 40, kind: 'nat', art: on, zone: zi });
          if (on === 'redbridge') rects.push({ x: x + w / 2 - 95, y: y + h / 2 - 14, w: 190, h: 56, kind: 'nat', art: on, zone: zi });
          if (on === 'waterfall') rects.push({ x: x + w / 2 - 105, y: y - 50, w: 210, h: 92, kind: 'nat', art: on, zone: zi });
        } else rects.push({ x, y, w, h, kind: 'nat', art, zone: zi });
        break;
      }
    };
    natBuild(true);
    // petits potagers (tirage fixe : toujours au même endroit d'une partie à l'autre)
    {
      const pr = mulberry32(9100 + zi * 31), crops = CROPS.filter(c => c.zi === zi), W = 184, H = 100;
      const cnt = PATCH_PER_ZONE + (z.w * z.h > 1.6e6 ? 1 : 0);
      for (let n = 0; n < cnt; n++) for (let t = 0; t < 400; t++) {
        const x = z.x + 90 + pr() * (maxX - z.x - 180 - W), y = z.y + 110 + pr() * (z.h - 200 - H);
        if (!rectFree(x, y, W, H, t < 200 ? 34 : z.trees ? 4 : 18) || (z.trees && !natFree(x, y, W, H, 4))) continue;
        const crop = crops.length ? crops[n % crops.length].id : 'wheat';
        PATCHES.push({ id: 'p' + zi + '_' + n, zi, crop, rect: { x, y, w: W, h: H } }); break;
      }
    }
    // champs
    for (let n = 0; n < (z.fields || 0); n++) {
      for (let t = 0; t < 40; t++) {
        const w = 170 + r() * 120, h = 110 + r() * 60;
        const x = z.x + m + r() * (z.w - 2 * m - w), y = z.y + m + r() * (z.h - 2 * m - h);
        if (rectFree(x, y, w, h, 30)) { fields.push({ x, y, w, h, crop: z.style === 'mill' ? (r() < .5 ? '#f2c94c' : '#e8a33d') : pick(['#6fbf4a', '#e8c547', '#8bd66a'], r), zone: zi }); break; }
      }
    }
    // bâtiments
    for (let n = 0; n < z.nb; n++) {
      let kind = z.style === 'castle' ? 'house' : z.style;
      if (z.style === 'mill' && n % 2 === 1) kind = 'barn';
      const sub = kind; if (kind === 'chalet' || kind === 'hut') kind = 'cabin';
      const size = { house: [110, 80], stall: [92, 58], barn: [150, 105], cabin: [96, 72], warehouse: [170, 108], mill: [96, 96], crystal: [64, 44], igloo: [104, 66], lavarock: [92, 58] }[kind];
      for (let t = 0; t < 80; t++) {
        const x = z.x + m + r() * (maxX - z.x - 2 * m - size[0]), y = z.y + m + 30 + r() * (z.h - 2 * m - size[1] - 30);
        if (rectFree(x, y, size[0], size[1], kind === 'stall' ? 45 : 60)) {
          const b = { x, y, w: size[0], h: size[1], kind, zone: zi };
          if (kind === 'house') { b.wall = pick(HOUSE_WALLS, r); b.roof = z.style === 'castle' ? pick(['#5d6577', '#4f5a73', '#6b5f7a'], r) : pick(HOUSE_ROOFS, r); b.door = pick(DOORS, r); }
          b.hip = r() < .5; b.chim = r() < .75; b.chimX = .2 + r() * .55; b.win = r() < .45 ? 3 : 2; b.boxes = r() < .55; b.stone = r() < .45 || z.style === 'castle'; b.ivy = r() < .2;
          if (kind === 'cabin') { b.wall = pick(['#9a6a40', '#8a5e3a', '#a37548'], r); b.roof = pick(['#4f6a3e', '#5a5040', '#6a4a32'], r); b.door = '#4a2e18'; }
          if (sub === 'chalet') { b.wall = '#a8784a'; b.roof = '#5e3e28'; b.snow = true; }
          if (sub === 'hut') { b.wall = '#7a6a44'; b.roof = '#b49a58'; b.door = '#3f3018'; }
          if (kind === 'crystal') { b.hue = pick(['#a58ad8', '#7ab8d6', '#c98ab8'], r); }
          if (kind === 'barn') { b.wall = pick(['#9c3f34', '#8a3a30', '#a85a3a'], r); b.roof = '#66686f'; b.door = '#6a2a22'; }
          if (kind === 'warehouse') { b.wall = pick(['#7f93a3', '#8a8478', '#6f8590'], r); b.roof = '#4a5560'; b.door = '#3f4a55'; }
          if (kind === 'mill') { b.wall = '#e6dac2'; b.roof = '#94503a'; b.door = '#6b4a2b'; b.rot = r() * TAU; }
          if (kind === 'stall') { b.awn = pick(AWN, r); b.goods = [pick(STALL_GOODS, r), pick(STALL_GOODS, r), pick(STALL_GOODS, r)]; }
          if (b.wall) b.wallD = shade(b.wall, -.18);
          rects.push(b); break;
        }
      }
    }
    natBuild(false);
    // mares (lave, marais, glace, cristal)
    for (let n = 0; n < (z.pools || 0); n++) {
      for (let t = 0; t < 40; t++) {
        const w = 120 + r() * 120, h = 80 + r() * 70;
        const x = z.x + m + r() * (z.w - 2 * m - w), y = z.y + m + r() * (z.h - 2 * m - h);
        if (rectFree(x, y, w, h, 40)) { rects.push({ x, y, w, h, kind: 'pool', pool: z.pool, zone: zi, ph: r() * TAU }); break; }
      }
    }
    // buissons des territoires nature, posés avant les arbres serrés pour qu'il reste toujours des cachettes
    if (z.trees) for (let n = 0, t = 0; n < z.nbush && t < 4000; t++) {
      const x = z.x + 60 + r() * (z.w - 120), y = z.y + 60 + r() * (z.h - 120);
      if (natFree(x - 30, y - 30, 60, 60, t < 1500 ? 6 : -10) && !bushes.some(b => dist(b.x, b.y, x, y) < 120)) { bushes.push({ x, y, r: 30 + r() * 8, zone: zi, berry: r() < .4 }); n++; }
    }
    // arbres
    for (let n = 0, t = 0; n < z.nt && t < z.nt * (z.trees ? 120 : 25); t++) {
      const x = z.x + 40 + r() * (maxX - z.x - 80), y = z.y + 60 + r() * (z.h - 90);
      if (z.trees ? natFree(x - 22, y - 22, 44, 44, t < z.nt * 50 ? 6 : -16) && !hidesPlot(x, y) && !(z.y < 0 && rects.some(b => b.kind === 'pool' && b.zone === zi && x > b.x - 30 && x < b.x + b.w + 30 && y > b.y && y < b.y + b.h + 110)) && !bushes.some(b => dist(b.x, b.y, x, y) < 62) : rectFree(x - 22, y - 22, 44, 44, 14)) { trees.push({ x, y, cr: 13, s: .8 + r() * .5, type: z.trees ? pick(z.trees, r) : z.tree, fruit: r() < .25, zone: zi, ph: r() * TAU, j: (r() - .5) * .22, v: Math.floor(r() * 3) }); n++; }
    }
    // buissons (cachettes)
    if (!z.trees) for (let n = 0, t = 0; n < z.nbush && t < 400; t++) {
      const x = z.x + 60 + r() * (maxX - z.x - 120), y = z.y + 60 + r() * (z.h - 120);
      if (rectFree(x - 30, y - 30, 60, 60, 6) && !bushes.some(b => dist(b.x, b.y, x, y) < 90)) { bushes.push({ x, y, r: 30 + r() * 8, zone: zi, berry: r() < .4 }); n++; }
    }
    // décor
    for (let n = 0; n < 120; n++) {
      const x = z.x + r() * (maxX - z.x), y = z.y + r() * z.h;
      if (nearRoad(x, y, 46) || inReserved(x, y, 30)) continue;
      const t = r();
      const grassy = ['grass', 'meadow', 'forest', 'marsh'].includes(z.ground);
      decor.push({ x, y, type: grassy ? (t < .45 ? 'flower' : t < .65 ? 'rock' : 'tuft') : (t < .55 ? 'rock' : t < .75 ? 'pebbles' : 'tuft'), c: pick(z.flowers ? z.flowers : z.ground === 'forest' ? ['#e8e0f0', '#c8b8e0', '#f0d080'] : ['#e86a7a', '#f0cc5a', '#f4f0e6', '#a88ad0', '#e8904a', '#7aa8e0'], r), s: .7 + r() * .6, n: 3 + Math.floor(r() * 4) });
    }
  });
  genScenery(); genMacro(); genRelief();
}
// ---- relief peint : collines, prairies, mares, rochers posés au sol (décor sans collision)
const relief = [];
const RELIEF_W = { hill_big: 250, hill_small: 150, meadow: 150, flowerhill: 230, mound: 120, rocks: 110, pond: 170, cliff: 180 };
function genRelief() {
  relief.length = 0;
  const r = mulberry32(4242), kinds = ['hill_big', 'hill_small', 'hill_small', 'meadow', 'meadow', 'flowerhill', 'mound', 'rocks', 'pond', 'cliff'];
  ZONES.forEach(z => {
    if (!['grass', 'meadow', 'forest'].includes(z.ground)) return;
    const maxX = z.water ? WATER.x - 60 : z.x + z.w;
    for (let n = 0, placed = 0; n < 90 && placed < 7; n++) {
      const k = kinds[(r() * kinds.length) | 0], w = RELIEF_W[k] * (.85 + r() * .3);
      const x = z.x + w / 2 + 20 + r() * (maxX - z.x - w - 40), y = z.y + 80 + r() * (z.h - 140);
      if (blocked(x, y, w * .45) || nearRoad(x, y, w * .5 + 40) || inReserved(x, y, w * .5 + 30)) continue;
      if (dist(x, y, DEPOSIT.x, DEPOSIT.y) < 260 || RELAYS.some(q => dist(x, y, q.x, q.y) < 220)) continue;
      if (relief.some(o => dist(x, y, o.x, o.y) < (w + o.w) * .55)) continue;
      if (fields.some(f => x > f.x - w * .6 && x < f.x + f.w + w * .6 && y > f.y - w * .45 && y < f.y + f.h + w * .45)) continue;
      relief.push({ k, x, y, w, f: r() < .5 ? -1 : 1 }); placed++;
    }
  });
}
// ---- relief et éléments de décor propres à chaque région
function genScenery() {
  const r = mulberry32(7777);
  const spot = (zi, w, h, tries = 40) => {
    const z = ZONES[zi], maxX = z.water ? WATER.x - 30 : z.x + z.w;
    for (let t = 0; t < tries; t++) {
      const x = z.x + 40 + r() * (maxX - z.x - 80 - w), y = z.y + 50 + r() * (z.h - 90 - h);
      if (rectFree(x, y, w, h, 12) && !props.some(p => Math.abs(p.x - x) < 30 && Math.abs(p.y - y) < 24) && !bushes.some(b => dist(b.x, b.y, x + w / 2, y + h / 2) < 40)) return { x: x + w / 2, y: y + h };
    }
    return null;
  };
  const add = (zi, t, n, w = 30, h = 20, extra = {}) => { for (let i = 0; i < n; i++) { const p = spot(zi, w, h); if (p) props.push(Object.assign({ t, x: p.x, y: p.y, zone: zi, s: .85 + r() * .35, v: Math.floor(r() * 3), f: r() < .5 ? 1 : -1, ph: r() * TAU }, extra)); } };
  const hill = (zi, n, rmin, rmax, col, rock) => { const z = ZONES[zi]; for (let i = 0; i < n; i++) hills.push({ x: z.x + 80 + r() * (z.w - 160), y: z.y + 80 + r() * (z.h - 160), rx: rmin + r() * (rmax - rmin), ry: (rmin + r() * (rmax - rmin)) * .55, col, rock, zone: zi }); };
  // clôtures autour des champs cultivés décoratifs
  for (const f of fields) {
    const gap = 46, mid = f.x + f.w / 2;
    props.push({ t: 'fenceH', x: f.x - 8, y: f.y - 6, len: f.w + 16, zone: f.zone });
    props.push({ t: 'fenceH', x: f.x - 8, y: f.y + f.h + 8, len: f.w / 2 + 8 - gap / 2, zone: f.zone });
    props.push({ t: 'fenceH', x: mid + gap / 2, y: f.y + f.h + 8, len: f.w / 2 + 8 - gap / 2, zone: f.zone });
    props.push({ t: 'fenceV', x: f.x - 8, y: f.y + f.h + 8, len: f.h + 14, zone: f.zone });
    props.push({ t: 'fenceV', x: f.x + f.w + 8, y: f.y + f.h + 8, len: f.h + 14, zone: f.zone });
  }
  // tas de bois et tonneaux à côté des maisons
  for (const b of rects) {
    if ((b.kind === 'house' || b.kind === 'cabin' || b.kind === 'barn') && r() < .6) { const x = b.x + b.w + 22, y = b.y + b.h; if (rectFree(x - 14, y - 16, 28, 18, 4)) props.push({ t: r() < .6 ? 'woodpile' : 'barrel', x, y, zone: b.zone, s: .9 + r() * .2, v: Math.floor(r() * 3), f: 1 }); }
  }
  // Village : prairies rurales
  add(0, 'hay', 3, 34, 24); add(0, 'cart', 2, 60, 30); add(0, 'lamp', 3, 14, 14); add(0, 'boulder', 3, 30, 22);
  // Marché : animé et commerçant
  add(1, 'crates', 9, 34, 26); add(1, 'barrel', 7, 20, 20); add(1, 'cart', 3, 60, 30); add(1, 'lamp', 7, 14, 14); add(1, 'banner', 4, 20, 14);
  const stalls = rects.filter(b => b.kind === 'stall');
  let nb = 0;
  for (let i = 0; i < stalls.length && nb < 7; i++) for (let j = i + 1; j < stalls.length && nb < 7; j++) {
    const a = stalls[i], b = stalls[j], d = dist(a.x, a.y, b.x, b.y);
    if (d > 110 && d < 300 && r() < .5) { props.push({ t: 'bunting', x: a.x + a.w / 2, y: Math.max(a.y, b.y) + 60, x1: a.x + a.w / 2, y1: a.y - 30, x2: b.x + b.w / 2, y2: b.y - 30, zone: 1, ph: r() * TAU }); nb++; }
  }
  // Ferme : agricole et vivante
  add(2, 'hay', 9, 34, 24); add(2, 'scarecrow', 3, 30, 20); add(2, 'cart', 2, 60, 30); add(2, 'boulder', 2, 30, 22);
  // Forêt : dense, sauvage, mystérieuse
  add(3, 'log', 9, 70, 22); add(3, 'fern', 34, 30, 18); add(3, 'stump', 9, 24, 18); add(3, 'shrooms', 14, 20, 12); add(3, 'boulder', 5, 30, 22);
  // Port : ambiance maritime
  add(4, 'crates', 12, 34, 26); add(4, 'barrel', 12, 20, 20); add(4, 'net', 4, 50, 20); add(4, 'anchor', 2, 30, 20); add(4, 'lamp', 4, 14, 14);
  if (rectFree(3170, 1030, 60, 50, 4)) props.push({ t: 'lighthouse', x: 3200, y: 1080, zone: 4, s: 1 });
  // Château : prestigieux
  add(5, 'hedge', 14, 70, 22); add(5, 'lamp', 9, 14, 14); add(5, 'banner', 6, 20, 14); add(5, 'statue', 4, 30, 24); add(5, 'flowerbed', 6, 60, 26);
  // Collines : relief marqué
  hill(6, 14, 140, 280, '#c9b06e'); add(6, 'hay', 10, 34, 24); add(6, 'boulder', 5, 30, 22); add(6, 'scarecrow', 2, 30, 20);
  // Montagne, Marais, Grotte, Neiges, Volcan
  hill(7, 10, 120, 240, '#8f9787', true); add(7, 'boulder', 16, 30, 22); add(7, 'log', 3, 70, 22); add(7, 'fern', 8, 30, 18);
  add(8, 'reeds', 30, 26, 16); add(8, 'log', 5, 70, 22); add(8, 'stump', 6, 24, 18); add(8, 'shrooms', 6, 20, 12);
  add(9, 'stalag', 24, 26, 18); add(9, 'shrooms', 12, 20, 12); add(9, 'boulder', 6, 30, 22);
  hill(10, 8, 120, 240, '#eef3f7'); add(10, 'snowman', 3, 26, 18); add(10, 'boulder', 8, 30, 22); add(10, 'woodpile', 2, 30, 18);
  hill(11, 8, 120, 220, '#4f4042', true); add(11, 'boulder', 12, 30, 22); add(11, 'vent', 7, 26, 18);
  // panneaux aux carrefours
  for (const [x, y] of [[770, 1500], [2070, 1500], [770, 3220], [2070, 3220], [770, 860], [2070, 860], [770, 4120], [2070, 4120], [770, 4830], [2070, 4830]]) props.push({ t: 'sign', x, y, zone: zoneAt(x, y), s: 1 });
  // Cerisiers : jardin japonais
  add(16, 'stonelantern', 9, 26, 20); add(16, 'bonsai', 5, 40, 22); add(16, 'bambooftn', 4, 40, 24); add(16, 'azalea', 14, 44, 24); add(16, 'steppingstones', 9, 50, 24); add(16, 'mossrock', 5, 40, 24); add(16, 'petals', 26, 50, 24);
  // Lavandes : champs violets, murets, brouettes
  for (const f of LAV_FIELDS) for (let yy = f.y + 52, j = 0; yy <= f.y + f.h; yy += 38, j++) for (let xx = f.x + 46; xx <= f.x + f.w - 40; xx += 78) props.push({ t: f.art, x: xx, y: yy, zone: f.zi, s: 1, v: 0, f: 1, ph: 0 });
  add(17, 'lavbarrow', 5, 50, 26); add(17, 'oldwall', 8, 80, 30); add(17, 'hay', 3, 34, 24); add(17, 'lavbush', 16, 30, 20); add(17, 'mossrock', 3, 40, 24);
  // Bambous : lanternes, fontaines, pandas de pierre
  add(18, 'paperlantern', 10, 26, 18); add(18, 'pandastatue', 4, 40, 26); add(18, 'bambooftn', 4, 40, 24); add(18, 'fern', 18, 30, 18); add(18, 'mossrock', 7, 40, 24); add(18, 'steppingstones', 8, 50, 24); add(18, 'mosslog', 4, 60, 24);
  // Cascades : rochers moussus et fougères
  add(19, 'mossrock', 20, 40, 24); add(19, 'mosslog', 8, 60, 24); add(19, 'fern', 20, 30, 18); add(19, 'steppingstones', 8, 50, 24); add(19, 'reeds', 10, 26, 16); add(19, 'azalea', 4, 44, 24);
  // Automne : tas de feuilles, champignons, paniers
  add(20, 'leafpile', 24, 50, 24); add(20, 'redshroom', 16, 26, 18); add(20, 'acornbasket', 7, 34, 22); add(20, 'autumnbush', 14, 46, 26); add(20, 'mosslog', 6, 60, 24); add(20, 'stump', 6, 24, 18); add(20, 'woodpile', 3, 30, 18); add(20, 'mossrock', 4, 40, 24);
  for (const [x, y] of [[-630, 1500], [-630, 2320], [-630, 520], [-630, 3220], [-630, 4120], [-630, 4830]]) props.push({ t: 'sign', x, y, zone: zoneAt(x, y), s: 1 });
  // Tulipes
  add(21, 'tulipcart', 5, 50, 26); add(21, 'woodenshoe', 4, 40, 24); add(21, 'milkcans', 5, 34, 24); add(21, 'hay', 2, 34, 24);
  // Lagon
  add(22, 'seashells', 14, 44, 22); add(22, 'surfboard', 6, 24, 18); add(22, 'sandcastle', 5, 44, 26); add(22, 'hibiscus', 9, 46, 26); add(22, 'treasurechest', 2, 44, 26);
  // Savane
  add(23, 'tallgrass', 30, 40, 22); add(23, 'termitemound', 7, 44, 24); add(23, 'sunstone', 7, 56, 26); add(23, 'drum', 5, 28, 20);
  // Jungle
  add(24, 'fern', 22, 30, 18); add(24, 'giantflower', 9, 48, 26); add(24, 'stoneidol', 5, 40, 24); add(24, 'hibiscus', 6, 46, 26); add(24, 'mosslog', 5, 60, 24); add(24, 'mossrock', 6, 40, 24); add(24, 'treasurechest', 1, 44, 26);
  // Fjord
  add(25, 'runestone', 7, 36, 24); add(25, 'snowpatch', 26, 60, 26); add(25, 'mossrock', 6, 40, 24); add(25, 'woodpile', 4, 30, 18); add(25, 'stump', 4, 24, 18);
  for (const [x, y] of [[-630, -520], [170, -680], [770, -520], [2070, -520], [3170, -520]]) props.push({ t: 'sign', x, y, zone: zoneAt(x, y), s: 1 });
  props.forEach(p => { if (!p.s) p.s = 1; if (!p.f) p.f = 1; if (p.v == null) p.v = 0; if (p.ph == null) p.ph = 0; });
}
function blocked(x, y, r) {
  if (x < X_MIN + r || y < Y_MIN + r || x > W_WORLD - r || y > H_WORLD - r) return true;
  for (const b of rects) {
    const cx = x < b.x ? b.x : x > b.x + b.w ? b.x + b.w : x, cy = y < b.y ? b.y : y > b.y + b.h ? b.y + b.h : y;
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy < r * r) return true;
  }
  for (const t of trees) { const dx = x - t.x, dy = y - t.y, rr = r + t.cr; if (dx * dx + dy * dy < rr * rr) return true; }
  return false;
}
function zoneAt(x, y) { for (let i = 0; i < ZONES.length; i++) { const z = ZONES[i]; if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return i; } return 0; }
const unlocked = i => S.den >= ZONES[i].lvl;
function playerBlocked(x, y, r) {
  if (blocked(x, y, r)) return true;
  for (const [ox, oy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!unlocked(zoneAt(x + ox, y + oy))) return true;
  return false;
}
function moveEnt(e, dx, dy, r, test) {
  if (dx && !test(e.x + dx, e.y, r)) e.x += dx;
  if (dy && !test(e.x, e.y + dy, r)) e.y += dy;
}
// déplacement du loup : s'il bute sur un obstacle (arbre, maison, rocher…), il glisse le long au lieu de s'arrêter net
function nearestTree(x, y) { let best = null, bd = 1e9; for (const t of trees) { const d = (t.x - x) ** 2 + (t.y - y) ** 2; if (d < bd) { bd = d; best = t; } } return best; }
function slideMove(e, dx, dy, r, test) {
  if (!dx && !dy) return;
  // déjà pris dans un obstacle (arbre qui apparaît sous lui, retour de sauvegarde…) : on le laisse en sortir
  if (test(e.x, e.y, r)) { if (!test(e.x + dx, e.y + dy, r * .5)) { e.x += dx; e.y += dy; } return; }
  if (!test(e.x + dx, e.y + dy, r)) { e.x += dx; e.y += dy; e.slideT = Math.max(0, (e.slideT || 0) - 1); return; }
  const l = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx);
  for (const deg of [15, 30, 45, 60, 75, 88]) {
    const c = [];
    for (const sg of [1, -1]) {
      const a = a0 + sg * deg * Math.PI / 180, nx = Math.cos(a) * l, ny = Math.sin(a) * l;
      if (!test(e.x + nx, e.y + ny, r)) c.push({ sg, nx, ny });
    }
    if (!c.length) continue;
    let pick = c[0];
    if (c.length > 1) {
      // on garde le même côté que la frame d'avant (pas d'hésitation), sinon on contourne par le côté le plus dégagé
      if (e.slideT > 0 && e.slideSg) pick = c.find(o => o.sg === e.slideSg) || c[0];
      else { const t = nearestTree(e.x, e.y); if (t) pick = c.reduce((A, B) => ((e.x + B.nx - t.x) ** 2 + (e.y + B.ny - t.y) ** 2 > (e.x + A.nx - t.x) ** 2 + (e.y + A.ny - t.y) ** 2 ? B : A)); }
    }
    e.x += pick.nx; e.y += pick.ny; e.slideSg = pick.sg; e.slideT = 12; return;
  }
  // coin vraiment fermé : on garde au moins le glissement sur un axe
  if (dx && !test(e.x + dx, e.y, r)) e.x += dx; else if (dy && !test(e.x, e.y + dy, r)) e.y += dy;
}
function randomSpot(zi, r = 16, tries = 30) {
  const z = ZONES[zi], maxX = z.water ? WATER.x - 30 : z.x + z.w;
  for (let i = 0; i < tries; i++) {
    const x = z.x + 40 + R() * (maxX - z.x - 80), y = z.y + 40 + R() * (z.h - 80);
    if (!blocked(x, y, r) && !inReserved(x, y, 30)) return { x, y };
  }
  return null;
}

/* ================= État de jeu ================= */
const G = {
  state: 'title', paused: false, adPause: false, time: 0, t: 0,
  cam: { x: 600, y: 1400 }, shake: 0,
  items: [], deal: null, dealTimer: 22, lure: null, floats: [], parts: [],
  rainT: 0, rainNext: 30, spawnT: 0, hudT: 0, saveT: 0, incomeAcc: 0,
  sessT: 0, giftIdx: 0, gifts: [], adBusy: false,
  chest: null, chestNext: 70 + R() * 60, caul: [], caulMsg: '', offline: false, offSum: {}, panelDirty: false, panelT: 0, lbT: 30,
  lastDoubleOffer: -999, lastFullHint: -99, zoneNow: -1, mmT: 0, hintT: 0, depositCount: 0,
};
const P = { x: 300, y: 1500, r: 15, face: 1, moving: false, stamina: 100, sprint: false,
  dashT: 0, dashCD: 0, dashX: 1, dashY: 0, lureCD: 0, shadowT: 0, shadowCD: 0, flairT: 0, flairCD: 0,
  stunT: 0, invT: 0, hidden: false, moved: 0 };
const guards = [], rivals = [];

function spawnNPCs() {
  ZONES.forEach((z, zi) => {
    const r = mulberry32(500 + zi);
    for (let k = 0; k < z.guards; k++) {
      let x = 0, y = 0, t = 0;
      do { x = z.x + 90 + r() * (z.w - 180); y = z.y + 90 + r() * (z.h - 180); t++; }
      while ((blocked(x, y, 20) || dist(x, y, DEPOSIT.x, DEPOSIT.y) < 520 || RELAYS.some(r => dist(x, y, r.x, r.y) < 350) || inReserved(x, y, 80) || (z.water && x > WATER.x - 40)) && t < 120);
      guards.push({ x, y, hx: x, hy: y, zone: zi, state: 'patrol', wx: x, wy: y, face: 1, t: r() * 10, lost: 0, timer: 0, chased: false,
        spd: 1 + z.tier * .03, det: 1 + z.tier * .03, moving: false });
    }
    if (zi === 0) {
      // un 2e chien au Village, visible dès le départ : pendant le tuto il patrouille sur la route sans poursuivre,
      // ensuite il garde le haut du Village comme les autres
      // (la bergerie occupe le coin à droite de la route : le chien vit plus à l'est et fait ses rondes du tuto sur la route du bas)
      let hx = 1200, hy = 1255;
      for (let t = 0; t < 40 && (blocked(hx, hy, 20) || inReserved(hx, hy, 80)); t++) { hx = 1130 + r() * 220; hy = 1180 + r() * 170; }
      guards.push({ x: 780, y: 1430, hx, hy, zone: 0, state: 'patrol', wx: 780, wy: 1430, face: 1, t: r() * 10, lost: 0, timer: 0, chased: false,
        spd: 1, det: 1, moving: false, intro: true });
    }
    const n = zi === 0 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const s = randomSpot(zi, 18, 80) || { x: z.x + z.w / 2, y: z.y + z.h / 2 };
      rivals.push({ x: s.x, y: s.y, zone: zi, e: z.rivals[k % z.rivals.length], wx: s.x, wy: s.y, face: 1, t: r() * 10, target: false, wait: 0, delay: 0 });
    }
  });
}

// un chien de garde en plus tous les 2 niveaux de tanière, dans les territoires débloqués (hors Village)
const bonusDogs = () => Math.floor(S.den / 2);
function syncBonusDogs(announce) {
  const want = bonusDogs(), have = guards.filter(g => g.bonus).length;
  const zs = ZONES.map((z, i) => i).filter(i => i > 0 && unlocked(i)).sort((a, b) => ZONES[b].lvl - ZONES[a].lvl);
  if (!zs.length) return;
  for (let k = have; k < want; k++) {
    const zi = zs[k % zs.length], z = ZONES[zi], r = mulberry32(7300 + k * 53);
    let x = 0, y = 0, t = 0;
    do { x = z.x + 90 + r() * (z.w - 180); y = z.y + 90 + r() * (z.h - 180); t++; }
    while ((blocked(x, y, 20) || dist(x, y, DEPOSIT.x, DEPOSIT.y) < 520 || RELAYS.some(q => dist(x, y, q.x, q.y) < 350) || inReserved(x, y, 80) || dist(x, y, P.x, P.y) < 400 || (z.water && x > WATER.x - 40)) && t < 150);
    guards.push({ x, y, hx: x, hy: y, zone: zi, state: 'patrol', wx: x, wy: y, face: 1, t: r() * 10, lost: 0, timer: 0, chased: false,
      spd: 1 + z.tier * .03, det: 1 + z.tier * .03, moving: false, bonus: true });
    if (announce) pSet(() => toast(L(`🐕 Un chien de garde de plus patrouille : ${z.ico} ${z.n}. Méfie-toi !`, `🐕 One more guard dog is on patrol: ${z.ico} ${z.n}. Watch out!`), 'bad', 4000), 2200);
  }
}

/* ================= Formules ================= */
const cos = () => (COSTUMES.find(c => c.id === S.costume) || COSTUMES[0]).b;
const bagCap = () => Math.floor((8 + 2 * (S.den - 1) + 3 * S.upg.bag) * (1 + deco('storage')));
const speed = () => 175 * (1 + .06 * S.upg.speed + (cos().speed || 0));
const magnetR = () => 34 + 12 * S.upg.magnet;
const stealth = () => Math.min(.75, .06 * S.upg.stealth + (cos().stealth || 0));
const valMul = () => (1 + .08 * S.upg.haggle + (cos().val || 0)) * (1 + (EV.coin || 0)) * (1 + (denBoost() - 1) * .5);
const luck = () => (cos().luck || 0) + (S.lvl - 1) * .012 + deco('rare');
function deco(k) { let v = 0; for (const d of DECOS) if (S.decos && S.decos[d.id]) v += d.b[k] || 0; return v; }
const adMult = () => WEV.adx3 ? 3 : 2;
const denIncome = () => Math.round(1.5 * Math.pow(S.den, 1.45) * 10) / 10;
const xpNeed = l => Math.round(40 * Math.pow(1.32, l - 1));
const upgCost = (u, l) => Math.round(u.base * Math.pow(1.6, l));
// améliorations du loup : jusqu'au niv. 10 à la tanière 8 (comme avant), puis +1 tous les 2 niveaux de tanière, jusqu'à 15 à la tanière 20
const UPG_CAP = 15;
const upgCapAt = d => d <= 8 ? Math.min(10, d + 2) : Math.min(UPG_CAP, 10 + Math.floor((d - 10) / 2) + 1);
const upgMax = () => upgCapAt(S.den);
const upgDenNeed = lv => { for (let d = 1; d <= DEN_MAX; d++) if (upgCapAt(d) >= lv) return d; return DEN_MAX; };
function denCost(l) {
  if (l > 19) { const b = denCost(19), d = l - 19; return { c: Math.round(b.c * Math.pow(1.28, d)), w: Math.round(b.w * Math.pow(1.12, d)), s: Math.round(b.s * Math.pow(1.1, d)) }; }
  if (l === 1) return { c: 60, w: 4, s: 0 };   // 1er agrandissement plus facile (presque aucun joueur n'y arrivait)
  return { c: Math.round(80 * Math.pow(1.85, l - 1)), w: Math.round(6 * Math.pow(1.5, l - 1)), s: l >= 2 ? Math.round(8 * Math.pow(1.65, l - 2)) : 0 }; }
const discCount = () => ITEM_KEYS.filter(k => S.disc[k]).length;

/* ================= Objets au sol ================= */
function rollItem(zi, minR = 0) {
  const z = ZONES[zi], LK = luck();
  const w = RARITY.map((r, i) => i < minR ? 0 : r.w * (i === 0 ? 1 : (1 + LK)) * (i === 3 ? (EV.leg || 1) * (1 + z.tier * .15) : 1) * (i === 2 ? 1 + z.tier * .08 : 1));
  let tot = w.reduce((a, b) => a + b, 0), x = R() * tot, rr = 0;
  for (let i = 0; i < 4; i++) { x -= w[i]; if (x <= 0) { rr = i; break; } }
  if (EV.cheese && rr <= 1 && R() < .25) return 'cheese';
  for (let k = rr; k >= 0; k--) { const list = z.items.filter(it => ITEMS[it].r === k); if (list.length) return pick(list); }
  return z.items[0];
}
function spawnItem(zi, x, y, kind) {
  const z = ZONES[zi];
  if (x == null) { const s = randomSpot(zi, 14); if (!s) return; x = s.x; y = s.y; }
  if (!kind) {
    const ingW = z.ings ? 3 : 0;
    const tw = 7 + z.res.wood + z.res.stone + z.res.coin + ingW, roll = R() * tw;
    kind = roll < 7 ? rollItem(zi) : roll < 7 + z.res.wood ? 'wood' : roll < 7 + z.res.wood + z.res.stone ? 'stone' : roll < 7 + z.res.wood + z.res.stone + z.res.coin ? 'coin' : pick(z.ings);
    if (ING[kind] && ING[kind].r >= 2 && !WEV.ing && R() < .4) kind = z.ings[0];
    if (z.legend && R() < .006) kind = z.legend;
    if (R() < .02 * (1 + deco('disc'))) { const sec = RECIPES.find(r => r.tier === 2 && r.zone === zi && !S.book[r.id] && !S.revealed[r.id]); if (sec && !G.items.some(o => o.k === 'scroll' && o.rid === sec.id)) { kind = 'scroll'; G.nextRid = sec.id; } }
  }
  const it = { x, y, k: kind, zone: zi, ph: R() * TAU, drop: 0 };
  if (kind === 'scroll') it.rid = G.nextRid;
  if (kind === 'wood' || kind === 'stone') it.a = 1 + Math.floor(R() * (1 + z.tier * .6)) + (kind === 'wood' && z.style === 'cabin' ? 1 : 0);
  if (kind === 'coin') it.a = 1 + z.tier * 2 + Math.floor(R() * 3);
  G.items.push(it); return it;
}
function maintainItems() {
  const counts = ZONES.map(() => 0);
  for (const it of G.items) counts[it.zone]++;
  ZONES.forEach((z, zi) => {
    if (!unlocked(zi)) return;
    const target = Math.round(z.w * z.h / 42000 * (zi === 0 ? 1.8 : 1));   // le Village, première zone, est bien garni
    let n = Math.min(3, target - counts[zi]);
    while (n-- > 0) spawnItem(zi);
  });
}

/* ================= Suivi / progression ================= */
function statVal(k) { return k === 'den' ? S.den : k === 'disc' ? discCount() : k === 'streak' ? S.daily.streak : k === 'lvl' ? S.lvl : k === 'bookpct' ? bookPct() : k === 'helperTypes' ? HELPERS.filter(h => S.helpers[h.id]).length : k === 'decoN' ? DECOS.filter(d => d.cost > 0 && S.decos[d.id]).length : k === 'cropTypes' ? Object.keys(S.cropH || {}).length : k === 'secretBook' ? RECIPES.filter(r => r.tier === 2 && S.book[r.id]).length : k === 'legendBook' ? RECIPES.filter(r => r.tier === 3 && S.book[r.id]).length : (S.stats[k] || 0); }
function track(k, a = 1) {
  S.stats[k] = (S.stats[k] || 0) + a;
  for (const q of S.quests.list) {
    if (q.k === k && !q.done) { q.p = Math.min(q.n, q.p + a); if (q.p >= q.n) { q.done = true; toast(L(`📜 Quête accomplie : ${q.txt}`, `📜 Quest complete: ${q.txt}`), 'gold'); sfx('quest'); } }
  }
  checkAch(); updateBadges();
}
function checkAch() {
  checkVictory();
  for (const a of ACH) {
    if (S.ach[a.id]) continue;
    if (statVal(a.k) >= a.g) { S.ach[a.id] = true; S.bones += a.b; toast(L(`🏆 Succès : ${a.n} (+${a.b} 🦴)`, `🏆 Achievement: ${a.n} (+${a.b} 🦴)`), 'gold'); sfx('quest'); }
  }
}
function addCoins(a) { S.coins += a; S.stats.coinsEarned += a; checkAch(); }
function addXP(a) {
  S.xp += Math.round(a * (1 + deco('xp')));
  while (S.xp >= xpNeed(S.lvl)) {
    S.xp -= xpNeed(S.lvl); S.lvl++; S.bones += 1;
    toast(L(`⭐ Niveau ${S.lvl} ! Le loup gagne en ruse (+1 🦴)`, `⭐ Level ${S.lvl}! The wolf grows craftier (+1 🦴)`), 'gold'); sfx('level'); confetti(P.x, P.y - 40, 40);
  }
  checkAch();
}
function checkZoneSets() {
  ZONES.forEach((z, zi) => {
    if (S.zoneSets[zi]) return;
    if (z.items.every(k => S.disc[k])) { S.zoneSets[zi] = true; S.bones += 5; addCoins(200 * (z.tier + 1)); toast(L(`📖 Aliments « ${z.n} » tous trouvés ! +5 🦴 +${200 * (z.tier + 1)} 🪙`, `📖 All "${z.n}" foods found! +5 🦴 +${200 * (z.tier + 1)} 🪙`), 'legend'); sfx('legend'); }
  });
}

/* ================= Actions joueur ================= */
function pickup(it) {
  if (it.k === 'scroll') {
    const r = RMAP[it.rid]; if (!r || S.book[r.id] || S.revealed[r.id]) return true;
    S.revealed[r.id] = true; sfx('legend'); confetti(it.x, it.y, 60); G.shake = 8;
    popup(L(`<div class="big-e">📜</div><h2>Parchemin secret !</h2><p>En explorant ${ZONES[it.zone].n}, le loup a trouvé la recette secrète :</p><h2>${r.e} ${r.n}</h2><p class="sub">${Object.keys(r.in).map(k => info(k).e + ' ' + info(k).n).join(' + ')}</p><p class="sub">Prépare-la dans l'Atelier légendaire pour l'inscrire au Livre.</p>`, `<div class="big-e">📜</div><h2>Secret scroll!</h2><p>While exploring ${ZONES[it.zone].n}, the wolf found the secret recipe:</p><h2>${r.e} ${r.n}</h2><p class="sub">${Object.keys(r.in).map(k => info(k).e + ' ' + info(k).n).join(' + ')}</p><p class="sub">Cook it in the Legendary workshop to write it in the Book.</p>`), [{ label: L('Génial !', 'Great!'), cls: 'orange' }]);
    return true;
  }
  if (it.k === 'coin') {
    addCoins(it.a);
    if (it.rain) {
      G.rainCnt = (G.rainCnt || 0) + 1; G.rainGot = (G.rainGot || 0) + it.a;
      if (it.big) { floatText(it.x, it.y - 10, `💰 JACKPOT +${it.a}`, '#ffe066', 1.5); sfx('jackpot'); confetti(it.x, it.y, 26, ['#ffd34a', '#fff3b0', '#e8a52a']); G.shake = Math.max(G.shake, 6); }
      else { floatText(it.x, it.y, `+${it.a}`, '#ffd34a', 1 + Math.min(.5, G.rainCnt / 80)); tone(900 + Math.min(G.rainCnt, 50) * 22, .07, 'square', .035); }
      sparkle(it.x, it.y, '#ffe27a', 5);
      return true;
    }
    floatText(it.x, it.y, `+${it.a} 🪙`, '#ffd34a'); sfx('coin'); return true;
  }
  if (S.bag.length >= bagCap()) return false;
  if (it.k === 'wood' || it.k === 'stone') {
    S.bag.push({ k: it.k, a: it.a }); track(it.k, it.a);
    floatText(it.x, it.y, `+${it.a} ${RES[it.k].e}`, '#fff'); sfx('pick'); return true;
  }
  if (ING[it.k]) {
    const d = ING[it.k], cm = comboPick(it); S.bag.push({ k: it.k, m: cm }); orderPick(it);
    if (!S.seen[it.k]) { S.seen[it.k] = 1; toast(L(`🧺 Nouvel ingrédient : ${d.e} ${d.n}`, `🧺 New ingredient: ${d.e} ${d.n}`), 'r' + d.r); }
    if (d.leg) { track('legres'); S.bones += 1; toast(L(`🌟 RESSOURCE LÉGENDAIRE ! ${d.e} ${d.n} (+1 🦴)`, `🌟 LEGENDARY RESOURCE! ${d.e} ${d.n} (+1 🦴)`), 'legend'); sfx('legend'); G.shake = 10; confetti(it.x, it.y, 50); }
    else if (d.r >= 1) { sfx('rare'); sparkle(it.x, it.y, RARITY[d.r].c, 14); } else sfx('pick');
    floatText(it.x, it.y, d.e + ' ' + d.n + (cm > 1 ? ` ×${+cm.toFixed(1)}` : ''), RARITY[d.r].c);
    return true;
  }
  const d = ITEMS[it.k], cm = comboPick(it); S.bag.push({ k: it.k, m: cm }); orderPick(it);
  const isNew = !S.disc[it.k]; S.disc[it.k] = (S.disc[it.k] || 0) + 1;
  track('pick'); defiEv('pick', 1, zoneAt(P.x, P.y));
  if (d.r >= 1) track('pickRare');
  if (d.r === 3) { track('legend'); S.bones += 1; toast(L(`✨ LÉGENDAIRE ! ${d.e} ${d.n} (+1 🦴)`, `✨ LEGENDARY! ${d.e} ${d.n} (+1 🦴)`), 'legend'); sfx('legend'); G.shake = 10; confetti(it.x, it.y, 50); }
  else if (d.r >= 1) { sfx('rare'); sparkle(it.x, it.y, RARITY[d.r].c, 14); } else sfx('pick');
  if (isNew) { if (d.r > 0 || !SMALL_UI()) toast(L(`📖 Nouveau : ${d.e} ${d.n} — ${RARITY[d.r].n}`, `📖 New: ${d.e} ${d.n} — ${RARITY[d.r].n}`), 'r' + d.r); checkZoneSets(); checkAch(); }
  floatText(it.x, it.y, d.e + ' ' + d.n + (cm > 1 ? ` ×${+cm.toFixed(1)}` : ''), RARITY[d.r].c);
  if (S.tut === 1) S.tut = 2;
  if (S.intro === 0) introAdvance(0);
  return true;
}
function deposit(at = DEPOSIT) {
  if (!S.bag.length) return;
  let coins = 0, wood = 0, stone = 0, xp = 0, n = 0, ning = 0, cbonus = 0;
  for (const it of S.bag) {
    const m = it.m || 1;
    if (it.k === 'wood') wood += it.a; else if (it.k === 'stone') stone += it.a;
    else if (ING[it.k] || (S.works.moulin && FOOD_KEEP.includes(it.k))) { addInv(it.k, 1); ning++; xp += 2; if (m > 1) { const b = Math.max(3, info(it.k).v) * (m - 1); cbonus += b; coins += b; } }
    else { const d = ITEMS[it.k]; let v = d.v; if (EV.cheese && it.k === 'cheese') v *= 1.2; coins += v * m; if (m > 1) cbonus += v * (m - 1); xp += Math.ceil(v / 2); n++; }
  }
  cbonus = Math.round(cbonus * valMul());
  coins = Math.round(coins * valMul());
  S.bag = []; S.wood += wood; S.stone += stone;
  addCoins(coins); addXP(Math.round(xp * (EV.xp || 1)));
  track('deposits'); if (coins) { track('depositValue', coins); defiEv('coins', coins); }
  const parts = []; if (coins) parts.push(`+${fmt(coins)} 🪙${cbonus > 0 ? L(` (dont combo +${fmt(cbonus)})`, ` (combo +${fmt(cbonus)})`) : ''}`); if (wood) parts.push(`+${wood} 🪵`); if (stone) parts.push(`+${stone} 🪨`); if (ning) parts.push(`+${ning} 🧺`);
  floatText(at.x, at.y - 60, parts.join('  '), '#ffd34a', 1.4);
  sfx('deposit'); confetti(at.x, at.y - 20, 24, ['#ffd34a', '#ffb21e', '#fff']);
  if (S.tut === 2) S.tut = 3;
  if (S.intro === 1) introAdvance(1);
  G.depositCount++;
  Tel.heistEnd(true, n + ning + (wood ? 1 : 0) + (stone ? 1 : 0), { coins: Math.min(coins, 1e6) });
  if (coins >= 60 && G.time - G.lastDoubleOffer > 150) {
    G.lastDoubleOffer = G.time;
    promptToast(L(`Butin vendu : ${parts.join(' ')}`, `Loot sold: ${parts.join(' ')}`), L('x2 ▶ pub', 'x2 ▶ ad'), () => Platform.rewarded(() => { addCoins(coins); toast(L(`💰 Butin doublé ! +${fmt(coins)} 🪙`, `💰 Loot doubled! +${fmt(coins)} 🪙`), 'gold'); sfx('deposit'); }));
  } else if (!SMALL_UI()) toast(L(`🏠 Butin vendu : ${parts.join(' ')}`, `🏠 Loot sold: ${parts.join(' ')}`));   // téléphone : le texte doré au-dessus de la tanière suffit
  save();
}
function dash() {
  if (P.dashCD > 0 || P.stunT > 0 || G.state !== 'play') return;
  let dx = P.ix || P.face, dy = P.iy || 0; const l = Math.hypot(dx, dy) || 1;
  P.dashX = dx / l; P.dashY = dy / l; P.dashT = .25; P.dashCD = POWERS[0].cd; P.invT = Math.max(P.invT, .35);
  sfx('dash'); track('dash');
  for (let i = 0; i < 10; i++) G.parts.push({ x: P.x, y: P.y - 10, vx: -P.dashX * 80 + (R() - .5) * 60, vy: -P.dashY * 80 + (R() - .5) * 60, t: 0, life: .4, c: '#fff', s: 6 });
}
function useLure() {
  if (!S.powers.lure) { toast(L('🔒 Débloque le Leurre dans la Garde-robe', '🔒 Unlock the Lure in the Wardrobe'), 'bad'); return; }
  if (P.lureCD > 0) return;
  const x = P.x - P.face * 60, y = P.y + 10;
  G.lure = { x: blocked(x, y, 8) ? P.x : x, y: blocked(x, y, 8) ? P.y : y, t: 7 };
  P.lureCD = POWERS[1].cd; track('lure'); sfx('click'); floatText(P.x, P.y - 50, L('🌭 Leurre !', '🌭 Lure!'), '#ff9f43');
}
function useShadow() {
  if (!S.powers.shadow) { toast(L('🔒 Débloque l\'Ombre dans la Garde-robe', '🔒 Unlock the Shadow in the Wardrobe'), 'bad'); return; }
  if (P.shadowCD > 0) return;
  P.shadowT = 4; P.shadowCD = POWERS[3].cd; sfx('dash');
}
function useFlair() {
  if (!S.powers.flair) { toast(L('🔒 Débloque le Flair dans la Garde-robe', '🔒 Unlock the Sniff in the Wardrobe'), 'bad'); return; }
  if (P.flairCD > 0) return;
  P.flairT = 12; P.flairCD = POWERS[2].cd; sfx('rare'); toast(L('👃 Le loup renifle les trésors… (regarde la mini-carte)', '👃 The wolf sniffs out treasures… (check the minimap)'));
}
function caught(g) {
  const n = Math.ceil(S.bag.length / 2);
  const lost = [];
  for (let i = 0; i < n; i++) lost.push(S.bag.splice(Math.floor(R() * S.bag.length), 1)[0]);
  P.stunT = .8; P.invT = 2.6; G.shake = 12;
  const a = Math.atan2(P.y - g.y, P.x - g.x);
  moveEnt(P, Math.cos(a) * 40, Math.sin(a) * 40, P.r, playerBlocked);
  g.state = 'gloat'; g.timer = 1.6; g.chased = false;
  track('caught'); defiEv('caught'); sfx('caught');
  if (S.bag.length) Tel.heistEnd(false, lost.length, { reason: 'caught', items_left: S.bag.length }); else Tel.heistEnd(false, lost.length, { reason: 'caught', items_left: 0 });
  floatText(P.x, P.y - 60, L('Ouaf ! Attrapé !', 'Woof! Caught!'), '#ff6b5a', 1.3);
  if (lost.length >= 3) promptToast(L(`🐕 Le chien t'a pris ${lost.length} objets !`, `🐕 The dog took ${lost.length} items!`), L('Récupérer le butin ▶ pub', 'Get my loot back ▶ ad'), () => Platform.rewarded(() => { S.bag.push(...lost); toast(L('🎒 Butin récupéré !', '🎒 Loot recovered!'), 'gold'); }), 'bad');
  else if (lost.length) toast(L(`🐕 Le chien t'a pris ${lost.length} objet${lost.length > 1 ? 's' : ''} !`, `🐕 The dog took ${lost.length} item${lost.length > 1 ? 's' : ''}!`), 'bad');
  else toast(L('🐕 Attrapé ! Heureusement, ton sac était vide…', '🐕 Caught! Luckily your bag was empty…'), 'bad');
}

/* ================= Bonnes affaires & événements ================= */
function spawnDeal() {
  const zs = ZONES.map((z, i) => i).filter(unlocked);
  const weighted = []; zs.forEach(i => { weighted.push(i); if (ZONES[i].style === 'stall') weighted.push(i, i); });
  for (let t = 0; t < 30; t++) {
    const zi = pick(weighted);
    let s = null;
    const blds = rects.filter(b => b.zone === zi && b.kind !== 'castle');
    if (blds.length && R() < .7) { const b = pick(blds); const x = b.x + b.w / 2, y = b.y + b.h + 34; if (!blocked(x, y, 16)) s = { x, y }; }
    if (!s) s = randomSpot(zi, 16);
    if (!s) continue;
    const d = dist(s.x, s.y, P.x, P.y);
    if (d < 380 || d > 1700) continue;
    G.deal = { x: s.x, y: s.y, zone: zi, t: 30, max: 30 };
    rivals.filter(r => r.zone === zi).sort((a, b) => dist(a.x, a.y, s.x, s.y) - dist(b.x, b.y, s.x, s.y)).slice(0, 2)
      .forEach((r, i) => { r.target = true; r.delay = 5 + i * 3; });
    toast(L(`📢 Bonne affaire ${ZONES[zi].n.replace(/^(Le|La|Les)\s/, m => ({ 'Le ': 'au ', 'La ': 'à la ', 'Les ': 'aux ' })[m])} ! Fonce avant les autres !`, `📢 Great deal in ${ZONES[zi].n}! Hurry before the others!`), 'gold');
    sfx('deal'); return;
  }
  G.dealTimer = 10;
}
function endDeal() { G.deal = null; for (const r of rivals) r.target = false; G.dealTimer = (28 + R() * 20) * (EV.deal || 1); }
function claimDeal() {
  const d = G.deal, z = ZONES[d.zone];
  const coins = Math.round((40 + S.den * 25 + z.tier * 30) * (1 + (cos().deal || 0)));
  addCoins(coins);
  const k = rollItem(d.zone, 1); S.bag.push({ k }); S.disc[k] = (S.disc[k] || 0) + 1;
  if (ITEMS[k].r === 3) { track('legend'); S.bones += 1; }
  track('pickRare');
  let bone = R() < .3 ? 1 : 0; S.bones += bone;
  track('deal');
  toast(L(`🛍️ Bonne affaire raflée ! +${coins} 🪙 + ${ITEMS[k].e} ${ITEMS[k].n}${bone ? ' + 1 🦴' : ''}`, `🛍️ Great deal grabbed! +${coins} 🪙 + ${ITEMS[k].e} ${ITEMS[k].n}${bone ? ' + 1 🦴' : ''}`), 'gold');
  sfx('deal'); confetti(d.x, d.y, 40); checkZoneSets();
  endDeal();
}
function confetti(x, y, n, cols) {
  cols = cols || ['#ff6b8a', '#ffd34a', '#6bd4ff', '#8fe36a', '#b98cff', '#ff9f43'];
  for (let i = 0; i < n; i++) { const a = R() * TAU, s = 80 + R() * 220; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, t: 0, life: .8 + R() * .6, c: pick(cols), s: 4 + R() * 4, g: 400, sq: true }); }
}
function sparkle(x, y, c, n) { for (let i = 0; i < n; i++) { const a = R() * TAU, s = 40 + R() * 90; G.parts.push({ x, y: y - 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: .6, c, s: 4 }); } }
function floatText(x, y, txt, c = '#fff', size = 1) { G.floats.push({ x, y: y - 20, txt, c, t: 0, size }); }

/* ================= Ferme & économie ================= */
const canCap = () => Math.floor((15 + 6 * S.fupg.can) * (1 + deco('storage')));   // 15 gouttes (5 cultures à 3 gouttes), +6 par amélioration
const plotCost = n => Math.round(120 * Math.pow(1.45, n - 4));
const fupgCost = (u, l) => Math.round(u.base * Math.pow(1.7, l));
const helperCost = (h, n) => Math.round(h.c * Math.pow(2.1, n));
const workLvl = id => (S.works[id] && S.works[id].lvl) || 0;
const workSpeed = id => (1 + .2 * (workLvl(id) - 1)) * (WEV.craft || 1) * denBoost() * (1 + deco('craft'));
const workQueue = id => 2 + workLvl(id);
const workUpCost = (b, l) => ({ c: Math.round(b.c * .8 * Math.pow(1.9, l)), w: Math.round(b.w * .6 * Math.pow(1.6, l)), s: Math.round(b.s * .6 * Math.pow(1.6, l)) });
const restoInterval = () => 24 / (1 + .3 * (workLvl('restaurant') - 1));
const bookCount = () => RECIPES.filter(r => S.book[r.id]).length;
const bookPct = () => Math.floor(bookCount() / RECIPES.length * 100);
const invQ = k => S.inv[k] || 0;
function addInv(k, n) {
  S.inv[k] = Math.max(0, (S.inv[k] || 0) + n);
  if (n > 0) { S.seen[k] = 1; if (G.offline) G.offSum[k] = (G.offSum[k] || 0) + n; }
}
const hasAll = m => Object.entries(m).every(([k, n]) => invQ(k) >= n);
/* ================= Grands bâtiments des nouveaux territoires (déc. 2026) =================
   Un chantier par territoire du sud. On le construit (3 niveaux, construction en temps réel),
   puis il produit tout seul, même hors ligne (12 h de stock max). On récolte en passant devant. */
const TB_LM = [0, 1, 2.2, 4], TB_CAP_H = 12, TB_TIME = [0, 120, 600, 1800];
const TBS = [
  { id: 'confiserie', zi: 12, n: L('Confiserie royale', 'Royal Confectionery'), e: '🍰', art: 'bakery', site: { x: 230, y: 4140, w: 230, h: 150 }, sc: 1.05,
    d: L('Produit beaucoup de pièces', 'Produces lots of coins'), rate: lv => ({ coins: 3000 * TB_LM[lv] }) },
  { id: 'caravane', zi: 13, n: L('Caravansérail', 'Caravanserai'), e: '🏺', art: 'warehouse', site: { x: 1160, y: 3700, w: 230, h: 150 }, sc: 1.05,
    d: L('Produit du bois et de la pierre', 'Produces wood and stone'), rate: lv => ({ wood: 250 * TB_LM[lv], stone: 500 * TB_LM[lv] }) },
  { id: 'observatoire', zi: 14, n: L('Observatoire des Nuages', 'Cloud Observatory'), e: '🌙', art: 'castle', site: { x: 2160, y: 3700, w: 200, h: 170 }, sc: .8,
    d: L('Produit des os dorés et des fragments', 'Produces golden bones and fragments'), rate: lv => ({ bones: 3 * TB_LM[lv], frag: .5 * TB_LM[lv] }) },
  { id: 'palais', zi: 15, n: L('Palais du Festin', 'Feast Palace'), e: '🏰', art: 'castle_full', site: { x: 2960, y: 3690, w: 300, h: 170 }, sc: 1.05,
    d: L('Produit des pièces et des graines exceptionnelles 🌠', 'Produces coins and exceptional seeds 🌠'), rate: lv => ({ coins: 1500 * TB_LM[lv], mythseed: [0, 1 / 24, 1 / 16, 1 / 10][lv] }) },
];
const TBMAP = Object.fromEntries(TBS.map(t => [t.id, t]));
const tbS = t => S.tb[t.id] || (S.tb[t.id] = { lv: 0, end: 0, t: 0, acc: {} });
const tbCost = (t, lv) => { const c = denCost(ZONES[t.zi].lvl), f = [0, .6, 1.6, 4][lv]; return { c: Math.round(c.c * f / 100) * 100, w: Math.round(c.w * f * .3), s: Math.round(c.s * f * .3) }; };
const tbFront = t => ({ x: t.site.x + t.site.w / 2, y: t.site.y + t.site.h + 26 });
const TB_RES = { coins: '🪙', wood: '🪵', stone: '🪨', bones: '🦴', frag: '🧩', mythseed: '🌠' };
// fin de chantier : on récolte d'abord la production de l'ancien niveau, puis le niveau monte
function tbCheck(t, now = nowMs()) {
  const st = tbS(t); if (!st.end || now < st.end) return;
  st.lv++; st.end = 0; st.t = now; Tel.send('progression_completed', { step_id: 'building', building: t.id, level: st.lv, den_level: S.den });
  if (G.state === 'play') { toast(L(`${t.e} ${t.n} : niveau ${st.lv} terminé !`, `${t.e} ${t.n}: level ${st.lv} done!`), 'gold', 3800); sfx('legend'); }
}
// 26/12 : une récolte par jour (une journée entière de production), et une récolte ramasse TOUS les grands bâtiments d'un coup
const tbReady = () => S.tbDay !== dayNum();
function tbPending(t) {
  const st = tbS(t); if (!st.lv || !tbReady()) return {};
  const r = t.rate(st.lv), o = {};
  for (const k in r) o[k] = Math.floor((st.acc[k] || 0) + r[k] * 24);
  return o;
}
function tbCollect(t, quiet) {
  if (!tbReady()) { if (!quiet) treeHint(L('⏳ Déjà récolté aujourd\'hui : la prochaine récolte des grands bâtiments, c\'est demain', '⏳ Already collected today: the next great-building harvest is tomorrow')); return false; }
  const tot = {};
  for (const b of TBS) {
    const st = tbS(b); if (!st.lv || !unlocked(b.zi)) continue;
    const r = b.rate(st.lv);
    for (const k in r) { st.acc[k] = (st.acc[k] || 0) + r[k] * 24; const n = Math.floor(st.acc[k]); st.acc[k] -= n; if (n) tot[k] = (tot[k] || 0) + n; }
    st.t = nowMs();
  }
  const got = [];
  for (const k in tot) {
    const n = tot[k];
    if (k === 'coins') addCoins(n); else if (k === 'wood') S.wood += n; else if (k === 'stone') S.stone += n; else if (k === 'bones') S.bones += n; else if (k === 'frag') S.frag += n; else addInv(k, n);
    got.push(`+${fmt(n)} ${TB_RES[k]}`);
  }
  S.tbDay = dayNum();
  if (got.length && !quiet) toast(L(`🏰 Récolte du jour de tous tes grands bâtiments : ${got.join(' ')}`, `🏰 Daily harvest from all your great buildings: ${got.join(' ')}`), 'gold', 4500);
  if (!quiet) {
    const f = tbFront(t);
    if (got.length) { floatText(f.x, f.y - 120, got.join('  '), '#ffd34a', 1.5); sfx('deposit'); confetti(f.x, f.y - 80, 26); if (got.some(g => g.includes('🌠'))) toast(L('🌠 Graine exceptionnelle ! Plante-la au Jardin des Merveilles (Vergers Sucrés).', '🌠 Exceptional seed! Plant it in the Wonder Garden (Candy Orchards).'), 'legend', 4500); }
    else treeHint(L('⏳ Rien à récolter pour l\'instant, reviens plus tard', '⏳ Nothing to collect yet, come back later'));
  }
  return got.length > 0;
}
function tbBuild(id) {
  const t = TBMAP[id]; if (!t || !unlocked(t.zi)) return; const st = tbS(t); if (st.end || st.lv >= 3) return;
  const c = tbCost(t, st.lv + 1); if (S.coins < c.c || S.wood < c.w || S.stone < c.s) { sfx('no'); return; }
  S.coins -= c.c; S.wood -= c.w; S.stone -= c.s; st.end = nowMs() + TB_TIME[st.lv + 1] * 1000;
  sfx('level'); toast(L(`🔨 Chantier lancé : ${t.n} niveau ${st.lv + 1} (${fmtDur(TB_TIME[st.lv + 1])})`, `🔨 Construction started: ${t.n} level ${st.lv + 1} (${fmtDur(TB_TIME[st.lv + 1])})`), 'gold', 3500);
  Tel.send('progression_started', { step_id: 'building', building: t.id, level: st.lv + 1, den_level: S.den }); save();
}
function tbUpdate() { const now = nowMs(); for (const t of TBS) tbCheck(t, now); }
function drawTB(b) {
  const t = TBMAP[b.id], st = tbS(t), s = t.site, cx = s.x + s.w / 2, bot = s.y + s.h, now = nowMs();
  ctx.fillStyle = 'rgba(120,85,45,.28)'; ctx.beginPath(); ctx.ellipse(cx, bot - 6, s.w * .6, 34, 0, 0, TAU); ctx.fill();
  let top = bot - 120;
  if (st.lv) { castShadow(s.x + 10, s.y, s.w - 20, s.h, 80, .22); if (ART[t.art]) top = drawArtW(t.art, cx, bot + 6, s.w * t.sc); }
  if (st.end) {
    if (ART.construction) top = Math.min(top, drawArtW('construction', cx + (st.lv ? s.w * .32 : 0), bot + 8, st.lv ? 120 : s.w * .9));
    const p = 1 - Math.max(0, st.end - now) / (TB_TIME[st.lv + 1] * 1000);
    ctx.fillStyle = '#e6d6b5'; ctx.fillRect(cx - 60, bot + 54, 120, 8); ctx.fillStyle = '#f08a24'; ctx.fillRect(cx - 60, bot + 54, 120 * p, 8); ctx.strokeStyle = OUT; ctx.lineWidth = 1.2; ctx.strokeRect(cx - 60, bot + 54, 120, 8);
  }
  // panneau devant le bâtiment (toujours visible, même sous un grand toit)
  const sy = bot + 12, label = st.end ? `🔨 ${fmtDur((st.end - now) / 1000)}` : st.lv ? '★'.repeat(st.lv) + '☆'.repeat(3 - st.lv) : unlocked(t.zi) ? L('🔨 À construire', '🔨 To build') : L(`🔒 Tanière ${ZONES[t.zi].lvl}`, `🔒 Den ${ZONES[t.zi].lvl}`);
  ctx.fillStyle = '#e9c08a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(cx - 82, sy, 164, 36, 8); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#5a3315';
  ctx.font = '900 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(t.n.toUpperCase(), cx, sy + 11);
  ctx.font = '900 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(label.replace(EMO_RE, '').trim(), cx, sy + 25);
  if (!st.lv && !st.end) { ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4; for (const px of [s.x + 20, s.x + s.w - 20]) { ctx.beginPath(); ctx.moveTo(px, bot); ctx.lineTo(px, bot - 50); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(s.x + 20, bot - 40); ctx.lineTo(s.x + s.w - 20, bot - 40); ctx.stroke(); }
  // production prête : bulle au-dessus
  if (st.lv) { const pd = tbPending(t), k = Object.keys(pd).find(k => pd[k] > 0); if (k) { const by = Math.max(top, s.y - 120) - 10 + Math.sin(G.t * 3) * 3; ell(cx, by, 18, 18, '#fff8e6'); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke(); drawEmo(TB_RES[k], 22, cx, by); } }
}
function tbHTML() {
  const now = nowMs();
  let h = L(`<div class="box" id="s-tb" style="margin-top:14px"><h2>🔨 Grands bâtiments des territoires</h2><p class="sub">Chaque territoire du sud a son chantier. Construis-le, puis améliore-le jusqu'au niveau 3 : il produit tout seul, même quand tu n'es pas là. <b>Une récolte par jour</b> (une journée entière de production) : passe devant n'importe lequel et tu récoltes <b>tous tes grands bâtiments d'un coup</b>.</p></div>`,
    `<div class="box" id="s-tb" style="margin-top:14px"><h2>🔨 Great territory buildings</h2><p class="sub">Each southern territory has a building site. Build it, then upgrade it up to level 3: it produces on its own, even while you're away. <b>One harvest a day</b> (a full day of production): walk past any of them to collect <b>all your great buildings at once</b>.</p></div>`);
  h += '<div class="grid">';
  for (const t of TBS) {
    const st = tbS(t), open = unlocked(t.zi), r = t.rate(Math.max(1, st.lv)), nx = st.lv + 1, c = nx <= 3 ? tbCost(t, nx) : null, z = ZONES[t.zi];
    const prod = Object.entries(r).map(([k, v]) => `${fmt(Math.round(v * 24 * 10) / 10)} ${TB_RES[k]}`).join(' · ') + L(' par jour', ' a day');
    const pd = tbPending(t), pend = Object.entries(pd).filter(([, v]) => v > 0).map(([k, v]) => `${fmt(v)} ${TB_RES[k]}`).join(' ');
    let act;
    if (!open) act = `<button class="btn small" disabled>🔒 ${L('Tanière', 'Den')} ${z.lvl}</button>`;
    else if (st.end) act = `<button class="btn small" disabled>🔨 ${fmtDur((st.end - now) / 1000)}</button>`;
    else if (!c) act = `<button class="btn small" disabled>MAX</button>`;
    else act = `<button class="btn small orange" data-act="tbbuild" data-id="${t.id}" ${S.coins >= c.c && S.wood >= c.w && S.stone >= c.s ? '' : 'disabled'}>${st.lv ? '⬆️' : '🔨'} ${fmt(c.c)} 🪙 · ${fmt(c.w)} 🪵 · ${fmt(c.s)} 🪨</button>`;
    h += `<div class="ucard${open ? '' : ' locked'}" id="s-tb-${t.id}"><div class="top"><div class="ic">${t.e}</div><div><b>${t.n}</b><div class="lv">${'★'.repeat(st.lv)}${'☆'.repeat(3 - st.lv)} · ${z.ico} ${z.n}</div></div></div>
      <p class="sub" style="margin:4px 0">${t.d}. ${L('Niveau', 'Level')} ${Math.max(1, st.lv)} : <b>${prod}</b>${st.lv ? (pend ? L(` · prêt : <b>${pend}</b>`, ` · ready: <b>${pend}</b>`) : L(' · récolté aujourd\'hui, prochaine récolte demain', ' · collected today, next harvest tomorrow')) : ''}</p>${act}</div>`;
  }
  return h + '</div>';
}

/* ================= Magasin de troc (25/12) =================
   On échange n'importe quel produit contre un autre selon sa valeur.
   « Valeur de nécessité » : le troqueur recherche 3 produits par jour (+50 % quand on les donne),
   un produit dont on a énormément vaut un peu moins, et il prend une petite marge sur ce qu'il donne. */
const TROC_RES = { wood: { n: L('Bois', 'Wood'), e: '🪵', v: 8 }, stone: { n: L('Pierre', 'Stone'), e: '🪨', v: 12 } };
const trocInfo = k => TROC_RES[k] || info(k);
const trocQ = k => k === 'wood' ? S.wood : k === 'stone' ? S.stone : invQ(k);
function trocAdd(k, n) { if (k === 'wood') S.wood += n; else if (k === 'stone') S.stone += n; else addInv(k, n); }
const trocVal = k => Math.max(1, trocInfo(k).v || 1);
const TROC_NO_GET = new Set([...SEEDS_SP, 'goldwheat']);   // les graines rares et le blé d'or ne s'obtiennent pas au troc
function trocWanted() {
  const pool = [...new Set(['wood', 'stone', ...Object.keys(S.inv).filter(k => info(k).v > 0 && !TROC_NO_GET.has(k))])].sort();
  const r = mulberry32(dayNum() * 7919), out = [];
  while (out.length < Math.min(3, pool.length)) { const k = pool[Math.floor(r() * pool.length)]; if (!out.includes(k)) out.push(k); }
  return out;
}
// valeur d'un produit donné : +50 % s'il est recherché, -20 % si on en a plus de 200 (le troqueur en a déjà plein)
const trocGiveVal = (k, W) => trocVal(k) * (W.includes(k) ? 1.5 : 1) * (trocQ(k) > 200 ? .8 : 1);
const trocGetCost = (k, W = []) => trocVal(k) * 1.2 * (W.includes(k) ? 1.5 : 1);   // ce qui est recherché coûte aussi plus cher à obtenir (pas de boucle d'échanges gagnante)
const trocOut = (give, get, n, W) => Math.floor(n * trocGiveVal(give, W) / trocGetCost(get, W));
function trocHTML() {
  const W = trocWanted(), T = G.troc || (G.troc = { give: null, get: null, n: 1 });
  const giveList = [...new Set(['wood', 'stone', ...Object.keys(S.inv)])].filter(k => trocQ(k) > 0 && trocInfo(k).v > 0);
  const getList = [...new Set(['wood', 'stone', ...Object.keys(S.inv), ...CROPS.filter(cropAvail).map(c => c.out)])].filter(k => trocInfo(k).v > 0 && !TROC_NO_GET.has(k));
  if (T.give && !giveList.includes(T.give)) T.give = null;
  const maxN = T.give ? trocQ(T.give) : 0; T.n = Math.max(1, Math.min(T.n, maxN || 1));
  const chip = (k, sel, act, q) => { const d = trocInfo(k); return `<button class="seed ${sel ? 'on' : ''}" data-act="${act}" data-id="${k}" title="${d.n}">${d.e}<small>${q !== undefined ? fmt(q) : d.n}</small>${W.includes(k) && act === 'trocgive' ? '<b class="tw">+50%</b>' : ''}</button>`; };
  let h = L(`<div class="box" id="s-troc"><h2>🔄 Magasin de troc</h2><p class="sub">Échange n'importe quel produit contre un autre selon sa valeur. Le troqueur garde une petite part (20 %). Ce qu'il <b>recherche aujourd'hui</b> vaut <b>+50 %</b> quand tu le donnes (et coûte plus cher à obtenir) : ${W.map(k => `${trocInfo(k).e} ${trocInfo(k).n}`).join(', ')}. Un produit dont tu as plus de 200 vaut un peu moins.</p></div>`,
    `<div class="box" id="s-troc"><h2>🔄 Barter shop</h2><p class="sub">Trade any product for another based on its value. The trader keeps a small share (20%). What he <b>wants today</b> is worth <b>+50%</b> when you give it (and costs more to get): ${W.map(k => `${trocInfo(k).e} ${trocInfo(k).n}`).join(', ')}. A product you have more than 200 of is worth a bit less.</p></div>`);
  h += `<div class="box"><h3>${L('1. Tu donnes', '1. You give')}</h3><div class="row troc">${giveList.length ? giveList.map(k => chip(k, T.give === k, 'trocgive', trocQ(k))).join('') : L('<p class="sub">Rien à échanger pour l\'instant.</p>', '<p class="sub">Nothing to trade yet.</p>')}</div></div>`;
  h += `<div class="box"><h3>${L('2. Tu reçois', '2. You get')}</h3><div class="row troc">${getList.filter(k => k !== T.give).map(k => chip(k, T.get === k, 'trocget')).join('')}</div></div>`;
  if (T.give && T.get) {
    const out = trocOut(T.give, T.get, T.n, W), need1 = Math.ceil(trocGetCost(T.get, W) / trocGiveVal(T.give, W)), dg = trocInfo(T.give), dr = trocInfo(T.get);
    h += `<div class="box troc-deal"><h3>${L('3. L\'échange', '3. The deal')}</h3>
      <div class="row">${[-10, -1].map(d => `<button class="btn small" data-act="trocn" data-id="${d}">${d}</button>`).join('')}<input class="qty" type="number" inputmode="numeric" min="1" max="${trocQ(T.give)}" value="${T.n}" data-qty="troc" aria-label="${L('Quantité', 'Quantity')}">${[1, 10].map(d => `<button class="btn small" data-act="trocn" data-id="${d}">+${d}</button>`).join('')}<button class="btn small" data-act="trocn" data-id="max">Max</button></div>
      <p style="font-size:18px;margin:10px 0"><b id="troc-ng">${fmt(T.n)} ${dg.e}</b> ${dg.n} ➜ <b id="troc-out">${fmt(out)} ${dr.e}</b> ${dr.n}</p>
      <p class="sub">${L(`Il faut ${need1} ${dg.e} pour 1 ${dr.e}.`, `It takes ${need1} ${dg.e} for 1 ${dr.e}.`)}</p>
      <button class="btn orange" id="troc-go" data-act="trocgo" ${out >= 1 ? '' : 'disabled'}>🔄 ${L('Échanger', 'Trade')}</button></div>`;
  }
  return h;
}
function trocAct(act, id) {
  const T = G.troc || (G.troc = { give: null, get: null, n: 1 }), W = trocWanted();
  if (act === 'trocgive') { if (T.give !== id) T.n = 1; T.give = id; if (T.get === id) T.get = null; T.n = Math.min(Math.max(T.n, 1), trocQ(id)) || 1; }
  if (act === 'trocget') T.get = id;
  if (act === 'trocn') { const mx = T.give ? trocQ(T.give) : 1; T.n = id === 'max' ? mx : Math.max(1, Math.min(mx, T.n + Number(id))); }
  if (act === 'trocgo' && T.give && T.get && T.n <= trocQ(T.give)) {
    const out = trocOut(T.give, T.get, T.n, W); if (out < 1) { sfx('no'); return; }
    trocAdd(T.give, -T.n); trocAdd(T.get, out); sfx('coin'); track('troc');
    toast(L(`🔄 Échange : ${fmt(T.n)} ${trocInfo(T.give).e} ➜ ${fmt(out)} ${trocInfo(T.get).e}`, `🔄 Trade: ${fmt(T.n)} ${trocInfo(T.give).e} ➜ ${fmt(out)} ${trocInfo(T.get).e}`), 'gold');
    T.n = 1; updateHUD(); save();   // le compteur repart de 1 après chaque échange
  }
}

/* ================= Défis du loup (déc. 2026) =================
   30 défis chronométrés, débloqués dans l'ordre (1 étoile au précédent + niveau de tanière requis).
   Objectif calculé au lancement selon le sac et les territoires du joueur ; 1 ★ à l'objectif, 2 ★ à ×1,5, 3 ★ à ×2.
   Les récompenses ne sont données que pour les étoiles nouvelles. */
const DEFI_TYPES = {
  pick:    { e: '🍎', t: 90,  n: L('Vol éclair', 'Lightning heist'),     d: (g, z) => L(`Vole ${g} aliments`, `Steal ${g} foods`) },
  coins:   { e: '💰', t: 150, n: L('Gros butin', 'Big loot'),            d: (g, z) => L(`Dépose ${fmt(g)} 🪙 de butin à la tanière`, `Deposit ${fmt(g)} 🪙 of loot at the den`) },
  zone:    { e: '🗺️', t: 120, n: L('Raid ciblé', 'Targeted raid'),       d: (g, z) => L(`Vole ${g} aliments dans ${ZONES[z].ico} ${ZONES[z].n}`, `Steal ${g} foods in ${ZONES[z].ico} ${ZONES[z].n}`) },
  clean:   { e: '🐺', t: 150, n: L('Raid sans faute', 'Flawless raid'),   d: (g, z) => L(`Dépose ${fmt(g)} 🪙 sans te faire attraper`, `Deposit ${fmt(g)} 🪙 without getting caught`) },
  harvest: { e: '🌾', t: 180, n: L('Moisson express', 'Express harvest'), d: (g, z) => L(`Fais ${g} récoltes`, `Make ${g} harvests`) },
};
const DEFI_ORDER = ['pick', 'coins', 'zone', 'harvest', 'clean'];
const DEFIS = Array.from({ length: 30 }, (_, i) => {
  const req = Math.min(20, 1 + Math.floor(i * 19 / 29)), type = DEFI_ORDER[i % DEFI_ORDER.length];
  let zone = 0; ZONES.forEach((z, zi) => { if (zi < 16 && z.lvl <= req && z.lvl >= ZONES[zone].lvl) zone = zi; });
  return { i, req, type, zone, hard: 1 + (i % 5) * .04 + Math.floor(i / 5) * .03 };
});
const defiStars = i => (S.defis && S.defis.st[i]) || 0;
const defiOpen = i => i === 0 || (defiStars(i - 1) >= 1 && S.den >= DEFIS[i].req) || (defiStars(i) > 0);
function defiGoal(D) {
  const z = ZONES[D.type === 'zone' ? D.zone : ZONES.reduce((b, zz, zi) => unlocked(zi) && zz.lvl >= ZONES[b].lvl ? zi : b, 0)];
  const avgV = z.items.reduce((s, k) => s + (ITEMS[k] ? ITEMS[k].v : 5), 0) / z.items.length;
  if (D.type === 'pick') return Math.max(5, Math.round(bagCap() * .8 * D.hard));
  if (D.type === 'zone') return Math.max(4, Math.round(bagCap() * .6 * D.hard));
  if (D.type === 'harvest') return Math.max(3, Math.round((3 + S.den * .5) * D.hard));
  const v = bagCap() * avgV * valMul() * (D.type === 'clean' ? .7 : 1) * D.hard;
  return Math.max(30, Math.round(v / 5) * 5);
}
function defiStart(i) {
  const D = DEFIS[i]; if (!D || !defiOpen(i) || G.defi) return;
  G.defi = { i, type: D.type, zone: D.zone, goal: defiGoal(D), p: 0, t: DEFI_TYPES[D.type].t, fail: false };
  Tel.send('progression_started', { step_id: 'challenge', challenge: i + 1, den_level: S.den });
  toast(L(`🏅 Défi ${i + 1} lancé : ${DEFI_TYPES[D.type].d(G.defi.goal, D.zone)} !`, `🏅 Challenge ${i + 1} started: ${DEFI_TYPES[D.type].d(G.defi.goal, D.zone)}!`), 'gold', 3500);
  sfx('quest');
}
function defiEv(kind, a, zi) {
  const d = G.defi; if (!d || d.fail) return;
  if (kind === 'caught' && d.type === 'clean') { d.fail = true; defiEnd(L('Attrapé par un chien !', 'Caught by a dog!')); return; }
  if ((d.type === 'pick' && kind === 'pick') || (d.type === 'zone' && kind === 'pick' && zi === d.zone) || (d.type === 'harvest' && kind === 'harvest') || ((d.type === 'coins' || d.type === 'clean') && kind === 'coins')) {
    d.p += a; if (d.p >= d.goal * 2) defiEnd();
  }
}
function defiTick(dt) {
  const d = G.defi; if (!d) return;
  d.t -= dt; if (d.t <= 0) { d.t = 0; defiEnd(); }
}
function defiEnd(why) {
  const d = G.defi; if (!d) return; G.defi = null;
  const D = DEFIS[d.i], st = d.fail ? 0 : d.p >= d.goal * 2 ? 3 : d.p >= d.goal * 1.5 ? 2 : d.p >= d.goal ? 1 : 0;
  const old = defiStars(d.i), gain = Math.max(0, st - old);
  if (st > old) S.defis.st[d.i] = st;
  const coins = gain ? Math.round(denCost(D.req).c * .2 * gain) : 0, bones = gain;
  if (coins) addCoins(coins); if (bones) S.bones += bones;
  const myth = st === 3 && old < 3 && d.i >= 14 ? 1 : 0; if (myth) addInv('mythseed', 1);
  Tel.send(st ? 'progression_completed' : 'progression_failed', Object.assign({ step_id: 'challenge', challenge: d.i + 1, stars: st, den_level: S.den, progress_pct: Math.min(200, Math.round(100 * d.p / d.goal)) }, st ? {} : { reason: d.fail ? 'caught' : 'time_up' }));
  const stars = '⭐'.repeat(st) + '☆'.repeat(3 - st);
  if (st) {
    sfx('legend'); confetti(P.x, P.y - 30, 40);
    const nxt = DEFIS[d.i + 1], nxtTxt = nxt && old === 0 ? (S.den >= nxt.req ? L(`<p>Défi ${d.i + 2} débloqué !</p>`, `<p>Challenge ${d.i + 2} unlocked!</p>`) : L(`<p class="sub">Défi ${d.i + 2} : tanière niv ${nxt.req} requise.</p>`, `<p class="sub">Challenge ${d.i + 2}: den level ${nxt.req} required.</p>`)) : '';
    popup(L(`<div class="big-e">🏅</div><h2>Défi ${d.i + 1} réussi !</h2><h2>${stars}</h2><p>${fmt(Math.floor(d.p))} / ${fmt(d.goal)} (★★ à ${fmt(Math.ceil(d.goal * 1.5))}, ★★★ à ${fmt(d.goal * 2)})</p>${gain ? `<p><b>+${fmt(coins)} 🪙 · +${bones} 🦴${myth ? ' · +1 🌠 Graine exceptionnelle' : ''}</b></p>` : '<p class="sub">Pas de nouvelle étoile cette fois.</p>'}${nxtTxt}`,
      `<div class="big-e">🏅</div><h2>Challenge ${d.i + 1} cleared!</h2><h2>${stars}</h2><p>${fmt(Math.floor(d.p))} / ${fmt(d.goal)} (★★ at ${fmt(Math.ceil(d.goal * 1.5))}, ★★★ at ${fmt(d.goal * 2)})</p>${gain ? `<p><b>+${fmt(coins)} 🪙 · +${bones} 🦴${myth ? ' · +1 🌠 Exceptional seed' : ''}</b></p>` : '<p class="sub">No new star this time.</p>'}${nxtTxt}`), [{ label: L('Super !', 'Great!'), cls: 'orange' }]);
  } else {
    sfx('caught');
    popup(L(`<div class="big-e">⏳</div><h2>Défi ${d.i + 1} raté</h2><p>${why || 'Temps écoulé !'} ${fmt(Math.floor(d.p))} / ${fmt(d.goal)}</p><p class="sub">Retente-le depuis le menu 🏅 Défis.</p>`,
      `<div class="big-e">⏳</div><h2>Challenge ${d.i + 1} failed</h2><p>${why || 'Time is up!'} ${fmt(Math.floor(d.p))} / ${fmt(d.goal)}</p><p class="sub">Try again from the 🏅 Challenges menu.</p>`), [{ label: L('Rejouer', 'Retry'), cls: 'orange', fn: () => defiStart(d.i) }, { label: L('Plus tard', 'Later') }]);
  }
  save(); renderDefi();
}
function renderDefi() {
  const el = $('#defi'); if (!el) return; const d = G.defi;
  if (!d || G.state !== 'play') { clsT(el, 'hidden', true); return; }
  clsT(el, 'hidden', false);
  const ty = DEFI_TYPES[d.type], pct = Math.min(100, d.p / (d.goal * 2) * 100), st = d.p >= d.goal * 2 ? 3 : d.p >= d.goal * 1.5 ? 2 : d.p >= d.goal ? 1 : 0;
  const html = `<div class="o-top"><i>🏅</i><div><b>${L('Défi', 'Challenge')} ${d.i + 1} · ${ty.d(d.goal, d.zone)}</b><small>${fmt(Math.floor(d.p))}/${fmt(d.goal)} · ${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</small></div><span class="${d.t < 15 ? 'urg' : ''}">${Math.ceil(d.t)}s</span></div><div class="o-bar"><i style="width:${pct}%"></i><u style="left:50%"></u><u style="left:75%"></u></div>`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
  const o = $('#order'), oh = !o.classList.contains('hidden');
  const top = oh ? (o.offsetTop + o.offsetHeight + 6) + 'px' : '';
  if (el._top !== top) { el._top = top; el.style.top = top; }
}
function defiPanel() {
  const total = DEFIS.reduce((s, D) => s + defiStars(D.i), 0);
  let h = L(`<div class="box"><h2>🏅 Défis du loup</h2><p class="sub">Des missions chronométrées. Atteins l'objectif pour 1 ⭐, ×1,5 pour 2 ⭐, ×2 pour 3 ⭐. Chaque nouvelle étoile rapporte des pièces et 1 🦴. Un défi se débloque avec 1 ⭐ au précédent et le bon niveau de tanière.</p><p><b>${total} / ${DEFIS.length * 3} ⭐</b></p></div>`,
    `<div class="box"><h2>🏅 Wolf challenges</h2><p class="sub">Timed missions. Reach the goal for 1 ⭐, ×1.5 for 2 ⭐, ×2 for 3 ⭐. Each new star gives coins and 1 🦴. A challenge unlocks with 1 ⭐ on the previous one and the right den level.</p><p><b>${total} / ${DEFIS.length * 3} ⭐</b></p></div>`);
  if (G.defi) h += `<div class="box" style="border-left:4px solid #ffb21e"><b>${L('Défi en cours', 'Challenge in progress')} : ${G.defi.i + 1}</b> · ${Math.ceil(G.defi.t)}s <button class="btn small" data-act="defiquit">${L('Abandonner', 'Give up')}</button></div>`;
  let shown = 0;
  for (const D of DEFIS) {
    const st = defiStars(D.i), open = defiOpen(D.i), ty = DEFI_TYPES[D.type];
    if (!open && shown > 0 && D.i > 0 && !defiOpen(D.i - 1)) break;   // on montre le prochain verrouillé, pas toute la liste
    shown++;
    const goal = open ? defiGoal(D) : 0;
    const lock = !open ? (defiStars(D.i - 1) < 1 ? L(`🔒 1 ⭐ au défi ${D.i} d'abord`, `🔒 1 ⭐ on challenge ${D.i} first`) : L(`🔒 Tanière niv ${D.req}`, `🔒 Den level ${D.req}`)) : '';
    h += `<div class="ucard${open ? '' : ' locked'}"><div class="top"><div class="ic">${ty.e}</div><div><b>${D.i + 1}. ${ty.n}</b><div class="lv">${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</div></div></div>
      <p class="sub" style="margin:6px 0">${open ? ty.d(goal, D.zone) + ` · ⏱️ ${ty.t}s` : lock}</p>
      ${open ? `<button class="btn small${st ? '' : ' orange'}" data-act="defi" data-id="${D.i}" ${G.defi ? 'disabled' : ''}>${st ? L('Rejouer', 'Replay') : L('Lancer', 'Start')}</button>` : ''}</div>`;
  }
  return h;
}
function weekPts(n) { if (S.week.n !== weekNum()) S.week = { n: weekNum(), pts: 0, got: [] }; S.week.pts += n; }
function recipeAvail(r) { return r.tier === 0 || (r.tier === 1 && S.recipesKnown[r.id]) || (r.tier === 2 && (S.book[r.id] || S.revealed[r.id])) || (r.tier === 3 && (S.den >= r.den || S.book[r.id])); }
function renown() { return Math.floor(S.stats.coinsEarned / 50 + bookCount() * 400 + S.den * 250 + S.lvl * 40 + (S.stats.craft || 0) * 3 + (S.stats.secret || 0) * 600); }

const denBoost = () => 1 + .05 * Math.max(0, S.den - 10) + (S.den >= 12 ? .1 : 0) + (S.den >= 14 ? .1 : 0) + (S.den >= 15 ? .15 : 0);
const cropOf = p => CMAP[p.c] || CMAP.wheat;
const cropAvail = c => c.home || unlocked(c.zi);
const GROW_MULT = 6; // temps de pousse doublé le 25/12 (blé : 4 min 30 par stade, 13 min 30 en tout) ; un seul arrosage suffit pour toute la pousse
// nouveaux joueurs : la première récolte du tutoriel pousse 4 fois plus vite, puis 2 fois plus vite jusqu'à la tanière niv 4
// pousse très rapide au début (rythme), puis un peu plus lente à chaque niveau de tanière, jusqu'au rythme normal à la tanière 9
const GROW_EARLY = [8, 4, 3.4, 2.9, 2.4, 2, 1.7, 1.4, 1.2];
const growMult = () => GROW_MULT / (S.ftut < 3 ? 8 : GROW_EARLY[S.den] || 1);
const growTime = (c = CMAP.wheat) => c.t * growMult() / (1 + .1 * S.fupg.grow) / (WEV.grow || 1) / denBoost();
const fieldPlotCost = (zi, own) => Math.round(300 * Math.pow(1.6, own - FIELD_FREE) * (1 + ZONES[zi].tier * .5));
function fieldList(all) {
  const FLS = [{ id: 'home', zi: 0, name: L('Ferme du Loup', 'Wolf\'s Farm'), plots: S.plots, own: S.plotsOwned, sel: S.homeSel, rect: FARM, pr: plotRect, well: WELL }];
  for (const f of FIELDS) {
    if (!all && !unlocked(f.zi)) continue;
    const st = S.fields[f.zi];
    FLS.push({ id: f.zi, zi: f.zi, name: L('Champ ' + ZONES[f.zi].n.replace(/^(Le|La|Les)\s/, m => ({ 'Le ': 'du ', 'La ': 'de la ', 'Les ': 'des ' })[m]), `${ZONES[f.zi].n.replace(/^The /, '')} field`), plots: st.plots, own: st.own, sel: st.sel, rect: f.rect, pr: i => fPlotRect(f, i), well: f.well });
  }
  for (const f of PATCHES) {
    if (!all && !unlocked(f.zi)) continue;
    const st = S.patches[f.id] || (S.patches[f.id] = { plots: [] });
    while (st.plots.length < PATCH_N) st.plots.push({ s: -1, w: false, p: 0, c: f.crop });
    FLS.push({ id: f.id, zi: f.zi, patch: true, name: L('Potager', 'Garden'), plots: st.plots, own: PATCH_N, sel: st.sel || f.crop, rect: f.rect, pr: i => patchPlotRect(f, i), well: null });
  }
  return FLS;
}
// potagers : culture locale + toutes les graines déjà débloquées à la ferme (on peut désormais changer de graine)
const fieldCrops = f => f.id === 'home' ? CROPS.filter(cropAvail) : f.patch ? CROPS.filter(c => c.zi === f.zi || cropAvail(c)) : CROPS.filter(c => c.zi === f.zi);
function setSel(f, cid) { if (f.patch) { (S.patches[f.id] || (S.patches[f.id] = { plots: [] })).sel = cid; return; } if (f.id === 'home') S.homeSel = cid; else S.fields[f.id].sel = cid; }
function plant(f, i, cid) { const p = f.plots[i]; p.c = cid || f.sel || 'wheat'; p.s = 0; p.w = false; p.p = 0; p.age = 0; }
// une récolte mûre qui n'est pas ramassée fane au bout de 15 heures (7 minutes avant le 25/12)
const ROT_TIME = 15 * 3600, rotTime = c => ROT_TIME;
const WILT = 1 - 1800 / ROT_TIME; // avertissement ⚠️ pendant les 30 dernières minutes
// un seul arrosage pour toute la pousse, mais il coûte 3 doses : l'arrosoir se vide au même rythme qu'avant (1 dose par stade)
const waterCost = () => S.ftut < 3 ? 1 : 3;   // tuto : 1 dose
function waterPlot(p, free) {
  if (p.s < 0 || p.s >= 3 || p.w) return false;
  if (!free) { const k = waterCost(); if (S.water < k) return false; S.water -= k; }
  p.w = true; p.p = 0; track('water'); return true;
}
function harvest(f, i, auto) {
  const p = f.plots[i]; if (p.s !== 3) return;
  const c = cropOf(p), native = f.id !== 'home' && c.zi === f.zi;
  let y = 2 + Math.floor(R() * 2) + S.fupg.yield + (WEV.yield || 0) + (native ? 1 : 0);
  const hb = deco('harvest'); y = Math.floor(y * (1 + hb) + R());
  if (p.rare) y *= 3;
  const crit = R() < deco('crit'); if (crit) y *= 2;
  addInv(c.out, y); track('harvest'); defiEv('harvest', 1); if (f.id !== 'home') track('regionHarvest'); weekPts(1);
  const first = !S.cropH[c.id]; S.cropH[c.id] = (S.cropH[c.id] || 0) + 1;
  if (first) { if (!G.offline) toast(L(`🌱 Nouvelle culture récoltée : ${c.e} ${c.n} !`, `🌱 New crop harvested: ${c.e} ${c.n}!`), 'gold'); checkCropSets(); checkAch(); }
  const wasRare = p.rare; p.s = -1; p.w = false; p.p = 0; p.rare = false;
  if (R() < .02 + .004 * S.fupg.yield + (wasRare ? .25 : 0)) { addInv('goldwheat', 1); track('legres'); if (!G.offline) { toast(L('🌟 Blé d\'or ! Une ressource légendaire a poussé dans ton champ', '🌟 Golden wheat! A legendary resource grew in your field'), 'legend'); sfx('legend'); } }
  if (auto) { plant(f, i, c.id); if (!G.offline) { const r = f.pr(i); floatText(r.x + r.w / 2, r.y, `+${y} ${info(c.out).e} 🦔`, '#ffd34a', .8); } }
  else if (!G.offline) {
    const r = f.pr(i); floatText(r.x + r.w / 2, r.y, `+${y} ${info(c.out).e}${crit ? L(' CRITIQUE !', ' CRITICAL!') : native ? L(' (terroir +1)', ' (local +1)') : ''}`, crit ? '#ff9f43' : '#ffd34a', crit ? 1.3 : 1); sfx('pick'); sparkle(r.x + r.w / 2, r.y + 30, '#ffd34a', 10);
    if (y >= 3 && G.time - (G.lastHarvAd || -999) > 75) { G.lastHarvAd = G.time; const m = adMult(); promptToast(`${info(c.out).e} +${y} ${info(c.out).n}`, L(`x${m} ▶ pub`, `x${m} ▶ ad`), () => Platform.rewarded(() => { addInv(c.out, y * (m - 1)); toast(L(`🌾 Récolte x${m} : +${y * (m - 1)} ${info(c.out).e}`, `🌾 Harvest x${m}: +${y * (m - 1)} ${info(c.out).e}`), 'gold'); })); }
  }
  if (S.ftut === 2) S.ftut = 3;
}
function checkCropSets() {
  FIELDS.forEach(f => {
    if (S.cropSets[f.zi]) return;
    const cs = CROPS.filter(c => c.zi === f.zi);
    if (cs.every(c => S.cropH[c.id])) { S.cropSets[f.zi] = true; S.bones += 3; addCoins(150 * (ZONES[f.zi].tier + 1)); if (!G.offline) { toast(L(`🌿 Herbier « ${ZONES[f.zi].n} » complet ! +3 🦴`, `🌿 "${ZONES[f.zi].n}" herbarium complete! +3 🦴`), 'legend'); sfx('legend'); } }
  });
}
function enqueue(rid, silent) {
  const r = RMAP[rid], w = S.works[r.b];
  if (!w || w.build > 0 || !recipeAvail(r) || w.jobs.length >= workQueue(r.b) || !hasAll(r.in)) { if (!silent) sfx('no'); return false; }
  for (const [k, n] of Object.entries(r.in)) addInv(k, -n);
  w.jobs.push({ r: rid, p: 0 });
  if (!silent) sfx('click');
  return true;
}
function finishCraft(rid) {
  const r = RMAP[rid];
  addInv(rid, 1); if (R() < deco('crit')) { addInv(rid, 1); if (!G.offline) toast(L(`✨ Fabrication critique : ${r.e} ${r.n} x2 !`, `✨ Critical craft: ${r.e} ${r.n} x2!`), 'gold'); } track('craft'); weekPts(r.tier === 3 ? 30 : r.tier === 2 ? 5 : 2); if (r.tier === 3) track('legendCraft');
  const first = !S.book[rid];
  S.book[rid] = (S.book[rid] || 0) + 1;
  if (first) { if (r.tier === 2) track('secret'); checkAch(); if (!G.offline) { toast(L(`📕 Nouvelle recette dans le Livre : ${r.e} ${r.n} !`, `📕 New recipe in the Book: ${r.e} ${r.n}!`), 'legend'); sfx('legend'); } }
  if (rid === 'farine' && S.ftut === 3) S.ftut = 4;
  G.panelDirty = true;
}
// 26/12 : le restaurant ne vend que le surplus : il garde toujours RESTO_KEEP exemplaires de chaque recette pour tes fabrications
const RESTO_KEEP = 10;
const restoMenu = () => Object.keys(S.inv).filter(k => RMAP[k] && !S.keep[k] && k !== 'farine' && S.inv[k] > RESTO_KEEP);
function restoSell() {
  let best = null;
  for (const k in S.inv) { const r = RMAP[k]; if (!r || S.keep[k] || k === 'farine' || S.inv[k] <= RESTO_KEEP) continue; if (!best || r.v > RMAP[best].v) best = k; }
  if (!best) return;
  addInv(best, -1);
  const c = Math.round(RMAP[best].v * 1.6 * (WEV.resto || 1) * (1 + (cos().val || 0)) * denBoost());
  if (G.offline) G.offSum.coins = (G.offSum.coins || 0) + c;
  addCoins(c); track('restoSold'); weekPts(1);
  if (!G.offline) { const b = workRect(4); floatText(b.x + b.w / 2, b.y - 30, `${RMAP[best].e} +${fmt(c)} 🪙`, '#ffd34a'); }
  G.panelDirty = true;
}
// limites de stock des animaux aides : sans elles, ils produisaient à l'infini (demande du 25/12)
const AUTO_CAP = 50, CROP_CAP = 100, FLOUR_CAP = 20, WHEAT_KEEP = 20;
const queuedOf = rid => BUILDINGS.reduce((n, b) => n + ((S.works[b.id] && S.works[b.id].jobs) || []).filter(j => j.r === rid).length, 0);
function helperFull(h) {
  if (h.prod) return invQ(h.prod) >= AUTO_CAP;
  if (h.id === 'squirrel') return invQ('farine') + queuedOf('farine') >= FLOUR_CAP || invQ('wheat') < WHEAT_KEEP + 3;
  if (h.id === 'hedgehog') { const FL = fieldList(); let any = false; for (const f of FL) for (let i = 0; i < f.own; i++) { const p = f.plots[i]; if (p.s === 3 || p.s === 4 || p.s === -1) { const c = cropOf(p); if (!c || invQ(c.out) < CROP_CAP) any = true; } } return !any && FL.some(f => f.plots.slice(0, f.own).some(p => p.s === 3)); }
  if (h.id === 'owl') return !owlPool().length;
  return false;
}
function owlPool() { const pool = []; ZONES.forEach((z, i) => { if (unlocked(i) && z.ings) z.ings.forEach(k => pool.push(k)); }); FOOD_ING.forEach(k => pool.push(k)); CROPS.filter(cropAvail).forEach(c => pool.push(c.out)); return pool.filter(k => invQ(k) < AUTO_CAP); }
function helperAct(h) {
  if (h.prod) { if (invQ(h.prod) < AUTO_CAP) addInv(h.prod, 1); return; }
  if (h.id === 'frog') {   // 26/12 : toutes les parcelles assoiffées d'un coup, puis 20 min de pause
    let n = 0; for (const f of fieldList()) for (let i = 0; i < f.own; i++) if (waterPlot(f.plots[i], true)) n++;
    if (n && !G.offline && G.state === 'play') toast(L(`🐸 La grenouille a arrosé ${n} parcelle${n > 1 ? 's' : ''}`, `🐸 The frog watered ${n} plot${n > 1 ? 's' : ''}`));
    return;
  }
  if (h.id === 'hedgehog') {
    const FL = fieldList();
    for (const f of FL) for (let i = 0; i < f.own; i++) if (f.plots[i].s === 3 && invQ(cropOf(f.plots[i]).out) < CROP_CAP) { harvest(f, i, true); return; }
    for (const f of FL) for (let i = 0; i < f.own; i++) if (f.plots[i].s === 4) { f.plots[i].s = -1; f.plots[i].age = 0; return; }
    for (const f of FL) for (let i = 0; i < f.own; i++) if (f.plots[i].s === -1) { plant(f, i); return; }
  }
  if (h.id === 'squirrel' && S.works.moulin && !helperFull(h) && enqueue('farine', true)) { const j = S.works.moulin.jobs[S.works.moulin.jobs.length - 1]; if (j) j.auto = 1; }
  if (h.id === 'owl') {
    const pool = owlPool(); if (pool.length) addInv(pick(pool), 1);
  }
}
function tickEconomy(dt) {
  for (const f of fieldList()) for (let i = 0; i < f.own; i++) {
    const p = f.plots[i];
    if (p.s === 3) { const rt = rotTime(cropOf(p)), a0 = p.age || 0; p.age = a0 + dt; if (a0 < rt * WILT && p.age >= rt * WILT) G.wiltN = (G.wiltN || 0) + 1; if (p.age >= rt) { p.s = 4; p.w = false; p.rare = false; G.witherN = (G.witherN || 0) + 1; } }
  }
  for (const f of fieldList()) for (let i = 0; i < f.own; i++) { const p = f.plots[i]; if (p.s >= 0 && p.s < 3 && p.w) { p.p += dt; if (p.p >= growTime(cropOf(p))) { p.s++; p.w = p.s < 3; p.p = 0; if (p.s === 3) p.age = 0; } } }
  for (const h of HELPERS) {
    const n = S.helpers[h.id] || 0; if (!n) continue;
    const iv = h.fixed ? h.int : h.int / n; S.hacc[h.id] = (S.hacc[h.id] || 0) + dt;
    let guard = 0; while (S.hacc[h.id] >= iv && guard++ < 50) { S.hacc[h.id] -= iv; helperAct(h); }
  }
  tickBuild(dt);
  for (const b of BUILDINGS) {
    const w = S.works[b.id]; if (!w || !w.jobs.length || w.build > 0) continue;
    w.jobs[0].p += dt * workSpeed(b.id);
    let guard = 0;
    while (w.jobs.length && w.jobs[0].p >= RMAP[w.jobs[0].r].t && guard++ < 50) { const over = w.jobs[0].p - RMAP[w.jobs[0].r].t; const done = w.jobs.shift(); finishCraft(done.r); if (w.jobs.length) w.jobs[0].p += over; }
  }
  // le restaurant vend tout seul à chaque client, mais seulement le surplus (il garde RESTO_KEEP de chaque recette)
  if (S.works.restaurant && !(S.works.restaurant.build > 0)) { S.restoAcc += dt; const iv = restoInterval(); let g2 = 0; while (S.restoAcc >= iv && g2++ < 50) { S.restoAcc -= iv; restoSell(); } }
}
function simulateOffline() {
  let el = Math.min(8 * 3600, (Date.now() - (S.lastSeen || Date.now())) / 1000);
  if (el < 30) return;
  G.offline = true; G.offSum = {};
  const step = el > 3600 ? 10 : 3;
  while (el > 0) { const d = Math.min(step, el); tickEconomy(d); el -= d; }
  G.offline = false;
}
function farmUpdate(dt) {
  const FL = fieldList();
  // puits (un par champ)
  if (S.water < canCap() && [...FL.filter(f => f.well).map(f => f.well), ...ORCHS.filter(o => unlocked(o.zi)).map(o => o.well)].some(w => dist(P.x, P.y, w.x + w.w / 2, w.y + w.h + 12) < 62)) {
    G.wellAcc = (G.wellAcc || 0) + dt;
    if (G.wellAcc > .18) { G.wellAcc = 0; S.water++; tone(500 + S.water * 40, .07, 'sine', .05); if (S.water === canCap()) floatText(P.x, P.y - 60, L('💧 Arrosoir plein !', '💧 Watering can full!'), '#6bd4ff'); }
  }
  G.farmCD = (G.farmCD || 0) - dt;
  if (G.farmCD <= 0) {
    outer: for (const f of FL) {
      if (!inRect(P.x, P.y, f.rect, 10)) continue;
      for (let i = 0; i < f.own; i++) {
        const r = f.pr(i); if (!inRect(P.x, P.y, r, 4)) continue;
        const p = f.plots[i];
        if (p.s === -1) { plant(f, i); sfx('pick'); floatText(r.x + r.w / 2, r.y, L(`${cropOf(p).e} Planté !${p.rare ? ' 🔆 x3' : ''}`, `${cropOf(p).e} Planted!${p.rare ? ' 🔆 x3' : ''}`), p.rare ? '#ffd34a' : '#8fe36a'); G.farmCD = .2; if (S.ftut === 0) S.ftut = 1; if (S.intro === 2) introAdvance(2); }
        else if (p.s === 3) { harvest(f, i); G.farmCD = .2; }
        else if (p.s === 4) { p.s = -1; p.age = 0; p.w = false; sfx('pick'); floatText(r.x + r.w / 2, r.y, L('🥀 Culture fanée arrachée', '🥀 Wilted crop pulled up'), '#c9a27a'); for (let k = 0; k < 8; k++) G.parts.push({ x: r.x + R() * r.w, y: r.y + R() * r.h, vx: (R() - .5) * 60, vy: -40 - R() * 40, g: 200, t: 0, life: .7, c: '#8a6a3a', s: 3 }); G.farmCD = .35; }
        else if (!p.w) {
          if (waterPlot(p)) { tone(900, .12, 'sine', .06); floatText(r.x + r.w / 2, r.y, '💧', '#6bd4ff'); G.farmCD = .2; if (S.ftut === 1) S.ftut = 2; for (let k = 0; k < 6; k++) G.parts.push({ x: r.x + R() * r.w, y: r.y + R() * 20, vx: 0, vy: 60, t: 0, life: .4, c: '#6bd4ff', s: 3 }); }
          else if (G.time - (G.lastWaterHint || -9) > 3) {
            G.lastWaterHint = G.time; floatText(P.x, P.y - 60, S.water > 0 ? L(`Il faut ${waterCost()} 💧 ! Va au puits`, `You need ${waterCost()} 💧! Go to the well`) : L('Arrosoir vide ! Va au puits 💧', 'Watering can empty! Go to the well 💧'), '#6bd4ff'); sfx('no');
            if (G.time - (G.lastWaterAd || -999) > 45) { G.lastWaterAd = G.time; promptToast(L('💧 Arrosoir vide !', '💧 Watering can empty!'), L('Remplir ▶ pub', 'Fill ▶ ad'), () => Platform.rewarded(() => { S.water = canCap(); toast(L('💧 Arrosoir rempli instantanément !', '💧 Watering can filled instantly!'), 'gold'); }), ''); }
          }
        }
        break outer;
      }
    }
    for (const o of ORCHS) if (G.farmCD <= 0 && unlocked(o.zi) && inRect(P.x, P.y, o.rect, 10)) for (let i = 0; i < orchS(o).own; i++) { const sp = treeSpot(o, i); if (dist(P.x, P.y, sp.x, sp.y + 10) < 48) { treeStep(o, i); break; } }
  }
  // bouton contextuel : atelier, ou choix de semence près du panneau d'un champ
  let ctxT = null, seedF = null;
  BUILDINGS.forEach((b, i) => { const r = workRect(i); if (dist(P.x, P.y, r.x + r.w / 2, r.y + r.h + 22) < 52) ctxT = b; });
  let orch = ctxT ? null : ORCHS.find(o => unlocked(o.zi) && dist(P.x, P.y, o.sign.x, o.sign.y + 20) < 75);
  const tbN = ctxT || orch ? null : TBS.find(t => unlocked(t.zi) && dist(P.x, P.y, tbFront(t).x, tbFront(t).y) < 90);
  if (tbN) { const st = tbS(tbN), pd = tbPending(tbN), any = Object.values(pd).some(v => v > 0); const txt = st.lv && any ? L(`${tbN.e} Récolter : ${tbN.n}`, `${tbN.e} Collect: ${tbN.n}`) : st.end ? L(`🔨 ${tbN.n} : chantier en cours`, `🔨 ${tbN.n}: under construction`) : st.lv ? L(`${tbN.e} ${tbN.n} ▸ améliorer`, `${tbN.e} ${tbN.n} ▸ upgrade`) : L(`🔨 ${tbN.n} : construire`, `🔨 ${tbN.n}: build`); if (btn0()._t !== txt) { btn0()._t = txt; btn0().textContent = txt; } dsT(btn0(), 'kind', 'tb'); dsT(btn0(), 'id', tbN.id); clsT(btn0(), 'hidden', false); return; }
  let merch = !ctxT && !orch && dist(P.x, P.y, MERCHANT.x, MERCHANT.y) < 70, garden = !ctxT && !merch && inRect(P.x, P.y, DECO_AREA);
  // pendant les deux premières étapes du tuto (pomme, dépôt), pas de bouton de semence : il cachait la consigne sur mobile
  if (!ctxT && !orch && !merch && !garden && S.intro >= 2) for (const f of FL) { const sx = f.id === 'home' ? f.rect.x + 300 : f.rect.x + f.rect.w / 2, sy = f.patch ? f.rect.y + 2 : f.rect.y + 14; if (dist(P.x, P.y, sx, sy) < (f.patch ? 55 : 70)) seedF = f; }
  const btn = $('#ctx-btn');
  if (ctxT) { const txt = S.works[ctxT.id] ? L(`${ctxT.e} Entrer : ${ctxT.n}`, `${ctxT.e} Enter: ${ctxT.n}`) : L(`🔨 ${ctxT.n} : construire`, `🔨 ${ctxT.n}: build`); if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'id', ctxT.id); dsT(btn, 'kind', 'work'); clsT(btn, 'hidden', false); }
  else if (orch) { const txt = `🌳 ${orch.n}`; if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'kind', 'orchard'); dsT(btn, 'id', orch.id); clsT(btn, 'hidden', false); }
  else if (merch) { const txt = L('🛒 Voir le marchand ambulant', '🛒 See the traveling merchant'); if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'kind', 'merchant'); clsT(btn, 'hidden', false); }
  else if (S.pup && inRect(P.x, P.y, { x: BERG.x, y: BERG.y + 20, w: BERG.w, h: BERG.h })) { const txt = L(`Nourrir le louveteau (viande : ${S.pupMeat})`, `Feed the pup (meat: ${S.pupMeat})`); if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'kind', 'pup'); clsT(btn, 'hidden', false); }
  else if (garden) { const txt = L('🏛️ Décorations du royaume', '🏛️ Realm decorations'); if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'kind', 'decos'); clsT(btn, 'hidden', false); }
  else if (seedF) { const c = CMAP[seedF.sel] || CMAP.wheat, txt = L(`🌱 Semence : ${c.e} ${c.n} ▸ changer`, `🌱 Seeds: ${c.e} ${c.n} ▸ change`); if (btn._t !== txt) { btn._t = txt; btn.textContent = txt; } dsT(btn, 'id', seedF.id); dsT(btn, 'kind', 'seed'); clsT(btn, 'hidden', false); }
  else clsT(btn, 'hidden', true);
}
function clsT(e, c, on) { if (e && e.classList.contains(c) !== on) e.classList.toggle(c, on); }   // ne touche le DOM que si ça change
function dsT(e, k, v) { v = String(v); if (e.dataset[k] !== v) e.dataset[k] = v; }
function txT(sel, v) { const e = $(sel); if (e && e._t !== v) { e._t = v; e.textContent = v; } }
const btn0 = () => $('#ctx-btn');
function ctxAction() {
  const btn = $('#ctx-btn'); audio();
  if (btn.dataset.kind === 'tb') { const t = TBMAP[btn.dataset.id]; if (!t) return; const st = tbS(t); if (st.lv && Object.values(tbPending(t)).some(v => v > 0)) { tbCollect(t); updateHUD(); save(); } else { G.focusSec = 's-tb-' + t.id; openPanel('works'); } return; }
  if (btn.dataset.kind === 'pup') { feedPup(); return; }
  if (btn.dataset.kind === 'orchard') { G.focusSec = 's-orch-' + btn.dataset.id; openPanel('farm'); return; }
  if (btn.dataset.kind === 'merchant' || btn.dataset.kind === 'decos') { openPanel(btn.dataset.kind); return; }
  if (btn.dataset.kind === 'seed') {
    const f = fieldList().find(x => String(x.id) === btn.dataset.id); if (!f) return;
    const cs = fieldCrops(f), i = cs.findIndex(c => c.id === f.sel), nx = cs[(i + 1) % cs.length];
    setSel(f, nx.id); sfx('click'); floatText(P.x, P.y - 60, `🌱 ${nx.e} ${nx.n}`, '#8fe36a'); btn._t = null; btn.textContent = '';
    return;
  }
  openWorks(btn.dataset.id);
}
function orchardHTML() {
  const now = nowMs();
  let h = L(`<div class="box" id="s-orch" style="margin-top:14px"><h2>🌳 Vergers magiques</h2>
    <p class="sub">Chaque graine spéciale se plante dans son verger et devient un arbre magnifique. Arrose-le, attends, puis reviens réclamer sa récolte. Après la récolte, l'arbre meurt : replante une graine. Chaque verger a ${ORCH_N} emplacements. Plus la graine est rare, plus l'attente est longue et plus la récompense est grosse.</p>
    <p class="sub">Graines : 🔆 <b>${invQ('rareseed')}</b> rare${invQ('rareseed') > 1 ? 's' : ''} · 💠 <b>${invQ('epicseed')}</b> épique${invQ('epicseed') > 1 ? 's' : ''} · 🌟 <b>${invQ('legseed')}</b> légendaire${invQ('legseed') > 1 ? 's' : ''} · 🌠 <b>${invQ('mythseed')}</b> exceptionnelle${invQ('mythseed') > 1 ? 's' : ''} (Palais du Festin, défis, marchand). On les achète au <b>marchand ambulant</b> 🦡 (Garde-manger) ; on en trouve aussi dans les cadeaux.</p>`, `<div class="box" id="s-orch" style="margin-top:14px"><h2>🌳 Magic orchards</h2>
    <p class="sub">Each special seed is planted in its own orchard and grows into a magnificent tree. Water it, wait, then come back to claim its harvest. After the harvest the tree dies: plant a new seed. Each orchard has ${ORCH_N} slots. The rarer the seed, the longer the wait and the bigger the reward.</p>
    <p class="sub">Seeds: 🔆 <b>${invQ('rareseed')}</b> rare · 💠 <b>${invQ('epicseed')}</b> epic · 🌟 <b>${invQ('legseed')}</b> legendary · 🌠 <b>${invQ('mythseed')}</b> exceptional (Feast Palace, challenges, merchant). Buy them from the <b>traveling merchant</b> 🦡 (Pantry); you can also find them in gifts.</p>`);
  for (const o of ORCHS) {
    const O = orchS(o), sd = info(o.seed), nb = invQ(o.seed), open = unlocked(o.zi), ex = treeExtra(o, 1);
    h += L(`<div class="box" id="s-orch-${o.id}" style="border-left:4px solid ${o.col}"><h3>${o.ico} ${o.n} <span class="cost">${sd.e} ${sd.n}</span></h3>
      <p class="sub">📍 ${o.where} · ⏳ <b>${o.hours} h</b> par récolte · 💧 ${o.water} par arrosage · gain de départ <b>${fmt(treeGain(o, 1))} 🪙</b>${extraTxt(ex) ? ' + ' + extraTxt(ex) : ''}</p>`, `<div class="box" id="s-orch-${o.id}" style="border-left:4px solid ${o.col}"><h3>${o.ico} ${o.n} <span class="cost">${sd.e} ${sd.n}</span></h3>
      <p class="sub">📍 ${o.where} · ⏳ <b>${o.hours} h</b> per harvest · 💧 ${o.water} per watering · starting yield <b>${fmt(treeGain(o, 1))} 🪙</b>${extraTxt(ex) ? ' + ' + extraTxt(ex) : ''}</p>`);
    if (!open) { h += L(`<p class="sub">🔒 Se débloque avec la <b>Tanière niveau ${ZONES[o.zi].lvl}</b> (${ZONES[o.zi].ico} ${ZONES[o.zi].n}).</p></div>`, `<p class="sub">🔒 Unlocks at <b>Den level ${ZONES[o.zi].lvl}</b> (${ZONES[o.zi].ico} ${ZONES[o.zi].n}).</p></div>`); continue; }
    h += '<div class="grid">';
    for (let i = 0; i < ORCH_N; i++) {
      const T = O.trees[i], pal = o.pal[i % o.pal.length], own = i < O.own;
      let st, act = '';
      if (!own) { st = L('Emplacement à débloquer', 'Slot to unlock'); act = i === O.own ? `<button class="btn small orange" data-act="orchbuy" data-id="${o.id}" ${S.coins >= o.cost[i] ? '' : 'disabled'}>🔓 ${fmt(o.cost[i])} 🪙</button>` : L('<button class="btn small" disabled>🔒 Débloque le précédent</button>', '<button class="btn small" disabled>🔒 Unlock the previous one</button>'); }
      else if (!T.lv) st = nb ? L(`Libre : marche dessus pour planter une ${sd.n.toLowerCase()}`, `Free: walk on it to plant a ${sd.n.toLowerCase()}`) : L(`Libre : il te faut une ${sd.n.toLowerCase()} ${sd.e}`, `Free: you need a ${sd.n.toLowerCase()} ${sd.e}`);
      else if (!T.w) st = L(`<b>À arroser</b> (${o.water} 💧) pour lancer la pousse`, `<b>Needs water</b> (${o.water} 💧) to start growing`);
      else if (now < T.t) { st = L(`Récolte dans <b>${fmtDur((T.t - now) / 1000)}</b>`, `Harvest in <b>${fmtDur((T.t - now) / 1000)}</b>`); const key = o.id + i; act = L(`<button class="btn small purple" data-act="treead" data-id="${key}" ${G.time - ((G.treeAd || {})[key] || -999) > 300 ? '' : 'disabled'}>⏩ −3 h ▶ pub</button>`, `<button class="btn small purple" data-act="treead" data-id="${key}" ${G.time - ((G.treeAd || {})[key] || -999) > 300 ? '' : 'disabled'}>⏩ −3 h ▶ ad</button>`); }
      else st = L(`<b style="color:#b8860b">Prêt !</b> Va le récolter`, `<b style="color:#b8860b">Ready!</b> Go harvest it`);
      const x = treeExtra(o, T.lv || 1);
      h += `<div class="ucard"><div class="top"><div class="ic">${own ? (T.lv ? '🌳' : sd.e) : '🔒'}</div><div><b>${T.lv ? pal.n : L('Emplacement ', 'Slot ') + (i + 1)}</b><div class="lv" style="color:#b8860b">${T.lv ? fmt(treeGain(o, T.lv)) + ' 🪙' + (extraTxt(x) ? ' + ' + extraTxt(x) : '') : ''}</div></div></div><div class="d">${st}</div>${act}</div>`;
    }
    h += '</div></div>';
  }
  return h + '</div>';
}
function treeHint(t) { if (G.time - (G.lastTreeHint || -9) > 2.5) { G.lastTreeHint = G.time; floatText(P.x, P.y - 64, t, '#fff3c4'); } }
function treeStep(o, i) {
  const T = orchS(o).trees[i], sp = treeSpot(o, i), pal = o.pal[i % o.pal.length], sd = info(o.seed), now = nowMs();
  G.farmCD = .4;
  if (!T.lv) {
    if (invQ(o.seed) <= 0) { treeHint(L(`${sd.e} Il faut une ${sd.n.toLowerCase()} (marchand ambulant)`, `${sd.e} You need a ${sd.n.toLowerCase()} (traveling merchant)`)); return; }
    addInv(o.seed, -1); T.lv = 1; T.w = false; T.t = 0;
    sfx('tree'); sparkle(sp.x, sp.y - 30, pal.leaf[2], 18); confetti(sp.x, sp.y - 40, 30, [...pal.leaf, o.col]);
    floatText(sp.x, sp.y - 80, L(`🌱 ${pal.n} planté !`, `🌱 ${pal.n} planted!`), '#fff3c4', 1.2);
    toast(L(`🌳 ${pal.n} planté ! Arrose-le (${o.water} 💧) : ${o.hours} h plus tard, il donnera sa récolte.`, `🌳 ${pal.n} planted! Water it (${o.water} 💧): ${o.hours} h later, it will give its harvest.`), 'gold', 4200); return;
  }
  if (!T.w) {
    if (S.water < o.water) { treeHint(L(`💧 Il faut ${o.water} gouttes : puits du verger`, `💧 You need ${o.water} drops: orchard well`)); sfx('no'); return; }
    S.water -= o.water; T.w = true; T.t = now + o.day; track('water');
    tone(700, .2, 'sine', .06); tone(1050, .25, 'sine', .05, .12);
    for (let k = 0; k < 16; k++) G.parts.push({ x: sp.x + (R() - .5) * 90, y: sp.y - 150 + R() * 60, vx: 0, vy: 120, t: 0, life: .6, c: '#6bd4ff', s: 3 });
    floatText(sp.x, sp.y - 90, L(`💧 Arrosé ! Récolte dans ${o.hours} h`, `💧 Watered! Harvest in ${o.hours} h`), '#9fe3ff', 1.1); return;
  }
  if (now < T.t) { treeHint(L(`⏳ ${pal.n} : récolte dans ${fmtDur((T.t - now) / 1000)}`, `⏳ ${pal.n}: harvest in ${fmtDur((T.t - now) / 1000)}`)); return; }
  const c = treeGain(o, T.lv), x = treeExtra(o, T.lv);
  addCoins(c); S.bones += x.b; S.frag += x.frag; if (x.seed) addInv('rareseed', x.seed);
  T.lv = 0; T.w = false; T.t = 0; G.shake = 8 + o.mult; G.farmCD = 2.5;   // pause : on voit l'emplacement vide avant de replanter   // l'arbre meurt après sa récolte : il faut replanter une graine
  sfx('jackpot'); sfx('tree'); confetti(sp.x, sp.y - 80, 60 + o.mult * 8, ['#ffd34a', '#fff3b0', o.col, pal.leaf[2]]);
  for (let k = 0; k < 20 + o.mult * 3; k++) { const a = -Math.PI / 2 + (R() - .5) * 2.2, v = 160 + R() * 220; G.parts.push({ x: sp.x, y: sp.y - 100, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, t: 0, life: 1, c: R() < .5 ? '#ffd34a' : o.col, s: 5, sq: true }); }
  floatText(sp.x, sp.y - 120, `+${fmt(c)} 🪙`, '#ffe066', 1.8 + o.mult * .05);
  if (extraTxt(x)) floatText(sp.x, sp.y - 150, '+' + extraTxt(x), '#fff3c4', 1.3);
  const m = adMult();
  promptToast(`🌳 ${pal.n} : +${fmt(c)} 🪙${extraTxt(x) ? ' + ' + extraTxt(x) : ''}${L(' · l\'arbre a donné sa récolte : replante une graine', ' · the tree gave its harvest: plant a new seed')}`, L(`x${m} ▶ pub`, `x${m} ▶ ad`), () => Platform.rewarded(() => { addCoins(c * (m - 1)); toast(L(`🌳 Récolte magique x${m} : +${fmt(c * (m - 1))} 🪙`, `🌳 Magic harvest x${m}: +${fmt(c * (m - 1))} 🪙`), 'gold'); }));
}
// fait défiler uniquement le panneau du jeu : scrollIntoView ferait aussi défiler la page de la plateforme autour de l'iframe
function scrollToSec(el, smooth) {
  if (!el) return;
  const box = el.closest('.content') || document.getElementById('panel-content'); if (!box) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  try { box.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { box.scrollTop = top; }
}
function openWorks(id) { G.focusWork = id; openPanel('works'); }

/* coffres rares dans le monde */
function spawnChest() {
  const zs = ZONES.map((z, i) => i).filter(unlocked);
  for (let t = 0; t < 20; t++) {
    const zi = pick(zs), s = randomSpot(zi, 18); if (!s) continue;
    const d = dist(s.x, s.y, P.x, P.y); if (d < 300 || d > 1600) continue;
    const roll = R() * 100, type = roll < 10 + ZONES[zi].tier * 2 ? 'gold' : roll < 42 ? 'silver' : 'wood';
    G.chest = { x: s.x, y: s.y, type, t: 90 };
    toast(L(`🧰 Un ${CHESTS[type].n.toLowerCase()} est apparu ${ZONES[zi].n.replace(/^(Le|La|Les)\s/, m => ({ 'Le ': 'au ', 'La ': 'à la ', 'Les ': 'aux ' })[m])} !`, `🧰 A ${CHESTS[type].n.toLowerCase()} appeared in ${ZONES[zi].n}!`), 'gold'); sfx('deal');
    return;
  }
}
function chestRewards(type) {
  const pool = [...FOOD_ING]; ZONES.forEach((z, i) => { if (unlocked(i) && z.ings) z.ings.forEach(k => pool.push(k)); });
  CROPS.filter(cropAvail).forEach(c => pool.push(c.out));
  const r = { c: 0, b: 0, items: {} };
  const add = (k, n) => r.items[k] = (r.items[k] || 0) + n;
  if (type === 'wood') { r.c = 60 + S.den * 35; for (let i = 0; i < 2; i++) add(pick(pool), 1 + Math.floor(R() * 2)); add('wheat', 5); }
  if (type === 'silver') { r.c = 180 + S.den * 70; r.b = 1; for (let i = 0; i < 3; i++) add(pick(pool), 1 + Math.floor(R() * 3)); if (R() < .25) add(pick(LEG_RES.slice(0, 2)), 1); }
  if (type === 'gold') { r.c = 450 + S.den * 140; r.b = 3; for (let i = 0; i < 4; i++) add(pick(pool), 2 + Math.floor(R() * 3)); add(R() < .3 ? 'phoenix' : pick(LEG_RES.slice(0, 2)), 1); }
  return r;
}
function openChest(type, noExtra) {
  const r = chestRewards(type);
  addCoins(r.c); S.bones += r.b;
  for (const [k, n] of Object.entries(r.items)) { addInv(k, n); if (ING[k] && ING[k].leg) track('legres'); }
  track('chest'); weekPts(5); sfx('legend');
  const list = Object.entries(r.items).map(([k, n]) => `<span class="cost">${info(k).e} ${n} ${info(k).n}</span>`).join(' ');
  const btns = [{ label: L('Génial !', 'Great!'), cls: 'orange' }];
  if (!noExtra) btns.push({ label: L('▶ Pub : ouvrir un coffre en plus', '▶ Ad: open one more chest'), cls: 'purple', fn: () => Platform.rewarded(() => openChest(type, true)) });
  popup(`<div class="chest-anim" style="--cc:${CHESTS[type].c}"></div><h2>${CHESTS[type].n} !</h2><div class="row" style="justify-content:center;margin:10px 0">${list}</div><p><b>+${fmt(r.c)} 🪙</b>${r.b ? ` · <b>+${r.b} 🦴</b>` : ''}</p>`, btns);
}
function claimBookReward(p) {
  if (S.bookRew[p] || bookPct() < p) return;
  S.bookRew[p] = true;
  if (p === 25) { S.bones += 10; openChest('silver'); }
  if (p === 50) { S.bones += 20; S.skins.chef = true; toast(L('🏅 Skin débloqué : Grand Chef Loup !', '🏅 Skin unlocked: Grand Chef Wolf!'), 'legend'); }
  if (p === 75) { S.costumes.goldtoque = true; openChest('gold'); toast(L('🏆 Toque d\'or débloquée !', '🏆 Golden toque unlocked!'), 'legend'); }
  if (p === 100) { S.bones += 100; S.skins.rainbow = true; S.title = L('Grand Chef du Royaume', 'Grand Chef of the Realm'); S.skin = 'rainbow'; toast(L('🌈 Tu es le Grand Chef du Royaume !', '🌈 You are the Grand Chef of the Realm!'), 'legend', 5000); confetti(P.x, P.y - 40, 120); }
  sfx('legend');
}
/* chaudron d'expérimentation */
function brew() {
  const sel = G.caul || [];
  if (sel.length < 2) { G.caulMsg = L('Ajoute au moins 2 ingrédients.', 'Add at least 2 ingredients.'); return; }
  const key = [...sel].sort().join('+');
  for (const r of RECIPES) {
    if (r.tier !== 2) continue;
    if (Object.keys(r.in).sort().join('+') !== key) continue;
    if (S.book[r.id]) { G.caulMsg = L(`Tu connais déjà ${r.e} ${r.n} : lance-la dans l'Atelier légendaire !`, `You already know ${r.e} ${r.n}: cook it in the Legendary workshop!`); return; }
    sel.forEach(k => addInv(k, -1));
    S.book[r.id] = 1; addInv(r.id, 1); track('secret'); track('craft'); weekPts(15); addXP(200);
    G.caul = []; G.caulMsg = L(`✨ Recette secrète découverte : ${r.e} ${r.n} !`, `✨ Secret recipe discovered: ${r.e} ${r.n}!`);
    sfx('legend'); confetti(P.x, P.y - 40, 80); checkAch();
    popup(L(`<div class="big-e">${r.e}</div><h2>Recette secrète !</h2><p><b>${r.n}</b> rejoint le Livre des Recettes du Loup.</p><p class="sub">Tu peux maintenant la préparer dans l'Atelier légendaire (valeur ${fmt(r.v)} 🪙).</p>`, `<div class="big-e">${r.e}</div><h2>Secret recipe!</h2><p><b>${r.n}</b> joins the Wolf's Recipe Book.</p><p class="sub">You can now cook it in the Legendary workshop (value ${fmt(r.v)} 🪙).</p>`), [{ label: L('Incroyable !', 'Amazing!'), cls: 'orange' }]);
    return;
  }
  if (S.tried.includes(key)) { G.caulMsg = L('Tu as déjà essayé ce mélange… sans succès.', 'You already tried this mix… without success.'); return; }
  let best = 0;
  for (const r of RECIPES) if (r.tier === 2 && !S.book[r.id]) { const ks = Object.keys(r.in); best = Math.max(best, sel.filter(k => ks.includes(k)).length / ks.length); }
  sel.forEach(k => { if (!info(k).leg) addInv(k, -1); });
  S.tried.push(key); if (S.tried.length > 300) S.tried.shift();
  track('experiment'); addXP(5); sfx('lose');
  G.caul = [];
  G.caulMsg = best >= .66 ? L('🔥 Ça chauffe ! Tu es tout près d\'une recette secrète…', '🔥 Getting hot! You\'re very close to a secret recipe…') : best >= .33 ? L('♨️ Tiède… un des ingrédients semble prometteur.', '♨️ Warm… one of the ingredients looks promising.') : L('❄️ Froid… ce mélange ne donne rien.', '❄️ Cold… this mix gives nothing.');
}

/* ================= Monétisation ================= */
function onAdReward() {
  S.frag = (S.frag || 0) + 1; S.stats.ads = (S.stats.ads || 0) + 1;
  toast(L('🧩 +1 Fragment Déco', '🧩 +1 Deco Fragment'), 'gold', 2200);
  const pool = [...FOOD_ING]; CROPS.filter(cropAvail).forEach(c => pool.push(c.out));
  if (WEV.adIng) { const rares = pool.filter(k => info(k).r >= 1); const k = pick(rares.length ? rares : pool); addInv(k, 1); toast(L(`🧺 Bonus d'événement : ${info(k).e} ${info(k).n}`, `🧺 Event bonus: ${info(k).e} ${info(k).n}`), 'gold'); }
  if (WEV.adChest) { const c = 80 + S.den * 40; addCoins(c); const k = pick(pool); addInv(k, 2); toast(L(`🧰 Coffre événementiel : +${fmt(c)} 🪙 + 2 ${info(k).e}`, `🧰 Event chest: +${fmt(c)} 🪙 + 2 ${info(k).e}`), 'gold'); weekPts(3); }
  if (WEV.adRecipe && R() < .06) revealRandomSecret();
  if (G.state === 'play') txT('#h-frag', fmt(S.frag));
}
function revealRandomSecret() {
  const list = RECIPES.filter(r => r.tier === 2 && !S.book[r.id] && !S.revealed[r.id]);
  if (!list.length) return null;
  const r = pick(list); S.revealed[r.id] = true;
  toast(L(`📜 Recette secrète révélée : ${r.e} ${r.n} !`, `📜 Secret recipe revealed: ${r.e} ${r.n}!`), 'legend', 4500); sfx('legend');
  return r;
}
/* accélérer toutes les cultures (10 min) */
function speedCrops(sec) {
  let n = 0;
  for (const f of fieldList()) for (let i = 0; i < f.own; i++) {
    const p = f.plots[i]; if (p.s < 0 || p.s >= 3) continue;
    let rem = sec; n++;
    while (rem > 0 && p.s < 3) { const need = growTime(cropOf(p)) - p.p; if (rem >= need) { rem -= need; p.s++; p.p = 0; } else { p.p += rem; rem = 0; } }
    p.w = p.s < 3; if (p.s === 3) p.age = 0;
  }
  return n;
}
/* cadeaux de session */
function updateGifts(dt) {
  G.sessT += dt;
  while (G.sessT >= giftTime(G.giftIdx)) { G.gifts.push(giftTier(G.giftIdx)); G.giftIdx++; sfx('deal'); }
  const b = $('#gift-btn');
  // on ne réécrit le bouton que si son texte change : sinon un clic en cours est perdu
  let h;
  if (G.gifts.length) h = `<i>🎁</i><span><b>${GIFTS[G.gifts[0]].n}</b><small>${G.gifts.length > 1 ? G.gifts.length + L(' cadeaux à ouvrir', ' gifts to open') : L('Prêt à ouvrir', 'Ready to open')}</small></span>`;
  else { const r = Math.max(0, giftTime(G.giftIdx) - G.sessT); h = L(`<i>🎁</i><span><b>${GIFTS[giftTier(G.giftIdx)].n}</b><small>dans ${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}</small></span>`, `<i>🎁</i><span><b>${GIFTS[giftTier(G.giftIdx)].n}</b><small>in ${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}</small></span>`); }
  if (b._h !== h) { b._h = h; b.innerHTML = h; }
  b.classList.toggle('ready', G.gifts.length > 0);
}
function giftRewards(tier, boost) {
  const t = boost ? Math.min(7, tier + 1) : tier, m = boost ? adMult() : 1;
  const r = { c: Math.round((50 + t * t * 45) * (1 + .3 * (S.den - 1)) * m), b: t >= 3 ? Math.ceil((t - 2) * m) : 0, items: {}, frag: (t >= 5 ? 1 : 0) + (t === 7 ? 1 : 0) + (boost ? 2 : 0), seed: t >= 2 ? Math.floor(t / 2) * m : 0, tickets: (t + 1) * 2 * m, extra: [] };
  const pool = [...FOOD_ING]; ZONES.forEach((z, i) => { if (unlocked(i) && z.ings) z.ings.forEach(k => pool.push(k)); }); CROPS.filter(cropAvail).forEach(c => pool.push(c.out));
  const rares = pool.filter(k => info(k).r >= 1);
  for (let i = 0; i < 1 + t; i++) { const k = (boost || R() < .4) && rares.length ? pick(rares) : pick(pool); r.items[k] = (r.items[k] || 0) + (1 + Math.floor(R() * 2)) * m; }
  if (t >= 6 || R() < t * .03) { const k = pick(LEG_RES.slice(0, t >= 7 ? 3 : 2)); r.items[k] = (r.items[k] || 0) + 1; }
  const secCh = (boost ? .05 + t * .03 : t * .01) * (WEV.adRecipe && boost ? 3 : 1);
  if (R() < secCh) r.extra.push('secret');
  if (R() < t * .05) r.extra.push(t >= 6 ? 'gold' : 'silver');
  if (t === 7 && R() < (boost ? .5 : .2)) r.extra.push('deco');
  return r;
}
function openGift(boost) {
  const tier = G.gifts.shift(); if (tier == null) return;
  const r = giftRewards(tier, boost), lines = [];
  if (tier >= 6 && unlocked(OMAP.epic.zi) && R() < (boost ? .45 : .2)) r.items.epicseed = (r.items.epicseed || 0) + 1;
  if (tier === 7 && unlocked(OMAP.leg.zi) && R() < (boost ? .12 : .04)) r.items.legseed = (r.items.legseed || 0) + 1;
  if (tier === 7 && unlocked(OMAP.myth.zi) && R() < (boost ? .05 : .015)) r.items.mythseed = (r.items.mythseed || 0) + 1;
  addCoins(r.c); S.bones += r.b; S.frag += r.frag; addInv('rareseed', r.seed); weekPts(r.tickets);
  for (const [k, n] of Object.entries(r.items)) { addInv(k, n); if (ING[k] && ING[k].leg) track('legres'); lines.push(`<span class="cost">${info(k).e} ${n} ${info(k).n}</span>`); }
  if (r.seed) lines.push(L(`<span class="cost">🔆 ${r.seed} Graine${r.seed > 1 ? 's' : ''} rare${r.seed > 1 ? 's' : ''}</span>`, `<span class="cost">🔆 ${r.seed} Rare seed${r.seed > 1 ? 's' : ''}</span>`));
  if (r.frag) lines.push(`<span class="cost">🧩 ${r.frag} Fragment${r.frag > 1 ? 's' : ''}</span>`);
  lines.push(L(`<span class="cost">🎟️ ${r.tickets} tickets d'événement</span>`, `<span class="cost">🎟️ ${r.tickets} event tickets</span>`));
  let sec = null; if (r.extra.includes('secret')) { sec = revealRandomSecret(); if (sec) lines.push(L(`<span class="cost">📜 Recette secrète : ${sec.e} ${sec.n}</span>`, `<span class="cost">📜 Secret recipe: ${sec.e} ${sec.n}</span>`)); }
  if (r.extra.includes('deco')) { const d = DECOS.find(x => x.cost > 0 && x.cost <= 50 && !S.decos[x.id]); if (d) { S.decos[d.id] = true; lines.push(L(`<span class="cost">🏛️ Décoration : ${d.e} ${d.n}</span>`, `<span class="cost">🏛️ Decoration: ${d.e} ${d.n}</span>`)); } else { S.frag += 10; lines.push('<span class="cost">🧩 +10 Fragments</span>'); } }
  track('gift'); sfx('legend'); checkAch();
  const ch = r.extra.find(x => x === 'silver' || x === 'gold');
  popup(`<div class="chest-anim" style="--cc:${GIFTS[Math.min(7, boost ? tier + 1 : tier)].c}"></div><h2>${GIFTS[tier].n}${boost ? L(' ✨ boosté', ' ✨ boosted') : ''}</h2><div class="row" style="justify-content:center;margin:10px 0">${lines.join(' ')}</div><p><b>+${fmt(r.c)} 🪙</b>${r.b ? ` · <b>+${r.b} 🦴</b>` : ''}</p>${ch ? L('<p>🧰 Et un coffre bonus !</p>', '<p>🧰 And a bonus chest!</p>') : ''}`,
    [{ label: L('Génial !', 'Great!'), cls: 'orange', fn: () => { if (ch) openChest(ch, true); } }]);
}
function showGift() {
  if (!G.gifts.length) { toast(L('🎁 Le prochain cadeau arrive bientôt !', '🎁 The next gift is coming soon!')); return; }
  const tier = G.gifts[0], g = GIFTS[tier], nb = GIFTS[Math.min(7, tier + 1)];
  popup(L(`<div class="chest-anim" style="--cc:${g.c}"></div><h2>${g.n}</h2><p>Un cadeau pour te remercier de jouer !</p>
    <div class="gift-opts"><div><b>Ouvrir</b><small>Récompense de base</small></div><div class="boost"><b>▶ Ouvrir boosté</b><small>Récompenses x${adMult()} · rareté ${nb.n} · +2 🧩 · chance de recette secrète</small></div></div>`, `<div class="chest-anim" style="--cc:${g.c}"></div><h2>${g.n}</h2><p>A gift to thank you for playing!</p>
    <div class="gift-opts"><div><b>Open</b><small>Base reward</small></div><div class="boost"><b>▶ Boosted open</b><small>Rewards x${adMult()} · rarity ${nb.n} · +2 🧩 · secret recipe chance</small></div></div>`),
    [{ label: L('Ouvrir', 'Open'), cls: 'orange', fn: () => openGift(false) }, { label: L(`▶ Pub : x${adMult()} + bonus`, `▶ Ad: x${adMult()} + bonus`), cls: 'purple', fn: () => Platform.rewarded(() => openGift(true), () => { }) }]);
}
/* décorations */
function buyDeco(id) {
  const d = DECOS.find(x => x.id === id); if (!d || d.cost < 0 || S.decos[id] || S.frag < d.cost) return;
  S.frag -= d.cost; S.decos[id] = true; sfx('legend'); checkAch();
  toast(L(`🏛️ ${d.e} ${d.n} installée près de la tanière ! ${d.d}`, `🏛️ ${d.e} ${d.n} placed near the den! ${d.d}`), 'legend', 4000);
  const p = decoPos(DECOS.indexOf(d)); confetti(p.x, p.y - 20, 60);
}
function drawDecos(vx0, vy0, vx1, vy1) {
  const A = DECO_AREA; if (A.x > vx1 || A.x + A.w < vx0 || A.y > vy1 || A.y + A.h < vy0) return;
  ctx.fillStyle = 'rgba(120,105,80,.22)'; ctx.strokeStyle = 'rgba(110,95,70,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(A.x, A.y + 20, A.w, A.h - 30, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(60,40,20,.6)'; ctx.font = '700 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L('JARDIN DU ROYAUME', 'ROYAL GARDEN'), A.x + A.w / 2, A.y + 34);
  DECOS.forEach((d, i) => {
    const p = decoPos(i), own = S.decos[d.id];
    if (!own) { ctx.strokeStyle = 'rgba(120,80,40,.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.ellipse(p.x, p.y, 18, 7, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); return; }
    ell(p.x + 3, p.y + 2, 20, 7, 'rgba(0,0,0,.22)');
    ctx.fillStyle = '#d9d2c4'; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(p.x - 16, p.y - 12, 32, 12, 3); ctx.fill(); ctx.stroke();
    const gl = .3 + Math.sin(G.t * 3 + i) * .15;
    ell(p.x, p.y - 30, 20, 20, `rgba(255,230,140,${d.r === 'Légendaire' || d.r === 'Exclusive' ? gl : gl * .4})`);
    if (ART['d_' + d.id]) { drawArt('d_' + d.id, p.x, p.y + 2, d.id === 'lighttree' || d.id === 'royalmill' ? 70 : 50, 1, { shadow: false }); }
    else if (d.id === 'statue') { ctx.save(); ctx.translate(p.x, p.y - 12); ctx.scale(.6, .6); drawCanine(0, 0, 1, 0, false, { body: '#a39e93', light: '#c8c3b8', body2: '#8a857e', belly: '#bab5aa', dark: '#4a4640', closed: true }); ctx.restore(); }
    else drawEmo(d.e, 30, p.x, p.y - 30 + (d.id === 'banner' ? Math.sin(G.t * 3) * 2 : 0));
    if (d.id === 'fountain' && R() < .3) G.parts.push({ x: p.x + (R() - .5) * 10, y: p.y - 44, vx: (R() - .5) * 40, vy: -40, t: 0, life: .5, c: '#9fe0ff', s: 3, g: 200 });
  });
}
function drawMerchant() {
  light(MERCHANT.x, MERCHANT.y - 20, 110, '255,190,95');
  const m = MERCHANT, ready = S.merchant.offers.some(o => !o.sold);
  ell(m.x, m.y + 2, 30, 9, 'rgba(0,0,0,.22)');
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  if (ART.badger && ART.cart) { drawArt('cart', m.x - 14, m.y + 2, 48, -1, { shadow: false }); drawArt('badger', m.x + 28, m.y + 2, 54 + Math.sin(G.t * 2.5) * .8, -1, { shadow: false }); }
  else {
  ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.roundRect(m.x - 30, m.y - 30, 44, 26, 4); ctx.fill(); ctx.stroke();
  for (const wx of [m.x - 22, m.x + 6]) { ctx.fillStyle = '#5a3315'; ctx.beginPath(); ctx.arc(wx, m.y - 3, 7, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#7a4fd6'; ctx.beginPath(); ctx.moveTo(m.x - 34, m.y - 30); ctx.quadraticCurveTo(m.x - 8, m.y - 58, m.x + 18, m.y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
  drawEmo('🦡', 30, m.x + 26, m.y - 16, true);
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(m.x - 40, m.y - 86, 80, 22, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a3315'; ctx.font = '900 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ready ? L('🛒 Marchand !', '🛒 Merchant!') : L('🛒 Revient bientôt', '🛒 Back soon'), m.x, m.y - 75);
}
/* marchand ambulant */
function genMerchant() {
  const pool = []; CROPS.filter(cropAvail).forEach(c => { if (info(c.out).r >= 1) pool.push(c.out); });
  ZONES.forEach((z, i) => { if (unlocked(i) && z.ings) z.ings.forEach(k => { if (info(k).r >= 1) pool.push(k); }); });
  if (!pool.length) pool.push('honey', 'cheese', 'strawberry');
  const f = 1 + .4 * (S.den - 1), offers = [];
  const n1 = 1 + Math.floor(R() * 3); offers.push({ k: 'rareseed', n: n1, price: Math.round(350 * n1 * f), cur: 'c' });
  const k2 = pick(pool), n2 = 3 + Math.floor(R() * 3); offers.push({ k: k2, n: n2, price: Math.round(info(k2).v * n2 * 2.2 * f), cur: 'c' });
  // 26/12 : chaque graine spéciale dont le verger est débloqué est TOUJOURS proposée
  if (S.den >= ZONES[OMAP.epic.zi].lvl) offers.push({ k: 'epicseed', n: 1, price: Math.round(2500 * f), cur: 'c' });
  if (S.den >= ZONES[OMAP.leg.zi].lvl) offers.push({ k: 'legseed', n: 1, price: 45, cur: 'b' });
  if (unlocked(OMAP.myth.zi)) offers.push({ k: 'mythseed', n: 1, price: 140, cur: 'b' });
  if (R() < .35 && S.den >= 4) { const k3 = pick(LEG_RES.slice(0, 2)); offers.push({ k: k3, n: 1, price: 12, cur: 'b' }); }
  else { const k3 = pick(pool), n3 = 5 + Math.floor(R() * 4); offers.push({ k: k3, n: n3, price: Math.round(info(k3).v * n3 * 1.8 * f), cur: 'c' }); }
  S.merchant = { t: nowMs() + 30 * 60000, offers };
}
function checkMerchant() {
  if (!S.merchant.offers.length || nowMs() >= S.merchant.t) { genMerchant(); return; }
  // offres d'une ancienne version (ou verger tout juste débloqué) : on ajoute les graines spéciales qui manquent
  const f = 1 + .4 * (S.den - 1), o = S.merchant.offers, has = k => o.some(x => x.k === k);
  if (S.den >= ZONES[OMAP.epic.zi].lvl && !has('epicseed')) o.push({ k: 'epicseed', n: 1, price: Math.round(2500 * f), cur: 'c' });
  if (S.den >= ZONES[OMAP.leg.zi].lvl && !has('legseed')) o.push({ k: 'legseed', n: 1, price: 45, cur: 'b' });
  if (unlocked(OMAP.myth.zi) && !has('mythseed')) o.push({ k: 'mythseed', n: 1, price: 140, cur: 'b' });
}
function buyOffer(i) {
  const o = S.merchant.offers[i]; if (!o || o.sold) return;
  const have = o.cur === 'b' ? S.bones : S.coins; if (have < o.price) { sfx('no'); return; }
  if (o.cur === 'b') S.bones -= o.price; else S.coins -= o.price;
  addInv(o.k, o.n); o.sold = true; sfx('deposit'); toast(L(`🛒 Acheté : ${o.n} ${info(o.k).e} ${info(o.k).n}`, `🛒 Bought: ${o.n} ${info(o.k).e} ${info(o.k).n}`), 'gold');
}
/* calendrier de connexion sur 30 jours */
function calReward(day) {
  const f = 1 + .35 * (S.den - 1);
  if (day === 7) return { chest: 'silver', e: '🧰', t: L('Coffre rare', 'Rare chest') };
  if (day === 14) return { chest: 'gold', e: '💜', t: L('Coffre épique', 'Epic chest') };
  if (day === 21) return { deco: 'arch', e: '⛩️', t: L('Décoration exclusive', 'Exclusive decoration') };
  if (day === 30) return { skin: 'loyal', e: '🌙', t: L('Skin exclusif', 'Exclusive skin') };
  const k = day % 4, base = 60 + day * 30;
  if (k === 0) return { b: 1 + Math.floor(day / 6), e: '🦴', t: `${1 + Math.floor(day / 6)} 🦴` };
  if (k === 1) { const c = Math.round(base * f); return { c, e: '🪙', t: `${fmt(c)} 🪙` }; }
  if (k === 2) { const w = Math.round((10 + day * 2) * f), s = Math.round((6 + day * 1.5) * f); return { w, s, e: '🪵', t: `${w} 🪵 + ${s} 🪨` }; }
  const sd = 1 + Math.floor(day / 10); return { seed: sd, frag: day >= 15 ? 1 : 0, e: '🔆', t: `${sd} 🔆${day >= 15 ? ' + 1 🧩' : ''}` };
}
function giveCal(r, m) {
  for (let i = 0; i < m; i++) {
    if (r.chest) openChest(r.chest, true);
    if (r.deco) { if (S.decos[r.deco]) S.frag += 20; else { S.decos[r.deco] = true; toast(L('⛩️ Décoration exclusive : Arche des Fidèles !', '⛩️ Exclusive decoration: Arch of the Faithful!'), 'legend'); } }
    if (r.skin) { if (S.skins[r.skin]) S.bones += 30; else { S.skins[r.skin] = true; S.skin = r.skin; toast(L('🌙 Skin exclusif : Loup Fidèle !', '🌙 Exclusive skin: Loyal Wolf!'), 'legend'); } }
  }
  if (r.c) addCoins(r.c * m); if (r.b) S.bones += r.b * m; if (r.w) S.wood += r.w * m; if (r.s) S.stone += r.s * m; if (r.seed) addInv('rareseed', r.seed * m); if (r.frag) S.frag += r.frag * m;
}
/* construction et amélioration des ateliers (attendre ou pub) */
function buildTime(id, lvl) { return Math.round(BUILD_T[id] * (lvl ? .8 * lvl : 1) / denBoost()); }
const TU = { ru: ['ч', 'мин', 'с'], tr: ['sa', 'dk', 'sn'], de: ['Std.', 'Min.', 's'] }[LANG] || ['h', 'min', 's'];   // unités de temps de la langue
const fmtT = s => { s = Math.ceil(s); return s >= 3600 ? `${Math.floor(s / 3600)} ${TU[0]} ${Math.floor(s % 3600 / 60)} ${TU[1]}` : s >= 60 ? `${Math.floor(s / 60)} ${TU[1]} ${String(s % 60).padStart(2, '0')}` : `${s} ${TU[2]}`; };
function tickBuild(dt) {
  for (const b of BUILDINGS) {
    const w = S.works[b.id]; if (!w) continue;
    if (w.build > 0) { w.build -= dt; if (w.build <= 0) { w.build = 0; G.panelDirty = true; if (!G.offline) { toast(L(`🔨 ${b.e} ${b.n} est terminé !`, `🔨 ${b.e} ${b.n} is finished!`), 'legend'); sfx('level'); } } }
    if (w.up > 0) { w.up -= dt; if (w.up <= 0) { w.up = 0; w.lvl++; G.panelDirty = true; if (!G.offline) { toast(L(`⬆️ ${b.e} ${b.n} passe au niveau ${w.lvl} !`, `⬆️ ${b.e} ${b.n} reaches level ${w.lvl}!`), 'legend'); sfx('level'); } } }
  }
}
/* ================= Entrées ================= */
const keys = {};
const JOY = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let touchSprint = false;
addEventListener('keydown', e => {
  if (e.target && e.target.matches && e.target.matches('input, textarea')) return;   // on tape un nom ou un nombre : pas de commandes du jeu
  keys[e.code] = true;
  if (G.state !== 'play') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!$('#modal').classList.contains('hidden') || !$('#popup').classList.contains('hidden')) return;
  if (e.code === 'Space') dash();
  if (e.code === 'KeyE') useLure();
  if (e.code === 'KeyR') useShadow();
  if (e.code === 'KeyF') useFlair();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('keydown', e => { if (G.state === 'play' && (e.code === 'Enter' || e.code === 'KeyC') && !$('#ctx-btn').classList.contains('hidden') && $('#modal').classList.contains('hidden')) ctxAction(); });
$('#ctx-btn').addEventListener('click', ctxAction);
$('#gift-btn').addEventListener('click', () => { audio(); showGift(); });
// pendant un appui, on évite de redessiner les panneaux (sinon le clic peut être perdu)
addEventListener('pointerdown', () => { G.ptrDown = true; }, true);
addEventListener('pointerup', () => { G.ptrDown = false; }, true);
addEventListener('pointercancel', () => { G.ptrDown = false; }, true);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const joyEl = $('#joy'), joyBase = $('#joy-base'), joyKnob = $('#joy-knob');
joyEl.addEventListener('pointerdown', e => {
  JOY.on = true; JOY.id = e.pointerId; const rc = joyEl.getBoundingClientRect();
  JOY.ox = e.clientX; JOY.oy = e.clientY; JOY.x = JOY.y = 0;
  joyBase.style.left = (e.clientX - rc.left - 60) + 'px'; joyBase.style.top = (e.clientY - rc.top - 60) + 'px'; joyBase.style.bottom = 'auto';
  joyBase.classList.add('on'); joyEl.setPointerCapture(e.pointerId); audio();
});
joyEl.addEventListener('pointermove', e => {
  if (!JOY.on || e.pointerId !== JOY.id) return;
  let dx = e.clientX - JOY.ox, dy = e.clientY - JOY.oy; const l = Math.hypot(dx, dy), m = 50;
  if (l > m) { dx = dx / l * m; dy = dy / l * m; }
  JOY.x = dx / m; JOY.y = dy / m; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
});
const joyEnd = e => { if (e.pointerId !== JOY.id) return; JOY.on = false; JOY.x = JOY.y = 0; joyKnob.style.transform = ''; joyBase.classList.remove('on'); };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
const bindBtn = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio(); fn(); });
bindBtn('#pw-dash', dash); bindBtn('#pw-lure', useLure); bindBtn('#pw-shadow', useShadow); bindBtn('#pw-flair', useFlair);
const sp = $('#pw-sprint');
sp.addEventListener('pointerdown', e => { e.preventDefault(); touchSprint = true; sp.classList.add('active'); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => sp.addEventListener(ev, () => { touchSprint = false; sp.classList.remove('active'); }));
if (HAS_TOUCH()) document.body.classList.add('touch');
// dans l'iframe d'une plateforme : un clic sur un bouton ne doit jamais faire défiler la page autour du jeu
// (le navigateur donne le focus au bouton et fait défiler la page pour l'afficher en entier)
addEventListener('mousedown', e => { const b = e.target.closest && e.target.closest('button, .btn'); if (b) e.preventDefault(); }, true);
addEventListener('scroll', () => { if (scrollX || scrollY) scrollTo(0, 0); });
document.body.addEventListener('scroll', () => { if (document.body.scrollTop) document.body.scrollTop = 0; });
// pub « ouverte » dont la fermeture n'a jamais été annoncée : un appui la lève au bout de 30 s (jamais une pause de la plateforme)
addEventListener('pointerdown', () => { if (G.interOpen && performance.now() - (G.interAt || 0) > 30000) { G.interOpen = false; applyMute(); } }, true);
// pendant une pause : aucune commande (souris, doigt, clavier, molette)
['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown', 'input', 'wheel', 'touchmove'].forEach(ev => addEventListener(ev, e => {
  if (!platformHold()) return;
  e.stopImmediatePropagation();
  // Bridge met aussi en pause quand le joueur clique en dehors du jeu, et reprend quand le jeu retrouve le focus :
  // un clic doit donc toujours pouvoir rendre le focus au jeu (il ne lève pas une pause voulue par la plateforme)
  if (ev === 'pointerdown' || ev === 'mousedown' || ev === 'touchstart' || ev === 'click') { try { window.focus(); } catch (x) { } }
  else if (e.cancelable) e.preventDefault();
}, { capture: true, passive: false }));
// la molette ne fait jamais défiler la page autour du jeu : seulement les menus du jeu
addEventListener('wheel', e => {
  const t = e.target.closest && e.target.closest('.tabs');
  if (t && !e.deltaX) t.scrollLeft += e.deltaY;
  const b = e.target.closest && e.target.closest('.content, .popbox, .vic-box');
  if ((!b || b.scrollHeight <= b.clientHeight) && e.cancelable) e.preventDefault();
}, { passive: false });
/* Barre de défilement du jeu (celle du navigateur est masquée partout) : menus et fenêtres, à la souris */
const SBARS = [['#modal', '#panel-content'], ['#popup', '#popbox']].map(([w, b]) => {
  const el = document.createElement('div'); el.className = 'sbar'; el.innerHTML = '<i></i>'; $(w).appendChild(el);
  const o = { wrap: $(w), box: $(b), el, th: el.firstChild, y0: null, s0: 0 };
  const ratio = () => (o.box.scrollHeight - o.box.clientHeight) / Math.max(1, el.clientHeight - o.th.offsetHeight);
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId);
    if (e.target !== o.th) o.box.scrollTop = (e.clientY - el.getBoundingClientRect().top - o.th.offsetHeight / 2) * ratio();
    o.y0 = e.clientY; o.s0 = o.box.scrollTop;
  });
  el.addEventListener('pointermove', e => { if (o.y0 !== null) o.box.scrollTop = o.s0 + (e.clientY - o.y0) * ratio(); });
  ['pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => { o.y0 = null; }));
  el.addEventListener('click', e => e.stopPropagation());
  o.box.addEventListener('scroll', () => sbarOne(o), { passive: true });
  return o;
});
function sbarOne(o) {
  const b = o.box, on = !o.wrap.classList.contains('hidden') && b.scrollHeight > b.clientHeight + 2;
  o.el.style.display = on ? 'block' : 'none'; if (!on) return;
  const r = b.getBoundingClientRect(), H = r.height - 16, h = Math.max(36, H * b.clientHeight / b.scrollHeight);
  o.el.style.left = (r.right - 13) + 'px'; o.el.style.top = (r.top + 8) + 'px'; o.el.style.height = H + 'px';
  o.th.style.height = h + 'px'; o.th.style.transform = `translateY(${(H - h) * b.scrollTop / (b.scrollHeight - b.clientHeight)}px)`;
}
addEventListener('contextmenu', e => e.preventDefault());
// indication de touche clavier, seulement sur ordinateur
const kh = k => document.body.classList.contains('touch') ? '' : ` (${k})`;

/* ================= Mise à jour ================= */
function update(dt) {
  G.time += dt; S.playTime += dt; if (G.pupBarkCD > 0) G.pupBarkCD -= dt;
  Tel.heistTick();
  updatePlayer(dt); farmUpdate(dt); updatePup(dt); defiTick(dt); if ((G.waterPT = (G.waterPT || 0) - dt) <= 0) { G.waterPT = 1; rainPrompt(); } if ((G.tbT = (G.tbT || 0) - dt) <= 0) { G.tbT = 1; tbUpdate(); } updateGuards(dt); updateRivals(dt); updateItems(dt); updateDeal(dt); updateEvents(dt); updateOrder(dt); updateCombo(dt);
  // revenu passif du garde-manger
  G.incomeAcc += denIncome() / 60 * dt;
  if (G.incomeAcc >= 1) { const a = Math.floor(G.incomeAcc); G.incomeAcc -= a; addCoins(a); }
  G.spawnT -= dt; if (G.spawnT <= 0) { G.spawnT = .5; maintainItems(); }
  G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 5; save(); }
  if ((G.tpT = (G.tpT || 0) - dt) <= 0) { G.tpT = .4; if ($('#toasts').children.length) toastPlace(); }
  // zone actuelle
  const zi = zoneAt(P.x, P.y);
  if (zi !== G.zoneNow) { if (G.zoneNow !== -1) showZoneTitle(ZONES[zi]); G.zoneNow = zi; }
  updateTutorial(dt);
}
function updatePlayer(dt) {
  let ix = 0, iy = 0;
  if (keys.KeyW || keys.ArrowUp) iy -= 1; if (keys.KeyS || keys.ArrowDown) iy += 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (JOY.on) { ix = JOY.x; iy = JOY.y; }
  const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
  P.ix = ix; P.iy = iy; P.moving = l > .1;
  if (ix > .1) P.face = 1; else if (ix < -.1) P.face = -1;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || touchSprint) && P.moving;
  let spd = speed() * Math.min(1, l);
  P.sprint = false;
  if (wantSprint && P.stamina > 1) { spd *= 1.6; P.sprint = true; P.stamina -= 28 * dt / (1 + .15 * S.upg.stamina); }
  else P.stamina = Math.min(100, P.stamina + 18 * dt * (1 + .1 * S.upg.stamina));
  P.stamina = Math.max(0, P.stamina);
  let mx = ix * spd * dt, my = iy * spd * dt;
  if (P.dashT > 0) { P.dashT -= dt; mx = P.dashX * speed() * 3 * dt; my = P.dashY * speed() * 3 * dt; P.moving = true; }
  if (P.stunT > 0) { P.stunT -= dt; mx = my = 0; P.moving = false; }
  const ox = P.x, oy = P.y;
  slideMove(P, mx, my, P.r, playerBlocked);
  P.moved += Math.hypot(P.x - ox, P.y - oy);
  for (const k of ['dashCD', 'lureCD', 'shadowCD', 'flairCD', 'shadowT', 'flairT', 'invT']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
  P.hidden = bushes.some(b => dist(b.x, b.y, P.x, P.y) < b.r - 4);
  if (S.bag.length) { const dp = depots().find(p => dist(P.x, P.y, p.x, p.y) < p.r); if (dp) deposit(dp); }
  if (P.sprint && R() < .5) G.parts.push({ x: P.x - P.face * 14, y: P.y, vx: -P.face * 30, vy: -20 - R() * 20, t: 0, life: .4, c: 'rgba(230,215,180,.8)', s: 5 });
}
function guardCanSee(g, det) {
  if (P.hidden || P.shadowT > 0) return false;
  if (nearDepot(P.x, P.y, 230) || inReserved(P.x, P.y, 20)) return false;
  return dist(g.x, g.y, P.x, P.y) < det;
}
// segment (ax,ay)-(bx,by) qui traverse le rectangle r ?
function segHitsRect(ax, ay, bx, by, r) {
  for (let i = 0; i <= 16; i++) { const t = i / 16, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true; }
  return false;
}
// un chien qui doit traverser la bergerie passe par le coin le plus court au lieu de rester collé à la clôture
function bergDetour(g, tx, ty) {
  const m = 60, Rr = { x: BERG.x - m, y: BERG.y - m, w: BERG.w + m * 2, h: BERG.h + m * 2 };
  if (g.detour) { if (dist(g.x, g.y, g.detour.x, g.detour.y) < 12 || !segHitsRect(g.x, g.y, tx, ty, Rr)) g.detour = null; else return g.detour; }
  if (!segHitsRect(g.x, g.y, tx, ty, Rr)) return null;
  const k = 22, cs = [[Rr.x - k, Rr.y - k], [Rr.x + Rr.w + k, Rr.y - k], [Rr.x - k, Rr.y + Rr.h + k], [Rr.x + Rr.w + k, Rr.y + Rr.h + k]].filter(([x, y]) => !blocked(x, y, 16) && zoneAt(x, y) === g.zone);
  let best = null, bd = 1e9;
  for (const [x, y] of cs) {
    if (dist(g.x, g.y, x, y) < 30 || segHitsRect(g.x, g.y, x, y, BERG)) continue;
    if (g.ban && g.ban.x === x && g.ban.y === y && G.t < g.ban.t) continue;
    // coin d'où la cible est directement visible : meilleur choix ; sinon, coin le plus proche du but
    const d = dist(g.x, g.y, x, y) + dist(x, y, tx, ty) + (segHitsRect(x, y, tx, ty, Rr) ? 400 : 0);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  g.detour = best; return best;
}
function guardMove(g, tx, ty, s, dt) {
  const c = bergDetour(g, tx, ty);
  if (c) {
    const ox = g.x, oy = g.y, r = guardMove0(g, c.x, c.y, s, dt);
    // bloqué en chemin (maison, arbre…) : on oublie ce coin un moment et on laisse le chien choisir une autre ronde
    if (r && dist(g.x, g.y, c.x, c.y) >= 12) { g.ban = { x: c.x, y: c.y, t: G.t + 8 }; g.detour = null; return true; }
    return false;
  }
  return guardMove0(g, tx, ty, s, dt);
}
function guardMove0(g, tx, ty, s, dt) {
  const dx = tx - g.x, dy = ty - g.y, l = Math.hypot(dx, dy);
  if (l < 2) { g.moving = false; return true; }
  const st = Math.min(l, s * dt);
  const ox = g.x, oy = g.y;
  moveEnt(g, dx / l * st, dy / l * st, 16, (x, y, r) => blocked(x, y, r) || zoneAt(x, y) !== g.zone || nearDepot(x, y, 200) || inReserved(x, y, 25));
  g.moving = true; if (Math.abs(dx) > 4) g.face = dx > 0 ? 1 : -1;
  if (Math.hypot(g.x - ox, g.y - oy) < st * .3) { g.stuck = (g.stuck || 0) + dt; if (g.stuck > .6) { g.stuck = 0; return true; } } else g.stuck = 0;
  return l < 8;
}
// un chien qui repère le loup aboie et appelle les chiens voisins de sa zone
function dogAlert(g) {
  floatText(g.x, g.y - 52, L('Ouaf !', 'Woof!'), '#ff6b5a'); sfx('bark');
  for (const o of guards) {
    if (o === g || o.zone !== g.zone || (o.state !== 'patrol' && o.state !== 'search')) continue;
    if (dist(o.x, o.y, g.x, g.y) < 460) { o.state = 'chase'; o.lost = -1.6; o.chased = true; floatText(o.x, o.y - 52, '!', '#ff6b5a'); }
  }
}
function updateGuards(dt) {
  const det0 = DOG_DET * (1 - .2 * NIGHT) * (1 - stealth()) * (EV.sleep ? .75 : 1);
  for (const g of guards) {
    g.t += dt;
    if (!unlocked(g.zone)) continue;
    if (g.intro && S.intro < 3) {     // tuto : va-et-vient sur la route, sans jamais poursuivre le loup
      g.state = 'patrol';
      if (guardMove(g, g.wx, g.wy, 70, dt)) { g.wx = g.wx < 900 ? 1060 : 780; g.wy = 1422 + R() * 28; for (let k = 0; k < 6 && blocked(g.wx, g.wy, 16); k++) g.wy = 1420 + R() * 34; }
      continue;
    }
    const dP = dist(g.x, g.y, P.x, P.y);
    if (dP > 1400 && g.state === 'patrol') continue;
    const det = det0 * g.det;
    const see = guardCanSee(g, det);
    if (G.lure && g.state !== 'flee' && g.state !== 'eat' && g.state !== 'gloat' && dist(g.x, g.y, G.lure.x, G.lure.y) < 340) g.state = 'lure';
    const base = 172 * g.spd * (EV.sleep ? .85 : 1);
    switch (g.state) {
      case 'patrol':
        if (guardMove(g, g.wx, g.wy, 74, dt)) {
          for (let t = 0; t < 10; t++) { const a = R() * TAU, r = 60 + R() * 240, x = g.hx + Math.cos(a) * r, y = g.hy + Math.sin(a) * r; if (!blocked(x, y, 16) && zoneAt(x, y) === g.zone && !nearDepot(x, y, 420) && !inReserved(x, y, 60)) { g.wx = x; g.wy = y; break; } }
        }
        if (see && P.invT <= 0) { g.state = 'chase'; g.lost = 0; g.chased = true; sfx('alert'); dogAlert(g); }
        break;
      case 'chase':
        guardMove(g, P.x, P.y, base, dt);
        if (see) g.lost = 0; else g.lost += dt;
        if (g.lost > 1.8 || dP > det * 2.8) { g.state = 'search'; g.timer = 4; g.wx = P.x; g.wy = P.y; }
        break;
      case 'search':
        g.timer -= dt;
        if (guardMove(g, g.wx, g.wy, 110, dt)) { g.wx = g.x + (R() - .5) * 200; g.wy = g.y + (R() - .5) * 200; }
        if (see && P.invT <= 0) { g.state = 'chase'; g.lost = 0; sfx('alert'); dogAlert(g); }
        else if (g.timer <= 0) { g.state = 'patrol'; g.wx = g.hx; g.wy = g.hy; if (g.chased) { g.chased = false; track('escape'); floatText(g.x, g.y - 50, L('Grrr… perdu !', 'Grrr… lost him!'), '#fff'); } }
        break;
      case 'lure':
        if (!G.lure) { g.state = 'patrol'; break; }
        if (guardMove(g, G.lure.x, G.lure.y, base * .9, dt) || dist(g.x, g.y, G.lure.x, G.lure.y) < 22) { g.state = 'eat'; g.timer = 4; if (g.chased) { g.chased = false; track('escape'); } }
        break;
      case 'flee':   // il court à l'opposé du louveteau, en évitant les murs
        g.timer -= dt; g.turn -= dt;
        if (g.turn <= 0) {
          g.turn = .5; const a0 = Math.atan2(g.y - g.from.y, g.x - g.from.x); let ok = false;
          for (const da of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const x = g.x + Math.cos(a0 + da) * 130, y = g.y + Math.sin(a0 + da) * 130; if (!blocked(x, y, 16) && zoneAt(x, y) === g.zone && !nearDepot(x, y, 200) && !inReserved(x, y, 25)) { g.wx = x; g.wy = y; ok = true; break; } }
          if (!ok) { g.wx = g.hx; g.wy = g.hy; }
        }
        if (guardMove(g, g.wx, g.wy, 225, dt)) g.turn = 0;
        if (g.timer <= 0) { g.state = 'patrol'; g.wx = g.hx; g.wy = g.hy; }
        break;
      case 'eat': g.moving = false; g.timer -= dt; if (g.timer <= 0) g.state = 'patrol'; break;
      case 'gloat': g.moving = false; g.timer -= dt; if (g.timer <= 0) { g.state = 'patrol'; g.wx = g.hx; g.wy = g.hy; } break;
    }
    if (g.state === 'chase' && dP < 26 && P.invT <= 0 && P.dashT <= 0) caught(g);
  }
  if (G.lure) { G.lure.t -= dt; if (G.lure.t <= 0) G.lure = null; }
}
function updateRivals(dt) {
  for (const r of rivals) {
    r.t += dt;
    if (!unlocked(r.zone)) continue;
    const test = (x, y, rr) => blocked(x, y, rr) || zoneAt(x, y) !== r.zone || inReserved(x, y, 10);
    let tx = r.wx, ty = r.wy, s = 40;
    if (r.target && G.deal) {
      if (r.delay > 0) { r.delay -= dt; continue; }
      tx = G.deal.x; ty = G.deal.y; s = 62 + ZONES[r.zone].tier * 6;
    } else if (r.wait > 0) { r.wait -= dt; r.moving = false; continue; }
    const dx = tx - r.x, dy = ty - r.y, l = Math.hypot(dx, dy);
    if (l < 6) { if (!r.target) { r.wait = 1 + R() * 3; const sp = randomSpot(r.zone, 18, 10); if (sp && dist(sp.x, sp.y, r.x, r.y) < 500) { r.wx = sp.x; r.wy = sp.y; } } r.moving = false; continue; }
    const st = Math.min(l, s * dt), ox = r.x, oy = r.y;
    moveEnt(r, dx / l * st, dy / l * st, 14, test);
    if (Math.hypot(r.x - ox, r.y - oy) < st * .3) {
      // contourne l'obstacle
      const a = Math.atan2(dy, dx) + (Math.sin(r.t) > 0 ? 1.3 : -1.3);
      moveEnt(r, Math.cos(a) * st, Math.sin(a) * st, 14, test);
      if (!r.target && R() < .02) { r.wx = r.x; r.wy = r.y; }
    }
    r.moving = true; if (Math.abs(dx) > 3) r.face = dx > 0 ? 1 : -1;
  }
}
function updateItems(dt) {
  const mr = magnetR(), full = S.bag.length >= bagCap();
  for (let i = G.items.length - 1; i >= 0; i--) {
    const it = G.items[i];
    if (it.drop > 0) { it.drop = Math.max(0, it.drop - dt * 2); if (it.drop === 0 && it.rain) { sparkle(it.x, it.y + 6, it.big ? '#fff3b0' : '#ffd34a', it.big ? 12 : 4); if (it.big) G.shake = Math.max(G.shake, 4); } continue; }
    const d = dist(it.x, it.y, P.x, P.y);
    const canTake = it.k === 'coin' || it.k === 'scroll' || !full;
    if (canTake && d < mr && P.stunT <= 0) {
      const pull = 420 * dt * (1.2 - d / mr);
      it.x += (P.x - it.x) / d * Math.min(d, pull); it.y += (P.y - it.y) / d * Math.min(d, pull);
    }
    if (d < P.r + 14) {
      if (pickup(it)) G.items.splice(i, 1);
      else if (G.time - G.lastFullHint > 4) { G.lastFullHint = G.time; floatText(P.x, P.y - 60, L('🎒 Sac plein ! Retour à la tanière', '🎒 Bag full! Back to the den'), '#ff8a6b'); sfx('no'); }
    }
  }
  for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.t += dt; f.y -= 34 * dt; if (f.t > 1.4) G.floats.splice(i, 1); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; else { p.vx *= .92; p.vy *= .92; } if (p.t > p.life) G.parts.splice(i, 1); }
}
function updateDeal(dt) {
  if (!G.deal) { G.dealTimer -= dt; if (G.dealTimer <= 0 && S.tut >= 3 && S.intro >= 3) spawnDeal(); return; }
  const d = G.deal; d.t -= dt;
  if (dist(d.x, d.y, P.x, P.y) < 36) { claimDeal(); return; }
  for (const r of rivals) if (r.target && dist(r.x, r.y, d.x, d.y) < 24) {
    toast(L(`😤 Trop tard ! ${r.e} a raflé la bonne affaire…`, `😤 Too late! ${r.e} grabbed the deal…`), 'bad'); sfx('lose'); floatText(d.x, d.y - 40, L('Vendu !', 'Sold!'), '#ff6b5a'); endDeal(); return;
  }
  if (d.t <= 0) { toast(L('⌛ La promo est terminée…', '⌛ The deal is over…'), 'bad'); endDeal(); }
}
const RAIN_LEN = 20;
// ===== Commandes express : un client attend près d'un point de dépôt, avec un chrono =====
const CLIENTS = [['🦊', L('Mme Renarde', 'Mrs Fox')], ['🐻', L('Papi Ours', 'Grandpa Bear')], ['🦝', L('Raton Malin', 'Clever Raccoon')], ['🐰', L('Lili Lapin', 'Lily Bunny')], ['🦔', L('Hérisson Gourmet', 'Gourmet Hedgehog')], ['🐷', L('Dame Cochonne', 'Lady Piggy')], ['🐮', L('Mamie Meuh', 'Granny Moo')], ['🐔', L('Cocotte', 'Henrietta')], ['🦉', L('Hibou Savant', 'Wise Owl')], ['🐸', L('Grenouille Chef', 'Chef Frog')]];
const ORD_MUL = [1, 1.5, 2, 2.5, 3];
const ordMul = () => ORD_MUL[Math.min(ORD_MUL.length - 1, S.ord.streak)];
function orderNeed(o) { return o.type === 'steal' || o.type === 'zone' ? Math.min(o.got, o.n) : Math.min(invQ(o.k), o.n); }
function orderText(o) {
  if (o.type === 'steal') return L(`Vole ${o.n} objets`, `Steal ${o.n} items`);
  if (o.type === 'zone') return L(`Vole ${o.n} objets : ${ZONES[o.zi].ico} ${ZONES[o.zi].n}`, `Steal ${o.n} items: ${ZONES[o.zi].ico} ${ZONES[o.zi].n}`);
  const d = info(o.k); return L(`Apporte ${o.n} ${d.e} ${d.n}`, `Bring ${o.n} ${d.e} ${d.n}`);
}
function newOrder() {
  const dps = depots().filter(d => unlocked(zoneAt(d.x, d.y)));
  // un dépôt ni trop près (sinon c'est trop facile) ni trop loin
  const dd = d => dist(P.x, P.y, d.x, d.y), mid = dps.filter(d => dd(d) > 420 && dd(d) < 1700);
  const dp = mid.length ? pick(mid) : dps.reduce((a, b) => dd(a) > dd(b) ? a : b);
  // le client se place à côté du point de dépôt, sur un endroit libre
  let x = dp.x + 80, y = dp.y + 30;
  for (let k = 0; k < 12 && blocked(x, y, 16); k++) { const a = k * .55; x = dp.x + Math.cos(a) * 90; y = dp.y + Math.sin(a) * 70; }
  if (dist(P.x, P.y, x, y) < 380) { const a = Math.atan2(y - P.y, x - P.x) || 0; for (let r = 420; r < 900; r += 60) { const nx = P.x + Math.cos(a) * r, ny = P.y + Math.sin(a) * r; if (unlocked(zoneAt(nx, ny)) && !blocked(nx, ny, 16)) { x = nx; y = ny; break; } } }
  const c = pick(CLIENTS), o = { e: c[0], name: c[1], x, y, got: 0, zi: 0 };
  const inv = Object.keys(S.inv).filter(k => S.inv[k] > 0);
  const prod = inv.filter(k => ING[k] && !ING[k].leg && ING[k].r <= 1 && S.inv[k] >= 2);
  const dish = inv.filter(k => RMAP[k] && S.inv[k] >= 1);
  const zones = ZONES.map((z, i) => i).filter(i => unlocked(i) && i !== zoneAt(x, y));
  const r = R();
  if (dish.length && r < .2) { o.type = 'dish'; o.k = pick(dish); o.n = Math.min(S.inv[o.k], 1 + Math.floor(R() * 3)); }
  else if (prod.length && r < .42) { o.type = 'prod'; o.k = pick(prod); o.n = Math.min(S.inv[o.k], 2 + Math.floor(R() * 5)); }
  else if (zones.length && r < .6) { o.type = 'zone'; o.zi = zoneAt(P.x, P.y) !== zoneAt(x, y) && unlocked(zoneAt(P.x, P.y)) ? zoneAt(P.x, P.y) : pick(zones); o.n = 3 + Math.floor(R() * 3); }
  else { o.type = 'steal'; o.n = Math.min(bagCap() - 1, 4 + Math.floor(R() * 3) + Math.min(4, Math.floor(S.den / 3))); }
  const travel = dist(P.x, P.y, x, y) / 140;
  o.max = o.t = Math.round(o.type === 'steal' ? 45 + o.n * 7 + travel : o.type === 'zone' ? 60 + o.n * 8 + travel * 2 : 35 + travel * 1.6);
  const base = 30 + 32 * S.den, typeB = { steal: 1, zone: 1.4, prod: .8, dish: 1.4 }[o.type];
  o.coins = Math.round(base * typeB + (o.k ? info(o.k).v * o.n * 1.5 : 0));
  o.bones = 1 + Math.floor(S.den / 5) + (o.type === 'dish' ? 1 : 0);
  G.order = o; G.orderIn = 0;
  sfx('deal'); toast(L(`${o.e} Commande express de ${o.name} : ${orderText(o)} en ${o.t} s !`, `${o.e} Express order from ${o.name}: ${orderText(o)} in ${o.t} s!`), 'gold', 3800);
}
function orderPick(it) {
  const o = G.order; if (!o || (o.type !== 'steal' && o.type !== 'zone')) return;
  if (o.type === 'zone' && it.zone !== o.zi) return;
  if (o.got < o.n) { o.got++; if (o.got === o.n) { toast(L(`${o.e} Commande prête : va voir ${o.name} !`, `${o.e} Order ready: go see ${o.name}!`), 'gold'); tone(880, .12, 'triangle', .06); tone(1320, .18, 'triangle', .05, .1); } }
}
function updateOrder(dt) {
  if (S.tut < 3 || (S.stats.deposits || 0) < 2) return;
  const o = G.order;
  if (!o) { if (S.intro < 3) return; G.orderNext = (G.orderNext ?? 20) - dt; if (G.orderNext <= 0) newOrder(); return; }
  o.t -= dt;
  const near = dist(P.x, P.y, o.x, o.y) < 62;
  if (near) {
    if (orderNeed(o) >= o.n) {
      const m = ordMul(), c = Math.round(o.coins * m);
      if (o.type === 'prod' || o.type === 'dish') addInv(o.k, -o.n);
      addCoins(c); S.bones += o.bones; addXP(10 + S.den * 4);
      S.ord.streak++; S.ord.done++; S.ord.best = Math.max(S.ord.best, S.ord.streak); track('orders');
      sfx('deposit'); sfx('jackpot'); confetti(o.x, o.y - 30, 50); G.shake = 6;
      floatText(o.x, o.y - 70, `+${fmt(c)} 🪙  +${o.bones} 🦴`, '#ffe066', 1.6);
      if (m > 1) floatText(o.x, o.y - 100, L(`Série ×${m} 🔥`, `Streak ×${m} 🔥`), '#ff9f43', 1.3);
      toast(L(`${o.e} Merci ! +${fmt(c)} 🪙 +${o.bones} 🦴 · série de ${S.ord.streak} (prochaine ×${ordMul()})`, `${o.e} Thanks! +${fmt(c)} 🪙 +${o.bones} 🦴 · streak of ${S.ord.streak} (next ×${ordMul()})`), 'gold');
      G.order = null; G.orderNext = 45 + R() * 30; save(); return;
    }
    if (G.time - (G.orderHint || -9) > 2.5) { G.orderHint = G.time; floatText(o.x, o.y - 70, L(`Encore ${o.n - orderNeed(o)} !`, `${o.n - orderNeed(o)} more!`), '#fff3c4'); }
  }
  if (o.t <= 0) {
    const lost = S.ord.streak; S.ord.streak = 0;
    floatText(o.x, o.y - 70, L('😤 Trop tard !', '😤 Too late!'), '#ff8a7a', 1.2); sfx('lose');
    toast(L(`${o.e} ${o.name} est parti${lost ? ` · série de ${lost} perdue` : ''}. Une autre commande arrive bientôt.`, `${o.e} ${o.name} left${lost ? ` · streak of ${lost} lost` : ''}. Another order is coming soon.`), 'bad');
    G.order = null; G.orderNext = 30 + R() * 25;
  }
}
function renderOrder() {
  const el = $('#order'), o = G.order;
  if (!o || G.state !== 'play') { clsT(el, 'hidden', true); return; }
  clsT(el, 'hidden', false);
  const done = orderNeed(o), ok = done >= o.n, urg = o.t < 15;
  const html = `<div class="o-top"><i>${o.e}</i><div><b>${orderText(o)}</b><small>${ok ? L(`✅ Prête : livre-la à ${o.name}`, `✅ Ready: deliver it to ${o.name}`) : `${done}/${o.n} · ${o.name}`} · ${fmt(Math.round(o.coins * ordMul()))} 🪙${ordMul() > 1 ? ` <em>×${ordMul()}</em>` : ''}</small></div><span class="${urg ? 'urg' : ''}">${Math.ceil(o.t)} s</span></div><div class="o-bar"><i style="width:${Math.max(0, o.t / o.max * 100)}%"></i></div>`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
  clsT(el, 'ready', ok); clsT(el, 'urgent', urg);
}
function drawClient(o) {
  light(o.x, o.y - 30, 100, '255,200,110');
  const b = Math.abs(Math.sin(G.t * 4)) * 4, ok = orderNeed(o) >= o.n;
  ell(o.x, o.y + 2, 18, 6, 'rgba(0,0,0,.25)');
  ctx.globalAlpha = .35 + Math.sin(G.t * 4) * .15; ell(o.x, o.y + 2, 30, 10, ok ? '#8fe36a' : '#ffd34a'); ctx.globalAlpha = 1;
  if (!(EMOJI_ART[o.e] && drawWalkArt(EMOJI_ART[o.e], o.x, o.y + 2, 46, -1, G.t, false))) drawEmo(o.e, 34, o.x, o.y - 18 - b);
  // bulle de commande avec l'anneau du chrono
  const bx = o.x, by = o.y - 74;
  ctx.fillStyle = 'rgba(255,253,248,.96)'; ctx.strokeStyle = 'rgba(46,32,20,.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(bx, by, 19, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = o.t < 15 ? '#e8352a' : '#e0a33a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(bx, by, 19, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, o.t / o.max)); ctx.stroke();
  drawEmo(ok ? '✅' : o.k ? info(o.k).e : '🎒', 18, bx, by);
}

// ===== Combo de butin : ramasser vite multiplie la valeur du butin =====
const COMBO_WIN = 2.2;
const comboMul = n => n >= 10 ? 5 : n >= 6 ? 3 : n >= 3 ? 2 : 1;
const dogChasing = () => guards.some(g => g.state === 'chase');
function comboPick(it) {
  G.combo = (G.comboT > 0 ? G.combo : 0) + 1; G.comboT = COMBO_WIN;
  let m = comboMul(G.combo); const hot = m > 1 && dogChasing(); if (hot) m *= 1.5;
  G.comboM = m; G.comboHot = hot;
  if (G.combo > (S.comboBest || 0)) S.comboBest = G.combo;
  if (m > 1) {
    tone(520 + Math.min(G.combo, 16) * 45, .08, 'triangle', .05);
    if ([3, 6, 10].includes(G.combo)) { floatText(P.x, P.y - 90, `COMBO ×${comboMul(G.combo)} !`, '#ffb21e', 1.4); sparkle(P.x, P.y - 40, '#ffd34a', 14); G.shake = Math.max(G.shake, 3); }
  }
  return m;
}
function updateCombo(dt) {
  if (G.comboT > 0) {
    G.comboT -= dt;
    if (G.comboT <= 0) { if (G.combo >= 3) floatText(P.x, P.y - 80, L(`Combo de ${G.combo} 👏`, `Combo of ${G.combo} 👏`), '#fff3c4'); G.combo = 0; G.comboM = 1; G.comboHot = false; }
  }
}
function drawCombo() {
  if (!(G.comboT > 0) || (G.comboM || 1) <= 1) return;
  const sx = (P.x - camLeft()) * SCALE, sy = (P.y - camTop()) * SCALE - 118 * SCALE;
  const k = G.comboT / COMBO_WIN, txt = `×${+G.comboM.toFixed(1)}${G.comboHot ? ' 🔥' : ''}`;
  ctx.save(); ctx.translate(sx, sy); const pop = 1 + Math.max(0, G.comboT - (COMBO_WIN - .15)) * 2; ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(26,22,14,.72)'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
  ctx.strokeStyle = G.comboHot ? '#ff6b3a' : '#ffd34a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.font = '900 14px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = G.comboHot ? '#ffb08a' : '#ffe27a'; ctx.fillText(txt, 0, 1);
  ctx.font = '700 8px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(`COMBO ${G.combo}`, 0, 34);
  ctx.restore();
}
function updateEvents(dt) {
  { const t0 = (G.dayT || 0) % DAY_CYCLE; G.dayT = (G.dayT || 0) + dt; const t1 = G.dayT % DAY_CYCLE;
    if (t0 < DUSK && t1 >= DUSK) showDaySummary();
    if (t1 < t0) { newDay(); if ((G.adDays = (G.adDays || 0) + 1) % 2 === 0) G.adOwed = true; }   // pub due toutes les 2 journées (20 min)
  }
  if (!G.offline && G.time - (G.rotToastT || -9) > 2) {
    if (G.witherN) { toast(L(`🥀 ${G.witherN} culture${G.witherN > 1 ? 's ont' : ' a'} fané faute d'être récoltée${G.witherN > 1 ? 's' : ''}. Passe dessus pour ${G.witherN > 1 ? 'les' : "l'"}arracher, puis replante.`, `🥀 ${G.witherN} crop${G.witherN > 1 ? 's' : ''} wilted because ${G.witherN > 1 ? 'they were' : 'it was'} not harvested. Walk over ${G.witherN > 1 ? 'them' : 'it'} to pull ${G.witherN > 1 ? 'them' : 'it'} up, then replant.`), 'bad', 4500); G.witherN = 0; G.wiltN = 0; G.rotToastT = G.time; }
    else if (G.wiltN) { toast(L(`⚠️ ${G.wiltN} récolte${G.wiltN > 1 ? 's commencent' : ' commence'} à faner : ramasse-${G.wiltN > 1 ? 'les' : 'la'} vite !`, `⚠️ ${G.wiltN} harvest${G.wiltN > 1 ? 's are' : ' is'} starting to wilt: pick ${G.wiltN > 1 ? 'them' : 'it'} up quickly!`), 'gold', 4000); G.wiltN = 0; G.rotToastT = G.time; }
  }
  if (G.chest) {
    G.chest.t -= dt;
    if (dist(G.chest.x, G.chest.y, P.x, P.y) < 38) { const t = G.chest.type; G.chest = null; openChest(t); }
    else if (G.chest.t <= 0) { G.chest = null; toast(L('🧰 Le coffre a disparu…', '🧰 The chest disappeared…'), 'bad'); }
  } else { G.chestNext -= dt * (WEV.chest || 1); if (G.chestNext <= 0 && S.tut >= 3) { G.chestNext = 95 + R() * 80; spawnChest(); } }
  if (G.rainBanner > 0) G.rainBanner -= dt;
  if (G.rainClean > 0) { G.rainClean -= dt; if (G.rainClean <= 0) G.items = G.items.filter(it => !it.rain); }
  if (G.rainT > 0) {
    G.rainT -= dt;
    // averse dense : de plus en plus forte, avec des sacs d'or (jackpots)
    // sur téléphone : deux fois moins de pièces au sol, mais chacune vaut double (même gain, écran plus lisible et plus fluide)
    const rk = document.body.classList.contains('touch') ? .5 : 1;
    G.rainAcc = (G.rainAcc || 0) + dt * (10 + 8 * (1 - G.rainT / RAIN_LEN)) * rk;
    while (G.rainAcc >= 1) {
      G.rainAcc--;
      const a = R() * TAU, r = 50 + R() * 400, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r, zi = zoneAt(x, y);
      if (!unlocked(zi) || blocked(x, y, 12)) continue;
      const it = spawnItem(zi, x, y, 'coin'); it.drop = 1 + R() * .7; it.rain = true;
      it.a = Math.round((it.a + 2 + S.den * 1.5) / rk); if (R() < .07) { it.big = true; it.a *= 8; }
    }
    if (G.rainT <= 0) { G.rainClean = 30; toast(L(`🌤️ Fin de la pluie d'or : ${G.rainCnt || 0} pièces ramassées, +${fmt(G.rainGot || 0)} 🪙`, `🌤️ Gold rain over: ${G.rainCnt || 0} coins collected, +${fmt(G.rainGot || 0)} 🪙`), 'gold', 4000); sfx('deposit'); }
  } else {
    G.rainNext -= dt;
    if (G.rainNext <= 12 && !G.rainWarn && ((S.tut >= 3 && S.intro >= 3) || G.newPlayer)) { G.rainWarn = true; toast(L('☁️✨ Des nuages dorés approchent… Prépare-toi !', '☁️✨ Golden clouds are coming… Get ready!')); tone(330, .6, 'sine', .05, 0, 1.5); }
    if (G.rainNext <= 0 && ((S.tut >= 3 && S.intro >= 3) || G.newPlayer)) {
      G.rainT = RAIN_LEN; G.rainNext = G.time >= RAIN_SLOW_AFTER ? 600 : 300;   // toutes les 5 min, puis toutes les 10 min après 25 min de jeu dans la session
      G.rainWarn = false; G.rainGot = 0; G.rainCnt = 0; G.rainBanner = 2.8; G.shake = 14;
      sfx('rainstart'); confetti(P.x, P.y - 60, 60, ['#ffd34a', '#ffe9a0', '#f2a93b']);
    }
  }
}
const TUTO = [
  () => document.body.classList.contains('touch') ? L('Déplace le loup avec le joystick 🕹️', 'Move the wolf with the joystick 🕹️') : L('Déplace le loup avec ZQSD, WASD ou les flèches', 'Move the wolf with WASD or the arrow keys'),
  () => L('Ramasse de la nourriture 🍎 en passant dessus', 'Pick up food 🍎 by walking over it'),
  () => L('Rapporte ton butin à la tanière 🏠 pour le vendre (suis la flèche)', 'Bring your loot back to the den 🏠 to sell it (follow the arrow)'),
  () => L('Ouvre la Tanière 🏠 pour l\'améliorer et débloquer Le Marché !', 'Open the Den 🏠 to upgrade it and unlock The Market!'),
  () => L('Méfie-toi des chiens 🐕 ! Cache-toi dans les buissons 🌿 ou fais une Ruée ⚡', 'Watch out for the dogs 🐕! Hide in the bushes 🌿 or use a Dash ⚡'),
];
const FTUTO = [
  () => L('🌾 Va à ta ferme (sous la tanière) et marche sur une parcelle pour planter du blé', '🌾 Go to your farm (below the den) and walk on a plot to plant wheat'),
  () => L('💧 Remplis ton arrosoir au puits, puis marche sur les pousses pour les arroser', '💧 Fill your watering can at the well, then walk over the sprouts to water them'),
  () => L('⏳ Arrose le blé une seule fois après l\'avoir planté : il pousse tout seul, puis récolte-le quand il est doré', '⏳ Water the wheat just once after planting it: it grows on its own, then harvest it when it turns golden'),
  () => S.works.moulin ? L('🌀 Entre dans le Moulin et transforme 3 blés en farine', '🌀 Enter the Mill and turn 3 wheat into flour') : L('🌀 Construis le Moulin (en haut, au-dessus de la tanière) pour faire de la farine', '🌀 Build the Mill (at the top, above the den) to make flour'),
];
// Tuto guidé (3 étapes jouées, avec une flèche) : ramasser une pomme, la vendre au dépôt, planter du blé.
// Le joueur arrive directement dans le jeu : ni calendrier ni fenêtre d'aide avant d'avoir joué.
const INTRO = [
  () => L('🍎 Ramasse cette pomme : marche dessus (suis la flèche)', '🍎 Grab that apple: walk over it (follow the arrow)'),
  () => L('🏠 Rapporte-la au dépôt, devant ta tanière, pour la vendre', '🏠 Bring it to the drop-off in front of your den to sell it'),
  () => L('🌾 Marche sur une parcelle de ta ferme pour planter du blé', '🌾 Walk onto a plot of your farm to plant wheat'),
];
const INTRO_REWARD = { c: 40, w: 6 };     // de quoi agrandir la tanière (80 🪙 + 6 🪵) après un ou deux sacs de nourriture
function introStart() {
  if (S.intro !== 0 || G.items.some(i => i.tut)) return;
  let x = P.x + 230, y = 1440;
  for (let k = 0; k < 20 && (blocked(x, y, 16) || inReserved(x, y, 10)); k++) { x = P.x + 180 + k * 12; y = 1420 + (k % 3) * 20; }
  const it = spawnItem(0, x, y, 'apple'); it.tut = true;
}
function introTarget() {
  if (S.intro === 0) {
    const it = G.items.find(i => i.tut) || G.items.filter(i => i.zone === 0 && ITEMS[i.k]).reduce((a, b) => !a || dist(P.x, P.y, b.x, b.y) < dist(P.x, P.y, a.x, a.y) ? b : a, null);
    return it && { x: it.x, y: it.y, e: ITEMS[it.k] ? ITEMS[it.k].e : '🍎' };
  }
  if (S.intro === 1) return { x: DEPOSIT.x, y: DEPOSIT.y, e: '🏠' };
  if (S.intro === 2) { const r = plotRect(0); return { x: r.x + 36, y: r.y + 30, e: '🌾' }; }
  if (G.pupGuide && S.pup) { if (PUP.near) G.pupGuide = false; else return { x: PUP.x, y: PUP.y - 10, e: '🐾' }; }
  return null;
}
function introAdvance(step) {
  if (S.intro !== step) return;
  S.intro = step + 1; sfx('level'); confetti(P.x, P.y - 30, 18, ['#ffd34a', '#8fe36a', '#fff']);
  Tel.send('tutorial_step', { tutorial: 'intro', step_id: ['apple', 'deposit', 'plant'][step] || 'other', step_index: step + 1 });
  if (S.intro >= 3) introDone(false); else save();
}
function introDone(skipped) {
  if (!G.tutSent && (skipped || S.intro <= 3)) { G.tutSent = true; Tel.send('tutorial_completed', { tutorial: 'intro', skipped: !!skipped, step_index: Math.min(S.intro, 3) }); }
  S.intro = 3; S.tut = Math.max(S.tut, 3);
  addCoins(INTRO_REWARD.c); S.wood += INTRO_REWARD.w;
  toast(skipped ? L(`Tuto passé · +${INTRO_REWARD.c} 🪙 +${INTRO_REWARD.w} 🪵 pour bien démarrer`, `Tutorial skipped · +${INTRO_REWARD.c} 🪙 +${INTRO_REWARD.w} 🪵 to get started`)
    : L(`🎉 Bien joué ! +${INTRO_REWARD.c} 🪙 +${INTRO_REWARD.w} 🪵 — agrandis ta tanière 🏠 pour ouvrir Le Marché !`, `🎉 Well done! +${INTRO_REWARD.c} 🪙 +${INTRO_REWARD.w} 🪵 — expand your den 🏠 to open The Market!`), 'legend', 5000);
  sfx('legend'); updateHUD(); updateBadges(); save();
}
function updateTutorial(dt) {
  // un joueur qui agrandit sa tanière avant de finir le tuto (il n'a pas encore planté) : on termine le tuto pour débloquer Ferme, Tuto, Ateliers, Quêtes…
  if (S.intro < 3 && S.den >= 2 && G.state === 'play') { introDone(false); return; }
  if (S.tut === 0 && P.moved > 220) S.tut = 1;
  if (S.tut === 3 && S.den >= 2) { S.tut = 4; G.hintT = 9; }
  if (S.tut === 4) { G.hintT -= dt; if (G.hintT <= 0) S.tut = 5; }
  const h = $('#hint'), skip = $('#intro-skip');
  if (S.intro < 3) {
    if (S.intro === 0 && !G.items.some(i => i.tut)) introStart();
    const tip = INTRO[S.intro]();
    if (h._t !== tip) { h._t = tip; h.textContent = tip; }
    clsT(h, 'hidden', false); clsT(h, 'intro', true); clsT(skip, 'hidden', false);
    return;
  }
  clsT(h, 'intro', false); clsT(skip, 'hidden', true);
  // calendrier de connexion : pour une nouvelle partie, après 3 minutes de jeu (jamais au premier lancement)
  if (G.calPending && S.playTime >= 180 && $('#popup').classList.contains('hidden') && $('#modal').classList.contains('hidden')) { G.calPending = false; showDaily(); }
  let tip = null;
  const dc = denCost(S.den);
  if (S.den === 1 && S.coins >= dc.c && S.wood >= dc.w && S.stone >= dc.s) tip = L('🏠 Tu peux agrandir ta tanière ! Ouvre le menu 🏠 Tanière pour débloquer Le Marché', '🏠 You can expand your den! Open the 🏠 Den menu to unlock The Market');
  else if (S.tut < 3) tip = TUTO[S.tut]();
  else if (S.ftut < FTUTO.length) tip = FTUTO[S.ftut]();
  else if (S.tut < TUTO.length) tip = TUTO[S.tut]();
  if (!tip && S.den === 1) tip = L(`🏠 Objectif : agrandir ta tanière pour ouvrir Le Marché (${fmt(Math.min(S.coins, dc.c))}/${dc.c} 🪙 · ${Math.min(S.wood, dc.w)}/${dc.w} 🪵)`, `🏠 Goal: expand your den to open The Market (${fmt(Math.min(S.coins, dc.c))}/${dc.c} 🪙 · ${Math.min(S.wood, dc.w)}/${dc.w} 🪵)`);
  if (!tip && S.bag.length >= bagCap()) tip = L('🎒 Sac plein ! Rapporte ton butin à la tanière', '🎒 Bag full! Bring your loot back to the den');
  if (!tip) { clsT(h, 'hidden', true); G.hintKey = null; return; }
  if (G.hintKey !== tip) { G.hintKey = tip; G.hintSince = G.t; h._t = tip; h.textContent = tip; }
  // sur téléphone, un conseil ne reste affiché que 7 s, puis revient 7 s chaque minute tant qu'il est utile (l'écran reste dégagé)
  const age = G.t - (G.hintSince || 0), quiet = document.body.classList.contains('touch') && age > 7 && (age % 60) > 7;
  h.classList.toggle('hidden', quiet);
}

/* ================= Rendu ================= */
const ECACHE = {};

// ---------- Art peint : images du dossier img/ qui remplacent le dessin en code dès qu'elles sont chargées ----------
// ART_LIST est tenue à jour par tools/slice.py : seuls les fichiers présents sont demandés (aucune erreur 404).
const ART_V = '20261221b';
const ART_LIST = ['acacia', 'acornbasket', 'ambroisie', 'amphora', 'anchor', 'apple', 'aurorapearl', 'autumnbush', 'autumncabin', 'autumntart', 'azalea', 'badger', 'bag', 'bakery', 'bamboo_big', 'bamboo_small', 'bamboobun', 'bambooftn', 'bamboohut', 'bamboosoup', 'bananatree', 'banner', 'baobab', 'barley', 'barn', 'barrel', 'basket', 'bat', 'beachhut', 'bear', 'bee', 'beehive', 'bench', 'berries', 'berrybush', 'birch_gold', 'biscuitelec', 'biscuits', 'blackberry', 'bone', 'bonsai', 'bread', 'bridge', 'bucket', 'bunting', 'bush', 'butterfly', 'c_bambooshoot', 'c_bambooshoot_1', 'c_bambooshoot_2', 'c_barley', 'c_barley_1', 'c_barley_2', 'c_berrybush', 'c_berrybush_1', 'c_berrybush_2', 'c_blackberry', 'c_blackberry_1', 'c_blackberry_2', 'c_cacao', 'c_cacao_1', 'c_cacao_2', 'c_cloudberry', 'c_cloudberry_1', 'c_cloudberry_2', 'c_cocoa', 'c_cocoa_1', 'c_cocoa_2', 'c_corncrop', 'c_corncrop_1', 'c_corncrop_2', 'c_cranberry', 'c_cranberry_1', 'c_cranberry_2', 'c_edelweiss', 'c_edelweiss_1', 'c_edelweiss_2', 'c_firetomato', 'c_firetomato_1', 'c_firetomato_2', 'c_frostflower', 'c_frostflower_1', 'c_frostflower_2', 'c_glowcrop', 'c_glowcrop_1', 'c_glowcrop_2', 'c_hellpepper', 'c_hellpepper_1', 'c_hellpepper_2', 'c_honeyflower', 'c_honeyflower_1', 'c_honeyflower_2', 'c_lavender', 'c_lavender_1', 'c_lavender_2', 'c_lemon', 'c_lemon_1', 'c_lemon_2', 'c_lotus', 'c_lotus_1', 'c_lotus_2', 'c_marshflower', 'c_marshflower_1', 'c_marshflower_2', 'c_matcha', 'c_matcha_1', 'c_matcha_2', 'c_mint', 'c_mint_1', 'c_mint_2', 'c_mushcrop', 'c_mushcrop_1', 'c_mushcrop_2', 'c_nobleherb', 'c_nobleherb_1', 'c_nobleherb_2', 'c_oddroot', 'c_oddroot_1', 'c_oddroot_2', 'c_pineappleplant', 'c_pineappleplant_1', 'c_pineappleplant_2', 'c_polarberry', 'c_polarberry_1', 'c_polarberry_2', 'c_potato', 'c_potato_1', 'c_potato_2', 'c_pumpkin', 'c_pumpkin_1', 'c_pumpkin_2', 'c_royalgrape', 'c_royalgrape_1', 'c_royalgrape_2', 'c_rye', 'c_rye_1', 'c_rye_2', 'c_seaspice', 'c_seaspice_1', 'c_seaspice_2', 'c_seaweed', 'c_seaweed_1', 'c_seaweed_2', 'c_sorghum', 'c_sorghum_1', 'c_sorghum_2', 'c_sugarcrystal', 'c_sugarcrystal_1', 'c_sugarcrystal_2', 'c_sunflower', 'c_sunflower_1', 'c_sunflower_2', 'c_truffle', 'c_truffle_1', 'c_truffle_2', 'c_tulip', 'c_tulip_1', 'c_tulip_2', 'c_volcspice', 'c_volcspice_1', 'c_volcspice_2', 'c_wheat', 'c_wheat_1', 'c_wheat_2', 'cabbage', 'cabin', 'cacaobar', 'cake', 'canalboat', 'carrot', 'carrotbunch', 'cart', 'castle', 'castle_full', 'caterpillar', 'chalet', 'chameleon', 'cheese', 'cherries', 'chest', 'chestnut', 'chestopen', 'chocoardent', 'chocobar', 'chocochaud', 'chocolate', 'cliff', 'cloudberryjam', 'cocoa', 'coconutdrink', 'coin', 'coinbag', 'confiture', 'construction', 'corn', 'cow', 'crab', 'crane', 'crate', 'crocodile', 'croissant', 'croissantdore', 'croissantgele', 'crystal', 'crystalcave', 'd_arch', 'd_banner', 'd_fountain', 'd_garden', 'd_lighttree', 'd_royalmill', 'd_statue', 'd_trophy', 'daisies', 'deadtree', 'deer', 'den', 'dog', 'donut', 'dragon', 'drum', 'drumstick', 'duck', 'dutchhouse', 'eagle', 'edelweiss', 'egg', 'ember', 'epicseed', 'farine', 'farmstone', 'fence', 'fern', 'festin12', 'firetomato', 'firewood', 'fish', 'fjordhouse', 'fjordsoup', 'flan', 'flowerhill', 'flowerpot', 'fondue', 'fox', 'foxwild', 'frites', 'frog', 'frostflower', 'fruittree', 'gate', 'gateau', 'ghostmist', 'giantflower', 'gift', 'gigot', 'giraffe', 'glowspore', 'goat', 'goldfish', 'goldlotus', 'goldwheat', 'goudawheel', 'grapes', 'ground_grass', 'ground_plaza', 'ground_road', 'hat_beret', 'hat_ninja', 'hat_pirate', 'hat_straw', 'hat_tophat', 'hat_toque', 'haybale', 'hedge', 'hedgehog', 'hedgehoghelper', 'hedgerow', 'hen', 'henhouse', 'hibiscus', 'hill_big', 'hill_small', 'honey', 'honeycomb', 'horse', 'house', 'huile', 'i_ach', 'i_bag', 'i_book', 'i_coins', 'i_dash', 'i_den', 'i_farm', 'i_lure', 'i_quests', 'i_settings', 'i_shadow', 'i_sniff', 'i_sprint', 'i_tuto', 'i_wardrobe', 'i_works', 'icefruit', 'igloo', 'junglesmoothie', 'jungletemple', 'jungletree', 'kingfisher', 'kitchen', 'koipond', 'lantern', 'lavahouse', 'lavapepper', 'lavbarrow', 'lavcookie', 'lavhoney', 'lavicecream', 'lavrow', 'lavtree', 'leafpile', 'legseed', 'lemon', 'lighthouse', 'lilypads', 'limonade', 'lioncub', 'lizard', 'llama', 'lobster', 'log', 'mangoslice', 'maple_orange', 'maple_red', 'maplesyrup', 'marshflower', 'matchacake', 'meadow', 'meerkat', 'milk', 'milkcans', 'mill', 'mint', 'monkey', 'moonflower', 'mosslog', 'mossrock', 'mosstree', 'mound', 'muffin', 'mushroom', 'net', 'nobleherb', 'oak', 'oddroot', 'oldwall', 'onigiri', 'otter', 'owl', 'oyster', 'pain', 'painanciens', 'painarc', 'painfantome', 'painmagique', 'painseigle', 'painvolcan', 'palm', 'palm_big', 'palm_small', 'panda', 'pandastatue', 'paperlantern', 'parrot', 'passionfruit', 'pastry', 'peacock', 'peaksalt', 'penguin', 'phoenix', 'pie', 'pier', 'pig', 'pine', 'pineapple', 'pizza', 'pizzacosmique', 'polarberry', 'pond', 'popcorn', 'poplar', 'potato', 'pretzel', 'prism', 'puffin', 'pumpkin', 'pumpkinbig', 'rabbit', 'raccoon', 'ram', 'rareseed', 'redbridge', 'redpanda', 'redshroom', 'reeds', 'reindeer', 'relay_cart', 'relay_post', 'relay_sign', 'relay_well', 'risotto', 'roastchestnuts', 'rocks', 'rowboat', 'royalcake', 'royalgrape', 'runestone', 'rye', 'sack', 'sailboat', 'sakura_big', 'sakura_small', 'sakuramochi', 'sandcastle', 'sandwich', 'sausage', 'savannahut', 'savannastew', 'scarecrow', 'scorpion', 'scroll', 'seal', 'seashells', 'seaspice', 'seaturtle', 'seaweed', 'sheaf', 'sheep', 'shrimp', 'shrooms', 'signpost', 'sloth', 'smokedsalmon', 'snail', 'snowflake', 'snowman', 'snowpine', 'sorbet', 'soupe', 'springroll', 'sprout', 'squirrel', 'stalag', 'stall', 'statue', 'steak', 'steppingstones', 'stone', 'stoneidol', 'stonelantern', 'stonewall', 'stool', 'stork', 'strawberry', 'stroopwafel', 'stump', 'sucette', 'sugarcrystal', 'sunflower', 'sunstone', 'surfboard', 'sushi', 'sushiroll', 'swampherb', 'swan', 'tallgrass', 'tanuki', 'tartebaies', 'tartecitrouille', 'tartelune', 'teahouse', 'termitemound', 'the', 'thunderberry', 'tisane', 'toucan', 'treasurechest', 'tropicalpie', 'trout', 'troutplate', 'truffle', 'tulipcake', 'tulipcart', 'tulipmill', 'tuliprowred', 'tuliprowyellow', 'turkey', 'turtle', 'vent', 'vikingboat', 'volcspice', 'warehouse', 'water', 'water_anim', 'watercress', 'waterfall', 'wateringcan', 'watermill_moss', 'well', 'wheat', 'wheelbarrow', 'whiterabbit', 'willow', 'witheredplant', 'wolf', 'wood', 'woodenshoe', 'workshop', 'youngplant'];
const ART = {};
const EMOJI_ART = {};
// sol peint : tuile en miroir 2×2 (aucun raccord visible), légèrement teintée à la couleur de la région
function groundArtTile(z) {
  const im = ART['ground_' + z.ground]; if (!im) return null;
  if (z._gt) return z._gt;
  const n = im.width, c = document.createElement('canvas'); c.width = c.height = n * 2; const g = c.getContext('2d');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(sx > 0 ? 0 : n * 2, sy > 0 ? 0 : n * 2); g.scale(sx, sy); g.drawImage(im, 0, 0); g.restore(); }
  g.globalAlpha = z.tint || .16; g.fillStyle = z.g; g.fillRect(0, 0, n * 2, n * 2);
  return z._gt = c;
}
// boutons du HUD : icônes peintes à la place des emojis
const MENU_ICO = { guide: 'i_tuto', den: 'i_den', farm: 'i_farm', works: 'i_works', book: 'i_book', quests: 'i_quests', wardrobe: 'i_wardrobe', ach: 'i_ach', settings: 'i_settings' };
const PW_ICO = { 'pw-sprint': 'i_sprint', 'pw-flair': 'i_sniff', 'pw-shadow': 'i_shadow', 'pw-lure': 'i_lure', 'pw-dash': 'i_dash' };
function artIcon(el, n) {
  if (!el || !ART[n] || el.querySelector('img.ico')) return;
  const t = [...el.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (!t) return;
  const img = document.createElement('img'); img.className = 'ico'; img.alt = ''; img.src = 'img/' + n + '.png?v=' + ART_V; el.replaceChild(img, t);
}
function artStatic() {
  try {
    document.querySelectorAll('.menu-btns button[data-panel]').forEach(b => artIcon(b, MENU_ICO[b.dataset.panel]));
    for (const id in PW_ICO) artIcon(document.getElementById(id), PW_ICO[id]);
    document.querySelectorAll('.res span, #h-bagcard > span').forEach(sp => { const t = [...sp.childNodes].find(x => x.nodeType === 3 && x.textContent.trim()); if (!t) return; const e = t.textContent.trim(), n = EMOJI_ART[e]; if (n && ART[n]) artIcon(sp, n); });
  } catch (e) { }
}
function artReady() { for (const k in ECACHE) delete ECACHE[k]; ART_RE = null; artStatic(); ZONES.forEach(z => { if (z._grec && !z._gt) { const t = groundArtTile(z); if (t) z.pat = ctx.createPattern(t, 'repeat'); } }); if (ART.wolf) { const a = document.querySelector('.avatar'); if (a && !a.querySelector('img')) a.innerHTML = '<img src="img/wolf.png?v=' + ART_V + '" alt="">'; } }
// dans les menus, les emojis qui ont une image peinte sont remplacés par l'image (jamais à l'intérieur des balises)
let ART_RE = null;
function artHTML(h) {
  if (!ART_RE) { const ks = Object.keys(EMOJI_ART).filter(e => ART[EMOJI_ART[e]]); if (!ks.length) return h; ART_RE = new RegExp(ks.sort((a, b) => b.length - a.length).map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'); }
  return h.split(/(<[^>]*>)/).map((t, i) => i % 2 ? t : t.replace(ART_RE, e => `<img class="emo" src="img/${EMOJI_ART[e]}.png?v=${ART_V}" alt="${e}">`)).join('');
}

// les images arrivent une par une : on refait les calculs d'affichage au plus toutes les 150 ms (et non 369 fois)
let ART_PEND = 0;
const artSoon = () => { if (!ART_PEND) ART_PEND = setTimeout(() => { ART_PEND = 0; artReady(); }, 150); };
// celles du début de partie d'abord (loup, ferme, tanière, premiers objets), puis les autres
const ART_FIRST = ['wolf', 'wheat', 'apple', 'farm', 'den', 'well', 'dog', 'hen', 'egg', 'carrot', 'bread', 'coin', 'wood', 'stone', 'bone'];
for (const n of [...ART_LIST.filter(n => ART_FIRST.some(f => n.startsWith(f))), ...ART_LIST.filter(n => !ART_FIRST.some(f => n.startsWith(f)))]) { const im = new Image(); im.onload = () => { ART[n] = im; artSoon(); }; im.src = 'img/' + n + '.png?v=' + ART_V; }
// un emoji d'objet, de ressource ou d'ingrédient prend l'image du même nom (pomme → img/apple.png)
function mapEmojiArt() {
  const add = (e, n) => { if (e && ART_LIST.includes(n) && !EMOJI_ART[e]) EMOJI_ART[e] = n; };
  for (const D of [ITEMS, ING, RES]) for (const k in D) add(D[k].e, k);
  for (const r of RECIPES) add(r.e, r.id);
  for (const h of HELPERS) add(h.e, h.id);
  for (const d of DECOS) add(d.e, 'd_' + d.id);
  for (const [e, n] of Object.entries(ART_EMOJI_EXTRA)) add(e, n);
}
// personnages et décors dessinés en emoji ailleurs
const ART_EMOJI_EXTRA = { '🦊': 'fox', '🦡': 'badger', '🐰': 'rabbit', '🐇': 'rabbit', '🐑': 'sheep', '🐖': 'pig', '🐷': 'pig', '🐔': 'hen', '🐄': 'cow', '🐮': 'cow', '🐻': 'bear', '🦝': 'raccoon', '🦔': 'hedgehog', '🦉': 'owl', '🦆': 'duck', '🐧': 'penguin', '🦭': 'seal', '🦚': 'peacock', '🐴': 'horse', '🦢': 'swan', '🐐': 'goat', '🦙': 'llama', '🦅': 'eagle', '🐏': 'ram', '🐸': 'frog', '🐊': 'crocodile', '🦇': 'bat', '🐌': 'snail', '🐛': 'caterpillar', '🦌': 'deer', '🦎': 'lizard', '🐉': 'dragon', '🦂': 'scorpion', '🐿️': 'squirrel', '🐝': 'bee', '🐠': 'goldfish', '🦋': 'butterfly', '🦩': 'crane', '🐢': 'turtle', '🦥': 'tanuki', '🐼': 'panda', '🐨': 'redpanda', '🐒': 'monkey', '🦦': 'otter', '🐦': 'kingfisher', '🐈': 'foxwild', '🪿': 'swan', '🐁': 'whiterabbit', '🦤': 'stork', '🦜': 'parrot', '🦀': 'crab', '🐋': 'seaturtle', '🐆': 'lioncub', '🦒': 'giraffe', '🦫': 'meerkat', '🦆': 'toucan', '🦘': 'sloth', '🦖': 'chameleon', '🦬': 'reindeer', '🐓': 'puffin', '🦈': 'seal', '🎡': 'tulipmill', '🏝️': 'palm_big', '🛕': 'jungletemple', '🌌': 'fjordhouse', '🌷': 'c_tulip', '🟡': 'c_pineappleplant', '🟤': 'c_sorghum', '🔶': 'c_cacao', '🟠': 'c_cloudberry', '🎎': 'sakura_small', '🏞️': 'waterfall', '🍁': 'maple_red', '🫛': 'c_matcha', '🪻': 'c_lavender', '🎍': 'c_bambooshoot', '🪴': 'c_lotus', '🔴': 'c_cranberry', '🦴': 'bone', '💧': 'water', '🏠': 'i_den', '📕': 'i_book', '🏆': 'i_ach', '⚙️': 'i_settings', '❓': 'i_tuto', '🏭': 'i_works', '🎩': 'i_wardrobe', '🎒': 'bag', '📜': 'scroll', '🧰': 'chest', '🌾': 'wheat', '🌱': 'sprout', '🎁': 'gift', '💰': 'coinbag' };
mapEmojiArt();

/* ================= Icônes dessinées (aucun emoji affiché) =================
   Chaque emoji du jeu est remplacé à l'écran par l'image peinte du même objet, ou par une icône
   dessinée ici. Ceux qui restent purement décoratifs sont simplement retirés du texte. */
const ICO_OUT = '#4a2a10';
function icoRG(g, x, y, r, a, b) { const k = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); k.addColorStop(0, a); k.addColorStop(1, b); return k; }
function icoEll(g, x, y, rx, ry, fill, stroke, lw) { g.beginPath(); g.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 3; g.stroke(); } }
function icoPoly(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); }
function icoStar(g, x, y, r, n, inner) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
function icoBadge(g, a, b, s) { icoEll(g, 0, 0, 27, 27, icoRG(g, 0, 0, 27, a, b), s, 3); }
const GOLD = ['#fff1a0', '#e3a21a', '#9a600a'];
const ICO = {
  coin(g) { icoEll(g, 0, 0, 26, 26, icoRG(g, 0, 0, 26, '#fff1a0', '#e3a21a'), '#9a600a', 4); icoEll(g, 0, 0, 18, 18, null, '#f8d466', 2.5); icoEll(g, 0, 5, 7, 6, '#b97c12'); for (const [a, b] of [[-8, -4], [-3, -9], [3, -9], [8, -4]]) icoEll(g, a, b, 3, 3.6, '#b97c12'); },
  drop(g) { g.beginPath(); g.moveTo(0, -28); g.bezierCurveTo(10, -12, 22, 0, 22, 10); g.arc(0, 10, 22, 0, Math.PI); g.bezierCurveTo(-22, 0, -10, -12, 0, -28); g.closePath(); g.fillStyle = icoRG(g, 0, 6, 26, '#bfeaff', '#2f8fd6'); g.fill(); g.strokeStyle = '#1d5f99'; g.lineWidth = 3; g.stroke(); icoEll(g, -8, 6, 4, 7, 'rgba(255,255,255,.75)'); },
  lock(g, open) { g.strokeStyle = '#5a6470'; g.lineWidth = 7; g.beginPath(); if (open) g.arc(12, -8, 12, Math.PI, 0); else g.arc(0, -6, 12, Math.PI, 0); g.stroke(); g.fillStyle = icoRG(g, 0, 8, 22, '#ffd85a', '#d8961a'); g.fillRect(-18, -6, 36, 28); g.strokeStyle = '#7a5206'; g.lineWidth = 3; g.strokeRect(-18, -6, 36, 28); icoEll(g, 0, 5, 4, 4, '#5a3412'); g.fillStyle = '#5a3412'; g.fillRect(-1.5, 6, 3, 8); },
  unlock(g) { ICO.lock(g, true); },
  check(g) { icoBadge(g, '#9be36a', '#3f9a24', '#22560f'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-11, 1); g.lineTo(-3, 10); g.lineTo(12, -8); g.stroke(); },
  star(g) { icoStar(g, 0, 0, 27, 5, .48); g.fillStyle = icoRG(g, 0, 0, 27, '#fff3a0', '#f0a818'); g.fill(); g.strokeStyle = '#9a600a'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); },
  sparkle(g) { for (const [x, y, r] of [[-4, 2, 20], [16, -14, 9], [-18, -16, 7]]) { icoStar(g, x, y, r, 4, .3); g.fillStyle = icoRG(g, x, y, r, '#fffbe0', '#f2c230'); g.fill(); g.strokeStyle = '#b07a0a'; g.lineWidth = 2; g.stroke(); } },
  puzzle(g) { g.beginPath(); g.moveTo(-20, -20); g.lineTo(-6, -20); g.arc(0, -20, 6, Math.PI, 0); g.lineTo(20, -20); g.lineTo(20, -6); g.arc(20, 0, 6, -Math.PI / 2, Math.PI / 2); g.lineTo(20, 20); g.lineTo(-20, 20); g.lineTo(-20, 6); g.arc(-20, 0, 6, Math.PI / 2, -Math.PI / 2, true); g.closePath(); g.fillStyle = icoRG(g, 0, 0, 26, '#b9a0ff', '#6a4ad0'); g.fill(); g.strokeStyle = '#33206e'; g.lineWidth = 3; g.stroke(); },
  toolbox(g) { g.strokeStyle = '#5a6470'; g.lineWidth = 5; g.strokeRect(-9, -20, 18, 10); g.fillStyle = icoRG(g, 0, 4, 26, '#ff8a6a', '#c0392b'); g.fillRect(-26, -12, 52, 32); g.strokeStyle = '#5e140c'; g.lineWidth = 3; g.strokeRect(-26, -12, 52, 32); g.fillStyle = '#5e140c'; g.fillRect(-26, -2, 52, 4); g.fillStyle = '#ffd34d'; g.fillRect(-5, -5, 10, 9); },
  crown(g) { icoPoly(g, [[-26, 16], [-26, -14], [-13, 0], [0, -22], [13, 0], [26, -14], [26, 16]]); g.fillStyle = icoRG(g, 0, 0, 28, ...GOLD.slice(0, 2)); g.fill(); g.strokeStyle = GOLD[2]; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); for (const [x, c] of [[-13, '#e0453a'], [0, '#3f86cf'], [13, '#4aa86a']]) icoEll(g, x, 8, 4, 4, c, '#5a3412', 1.5); },
  calendar(g) { g.fillStyle = '#fff6e0'; g.fillRect(-24, -18, 48, 42); g.strokeStyle = ICO_OUT; g.lineWidth = 3; g.strokeRect(-24, -18, 48, 42); g.fillStyle = '#d0453a'; g.fillRect(-24, -18, 48, 12); g.strokeRect(-24, -18, 48, 12); g.fillStyle = '#5a3412'; for (const x of [-14, 14]) g.fillRect(x - 2, -26, 4, 12); g.fillStyle = '#c8a46a'; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) g.fillRect(-19 + c * 10, -1 + r * 8, 6, 5); },
  question(g) { icoBadge(g, '#8fd0ff', '#2f7fc0', '#1d4f80'); g.fillStyle = '#fff'; g.font = '900 38px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 3); },
  bulb(g) { icoEll(g, 0, -6, 20, 20, icoRG(g, 0, -6, 22, '#fffbd0', '#ffd23a'), '#9a6a06', 3); g.fillStyle = '#8a8f96'; g.fillRect(-9, 12, 18, 12); g.strokeStyle = '#4a4f56'; g.lineWidth = 2; g.strokeRect(-9, 12, 18, 12); g.beginPath(); g.moveTo(-9, 18); g.lineTo(9, 18); g.stroke(); g.strokeStyle = '#e8a90e'; g.lineWidth = 2; g.beginPath(); g.moveTo(-5, 10); g.lineTo(-3, -4); g.lineTo(3, -4); g.lineTo(5, 10); g.stroke(); },
  potion(g) { g.beginPath(); g.moveTo(-7, -24); g.lineTo(7, -24); g.lineTo(7, -10); g.lineTo(22, 16); g.quadraticCurveTo(24, 24, 14, 24); g.lineTo(-14, 24); g.quadraticCurveTo(-24, 24, -22, 16); g.lineTo(-7, -10); g.closePath(); g.fillStyle = 'rgba(230,245,255,.9)'; g.fill(); g.strokeStyle = '#2f4a5f'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(-15, 4); g.lineTo(15, 4); g.lineTo(21, 16); g.quadraticCurveTo(22, 22, 14, 22); g.lineTo(-14, 22); g.quadraticCurveTo(-22, 22, -21, 16); g.closePath(); g.fillStyle = '#5fd06a'; g.fill(); icoEll(g, -4, 12, 3, 3, '#c8ffd0'); icoEll(g, 6, 8, 2, 2, '#c8ffd0'); g.fillStyle = '#a86d36'; g.fillRect(-8, -29, 16, 7); },
  hammer(g) { g.save(); g.rotate(-.6); g.fillStyle = '#a86d36'; g.fillRect(-4, -6, 8, 36); g.strokeStyle = ICO_OUT; g.lineWidth = 2.5; g.strokeRect(-4, -6, 8, 36); g.fillStyle = icoRG(g, 0, -14, 22, '#d9dde2', '#6d7681'); g.fillRect(-20, -24, 40, 16); g.strokeStyle = '#2e3338'; g.lineWidth = 3; g.strokeRect(-20, -24, 40, 16); g.restore(); },
  fast(g) { for (const x of [-12, 10]) { icoPoly(g, [[x - 12, -18], [x + 10, 0], [x - 12, 18]]); g.fillStyle = icoRG(g, x, 0, 20, '#9be36a', '#3f9a24'); g.fill(); g.strokeStyle = '#22560f'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); } },
  bolt(g) { icoPoly(g, [[6, -28], [-18, 4], [-2, 4], [-8, 28], [18, -6], [2, -6]]); g.fillStyle = icoRG(g, 0, 0, 28, '#fff3a0', '#f0a818'); g.fill(); g.strokeStyle = '#9a600a'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); },
  hourglass(g) { g.fillStyle = '#a86d36'; g.fillRect(-20, -26, 40, 6); g.fillRect(-20, 20, 40, 6); g.beginPath(); g.moveTo(-15, -20); g.lineTo(15, -20); g.lineTo(2, 0); g.lineTo(15, 20); g.lineTo(-15, 20); g.lineTo(-2, 0); g.closePath(); g.fillStyle = 'rgba(220,240,255,.85)'; g.fill(); g.strokeStyle = '#4a2a10'; g.lineWidth = 2.5; g.stroke(); icoPoly(g, [[-10, -15], [10, -15], [1, -3], [-1, -3]]); g.fillStyle = '#f2c84b'; g.fill(); icoPoly(g, [[-12, 18], [12, 18], [0, 8]]); g.fill(); },
  clock(g) { icoEll(g, 0, 2, 24, 24, icoRG(g, 0, 2, 24, '#ffffff', '#dfe6ea'), '#4a2a10', 3.5); g.strokeStyle = '#4a2a10'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -12); g.moveTo(0, 2); g.lineTo(10, 8); g.stroke(); g.fillStyle = '#d0453a'; g.fillRect(-6, -28, 12, 6); },
  map(g) { icoPoly(g, [[-26, -16], [-9, -22], [9, -16], [26, -22], [26, 18], [9, 24], [-9, 18], [-26, 24]]); g.fillStyle = '#f3e2b4'; g.fill(); g.strokeStyle = ICO_OUT; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = 'rgba(90,52,18,.35)'; g.beginPath(); g.moveTo(-9, -22); g.lineTo(-9, 18); g.moveTo(9, -16); g.lineTo(9, 24); g.stroke(); g.setLineDash([4, 4]); g.strokeStyle = '#d0453a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-18, 10); g.quadraticCurveTo(-4, -14, 14, 0); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d0453a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(10, -4); g.lineTo(18, 4); g.moveTo(18, -4); g.lineTo(10, 4); g.stroke(); },
  swirl(g) { g.strokeStyle = '#7a5ac8'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); for (let a = 0; a < 12; a += .2) { const r = 2 + a * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); },
  up(g) { icoBadge(g, '#9be36a', '#3f9a24', '#22560f'); icoPoly(g, [[0, -16], [15, 2], [6, 2], [6, 15], [-6, 15], [-6, 2], [-15, 2]]); g.fillStyle = '#fff'; g.fill(); },
  moon(g) { g.beginPath(); g.arc(0, 0, 24, .6, Math.PI * 2 - .6); g.arc(10, -6, 18, Math.PI * 2 - 1.2, 1.5, true); g.closePath(); g.fillStyle = icoRG(g, -6, 0, 24, '#fff7c8', '#f0c84a'); g.fill(); g.strokeStyle = '#9a7a0a'; g.lineWidth = 3; g.stroke(); },
  warning(g) { icoPoly(g, [[0, -26], [28, 22], [-28, 22]]); g.fillStyle = icoRG(g, 0, 4, 28, '#ffe27a', '#f0a818'); g.fill(); g.strokeStyle = '#7a4a06'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#4a2a10'; g.fillRect(-3, -10, 6, 18); icoEll(g, 0, 14, 3.4, 3.4, '#4a2a10'); },
  ticket(g) { g.save(); g.rotate(-.25); g.beginPath(); g.moveTo(-26, -14); g.lineTo(26, -14); g.lineTo(26, -5); g.arc(26, 0, 5, -Math.PI / 2, Math.PI / 2, true); g.lineTo(26, 14); g.lineTo(-26, 14); g.lineTo(-26, 5); g.arc(-26, 0, 5, Math.PI / 2, -Math.PI / 2, true); g.closePath(); g.fillStyle = icoRG(g, 0, 0, 26, '#ffb0c8', '#e0457a'); g.fill(); g.strokeStyle = '#6e1434'; g.lineWidth = 3; g.stroke(); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(10, -12); g.lineTo(10, 12); g.stroke(); g.setLineDash([]); icoStar(g, -6, 0, 7, 5, .45); g.fillStyle = '#fff'; g.fill(); g.restore(); },
  megaphone(g) { icoPoly(g, [[-22, -6], [-10, -6], [18, -22], [18, 22], [-10, 6], [-22, 6]]); g.fillStyle = icoRG(g, 0, 0, 26, '#ff8a6a', '#c0392b'); g.fill(); g.strokeStyle = '#5e140c'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#5e140c'; g.fillRect(-16, 6, 6, 12); g.strokeStyle = '#ffd34d'; g.lineWidth = 3; g.lineCap = 'round'; for (const a of [-.5, 0, .5]) { g.beginPath(); g.moveTo(22 + Math.cos(a) * 4, Math.sin(a) * 14); g.lineTo(22 + Math.cos(a) * 10, Math.sin(a) * 22); g.stroke(); } },
  refresh(g) { g.strokeStyle = '#3f9a24'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 18, -2.6, .8); g.stroke(); g.beginPath(); g.arc(0, 0, 18, .55, 2.95); g.stroke(); g.fillStyle = '#3f9a24'; icoPoly(g, [[16, 14], [26, 8], [24, 22]]); g.fill(); icoPoly(g, [[-16, -14], [-26, -8], [-24, -22]]); g.fill(); },
  medal(g) { icoPoly(g, [[-14, -28], [-2, -28], [6, -6], [-6, -6]]); g.fillStyle = '#3f86cf'; g.fill(); icoPoly(g, [[14, -28], [2, -28], [-6, -6], [6, -6]]); g.fillStyle = '#d0453a'; g.fill(); icoEll(g, 0, 8, 17, 17, icoRG(g, 0, 8, 17, ...GOLD.slice(0, 2)), GOLD[2], 3); icoStar(g, 0, 8, 9, 5, .45); g.fillStyle = '#fff6c0'; g.fill(); },
  trophy(g) { g.beginPath(); g.moveTo(-18, -22); g.lineTo(18, -22); g.quadraticCurveTo(18, 6, 0, 8); g.quadraticCurveTo(-18, 6, -18, -22); g.closePath(); g.fillStyle = icoRG(g, 0, -8, 22, ...GOLD.slice(0, 2)); g.fill(); g.strokeStyle = GOLD[2]; g.lineWidth = 3; g.stroke(); g.fillStyle = GOLD[1]; g.fillRect(-4, 8, 8, 10); g.fillRect(-14, 18, 28, 7); g.strokeRect(-14, 18, 28, 7); g.lineWidth = 4; g.beginPath(); g.arc(-20, -12, 7, 1.6, 4.7); g.stroke(); g.beginPath(); g.arc(20, -12, 7, -1.6, 1.6); g.stroke(); },
  cloud(g) { for (const [x, y, r] of [[-12, 4, 13], [4, -4, 16], [16, 6, 11]]) icoEll(g, x, y, r, r, '#ffffff', '#5a7a99', 3); g.fillStyle = '#fff'; g.fillRect(-12, 4, 28, 13); g.strokeStyle = '#5a7a99'; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, 17); g.lineTo(18, 17); g.stroke(); },
  rain(g) { g.save(); g.translate(0, -6); ICO.cloud(g); g.restore(); g.strokeStyle = '#2f8fd6'; g.lineWidth = 3; g.lineCap = 'round'; for (const x of [-10, 2, 14]) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x - 4, 27); g.stroke(); } },
  sun(g) { g.strokeStyle = '#f0a818'; g.lineWidth = 4; g.lineCap = 'round'; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.lineTo(Math.cos(a) * 27, Math.sin(a) * 27); g.stroke(); } icoEll(g, 0, 0, 14, 14, icoRG(g, 0, 0, 14, '#fff3a0', '#f0a818'), '#9a600a', 2.5); },
  paw(g) { icoEll(g, 2, 8, 12, 10, '#5a3412'); for (const [x, y] of [[-12, -6], [-3, -14], [8, -14], [16, -5]]) icoEll(g, x, y, 5, 6.5, '#5a3412'); },
  heart(g) { g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-30, 2, -22, -24, 0, -10); g.bezierCurveTo(22, -24, 30, 2, 0, 22); g.closePath(); g.fillStyle = icoRG(g, 0, 0, 26, '#e0a8ff', '#8a3ad0'); g.fill(); g.strokeStyle = '#3f106a'; g.lineWidth = 3; g.stroke(); },
  pin(g) { g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-8, 10, -20, 2, -20, -8); g.arc(0, -8, 20, Math.PI, 0); g.bezierCurveTo(20, 2, 8, 10, 0, 26); g.closePath(); g.fillStyle = icoRG(g, 0, -6, 24, '#ff8a6a', '#c0392b'); g.fill(); g.strokeStyle = '#5e140c'; g.lineWidth = 3; g.stroke(); icoEll(g, 0, -8, 7, 7, '#fff'); },
  trash(g) { g.fillStyle = icoRG(g, 0, 4, 24, '#d9dde2', '#7d8691'); g.beginPath(); g.moveTo(-17, -12); g.lineTo(17, -12); g.lineTo(13, 24); g.lineTo(-13, 24); g.closePath(); g.fill(); g.strokeStyle = '#3a4048'; g.lineWidth = 3; g.stroke(); g.fillRect(-22, -20, 44, 7); g.strokeRect(-22, -20, 44, 7); g.fillRect(-6, -26, 12, 6); for (const x of [-7, 0, 7]) { g.beginPath(); g.moveTo(x, -6); g.lineTo(x * .8, 18); g.stroke(); } },
  speaker(g) { icoPoly(g, [[-24, -8], [-12, -8], [2, -20], [2, 20], [-12, 8], [-24, 8]]); g.fillStyle = '#5a3412'; g.fill(); g.strokeStyle = '#5a3412'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(4, 0, 12, -.8, .8); g.stroke(); g.beginPath(); g.arc(4, 0, 22, -.8, .8); g.stroke(); },
  note(g) { icoEll(g, -10, 14, 9, 7, '#5a3412'); icoEll(g, 14, 8, 9, 7, '#5a3412'); g.fillStyle = '#5a3412'; g.fillRect(-3, -22, 5, 36); g.fillRect(21, -28, 5, 36); icoPoly(g, [[-3, -22], [26, -28], [26, -18], [-3, -12]]); g.fill(); },
  globe(g) { icoEll(g, 0, 0, 24, 24, icoRG(g, 0, 0, 24, '#9fd8ff', '#2f7fc0'), '#1d4f80', 3); g.fillStyle = '#5cb83a'; g.beginPath(); g.ellipse(-6, -6, 9, 7, .4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(9, 8, 7, 9, -.3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 10, 24, 0, 0, TAU); g.stroke(); },
  gear(g) { icoStar(g, 0, 0, 27, 9, .78); g.fillStyle = icoRG(g, 0, 0, 27, '#d9dde2', '#7d8691'); g.fill(); g.strokeStyle = '#3a4048'; g.lineWidth = 3; g.stroke(); icoEll(g, 0, 0, 9, 9, '#5a3412', '#3a4048', 3); },
  keyboard(g) { g.fillStyle = '#e6e9ee'; g.fillRect(-28, -14, 56, 28); g.strokeStyle = '#3a4048'; g.lineWidth = 3; g.strokeRect(-28, -14, 56, 28); g.fillStyle = '#8a929c'; for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) g.fillRect(-24 + c * 8.5, -10 + r * 9, 6, 6); g.fillRect(-14, 8, 28, 4); },
  joystick(g) { g.fillStyle = '#3a4048'; g.fillRect(-24, 8, 48, 14); g.fillStyle = '#5a6470'; g.fillRect(-3, -8, 6, 18); icoEll(g, 0, -12, 10, 10, icoRG(g, 0, -12, 10, '#ff8a6a', '#c0392b'), '#5e140c', 2.5); icoEll(g, 15, 15, 4, 3, '#ffd34d'); },
  party(g) { icoPoly(g, [[-22, 24], [-6, -16], [14, 4]]); g.fillStyle = icoRG(g, -4, 4, 24, '#ffd34d', '#e8871c'); g.fill(); g.strokeStyle = '#7a3c06'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); for (const [x, y, c] of [[8, -18, '#e0453a'], [20, -8, '#3f86cf'], [16, -24, '#4aa86a'], [24, 6, '#b28cff'], [2, -26, '#ffd34d']]) { g.fillStyle = c; g.fillRect(x - 3, y - 3, 6, 6); } },
  plate(g) { icoEll(g, 0, 6, 28, 14, '#e9eef2', ICO_OUT, 2.5); icoEll(g, 0, 4, 20, 9, '#fff'); g.strokeStyle = '#8a929c'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-26, -20); g.lineTo(-26, -2); g.moveTo(26, -20); g.lineTo(26, -2); g.stroke(); },
  building(g) { icoPoly(g, [[-28, -8], [0, -26], [28, -8]]); g.fillStyle = '#e8dcc0'; g.fill(); g.strokeStyle = ICO_OUT; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#f4ead2'; for (const x of [-20, -8, 4, 16]) { g.fillRect(x, -6, 6, 24); g.strokeRect(x, -6, 6, 24); } g.fillRect(-26, 18, 52, 7); g.strokeRect(-26, 18, 52, 7); },
  medalgold(g) { ICO.medal(g); },
  wolf(g) { g.fillStyle = '#8e949e'; icoPoly(g, [[-24, -8], [-20, -34], [-6, -16]]); g.fill(); icoPoly(g, [[24, -8], [20, -34], [6, -16]]); g.fill(); icoEll(g, 0, 0, 26, 23, icoRG(g, 0, 0, 26, '#b4bac3', '#6f7680'), '#3a3f46', 3); icoEll(g, 0, 12, 14, 11, '#e6e9ee'); icoEll(g, 0, 6, 6, 4.5, '#1e1e22'); icoEll(g, -10, -4, 4, 5, '#fff'); icoEll(g, 10, -4, 4, 5, '#fff'); icoEll(g, -9, -3, 2.4, 3, '#1e1e22'); icoEll(g, 9, -3, 2.4, 3, '#1e1e22'); },
  eyes(g) { for (const x of [-13, 13]) { icoEll(g, x, 0, 11, 14, '#fff', ICO_OUT, 3); icoEll(g, x + 3, 2, 5, 6, '#1e1e22'); } },
  wind(g) { g.strokeStyle = '#7fb8d8'; g.lineWidth = 5; g.lineCap = 'round'; for (const [y, l] of [[-12, 30], [0, 40], [12, 24]]) { g.beginPath(); g.moveTo(-24, y); g.lineTo(-24 + l, y); g.arc(-24 + l, y - 6, 6, Math.PI / 2, -Math.PI / 2, true); g.stroke(); } },
  fire(g) { g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-26, 22, -24, -4, -6, -26); g.bezierCurveTo(-4, -10, 8, -12, 10, -22); g.bezierCurveTo(26, -4, 24, 22, 0, 26); g.closePath(); g.fillStyle = icoRG(g, 0, 10, 26, '#ffe27a', '#e8501a'); g.fill(); g.strokeStyle = '#8a2406'; g.lineWidth = 3; g.stroke(); },
  diamond(g) { icoPoly(g, [[-22, -8], [-10, -20], [10, -20], [22, -8], [0, 22]]); g.fillStyle = icoRG(g, 0, -4, 26, '#e0f8ff', '#3fb0e6'); g.fill(); g.strokeStyle = '#1d5f99'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.beginPath(); g.moveTo(-22, -8); g.lineTo(22, -8); g.moveTo(-10, -20); g.lineTo(0, 22); g.lineTo(10, -20); g.stroke(); },
  bag(g) { g.beginPath(); g.moveTo(-10, -14); g.bezierCurveTo(-30, 0, -28, 26, 0, 26); g.bezierCurveTo(28, 26, 30, 0, 10, -14); g.closePath(); g.fillStyle = icoRG(g, 0, 6, 28, '#d9a15e', '#9b6329'); g.fill(); g.strokeStyle = ICO_OUT; g.lineWidth = 3; g.stroke(); icoPoly(g, [[-12, -14], [-16, -26], [0, -20], [16, -26], [12, -14]]); g.fillStyle = '#c28a4a'; g.fill(); g.stroke(); g.fillStyle = '#7a4a1e'; g.fillRect(-13, -17, 26, 5); },
  smile(g) { icoEll(g, 0, 0, 24, 24, icoRG(g, 0, 0, 24, '#fff1a0', '#f0b81a'), '#9a600a', 3); icoEll(g, -8, -5, 3, 4, '#4a2a10'); icoEll(g, 8, -5, 3, 4, '#4a2a10'); g.strokeStyle = '#4a2a10'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(0, 2, 11, .3, Math.PI - .3); g.stroke(); },
};
// emoji → image peinte (nom dans img/) ou icône dessinée (« ico:nom »). Les autres sont retirés de l'affichage.
const EMO_EXTRA = {
  '🪙': 'coin', '🦴': 'bone', '🌾': 'wheat', '🏠': 'den', '🏡': 'house', '🏘️': 'house', '📜': 'scroll', '🪵': 'wood', '🎁': 'gift', '🌱': 'sprout', '🧺': 'basket', '🪨': 'stone', '💰': 'coinbag',
  '🐕': 'dog', '🌳': 'oak', '🌲': 'pine', '🌿': 'fern', '🍃': 'fern', '🏭': 'i_works', '🐺': 'wolf', '🔥': 'ember', '🛒': 'cart', '🎩': 'hat_tophat', '👒': 'hat_straw', '💎': 'crystal', '❄️': 'snowflake', '🔮': 'prism',
  '🥀': 'witheredplant', '👃': 'i_sniff', '👻': 'i_shadow', '💨': 'i_sprint', '🎒': 'i_bag', '📕': 'i_book', '📖': 'i_book', '📚': 'i_book', '🏆': 'i_ach', '🍽️': 'kitchen', '🔆': 'rareseed', '💠': 'epicseed', '🍗': 'drumstick',
  '🍖': 'gigot', '🍰': 'cake', '🌭': 'sausage', '🐾': 'i_dash', '🪷': 'moonflower', '🌸': 'daisies', '🌺': 'daisies', '💐': 'daisies', '🏵️': 'daisies', '💮': 'daisies', '🌻': 'sunflower', '🏰': 'castle', '🏯': 'castle', '⛲': 'd_fountain',
  '🗿': 'statue', '🚜': 'wheelbarrow', '⚓': 'anchor', '⛰️': 'hill_big', '🌋': 'lavahouse', '🐌': 'snail', '🐛': 'caterpillar', '🦋': 'butterfly', '🐝': 'bee', '🐸': 'frog', '🐟': 'fish', '🐠': 'goldfish', '🦎': 'lizard', '🦂': 'scorpion',
  '🐿️': 'squirrel', '🦌': 'deer', '🦇': 'bat', '🐊': 'crocodile', '🐏': 'ram', '🦅': 'eagle', '🦙': 'llama', '🦢': 'swan', '🐴': 'horse', '🦚': 'peacock', '🐉': 'dragon', '🦭': 'seal', '🐧': 'penguin', '🦆': 'duck', '🐐': 'goat',
  '🦁': 'i_ach', '🧊': 'icefruit', '🫘': 'oddroot', '♨️': 'soupe', '🥣': 'soupe', '🍲': 'soupe', '🌕': 'moonflower', '🧑': 'i_tuto', '👨': 'i_tuto', '🧾': 'scroll', '🪶': 'eagle', '🧂': 'peaksalt', '🧲': 'net', '🎨': 'd_banner', '🏴': 'banner', '🚩': 'banner', '🎋': 'reeds', '☠️': 'hat_pirate', '🥷': 'hat_ninja',
  '🌀': 'ico:swirl', '🔒': 'ico:lock', '🔓': 'ico:unlock', '💧': 'ico:drop', '🚿': 'wateringcan', '✅': 'ico:check', '⭐': 'ico:star', '🌟': 'ico:star', '🌠': 'ico:star', '✨': 'ico:sparkle', '🧩': 'ico:puzzle', '🧰': 'ico:toolbox', '👑': 'ico:crown',
  '📅': 'ico:calendar', '❓': 'ico:question', '❔': 'ico:question', '💡': 'ico:bulb', '🧪': 'ico:potion', '🔨': 'ico:hammer', '⏩': 'ico:fast', '⏭': 'ico:fast', '⏭️': 'ico:fast', '🔜': 'ico:fast', '⚡': 'ico:bolt', '⏳': 'ico:hourglass', '⌛': 'ico:hourglass',
  '😤': 'ico:warning', '💤': 'ico:moon', '⬜': 'ico:lock', '⏱': 'ico:clock', '⏱️': 'ico:clock', '🗺️': 'ico:map', '⬆️': 'ico:up', '🌙': 'ico:moon', '🌑': 'ico:moon', '⚠️': 'ico:warning', '🎟️': 'ico:ticket', '📢': 'ico:megaphone', '🔄': 'ico:refresh', '🥇': 'ico:medal', '🏅': 'ico:medal', '🎖️': 'ico:medal',
  '☁️': 'ico:cloud', '🌫️': 'ico:cloud', '🌧️': 'ico:rain', '⛈️': 'ico:rain', '🌤️': 'ico:sun', '🌅': 'ico:sun', '🌈': 'ico:sun', '💜': 'ico:heart', '📍': 'ico:pin', '🗑️': 'ico:trash', '🔊': 'ico:speaker', '🎵': 'ico:note', '🌍': 'ico:globe', '🌐': 'ico:globe',
  '⚙️': 'ico:gear', '⌨️': 'ico:keyboard', '🕹️': 'ico:joystick', '🎉': 'ico:party', '🏛️': 'ico:building', '👀': 'ico:eyes', '🔎': 'ico:eyes', '💥': 'ico:sparkle', '☄️': 'ico:fire', '🪐': 'ico:globe', '🔷': 'ico:diamond', '▶': 'ico:fast', '▶️': 'ico:fast', '👟': 'i_sprint', '🍳': 'kitchen', '🏴‍☠️': 'hat_pirate', '🛍️': 'bag', '🧑‍🌾': 'hat_straw', '👨‍🍳': 'hat_toque', '🫓': 'pain', '🍔': 'sandwich', '😎': 'ico:smile', '😋': 'ico:smile', '🤤': 'ico:smile', '🤑': 'ico:coin', '👏': 'ico:sparkle', '🙈': 'ico:eyes'
};
const EMO_RE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu, EMO_TEST = /\p{Extended_Pictographic}/u;
const emoKey = e => e.replace(/\uFE0F/g, '');
const EMO_NORM = {}; for (const [e, n] of Object.entries(EMO_EXTRA)) EMO_NORM[emoKey(e)] = n;
// source d'une icône : image peinte, icône dessinée, ou rien
function emoSource(e) {
  const k = emoKey(e);
  const art = EMOJI_ART[e] || EMOJI_ART[k] || EMOJI_ART[k + '\uFE0F'];
  if (art && ART_LIST.includes(art)) return ART[art] ? { art } : { art, wait: true };
  const n = EMO_NORM[k]; if (!n) return null;
  if (n.startsWith('ico:')) return { ico: n.slice(4) };
  return ART_LIST.includes(n) ? (ART[n] ? { art: n } : { art: n, wait: true }) : null;
}
const ICACHE = {};
function icoCanvas(name, px) {
  const k = name + '|' + px; if (ICACHE[k]) return ICACHE[k];
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
  g.translate(px / 2, px / 2); g.scale(px / 64, px / 64); g.lineJoin = 'round'; try { ICO[name](g); } catch (e) { }
  return ICACHE[k] = c;
}
const IURL = {};
function emoURL(e) {
  const s = emoSource(e); if (!s) return null;
  if (s.art) return 'img/' + s.art + '.png?v=' + ART_V;
  return IURL[s.ico] || (IURL[s.ico] = icoCanvas(s.ico, 96).toDataURL());
}
// --- texte dessiné sur le canevas : les emoji deviennent des icônes ---
(function () {
  const PR = CanvasRenderingContext2D.prototype, F = PR.fillText, ST = PR.strokeText;
  function draw(c, txt, x, y, mw, stroke) {
    txt = String(txt);
    if (!EMO_TEST.test(txt)) return stroke ? ST.call(c, txt, x, y, mw) : F.call(c, txt, x, y, mw);
    const fs = parseFloat((/(\d+(?:\.\d+)?)px/.exec(c.font) || [0, 12])[1]), isz = fs * 1.2, parts = []; let last = 0, tot = 0;
    txt.replace(EMO_RE, (m, i) => { if (i > last) parts.push({ t: txt.slice(last, i) }); parts.push({ e: m }); last = i + m.length; return m; });
    if (last < txt.length) parts.push({ t: txt.slice(last) });
    for (let i = 0; i < parts.length; i++) { const p = parts[i]; if (p.e) { p.src = emoSource(p.e); if (!p.src) { const n = parts[i + 1]; if (n && n.t) n.t = n.t.replace(/^ /, ''); else { const b = parts[i - 1]; if (b && b.t) b.t = b.t.replace(/ $/, ''); } } } }
    for (const p of parts) { p.w = p.t != null ? c.measureText(p.t).width : (p.src ? isz + fs * .12 : 0); tot += p.w; }
    const al = c.textAlign; let cx = al === 'center' ? x - tot / 2 : (al === 'right' || al === 'end') ? x - tot : x;
    const bl = c.textBaseline, cy = bl === 'middle' ? y : (bl === 'top' || bl === 'hanging') ? y + fs * .55 : (bl === 'bottom' || bl === 'ideographic') ? y - fs * .45 : y - fs * .36;
    c.textAlign = 'left';
    for (const p of parts) {
      if (p.t != null) { if (p.t) stroke ? ST.call(c, p.t, cx, y) : F.call(c, p.t, cx, y); }
      else if (p.src && !stroke) {
        const im = p.src.art ? ART[p.src.art] : p.src.ico ? icoCanvas(p.src.ico, Math.max(16, Math.ceil(isz * 2))) : null;
        if (im) { const r = Math.min(isz / im.width, isz / im.height), w = im.width * r, h = im.height * r; c.drawImage(im, cx + (isz - w) / 2, cy - h / 2, w, h); }
      }
      cx += p.w;
    }
    c.textAlign = al;
  }
  PR.fillText = function (t, x, y, mw) { draw(this, t, x, y, mw, false); };
  PR.strokeText = function (t, x, y, mw) { draw(this, t, x, y, mw, true); };
})();
// --- texte de l'interface : les emoji deviennent des images, jamais du texte ---
function deEmojiNode(n) {
  const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return;
  const s = n.nodeValue; if (!s || !EMO_TEST.test(s)) return;
  if (p.nodeName === 'OPTION' || p.nodeName === 'TITLE') { n.nodeValue = s.replace(EMO_RE, '').replace(/^\s+/, ''); return; }
  const f = document.createDocumentFragment(); let last = 0, pend = false;
  s.replace(EMO_RE, (m, i) => {
    let pre = s.slice(last, i); if (pend) pre = pre.replace(/^ /, ''); pend = false;
    if (pre) f.appendChild(document.createTextNode(pre));
    const u = emoURL(m);
    if (u) { const im = document.createElement('img'); im.className = 'emo'; im.alt = ''; im.src = u; f.appendChild(im); }
    else pend = true;
    last = i + m.length; return m;
  });
  let rest = s.slice(last); if (pend) rest = rest.replace(/^ /, ''); if (rest) f.appendChild(document.createTextNode(rest));
  p.replaceChild(f, n);
}
function deEmojiTree(root) {
  if (root.nodeType === 3) return deEmojiNode(root);
  if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(root.nodeName)) return;
  for (const a of ['title', 'placeholder', 'aria-label']) { const v = root.getAttribute && root.getAttribute(a); if (v && EMO_TEST.test(v)) root.setAttribute(a, v.replace(EMO_RE, '').trim()); }
  const w = document.createTreeWalker(root, 5), list = []; let n;
  while ((n = w.nextNode())) { if (n.nodeType === 3) { if (EMO_TEST.test(n.nodeValue)) list.push(n); } else for (const a of ['title', 'placeholder', 'aria-label']) { const v = n.getAttribute(a); if (v && EMO_TEST.test(v)) n.setAttribute(a, v.replace(EMO_RE, '').trim()); } }
  list.forEach(deEmojiNode);
}
function startDeEmoji() {
  deEmojiTree(document.body); document.title = document.title.replace(EMO_RE, '').trim();
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') deEmojiNode(m.target); else m.addedNodes.forEach(deEmojiTree); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  try { document.documentElement.style.setProperty('--paw', `url(${icoCanvas('paw', 96).toDataURL()})`); } catch (e) { }
}

// teintes des tenues du loup appliquées à l'image peinte
const SKIN_FILTER = { red: 'sepia(.9) saturate(2.6) hue-rotate(-18deg) brightness(1.05)', polar: 'grayscale(.6) brightness(1.45)', night: 'brightness(.5) saturate(.8)', gold: 'sepia(1) saturate(3) hue-rotate(-8deg) brightness(1.15)', chef: 'grayscale(.8) brightness(1.5)', loyal: 'sepia(.6) saturate(2.4) hue-rotate(180deg)' };
// dessine une image debout : pieds en (x, y), hauteur h, tournée vers la droite si face > 0
function drawArt(n, x, y, h, face = 1, o = {}) {
  const im = ART[n]; if (!im) return false;
  const w = h * im.width / im.height;
  ctx.save(); ctx.translate(x, y);
  if (o.shadow !== false) ell(0, 1, w * .36, Math.max(4, h * .09), 'rgba(0,0,0,.25)');
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.filter) ctx.filter = o.filter;
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(face < 0 ? -(o.sx || 1) : (o.sx || 1), o.sy || 1);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.restore(); return true;
}
function emo(e, s) {
  const k = e + s; let c = ECACHE[k]; if (c) return c;
  c = document.createElement('canvas'); const p = Math.ceil(s * 1.35); c.width = c.height = p * 2;
  const g = c.getContext('2d'); g.scale(2, 2); g.textAlign = 'center'; g.textBaseline = 'middle';
  const im = EMOJI_ART[e] && ART[EMOJI_ART[e]];
  if (im) { const f = Math.min(p / im.width, p / im.height) * 1.05, w = im.width * f, h = im.height * f; g.imageSmoothingQuality = 'high'; g.drawImage(im, (p - w) / 2, (p - h) / 2, w, h); c._s = p; return ECACHE[k] = c; }
  const src = emoSource(e);
  if (src && (src.art && ART[src.art])) { const im2 = ART[src.art], f = Math.min(p / im2.width, p / im2.height) * 1.05, w = im2.width * f, h = im2.height * f; g.drawImage(im2, (p - w) / 2, (p - h) / 2, w, h); }
  else if (src && src.ico) g.drawImage(icoCanvas(src.ico, p * 2), 0, 0, p, p);
  else if (!src || !src.wait) g.drawImage(icoCanvas('sparkle', p * 2), 0, 0, p, p);
  c._s = p; if (src && src.wait) return c; return ECACHE[k] = c;
}
function drawEmo(e, s, x, y, flip) {
  const c = emo(e, s), p = c._s;
  if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(c, -p / 2, -p / 2, p, p); ctx.restore(); }
  else ctx.drawImage(c, x - p / 2, y - p / 2, p, p);
}
function ell(x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } }
const OUT = 'rgba(46,32,20,.9)';

const DOG = { body: '#a8703e', light: '#d4a670', body2: '#7f5430', belly: '#eadbc0', dark: '#3a2414', dog: true };
function drawCanine(x, y, face, t, moving, o) {
  if (o.spr && ART[o.spr]) return drawCanineArt(x, y, face, t, moving, o);
  ctx.save(); ctx.translate(x, y);
  ell(0, 1, 24, 8, 'rgba(0,0,0,.25)');
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.scale(face, 1);
  const spd = moving ? (o.sprint ? 18 : 12) : 0;
  const bob = moving ? Math.abs(Math.sin(t * spd)) * 3.5 : Math.sin(t * 2.5) * 1;
  const sw = moving ? Math.sin(t * spd) * 6 : 0;
  ctx.lineWidth = 1.6; ctx.strokeStyle = o.dark; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const leg = (lx, col, ph) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(lx - 4 + ph, -17, 8, 17, 4); ctx.fill(); ctx.stroke(); };
  leg(-15, o.body2, sw); leg(11, o.body2, -sw);
  // queue
  ctx.save(); ctx.translate(-20, -26 - bob);
  ctx.rotate(o.dog ? -1.1 + Math.sin(t * (moving ? 16 : 9)) * .5 : -.45 + Math.sin(t * (moving ? 12 : 3)) * .3);
  ctx.fillStyle = o.body; ctx.beginPath(); ctx.ellipse(-12, 0, 15, o.dog ? 4.5 : 8, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (!o.dog) { ctx.fillStyle = o.belly; ctx.beginPath(); ctx.ellipse(-23, 0, 5.5, 5.5, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  // corps
  const by = -27 - bob;
  const gr = ctx.createRadialGradient(-4, by - 8, 3, 0, by, 27); gr.addColorStop(0, o.light); gr.addColorStop(1, o.body);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, by, 23, 14.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = o.belly; ctx.beginPath(); ctx.ellipse(4, by + 6, 14, 6, 0, 0, TAU); ctx.fill();
  if (o.dog) { ctx.fillStyle = o.body2; ctx.beginPath(); ctx.ellipse(-6, by - 4, 7, 5, .3, 0, TAU); ctx.fill(); }
  // sac
  if (o.bag != null) {
    const s = 8 + o.bag * 8;
    ctx.fillStyle = '#c08a4a'; ctx.beginPath(); ctx.ellipse(-7, by - 11 - s * .25, s, s * .85, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-10, by - 13 - s * 1.05, 6, 5);
    ctx.strokeStyle = 'rgba(90,50,20,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-7 - s * .5, by - 11); ctx.quadraticCurveTo(-7, by - 7, -7 + s * .5, by - 11); ctx.stroke();
    ctx.strokeStyle = o.dark; ctx.lineWidth = 1.6;
    if (o.bag > .99) drawEmo('🍗', 12, -7, by - 14 - s * 1.1);
  }
  leg(-8, o.body, -sw); leg(16, o.body, sw);
  // tête
  const hx = 21, hy = by - 13;
  if (o.dog) {
    ctx.fillStyle = '#e8352a'; ctx.beginPath(); ctx.roundRect(hx - 12, hy + 8, 16, 6, 3); ctx.fill(); ctx.stroke();
    ell(hx - 4, hy + 15, 3, 3, '#ffd34a');
  }
  if (!o.dog) {
    ctx.fillStyle = o.body;
    for (const ex of [-7, 3]) { ctx.beginPath(); ctx.moveTo(hx + ex - 5, hy - 7); ctx.lineTo(hx + ex - 1, hy - 25); ctx.lineTo(hx + ex + 5, hy - 8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#f2b7c0'; ctx.beginPath(); ctx.moveTo(hx + 1, hy - 9); ctx.lineTo(hx + 2, hy - 19); ctx.lineTo(hx + 5, hy - 9); ctx.fill();
  }
  const hg = ctx.createRadialGradient(hx - 4, hy - 5, 2, hx, hy, 15); hg.addColorStop(0, o.light); hg.addColorStop(1, o.body);
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 13.5, 0, TAU); ctx.fill(); ctx.stroke();
  if (o.dog) { ctx.fillStyle = o.body2; ctx.beginPath(); ctx.ellipse(hx - 8, hy + 2, 6, 11, .35, 0, TAU); ctx.fill(); ctx.stroke(); }
  // museau
  ctx.fillStyle = o.belly; ctx.beginPath(); ctx.ellipse(hx + 12, hy + 4, 11, 7.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ell(hx + 22, hy + 1, 4, 3.5, o.dark);
  ell(hx + 21, hy, 1.4, 1, 'rgba(255,255,255,.7)');
  // œil
  if (o.closed) { ctx.beginPath(); ctx.moveTo(hx + 1, hy - 3); ctx.quadraticCurveTo(hx + 5, hy, hx + 9, hy - 3); ctx.stroke(); }
  else {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hx + 5, hy - 3, 4.5, 5, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1.6;
    ell(hx + 6.5, hy - 2.5, 2.4, 2.8, o.dark); ell(hx + 7.2, hy - 3.6, .9, .9, '#fff');
    ctx.beginPath(); if (o.dog) { ctx.moveTo(hx + 1, hy - 10); ctx.lineTo(hx + 9, hy - 9); } else { ctx.moveTo(hx - 1, hy - 11); ctx.lineTo(hx + 10, hy - 8); } ctx.stroke();
  }
  // bouche
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + 9, hy + 8); ctx.quadraticCurveTo(hx + 15, hy + 12, hx + 21, hy + 7); ctx.stroke();
  if (!o.dog) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(hx + 12, hy + 9.5); ctx.lineTo(hx + 14, hy + 13); ctx.lineTo(hx + 15.5, hy + 10.3); ctx.fill(); }
  if (o.sprint || o.tongue) { ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(hx + 17, hy + 13, 3.5, 5, .3, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.lineWidth = 1.6;
  if (o.hat) drawHat(o.hat, hx, hy, o.dark);
  ctx.restore();
}
// version peinte du loup et des chiens : petits rebonds et balancement pour donner vie à l'image fixe
// image calée sur une largeur (bâtiments) : renvoie le haut de l'image, ou null sans image
function drawArtW(n, cx, bottom, w, face = 1, o = {}) {
  const im = ART[n]; if (!im) return null;
  const h = w * im.height / im.width; drawArt(n, cx, bottom, h, face, Object.assign({ shadow: false }, o)); return bottom - h;
}
const BLD_ART = { house: 'house', cabin: 'cabin', chalet: 'chalet', hut: 'beachhut', barn: 'barn', warehouse: 'warehouse', mill: 'mill', igloo: 'igloo', crystal: 'crystalcave', lavarock: 'lavahouse' };
const WORK_ART = { moulin: 'mill', boulangerie: 'bakery', patisserie: 'pastry', cuisine: 'kitchen', restaurant: 'kitchen', atelier: 'workshop' };
// marche des personnages peints : le bas de l'image (les pattes) est coupé en deux moitiés
// qui pivotent en sens opposé à la hanche, le haut du corps rebondit. Valeur = hauteur de la hanche
// (fraction de l'image depuis le haut) ; 0 = pas de pattes (rampe, nage, vole : ondulation à la place)
const LEG_CFG = { wolf: .62, dog: .62, fox: .7, badger: .66, bear: .68, raccoon: .7, rabbit: .74, hedgehog: .76, pig: .72, cow: .7, hen: .74, owl: .8, duck: .8, penguin: .84, seal: 0, peacock: .72, horse: .6, swan: .82, sheep: .66, goat: .62, llama: .66, eagle: .8, ram: .66, frog: 0, crocodile: 0, bat: 0, snail: 0, caterpillar: 0, deer: .6, lizard: 0, dragon: .72, scorpion: 0, squirrel: .74, bee: 0, goldfish: 0, butterfly: 0, crane: .74, turtle: .74, tanuki: .68, panda: .68, redpanda: .68, monkey: .66, otter: .7, kingfisher: .86, foxwild: .66, swan: .76, whiterabbit: .7, stork: .74, parrot: .8, crab: .7, seaturtle: .74, lioncub: .66, giraffe: .7, meerkat: .68, toucan: .8, sloth: .7, chameleon: .74, reindeer: .68, puffin: .8, seal: .84 };
function drawWalkArt(n, x, y, h, face, t, moving, o = {}) {
  const im = ART[n]; if (!im) return false;
  const iw = im.width, ih = im.height, w = h * iw / ih, L = LEG_CFG[n] ?? .66;
  const spd = moving ? (o.sprint ? 17 : 11) : 0, ph = t * spd;
  ctx.save(); ctx.translate(x, y);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.filter) ctx.filter = o.filter;
  ctx.scale(face < 0 ? -1 : 1, 1);
  if (!L || !moving) { // sans pattes ou à l'arrêt : respiration / ondulation
    const sq = moving ? 1 + Math.sin(ph * 2) * .06 : 1 + Math.sin(t * 2.6) * .018;
    const hop = moving && (n === 'frog' || n === 'bee' || n === 'butterfly' || n === 'bat') ? Math.abs(Math.sin(ph * .8)) * h * .22 : 0;
    ctx.rotate(moving ? Math.sin(ph) * .05 : 0);
    ctx.drawImage(im, -w / 2 * (2 - sq), -h * sq - hop, w * (2 - sq), h * sq);
    ctx.restore(); return true;
  }
  const bob = Math.abs(Math.sin(ph)) * h * .045, top = -h - bob, hip = h * L, sy = ih * L;
  const a = Math.sin(ph) * .38;
  // pattes : moitié arrière (gauche) puis moitié avant (droite), chacune pivote à la hanche
  for (const [f0, f1, ang] of [[0, .5, -a], [.5, 1, a]]) {
    const sx = iw * f0, sw = iw * (f1 - f0), dx = -w / 2 + w * f0, dw = w * (f1 - f0);
    const lift = Math.max(0, Math.sin(ang > 0 ? ph : ph + Math.PI)) * h * .03;
    ctx.save(); ctx.translate(dx + dw / 2, top + hip - lift); ctx.rotate(ang);
    ctx.drawImage(im, sx, sy - 1, sw, ih - sy + 1, -dw / 2, -1, dw, h - hip + 1);
    ctx.restore();
  }
  // corps, légèrement penché dans le sens de la marche
  ctx.save(); ctx.translate(0, top + hip); ctx.rotate(Math.sin(ph * 2) * .025);
  ctx.drawImage(im, 0, 0, iw, sy + ih * .02, -w / 2, -hip, w, hip + h * .02);
  ctx.restore();
  ctx.restore(); return true;
}
// chapeaux peints : [image, x, bas, hauteur, filtre] en fractions de la taille du loup
const HAT_ART = { beret: ['hat_beret', .2, .86, .2], straw: ['hat_straw', .18, .84, .26], pirate: ['hat_pirate', .2, .8, .24], tophat: ['hat_tophat', .2, .86, .34], ninja: ['hat_ninja', .2, .78, .22], chef: ['hat_toque', .2, .86, .36], goldtoque: ['hat_toque', .2, .86, .36, 'sepia(1) saturate(3) brightness(1.05)'] };
function drawCanineArt(x, y, face, t, moving, o) {
  const dog = o.spr === 'dog', H = dog ? 62 : 74;
  const spd = moving ? (o.sprint ? 18 : 12) : 0;
  const bob = moving ? Math.abs(Math.sin(t * spd)) * 4 : 0;
  const breathe = moving ? 1 : 1 + Math.sin(t * 2.5) * .02;
  const rot = moving ? Math.sin(t * spd) * .06 : 0;
  ell(x, y + 1 + (o.hop || 0), H * .42, H * .12, 'rgba(0,0,0,.25)');
  drawWalkArt(o.spr, x, y, H, face, t, moving, { alpha: o.alpha, sprint: o.sprint, filter: o.filter });
  if (o.bag != null && o.bag > 0) { // sac du butin sur le dos
    const s = 7 + o.bag * 9, bx = x - face * H * .18, by = y - H * .72 - bob;
    ctx.save(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.fillStyle = '#c08a4a'; ctx.beginPath(); ctx.ellipse(bx, by, s, s * .85, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(bx - 3, by - s * .85 - 3, 6, 5); ctx.restore();
    if (o.bag > .99) drawEmo('🍗', 12, bx, by - s - 4);
  }
  if (o.hat) {
    const hk = HAT_ART[o.hat];
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(face, 1);
    if (hk && ART[hk[0]]) drawArt(hk[0], H * hk[1], -H * hk[2], H * hk[3], 1, { shadow: false, filter: hk[4] });
    else drawHat(o.hat, H * .3, -H * .78, o.dark);
    ctx.restore();
  }
}
function drawHat(h, hx, hy, dark) {
  ctx.strokeStyle = dark; ctx.lineWidth = 2;
  switch (h) {
    case 'beret': ctx.fillStyle = '#c0283a'; ctx.beginPath(); ctx.ellipse(hx - 1, hy - 13, 13, 6, -.25, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = dark; ctx.fillRect(hx - 2, hy - 22, 3, 5); break;
    case 'straw': ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.ellipse(hx, hy - 12, 21, 6, -.1, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(hx - 10, hy - 25, 20, 13, 6); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8473a'; ctx.fillRect(hx - 10, hy - 16, 20, 4); break;
    case 'chef': ctx.fillStyle = '#fff';
      for (const [cx, cy, r] of [[hx - 7, hy - 26, 8], [hx + 6, hy - 27, 8], [hx, hy - 32, 9]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.roundRect(hx - 11, hy - 22, 22, 10, 3); ctx.fill(); ctx.stroke(); break;
    case 'pirate': ctx.fillStyle = '#d8302a'; ctx.beginPath(); ctx.arc(hx, hy - 4, 14, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 13, hy - 7); ctx.lineTo(hx - 24, hy - 2); ctx.lineTo(hx - 21, hy - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const [dx, dy] of [[-4, -12], [4, -14], [9, -9]]) ell(hx + dx, hy + dy, 1.6, 1.6, '#fff'); break;
    case 'tophat': ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(hx, hy - 12, 17, 4.5, -.1, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(hx - 9, hy - 36, 18, 24, 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7a4fd6'; ctx.fillRect(hx - 9, hy - 18, 18, 4); break;
    case 'ninja': ctx.fillStyle = '#2a2a3a'; ctx.beginPath(); ctx.roundRect(hx - 13, hy - 8, 26, 9, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 12, hy - 5); ctx.quadraticCurveTo(hx - 24, hy - 10 + Math.sin(G.t * 8) * 3, hx - 30, hy - 2); ctx.lineWidth = 4; ctx.strokeStyle = '#2a2a3a'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hx + 5, hy - 3.5, 4, 2.5, 0, 0, TAU); ctx.fill(); ell(hx + 6.5, hy - 3.5, 1.8, 1.8, '#000'); break;
    case 'goldtoque': ctx.fillStyle = '#ffd34a';
      for (const [cx, cy, r] of [[hx - 7, hy - 26, 8], [hx + 6, hy - 27, 8], [hx, hy - 32, 9]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.roundRect(hx - 11, hy - 22, 22, 10, 3); ctx.fill(); ctx.stroke(); ell(hx, hy - 17, 2.5, 2.5, '#e8352a'); break;
    case 'crown': ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.moveTo(hx - 11, hy - 11); ctx.lineTo(hx - 12, hy - 25); ctx.lineTo(hx - 5, hy - 18); ctx.lineTo(hx, hy - 28); ctx.lineTo(hx + 5, hy - 18); ctx.lineTo(hx + 12, hy - 25); ctx.lineTo(hx + 11, hy - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      ell(hx, hy - 15, 2.5, 2.5, '#e8352a'); ell(hx - 7, hy - 14, 1.8, 1.8, '#2f8be0'); ell(hx + 7, hy - 14, 1.8, 1.8, '#3fae35'); break;
  }
  ctx.lineWidth = 1.6;
}
function drawBuilding(b) {
  const { x, y, w, h } = b;
  if (NIGHT > .01) {
    const LR = { den: 150, castle: 200, works: 95, stall: 80, mill: 90, barn: 95, warehouse: 95, igloo: 80, crystal: 90, lavarock: 85, well: 55 }[b.kind];
    if (LR) light(x + w / 2, y + h - 12, LR, b.kind === 'crystal' ? '150,200,255' : b.kind === 'lavarock' ? '255,120,60' : b.kind === 'well' ? null : '255,185,90');
    if (b.kind === 'castle') for (let k = 0; k < 4; k++) light(x + 60 + k * (w - 120) / 3, y + h * .45, 95, '255,190,95');
  }
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  const SH = { den: 90, castle: 170, works: 70, well: 40, igloo: 50, lavarock: 40, stall: 50, mill: 110, barn: 80, warehouse: 70, house: 70, cabin: 60 }[b.kind];
  if (SH && b.kind !== 'castle') castShadow(x, y, w, h, SH, b.kind === 'lavarock' ? .3 : .22);
  if (b.kind === 'tbsite') return drawTB(b);
  if (b.kind === 'nat') return drawNature(b);
  const ba = BLD_ART[b.kind];
  if (ba && ART[ba] && !b.noArt) { const narrow = b.kind === 'mill'; drawArtW(ba, x + w / 2, y + h + 6, w * (narrow ? .95 : 1.18), (Math.floor(x) & 1) ? 1 : -1); return; }
  if (b.kind === 'den') return drawDen(b);
  if (b.kind === 'castle') return drawCastle(b);
  if (b.kind === 'works') return drawWorks(b);
  if (b.kind === 'well') return drawWell(b);
  if (b.kind === 'igloo') return drawIgloo(b);
  if (b.kind === 'crystal') return drawCrystal(b);
  if (b.kind === 'lavarock') return drawLavaRock(b);
  if (b.kind === 'stall') return drawStall(b);
  if (b.kind === 'mill') return drawMill(b);
  drawHouseBody(b);
}
// bâtiments peints des territoires nature, pont et cascade (embruns et arc-en-ciel)
function drawNature(b) {
  const cx = b.x + b.w / 2, by = b.y + b.h;
  if (b.art === 'waterfall') {
    drawArtW('waterfall', cx, by + 14, b.w * 1.12);
    if (R() < .25) G.parts.push({ x: cx + (R() - .5) * 90, y: by - 6, vx: (R() - .5) * 20, vy: -14 - R() * 12, t: 0, life: 1.6, c: 'rgba(235,250,255,.45)', s: 5 });
    ctx.save(); ctx.lineWidth = 4; const a = (.20 + Math.sin(G.t * .6 + b.x) * .07) * (1 - NIGHT);
    ['255,90,90', '255,170,70', '255,235,90', '110,220,120', '90,170,255', '170,120,255'].forEach((c, i) => { ctx.strokeStyle = `rgba(${c},${Math.max(0, a)})`; ctx.beginPath(); ctx.arc(cx + 30, by + 14, 126 - i * 4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); });
    ctx.restore(); return;
  }
  if (b.art === 'redbridge') { drawArtW('redbridge', cx, by + 8, b.w * 1.1); return; }
  if (b.art === 'canalboat' || b.art === 'vikingboat') { drawArtW(b.art, cx, by + 2 + Math.sin(G.t * 1.3 + b.x) * 2, b.w * 1.05, 1); return; }
  if (b.art === 'koipond') { drawArtW('koipond', cx, by + 10, b.w * 1.14); return; }
  castShadow(b.x, b.y, b.w, b.h, 70, .2); light(cx, by - 18, 110, '255,190,100');
  drawArtW(b.art, cx, by + 8, b.w * 1.18, b.art === 'watermill_moss' ? 1 : (Math.floor(b.x) & 1) ? 1 : -1);
}
function drawHouseBody(b) {
  const { x, y, w, h } = b, O = 'rgba(46,32,20,.9)';
  ctx.lineWidth = 1.5; ctx.strokeStyle = O;
  const wallH = b.kind === 'warehouse' ? 58 : b.kind === 'barn' ? 62 : 46, wy = y + h - wallH;
  // murs
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, shade(b.wall, .06)); g.addColorStop(.75, b.wall); g.addColorStop(1, shade(b.wall, -.16));
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(x, wy, w, wallH); ctx.fill();
  if (b.stone) { ctx.fillStyle = '#8d877c'; ctx.fillRect(x, y + h - 10, w, 10); ctx.strokeStyle = 'rgba(60,55,45,.5)'; ctx.lineWidth = 1; for (let sx = x + 6; sx < x + w; sx += 12) { ctx.beginPath(); ctx.moveTo(sx, y + h - 10); ctx.lineTo(sx, y + h); ctx.stroke(); } ctx.strokeStyle = O; ctx.lineWidth = 1.5; }
  if (b.kind === 'cabin') { ctx.strokeStyle = 'rgba(50,30,15,.35)'; ctx.lineWidth = 1; for (let ly = wy + 8; ly < y + h - 2; ly += 8) { ctx.beginPath(); ctx.moveTo(x + 2, ly); ctx.lineTo(x + w - 2, ly); ctx.stroke(); } ctx.strokeStyle = O; ctx.lineWidth = 1.5; }
  if (b.kind === 'warehouse' || b.kind === 'barn') { ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 1; for (let lx = x + 10; lx < x + w; lx += 10) { ctx.beginPath(); ctx.moveTo(lx, wy + 3); ctx.lineTo(lx, y + h - 3); ctx.stroke(); } ctx.strokeStyle = O; ctx.lineWidth = 1.5; }
  // ombre sous l'avant-toit
  const og = ctx.createLinearGradient(0, wy, 0, wy + 12); og.addColorStop(0, 'rgba(30,20,10,.35)'); og.addColorStop(1, 'rgba(30,20,10,0)'); ctx.fillStyle = og; ctx.fillRect(x, wy, w, 12);
  ctx.beginPath(); ctx.rect(x, wy, w, wallH); ctx.stroke();
  // porte
  const dw = b.kind === 'barn' ? 42 : b.kind === 'warehouse' ? 48 : 20, dh = b.kind === 'barn' ? 44 : b.kind === 'warehouse' ? 40 : 28;
  const dx = b.kind === 'house' && b.win === 3 ? x + w * .5 : x + w / 2;
  ctx.fillStyle = b.door; ctx.beginPath(); ctx.roundRect(dx - dw / 2, y + h - dh, dw, dh, [6, 6, 0, 0]); ctx.fill(); ctx.stroke();
  if (b.kind === 'barn') { ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(dx - dw / 2 + 4, y + h - dh + 6); ctx.lineTo(dx + dw / 2 - 4, y + h - 3); ctx.moveTo(dx + dw / 2 - 4, y + h - dh + 6); ctx.lineTo(dx - dw / 2 + 4, y + h - 3); ctx.stroke(); ctx.strokeStyle = O; ctx.lineWidth = 1.5; }
  else ell(dx + dw / 2 - 4, y + h - dh / 2, 1.6, 1.6, '#d9b45a');
  ctx.fillStyle = 'rgba(80,70,60,.5)'; ctx.fillRect(dx - dw / 2 - 3, y + h - 2, dw + 6, 3);
  // fenêtres
  if (b.kind === 'house' || b.kind === 'cabin') {
    const n = b.win || 2, xs = n === 3 ? [x + 10, x + w * .28 - 6, x + w - 26] : [x + 12, x + w - 28];
    const xs2 = n === 3 ? [x + 10, x + w - 46, x + w - 26] : xs;
    for (const sx of xs2) {
      if (Math.abs(sx + 8 - dx) < dw / 2 + 8) continue;
      ctx.fillStyle = '#5c6b70'; ctx.fillRect(sx - 1, wy + 10, 18, 17);
      const wg = ctx.createLinearGradient(0, wy + 11, 0, wy + 26); wg.addColorStop(0, '#b9cdd4'); wg.addColorStop(1, '#7f959c');
      ctx.fillStyle = wg; ctx.fillRect(sx + 1, wy + 12, 14, 13);
      if (NIGHT > .01) { ctx.fillStyle = `rgba(255,206,112,${NIGHT})`; ctx.fillRect(sx + 1, wy + 12, 14, 13); light(sx + 8, wy + 19, 78, '255,190,95'); }
      ctx.strokeStyle = '#efe6d4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx + 8, wy + 12); ctx.lineTo(sx + 8, wy + 25); ctx.moveTo(sx + 1, wy + 18.5); ctx.lineTo(sx + 15, wy + 18.5); ctx.stroke(); ctx.strokeStyle = O;
      if (b.boxes) { ctx.fillStyle = '#6b4a30'; ctx.fillRect(sx - 2, wy + 27, 20, 4); for (let k = 0; k < 4; k++) ell(sx + 1 + k * 5, wy + 26, 2.2, 2.2, ['#b8483a', '#e0b84a', '#c87a8a', '#f0ead8'][(k + (b.x | 0)) % 4]); }
    }
  }
  if (b.ivy) { ctx.fillStyle = '#4f6f3a'; for (let k = 0; k < 14; k++) { const iy = y + h - 4 - k * 3.2, ix = x + 3 + Math.sin(k * 1.7) * 3; ctx.beginPath(); ctx.arc(ix, iy, 3, 0, TAU); ctx.fill(); } }
  // toit
  const top = y - (b.kind === 'barn' ? 38 : 30), ry = wy + 4;
  const rg = ctx.createLinearGradient(0, top, 0, ry); rg.addColorStop(0, shade(b.roof, .14)); rg.addColorStop(1, shade(b.roof, -.14));
  ctx.fillStyle = rg; ctx.lineWidth = 1.5; ctx.strokeStyle = O;
  if (b.kind === 'warehouse') { ctx.beginPath(); ctx.rect(x - 5, top + 12, w + 10, ry - top - 12); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,.12)'; for (let lx = x; lx < x + w; lx += 14) { ctx.beginPath(); ctx.moveTo(lx, top + 13); ctx.lineTo(lx, ry - 1); ctx.stroke(); } return; }
  const inset = b.hip ? 22 : 4;
  ctx.beginPath(); ctx.moveTo(x - 9, ry); ctx.lineTo(x + w + 9, ry); ctx.lineTo(x + w - inset, top); ctx.lineTo(x + inset, top); ctx.closePath(); ctx.fill(); ctx.stroke();
  // tuiles
  ctx.strokeStyle = 'rgba(20,10,5,.16)'; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) { const f = i / 6, yy = top + (ry - top) * f; ctx.beginPath(); ctx.moveTo(x + inset - (inset + 9) * f, yy); ctx.lineTo(x + w - inset + (inset + 9) * f, yy); ctx.stroke(); }
  // pan éclairé / pan ombré
  ctx.fillStyle = 'rgba(255,240,210,.10)'; ctx.beginPath(); ctx.moveTo(x - 9, ry); ctx.lineTo(x + inset, top); ctx.lineTo(x + w * .45, top); ctx.lineTo(x + w * .4, ry); ctx.closePath(); ctx.fill();
  if (b.hip) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.moveTo(x + w + 9, ry); ctx.lineTo(x + w - inset, top); ctx.lineTo(x + w - inset - 8, ry); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = O; ctx.lineWidth = 1.5;
  if (b.snow) { ctx.fillStyle = '#f2f6f9'; ctx.beginPath(); ctx.moveTo(x + inset - 2, top + 10); ctx.lineTo(x + inset, top); ctx.lineTo(x + w - inset, top); ctx.lineTo(x + w - inset + 2, top + 10); for (let sx = x + w - inset + 2; sx > x + inset; sx -= 12) ctx.quadraticCurveTo(sx - 6, top + 17, sx - 12, top + 10); ctx.closePath(); ctx.fill(); }
  if ((b.kind === 'house' || b.kind === 'cabin') && b.chim !== false) {
    const cx = x + w * (b.chimX || .7);
    ctx.fillStyle = '#7f5a46'; ctx.beginPath(); ctx.rect(cx - 6, top - 14, 12, 20); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5a4034'; ctx.fillRect(cx - 7, top - 16, 14, 4);
    for (let k = 0; k < 3; k++) { const sm = (G.t * .35 + k / 3 + b.x * .01) % 1; ctx.fillStyle = `rgba(200,200,200,${.35 * (1 - sm)})`; ctx.beginPath(); ctx.arc(cx + sm * 14 + Math.sin(sm * 6) * 3, top - 20 - sm * 34, 4 + sm * 8, 0, TAU); ctx.fill(); }
  }
}
function drawWorks(b) {
  const def = BMAP[b.id], own = S.works[b.id], { x, y, w, h } = b;
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
  if (!own || own.build > 0) {
    if (own && ART.construction) { drawArtW('construction', x + w / 2, y + h + 6, w * 1.1); ctx.lineWidth = 1.6; ctx.strokeStyle = OUT; ctx.fillStyle = '#e9c08a'; ctx.beginPath(); ctx.roundRect(x + 4, y - 30, w - 8, 34, 8); ctx.fill(); ctx.stroke(); }
    else {
    ctx.fillStyle = 'rgba(150,110,60,.35)'; ctx.beginPath(); ctx.roundRect(x, y + 10, w, h - 10, 6); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
    for (const px of [x + 6, x + w - 6]) { ctx.beginPath(); ctx.moveTo(px, y + h); ctx.lineTo(px, y - 6); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + w - 6, y + h - 8); ctx.moveTo(x + w - 6, y + 6); ctx.lineTo(x + 6, y + h - 8); ctx.stroke();
    ctx.fillStyle = '#e9c08a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(x + 4, y - 30, w - 8, 34, 8); ctx.fill(); ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#5a3315';
    ctx.font = '900 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(def.n.split(' ')[0].toUpperCase(), x + w / 2, y - 20);
    ctx.font = '900 10px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(own ? `🔨 ${fmtT(own.build)}` : S.den >= def.den ? L('🔨 À construire', '🔨 To build') : L(`🔒 Tanière ${def.den}`, `🔒 Den ${def.den}`), x + w / 2, y - 7);
    if (own) { ctx.fillStyle = '#e6d6b5'; ctx.fillRect(x + 8, y + h - 14, w - 16, 7); ctx.fillStyle = '#f08a24'; ctx.fillRect(x + 8, y + h - 14, (w - 16) * (1 - own.build / buildTime(b.id, 0)), 7); }
    return;
  }
  const wk = WORK_ART[b.id];
  let signY = y - (b.id === 'moulin' ? 46 : 26);
  if (wk && ART[wk]) {
    const top = drawArtW(wk, x + w / 2, y + h + 6, w * (wk === 'mill' || wk === 'workshop' ? .9 : 1.2));
    signY = Math.min(signY, top + 4);
    if (b.id === 'atelier') { const gl = .25 + Math.sin(G.t * 3) * .15; ell(x + w / 2, top + 40, 26, 26, `rgba(185,140,255,${gl})`); }
  } else {
  const hb = { x, y, w, h, kind: 'house', wall: def.wall, wallD: shade(def.wall, -.18), roof: def.roof, door: '#8a5a2b' };
  drawHouseBody(hb);
  if (b.id === 'moulin') {
    ctx.save(); ctx.translate(x + w / 2, y - 14); ctx.rotate(G.t * (S.works.moulin.jobs.length ? 2.5 : .4));
    for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = '#f5ead0'; ctx.beginPath(); ctx.rect(3, -5, 44, 10); ctx.fill(); ctx.stroke(); }
    ell(0, 0, 5, 5, '#8a5a2b'); ctx.restore();
  }
  if (b.id === 'restaurant') { for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e8352a'; ctx.beginPath(); ctx.rect(x + i * w / 5, y + h - 50, w / 5, 10); ctx.fill(); } ctx.strokeRect(x, y + h - 50, w, 10); }
  if (b.id === 'atelier') { const gl = .5 + Math.sin(G.t * 3) * .3; ell(x + w / 2, y - 26, 16, 16, `rgba(185,140,255,${gl})`); }
  }
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
  // enseigne
  ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.arc(x + w / 2, signY, 14, 0, TAU); ctx.fill(); ctx.stroke();
  drawEmo(def.e, 18, x + w / 2, signY);
  const job = own.jobs[0];
  if (job) {
    const r = RMAP[job.r], pr = Math.min(1, job.p / r.t), bx = x + w / 2 - 30, by = signY - 52;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(bx - 4, by - 4, 68, 30, 10); ctx.fill(); ctx.stroke();
    drawEmo(r.e, 16, bx + 10, by + 11);
    ctx.fillStyle = '#e6d6b5'; ctx.fillRect(bx + 22, by + 7, 36, 8); ctx.fillStyle = '#46b33a'; ctx.fillRect(bx + 22, by + 7, 36 * pr, 8); ctx.lineWidth = 1.5; ctx.strokeRect(bx + 22, by + 7, 36, 8); ctx.lineWidth = 1.6;
    if (own.jobs.length > 1) { ctx.fillStyle = '#5a3315'; ctx.font = '900 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('+' + (own.jobs.length - 1), bx + 40, by + 22); }
  }
  ctx.fillStyle = '#f08a24'; ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★'.repeat(own.lvl), x + w / 2, y + h + 9);
}
function drawWell(b) {
  const { x, y, w, h } = b;
  if (ART.well) { drawArt('well', x + w / 2, y + h + 2, h + 62); if (S.water < canCap()) drawEmo('💧', 16, x + w / 2, y - 70 + Math.sin(G.t * 4) * 3); return; }
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
  ctx.fillStyle = '#9a9aa8'; ctx.beginPath(); ctx.roundRect(x, y + 8, w, h - 8, 8); ctx.fill(); ctx.stroke();
  ell(x + w / 2, y + 12, w / 2 - 4, 8, '#2b7fc0'); ctx.stroke();
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x + 2, y - 30, 6, 40); ctx.strokeRect(x + 2, y - 30, 6, 40); ctx.fillRect(x + w - 8, y - 30, 6, 40); ctx.strokeRect(x + w - 8, y - 30, 6, 40);
  ctx.fillStyle = '#c0503a'; ctx.beginPath(); ctx.moveTo(x - 6, y - 26); ctx.lineTo(x + w / 2, y - 46); ctx.lineTo(x + w + 6, y - 26); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (S.water < canCap()) drawEmo('💧', 16, x + w / 2, y - 60 + Math.sin(G.t * 4) * 3);
}
function drawIgloo(b) {
  const { x, y, w, h } = b, cx = x + w / 2;
  const g = ctx.createRadialGradient(cx - 20, y, 5, cx, y + h, w); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bcd3ea');
  ctx.fillStyle = g; ctx.strokeStyle = '#4a6a8a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.bezierCurveTo(x, y - 40, x + w, y - 40, x + w, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(74,106,138,.35)'; ctx.lineWidth = 1.5;
  for (const yy of [y + h - 18, y + h - 38, y + 4]) { ctx.beginPath(); ctx.moveTo(x + 6, yy); ctx.lineTo(x + w - 6, yy); ctx.stroke(); }
  ctx.fillStyle = '#2a3a4a'; ctx.strokeStyle = '#4a6a8a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx - 16, y + h); ctx.lineTo(cx - 16, y + h - 16); ctx.arc(cx, y + h - 16, 16, Math.PI, 0); ctx.lineTo(cx + 16, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function drawCrystal(b) {
  const { x, y, w, h } = b, cx = x + w / 2, gl = .3 + Math.sin(G.t * 2 + x) * .15;
  ell(cx, y + h - 4, w * .7, 14, `rgba(200,160,255,${gl})`);
  ctx.strokeStyle = '#2a1a40'; ctx.lineWidth = 1.6;
  for (const [dx, hh, ww, a] of [[-16, 58, 16, -.3], [16, 50, 15, .35], [0, 80, 20, 0], [-4, 34, 12, -.6]]) {
    ctx.save(); ctx.translate(cx + dx, y + h - 6); ctx.rotate(a);
    const g = ctx.createLinearGradient(-ww, 0, ww, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, b.hue); g.addColorStop(1, shade(b.hue, -.35));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-ww / 2, 0); ctx.lineTo(-ww / 2, -hh * .75); ctx.lineTo(0, -hh); ctx.lineTo(ww / 2, -hh * .75); ctx.lineTo(ww / 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
function drawLavaRock(b) {
  const { x, y, w, h } = b, cx = x + w / 2;
  const g = ctx.createRadialGradient(cx - 15, y, 5, cx, y + h, w); g.addColorStop(0, '#6a5a58'); g.addColorStop(1, '#2a2020');
  ctx.fillStyle = g; ctx.strokeStyle = '#120808'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 8, y + 10); ctx.lineTo(x + w * .35, y - 22); ctx.lineTo(x + w * .6, y - 6); ctx.lineTo(x + w * .8, y - 28); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  const gl = .6 + Math.sin(G.t * 3 + x) * .3;
  ctx.strokeStyle = `rgba(255,${120 + gl * 60 | 0},40,${gl})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + w * .35, y - 10); ctx.lineTo(x + w * .45, y + 20); ctx.lineTo(x + w * .38, y + h - 6); ctx.moveTo(x + w * .78, y - 14); ctx.lineTo(x + w * .7, y + 26); ctx.stroke();
}
function drawPools(vx0, vy0, vx1, vy1) {
  for (const b of rects) {
    if (b.kind !== 'pool' || b.x > vx1 || b.x + b.w < vx0 || b.y > vy1 || b.y + b.h < vy0) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const col = { lava: ['#ffb02e', '#e8401a', '#5a2010'], swamp: ['#6f8a4a', '#3f5a2a', '#2a3a1a'], ice: ['#e6f6ff', '#9fd0f0', '#5a8ab0'], crystal: ['#c9a8ff', '#6a4ad0', '#2a1a50'], clear: ['#9fe0e6', '#3f98ae', '#7f8a72'], lagoon: ['#b6fbf0', '#2cc0c4', '#f6e6ba'], fjord: ['#7fb6cc', '#27597c', '#77868c'] }[b.pool];
    ell(cx, cy, b.w / 2 + 8, b.h / 2 + 6, col[2]);
    const g = ctx.createRadialGradient(cx - b.w * .15, cy - b.h * .15, 5, cx, cy, b.w / 2);
    g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
    ell(cx, cy, b.w / 2, b.h / 2, g);
    if (b.pool === 'lava') { for (let i = 0; i < 3; i++) { const t = (G.t * .7 + i / 3 + b.ph) % 1; ctx.globalAlpha = 1 - t; ell(cx + Math.sin(i * 2 + b.ph) * b.w * .25, cy + Math.cos(i * 3) * b.h * .2, 4 + t * 8, 3 + t * 6, '#ffe27a'); } ctx.globalAlpha = 1; }
    if (b.pool === 'clear' || b.pool === 'lagoon' || b.pool === 'fjord') { // étang clair : galets, reflets et nénuphars
      if (b.pool !== 'lagoon') for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; ell(cx + Math.cos(a) * (b.w / 2 + 3), cy + Math.sin(a) * (b.h / 2 + 2), 9 + (i * 7 % 4), 6 + (i * 5 % 3), i % 3 ? '#9aa08e' : '#b3b6a4'); }
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const t = (G.t * .25 + i / 3 + b.ph) % 1; ctx.globalAlpha = (1 - t) * .8; ctx.beginPath(); ctx.ellipse(cx, cy, b.w * .42 * t + 6, b.h * .38 * t + 4, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
      if (b.pool === 'clear' && ART.lilypads) { drawArt('lilypads', cx - b.w * .27, cy + b.h * .3, 34, 1, { shadow: false }); drawArt('lilypads', cx + b.w * .3, cy + b.h * .18, 26, -1, { shadow: false }); }
    }
    if (b.pool === 'swamp') { drawEmo('🪷', 18, cx - b.w * .2, cy); ell(cx + b.w * .2, cy - 6, 14, 6, '#5aa040'); }
    if (b.pool === 'ice') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - b.w * .3, cy - 6); ctx.lineTo(cx - b.w * .1, cy + 4); ctx.lineTo(cx + b.w * .2, cy - 8); ctx.stroke(); }
    if (b.pool === 'crystal') { const gl = .4 + Math.sin(G.t * 2 + b.ph) * .2; ell(cx, cy, b.w * .3, b.h * .25, `rgba(255,255,255,${gl})`); }
  }
}
function drawWheat(cx, cy, s, t, mcol = '#e8b33a') {
  ctx.lineCap = 'round';
  if (s === 3 && mcol === '#e8b33a' && ART.sheaf) { drawArt('sheaf', cx, cy + 3, 28, 1, { shadow: false, rot: Math.sin(t * 2 + cx * .1) * .05 }); return; }
  if (s === 0) { ctx.strokeStyle = '#6fbf4a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 3, cy - 5); ctx.moveTo(cx, cy); ctx.lineTo(cx + 3, cy - 6); ctx.stroke(); return; }
  const hgt = s === 1 ? 11 : s === 2 ? 18 : 24, col = s === 3 ? mcol : s === 2 ? '#8bd65a' : '#6fbf4a';
  for (const dx of [-5, 0, 5]) {
    const sw = Math.sin(t * 2 + cx * .1 + dx) * (s === 3 ? 3 : 1.5);
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx + dx, cy); ctx.quadraticCurveTo(cx + dx, cy - hgt / 2, cx + dx + sw, cy - hgt); ctx.stroke();
    if (s >= 2) { ctx.fillStyle = s === 3 ? shade(mcol, .25) : '#b8e88a'; ctx.strokeStyle = s === 3 ? shade(mcol, -.35) : '#4a8a2a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(cx + dx + sw, cy - hgt - 3, 2.6, 5.5, sw * .08, 0, TAU); ctx.fill(); ctx.stroke(); }
  }
  ctx.lineCap = 'butt';
}
// petit potager : terre bordée d'une clôture basse en bois et d'un piquet avec la culture
function drawPatchFrame(f, locked) {
  const R0 = f.rect, c = CMAP[f.sel] || CMAP.wheat;
  ctx.globalAlpha = locked ? .5 : 1;
  ctx.fillStyle = 'rgba(120,84,44,.22)'; ctx.beginPath(); ctx.roundRect(R0.x, R0.y + 22, R0.w, R0.h - 18, 12); ctx.fill();
  woodFence(R0.x + 2, R0.y + 30, R0.w - 4, R0.h - 26);
  // piquet-étiquette
  const sx = R0.x + R0.w / 2;
  woodSign(sx - 44, R0.y - 10, 88, 24);
  ctx.font = '800 10px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff4dd';
  ctx.fillText(locked ? L('🔒 Potager', '🔒 Garden') : L(`${c.e} Potager`, `${c.e} Garden`), sx, R0.y + 2);
  ctx.globalAlpha = 1;
}
function drawDeadPlant(cx, cy, k) {
  if (ART.witheredplant) { drawArt('witheredplant', cx, cy + 6, 20, k & 1 ? 1 : -1, { shadow: false }); return; }
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy + 6); ctx.quadraticCurveTo(cx + 2, cy - 4, cx + 7 + (k % 2) * 2, cy - 2); ctx.moveTo(cx - 3, cy + 6); ctx.quadraticCurveTo(cx - 5, cy - 2, cx - 9, cy + 1); ctx.stroke();
  ctx.fillStyle = '#8f6b3e'; ctx.beginPath(); ctx.ellipse(cx + 8, cy - 1, 3, 1.6, .6, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx - 9, cy + 2, 3, 1.6, -.5, 0, TAU); ctx.fill();
  ctx.lineCap = 'butt';
}
function drawPlant(cx, cy, s, t, c) {
  if (s >= 1) {
    const ci = c.art || c.id, k = s === 3 ? 'c_' + ci : ART['c_' + ci + '_' + s] ? 'c_' + ci + '_' + s : s === 2 ? 'youngplant' : 'sprout';
    if (ART[k]) { drawArt(k, cx, cy + 4, s === 3 ? 34 : s === 2 ? 22 : 14, (cx | 0) & 1 ? 1 : -1, { shadow: false, rot: Math.sin(t * 2 + cx * .13) * (s === 3 ? .05 : .03) }); return; }
  }
  if (c.g === 'grain') return drawWheat(cx, cy, s, t, c.col);
  if (s === 0) return drawWheat(cx, cy, 0, t);
  const sz = s === 1 ? 6 : s === 2 ? 9 : 11, sw = Math.sin(t * 2 + cx * .13) * 1.5;
  ctx.fillStyle = s === 1 ? '#7fd65a' : '#4fae3a'; ctx.strokeStyle = '#2a6a20'; ctx.lineWidth = 1.5;
  for (const [dx, dy] of [[-sz * .7, 0], [sz * .7, 0], [0, -sz * .6]]) { ctx.beginPath(); ctx.ellipse(cx + dx + sw, cy + dy - sz * .4, sz * .65, sz * .45, dx * .05, 0, TAU); ctx.fill(); ctx.stroke(); }
  if (s === 2) { ell(cx + sw, cy - sz - 2, 2.5, 2.5, '#ffe9a8'); }
  if (s === 3) drawEmo(c.e, 15, cx + sw, cy - sz - 4);
}
function drawOrchard(vx0, vy0, vx1, vy1) { for (const o of ORCHS) drawOrchardOne(o, vx0, vy0, vx1, vy1); }
function drawOrchardOne(o, vx0, vy0, vx1, vy1) {
  const O = o.rect, OS = orchS(o);
  if (O.x > vx1 || O.x + O.w < vx0 || O.y - 40 > vy1 || O.y + O.h < vy0) return;
  // pelouse soignée bordée de pierres
  ctx.fillStyle = o.ground; ctx.beginPath(); ctx.roundRect(O.x, O.y, O.w, O.h, 22); ctx.fill();
  const g = ctx.createRadialGradient(O.x + O.w / 2, O.y + O.h * .7, 20, O.x + O.w / 2, O.y + O.h * .7, O.w * .6);
  g.addColorStop(0, 'rgba(255,236,160,.16)'); g.addColorStop(1, 'rgba(255,236,160,0)'); ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#9a9184';
  for (let a = 0; a < 1; a += .018) {
    const per = 2 * (O.w + O.h), d = a * per;
    let x, y; if (d < O.w) { x = O.x + d; y = O.y; } else if (d < O.w + O.h) { x = O.x + O.w; y = O.y + d - O.w; } else if (d < 2 * O.w + O.h) { x = O.x + O.w - (d - O.w - O.h); y = O.y + O.h; } else { x = O.x; y = O.y + O.h - (d - 2 * O.w - O.h); }
    ell(x, y, 5 + (a * 97 % 1) * 3, 3.5, (a * 31 % 1) < .5 ? '#a49b8c' : '#8c8476');
  }
  // allée dallée
  for (let i = 0; i < 9; i++) ell(O.x + 40 + i * 50, O.y + O.h - 26, 15, 6, 'rgba(190,178,150,.7)');
  // emplacements
  for (let i = 0; i < ORCH_N; i++) {
    const sp = treeSpot(o, i), T = OS.trees[i], own = i < OS.own;
    ell(sp.x, sp.y + 4, 40, 14, own ? 'rgba(92,64,40,.55)' : 'rgba(60,50,40,.3)');
    if (!own) { ctx.font = '700 12px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(`🔒 ${fmt(o.cost[i])} 🪙`, sp.x, sp.y + 4); continue; }
    if (!T.lv) {
      ctx.globalAlpha = .35 + Math.sin(G.t * 3 + i) * .2; ell(sp.x, sp.y + 4, 30, 10, '#ffd34a'); ctx.globalAlpha = 1;
      drawEmo(info(o.seed).e, 20, sp.x, sp.y - 12 + Math.sin(G.t * 3 + i) * 3);
    }
  }
  // panneau
  const sx = o.sign.x, sy = o.sign.y;
  ctx.fillStyle = '#5a4030'; ctx.fillRect(sx - 3, sy, 6, 34);
  woodSign(sx - 86, sy - 18, 172, 34);
  ctx.font = '700 14px Georgia,"Times New Roman",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff4dd'; ctx.fillText(`${o.ico} ${o.n}`, sx, sy - 1);
}
function drawMagicTree([o, i]) {
  const T = orchS(o).trees[i]; if (!T.lv) return;
  { const sp0 = treeSpot(o, i); light(sp0.x, sp0.y - 80, 120 * o.scale, o.aura); }
  const sp = treeSpot(o, i), pal = o.pal[i % o.pal.length], now = nowMs(), ready = T.w && now >= T.t;
  const pr = T.w ? Math.max(0, Math.min(1, 1 - (T.t - now) / o.day)) : 0;
  const s = (.45 + T.lv * .042) * (.92 + pr * .08) * o.scale, x = sp.x, y = sp.y, sw = Math.sin(G.t * 1.1 + i * 1.7) * 2.5 * s;
  if (ready || o.mult > 1) {
    const a = (ready ? .3 : .12) + Math.sin(G.t * 3) * .1, r = 125 * s, g = ctx.createRadialGradient(x, y - 110 * s, 10, x, y - 110 * s, r);
    g.addColorStop(0, `rgba(${o.aura},${a})`); g.addColorStop(1, `rgba(${o.aura},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 110 * s, r, 0, TAU); ctx.fill();
  }
  ell(x + 18 * s, y + 4, 58 * s, 16 * s, 'rgba(20,28,16,.3)');
  // tronc noueux et racines
  ctx.fillStyle = pal.trunk; ctx.beginPath();
  ctx.moveTo(x - 16 * s, y + 2); ctx.bezierCurveTo(x - 8 * s, y - 30 * s, x - 14 * s, y - 60 * s, x - 9 * s + sw * .4, y - 95 * s);
  ctx.lineTo(x + 9 * s + sw * .4, y - 95 * s); ctx.bezierCurveTo(x + 12 * s, y - 60 * s, x + 7 * s, y - 30 * s, x + 16 * s, y + 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = pal.trunk; ctx.lineCap = 'round'; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 2); ctx.quadraticCurveTo(x - 22 * s, y, x - 30 * s, y + 6); ctx.moveTo(x + 10 * s, y - 2); ctx.quadraticCurveTo(x + 22 * s, y, x + 28 * s, y + 7);
  ctx.moveTo(x - 4 * s + sw * .3, y - 80 * s); ctx.lineTo(x - 26 * s + sw * .6, y - 108 * s); ctx.moveTo(x + 4 * s + sw * .3, y - 76 * s); ctx.lineTo(x + 28 * s + sw * .6, y - 104 * s); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x - 7 * s, y - 88 * s, 4 * s, 82 * s);
  // feuillage en grappes, trois tons, lumière venant du haut à gauche
  const C = [[0, -138, 50], [-40, -116, 38], [40, -114, 38], [-24, -164, 34], [26, -166, 32], [0, -186, 26], [-56, -96, 24], [56, -94, 24], [-12, -110, 30], [16, -128, 32]];
  const cx = x + sw;
  for (const [dx, dy, r] of C) { ctx.fillStyle = pal.leaf[0]; ctx.beginPath(); ctx.arc(cx + dx * s + 4 * s, y + dy * s + 6 * s, r * s, 0, TAU); ctx.fill(); }
  for (const [dx, dy, r] of C) { ctx.fillStyle = pal.leaf[1]; ctx.beginPath(); ctx.arc(cx + dx * s, y + dy * s, r * s * .92, 0, TAU); ctx.fill(); }
  for (const [dx, dy, r] of C) if (dy < -120 || dx < 0) { ctx.fillStyle = pal.leaf[2]; ctx.globalAlpha = .75; ctx.beginPath(); ctx.arc(cx + dx * s - r * s * .3, y + dy * s - r * s * .32, r * s * .45, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // fruits : fleurs pendant la pousse, pièces d'or quand c'est prêt
  const F = [[-30, -120], [28, -132], [-8, -160], [44, -100], [-48, -100], [10, -112], [-22, -146], [30, -158]];
  const nF = ready ? F.length : T.w ? Math.floor(pr * F.length) : 0;
  for (let k = 0; k < nF; k++) {
    const fx = cx + F[k][0] * s, fy = y + F[k][1] * s + (ready ? Math.sin(G.t * 3 + k) * 1.5 : 0);
    if (ready) { ctx.fillStyle = o.fruit[0]; ctx.strokeStyle = o.fruit[1]; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(fx, fy, 6.5 * s + 1, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(fx - 2, fy - 2, 2, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.arc(fx, fy, 3.5 * s, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(fx, fy, 1.5 * s, 0, TAU); ctx.fill(); }
  }
  if (R() < (ready ? .25 : .07)) G.parts.push({ x: cx + (R() - .5) * 110 * s, y: y - 90 * s - R() * 100 * s, vx: (R() - .5) * 10, vy: -16 - R() * 14, t: 0, life: 1.4, c: ready ? '#ffe27a' : pal.leaf[2], s: 2.5 });
  // état au-dessus de l'arbre
  const top = y - 225 * s + Math.sin(G.t * 3 + i) * 3;
  if (ready) drawEmo('🪙', 26, x, top);
  else if (!T.w) drawEmo('💧', 22, x, top);
  if (dist(P.x, P.y, x, y) < 230) {
    const txt = ready ? L(`Réclamer ${fmt(treeGain(o, T.lv))} 🪙`, `Claim ${fmt(treeGain(o, T.lv))} 🪙`) : T.w ? `⏳ ${fmtDur((T.t - now) / 1000)}` : L(`Arroser (${o.water} 💧)`, `Water (${o.water} 💧)`);
    ctx.font = '700 12px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width + 18;
    ctx.fillStyle = 'rgba(26,22,14,.78)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y + 16, w, 20, 10); ctx.fill();
    ctx.fillStyle = ready ? '#ffe27a' : '#fff'; ctx.fillText(txt, x, y + 26);
    
  }
}
// parcelle de terre labourée façon livre d'images : bord en relief, sillons bombés, terre plus sombre si arrosée
function soilPlot(r, wet) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, wet ? '#7a4d2c' : '#b98a57'); g.addColorStop(1, wet ? '#4e2e17' : '#8d5f35');
  ctx.fillStyle = g; ctx.strokeStyle = '#3d2513'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,200,.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 7); ctx.stroke();
  for (let k = 0; k < 3; k++) { // sillons
    const yy = r.y + 10 + k * (r.h - 20) / 2.4;
    ctx.fillStyle = wet ? 'rgba(30,15,5,.35)' : 'rgba(80,45,20,.35)'; ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, yy + 5, r.w / 2 - 8, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = wet ? 'rgba(140,95,60,.35)' : 'rgba(230,190,140,.35)'; ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, yy, r.w / 2 - 10, 2.5, 0, 0, TAU); ctx.fill();
  }
  if (wet) for (let k = 0; k < 3; k++) ell(r.x + 12 + k * (r.w - 24) / 2, r.y + r.h - 8, 5, 2, 'rgba(160,200,255,.35)');
}
// panneau de bois à deux piquets
function woodSign(x, y, w, h) {
  ctx.lineWidth = 2; ctx.strokeStyle = '#3d2513';
  for (const px of [x + 16, x + w - 22]) { ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.roundRect(px, y + h - 6, 6, 18, 2); ctx.fill(); ctx.stroke(); }
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#a8774a'); g.addColorStop(1, '#7a4e2c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,35,15,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 8, y + h / 2); ctx.lineTo(x + w - 8, y + h / 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,225,170,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, 7); ctx.stroke();
  for (const [nx, ny] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) ell(nx, ny, 1.8, 1.8, '#4a3020');
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
}
// clôture de bois (piquets et deux traverses) autour d'un champ
function woodFence(x, y, w, h) {
  ctx.lineCap = 'round';
  const rail = (x1, y1, x2, y2) => { for (const [col, lw] of [['#3d2513', 6], ['#a8774a', 3.4]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); } };
  const post = (px, py) => { ctx.fillStyle = '#7a4e2c'; ctx.strokeStyle = '#3d2513'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(px - 4, py - 18, 8, 22, 2); ctx.fill(); ctx.stroke(); ell(px, py - 17, 3, 1.5, '#a8774a'); };
  rail(x, y - 6, x + w, y - 6); rail(x, y - 13, x + w, y - 13);
  rail(x, y + h - 6, x + w, y + h - 6); rail(x, y + h - 13, x + w, y + h - 13);
  rail(x, y - 6, x, y + h - 6); rail(x + w, y - 6, x + w, y + h - 6);
  for (let px = x; px <= x + w + 1; px += Math.max(40, w / Math.round(w / 56))) { post(px, y); post(px, y + h); }
  for (let py = y + 50; py < y + h - 20; py += 56) { post(x, py); post(x + w, py); }
  ctx.lineCap = 'butt'; ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
}
function drawFields(vx0, vy0, vx1, vy1) {
  for (const f of fieldList(true)) {
    const R0 = f.rect;
    if (R0.x > vx1 || R0.x + R0.w < vx0 || R0.y - 30 > vy1 || R0.y + R0.h < vy0) continue;
    const home = f.id === 'home', sel = CMAP[f.sel] || CMAP.wheat;
    if (f.patch) drawPatchFrame(f, !unlocked(f.zi));
    else {
    ctx.fillStyle = 'rgba(120,90,40,.16)'; ctx.beginPath(); ctx.roundRect(R0.x, R0.y, R0.w, R0.h, 16); ctx.fill();
    woodFence(R0.x, R0.y, R0.w, R0.h);
    const sx = home ? R0.x + 300 : R0.x + R0.w / 2;
    const label = home ? L('🌾 FERME DU LOUP', '🌾 WOLF\'S FARM') : `${ZONES[f.zi].ico} ${f.name.toUpperCase()}`;
    ctx.font = '900 13px system-ui,"Segoe UI",Roboto,sans-serif'; const tw = Math.max(200, ctx.measureText(label).width + 30);
    woodSign(sx - tw / 2, R0.y - 24, tw, 44);
    ctx.fillStyle = '#fff4dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, sx, R0.y - 10);
    ctx.font = '800 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(L(`Semence : ${sel.e} ${sel.n}`, `Seeds: ${sel.e} ${sel.n}`), sx, R0.y + 6);
    }
    if (f.patch && !unlocked(f.zi)) continue;
    const N = home ? PLOT_N : f.patch ? PATCH_N : FIELD_N;
    for (let i = 0; i < N; i++) {
      const r = f.pr(i);
      if (i >= f.own) {
        if (i === f.own) {
          ctx.strokeStyle = 'rgba(90,50,20,.5)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 6]); ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(90,50,20,.75)'; ctx.font = '900 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(L('＋ Parcelle', '＋ Plot'), r.x + r.w / 2, r.y + r.h / 2 - 7); ctx.fillText(`🪙 ${fmt(home ? plotCost(i) : fieldPlotCost(f.zi, i))}`, r.x + r.w / 2, r.y + r.h / 2 + 9);
        }
        continue;
      }
      const p = f.plots[i], c = cropOf(p);
      soilPlot(r, p.w);
      if (p.rare) { ctx.strokeStyle = `rgba(255,210,60,${.6 + Math.sin(G.t * 4) * .3})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 9); ctx.stroke(); }
      const rot = p.s === 3 ? (p.age || 0) / rotTime(c) : 0;
      if (p.s === 4) for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) drawDeadPlant(r.x + 14 + col * 22, r.y + 22 + row * 24, col + row);
      else if (p.s >= 0) for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) drawPlant(r.x + 14 + col * 22, r.y + 22 + row * 24, p.s, G.t, c);
      if (rot > WILT) { ctx.fillStyle = `rgba(120,80,30,${(rot - WILT) / (1 - WILT) * .5})`; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 8); ctx.fill(); }
      // pastille de la culture semée (les jeunes pousses se ressemblent toutes)
      if (p.s >= 0 && p.s <= 3 && c) { ctx.fillStyle = 'rgba(255,248,230,.92)'; ctx.strokeStyle = 'rgba(90,55,20,.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(r.x + 11, r.y + 11, 10, 0, TAU); ctx.fill(); ctx.stroke(); drawEmo(c.e, 13, r.x + 11, r.y + 11); }
      const by = r.y - 10 + Math.sin(G.t * 5 + i) * 3;
      if (p.s === -1) { ctx.globalAlpha = .6; drawEmo(sel.e, 16, r.x + r.w / 2, r.y + r.h / 2); ctx.globalAlpha = 1; }
      else if (p.s === 4) { drawEmo('🥀', 15, r.x + r.w / 2, by); }
      else if (p.s === 3 && rot > WILT) {
        const left = rotTime(c) - (p.age || 0), urg = .55 + Math.sin(G.t * 8) * .45;
        ctx.fillStyle = `rgba(214,72,48,${.7 + urg * .3})`; ctx.beginPath(); ctx.arc(r.x + r.w / 2, by, 11, 0, TAU); ctx.fill(); drawEmo('⚠️', 12, r.x + r.w / 2, by);
        ctx.font = '800 10px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3;
        const tt = left > 60 ? Math.ceil(left / 60) + ' min' : Math.ceil(left) + ' s'; ctx.strokeText(tt, r.x + r.w / 2, r.y + r.h - 8); ctx.fillText(tt, r.x + r.w / 2, r.y + r.h - 8);
      }
      else if (p.s === 3) { drawEmo('✨', 14, r.x + r.w - 10, by); }
      else if (!p.w) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b7fc0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x + r.w / 2, by, 11, 0, TAU); ctx.fill(); ctx.stroke(); drawEmo('💧', 13, r.x + r.w / 2, by); }
      else { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(r.x + 8, r.y + r.h - 9, r.w - 16, 5); ctx.fillStyle = '#6bd4ff'; ctx.fillRect(r.x + 8, r.y + r.h - 9, (r.w - 16) * Math.min(1, p.p / growTime(c)), 5); }
    }
  }
  if (FARM.x > vx1 || FARM.x + FARM.w < vx0 || FARM.y > vy1 || FARM.y + FARM.h < vy0) return;
  // animaux assistants
  const ax = FARM.x + 540, ay = FARM.y + 110;
  HELPERS.forEach((h, k) => {
    const n = S.helpers[h.id]; if (!n) return;
    const a = G.t * (.25 + k * .05) + k * 1.7;
    let x = ax + Math.cos(a) * 30 + (k % 2) * 24 - 12, y = ay + 20 + Math.sin(a * 1.3) * 34 + (k > 3 ? 40 : 0) - 30;
    if (h.id === 'frog' || h.id === 'hedgehog') { const pi = Math.floor(G.t / 4 + k) % Math.max(1, S.plotsOwned), r = plotRect(pi); x = r.x + r.w / 2 + Math.sin(G.t * 2) * 20; y = r.y + r.h + 4 - Math.abs(Math.sin(G.t * 6)) * (h.id === 'frog' ? 8 : 2); }
    if (h.id === 'squirrel') { const r = workRect(0); x = r.x + r.w + 6; y = r.y + r.h + 8 - Math.abs(Math.sin(G.t * 5)) * 4; }
    if (h.id === 'owl') { x = DEN.x + DEN.w - 30; y = DEN.y - 70 + Math.sin(G.t) * 2; }
    ell(x, y + 3, 9, 3, 'rgba(0,0,0,.2)');
    if (!drawWalkArt(h.id, x, y + 3, h.id === 'cow' || h.id === 'goat' ? 30 : 24, h.id === 'owl' || h.id === 'squirrel' ? 1 : (Math.cos(a) > 0 ? -1 : 1), G.t + k, h.id !== 'owl')) drawEmo(h.e, 22, x, y - 8, Math.cos(a) > 0);
    if (n > 1) { ctx.fillStyle = '#fff'; ctx.font = '900 9px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('x' + n, x + 10, y - 18); ctx.fillText('x' + n, x + 10, y - 18); }
  });
}
function drawChest(c) {
  light(c.x, c.y - 10, 90, '200,160,255');
  const col = CHESTS[c.type].c, bob = Math.abs(Math.sin(G.t * 3)) * 4;
  const g = ctx.createLinearGradient(0, c.y - 200, 0, c.y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, c.type === 'gold' ? 'rgba(255,210,60,.5)' : 'rgba(200,230,255,.4)');
  ctx.fillStyle = g; ctx.fillRect(c.x - 16, c.y - 200, 32, 200);
  ell(c.x, c.y + 2, 22, 7, 'rgba(0,0,0,.25)');
  if (ART.chest) { drawArt('chest', c.x, c.y - bob, 38, 1, { shadow: false, filter: c.type === 'gold' ? 'sepia(.6) saturate(2.4) brightness(1.15)' : c.type === 'wood' ? null : 'grayscale(.85) brightness(1.25)' }); if (R() < .15) G.parts.push({ x: c.x + (R() - .5) * 30, y: c.y - 20, vx: 0, vy: -50, t: 0, life: .7, c: '#fff6b0', s: 3 }); return; }
  ctx.save(); ctx.translate(c.x, c.y - 4 - bob);
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.fillStyle = shade(col, -.15); ctx.beginPath(); ctx.roundRect(-20, -22, 40, 22, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-21, -22); ctx.quadraticCurveTo(0, -42, 21, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.type === 'wood' ? '#ffc928' : '#8a5a2b'; ctx.fillRect(-4, -28, 8, 12); ctx.strokeRect(-4, -28, 8, 12);
  ctx.restore();
  if (R() < .15) G.parts.push({ x: c.x + (R() - .5) * 30, y: c.y - 20, vx: 0, vy: -50, t: 0, life: .7, c: '#fff6b0', s: 3 });
}
function skinPal() {
  const sk = SKINS.find(s => s.id === S.skin) || SKINS[0];
  if (sk.pal === 'rainbow') { const h = (G.t * 70) % 360; return { body: `hsl(${h},75%,62%)`, light: `hsl(${(h + 40) % 360},85%,82%)`, body2: `hsl(${(h + 300) % 360},65%,48%)`, belly: '#ffffff', dark: '#2b2040' }; }
  return sk.pal;
}
// ---------- ombres portées (soleil en haut à gauche)
function castShadow(x, y, w, h, H = 60, a = .22) {
  ctx.fillStyle = `rgba(25,30,15,${a})`;
  ctx.beginPath(); ctx.moveTo(x + 4, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w + H * .55, y + h - H * .1); ctx.lineTo(x + w + H * .55, y + h - H * .1 - h * .55); ctx.lineTo(x + w, y + h - h * .6); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, y + h - 4, 0, y + h + 14); g.addColorStop(0, `rgba(25,30,15,${a * .9})`); g.addColorStop(1, 'rgba(25,30,15,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 4, y + h - 4, w + 8 + H * .4, 18);
}
// ---------- relief (collines, congères, éboulis)
function drawHills(vx0, vy0, vx1, vy1) {
  for (const hl of hills) {
    if (hl.x + hl.rx < vx0 || hl.x - hl.rx > vx1 || hl.y + hl.ry < vy0 || hl.y - hl.ry > vy1) continue;
    const { x, y, rx, ry } = hl;
    ctx.fillStyle = 'rgba(20,25,10,.16)'; ctx.beginPath(); ctx.ellipse(x + rx * .18, y + ry * .25, rx, ry, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - rx * .35, y - ry * .55, rx * .05, x, y, rx);
    g.addColorStop(0, shade(hl.col, hl.rock ? .1 : .2)); g.addColorStop(.55, hl.col); g.addColorStop(1, shade(hl.col, -.14));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(hl.col, -.18) + '55'; ctx.lineWidth = 1.2;
    for (const k of [.72, .45]) { ctx.beginPath(); ctx.ellipse(x - rx * (1 - k) * .3, y - ry * (1 - k) * .4, rx * k, ry * k, 0, Math.PI * .05, Math.PI * .95); ctx.stroke(); }
    if (hl.rock) for (let i = 0; i < 5; i++) { const a = i * 1.7, px = x + Math.cos(a) * rx * .5, py = y + Math.sin(a) * ry * .45; ctx.fillStyle = shade(hl.col, -.25) + 'aa'; ctx.beginPath(); ctx.ellipse(px, py, 6, 4, a, 0, TAU); ctx.fill(); }
  }
}
// ---------- quais du port
// route de terre peinte (tuile en miroir)
let ROAD_PAT = null;
function roadPattern() {
  if (ROAD_PAT || !ART.ground_road) return ROAD_PAT;
  const t = groundArtTile({ ground: 'road', g: '#c8a878' }); return ROAD_PAT = t && ctx.createPattern(t, 'repeat');
}
// mer animée : planche de 15 images (5 × 3) ; chaque image devient une tuile en miroir 2×2, sans raccord
let WATER_PATS = null;
function waterPattern() {
  const im = ART.water_anim; if (!im) return null;
  if (!WATER_PATS) {
    WATER_PATS = []; const fw = im.width / 5, fh = im.height / 3;
    for (let i = 0; i < 15; i++) {
      const c = document.createElement('canvas'); c.width = fw * 2; c.height = fh * 2; const g = c.getContext('2d');
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(sx > 0 ? 0 : fw * 2, sy > 0 ? 0 : fh * 2); g.scale(sx, sy); g.drawImage(im, (i % 5) * fw, ((i / 5) | 0) * fh, fw, fh, 0, 0, fw, fh); g.restore(); }
      WATER_PATS.push(ctx.createPattern(c, 'repeat'));
    }
  }
  return WATER_PATS[Math.floor(G.t * 5) % 15];
}
function drawDocks() {
  if (ART.pier) { [1120, 1380, 1620].forEach((py, i) => { drawArtW('pier', WATER.x + 86, py + 62, 220, 1); if (ART.rowboat && i === 1) drawArtW('rowboat', WATER.x + 210, py + 74 + Math.sin(G.t * 1.6) * 2, 80, -1, { rot: Math.sin(G.t * 1.3) * .03 }); }); return; }
  ctx.strokeStyle = 'rgba(46,32,20,.8)'; ctx.lineWidth = 1.2;
  for (const py of [1120, 1380, 1620]) {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(WATER.x - 10, py + 6, 190, 28);
    for (let x = WATER.x - 14; x < WATER.x + 170; x += 13) { ctx.fillStyle = ((x / 13) | 0) % 2 ? '#8a6a48' : '#7d5f40'; ctx.fillRect(x, py, 12, 26); ctx.strokeRect(x, py, 12, 26); }
    for (const x of [WATER.x + 40, WATER.x + 100, WATER.x + 160]) { ctx.fillStyle = '#5a4130'; ctx.fillRect(x - 3, py + 22, 6, 12); }
    ctx.fillStyle = '#5a4130'; ctx.beginPath(); ctx.arc(WATER.x + 168, py + 13, 5, 0, TAU); ctx.fill();
  }
}
// ---------- éléments de décor
// décors remplacés par une image peinte : [image, hauteur]
const PROP_ART = { tulipcart: ['tulipcart', 54], woodenshoe: ['woodenshoe', 40], milkcans: ['milkcans', 42], tuliprowred: ['tuliprowred', 62], tuliprowyellow: ['tuliprowyellow', 62], seashells: ['seashells', 28], surfboard: ['surfboard', 64], sandcastle: ['sandcastle', 50], hibiscus: ['hibiscus', 46], treasurechest: ['treasurechest', 42], tallgrass: ['tallgrass', 46], termitemound: ['termitemound', 62], sunstone: ['sunstone', 34], drum: ['drum', 42], giantflower: ['giantflower', 44], stoneidol: ['stoneidol', 62], runestone: ['runestone', 64], stonelantern: ['stonelantern', 62], bonsai: ['bonsai', 50], bambooftn: ['bambooftn', 54], azalea: ['azalea', 42], steppingstones: ['steppingstones', 30], mossrock: ['mossrock', 40], lavrow: ['lavrow', 62], lavbarrow: ['lavbarrow', 46], oldwall: ['oldwall', 52], lavbush: ['c_lavender', 38], paperlantern: ['paperlantern', 70], pandastatue: ['pandastatue', 56], mosslog: ['mosslog', 42], leafpile: ['leafpile', 32], redshroom: ['redshroom', 34], acornbasket: ['acornbasket', 36], autumnbush: ['autumnbush', 44], hay: ['haybale', 34], cart: ['cart', 44], woodpile: ['firewood', 30], barrel: ['barrel', 34], crates: ['crate', 34], boulder: ['stone', 30], lamp: ['lantern', 58], sign: ['signpost', 50], scarecrow: ['scarecrow', 56], fern: ['fern', 26], stump: ['stump', 26], shrooms: ['shrooms', 24], net: ['net', 24], anchor: ['anchor', 34], lighthouse: ['lighthouse', 120], banner: ['banner', 62], hedge: ['hedge', 34], statue: ['statue', 48], reeds: ['reeds', 34], stalag: ['stalag', 46], snowman: ['snowman', 44], vent: ['vent', 34], bunting: ['bunting', 40], log: ['log', 22] };
function drawProp(p) {
  const x = p.x, y = p.y, s = p.s; ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(46,32,20,.85)';
  const shadow = (rx, ry = rx * .32, ox = 6) => ell(x + ox, y + 1, rx, ry, 'rgba(25,30,15,.22)');
  const pa = PROP_ART[p.t];
  if (pa && ART[pa[0]] && !(p.t === 'boulder' && p.zone >= 9)) { drawArt(pa[0], x, y + 2, pa[1] * s, p.f || 1); if (p.t === 'lamp') { const lx = x + 9 * (p.f || 1); ell(lx, y - 30, 12, 12, `rgba(255,220,140,${.12 + NIGHT * .5 + Math.sin(G.t * 3 + p.ph) * .03})`); light(lx, y - 30, 135, '255,205,120'); } else if (p.t === 'paperlantern') { ell(x - 10 * (p.f || 1), y - 38, 18, 18, `rgba(255,150,70,${.1 + NIGHT * .3 + Math.sin(G.t * 2 + p.ph) * .03})`); light(x, y - 38, 130, '255,160,90'); } else if (p.t === 'stonelantern') light(x, y - 36, 100, '255,215,150'); return; }
  switch (p.t) {
    case 'snowpatch': { ell(x, y, 26 * p.s, 9 * p.s, 'rgba(240,248,255,.75)'); ell(x + 14, y + 5, 15 * p.s, 6 * p.s, 'rgba(240,248,255,.6)'); return; }
    case 'petals': { for (let i = 0; i < 9; i++) { const a = i * 2.4 + p.ph, d = 6 + i * 3.4; ell(x + Math.cos(a) * d, y + Math.sin(a) * d * .5, 2.6, 1.5, i % 2 ? 'rgba(255,190,214,.85)' : 'rgba(255,226,238,.85)'); } return; }
    case 'fenceH': {
      ctx.fillStyle = '#8a6a48';
      for (let fx = p.x; fx <= p.x + p.len; fx += 18) { ctx.fillRect(fx - 2, p.y - 16, 4, 18); }
      ctx.fillStyle = '#9c7c56'; ctx.fillRect(p.x, p.y - 13, p.len, 3); ctx.fillRect(p.x, p.y - 6, p.len, 3);
      ctx.fillStyle = 'rgba(25,30,15,.15)'; ctx.fillRect(p.x + 3, p.y + 1, p.len, 3); return;
    }
    case 'fenceV': {
      ctx.fillStyle = '#9c7c56'; ctx.fillRect(p.x - 1.5, p.y - p.len - 12, 3, p.len); ctx.fillRect(p.x + 2, p.y - p.len - 6, 2, p.len);
      ctx.fillStyle = '#8a6a48'; for (let fy = p.y - p.len; fy <= p.y; fy += 18) ctx.fillRect(p.x - 2, fy - 16, 4, 18); return;
    }
    case 'hay': {
      shadow(20 * s);
      ctx.fillStyle = '#c9a85a'; ctx.beginPath(); ctx.roundRect(x - 18 * s, y - 24 * s, 36 * s, 24 * s, 10 * s); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0c47a'; ctx.beginPath(); ctx.ellipse(x - 12 * s, y - 12 * s, 7 * s, 11 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a8874088'; ctx.beginPath(); ctx.arc(x - 12 * s, y - 12 * s, 4 * s, 0, 5); ctx.stroke(); return;
    }
    case 'cart': {
      shadow(30 * s, 8, 8); ctx.save(); ctx.translate(x, y); ctx.scale(p.f * s, s);
      ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.rect(-26, -30, 46, 18); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#5a4128'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, -16); ctx.lineTo(40, -10); ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(46,32,20,.85)';
      if (p.v === 0) { ctx.fillStyle = '#c9a85a'; ctx.beginPath(); ctx.ellipse(-3, -32, 22, 8, 0, Math.PI, 0); ctx.fill(); }
      if (p.v === 1) { for (const [dx, c] of [[-16, '#a8503a'], [-4, '#c88a3a'], [8, '#7a9a4a']]) ell(dx, -33, 6, 5, c); }
      for (const wx of [-18, 12]) { ctx.fillStyle = '#5a4128'; ctx.beginPath(); ctx.arc(wx, -8, 8, 0, TAU); ctx.fill(); ctx.stroke(); ell(wx, -8, 2, 2, '#c9b28a'); }
      ctx.restore(); return;
    }
    case 'woodpile': {
      shadow(18 * s);
      for (const [dx, dy] of [[-10, -6], [0, -6], [10, -6], [-5, -15], [5, -15], [0, -24]]) { ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 5.5 * s, 0, TAU); ctx.fill(); ctx.stroke(); ell(x + dx * s, y + dy * s, 2.5 * s, 2.5 * s, '#c9a172'); }
      return;
    }
    case 'barrel': {
      shadow(11 * s);
      ctx.fillStyle = '#7d5634'; ctx.beginPath(); ctx.roundRect(x - 9 * s, y - 22 * s, 18 * s, 22 * s, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4a4a4f'; ctx.fillRect(x - 9 * s, y - 17 * s, 18 * s, 2); ctx.fillRect(x - 9 * s, y - 7 * s, 18 * s, 2);
      ell(x, y - 22 * s, 9 * s, 3 * s, '#8f6a44'); return;
    }
    case 'crates': {
      shadow(20 * s);
      const box = (bx, by, sz) => { ctx.fillStyle = '#a07a4c'; ctx.beginPath(); ctx.rect(bx, by, sz, sz); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#6b4f30aa'; ctx.beginPath(); ctx.moveTo(bx + 2, by + 2); ctx.lineTo(bx + sz - 2, by + sz - 2); ctx.moveTo(bx + sz - 2, by + 2); ctx.lineTo(bx + 2, by + sz - 2); ctx.stroke(); ctx.strokeStyle = 'rgba(46,32,20,.85)'; };
      box(x - 18 * s, y - 16 * s, 16 * s); box(x - 1, y - 16 * s, 16 * s); if (p.v) box(x - 10 * s, y - 31 * s, 15 * s); return;
    }
    case 'scarecrow': {
      shadow(14);
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 46); ctx.moveTo(x - 18, y - 34); ctx.lineTo(x + 18, y - 34); ctx.stroke(); ctx.lineWidth = 1.4;
      ctx.fillStyle = '#7a6a8a'; ctx.beginPath(); ctx.moveTo(x - 10, y - 38); ctx.lineTo(x + 10, y - 38); ctx.lineTo(x + 8, y - 18); ctx.lineTo(x - 8, y - 18); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(46,32,20,.85)'; ctx.stroke();
      ell(x, y - 46, 7, 7, '#d9c08a'); ctx.stroke(); ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.ellipse(x, y - 51, 12, 3, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.rect(x - 6, y - 58, 12, 7); ctx.fill(); return;
    }
    case 'log': {
      shadow(32 * s, 7, 4); ctx.save(); ctx.translate(x, y); ctx.rotate(p.f * .12);
      ctx.fillStyle = '#6b4a30'; ctx.beginPath(); ctx.roundRect(-30 * s, -14 * s, 60 * s, 13 * s, 6); ctx.fill(); ctx.stroke();
      ell(30 * s, -7.5 * s, 4 * s, 6.5 * s, '#b48a5e'); ctx.stroke();
      ctx.fillStyle = '#5a7a3a99'; ctx.beginPath(); ctx.ellipse(-10 * s, -13 * s, 12 * s, 3 * s, 0, 0, TAU); ctx.fill(); ctx.restore(); return;
    }
    case 'fern': {
      ctx.strokeStyle = p.v === 2 ? '#4f7a3a' : '#3f6a34'; ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * .32, sw = Math.sin(G.t * 1.5 + p.ph) * .05; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + sw) * 9 * s, y + Math.sin(a) * 9 * s, x + Math.cos(a + sw) * 16 * s, y + Math.sin(a) * 15 * s); ctx.stroke(); }
      return;
    }
    case 'stump': { shadow(12 * s); ctx.fillStyle = '#6b4a30'; ctx.beginPath(); ctx.roundRect(x - 10 * s, y - 12 * s, 20 * s, 12 * s, 3); ctx.fill(); ctx.stroke(); ell(x, y - 12 * s, 10 * s, 4 * s, '#b48a5e'); ctx.stroke(); return; }
    case 'shrooms': {
      const glow = p.zone === 9;
      for (const [dx, sc] of [[-6, 1], [3, .8], [9, .6]]) { const c = glow ? '#9ad0e8' : (p.v === 1 ? '#c9b48a' : '#b8503a'); ctx.fillStyle = '#e6dcc8'; ctx.fillRect(x + dx - 1.5, y - 7 * sc, 3, 7 * sc); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + dx, y - 7 * sc, 5 * sc, 3.5 * sc, 0, Math.PI, 0); ctx.fill(); if (glow) ell(x + dx, y - 8 * sc, 8 * sc, 6 * sc, `rgba(150,220,255,${.18 + Math.sin(G.t * 2 + dx) * .08})`); }
      return;
    }
    case 'boulder': {
      const base = p.zone === 10 ? '#c9d2da' : p.zone === 11 ? '#3a3032' : p.zone === 9 ? '#5a5260' : '#8d8f86';
      shadow(18 * s, 6, 7);
      const g = ctx.createRadialGradient(x - 6 * s, y - 16 * s, 2, x, y - 9 * s, 20 * s); g.addColorStop(0, shade(base, .25)); g.addColorStop(1, shade(base, -.15));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 17 * s, y); ctx.quadraticCurveTo(x - 20 * s, y - 16 * s, x - 6 * s, y - 20 * s); ctx.quadraticCurveTo(x + 10 * s, y - 24 * s, x + 17 * s, y - 8 * s); ctx.lineTo(x + 16 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (p.zone === 10) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 3 * s, y - 19 * s, 11 * s, 4 * s, -.2, 0, TAU); ctx.fill(); }
      else if (p.v === 0) { ctx.fillStyle = '#6f8a4a88'; ctx.beginPath(); ctx.ellipse(x - 6 * s, y - 18 * s, 6 * s, 2.5 * s, -.3, 0, TAU); ctx.fill(); }
      return;
    }
    case 'net': {
      shadow(24);
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 22, y - 30); ctx.moveTo(x + 22, y); ctx.lineTo(x + 22, y - 30); ctx.moveTo(x - 24, y - 28); ctx.lineTo(x + 24, y - 28); ctx.stroke();
      ctx.strokeStyle = '#7a7a6a'; ctx.lineWidth = 1; for (let i = -20; i <= 20; i += 5) { ctx.beginPath(); ctx.moveTo(x + i, y - 28); ctx.quadraticCurveTo(x + i + 2, y - 14, x + i, y - 4); ctx.stroke(); }
      for (let j = -24; j < -4; j += 5) { ctx.beginPath(); ctx.moveTo(x - 20, y + j); ctx.lineTo(x + 20, y + j); ctx.stroke(); }
      return;
    }
    case 'anchor': { ctx.strokeStyle = '#4a4f55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x, y - 4); ctx.moveTo(x - 8, y - 22); ctx.lineTo(x + 8, y - 22); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 10, 10, .2, Math.PI - .2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 29, 3, 0, TAU); ctx.stroke(); return; }
    case 'lighthouse': {
      light(x, y - 125, 260, '255,230,160');
      castShadow(x - 18, y - 30, 36, 30, 120, .2);
      ctx.fillStyle = '#8a8478'; ctx.beginPath(); ctx.roundRect(x - 26, y - 14, 52, 14, 3); ctx.fill(); ctx.stroke();
      const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0); g.addColorStop(0, '#f0ebe2'); g.addColorStop(1, '#b8b2a6');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 16, y - 14); ctx.lineTo(x - 10, y - 120); ctx.lineTo(x + 10, y - 120); ctx.lineTo(x + 16, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8483a'; for (const by of [y - 40, y - 80]) { ctx.beginPath(); ctx.moveTo(x - 14.5, by); ctx.lineTo(x - 12.5, by - 16); ctx.lineTo(x + 12.5, by - 16); ctx.lineTo(x + 14.5, by); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#3a3f45'; ctx.fillRect(x - 13, y - 126, 26, 6); ctx.fillStyle = '#f5e3a0'; ctx.fillRect(x - 9, y - 142, 18, 16); ctx.strokeRect(x - 9, y - 142, 18, 16);
      ctx.fillStyle = '#a8483a'; ctx.beginPath(); ctx.moveTo(x - 12, y - 142); ctx.lineTo(x, y - 154); ctx.lineTo(x + 12, y - 142); ctx.closePath(); ctx.fill(); ctx.stroke();
      const a = G.t * .8; ctx.fillStyle = 'rgba(255,240,180,.12)'; ctx.beginPath(); ctx.moveTo(x, y - 134); ctx.arc(x, y - 134, 220, a - .12, a + .12); ctx.closePath(); ctx.fill(); return;
    }
    case 'lamp': {
      shadow(6, 2.5, 4);
      ctx.fillStyle = '#3a3a3f'; ctx.fillRect(x - 1.5, y - 40, 3, 40); ctx.fillRect(x - 5, y - 3, 10, 3);
      ctx.fillStyle = '#2f2f34'; ctx.beginPath(); ctx.moveTo(x - 6, y - 40); ctx.lineTo(x + 6, y - 40); ctx.lineTo(x + 4, y - 52); ctx.lineTo(x - 4, y - 52); ctx.closePath(); ctx.fill();
      ell(x, y - 46, 3.5, 4, NIGHT > .3 ? '#fff2c0' : '#f5d98a'); ell(x, y - 46, 12, 12, `rgba(255,220,140,${.12 + NIGHT * .5 + Math.sin(G.t * 3 + p.ph) * .03})`); light(x, y - 40, 135, '255,205,120'); return;
    }
    case 'banner': {
      shadow(6, 2.5, 4);
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x - 1.5, y - 60, 3, 60);
      const wv = Math.sin(G.t * 2 + p.ph) * 2, col = p.zone === 5 ? ['#5a3f7a', '#a8483a', '#3f5a7a'][p.v] : ['#b8483a', '#3f6f9a', '#c8892e'][p.v];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + 1.5, y - 58); ctx.lineTo(x + 20, y - 58 + wv * .3); ctx.lineTo(x + 20 + wv, y - 30); ctx.lineTo(x + 11, y - 36); ctx.lineTo(x + 1.5 + wv * .5, y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ell(x + 10, y - 47, 3, 3, '#e0c070'); return;
    }
    case 'hedge': {
      shadow(32, 8, 6);
      const g = ctx.createLinearGradient(0, y - 22, 0, y); g.addColorStop(0, '#5f8a4a'); g.addColorStop(1, '#3a5f32');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - 32, y - 22, 64, 22, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7aa25e55'; for (let i = -24; i < 30; i += 9) { ctx.beginPath(); ctx.arc(x + i, y - 18, 4, 0, TAU); ctx.fill(); }
      return;
    }
    case 'statue': {
      castShadow(x - 12, y - 46, 24, 46, 50, .18);
      ctx.fillStyle = '#b8b2a6'; ctx.beginPath(); ctx.rect(x - 13, y - 14, 26, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cfc9bd'; ctx.beginPath(); ctx.rect(x - 9, y - 18, 18, 4); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(x, y - 18); ctx.scale(.62, .62); drawCanine(0, 0, p.f, 0, false, { body: '#9e998e', light: '#c2bdb2', body2: '#85807a', belly: '#b5b0a5', dark: '#4a4640', closed: true }); ctx.restore(); return;
    }
    case 'flowerbed': {
      ctx.fillStyle = '#6b4a30'; ctx.beginPath(); ctx.roundRect(x - 28, y - 14, 56, 14, 6); ctx.fill(); ctx.stroke();
      const cs = [['#c85a6a', '#e0a0b0'], ['#e0b84a', '#f0dc8a'], ['#8a6ac0', '#c0a8e0']][p.v];
      for (let i = 0; i < 9; i++) { const fx = x - 22 + i * 5.5, fy = y - 12 + (i % 2) * 4; ell(fx, fy, 3.2, 3.2, cs[i % 2]); }
      return;
    }
    case 'reeds': {
      ctx.strokeStyle = '#6a7a3a'; ctx.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) { const sw = Math.sin(G.t * 1.6 + p.ph + i) * 2; ctx.beginPath(); ctx.moveTo(x + i * 3, y); ctx.quadraticCurveTo(x + i * 3, y - 12, x + i * 4 + sw, y - 22 - (i % 2) * 5); ctx.stroke(); if (i % 2 === 0) { ctx.fillStyle = '#6b4a30'; ctx.beginPath(); ctx.ellipse(x + i * 4 + sw, y - 22, 2, 5, 0, 0, TAU); ctx.fill(); } }
      return;
    }
    case 'stalag': {
      const c = p.v === 0 ? '#6a6070' : '#5a5262';
      const g = ctx.createLinearGradient(x - 10, 0, x + 10, 0); g.addColorStop(0, shade(c, .25)); g.addColorStop(1, shade(c, -.2));
      ell(x + 6, y + 1, 12 * s, 4, 'rgba(0,0,0,.25)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 10 * s, y); ctx.lineTo(x - 2, y - 34 * s); ctx.lineTo(x + 1, y - 38 * s); ctx.lineTo(x + 10 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (p.v === 2) ell(x, y - 30 * s, 6, 10, `rgba(160,200,255,${.12 + Math.sin(G.t * 2 + p.ph) * .06})`);
      return;
    }
    case 'snowman': {
      shadow(14);
      ell(x, y - 10, 12, 11, '#f4f7fa'); ctx.stroke(); ell(x, y - 27, 8.5, 8, '#f4f7fa'); ctx.stroke();
      ell(x - 3, y - 29, 1.3, 1.3, '#222'); ell(x + 3, y - 29, 1.3, 1.3, '#222'); ctx.fillStyle = '#d9822e'; ctx.beginPath(); ctx.moveTo(x, y - 27); ctx.lineTo(x + 8, y - 26); ctx.lineTo(x, y - 25); ctx.fill();
      ctx.fillStyle = '#8a3a3a'; ctx.fillRect(x - 8, y - 21, 16, 3); return;
    }
    case 'vent': {
      ell(x, y - 2, 13, 5, '#2a2022'); ell(x, y - 3, 8, 3, `rgba(255,120,40,${.5 + Math.sin(G.t * 3 + p.ph) * .25})`);
      if (R() < .06) G.parts.push({ x: x + (R() - .5) * 6, y: y - 6, vx: (R() - .5) * 8, vy: -26, t: 0, life: 2.4, c: 'rgba(90,80,80,.35)', s: 7 });
      return;
    }
    case 'sign': {
      shadow(8, 3, 5);
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 2, y - 44, 4, 44);
      ctx.fillStyle = '#a07a4c'; ctx.beginPath(); ctx.moveTo(x - 26, y - 44); ctx.lineTo(x + 20, y - 44); ctx.lineTo(x + 28, y - 37); ctx.lineTo(x + 20, y - 30); ctx.lineTo(x - 26, y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 24, y - 24); ctx.lineTo(x - 20, y - 24); ctx.lineTo(x - 28, y - 17); ctx.lineTo(x - 20, y - 10); ctx.lineTo(x + 24, y - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#6b4f30'; ctx.lineWidth = 1; for (const ly of [y - 37, y - 17]) { ctx.beginPath(); ctx.moveTo(x - 18, ly); ctx.lineTo(x + 14, ly); ctx.stroke(); }
      return;
    }
    case 'bunting': {
      const { x1, y1, x2, y2 } = p, sag = 26;
      ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); ctx.stroke();
      const cols = ['#b8483a', '#e0b84a', '#3f6f9a', '#4f7f44', '#efe3cc'];
      for (let i = 1; i < 12; i++) { const t = i / 12, bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2, by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2 + sag) + t * t * y2, wv = Math.sin(G.t * 3 + i + p.ph) * 1.5; ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.moveTo(bx - 4, by); ctx.lineTo(bx + 4, by); ctx.lineTo(bx + wv, by + 9); ctx.closePath(); ctx.fill(); }
      return;
    }
  }
}
// ---------- vie ambiante : oiseaux, papillons, lucioles, météo locale
const AMB = { birds: [], flies: [], wx: [], birdT: 3 };
function updateAmbient(dt, vx0, vy0, vx1, vy1) {
  const zi = zoneAt(G.cam.x, G.cam.y), z = ZONES[zi];
  AMB.birdT -= dt;
  if (AMB.birdT <= 0 && zi !== 9) {
    AMB.birdT = 7 + R() * 9;
    const n = 3 + Math.floor(R() * 4), y = vy0 + (vy1 - vy0) * (.15 + R() * .5), dir = R() < .5 ? 1 : -1, sea = zi === 4;
    for (let i = 0; i < n; i++) AMB.birds.push({ x: (dir > 0 ? vx0 - 60 : vx1 + 60) - dir * i * 26, y: y + (i % 2) * 14 + i * 6, vx: dir * (90 + R() * 20), ph: R() * TAU, sea });
  }
  for (let i = AMB.birds.length - 1; i >= 0; i--) { const b = AMB.birds[i]; b.x += b.vx * dt; b.ph += dt * 9; if (b.x < vx0 - 200 || b.x > vx1 + 200) AMB.birds.splice(i, 1); }
  const want = ['grass', 'meadow'].includes(z.ground) && zi !== 9 ? 6 : ['forest', 'marsh', 'cave'].includes(z.ground) ? 14 : 0;
  while (AMB.flies.length < want) AMB.flies.push({ x: vx0 + R() * (vx1 - vx0), y: vy0 + R() * (vy1 - vy0), ph: R() * TAU, c: pick(['#f0e6c8', '#e8b86a', '#c8d8f0', '#e8a0a8']), glow: z.ground !== 'grass' && z.ground !== 'meadow' });
  if (AMB.flies.length > want) AMB.flies.length = want;
  for (const f of AMB.flies) { f.ph += dt; f.x += Math.cos(f.ph * 1.3) * 22 * dt + 6 * dt; f.y += Math.sin(f.ph * 1.7) * 14 * dt; if (f.x < vx0 - 40 || f.x > vx1 + 40 || f.y < vy0 - 40 || f.y > vy1 + 40) { f.x = vx0 + R() * (vx1 - vx0); f.y = vy0 + R() * (vy1 - vy0); } }
  AMB.zone = zi;
}
function drawAmbient() {
  for (const f of AMB.flies) {
    if (f.glow) { const a = .4 + Math.sin(f.ph * 3) * .3; ell(f.x, f.y, 5, 5, `rgba(220,255,160,${a * .25})`); ell(f.x, f.y, 1.6, 1.6, `rgba(240,255,190,${a})`); }
    else { const w = Math.abs(Math.sin(f.ph * 14)) * 4 + 1; ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(f.x - w / 2, f.y, w, 3, -.4, 0, TAU); ctx.ellipse(f.x + w / 2, f.y, w, 3, .4, 0, TAU); ctx.fill(); }
  }
}
function drawBirds() {
  for (const b of AMB.birds) {
    ell(b.x + 40, b.y + 120, 5, 1.6, 'rgba(25,30,15,.12)');
    const f = Math.sin(b.ph) * 4; ctx.strokeStyle = b.sea ? '#f2f2ee' : '#2f2a28'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(b.x - 7, b.y - f); ctx.quadraticCurveTo(b.x - 3, b.y - 2, b.x, b.y); ctx.quadraticCurveTo(b.x + 3, b.y - 2, b.x + 7, b.y - f); ctx.stroke();
  }
}
function drawWeather() {
  const zi = AMB.zone;
  if (zi === 10 || zi === 11) {
    const snow = zi === 10;
    while (AMB.wx.length < (snow ? 90 : 40)) AMB.wx.push({ x: R() * VW, y: R() * VH, s: 1 + R() * 2.2, v: 20 + R() * 40, ph: R() * TAU });
    for (const p of AMB.wx) {
      p.ph += .02; p.y += (snow ? 1 : -1) * p.v * .016; p.x += Math.sin(p.ph) * .4;
      if (p.y > VH + 5) p.y = -5; if (p.y < -5) p.y = VH + 5;
      ctx.fillStyle = snow ? 'rgba(255,255,255,.8)' : `rgba(255,${120 + (p.s * 30 | 0)},60,.7)`; ctx.beginPath(); ctx.arc(p.x, p.y, snow ? p.s : p.s * .6, 0, TAU); ctx.fill();
    }
  } else if (zi === 25) { // aurores boréales : grands voiles verts et roses en haut de l'écran
    if (!AMB.aur) AMB.aur = ['90,255,190', '120,220,255', '210,130,255'].map(c => { const o = document.createElement('canvas'); o.width = 4; o.height = 128; const q = o.getContext('2d'), g = q.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.22, `rgba(${c},1)`); g.addColorStop(1, `rgba(${c},0)`); q.fillStyle = g; q.fillRect(0, 0, 4, 128); return o; });
    ctx.save();
    for (let b = 0; b < 3; b++) for (let x = 0; x < VW; x += 12) {
      const y = VH * (.02 + b * .06) + Math.sin(x * .006 + G.t * .35 + b * 2) * VH * .05 + Math.sin(x * .013 - G.t * .22 + b) * VH * .025;
      ctx.globalAlpha = (.17 + NIGHT * .08) * (1 - b * .2) * (.72 + .28 * Math.sin(x * .03 + G.t * .8 + b)); ctx.drawImage(AMB.aur[b], x, y, 12, VH * .3);
    }
    ctx.restore();
  } else if (zi === 16 || zi === 20 || zi === 21) { // pétales de cerisier, feuilles d'automne
    const petal = zi !== 20, cols = zi === 21 ? ['#f0584c', '#ffd24a', '#ff9a4a'] : petal ? ['#ffc4d8', '#ffe0ec', '#f7a8c4'] : ['#d9622b', '#e8a33d', '#b8341c', '#f0cc5a'], n = Math.round(clamp(VW * VH / (zi === 21 ? 44000 : 22000), zi === 21 ? 8 : 16, 46));
    if (AMB.wxZone !== zi) AMB.wx.length = 0;
    while (AMB.wx.length < n) AMB.wx.push({ x: R() * VW, y: R() * VH, s: petal ? 2.6 + R() * 2 : 4 + R() * 2.6, v: 22 + R() * 26, ph: R() * TAU, c: (R() * cols.length) | 0 });
    for (const p of AMB.wx) {
      p.ph += .03; p.y += p.v * .016; p.x += .5 + Math.sin(p.ph) * .8;
      if (p.y > VH + 8) { p.y = -8; p.x = R() * VW; } if (p.x > VW + 8) p.x = -8;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ph * .7); ctx.scale(1, .35 + Math.abs(Math.sin(p.ph)) * .65); ctx.fillStyle = cols[p.c] || cols[0]; ctx.globalAlpha = .88;
      ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.quadraticCurveTo(p.s * .95, 0, 0, p.s); ctx.quadraticCurveTo(-p.s * .95, 0, 0, -p.s); ctx.fill(); ctx.restore();
    }
  } else if (zi === 18 || zi === 24) { // brume légère entre les bambous
    if (AMB.wxZone !== zi) AMB.wx.length = 0;
    while (AMB.wx.length < 6) AMB.wx.push({ x: R() * VW, y: VH * (.1 + AMB.wx.length * .16), s: 140 + R() * 120, v: 6 + R() * 8, ph: R() * TAU });
    for (const p of AMB.wx) {
      p.x += p.v * .016; p.ph += .004; if (p.x > VW + p.s * 2) p.x = -p.s * 2;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(2, .45); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.s); g.addColorStop(0, `rgba(235,245,230,${.17 + Math.sin(p.ph) * .05})`); g.addColorStop(1, 'rgba(235,245,230,0)'); ctx.fillStyle = g; ctx.fillRect(-p.s, -p.s, p.s * 2, p.s * 2); ctx.restore();
    }
  } else AMB.wx.length = 0;
  AMB.wxZone = zi;
}
function drawStall(b) {
  const { x, y, w, h } = b;
  if (ART.stall) { drawArt('stall', x + w / 2, y + h + 4, h + 64); return; }
  ctx.fillStyle = '#b07a3f'; for (const px of [x + 4, x + w - 10]) { ctx.beginPath(); ctx.rect(px, y - 24, 6, h + 20); ctx.fill(); ctx.stroke(); }
  const cg = ctx.createLinearGradient(0, y + h - 30, 0, y + h); cg.addColorStop(0, '#d9a066'); cg.addColorStop(1, '#a8703c');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect(x, y + h - 30, w, 30, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e9c08a'; ctx.beginPath(); ctx.rect(x - 3, y + h - 36, w + 6, 8); ctx.fill(); ctx.stroke();
  b.goods.forEach((e, i) => drawEmo(e, 18, x + 18 + i * (w - 36) / 2, y + h - 42));
  const at = y - 34, ab = y + 6, n = 6, sw = (w + 16) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = b.awn[i % 2];
    ctx.beginPath(); ctx.moveTo(x - 8 + i * sw, ab); ctx.lineTo(x - 8 + (i + 1) * sw, ab); ctx.lineTo(x + 2 + (i + 1) * (w - 4) / n, at); ctx.lineTo(x + 2 + i * (w - 4) / n, at); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 8 + (i + .5) * sw, ab, sw / 2, 0, Math.PI); ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(x - 8, ab); ctx.lineTo(x + w + 8, ab); ctx.lineTo(x + w - 2, at); ctx.lineTo(x + 2, at); ctx.closePath(); ctx.stroke();
}
function drawMill(b) {
  const { x, y, w, h } = b, cx = x + w / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#fff6e0'); g.addColorStop(1, '#d9c7a0');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 14, y + h); ctx.lineTo(x + w - 14, y + h); ctx.lineTo(x + w - 26, y - 40); ctx.lineTo(x + 26, y - 40); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = b.door; ctx.beginPath(); ctx.roundRect(cx - 11, y + h - 28, 22, 28, [8, 8, 0, 0]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#bfe6ff'; ctx.beginPath(); ctx.arc(cx, y + 18, 7, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = b.roof; ctx.beginPath(); ctx.moveTo(x + 18, y - 38); ctx.lineTo(x + w - 18, y - 38); ctx.lineTo(cx, y - 78); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(cx, y - 30); ctx.rotate(b.rot + G.t * .8);
  for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = '#f5ead0'; ctx.beginPath(); ctx.rect(4, -6, 58, 12); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(20, 6); ctx.moveTo(38, -6); ctx.lineTo(38, 6); ctx.stroke(); ctx.strokeStyle = OUT; }
  ell(0, 0, 6, 6, '#8a5a2b'); ctx.stroke(); ctx.restore();
}
function drawCastle(b) {
  const { x, y, w, h } = b;
  if (ART.castle_full) { castShadow(x - 10, y + 20, w + 20, h - 20, 120, .18); drawArtW('castle_full', x + w / 2, y + h + 14, w * 1.25); return; }
  castShadow(x - 10, y - 20, w + 20, h + 20, 170, .2);
  const stone = '#c9c4d6', stoneD = '#9d97b0';
  // donjon
  let g = ctx.createLinearGradient(0, y - 90, 0, y + h); g.addColorStop(0, '#e2deec'); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(x + 130, y - 90, 200, h); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#d8b870'; ctx.beginPath(); ctx.roundRect(x + 160 + i * 55, y - 50, 18, 26, [9, 9, 0, 0]); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#5d5a7a'; ctx.beginPath(); ctx.moveTo(x + 120, y - 88); ctx.lineTo(x + 340, y - 88); ctx.lineTo(x + 230, y - 170); ctx.closePath(); ctx.fill(); ctx.stroke();
  // muraille
  const wy = y + h - 100;
  g = ctx.createLinearGradient(0, wy, 0, y + h); g.addColorStop(0, stone); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(x, wy, w, 100); ctx.fill(); ctx.stroke();
  for (let cx = x; cx < x + w - 10; cx += 30) { ctx.beginPath(); ctx.rect(cx, wy - 16, 18, 16); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1.5;
  for (let ry = wy + 18; ry < y + h; ry += 18) for (let rx = x + ((ry / 18) % 2) * 20; rx < x + w; rx += 40) { ctx.strokeRect(rx, ry - 18, 40, 18); }
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.fillStyle = '#4a3424'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 36, y + h - 70, 72, 70, [36, 36, 0, 0]); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + w / 2 - 36 + i * 18, y + h - 66); ctx.lineTo(x + w / 2 - 36 + i * 18, y + h); ctx.stroke(); } ctx.strokeStyle = OUT;
  drawEmo('🍰', 26, x + w / 2, y + h - 86);
  // tours
  for (const tx of [x - 10, x + w - 60]) {
    g = ctx.createLinearGradient(tx, 0, tx + 70, 0); g.addColorStop(0, '#e2deec'); g.addColorStop(1, stoneD);
    ctx.fillStyle = g; ctx.beginPath(); ctx.rect(tx, y - 20, 70, h + 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8b870'; ctx.beginPath(); ctx.roundRect(tx + 27, y + 30, 16, 22, [8, 8, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7f4a44'; ctx.beginPath(); ctx.moveTo(tx - 8, y - 18); ctx.lineTo(tx + 78, y - 18); ctx.lineTo(tx + 35, y - 100); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + 35, y - 100); ctx.lineTo(tx + 35, y - 130); ctx.stroke();
    const wv = Math.sin(G.t * 5 + tx) * 4;
    ctx.fillStyle = '#d9b45a'; ctx.beginPath(); ctx.moveTo(tx + 35, y - 130); ctx.quadraticCurveTo(tx + 50, y - 126 + wv, tx + 62, y - 122); ctx.lineTo(tx + 35, y - 114); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawDen(b) {
  const { x, y, w, h } = b, cx = x + w / 2, DL = S.den;
  if (ART.den) { drawArtW('den', cx, y + h + 10, w + 72, 1, { filter: DL >= 7 ? 'sepia(.35) saturate(1.4) brightness(1.06)' : null }); return drawDenDeco(b); }
  const g = ctx.createRadialGradient(cx - 30, y - 10, 10, cx, y + 40, 150); g.addColorStop(0, '#c9b49a'); g.addColorStop(1, '#7d6a58');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 6, y + h); ctx.bezierCurveTo(x - 20, y - 20, x + 40, y - 70, cx, y - 66); ctx.bezierCurveTo(x + w - 40, y - 70, x + w + 20, y - 20, x + w + 6, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  // mousse / herbe
  ctx.fillStyle = DL >= 7 ? '#c9a84a' : '#6a8f4a';
  ctx.beginPath(); ctx.moveTo(x + 20, y - 34); ctx.bezierCurveTo(x + 50, y - 72, x + w - 50, y - 72, x + w - 20, y - 34); ctx.bezierCurveTo(x + w - 60, y - 48, x + 60, y - 48, x + 20, y - 34); ctx.fill(); ctx.stroke();
  // pierres
  ctx.fillStyle = 'rgba(255,255,255,.12)'; for (const [sx, sy, r] of [[x + 30, y + 40, 14], [x + w - 40, y + 30, 18], [x + 60, y - 10, 10], [x + w - 70, y - 20, 12]]) { ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill(); }
  // entrée
  ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.moveTo(cx - 38, y + h); ctx.lineTo(cx - 38, y + h - 40); ctx.arc(cx, y + h - 40, 38, Math.PI, 0); ctx.lineTo(cx + 38, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.moveTo(cx - 30, y + h); ctx.lineTo(cx - 30, y + h - 38); ctx.arc(cx, y + h - 38, 30, Math.PI, 0); ctx.lineTo(cx + 30, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,30,10,.5)'; ctx.lineWidth = 2; for (const dx of [-15, 0, 15]) { ctx.beginPath(); ctx.moveTo(cx + dx, y + h - 2); ctx.lineTo(cx + dx, y + h - 62 + Math.abs(dx)); ctx.stroke(); } ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ell(cx + 18, y + h - 30, 3.5, 3.5, '#ffd34a');
  drawDenDeco(b);
}
// enseigne et décorations débloquées de la tanière (communes au dessin et à l'image peinte)
function drawDenDeco(b) {
  const { x, y, w, h } = b, cx = x + w / 2, DL = S.den;
  ctx.lineWidth = 1.6; ctx.strokeStyle = OUT;
  // enseigne
  woodSign(cx - 54, y - 34, 108, 34);
  ctx.fillStyle = '#fff4dd'; ctx.font = '900 15px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(L('TANIÈRE', 'DEN'), cx, y - 22); ctx.fillStyle = '#ffd27a'; ctx.font = '900 10px sans-serif'; ctx.fillText(L(`Niveau ${DL}`, `Level ${DL}`), cx, y - 9);
  // décorations débloquées
  if (DL >= 2) { ctx.beginPath(); ctx.moveTo(x + 20, y + h); ctx.lineTo(x + 20, y + h - 50); ctx.stroke(); const fl = .8 + Math.sin(G.t * 10) * .2; ell(x + 20, y + h - 56, 8 * fl, 9 * fl, 'rgba(255,200,80,.4)'); ell(x + 20, y + h - 56, 5, 6, '#ffd34a'); ctx.stroke(); }
  if (DL >= 3) { const fx = x + w - 30; ctx.beginPath(); ctx.moveTo(fx, y - 30); ctx.lineTo(fx, y - 90); ctx.stroke(); const wv = Math.sin(G.t * 5) * 4; ctx.fillStyle = '#a8483a'; ctx.beginPath(); ctx.moveTo(fx, y - 90); ctx.quadraticCurveTo(fx + 16, y - 86 + wv, fx + 30, y - 82); ctx.lineTo(fx, y - 72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (DL >= 5) { for (const bx of [x + 8, x + w - 48]) { ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.rect(bx, y + h - 14, 40, 14); ctx.fill(); ctx.stroke(); for (let i = 0; i < 4; i++) ell(bx + 6 + i * 9, y + h - 18, 4, 4, ['#ff6b8a', '#ffd84a', '#fff', '#b98cff'][i]); } }
  if (DL >= 6) drawEmo('🍖', 22, x + 40, y + 10);
  if (DL >= 8) drawEmo('💰', 24, x + w - 44, y + 4);
  if (DL >= 10) drawEmo('👑', 34, cx, y - 82 + Math.sin(G.t * 2) * 3);
}
function drawTree(t) {
  const s = t.s, x = t.x, y = t.y, sw = Math.sin(G.t * 1.2 + t.ph) * 1.2, j = t.j || 0, v = t.v || 0;
  if (ZONES[t.zone] && ZONES[t.zone].trees) { // arbres peints des territoires nature
    const H = { poplar: 156, willow: 132, palm_big: 152, palm_small: 112, baobab: 168, acacia: 128, jungletree: 152, bananatree: 120, snowpine: 146, bamboo_big: 150, bamboo_small: 128, sakura_small: 116, birch_gold: 132 }[t.type] || 124;
    ell(x + 4, y + 2, 16 * s, 5 * s, 'rgba(25,30,15,.3)'); ell(x + 24 * s, y + 6 * s, 32 * s, 11 * s, 'rgba(25,30,15,.16)');
    if (drawArt(t.type, x, y + 3 * s, H * s * (1 + v * .06), (Math.floor(t.x) & 1) ? 1 : -1, { shadow: false, rot: sw * .01 })) return;
  }
  { // version peinte
    const gold = t.type === 'golden', leafy = !t.type || t.type === 'golden' || t.type === 'oak' || t.type === 'round';
    const k = t.type === 'palm' ? 'palm' : t.type === 'dead' ? 'deadtree' : t.type === 'pine' ? 'pine' : t.type === 'snowpine' ? 'snowpine' : (leafy && t.fruit) ? 'fruittree' : leafy ? 'oak' : null;
    const H = { palm: 112, deadtree: 88, pine: 112, snowpine: 112, fruittree: 104, oak: 112 }[k];
    if (k && ART[k]) {
      ell(x + 4, y + 2, 16 * s, 5 * s, 'rgba(25,30,15,.3)');
      if (k !== 'deadtree') ell(x + 24 * s, y + 6 * s, 30 * s, 11 * s, 'rgba(25,30,15,.16)');
      drawArt(k, x, y + 3 * s, H * s * (1 + v * .06), (Math.floor(t.x) & 1) ? 1 : -1, { shadow: false, rot: sw * .008, sx: v === 2 && leafy ? .8 : 1, filter: gold ? 'sepia(.8) saturate(2.2) hue-rotate(-12deg) brightness(1.08)' : null });
      return;
    }
  }
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(40,30,18,.75)';
  // ombre portée (canopée projetée vers le bas-droite)
  ell(x + 4, y + 2, 12 * s, 4 * s, 'rgba(25,30,15,.3)');
  if (t.type !== 'dead') ell(x + 26 * s, y + 6 * s, 30 * s, 12 * s, 'rgba(25,30,15,.18)');
  const trunk = (h, w = 11) => { const g = ctx.createLinearGradient(x - w * s / 2, 0, x + w * s / 2, 0); g.addColorStop(0, '#7a5a3c'); g.addColorStop(1, '#4f3826'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w * .6 * s, y); ctx.lineTo(x - w * .4 * s, y - h * s); ctx.lineTo(x + w * .4 * s, y - h * s); ctx.lineTo(x + w * .6 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  const blob = (cx, cy, r, c1, c2) => { const g = ctx.createRadialGradient(cx - r * .45, cy - r * .5, r * .1, cx, cy, r * 1.05); g.addColorStop(0, c1); g.addColorStop(.7, c2); g.addColorStop(1, shade(c2, -.18)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); };
  if (t.type === 'palm') {
    ctx.fillStyle = '#9a7a52'; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.quadraticCurveTo(x - 4, y - 50 * s, x + 10 * s + sw, y - 92 * s); ctx.lineTo(x + 17 * s + sw, y - 90 * s); ctx.quadraticCurveTo(x + 6, y - 50 * s, x + 5, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7a5e3e88'; for (let k = 1; k < 7; k++) { const yy = y - k * 13 * s; ctx.beginPath(); ctx.moveTo(x - 4 + k * 1.6 * s, yy); ctx.lineTo(x + 5 + k * 1.6 * s, yy - 2); ctx.stroke(); }
    const tx = x + 14 * s + sw, ty = y - 92 * s;
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3 + j; ctx.fillStyle = shade(i % 2 ? '#4f7a3a' : '#5f8a44', j); ctx.strokeStyle = 'rgba(40,50,20,.6)'; ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * 22 * s, ty + Math.sin(a) * 9 * s + 4, 26 * s, 6.5 * s, a, 0, TAU); ctx.fill(); ctx.stroke(); }
    ell(tx - 4, ty + 6, 4.5, 4.5, '#6b4a2b'); ell(tx + 5, ty + 7, 4.5, 4.5, '#6b4a2b');
    return;
  }
  if (t.type === 'dead') {
    ctx.strokeStyle = '#2a2020'; ctx.lineCap = 'round';
    ctx.lineWidth = 8 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sw, y - 70 * s); ctx.stroke();
    ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(x, y - 30 * s); ctx.lineTo(x - (20 + v * 4) * s, y - 56 * s); ctx.moveTo(x + sw * .6, y - 48 * s); ctx.lineTo(x + (22 - v * 3) * s, y - 72 * s); ctx.moveTo(x - 12 * s, y - 48 * s); ctx.lineTo(x - 26 * s, y - 46 * s); ctx.stroke();
    ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(x + 14 * s, y - 62 * s); ctx.lineTo(x + 22 * s, y - 58 * s); ctx.stroke(); ctx.lineCap = 'butt';
    return;
  }
  if (t.type === 'shroom') {
    ctx.fillStyle = '#d8cfbf'; ctx.beginPath(); ctx.roundRect(x - 7 * s, y - 48 * s, 14 * s, 50 * s, 5); ctx.fill(); ctx.stroke();
    const cap = [ '#8a5aa8', '#4f7aa0', '#a85a6a'][v];
    const g = ctx.createRadialGradient(x - 14 * s, y - 68 * s, 2, x, y - 54 * s, 44 * s); g.addColorStop(0, shade(cap, .35)); g.addColorStop(1, shade(cap, -.1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 50 * s, (36 + v * 4) * s, 24 * s, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [dx, dy, r] of [[-16, -60, 4.5], [8, -66, 5], [20, -56, 3.5]]) ell(x + dx * s, y + dy * s, r * s, r * s, 'rgba(240,235,250,.7)');
    ell(x, y - 54 * s, 44 * s, 28 * s, `rgba(190,170,255,${.07 + Math.sin(G.t * 2 + t.ph) * .03})`);
    return;
  }
  if (t.type === 'pine' || t.type === 'snowpine') {
    trunk(26, 9);
    const tiers = 3 + (v === 2 ? 1 : 0), base = t.zone === 3 ? '#2d5232' : '#355e3a';
    for (let i = 0; i < tiers; i++) {
      const by = y - 18 * s - i * (78 / tiers) * s, hw = (34 - i * (22 / tiers) * 1.4) * s * (v === 1 ? .9 : 1);
      const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0); g.addColorStop(0, shade(base, .18 + j)); g.addColorStop(.6, shade(base, j)); g.addColorStop(1, shade(base, -.25 + j));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - hw, by); ctx.quadraticCurveTo(x - hw * .3, by - 10 * s, x + sw, by - 46 * s); ctx.quadraticCurveTo(x + hw * .3, by - 10 * s, x + hw, by); ctx.quadraticCurveTo(x, by + 6 * s, x - hw, by); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (t.type === 'snowpine') { ctx.fillStyle = '#f4f8fb'; ctx.beginPath(); ctx.moveTo(x + sw - hw * .5, by - 22 * s); ctx.quadraticCurveTo(x + sw, by - 50 * s, x + sw + hw * .4, by - 24 * s); ctx.quadraticCurveTo(x + sw, by - 18 * s, x + sw - hw * .5, by - 22 * s); ctx.fill(); }
    }
    return;
  }
  if (t.type === 'willow') {
    trunk(36, 12);
    blob(x + sw, y - 62 * s, 40 * s, shade('#8aa860', j), shade('#4a6a34', j));
    ctx.strokeStyle = shade('#5a7a3e', j) + 'cc'; ctx.lineWidth = 2;
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * 9 * s + sw, y - 46 * s); ctx.quadraticCurveTo(x + i * 10 * s + sw * 2, y - 28 * s, x + i * 10 * s + sw * 3, y - 10 * s - Math.abs(i) * 3 * s); ctx.stroke(); }
    return;
  }
  // feuillus : 3 silhouettes (rond, chêne, peuplier)
  const gold = t.type === 'golden';
  const c1 = shade(gold ? '#e0c070' : '#9cbf6a', j), c2 = shade(gold ? '#b58a3a' : '#4f7d3a', j);
  if (v === 2 && !gold) {
    trunk(30, 9);
    for (const [dx, dy, r] of [[0, -48, 20], [-6, -70, 18], [5, -90, 15], [0, -106, 10]]) blob(x + dx * s + sw * (-dy / 100), y + dy * s, r * s, c1, c2);
  } else {
    trunk(34, 12);
    const lobes = v === 1 ? [[-26, -48, 20], [24, -50, 21], [-12, -72, 24], [14, -74, 23], [0, -56, 26]] : [[-18, -48, 22], [20, -50, 23], [sw, -68, 30]];
    ell(x + 4 * s, y - 40 * s, 34 * s, 12 * s, 'rgba(20,30,10,.25)');
    for (const [dx, dy, r] of lobes) blob(x + dx * s + sw * .5, y + dy * s, r * s, c1, c2);
  }
  if (t.fruit) for (const [dx, dy] of [[-14, -58], [12, -66], [20, -44], [-22, -42]]) ell(x + dx * s + sw * .5, y + dy * s, 2.6, 2.6, gold ? '#b8483a' : '#c0483a');
}
function drawBush(b) {
  const x = b.x, y = b.y, r = b.r, inside = P.hidden && dist(b.x, b.y, P.x, P.y) < b.r;
  const wob = inside ? Math.sin(G.t * 14) * 2 : 0, j = ((b.x * 13 + b.y * 7) % 20 - 10) / 100;
  const bk = b.berry ? 'berrybush' : 'bush';
  if (ART[bk]) {
    ell(x + 8, y + 3, r * 1.05, r * .36, 'rgba(25,30,15,.25)');
    drawArt(bk, x, y + 4, r * 1.75, (Math.floor(b.x) & 1) ? 1 : -1, { shadow: false, rot: wob * .02, alpha: inside ? .8 : 1 });
    if (inside) { ell(x - 6, y - 26, 3, 3.5, '#fff'); ell(x + 6, y - 26, 3, 3.5, '#fff'); ell(x - 5, y - 26, 1.5, 1.8, '#000'); ell(x + 7, y - 26, 1.5, 1.8, '#000'); }
    return;
  }
  ell(x + 8, y + 3, r * 1.05, r * .36, 'rgba(25,30,15,.25)');
  for (const [dx, dy, rr] of [[-r * .5, -r * .3, r * .6], [r * .5, -r * .28, r * .58], [wob, -r * .6, r * .7]]) {
    const g = ctx.createRadialGradient(x + dx - rr * .45, y + dy - rr * .5, 2, x + dx, y + dy, rr * 1.05); g.addColorStop(0, shade('#86ad5e', j)); g.addColorStop(.7, shade('#47703a', j)); g.addColorStop(1, shade('#2f5228', j));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, TAU); ctx.fill();
  }
  if (b.berry) for (const [dx, dy] of [[-10, -20], [8, -30], [14, -12]]) ell(x + dx, y + dy, 2.4, 2.4, '#a8383a');
  if (inside) { ell(x - 6, y - 26, 3, 3.5, '#fff'); ell(x + 6, y - 26, 3, 3.5, '#fff'); ell(x - 5, y - 26, 1.5, 1.8, '#000'); ell(x + 7, y - 26, 1.5, 1.8, '#000'); }
}
function drawItem(it) {
  const bob = Math.sin(G.t * 3 + it.ph) * 3, dy = it.drop * 220;
  if (it.k === 'scroll') { ctx.globalAlpha = .4 + Math.sin(G.t * 4) * .2; ell(it.x, it.y, 26, 10, '#b05cff'); ctx.globalAlpha = 1; drawEmo('📜', 28, it.x, it.y - 14 + bob); if (R() < .15) G.parts.push({ x: it.x + (R() - .5) * 24, y: it.y - 10, vx: 0, vy: -40, t: 0, life: .8, c: '#d9b8ff', s: 3 }); return; }
  if (it.k === 'coin' && it.rain) {
    const sz = it.big ? 32 : 21, sh = 1 - Math.min(1, dy / 300);
    ell(it.x, it.y + 2, (it.big ? 15 : 10) * (.4 + sh * .6), 4, `rgba(0,0,0,${.12 + sh * .14})`);
    if (dy > 0) { const g = ctx.createLinearGradient(0, it.y - dy - 90, 0, it.y - dy); g.addColorStop(0, 'rgba(255,215,90,0)'); g.addColorStop(1, 'rgba(255,225,120,.75)'); ctx.fillStyle = g; ctx.fillRect(it.x - (it.big ? 4 : 2), it.y - dy - 90, it.big ? 8 : 4, 80); }
    else { ctx.globalAlpha = .3 + Math.sin(G.t * 6 + it.ph) * .2; ell(it.x, it.y, it.big ? 26 : 16, it.big ? 9 : 6, '#ffd34a'); ctx.globalAlpha = 1; }
    if (it.big) { ctx.globalAlpha = .45 + Math.sin(G.t * 8) * .2; const g = ctx.createRadialGradient(it.x, it.y - 16 - dy, 2, it.x, it.y - 16 - dy, 34); g.addColorStop(0, 'rgba(255,240,170,.9)'); g.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(it.x, it.y - 16 - dy, 34, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(it.x, it.y - 12 + bob - dy); ctx.scale(Math.abs(Math.cos(G.t * 5 + it.ph)) * .7 + .3, 1); drawEmo(it.big ? '💰' : '🪙', sz, 0, 0); ctx.restore();
    return;
  }
  if (it.k === 'coin' || it.k === 'wood' || it.k === 'stone') {
    ell(it.x, it.y + 2, 10, 4, 'rgba(0,0,0,.22)');
    drawEmo(RES[it.k].e, it.k === 'coin' ? 20 : 24, it.x, it.y - 12 + bob - dy);
    return;
  }
  const d = ITEMS[it.k] || ING[it.k], rc = RARITY[d.r].c;
  if (ING[it.k]) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(it.x, it.y - 13 + bob, 15, 0, TAU); ctx.fill(); }
  if (d.r >= 1) { ctx.globalAlpha = .35 + Math.sin(G.t * 4 + it.ph) * .15; ell(it.x, it.y, 20 + d.r * 3, 8 + d.r, rc); ctx.globalAlpha = 1; }
  else ell(it.x, it.y + 2, 11, 4, 'rgba(0,0,0,.22)');
  if (d.r === 3 || (P.flairT > 0 && d.r >= 2)) {
    const g = ctx.createLinearGradient(0, it.y - 160, 0, it.y); g.addColorStop(0, 'rgba(255,210,80,0)'); g.addColorStop(1, 'rgba(255,210,80,.45)');
    ctx.fillStyle = g; ctx.fillRect(it.x - 10, it.y - 160, 20, 160);
    if (R() < .1) G.parts.push({ x: it.x + (R() - .5) * 20, y: it.y - 10, vx: 0, vy: -40, t: 0, life: .8, c: '#ffe27a', s: 3 });
  }
  drawEmo(d.e, 24 + d.r * 2, it.x, it.y - 13 + bob);
}
function drawDeal(d) {
  const p = d.t / d.max, pulse = 1 + Math.sin(G.t * 8) * .06;
  const g = ctx.createLinearGradient(0, d.y - 260, 0, d.y); g.addColorStop(0, 'rgba(255,230,90,0)'); g.addColorStop(1, 'rgba(255,230,90,.55)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(d.x - 18, d.y); ctx.lineTo(d.x - 40, d.y - 260); ctx.lineTo(d.x + 40, d.y - 260); ctx.lineTo(d.x + 18, d.y); ctx.fill();
  ell(d.x, d.y, 34, 12, 'rgba(255,200,40,.45)');
  ctx.save(); ctx.translate(d.x, d.y - 22); ctx.scale(pulse, pulse);
  drawEmo('🎁', 40, 0, 0);
  ctx.restore();
  ctx.fillStyle = '#e8352a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(d.x - 36, d.y - 76, 72, 24, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 14px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(L('PROMO -50%', 'DEAL -50%'), d.x, d.y - 63.5);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(d.x, d.y - 22, 30, 0, TAU); ctx.stroke();
  ctx.strokeStyle = p > .35 ? '#ffd34a' : '#ff5a4a'; ctx.beginPath(); ctx.arc(d.x, d.y - 22, 30, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke();
}
function drawGuard(g) {
  const det = DOG_DET * (1 - .2 * NIGHT) * (1 - stealth()) * (EV.sleep ? .75 : 1) * g.det;
  const dP = dist(g.x, g.y, P.x, P.y);
  if ((g.state === 'patrol' || g.state === 'search') && dP < det * 1.7) {
    ctx.fillStyle = g.state === 'search' ? 'rgba(255,180,60,.12)' : 'rgba(255,80,60,.08)';
    ctx.strokeStyle = g.state === 'search' ? 'rgba(255,170,50,.45)' : 'rgba(255,80,60,.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(g.x, g.y - 8, det, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  }
  const sleepy = g.state === 'eat' || (EV.sleep && g.state === 'patrol' && Math.sin(g.t * .4) > .7);
  drawCanine(g.x, g.y, g.face, g.t, g.moving, Object.assign({}, DOG, { spr: 'dog', closed: sleepy, tongue: g.state === 'chase' }));
  const ix = g.x, iy = g.y - 74 + Math.sin(G.t * 6) * 2;
  if (g.state === 'chase') bubble(ix, iy, '!', '#e8352a');
  else if (g.state === 'search') bubble(ix, iy, '?', '#f5a623');
  else if (g.state === 'eat') drawEmo('😋', 20, ix, iy);
  else if (g.state === 'lure') drawEmo('🌭', 18, ix, iy);
  else if (g.state === 'gloat') drawEmo('😎', 20, ix, iy);
  else if (sleepy) { ctx.fillStyle = '#fff'; ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('z', ix + 8, iy); ctx.fillText('Z', ix + 16, iy - 10); }
}
function bubble(x, y, t, c) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c; ctx.font = '900 18px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y + 1);
}
function drawRival(r) {
  const bob = r.moving ? Math.abs(Math.sin(r.t * 10)) * 4 : Math.sin(r.t * 2) * 1;
  ell(r.x, r.y + 2, 16, 6, 'rgba(0,0,0,.22)');
  const ra = EMOJI_ART[r.e] && ART[EMOJI_ART[r.e]];
  if (ra) drawWalkArt(EMOJI_ART[r.e], r.x, r.y + 2, 40, r.face, r.t, r.moving, { sprint: r.target });
  else drawEmo(r.e, 34, r.x, r.y - 18 - bob, r.face > 0);
  if (r.target && G.deal) {
    if (r.delay > 0) drawEmo('👀', 16, r.x + 14, r.y - 44);
    else { drawEmo('💨', 16, r.x - r.face * 22, r.y - 10); bubble(r.x, r.y - 50, '$', '#3fae35'); }
  }
}
function drawPlayer() {
  const a = P.shadowT > 0 ? .35 : P.hidden ? .55 : (P.invT > 0 && P.stunT <= 0 && Math.floor(G.t * 12) % 2) ? .5 : 1;
  if (P.shadowT > 0) { ell(P.x, P.y - 22, 34, 34, 'rgba(150,100,255,.18)'); }
  const WP = skinPal();
  if (P.dashT > 0) { ctx.globalAlpha = .3; drawCanine(P.x - P.dashX * 26, P.y - P.dashY * 26, P.face, G.t, true, Object.assign({}, WP, { spr: 'wolf', filter: SKIN_FILTER[S.skin], hat: S.costume === 'none' ? null : S.costume })); ctx.globalAlpha = 1; }
  drawCanine(P.x, P.y, P.face, G.t, P.moving, Object.assign({}, WP, { spr: 'wolf', filter: S.skin === 'rainbow' ? `sepia(.8) saturate(3) hue-rotate(${(G.t * 70) % 360}deg)` : SKIN_FILTER[S.skin], alpha: a, sprint: P.sprint, hat: S.costume === 'none' ? null : S.costume, bag: S.bag.length / bagCap(), closed: P.stunT > 0 }));
  if (P.stunT > 0) for (let i = 0; i < 3; i++) { const an = G.t * 6 + i * TAU / 3; drawEmo('⭐', 12, P.x + Math.cos(an) * 18, P.y - 74 + Math.sin(an) * 5); }
}
function drawGround(vx0, vy0, vx1, vy1) {
  ZONES.forEach(z => { if (z.x > vx1 || z.x + z.w < vx0 || z.y > vy1 || z.y + z.h < vy0) return; ctx.fillStyle = zonePat(z); ctx.fillRect(z.x, z.y, z.w, z.h); });
  if (MACRO) {
    const k = 10, mx = X_MIN / k, sx = clamp(vx0 / k - mx, 0, MACRO.width), my = Y_MIN / k, sy = clamp(vy0 / k - my, 0, MACRO.height), sw = clamp((vx1 - vx0) / k, 1, MACRO.width - sx), sh = clamp((vy1 - vy0) / k, 1, MACRO.height - sy);
    if (sw > 1 && sh > 1) ctx.drawImage(MACRO, sx, sy, sw, sh, (sx + mx) * k, (sy + my) * k, sw * k, sh * k);
  }
  drawHills(vx0, vy0, vx1, vy1);
  // champs
  for (const f of fields) {
    if (f.x > vx1 || f.x + f.w < vx0 || f.y > vy1 || f.y + f.h < vy0) continue;
    ctx.fillStyle = '#7d5a3a'; ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, 6); ctx.fill();
    const cc = shade(f.crop.length === 7 ? f.crop : '#8bbf5a', -.28);
    for (let yy = f.y + 12; yy < f.y + f.h - 6; yy += 14) {
      ctx.strokeStyle = 'rgba(50,30,15,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x + 8, yy + 5); ctx.lineTo(f.x + f.w - 8, yy + 5); ctx.stroke();
      ctx.strokeStyle = cc; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f.x + 12, yy); ctx.lineTo(f.x + f.w - 12, yy); ctx.stroke();
      ctx.strokeStyle = shade(cc, .25) + 'aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x + 12, yy - 2); ctx.lineTo(f.x + f.w - 12, yy - 2); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  // eau
  if (WATER.x < vx1) {
    const g = ctx.createLinearGradient(WATER.x, 0, WATER.x + WATER.w, 0); g.addColorStop(0, '#5a9aa8'); g.addColorStop(.3, '#3f7f94'); g.addColorStop(1, '#2a5a74');
    ctx.fillStyle = '#d8c79a'; ctx.fillRect(WATER.x - 18, WATER.y, 24, WATER.h);
    const wp = waterPattern();
    if (wp) { ctx.save(); ctx.beginPath(); ctx.rect(WATER.x, WATER.y, WATER.w, WATER.h); ctx.clip(); ctx.translate(WATER.x, WATER.y); ctx.scale(1.4, 1.4); ctx.fillStyle = wp; ctx.fillRect(0, 0, WATER.w / 1.4 + 2, WATER.h / 1.4 + 2); ctx.restore(); ctx.globalAlpha = .35; ctx.fillStyle = g; ctx.fillRect(WATER.x, WATER.y, WATER.w, WATER.h); ctx.globalAlpha = 1; }
    else ctx.fillStyle = g, ctx.fillRect(WATER.x, WATER.y, WATER.w, WATER.h);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(WATER.x, WATER.y, 6, WATER.h);
    ctx.strokeStyle = 'rgba(220,240,245,.28)'; ctx.lineWidth = 1.6;
    if (!wp) for (let yy = WATER.y + 20; yy < WATER.y + WATER.h; yy += 46) for (let xx = WATER.x + 20; xx < WATER.x + WATER.w; xx += 80) {
      const o = Math.sin(G.t * 2 + yy * .05 + xx) * 8; ctx.beginPath(); ctx.arc(xx + o, yy, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
    if (ART.sailboat) [[3400, 1050], [3470, 1500], [3360, 1290], [3500, 1720]].forEach(([bx, by], i) => {
      const bb = Math.sin(G.t * 1.5 + bx) * 3, k = i % 2 ? 'rowboat' : 'sailboat';
      ell(bx, by + 28 + bb, 58, 10, 'rgba(10,30,40,.28)');
      ctx.strokeStyle = 'rgba(230,245,250,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx, by + 28 + bb, 64 + Math.sin(G.t * 2 + i) * 4, 12, 0, 0, Math.PI); ctx.stroke();
      drawArtW(k, bx, by + 34 + bb, k === 'sailboat' ? 120 : 104, i > 1 ? -1 : 1, { rot: Math.sin(G.t * 1.2 + i) * .03 });
    });
    else for (const [bx, by] of [[3400, 1050], [3470, 1500], [3360, 1290], [3500, 1720]]) {
      const bb = Math.sin(G.t * 1.5 + bx) * 3;
      ell(bx + 8, by + 30 + bb, 52, 8, 'rgba(10,30,40,.3)');
      ctx.fillStyle = '#7d5634'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(bx - 50, by + bb); ctx.lineTo(bx + 50, by + bb); ctx.lineTo(bx + 34, by + 26 + bb); ctx.lineTo(bx - 34, by + 26 + bb); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8483a'; ctx.fillRect(bx - 46, by + 4 + bb, 92, 4);
      ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx, by + bb); ctx.lineTo(bx, by - 70 + bb); ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUT;
      ctx.fillStyle = '#ece4d2'; ctx.beginPath(); ctx.moveTo(bx + 3, by - 66 + bb); ctx.quadraticCurveTo(bx + 30, by - 36 + bb, bx + 40, by - 10 + bb); ctx.lineTo(bx + 3, by - 10 + bb); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    drawDocks();
  }
  // relief peint (sous les routes et tout le reste)
  for (const o of relief) if (ART[o.k] && o.x > vx0 - o.w && o.x < vx1 + o.w && o.y > vy0 - o.w && o.y < vy1 + o.w) drawArtW(o.k, o.x, o.y + o.w * .25, o.w, o.f);
  // routes
  ctx.lineCap = 'round';
  const rp = roadPattern();
  for (const [wdt, col] of rp ? [[90, 'rgba(70,50,25,.30)'], [80, '#9c835e'], [72, rp]] : [[86, 'rgba(90,70,40,.35)'], [76, '#a8916a'], [62, '#bba57c']]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.beginPath();
    for (const r of ROADS) { ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); }
    ctx.stroke();
  }
  ctx.strokeStyle = rp ? 'rgba(0,0,0,0)' : 'rgba(80,60,35,.22)'; ctx.lineWidth = 5;
  ctx.beginPath(); for (const r of ROADS) { const hz = r.y1 === r.y2; for (const o of [-14, 14]) { ctx.moveTo(r.x1 + (hz ? 0 : o), r.y1 + (hz ? o : 0)); ctx.lineTo(r.x2 + (hz ? 0 : o), r.y2 + (hz ? o : 0)); } } ctx.stroke();
  ctx.lineCap = 'butt';
  // décor
  for (const d of decor) {
    if (d.x < vx0 - 20 || d.x > vx1 + 20 || d.y < vy0 - 20 || d.y > vy1 + 20) continue;
    if (d.type === 'flower') {
      for (let i = 0; i < d.n; i++) { const fx = d.x + Math.cos(i * 2.4) * 7 * d.s, fy = d.y + Math.sin(i * 2.4) * 4 * d.s; ctx.strokeStyle = '#4f7a3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(fx, fy + 4); ctx.lineTo(fx, fy); ctx.stroke(); ell(fx, fy, 2.2 * d.s, 2.2 * d.s, d.c); ell(fx, fy, .8, .8, '#f0d070'); }
    }
    else if (d.type === 'rock') { ell(d.x + 3, d.y + 2, 9 * d.s, 3 * d.s, 'rgba(25,30,15,.2)'); const g = ctx.createRadialGradient(d.x - 3, d.y - 3, 1, d.x, d.y, 10 * d.s); g.addColorStop(0, '#b4b2a8'); g.addColorStop(1, '#7c7a72'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.x, d.y, 8 * d.s, 5.5 * d.s, .3, 0, TAU); ctx.fill(); }
    else if (d.type === 'pebbles') { for (let i = 0; i < 4; i++) ell(d.x + i * 5 - 8, d.y + (i % 2) * 3, 2.4, 1.8, i % 2 ? '#8c8a80' : '#a7a49a'); }
    else { ctx.strokeStyle = '#4f7a3a'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(d.x + i * 2, d.y); ctx.lineTo(d.x + i * 3.5, d.y - 8 - (i % 2 ? 3 : 0) * d.s); } ctx.stroke(); }
  }
  drawPools(vx0, vy0, vx1, vy1);
  drawFields(vx0, vy0, vx1, vy1);
  drawBergGround(vx0, vy0, vx1, vy1);
  drawOrchard(vx0, vy0, vx1, vy1);
  drawDecos(vx0, vy0, vx1, vy1);
  // zone de dépôt
  const pulse = Math.sin(G.t * 3) * 6;
  ctx.fillStyle = 'rgba(240,210,130,.10)'; ctx.beginPath(); ctx.arc(DEPOSIT.x, DEPOSIT.y, DEPOSIT.r + pulse * .3, 0, TAU); ctx.fill();
  if (ART.crate) { // cercle de galets, caisse et panneau en bois
    for (let a = 0; a < TAU; a += TAU / 26) { const k = (Math.sin(a * 7) + 1) / 2; ell(DEPOSIT.x + Math.cos(a) * DEPOSIT.r, DEPOSIT.y + Math.sin(a) * DEPOSIT.r * .92, 5 + k * 2, 3.4, k > .5 ? '#b8ad98' : '#9c917e'); }
    ctx.strokeStyle = `rgba(255,214,110,${.35 + Math.sin(G.t * 3) * .2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(DEPOSIT.x, DEPOSIT.y, DEPOSIT.r - 9, 0, TAU); ctx.stroke();
    drawArt('crate', DEPOSIT.x + DEPOSIT.r * .58, DEPOSIT.y - DEPOSIT.r * .35, 34);
    woodSign(DEPOSIT.x - 46, DEPOSIT.y + 38, 92, 24);
    ctx.fillStyle = '#fff4dd'; ctx.font = '800 12px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(L('DÉPÔT', 'DROP-OFF'), DEPOSIT.x, DEPOSIT.y + 50);
  } else {
  ctx.strokeStyle = 'rgba(232,190,100,.7)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 9]); ctx.lineDashOffset = -G.t * 14;
  ctx.beginPath(); ctx.arc(DEPOSIT.x, DEPOSIT.y, DEPOSIT.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.fillStyle = 'rgba(60,40,20,.65)'; ctx.font = '700 13px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(L('DÉPÔT', 'DROP-OFF'), DEPOSIT.x, DEPOSIT.y + 50);
  }
  for (const r of RELAYS) {
    if (r.x < vx0 - 150 || r.x > vx1 + 150 || r.y < vy0 - 150 || r.y > vy1 + 150) continue;
    ctx.fillStyle = 'rgba(240,210,130,.10)'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r + pulse * .3, 0, TAU); ctx.fill();
    if (ART.relay_post && ART.relay_well) {
      drawArtW('relay_well', r.x, r.y + r.r * .62, r.r * 1.75, 1);
      ctx.strokeStyle = `rgba(255,214,110,${.35 + Math.sin(G.t * 3) * .2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * .8, r.r * .62, 0, 0, TAU); ctx.stroke();
      drawArtW('relay_post', r.x - r.r * .95, r.y - r.r * .1, 96, 1);
      if (ART.relay_cart) drawArtW('relay_cart', r.x + r.r * 1.05, r.y - r.r * .05, 92, -1);
      if (ART.relay_sign) drawArtW('relay_sign', r.x + r.r * .95, r.y + r.r * .9, 34, 1);
      woodSign(r.x - 60, r.y + r.r * .7 + 4, 120, 36);
      ctx.fillStyle = '#fff4dd'; ctx.font = '800 13px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(L('RELAIS', 'RELAY'), r.x, r.y + r.r * .7 + 15); ctx.font = '600 10px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillStyle = '#ffe3a3'; ctx.fillText(r.n, r.x, r.y + r.r * .7 + 29);
      continue;
    }
    ctx.strokeStyle = 'rgba(232,190,100,.7)'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 9]); ctx.lineDashOffset = -G.t * 14; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    // petit terrier
    const g2 = ctx.createRadialGradient(r.x - 12, r.y - 70, 4, r.x, r.y - 50, 50); g2.addColorStop(0, '#c9b49a'); g2.addColorStop(1, '#7d6a58');
    ctx.fillStyle = g2; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(r.x - 46, r.y - 30); ctx.bezierCurveTo(r.x - 46, r.y - 96, r.x + 46, r.y - 96, r.x + 46, r.y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.moveTo(r.x - 16, r.y - 30); ctx.lineTo(r.x - 16, r.y - 44); ctx.arc(r.x, r.y - 44, 16, Math.PI, 0); ctx.lineTo(r.x + 16, r.y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r.x + 34, r.y - 50); ctx.lineTo(r.x + 34, r.y - 104); ctx.stroke();
    ctx.fillStyle = '#a8483a'; ctx.beginPath(); ctx.moveTo(r.x + 34, r.y - 104); ctx.quadraticCurveTo(r.x + 48, r.y - 100 + Math.sin(G.t * 5) * 3, r.x + 60, r.y - 96); ctx.lineTo(r.x + 34, r.y - 88); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(60,40,20,.7)'; ctx.font = '700 13px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(L('RELAIS', 'RELAY'), r.x, r.y + 30); ctx.font = '600 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillText(r.n, r.x, r.y + 46);
  }
}
function drawFog(vx0, vy0, vx1, vy1) {
  ZONES.forEach((z, i) => {
    if (unlocked(i) || z.x > vx1 || z.x + z.w < vx0 || z.y > vy1 || z.y + z.h < vy0) return;
    ctx.fillStyle = 'rgba(28,32,40,.42)'; ctx.fillRect(z.x, z.y, z.w, z.h);
    // bord adouci : léger dégradé vers l'intérieur
    const e = 70;
    for (const [gx0, gy0, gx1, gy1, rx, ry, rw, rh] of [[z.x, 0, z.x + e, 0, z.x, z.y, e, z.h], [z.x + z.w, 0, z.x + z.w - e, 0, z.x + z.w - e, z.y, e, z.h], [0, z.y, 0, z.y + e, z.x, z.y, z.w, e], [0, z.y + z.h, 0, z.y + z.h - e, z.x, z.y + z.h - e, z.w, e]]) {
      const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1); g.addColorStop(0, 'rgba(28,32,40,.18)'); g.addColorStop(1, 'rgba(28,32,40,0)'); ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
    }
    // palissade
    ctx.strokeStyle = 'rgba(90,64,40,.75)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.strokeRect(z.x + 2, z.y + 2, z.w - 4, z.h - 4); ctx.setLineDash([]);
    const cx = clamp((vx0 + vx1) / 2, z.x + 200, z.x + z.w - 200), cy = clamp((vy0 + vy1) / 2, z.y + 90, z.y + z.h - 90);
    ctx.font = '700 22px system-ui,"Segoe UI",Roboto,sans-serif'; const t1 = `${z.ico} ${z.n}`, w1 = ctx.measureText(t1).width;
    const bw = Math.max(w1, 200) + 48;
    ctx.fillStyle = 'rgba(24,22,20,.78)'; ctx.strokeStyle = 'rgba(232,200,130,.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(cx - bw / 2, cy - 34, bw, 68, 14); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f3ead8'; ctx.fillText(t1, cx, cy - 10);
    ctx.font = '600 14px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillStyle = '#e8c882'; ctx.fillText(L(`🔒 Tanière niveau ${z.lvl}`, `🔒 Den level ${z.lvl}`), cx, cy + 16);
  });
}
function camLeft() { return G.cam.x - VW / 2 / SCALE; }
function camTop() { return G.cam.y - VH / 2 / SCALE; }
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#2e4a2c'; ctx.fillRect(0, 0, VW, VH);
  const sx = G.shake > 0 ? (R() - .5) * G.shake : 0, sy = G.shake > 0 ? (R() - .5) * G.shake : 0;
  const vx0 = camLeft(), vy0 = camTop(), vx1 = vx0 + VW / SCALE, vy1 = vy0 + VH / SCALE;
  ctx.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, (-vx0 * SCALE + sx) * DPR, (-vy0 * SCALE + sy) * DPR);
  NIGHT = nightAmt(); G.lights = G.lights || []; G.lights.length = 0;
  light(P.x, P.y - 10, 150);
  drawGround(vx0, vy0, vx1, vy1);
  const list = [], pad = 200;
  const inV = (x, y) => x > vx0 - pad && x < vx1 + pad && y > vy0 - 60 && y < vy1 + pad;
  for (const b of rects) if (b.kind !== 'water' && b.kind !== 'pool' && b.x < vx1 + pad && b.x + b.w > vx0 - pad && b.y < vy1 + pad && b.y + b.h > vy0 - 60) list.push([b.y + b.h, 0, b]);
  for (const t of trees) if (inV(t.x, t.y)) list.push([t.y, 1, t]);
  for (const b of bushes) if (inV(b.x, b.y)) list.push([b.y, 2, b]);
  for (const it of G.items) if (inV(it.x, it.y)) list.push([it.y, 3, it]);
  for (const g of guards) if (unlocked(g.zone) && inV(g.x, g.y)) list.push([g.y, 4, g]);
  for (const r of rivals) if (unlocked(r.zone) && inV(r.x, r.y)) list.push([r.y, 5, r]);
  if (G.deal && inV(G.deal.x, G.deal.y)) list.push([G.deal.y, 6, G.deal]);
  if (G.lure) list.push([G.lure.y, 7, G.lure]);
  if (G.chest && inV(G.chest.x, G.chest.y)) list.push([G.chest.y, 9, G.chest]);
  if (inV(MERCHANT.x, MERCHANT.y)) list.push([MERCHANT.y, 10, MERCHANT]);
  if (BERG.x < vx1 + pad && BERG.x + BERG.w > vx0 - pad && BERG.y < vy1 + pad && BERG.y + BERG.h > vy0 - 60) for (const o of bergObjs()) list.push([o.y, 14, o]);
  for (let i = 0; i < pupCount(); i++) if (inV(PUPS[i].x, PUPS[i].y)) list.push([PUPS[i].y, 14, { k: 'pup', x: PUPS[i].x, y: PUPS[i].y, i }]);
  if (G.order && inV(G.order.x, G.order.y)) list.push([G.order.y, 13, G.order]);
  for (const o of ORCHS) for (let i = 0; i < ORCH_N; i++) { const sp = treeSpot(o, i); if (orchS(o).trees[i].lv && inV(sp.x, sp.y)) list.push([sp.y, 12, [o, i]]); }
  for (const pr of props) if (inV(pr.x, pr.y) || pr.t === 'lighthouse' || pr.t === 'bunting') list.push([pr.y, 11, pr]);
  if (G.state === 'play' || G.state === 'title') list.push([P.y + .1, 8, P]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, k, o] of list) {
    switch (k) {
      case 0: drawBuilding(o); break; case 1: drawTree(o); break; case 2: drawBush(o); break; case 3: drawItem(o); break;
      case 4: drawGuard(o); break; case 5: drawRival(o); break; case 6: drawDeal(o); break;
      case 7: ell(o.x, o.y + 2, 10, 4, 'rgba(0,0,0,.2)'); drawEmo('🌭', 24, o.x, o.y - 10 + Math.sin(G.t * 10) * 2); break;
      case 8: drawPlayer(); break;
      case 9: drawChest(o); break;
      case 10: drawMerchant(); break;
      case 11: drawProp(o); break;
      case 12: drawMagicTree(o); break;
      case 13: drawClient(o); break;
      case 14: drawBergObj(o); break;
    }
  }
  updateAmbient(1 / 60, vx0, vy0, vx1, vy1); drawAmbient();
  for (const p of G.parts) {
    const a = 1 - p.t / p.life; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.c;
    if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 10); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * a + 1, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  drawBirds();
  drawCloudLayer(vx0, vy0, vx1, vy1);
  drawFog(vx0, vy0, vx1, vy1);
  drawNight(vx0, vy0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.floats) {
    ctx.globalAlpha = Math.min(1, 2 * (1.4 - f.t)); ctx.font = `800 ${Math.round(16 * f.size)}px system-ui,"Segoe UI",Roboto,sans-serif`;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(25,18,10,.8)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.c; ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // écran
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.state === 'play') {
    if (G.order) pointer(G.order.x, G.order.y, orderNeed(G.order) >= G.order.n ? '#8fe36a' : '#ff9f43', G.order.e, Math.ceil(G.order.t) + 's');
    if (G.deal) pointer(G.deal.x, G.deal.y, '#ffd34a', '🎁', Math.ceil(G.deal.t) + 's');
    if (G.chest) pointer(G.chest.x, G.chest.y, '#c9a8ff', '🧰', Math.ceil(G.chest.t) + 's');
    if (S.intro < 3 || G.pupGuide) { const t = introTarget(); if (t) pointer(t.x, t.y, '#ffd34a', t.e, ''); }
    if (S.intro >= 3 && S.tut >= 3 && S.ftut < 4) {
      if (S.ftut === 0) pointer(plotRect(0).x + 36, plotRect(0).y + 30, '#8fe36a', '🌾', '');
      else if (S.ftut === 1 && S.water < waterCost()) pointer(WELL.x + 25, WELL.y + 20, '#6bd4ff', '💧', '');
      else if (S.ftut === 3) { const r = workRect(0); pointer(r.x + 43, r.y + 40, '#ffb43a', '🌀', ''); }
    }
    { const dc = denCost(1); if (S.intro >= 3 && S.den === 1 && S.coins >= dc.c && S.wood >= dc.w) pointer(DEN.x + DEN.w / 2, DEN.y + DEN.h / 2, '#ffd34a', '🏠', ''); }
    if (S.intro >= 3 && (S.bag.length >= bagCap() || S.tut === 2 || (S.bag.length >= bagCap() * .7))) { const dp = depots().reduce((a, b) => dist(P.x, P.y, a.x, a.y) < dist(P.x, P.y, b.x, b.y) ? a : b); pointer(dp.x, dp.y, '#8fe36a', '🏠', ''); }
  }
  if (G.state === 'play') drawCombo();
  drawWeather();
  drawRainFx();
  // étalonnage : lumière chaude venant du haut à gauche, ombres plus froides en bas à droite
  ctx.globalCompositeOperation = 'soft-light';
  const lg = ctx.createLinearGradient(0, 0, VW, VH); lg.addColorStop(0, 'rgba(255,220,160,.22)'); lg.addColorStop(1, 'rgba(30,50,80,.22)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .5, VW / 2, VH / 2, Math.max(VW, VH) * .78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, P.shadowT > 0 ? 'rgba(50,20,90,.32)' : 'rgba(10,12,8,.2)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
}
// effets d'écran de la pluie d'or : lumière dorée, rayons, pièces qui tombent du ciel, bannière et compteur
const RAINFX = [];
// ===== Cycle jour / nuit : 6 min de jour, 1 min de crépuscule, 2 min de nuit, 1 min d'aube =====
const DAY_CYCLE = 600, DUSK = 360, NIGHT_FULL = 420, DAWN = 540;
let NIGHT = 0;
function nightAmt() {
  const t = (G.dayT || 0) % DAY_CYCLE;
  const k = t < DUSK ? 0 : t < NIGHT_FULL ? (t - DUSK) / (NIGHT_FULL - DUSK) : t < DAWN ? 1 : 1 - (t - DAWN) / (DAY_CYCLE - DAWN);
  return k * k * (3 - 2 * k);
}
const light = (x, y, r, c) => { if (NIGHT > .01) G.lights.push({ x, y, r, c }); };
const NC = document.createElement('canvas'), nctx = NC.getContext('2d');
function drawNight(vx0, vy0) {
  if (NIGHT < .01) return;
  const ND = Math.min(DPR, 1) * .5, W = Math.round(VW * ND), H = Math.round(VH * ND), k = SCALE * ND;
  if (NC.width !== W || NC.height !== H) { NC.width = W; NC.height = H; }
  nctx.setTransform(1, 0, 0, 1, 0, 0); nctx.globalCompositeOperation = 'source-over'; nctx.clearRect(0, 0, W, H);
  nctx.fillStyle = `rgba(8,14,40,${.68 * NIGHT})`; nctx.fillRect(0, 0, W, H);
  // chaque lumière perce l'obscurité
  nctx.globalCompositeOperation = 'destination-out';
  const vis = [];
  for (const L of G.lights) {
    const x = (L.x - vx0) * k, y = (L.y - vy0) * k, r = L.r * k * (1 + Math.sin(G.t * 3 + L.x) * .02);
    if (x < -r || y < -r || x > W + r || y > H + r) continue;
    vis.push([x, y, r, L.c]);
    const g = nctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.4, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g; nctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.save(); ctx.setTransform(cvs.width / W, 0, 0, cvs.height / H, 0, 0); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(NC, 0, 0);
  // halo chaud des lampes et fenêtres
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of vis) {
    if (!c) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * .7);
    g.addColorStop(0, `rgba(${c},${.32 * NIGHT})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.restore();
}
function drawRainFx() {
  const on = G.rainT > 0 && G.state === 'play';
  if (!on && !RAINFX.length && !(G.rainBanner > 0)) return;
  const k = on ? Math.min(1, (RAIN_LEN - G.rainT) * 2, G.rainT) : 0;
  if (k > 0) {
    ctx.fillStyle = `rgba(255,196,70,${.1 * k + Math.sin(G.t * 3) * .02})`; ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'lighter';
    const lite = document.body.classList.contains('touch');
    for (let i = 0; i < (lite ? 2 : 5); i++) {
      const x = ((i * 0.23 + G.t * .02) % 1.2 - .1) * VW, w = 60 + i * 25;
      const g = ctx.createLinearGradient(x, 0, x + 200, VH); g.addColorStop(0, `rgba(255,220,130,${.1 * k})`); g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w + 260, VH); ctx.lineTo(x + 260, VH); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (RAINFX.length < (lite ? 18 : 70) && R() < (lite ? .35 : .9)) RAINFX.push({ x: R() * VW, y: -20, v: 260 + R() * 260, r: R() * TAU, s: 12 + R() * 12 });
  }
  for (let i = RAINFX.length - 1; i >= 0; i--) {
    const c = RAINFX[i]; c.y += c.v / 60; c.r += .15;
    if (c.y > VH + 20) { RAINFX.splice(i, 1); continue; }
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.abs(Math.cos(c.r)) * .8 + .2, 1); ctx.globalAlpha = .85; drawEmo('🪙', c.s, 0, 0); ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (G.rainBanner > 0) {
    const t = 2.8 - G.rainBanner, pop = t < .25 ? .4 + t / .25 * .75 : t < .4 ? 1.15 - (t - .25) / .15 * .15 : 1, a = Math.min(1, G.rainBanner / .4);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * .36); ctx.scale(pop, pop);
    const fs = Math.min(76, VW / 9);
    ctx.font = `900 ${fs}px Georgia,"Times New Roman",serif`;
    const g = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2); g.addColorStop(0, '#fff6c8'); g.addColorStop(.5, '#ffd34a'); g.addColorStop(1, '#c98a1c');
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(60,34,8,.85)'; ctx.strokeText(L('PLUIE D\'OR !', 'GOLD RAIN!'), 0, 0); ctx.fillStyle = g; ctx.fillText(L('PLUIE D\'OR !', 'GOLD RAIN!'), 0, 0);
    ctx.font = `800 ${Math.round(fs * .3)}px system-ui,"Segoe UI",Roboto,sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,24,6,.8)';
    const sub = L('Ramasse un max de pièces · cherche les 💰 jackpots !', 'Grab as many coins as you can · look for the 💰 jackpots!'); ctx.strokeText(sub, 0, fs * .68); ctx.fillStyle = '#fff'; ctx.fillText(sub, 0, fs * .68);
    ctx.restore();
  }
  if (on) {
    const tch = document.body.classList.contains('touch'), w = Math.min(tch ? 210 : 320, VW - 40, VH < 460 ? VW * .24 : 999), x = VW / 2 - w / 2, y = VH < 460 ? 8 : tch ? 120 : 52;
    ctx.fillStyle = 'rgba(26,22,14,.78)'; ctx.beginPath(); ctx.roundRect(x, y, w, 40, 20); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.roundRect(x + 8, y + 30, w - 16, 5, 3); ctx.fill();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#f2a93b'); g.addColorStop(1, '#ffe27a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x + 8, y + 30, (w - 16) * G.rainT / RAIN_LEN, 5, 3); ctx.fill();
    ctx.font = `800 ${w < 260 ? 12 : 15}px system-ui,"Segoe UI",Roboto,sans-serif`; ctx.fillStyle = '#ffe9a0';
    ctx.fillText(`🪙 ×${G.rainCnt || 0}   +${fmt(G.rainGot || 0)}   ⏱ ${Math.ceil(G.rainT)} s`, VW / 2, y + 16);
  }
}
function pointer(wx, wy, col, icon, label) {
  const sx = (wx - camLeft()) * SCALE, sy = (wy - camTop()) * SCALE, m = 60;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (sx > m && sx < VW - m && sy > m + 60 && sy < VH - m) {
    const b = Math.sin(G.t * 6) * 6, ty = sy - 100 * SCALE - b;
    ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 12, ty - 14); ctx.lineTo(sx + 12, ty - 14); ctx.lineTo(sx, ty + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    return;
  }
  const cx = VW / 2, cy = VH / 2, a = Math.atan2(sy - cy, sx - cx);
  const tX = (Math.cos(a) > 0 ? VW - m - cx : m - cx) / (Math.cos(a) || 1e-6), tY = (Math.sin(a) > 0 ? VH - m - 30 - cy : m + 50 - cy) / (Math.sin(a) || 1e-6);
  const t = Math.min(Math.abs(tX), Math.abs(tY)), px = cx + Math.cos(a) * t, py = cy + Math.sin(a) * t;
  ctx.save(); ctx.translate(px, py);
  ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(22, -11); ctx.lineTo(22, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.font = '20px sans-serif'; ctx.fillText(icon, 0, 1);
  if (label) { ctx.font = '900 13px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(label, 0, 34); ctx.fillStyle = '#fff'; ctx.fillText(label, 0, 34); }
  ctx.restore();
}
function drawMinimap() {
  const w = mm.width, h = mm.height, k = Math.min(w / (W_WORLD - X_MIN), h / (H_WORLD - Y_MIN));
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, w, h); mctx.fillStyle = '#1e1b2c'; mctx.fillRect(0, 0, w, h);
  mctx.setTransform(1, 0, 0, 1, (w - (W_WORLD - X_MIN) * k) / 2 - X_MIN * k, (h - (H_WORLD - Y_MIN) * k) / 2 - Y_MIN * k);
  ZONES.forEach((z, i) => { mctx.fillStyle = unlocked(i) ? z.g : '#3b3550'; mctx.fillRect(z.x * k, z.y * k, z.w * k, z.h * k); });
  mctx.fillStyle = '#2b7fc0'; mctx.fillRect(WATER.x * k, WATER.y * k, WATER.w * k, WATER.h * k);
  mctx.strokeStyle = '#e6cf9c'; mctx.lineWidth = 1.6; mctx.beginPath(); for (const r of ROADS) { mctx.moveTo(r.x1 * k, r.y1 * k); mctx.lineTo(r.x2 * k, r.y2 * k); } mctx.stroke();
  mctx.fillStyle = '#8a5a2b'; for (const f of fieldList()) mctx.fillRect(f.rect.x * k, f.rect.y * k, f.rect.w * k, f.rect.h * k);
  for (const o of ORCHS) { mctx.fillStyle = o.col; mctx.fillRect(o.rect.x * k, o.rect.y * k, o.rect.w * k, o.rect.h * k); }
  mctx.fillStyle = 'rgba(80,50,30,.55)'; for (const b of rects) if (b.kind !== 'water') mctx.fillRect(b.x * k, b.y * k, Math.max(2, b.w * k), Math.max(2, b.h * k));
  mctx.strokeStyle = 'rgba(0,0,0,.3)'; mctx.lineWidth = 1; ZONES.forEach(z => mctx.strokeRect(z.x * k, z.y * k, z.w * k, z.h * k));
  if (P.flairT > 0) for (const it of G.items) { const d = ITEMS[it.k] || ING[it.k]; if (d && d.r >= 2) { mctx.fillStyle = RARITY[d.r].c; mctx.beginPath(); mctx.arc(it.x * k, it.y * k, d.r === 3 ? 3.5 : 2.5, 0, TAU); mctx.fill(); } }
  for (const g of guards) if (unlocked(g.zone)) { mctx.fillStyle = g.state === 'chase' ? '#ff2a1a' : '#c0392b'; mctx.fillRect(g.x * k - 1.5, g.y * k - 1.5, 3, 3); }
  if (G.deal && Math.floor(G.t * 4) % 2) { mctx.fillStyle = '#ffd34a'; mctx.beginPath(); mctx.arc(G.deal.x * k, G.deal.y * k, 5, 0, TAU); mctx.fill(); mctx.strokeStyle = '#000'; mctx.stroke(); }
  mctx.font = '12px sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('🏠', (DEN.x + DEN.w / 2) * k, (DEN.y + 40) * k);
  mctx.font = '9px sans-serif'; for (const r of RELAYS) if (S.den >= ZONES[r.zi].lvl) mctx.fillText('🏠', r.x * k, r.y * k);
  mctx.strokeStyle = 'rgba(255,255,255,.7)'; mctx.lineWidth = 1; mctx.strokeRect(camLeft() * k, camTop() * k, VW / SCALE * k, VH / SCALE * k);
  mctx.fillStyle = '#fff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(P.x * k, P.y * k, 4, 0, TAU); mctx.fill(); mctx.stroke();
}

/* ================= HUD ================= */
// Interface progressive : au début, les ressources utiles, la Ruée et les Options ; chaque menu apparaît quand il sert.
const UI_RULES = [
  ['[data-panel="den"]', () => S.intro >= 2, L('🏠 Tanière', '🏠 Den')],
  ['[data-panel="guide"]', () => S.intro >= 3, L('❓ Tuto', '❓ Tutorial')],
  ['[data-panel="farm"]', () => S.intro >= 3, L('🌾 Ferme', '🌾 Farm')],
  ['[data-panel="works"]', () => S.intro >= 3 && (S.stats.harvest > 0 || !!S.works.moulin || S.den >= 2), L('🏭 Ateliers', '🏭 Workshops')],
  ['[data-panel="book"]', () => S.den >= 2 || bookCount() > 0, L('📕 Livre des recettes', '📕 Recipe Book')],
  ['[data-panel="quests"]', () => S.intro >= 3 && (S.playTime >= 240 || S.den >= 2), L('📜 Quêtes du jour', '📜 Daily quests')],
  ['[data-panel="troc"]', () => S.intro >= 3 && (S.stats.harvest > 0 || !!S.works.moulin || S.den >= 2), L('🔄 Magasin de troc', '🔄 Barter shop')],
  ['[data-panel="wardrobe"]', () => S.den >= 3 || (S.den >= 2 && S.bones > 0), L('🎩 Garde-robe', '🎩 Wardrobe')],
  ['[data-panel="ach"]', () => S.den >= 2, L('🏆 Succès', '🏆 Achievements')],
  ['[data-panel="defis"]', () => S.intro >= 3 && (S.den >= 2 || S.playTime >= 300), L('🏅 Défis du loup', '🏅 Wolf challenges')],
  ['#minimap', () => S.intro >= 3],
  ['#gift-btn', () => S.intro >= 3],
  ['#event-banner', () => S.den >= 2],
  ['#pw-lure', () => !!S.powers.lure], ['#pw-shadow', () => !!S.powers.shadow], ['#pw-flair', () => !!S.powers.flair],
  ['#h-water', () => S.intro >= 3, null, true], ['#h-wheat', () => S.intro >= 3, null, true],
  ['#h-bones', () => S.intro >= 3 && (S.bones > 0 || S.den >= 3), null, true], ['#h-frag', () => (S.frag || 0) > 0, null, true],
];
const TAB_RULE = { guide: 1, den: 0, farm: 2, works: 3, book: 4, quests: 5, defis: 8, wardrobe: 6, ach: 7, cauldron: 4, pantry: 3, troc: 3, decos: 6 };
const tabOn = id => TAB_RULE[id] === undefined || UI_RULES[TAB_RULE[id]][1]();
function applyUI() {
  for (const [sel, ok, name, inSpan] of UI_RULES) {
    let el = $(sel); if (!el) continue; if (inSpan) el = el.closest('span') || el;
    const on = !!ok(), was = !el.classList.contains('ui-off');
    el.classList.toggle('ui-off', !on);
    if (on && !S.uiSeen[sel]) {
      S.uiSeen[sel] = 1;
      if (!G.uiQuiet && G.state === 'play' && was === false) { el.classList.add('ui-new'); pSet(() => el.classList.remove('ui-new'), 4000); if (name) toast(L(`✨ Nouveau : ${name}`, `✨ New: ${name}`), 'gold', 3200); }
    }
  }
  G.uiQuiet = false;
}
function updateHUD() {
  applyUI();
  renderOrder(); renderDefi();
  txT('#h-lvl', L('Niv ', 'Lv ') + S.lvl);
  $('#h-xp').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  txT('#h-coins', fmt(S.coins)); txT('#h-wood', fmt(S.wood)); txT('#h-stone', fmt(S.stone)); txT('#h-bones', fmt(S.bones));
  txT('#h-water', `${S.water}/${canCap()}`); txT('#h-frag', fmt(S.frag || 0)); txT('#h-wheat', fmt(invQ('wheat')));
  txT('#h-title', S.title ? '· ' + S.title : '');
  const cap = bagCap(); $('#h-bag').style.width = Math.min(100, S.bag.length / cap * 100) + '%'; txT('#h-bagtxt', `${S.bag.length}/${cap}`);
  $('#h-bagcard').classList.toggle('full', S.bag.length >= cap);
  const st = $('#stamina'); st.querySelector('i').style.width = P.stamina + '%'; st.classList.toggle('low', P.stamina < 25); st.style.opacity = P.stamina >= 100 ? .25 : 1;
  const cd = (id, v, max, own) => { const el = $(id); el.querySelector('.cd').style.setProperty('--cd', own ? v / max : 1); el.classList.toggle('locked', !own); };
  cd('#pw-dash', P.dashCD, POWERS[0].cd, true); cd('#pw-lure', P.lureCD, POWERS[1].cd, S.powers.lure);
  cd('#pw-flair', P.flairCD, POWERS[2].cd, S.powers.flair); cd('#pw-shadow', P.shadowCD, POWERS[3].cd, S.powers.shadow);
  $('#pw-shadow').classList.toggle('active', P.shadowT > 0); $('#pw-flair').classList.toggle('active', P.flairT > 0);
}
function updateBadges() {
  const c = denCost(S.den);
  txT('#b-den', S.den < DEN_MAX && S.coins >= c.c && S.wood >= c.w && S.stone >= c.s ? '!' : '');
  const q = S.quests.list.filter(q => q.done && !q.claimed).length + (S.daily.claimed !== dayNum() ? 1 : 0);
  txT('#b-quests', q ? q : '');
  const w = COSTUMES.some(c => !S.costumes[c.id] && c.cost > 0 && S.bones >= c.cost) || POWERS.some(p => !S.powers[p.id] && S.bones >= p.cost) || SKINS.some(k => !S.skins[k.id] && k.cost > 0 && S.bones >= k.cost);
  txT('#b-wardrobe', w ? '!' : '');
  const wq = WEEK_TIERS.filter((t, i) => S.week.pts >= t.g && !S.week.got.includes(i)).length;
  if (wq) txT('#b-quests', (+$('#b-quests').textContent || 0) + wq);
  const bk = BOOK_REW.filter(r => bookPct() >= r.p && !S.bookRew[r.p]).length;
  txT('#b-book', bk ? '!' : '');
  const idle = BUILDINGS.filter(b => S.works[b.id] && !(S.works[b.id].build > 0) && !S.works[b.id].jobs.length && b.id !== 'restaurant').length;
  txT('#b-farm', idle ? idle : '');
}
function showZoneTitle(z) { return;   // plus de grand titre au milieu de l'écran à l'entrée d'un territoire
 const el = $('#zone-title'); el.textContent = `${z.ico} ${z.n}`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
// petit écran (téléphone) : moins de messages à la fois, plus courts, et toujours au-dessus de la consigne (jamais par-dessus)
const SMALL_UI = () => document.body.classList.contains('touch') || innerWidth < 760 || innerHeight < 520;
function toastPlace() {
  const box = $('#toasts'), ht = $('#hud-top'); if (!box || !ht) return;
  box.style.bottom = '';
  if (!SMALL_UI() || box.getBoundingClientRect().bottom < innerHeight / 2) return;   // messages en haut de l'écran : rien à faire
  const r = ht.getBoundingClientRect();
  if (r.height && r.top > innerHeight / 2) box.style.bottom = Math.round(innerHeight - r.top + 6) + 'px';   // juste au-dessus de la consigne du bas
}
function toast(txt, cls = '', dur = 2800) {
  const box = $('#toasts'), small = SMALL_UI();
  // le même message déjà affiché : on le prolonge au lieu d'en empiler un deuxième
  const same = [...box.children].find(c => c.dataset.txt === txt && !c.classList.contains('out'));
  if (same && dur < 15000) { pClear(+same.dataset.tm); same.dataset.tm = pSet(() => { same.classList.add('out'); pSet(() => same.remove(), 400); }, small ? Math.max(1800, dur * .75) : dur); return same; }
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = txt; el.dataset.txt = txt; box.appendChild(el);
  if (dur >= 15000) el.dataset.sticky = '1';   // une offre longue (ex. « Tout arroser ») n'est pas chassée par les autres messages
  while (box.children.length > (small ? 2 : 3)) { const old = [...box.children].find(c => !c.dataset.sticky) || box.firstChild; old.remove(); }
  if (small && dur < 15000) dur = Math.max(1800, dur * .75);
  el.dataset.tm = pSet(() => { el.classList.add('out'); pSet(() => el.remove(), 400); }, dur);
  toastPlace();
  return el;
}
// pub « pluie magique » : arrose d'un coup toutes les parcelles assoiffées
const thirstyN = () => fieldList().reduce((n, f) => n + f.plots.slice(0, f.own).filter(p => p.s >= 0 && p.s < 3 && !p.w).length, 0);
function doRain() {
  G.lastRainAd = G.time;
  Platform.rewarded(() => { let n = 0; for (const f of fieldList()) for (let i = 0; i < f.own; i++) if (waterPlot(f.plots[i], true)) n++; toast(L(`🌧️ Pluie magique : ${n} parcelle${n > 1 ? 's' : ''} arrosée${n > 1 ? 's' : ''} !`, `🌧️ Magic rain: ${n} plot${n > 1 ? 's' : ''} watered!`), 'gold'); if (curPanel) renderPanel(); });
}
// quand le loup est dans un champ et que plusieurs parcelles ont soif, on propose la pluie (au plus toutes les 2 min 30)
function rainPrompt() {
  if (!Platform.adsOK() || S.intro < 3 || G.time - (G.lastRainAd || -999) < 180 || G.time - (G.lastRainPrompt || -999) < 150) return;
  if (!fieldList().some(f => inRect(P.x, P.y, { x: f.rect.x - 20, y: f.rect.y - 30, w: f.rect.w + 40, h: f.rect.h + 50 }))) return;
  const n = thirstyN(); if (n < 2) return;
  G.lastRainPrompt = G.time;
  promptToast(L(`💧 ${n} parcelles ont soif`, `💧 ${n} plots are thirsty`), L('🌧️ Tout arroser ▶ pub', '🌧️ Water all ▶ ad'), doRain, '', 20000);   // reste 20 s à l'écran
}
function promptToast(txt, label, fn, cls = 'gold', dur = 6500) {
  if (!Platform.adsOK()) { toast(txt, cls); return; }
  const el = toast(txt, cls, dur);
  const b = document.createElement('button'); b.className = 'btn small purple'; b.textContent = label;
  b.addEventListener('click', e => { e.stopPropagation(); b.disabled = true; el.remove(); fn(); });
  el.appendChild(b);
}

/* ================= Panneaux ================= */
const TABS = [['guide', L('❓ Tuto', '❓ Tutorial')], ['den', L('🏠 Tanière', '🏠 Den')], ['farm', L('🌾 Ferme', '🌾 Farm')], ['works', L('🏭 Ateliers', '🏭 Workshops')], ['pantry', L('🧺 Garde-manger', '🧺 Pantry')], ['troc', L('🔄 Troc', '🔄 Barter')], ['book', L('📕 Livre', '📕 Book')], ['quests', L('📜 Quêtes', '📜 Quests')], ['defis', L('🏅 Défis', '🏅 Challenges')], ['wardrobe', L('🎩 Garde-robe', '🎩 Wardrobe')], ['decos', L('🏛️ Décos', '🏛️ Decor')], ['ach', L('🏆 Succès', '🏆 Achievements')], ['settings', L('⚙️ Options', '⚙️ Settings')]];
// anciens onglets fusionnés : on ouvre l'onglet parent à la bonne section
const TAB_ALIAS = { collection: ['book', 's-coll'], rank: ['ach', 's-rank'], merchant: ['pantry', 's-merch'], orchard: ['farm', 's-orch'] };
let curPanel = 'den';
function openPanel(p) {
  if (G.state !== 'play') return;
  if (TAB_ALIAS[p]) { G.focusSec = TAB_ALIAS[p][1]; p = TAB_ALIAS[p][0]; }
  if (p === 'troc' && G.troc) G.troc.n = 1;   // nouveau troc : le compteur repart de 1
  curPanel = p; G.paused = true; $('#modal').classList.remove('hidden'); sfx('click'); renderPanel();
}
function closeModal(noAd) {
  const wasOpen = !$('#modal').classList.contains('hidden');
  $('#modal').classList.add('hidden'); G.paused = !$('#popup').classList.contains('hidden'); save();
  // pub entre deux moments : une seule pub « due » toutes les 2 journées de jeu (20 min) ou par niveau de tanière,
  // montrée à la fermeture d'un menu suivante (pause naturelle), jamais pendant le tuto. Plus de pub à chaque fermeture.
  if (wasOpen && noAd !== true && G.state === 'play' && S.tut >= 5 && G.adOwed) { G.adOwed = false; Platform.interstitial(); }
}
function costChip(e, need, have) { return `<span class="cost ${have < need ? 'miss' : ''}">${e} ${fmt(need)}</span>`; }
function renderPanel() {
  $('#tabs').innerHTML = TABS.filter(([id]) => tabOn(id) || id === curPanel).map(([id, n]) => `<button data-tab="${id}" class="${id === curPanel ? 'on' : ''}">${n}</button>`).join('');
  const c = $('#panel-content'); let h = '';
  if (curPanel === 'den') {
    const cost = denCost(S.den), nexts = ZONES.filter(z => z.lvl === S.den + 1), next = nexts[0];
    const can = S.coins >= cost.c && S.wood >= cost.w && S.stone >= cost.s;
    h += L(`<div class="box den-head"><div class="den-ico">🏠</div><div style="flex:1"><h2>Tanière niveau ${S.den}/${DEN_MAX}</h2><div class="stars">${'★'.repeat(S.den)}${'☆'.repeat(DEN_MAX - S.den)}</div>
      <p class="sub">Revenu passif : <b>${denIncome()} 🪙/min</b> (même hors ligne, 8 h max) · Sac : <b>${bagCap()} places</b>${denBoost() > 1 ? ` · Bonus global : <b>+${Math.round((denBoost() - 1) * 100)} %</b> production et cultures, +${Math.round((denBoost() - 1) * 50)} % valeur` : ''}</p></div></div>`, `<div class="box den-head"><div class="den-ico">🏠</div><div style="flex:1"><h2>Den level ${S.den}/${DEN_MAX}</h2><div class="stars">${'★'.repeat(S.den)}${'☆'.repeat(DEN_MAX - S.den)}</div>
      <p class="sub">Passive income: <b>${denIncome()} 🪙/min</b> (even offline, 8 h max) · Bag: <b>${bagCap()} slots</b>${denBoost() > 1 ? ` · Global bonus: <b>+${Math.round((denBoost() - 1) * 100)}%</b> production and crops, +${Math.round((denBoost() - 1) * 50)}% value` : ''}</p></div></div>`);
    if (S.den < DEN_MAX) {
      const nb = BUILDINGS.filter(b => b.den === S.den + 1).map(b => b.e + ' ' + b.n);
      const nextBoost = (() => { const o = S.den; S.den++; const v = denBoost(); S.den = o; return v; })();
      const ncrops = next ? CROPS.filter(c => nexts.includes(ZONES[c.zi])).map(c => c.e).join(' ') : '';
      h += L(`<h3>Prochain niveau</h3><div class="box"><div class="row">${costChip('🪙', cost.c, S.coins)}${costChip('🪵', cost.w, S.wood)}${cost.s ? costChip('🪨', cost.s, S.stone) : ''}</div>
        <p class="sub" style="margin:8px 0">+2 places de sac · revenu ${Math.round(1.5 * Math.pow(S.den + 1, 1.45) * 10) / 10} 🪙/min${next ? ` · <b>Débloque ${nexts.map(z => z.ico + ' ' + z.n).join(' · ')}</b>${ncrops ? ' (cultures ' + ncrops + ')' : ''}` : nextBoost > denBoost() ? ` · <b>Bonus global +${Math.round((nextBoost - 1) * 100)} %</b> (vitesse de production, croissance, valeur)` : ''}${nb.length ? ` · <b>Atelier : ${nb.join(', ')}</b>` : ''} · améliorations du loup jusqu'au niv ${upgCapAt(S.den + 1)}</p>
        <button class="btn orange" data-act="den" ${can ? '' : 'disabled'}>⬆️ Agrandir la tanière</button></div>`, `<h3>Next level</h3><div class="box"><div class="row">${costChip('🪙', cost.c, S.coins)}${costChip('🪵', cost.w, S.wood)}${cost.s ? costChip('🪨', cost.s, S.stone) : ''}</div>
        <p class="sub" style="margin:8px 0">+2 bag slots · income ${Math.round(1.5 * Math.pow(S.den + 1, 1.45) * 10) / 10} 🪙/min${next ? ` · <b>Unlocks ${nexts.map(z => z.ico + ' ' + z.n).join(' · ')}</b>${ncrops ? ` (crops ${ncrops})` : ''}` : nextBoost > denBoost() ? ` · <b>Global bonus +${Math.round((nextBoost - 1) * 100)}%</b> (production speed, growth, value)` : ''}${nb.length ? ` · <b>Workshop: ${nb.join(', ')}</b>` : ''} · wolf upgrades up to level ${upgCapAt(S.den + 1)}</p>
        <button class="btn orange" data-act="den" ${can ? '' : 'disabled'}>⬆️ Expand the den</button></div>`);
    } else h += L(`<h3>Niveau maximum atteint 👑</h3>`, `<h3>Maximum level reached 👑</h3>`);
    h += L(`<h3>Territoires</h3><div class="zones">${ZONES.map((z, i) => `<span class="zchip ${unlocked(i) ? '' : 'lock'}">${unlocked(i) ? z.ico : '🔒'} ${z.n}${unlocked(i) ? '' : L(` (niv ${z.lvl})`, ` (lv ${z.lvl})`)}</span>`).join('')}</div>`, `<h3>Territories</h3><div class="zones">${ZONES.map((z, i) => `<span class="zchip ${unlocked(i) ? '' : 'lock'}">${unlocked(i) ? z.ico : '🔒'} ${z.n}${unlocked(i) ? '' : L(` (niv ${z.lvl})`, ` (lv ${z.lvl})`)}</span>`).join('')}</div>`);
    h += L(`<h3>Améliorations du loup <small style="font-weight:600">(max niv ${upgMax()})</small></h3><div class="grid">`, `<h3>Wolf upgrades <small style="font-weight:600">(max level ${upgMax()})</small></h3><div class="grid">`);
    for (const u of UPGRADES) {
      const l = S.upg[u.id], cst = upgCost(u, l), max = l >= upgMax();
      const card = L(`<div class="ucard"><div class="top"><div class="ic">${u.e}</div><div><b>${u.n}</b><div class="lv">Niv ${l}/${UPG_CAP}</div></div></div>
        <div class="d">${l ? u.d(l) : 'Pas encore amélioré'} → <b>${u.d(l + 1)}</b></div>
        ${l >= UPG_CAP ? '<button class="btn small" disabled>MAX</button>' : max ? `<button class="btn small" disabled>🏠 Tanière niv ${upgDenNeed(l + 1)} requise</button>` : `<button class="btn small" data-act="upg" data-id="${u.id}" ${S.coins >= cst ? '' : 'disabled'}>🪙 ${fmt(cst)}</button>`}</div>`, `<div class="ucard"><div class="top"><div class="ic">${u.e}</div><div><b>${u.n}</b><div class="lv">Lv ${l}/${UPG_CAP}</div></div></div>
        <div class="d">${l ? u.d(l) : 'Not upgraded yet'} → <b>${u.d(l + 1)}</b></div>
        ${l >= UPG_CAP ? '<button class="btn small" disabled>MAX</button>' : max ? `<button class="btn small" disabled>🏠 Den level ${upgDenNeed(l + 1)} required</button>` : `<button class="btn small" data-act="upg" data-id="${u.id}" ${S.coins >= cst ? '' : 'disabled'}>🪙 ${fmt(cst)}</button>`}</div>`);
      h += l >= UPG_CAP ? card.replace(/ → <b>[^<]*<\/b><\/div>/, '</div>') : card;
    }
    h += `</div>`;
    h += pupNamesHTML();
  }
  if (curPanel === 'defis') h += defiPanel();
  if (curPanel === 'troc') h += trocHTML();
  if (curPanel === 'quests') {
    h += L(`<div class="event-card">🎉 Événement du jour : ${EV.n}<small>${EV.d}</small></div>`, `<div class="event-card">🎉 Event of the day: ${EV.n}<small>${EV.d}</small></div>`);
    const daysLeft = 7 - ((dayNum() + 3) % 7);
    h += L(`<div class="event-card" style="margin-top:8px;background:linear-gradient(135deg,#e8742a,#f5b042);border-color:#8a4b12">📅 Événement de la semaine : ${WEV.n}<small>${WEV.d}${WEV.ad ? ' · <b>' + WEV.ad + '</b>' : ''} · encore ${daysLeft} jour${daysLeft > 1 ? 's' : ''}</small>
      <div class="pbar" style="margin-top:6px;background:rgba(255,255,255,.35)"><i style="width:${Math.min(100, S.week.pts / WEEK_TIERS[2].g * 100)}%"></i></div><small>🎟️ ${S.week.pts} tickets d'événement (récoltes, recettes, coffres, clients…)</small>
      <div class="row" style="margin-top:6px">${WEEK_TIERS.map((t, i) => `<span class="cost" style="color:#5a3315">${t.g} 🎟️ : ${t.t} ${S.week.got.includes(i) ? '✅' : S.week.pts >= t.g ? `<button class="btn small" data-act="week" data-id="${i}">Prendre</button>` : ''}</span>`).join('')}</div></div>`, `<div class="event-card" style="margin-top:8px;background:linear-gradient(135deg,#e8742a,#f5b042);border-color:#8a4b12">📅 Event of the week: ${WEV.n}<small>${WEV.d}${WEV.ad ? ' · <b>' + WEV.ad + '</b>' : ''} · ${daysLeft} day${daysLeft > 1 ? 's' : ''} left</small>
      <div class="pbar" style="margin-top:6px;background:rgba(255,255,255,.35)"><i style="width:${Math.min(100, S.week.pts / WEEK_TIERS[2].g * 100)}%"></i></div><small>🎟️ ${S.week.pts} event tickets (harvests, recipes, chests, customers…)</small>
      <div class="row" style="margin-top:6px">${WEEK_TIERS.map((t, i) => `<span class="cost" style="color:#5a3315">${t.g} 🎟️: ${t.t} ${S.week.got.includes(i) ? '✅' : S.week.pts >= t.g ? `<button class="btn small" data-act="week" data-id="${i}">Claim</button>` : ''}</span>`).join('')}</div></div>`);
    const dc = S.daily.claimed === dayNum();
    h += L(`<h3>Récompense quotidienne · série de ${S.daily.streak} jour${S.daily.streak > 1 ? 's' : ''}</h3><div class="box row" style="justify-content:space-between"><span>${dc ? '✅ Déjà récupérée aujourd\'hui. Reviens demain pour continuer ta série !' : '🎁 Ta récompense du jour t\'attend !'}</span>${dc ? (S.daily.second === dayNum() ? '' : '<button class="btn purple small" data-act="daily2">🎁 2e récompense ▶ pub</button>') : '<button class="btn orange small" data-act="daily">Ouvrir</button>'}</div>`, `<h3>Daily reward · ${S.daily.streak}-day streak</h3><div class="box row" style="justify-content:space-between"><span>${dc ? '✅ Already claimed today. Come back tomorrow to keep your streak!' : '🎁 Your daily reward is waiting!'}</span>${dc ? (S.daily.second === dayNum() ? '' : '<button class="btn purple small" data-act="daily2">🎁 2nd reward ▶ ad</button>') : '<button class="btn orange small" data-act="daily">Open</button>'}</div>`);
    h += L(`<h3>Quêtes du jour</h3>`, `<h3>Daily quests</h3>`);
    for (const q of S.quests.list) {
      const qt = QUEST_TYPES.find(t => t.id === q.id) || { e: '📜' };
      h += L(`<div class="quest ${q.done ? 'done' : ''} ${q.claimed ? 'claimed' : ''}"><div class="qi">${qt.e}</div><div class="qt">${q.txt}<div class="pbar"><i style="width:${q.p / q.n * 100}%"></i></div><small>${fmt(q.p)}/${fmt(q.n)} · Récompense : ${q.b * (EV.bones || 1)} 🦴 + ${fmt(q.c)} 🪙</small></div>
        ${q.claimed ? '✅' : q.done ? `<button class="btn small" data-act="quest" data-id="${q.id}">Récupérer</button><button class="btn small purple" data-act="questx2" data-id="${q.id}">x${adMult()} ▶ pub</button>` : `<button class="btn small purple" data-act="questre" data-id="${q.id}" title="Remplacer cette quête (pub)">🔄 ▶ pub</button>`}</div>`, `<div class="quest ${q.done ? 'done' : ''} ${q.claimed ? 'claimed' : ''}"><div class="qi">${qt.e}</div><div class="qt">${q.txt}<div class="pbar"><i style="width:${q.p / q.n * 100}%"></i></div><small>${fmt(q.p)}/${fmt(q.n)} · Reward: ${q.b * (EV.bones || 1)} 🦴 + ${fmt(q.c)} 🪙</small></div>
        ${q.claimed ? '✅' : q.done ? `<button class="btn small" data-act="quest" data-id="${q.id}">Claim</button><button class="btn small purple" data-act="questx2" data-id="${q.id}">x${adMult()} ▶ ad</button>` : `<button class="btn small purple" data-act="questre" data-id="${q.id}" title="Replace this quest (ad)">🔄 ▶ ad</button>`}</div>`);
    }
    const all = S.quests.list.length && S.quests.list.every(q => q.claimed);
    h += L(`<div class="box row" style="justify-content:space-between"><span>🧰 <b>Coffre bonus</b> — termine les 3 quêtes : 5 🦴 + bois et pierre</span>${S.quests.bonus ? '✅' : `<button class="btn orange small" data-act="bonus" ${all ? '' : 'disabled'}>Ouvrir</button>`}</div>
      <p class="sub" style="margin-top:8px">Nouvelles quêtes chaque jour à minuit.</p>`, `<div class="box row" style="justify-content:space-between"><span>🧰 <b>Bonus chest</b> — complete all 3 quests: 5 🦴 + wood and stone</span>${S.quests.bonus ? '✅' : `<button class="btn orange small" data-act="bonus" ${all ? '' : 'disabled'}>Open</button>`}</div>
      <p class="sub" style="margin-top:8px">New quests every day at midnight.</p>`);
  }
  if (curPanel === 'wardrobe') {
    h += L(`<h2>Garde-robe</h2><p class="sub">Dépense tes os dorés 🦴 (quêtes, succès, objets légendaires, niveaux). Tu en as <b>${S.bones}</b>.</p><h3>Skins du loup</h3><div class="grid">`, `<h2>Wardrobe</h2><p class="sub">Spend your golden bones 🦴 (quests, achievements, legendary items, levels). You have <b>${S.bones}</b>.</p><h3>Wolf skins</h3><div class="grid">`);
    for (const k of SKINS) {
      const own = S.skins[k.id], eq = S.skin === k.id, pal = k.pal === 'rainbow' ? { body: '#ff6b8a', light: '#6bd4ff' } : k.pal;
      h += `<div class="ucard ${eq ? 'eq' : ''}"><div class="top"><div class="ic" style="background:linear-gradient(135deg,${pal.light},${pal.body})">${k.e}</div><div><b>${k.n}</b></div></div>
        ${eq ? L('<button class="btn small" disabled>Porté</button>', '<button class="btn small" disabled>Worn</button>') : own ? L(`<button class="btn small orange" data-act="skin" data-id="${k.id}">Porter</button>`, `<button class="btn small orange" data-act="skin" data-id="${k.id}">Wear</button>`) : k.cost < 0 ? `<button class="btn small" disabled>🔒 ${k.lock}</button>` : `<button class="btn small purple" data-act="buyskin" data-id="${k.id}" ${S.bones >= k.cost ? '' : 'disabled'}>🦴 ${k.cost}</button>`}</div>`;
    }
    h += L(`</div><h3>Pouvoirs</h3><div class="grid">`, `</div><h3>Powers</h3><div class="grid">`);
    for (const p of POWERS) {
      const own = S.powers[p.id];
      h += L(`<div class="ucard ${own ? 'eq' : ''}"><div class="top"><div class="ic">${p.e}</div><div><b>${p.n}</b><div class="lv">${document.body.classList.contains('touch') ? '' : `Touche ${p.key} · `}recharge ${p.cd} s</div></div></div><div class="d">${p.d}</div>
        ${own ? '<button class="btn small" disabled>✅ Débloqué</button>' : `<button class="btn small purple" data-act="power" data-id="${p.id}" ${S.bones >= p.cost ? '' : 'disabled'}>🦴 ${p.cost}</button>`}</div>`, `<div class="ucard ${own ? 'eq' : ''}"><div class="top"><div class="ic">${p.e}</div><div><b>${p.n}</b><div class="lv">${document.body.classList.contains('touch') ? '' : `Key ${p.key === 'Espace' ? 'Space' : p.key} · `}cooldown ${p.cd} s</div></div></div><div class="d">${p.d}</div>
        ${own ? '<button class="btn small" disabled>✅ Unlocked</button>' : `<button class="btn small purple" data-act="power" data-id="${p.id}" ${S.bones >= p.cost ? '' : 'disabled'}>🦴 ${p.cost}</button>`}</div>`);
    }
    h += `</div><h3>${L('Costumes', 'Outfits')}</h3><div class="grid">`;
    for (const c2 of COSTUMES) {
      const own = S.costumes[c2.id], eq = S.costume === c2.id;
      h += `<div class="ucard ${eq ? 'eq' : ''}"><div class="top"><div class="ic">${c2.e}</div><div><b>${c2.n}</b></div></div><div class="d">${c2.d}</div>
        ${eq ? L('<button class="btn small" disabled>Porté</button>', '<button class="btn small" disabled>Worn</button>') : own ? L(`<button class="btn small orange" data-act="wear" data-id="${c2.id}">Porter</button>`, `<button class="btn small orange" data-act="wear" data-id="${c2.id}">Wear</button>`) : c2.cost < 0 ? `<button class="btn small" disabled>🔒 ${c2.lock}</button>` : `<button class="btn small purple" data-act="buyc" data-id="${c2.id}" ${S.bones >= c2.cost ? '' : 'disabled'}>🦴 ${c2.cost}</button>`}</div>`;
    }
    h += `</div>`;
  }
  if (curPanel === 'settings') {
    h += L(`<h2>Options</h2>
      <div class="toggle">🔊 Effets sonores <button class="btn small ${S.sound ? '' : 'red'}" data-act="sound">${S.sound ? 'Activés' : 'Coupés'}</button></div>
      <div class="toggle">🎵 Musique <button class="btn small ${S.music ? '' : 'red'}" data-act="music">${S.music ? 'Activée' : 'Coupée'}</button></div>
      <div class="toggle">🌐 Langue <span class="lang-pick">${LANGS.map(([c, n]) => `<button class="btn small ${LANG === c ? '' : 'gray'}" data-act="lang" data-id="${c}">${n}</button>`).join('')}</span></div>
      <div class="toggle">❓ Besoin d'aide ? <button class="btn small orange" data-act="tab" data-id="guide">Ouvrir le tuto</button></div>
      <p class="sub desktop-only" style="margin:6px 0 10px">⌨️ ZQSD/WASD/flèches · Maj sprint · Espace ruée · E leurre · R ombre · F flair · Entrée action</p>
      <h3>Statistiques</h3><div class="box" style="font-size:13px;line-height:1.7">Aliments ramassés : <b>${fmt(S.stats.pick)}</b> · Légendaires : <b>${S.stats.legend}</b> · Promos raflées : <b>${S.stats.deal}</b><br>
      Évasions : <b>${S.stats.escape}</b> · Captures : <b>${S.stats.caught}</b> · Pièces gagnées : <b>${fmt(S.stats.coinsEarned)}</b> · Temps de jeu : <b>${Math.floor(S.playTime / 60)} min</b></div>
      <h3>Zone dangereuse</h3><button class="btn small red" data-act="reset">🗑️ Effacer la sauvegarde</button><p class="sub" style="margin-top:10px;opacity:.7">Version ${GAME_VERSION}</p>`, `<h2>Settings</h2>
      <div class="toggle">🔊 Sound effects <button class="btn small ${S.sound ? '' : 'red'}" data-act="sound">${S.sound ? 'On' : 'Off'}</button></div>
      <div class="toggle">🎵 Music <button class="btn small ${S.music ? '' : 'red'}" data-act="music">${S.music ? 'On' : 'Off'}</button></div>
      <div class="toggle">🌐 Language <span class="lang-pick">${LANGS.map(([c, n]) => `<button class="btn small ${LANG === c ? '' : 'gray'}" data-act="lang" data-id="${c}">${n}</button>`).join('')}</span></div>
      <div class="toggle">❓ Need help? <button class="btn small orange" data-act="tab" data-id="guide">Open the tutorial</button></div>
      <p class="sub desktop-only" style="margin:6px 0 10px">⌨️ WASD/arrows · Shift sprint · Space dash · E lure · R shadow · F sniff · Enter action</p>
      <h3>Statistics</h3><div class="box" style="font-size:13px;line-height:1.7">Food picked up: <b>${fmt(S.stats.pick)}</b> · Legendaries: <b>${S.stats.legend}</b> · Deals grabbed: <b>${S.stats.deal}</b><br>
      Escapes: <b>${S.stats.escape}</b> · Captures: <b>${S.stats.caught}</b> · Coins earned: <b>${fmt(S.stats.coinsEarned)}</b> · Play time: <b>${Math.floor(S.playTime / 60)} min</b></div>
      <h3>Danger zone</h3><button class="btn small red" data-act="reset">🗑️ Delete save</button><p class="sub" style="margin-top:10px;opacity:.7">Version ${GAME_VERSION}</p>`);
  }
  if (curPanel === 'guide') {
    const ck = b => b ? '✅' : '⬜';
    const nx = guideNext();
    const plantedEver = S.stats.harvest > 0 || S.plots.some(p => p.s >= 0);
    h += L(`<div class="guide-next"><div class="gn-ico">${nx.e}</div><div><small>TON PROCHAIN OBJECTIF</small><b>${nx.t}</b>${nx.d ? `<p>${nx.d}</p>` : ''}</div>${nx.tab ? `<button class="btn orange small" data-act="tab" data-id="${nx.tab}">Y aller</button>` : ''}</div>`, `<div class="guide-next"><div class="gn-ico">${nx.e}</div><div><small>YOUR NEXT GOAL</small><b>${nx.t}</b>${nx.d ? `<p>${nx.d}</p>` : ''}</div>${nx.tab ? `<button class="btn orange small" data-act="tab" data-id="${nx.tab}">Go</button>` : ''}</div>`);
    h += `<div class="gnav">${[['g1', L('🐺 Bases', '🐺 Basics')], ['g2', L('🌾 Ferme', '🌾 Farm')], ['g3', L('🏭 Ateliers', '🏭 Workshops')], ['g4', L('📕 Recettes', '📕 Recipes')], ['g5', L('🧺 Ingrédients', '🧺 Ingredients')], ['g6', L('🗺️ Territoires', '🗺️ Territories')], ['g7', L('🐕 Dangers', '🐕 Dangers')], ['g8', L('📅 Chaque jour', '📅 Every day')], ['g9', L('🧩 Bonus & pubs', '🧩 Bonuses & ads')]].map(([id, n]) => `<button class="btn small" data-act="gjump" data-id="${id}">${n}</button>`).join('')}</div>`;
    h += L(`<h3 id="g1">🐺 1. Les bases</h3><div class="box gstep">
      <p>${ck(P.moved > 200 || S.stats.pick)} <b>Bouger</b> : ${document.body.classList.contains('touch') ? 'joystick à gauche de l\'écran, bouton 💨 pour sprinter' : 'ZQSD, WASD ou flèches · Maj pour sprinter'}.</p>
      <p>${ck(S.stats.pick)} <b>Ramasser</b> : passe simplement sur la nourriture 🍎, le bois 🪵, la pierre 🪨 et les pièces 🪙. Tout va dans ton sac 🎒 (les pièces vont directement dans ta bourse).</p>
      <p>${ck(S.stats.deposits)} <b>Vendre</b> : rapporte ton sac au cercle <b>🏠 DÉPÔT</b> devant la tanière, ou à un <b>terrier relais</b> (un toutes les 2 zones : Forêt·Montagne, Marché·Collines, Port·Château, Marais·Grotte, Neiges·Volcan). La flèche verte indique le plus proche. La nourriture est vendue, le bois et la pierre sont stockés, les ingrédients vont au garde-manger 🧺.</p>
      <p>${ck(S.den >= 2)} <b>Grandir</b> : avec 🪙, 🪵 et 🪨, agrandis ta tanière (bouton 🏠). Chaque niveau agrandit le sac, augmente le revenu et débloque territoires et ateliers.</p></div>`, `<h3 id="g1">🐺 1. The basics</h3><div class="box gstep">
      <p>${ck(P.moved > 200 || S.stats.pick)} <b>Move</b>: ${document.body.classList.contains('touch') ? 'joystick on the left of the screen, 💨 button to sprint' : 'WASD or arrow keys · Shift to sprint'}.</p>
      <p>${ck(S.stats.pick)} <b>Pick up</b>: just walk over food 🍎, wood 🪵, stone 🪨 and coins 🪙. Everything goes into your bag 🎒 (coins go straight into your purse).</p>
      <p>${ck(S.stats.deposits)} <b>Sell</b>: bring your bag to the <b>🏠 DROP-OFF</b> circle in front of the den, or to a <b>relay burrow</b> (one every 2 zones: Forest·Mountain, Market·Hills, Harbor·Castle, Marsh·Cave, Snows·Volcano). The green arrow points to the nearest one. Food is sold, wood and stone are stored, ingredients go to the pantry 🧺.</p>
      <p>${ck(S.den >= 2)} <b>Grow</b>: with 🪙, 🪵 and 🪨, expand your den (🏠 button). Each level enlarges the bag, raises income and unlocks territories and workshops.</p></div>`);
    h += L(`<h3 id="g2">🌾 2. La ferme du loup</h3><div class="box gstep">
      <p class="sub">La ferme se trouve juste <b>sous la tanière</b>. Tout se fait en marchant sur les parcelles, aucun bouton à chercher.</p>
      <div class="gflow"><span>🌱<small>Marche sur une parcelle vide : tu plantes</small></span>➜<span>💧<small>Remplis l'arrosoir au puits, marche sur la pousse : tu arroses</small></span>➜<span>⏳<small>Un seul arrosage : il pousse tout seul en ${fmtT(growTime() * 3)}</small></span>➜<span>🌾<small>Quand le blé est doré, marche dessus pour récolter</small></span></div>
      <p>${ck(plantedEver)} Planter · ${ck(S.stats.water)} Arroser · ${ck(S.stats.harvest)} Récolter</p>
      <p>💡 Une goutte 💧 au-dessus d'une parcelle = elle a soif. Une barre bleue = elle pousse. ✨ = prête à récolter.</p>
      <p>💡 L'arrosoir contient ${canCap()} gouttes ; arroser une culture en coûte 3 (une seule fois pour toute sa pousse). Reste près du <b>puits</b> (à droite de la ferme) pour le remplir.</p>
      <p>💡 Dans l'onglet <b>🌾 Ferme</b> : acheter des parcelles, améliorer l'arrosoir, l'engrais, la faux, et recruter des <b>assistants animaux</b> qui travaillent même quand tu n'es pas là.</p>
      <p>🌟 Chaque récolte a une petite chance de donner du <b>Blé d'or</b>, une ressource légendaire.</p>
      <p>🗺️ <b>Champs régionaux</b> : chaque territoire (sauf Village et Marché) possède son propre champ avec un puits. On y cultive les cultures de la région, avec un bonus <b>+1 terroir</b> à chaque récolte. Ta ferme du village peut planter toutes les cultures débloquées.</p>
      <p>🌱 <b>Changer de semence</b> : approche-toi du panneau d'un champ et clique sur « Semence », ou choisis-la dans l'onglet 🌾 Ferme.</p>
      <table class="gtab"><tr><th>Territoire</th><th>Cultures (durée totale de pousse)</th></tr>${[...new Set(CROPS.map(c => c.zi))].map(zi => `<tr class="${unlocked(zi) ? '' : 'lockrow'}"><td>${ZONES[zi].ico} ${ZONES[zi].n}${unlocked(zi) ? '' : ' 🔒' + ZONES[zi].lvl}</td><td>${CROPS.filter(c => c.zi === zi).map(c => `${c.e} ${c.n} <small>${fmtT(growTime(c) * 3)}</small>${S.cropH[c.id] ? ' ✅' : ''}`).join(' · ')}</td></tr>`).join('')}</table></div>`, `<h3 id="g2">🌾 2. The wolf's farm</h3><div class="box gstep">
      <p class="sub">The farm is right <b>below the den</b>. Everything is done by walking on the plots, no button to look for.</p>
      <div class="gflow"><span>🌱<small>Walk on an empty plot: you plant</small></span>➜<span>💧<small>Fill the watering can at the well, walk on the sprout: you water</small></span>➜<span>⏳<small>Water once: it grows on its own in ${fmtT(growTime() * 3)}</small></span>➜<span>🌾<small>When the wheat is golden, walk on it to harvest</small></span></div>
      <p>${ck(plantedEver)} Plant · ${ck(S.stats.water)} Water · ${ck(S.stats.harvest)} Harvest</p>
      <p>💡 A drop 💧 above a plot = it is thirsty. A blue bar = it is growing. ✨ = ready to harvest.</p>
      <p>💡 The watering can holds ${canCap()} drops; watering a crop costs 3 (only once for its whole growth). Stay near the <b>well</b> (right of the farm) to fill it.</p>
      <p>💡 In the <b>🌾 Farm</b> tab: buy plots, upgrade the watering can, the fertilizer, the scythe, and recruit <b>animal helpers</b> that work even when you are away.</p>
      <p>🌟 Each harvest has a small chance to give <b>Golden wheat</b>, a legendary resource.</p>
      <p>🗺️ <b>Regional fields</b>: each territory (except the Village and the Market) has its own field with a well. You grow the region's crops there, with a <b>+1 local bonus</b> on each harvest. Your village farm can plant every unlocked crop.</p>
      <p>🌱 <b>Change seeds</b>: walk up to a field's sign and click "Seeds", or pick them in the 🌾 Farm tab.</p>
      <table class="gtab"><tr><th>Territory</th><th>Crops (total growth time)</th></tr>${[...new Set(CROPS.map(c => c.zi))].map(zi => `<tr class="${unlocked(zi) ? '' : 'lockrow'}"><td>${ZONES[zi].ico} ${ZONES[zi].n}${unlocked(zi) ? '' : ' 🔒' + ZONES[zi].lvl}</td><td>${CROPS.filter(c => c.zi === zi).map(c => `${c.e} ${c.n} <small>${fmtT(growTime(c) * 3)}</small>${S.cropH[c.id] ? ' ✅' : ''}`).join(' · ')}</td></tr>`).join('')}</table></div>`);
    h += L(`<h3 id="g3">🏭 3. Les ateliers</h3><div class="box gstep">
      <p class="sub">Les ateliers sont alignés <b>au-dessus de la tanière</b>. Approche-toi de leur porte et clique sur le bouton qui apparaît (ou Entrée), ou ouvre l'onglet <b>🏭 Ateliers</b> depuis n'importe où.</p>
      ${BUILDINGS.map(b => `<p>${ck(S.works[b.id])} ${b.e} <b>${b.n}</b> — tanière niv ${b.den} · ${fmt(b.c)} 🪙 ${b.w} 🪵${b.s ? ' ' + b.s + ' 🪨' : ''} · ${{ moulin: 'blé → farine', boulangerie: 'pains, bretzels, croissants', patisserie: 'biscuits, gâteaux, tartes, donuts', cuisine: 'sandwichs, pizzas, burgers', restaurant: 'vend tout seul ton surplus de recettes (au-delà de 10) à 160 % de leur prix', atelier: 'recettes secrètes et légendaires' }[b.id]}</p>`).join('')}
      <p>💡 Choisis une recette et clique sur <b>Lancer</b> : les ingrédients sont pris dans le garde-manger, la recette cuit pendant que tu joues (et même hors ligne, 8 h max), puis arrive dans le garde-manger.</p>
      <p>💡 Plusieurs recettes peuvent attendre dans la file. Améliorer un atelier le rend plus rapide et allonge sa file.</p></div>`, `<h3 id="g3">🏭 3. The workshops</h3><div class="box gstep">
      <p class="sub">The workshops are lined up <b>above the den</b>. Walk up to their door and click the button that appears (or Enter), or open the <b>🏭 Workshops</b> tab from anywhere.</p>
      ${BUILDINGS.map(b => `<p>${ck(S.works[b.id])} ${b.e} <b>${b.n}</b> — den level ${b.den} · ${fmt(b.c)} 🪙 ${b.w} 🪵${b.s ? ' ' + b.s + ' 🪨' : ''} · ${{ moulin: 'wheat → flour', boulangerie: 'breads, pretzels, croissants', patisserie: 'cookies, cakes, tarts, donuts', cuisine: 'sandwiches, pizzas, burgers', restaurant: 'sells your surplus recipes (beyond 10) on its own at 160% of their price', atelier: 'secret and legendary recipes' }[b.id]}</p>`).join('')}
      <p>💡 Pick a recipe and click <b>Start</b>: the ingredients are taken from the pantry, the recipe cooks while you play (even offline, 8 h max), then arrives in the pantry.</p>
      <p>💡 Several recipes can wait in the queue. Upgrading a workshop makes it faster and lengthens its queue.</p></div>`);
    h += L(`<h3 id="g4">📕 4. Les recettes</h3><div class="box gstep"><p class="sub">Toutes les recettes sont dans le <b>📕 Livre</b>. Une recette s'y inscrit la première fois que tu la prépares.</p>
      <p class="sub"><b>Chaîne de production</b> : récolte ➜ atelier ➜ produit transformé ➜ vente, restaurant ou nouvelle recette. Ex. : 🌾 Blé ➜ 🥣 Farine ➜ 🍞 Pain ➜ 🥪 Sandwich · 🌽 Maïs ➜ 🍿 Pop-corn · 🫘 Cacao ➜ 🍫 Chocolat ➜ ☕ Chocolat chaud · 🫐 Baies ➜ 🥫 Confiture.</p>
      <table class="gtab"><tr><th>Recette</th><th>Ingrédients</th><th>Atelier</th></tr>${RECIPES.filter(r => r.tier < 2).map(r => `<tr class="${S.book[r.id] ? 'ok' : ''}"><td>${r.e} ${r.n}${r.tier === 1 ? ' <small>⭐ rare · parchemin ' + fmt(r.cost) + ' 🪙 · tanière ' + r.den + '</small>' : ''}</td><td>${Object.entries(r.in).map(([k, n]) => `${info(k).e} ${n > 1 ? n + '× ' : ''}${info(k).n}`).join(' + ')}</td><td>${BMAP[r.b].e} ${BMAP[r.b].n}</td></tr>`).join('')}</table>
      <p>⭐ <b>Recettes avancées</b> : achète leur parchemin dans le Livre (bouton « 📜 Parchemin »), puis prépare-les dans leur atelier.</p>
      <p>🔮 <b>Recettes secrètes</b> (8) : elles sont cachées. Chacune se cache dans un territoire : en l'explorant, tu finiras par trouver un <b>📜 parchemin violet</b> qui te la révèle. Les indices du Livre apparaissent quand tu as trouvé un ingrédient rare lié à la recette.</p>
      <p>👑 <b>Recettes légendaires</b> (5) : elles demandent des ingrédients de plusieurs régions et se préparent à l'Atelier légendaire : ${RECIPES.filter(r => r.tier === 3).map(r => `${r.e} ${r.n} (tanière ${r.den})`).join(', ')}.</p>
      <p>📜 Les recettes secrètes peuvent aussi se trouver en <b>explorant</b> : un parchemin violet apparaît parfois dans la région liée à la recette.</p>
      <p>🏆 Livre à 25 / 50 / 75 / 100 % = récompenses exclusives (skins, Toque d'or, titre de Grand Chef du Royaume).</p></div>`, `<h3 id="g4">📕 4. Recipes</h3><div class="box gstep"><p class="sub">All recipes are in the <b>📕 Book</b>. A recipe is written in it the first time you cook it.</p>
      <p class="sub"><b>Production chain</b>: harvest ➜ workshop ➜ processed product ➜ sale, restaurant or new recipe. E.g.: 🌾 Wheat ➜ 🥣 Flour ➜ 🍞 Bread ➜ 🥪 Sandwich · 🌽 Corn ➜ 🍿 Popcorn · 🫘 Cocoa ➜ 🍫 Chocolate ➜ ☕ Hot chocolate · 🫐 Berries ➜ 🥫 Jam.</p>
      <table class="gtab"><tr><th>Recipe</th><th>Ingredients</th><th>Workshop</th></tr>${RECIPES.filter(r => r.tier < 2).map(r => `<tr class="${S.book[r.id] ? 'ok' : ''}"><td>${r.e} ${r.n}${r.tier === 1 ? TR(` <small>⭐ rare · scroll ${fmt(r.cost)} 🪙 · den ${r.den}</small>`) : ''}</td><td>${Object.entries(r.in).map(([k, n]) => `${info(k).e} ${n > 1 ? n + '× ' : ''}${info(k).n}`).join(' + ')}</td><td>${BMAP[r.b].e} ${BMAP[r.b].n}</td></tr>`).join('')}</table>
      <p>⭐ <b>Advanced recipes</b>: buy their scroll in the Book ("📜 Scroll" button), then cook them in their workshop.</p>
      <p>🔮 <b>Secret recipes</b> (8): they are hidden. Each one hides in a territory: explore it and you'll eventually find a <b>📜 purple scroll</b> that reveals it. The Book's hints appear once you have found a rare ingredient linked to the recipe.</p>
      <p>👑 <b>Legendary recipes</b> (5): they need ingredients from several regions and are cooked in the Legendary workshop: ${RECIPES.filter(r => r.tier === 3).map(r => `${r.e} ${r.n} (den ${r.den})`).join(', ')}.</p>
      <p>📜 Secret recipes can also be found by <b>exploring</b>: a purple scroll sometimes appears in the region linked to the recipe.</p>
      <p>🏆 Book at 25 / 50 / 75 / 100% = exclusive rewards (skins, Golden toque, Grand Chef of the Realm title).</p></div>`);
    const fromWorld = { egg: L('Village, Ferme, poules 🐔', 'Village, Farm, hens 🐔'), honey: L('Ferme, Forêt, ruche 🐝', 'Farm, Forest, beehive 🐝'), milk: L('Marché, Ferme, vache 🐮', 'Market, Farm, cow 🐮'), cheese: L('Village, Marché, chèvre 🐐', 'Village, Market, goat 🐐'), strawberry: L('Ferme, Forêt, Collines', 'Farm, Forest, Hills'), cherries: L('Village, Forêt, Château', 'Village, Forest, Castle'), corn: L('Ferme, Collines', 'Farm, Hills'), steak: L('Marché, Ferme, Château, Volcan', 'Market, Farm, Castle, Volcano'), mushroom: L('Forêt, Montagne, Marais, Grotte', 'Forest, Mountain, Marsh, Cave') };
    h += L(`<h3 id="g5">🧺 5. Où trouver les ingrédients</h3><div class="box gstep">
      <p class="sub">Ramasse-les dans le monde puis rapporte-les au <b>dépôt</b> : ils vont au garde-manger. ${S.works.moulin ? '' : '<b>Construis d\'abord le Moulin</b> : avant lui, œufs, miel, lait… sont vendus au dépôt.'}</p>
      <table class="gtab"><tr><th>Ingrédient</th><th>Où ?</th></tr>
      <tr><td>🌾 Blé</td><td>Ta ferme</td></tr>
      ${Object.entries(fromWorld).map(([k, w]) => `<tr><td>${info(k).e} ${info(k).n}</td><td>${w}${CROPS.filter(c => c.out === k).map(c => ', 🌱 champ ' + ZONES[c.zi].n).join('')}</td></tr>`).join('')}
      ${Object.keys(ING).filter(k => k !== 'wheat').map(k => { const zs = ZONES.filter(z => (z.ings && z.ings.includes(k)) || z.legend === k).map(z => z.n); if (k === 'goldwheat') zs.push('récoltes de ta ferme'); CROPS.filter(c => c.out === k).forEach(c => zs.push('🌱 champ ' + ZONES[c.zi].n)); if (LEG_RES.includes(k)) zs.push('coffres d\'argent et d\'or'); return `<tr class="${S.seen[k] ? 'ok' : ''}"><td>${ING[k].e} ${ING[k].n}${ING[k].leg ? ' <small>légendaire</small>' : ''}</td><td>${zs.join(', ')}</td></tr>`; }).join('')}
      </table><p>💡 Le <b>Hibou explorateur</b> rapporte tout seul des ingrédients des territoires débloqués, et les <b>coffres rares</b> 🧰 en contiennent beaucoup.</p></div>`, `<h3 id="g5">🧺 5. Where to find ingredients</h3><div class="box gstep">
      <p class="sub">Pick them up in the world, then bring them to the <b>drop-off</b>: they go to the pantry. ${S.works.moulin ? '' : '<b>Build the Mill first</b>: before it, eggs, honey, milk… are sold at the drop-off.'}</p>
      <table class="gtab"><tr><th>Ingredient</th><th>Where?</th></tr>
      <tr><td>🌾 Wheat</td><td>Your farm</td></tr>
      ${Object.entries(fromWorld).map(([k, w]) => `<tr><td>${info(k).e} ${info(k).n}</td><td>${w}${CROPS.filter(c => c.out === k).map(c => `, 🌱 field ${ZONES[c.zi].n}`).join('')}</td></tr>`).join('')}
      ${Object.keys(ING).filter(k => k !== 'wheat').map(k => { const zs = ZONES.filter(z => (z.ings && z.ings.includes(k)) || z.legend === k).map(z => z.n); if (k === 'goldwheat') zs.push('your farm harvests'); CROPS.filter(c => c.out === k).forEach(c => zs.push(`🌱 field ${ZONES[c.zi].n}`)); if (LEG_RES.includes(k)) zs.push('silver and gold chests'); return `<tr class="${S.seen[k] ? 'ok' : ''}"><td>${ING[k].e} ${ING[k].n}${ING[k].leg ? TR(' <small>legendary</small>') : ''}</td><td>${zs.join(', ')}</td></tr>`; }).join('')}
      </table><p>💡 The <b>Explorer owl</b> brings back ingredients from unlocked territories on its own, and <b>rare chests</b> 🧰 contain lots of them.</p></div>`);
    h += L(`<h3 id="g6">🗺️ 6. Les territoires</h3><div class="box gstep"><p class="sub">Les territoires verrouillés sont couverts de brume. Agrandis la tanière pour les ouvrir.</p>
      ${ZONES.map((z, i) => `<p>${unlocked(i) ? '✅' : '🔒'} ${z.ico} <b>${z.n}</b> — tanière niv ${z.lvl}</p>`).join('')}</div>`, `<h3 id="g6">🗺️ 6. Territories</h3><div class="box gstep"><p class="sub">Locked territories are covered in mist. Expand the den to open them.</p>
      ${ZONES.map((z, i) => `<p>${unlocked(i) ? '✅' : '🔒'} ${z.ico} <b>${z.n}</b> — den level ${z.lvl}</p>`).join('')}</div>`);
    h += L(`<h3 id="g7">🐕 7. Les dangers</h3><div class="box gstep">
      <p>🐕 Les <b>chiens de garde</b> (un de plus tous les 2 niveaux de tanière) patrouillent (cercle rouge en pointillé = leur zone de vision). S'ils t'attrapent, ils volent la moitié de ton sac.</p>
      <p>🌿 Cache-toi dans les <b>buissons</b> : les chiens ne te voient plus. La ferme, les ateliers et le dépôt sont des zones sûres.</p>
      <p>⚡ <b>Ruée</b>${kh('Espace')} pour t'échapper · 🌭 <b>Leurre</b>${kh('E')} · 👻 <b>Ombre</b>${kh('R')} · 👃 <b>Flair</b>${kh('F')}. Les pouvoirs se débloquent dans 🎩 Garde-robe avec des os dorés 🦴.</p>
      <p>📢 Les <b>bonnes affaires</b> 🎁 et les <b>coffres</b> 🧰 apparaissent avec une flèche et un compte à rebours : fonce avant les habitants !</p></div>`, `<h3 id="g7">🐕 7. Dangers</h3><div class="box gstep">
      <p>🐕 <b>Guard dogs</b> (one more every 2 den levels) are on patrol (dotted red circle = their field of view). If they catch you, they steal half your bag.</p>
      <p>🌿 Hide in the <b>bushes</b>: the dogs can't see you anymore. The farm, the workshops and the drop-off are safe zones.</p>
      <p>⚡ <b>Dash</b>${kh('Space')} to escape · 🌭 <b>Lure</b>${kh('E')} · 👻 <b>Shadow</b>${kh('R')} · 👃 <b>Sniff</b>${kh('F')}. Powers are unlocked in the 🎩 Wardrobe with golden bones 🦴.</p>
      <p>📢 <b>Great deals</b> 🎁 and <b>chests</b> 🧰 appear with an arrow and a countdown: hurry before the locals!</p></div>`);
    h += L(`<h3 id="g8">📅 8. Revenir chaque jour</h3><div class="box gstep">
      <p>🎁 <b>Récompense de connexion</b> : une série de 7 jours, de plus en plus généreuse.</p>
      <p><b>Bébé loup</b> : reviens jouer 3 jours de suite et un louveteau viendra vivre dans la bergerie paillée, à droite de la route près de ta tanière. Il t'apporte 3 os dorés chaque jour quand tu lui rends visite. Il faut le <b>nourrir avec de la viande au moins tous les 2 jours</b> : elle s'achète chez le marchand ambulant (toujours en stock), puis on appuie sur « Nourrir le louveteau » dans la bergerie. Il ne s'en va jamais : s'il reste plus de 2 jours sans manger, il est affamé et ne t'apporte plus d'os dorés tant que tu ne l'as pas nourri.</p>
      <p><b>Trois louveteaux, trois rôles</b> : un nouveau louveteau arrive après 3, 6 puis 9 jours de suite. Le <b>rouge</b> ramasse les pièces de la pluie d'or, le <b>bleu</b> te suit et court après les chiens pour les faire fuir, le <b>vert</b>, l'assistant foufou, vient prendre ton butin et court le vendre à ta place (au moins 3 min entre deux voyages). Chacun t'apporte aussi 3 os dorés par jour. Entre deux sorties, ils rentrent <b>dormir dans la bergerie</b>. Un repas de viande nourrit toute la portée. Affamés (plus de 2 jours sans manger), ils restent dans leur nid jusqu'au prochain repas.</p>
      <p>📜 <b>3 quêtes par jour</b> + un coffre bonus quand elles sont toutes faites.</p>
      <p>🎉 <b>Un événement par jour</b> (aujourd'hui : ${EV.n}) et <b>un événement par semaine</b> (${WEV.n}) avec des points de saison 🎟️ et 3 paliers de récompenses.</p>
      <p>🐾 Tes <b>assistants</b>, tes <b>ateliers</b> et le <b>revenu passif de la tanière</b> continuent de travailler quand tu n'es pas là. Reviens récolter et relancer les recettes plusieurs fois par jour !</p>
      <p>🥇 Ta <b>renommée de chef</b> grandit avec tout ce que tu fais : regarde ton rang en haut de l'onglet 🏆 Succès.</p></div>`, `<h3 id="g8">📅 8. Come back every day</h3><div class="box gstep">
      <p>🎁 <b>Login reward</b>: a 7-day streak, more and more generous.</p>
      <p><b>Baby wolf</b>: come back and play 3 days in a row and a pup will come and live in the straw sheepfold, to the right of the road near your den. It brings you 3 golden bones every day when you visit. You must <b>feed it meat at least every 2 days</b>: buy it from the traveling merchant (always in stock), then press "Feed the pup" in the sheepfold. It never leaves: if it goes more than 2 days without food, it is starving and stops bringing golden bones until you feed it.</p>
      <p><b>Three pups, three roles</b>: a new pup arrives after 3, 6 and then 9 days in a row. The <b>red</b> one collects the gold rain coins, the <b>blue</b> one follows you and runs after dogs to scare them away, the <b>green</b> one, the goofy assistant, grabs your loot and runs to sell it for you (at least 3 min between two trips). Each one also brings you 3 golden bones a day. Between outings, they go back to <b>sleep in the sheepfold</b>. One meat meal feeds the whole litter. When starving (more than 2 days without food), they stay in their nest until their next meal.</p>
      <p>📜 <b>3 quests a day</b> + a bonus chest when they are all done.</p>
      <p>🎉 <b>One event per day</b> (today: ${EV.n}) and <b>one event per week</b> (${WEV.n}) with season points 🎟️ and 3 reward tiers.</p>
      <p>🐾 Your <b>helpers</b>, your <b>workshops</b> and the <b>den's passive income</b> keep working while you are away. Come back to harvest and restart recipes several times a day!</p>
      <p>🥇 Your <b>chef renown</b> grows with everything you do: check your rank at the top of the 🏆 Achievements tab.</p></div>`);
    h += L(`<h3 id="g9">🧩 9. Cadeaux, publicités et décorations</h3><div class="box gstep">
      <p>🎁 <b>Cadeaux de session</b> : en jouant, un cadeau arrive à 3, 4, 5… 10 minutes (du Petit Cadeau au Coffre Mythique), puis un coffre toutes les 10 minutes. Le bouton 🎁 sous tes ressources indique le temps restant.</p>
      <p>▶ <b>Publicités facultatives</b> : elles ne sont jamais obligatoires, mais font gagner beaucoup de temps : doubler une récolte, une vente, une quête ou la récompense du jour, remplir l'arrosoir, avancer les cultures de 10 min, terminer une recette ou une construction, ouvrir un coffre en plus, recevoir une graine rare, relancer le marchand ou une quête.</p>
      <p>🧩 <b>Chaque publicité donne 1 Fragment Déco.</b> Avec 10 / 50 / 200 / 500 fragments, installe des décorations communes, rares, épiques ou légendaires dans le Jardin du Royaume : elles donnent des bonus permanents (récolte, fabrication, XP, stockage, critique, découverte de recettes, objets rares).</p>
      <p>🦡 <b>Marchand ambulant</b> : à côté du jardin, tu lui achètes des graines rares 🔆, épiques 💠 (Tanière 4) et légendaires 🌟 (Tanière 8, contre des os), et des ingrédients rares. Ses offres changent toutes les 30 minutes.</p>
      <p>🌙 <b>Jour et nuit</b> : toutes les 10 minutes, la nuit tombe pendant environ 3 minutes (2 minutes de nuit noire). Les fenêtres des maisons, les lampadaires, le phare et les arbres magiques s'allument. Dans le noir, les chiens voient 20 % moins loin : c'est le bon moment pour voler !</p>
      <p>🌱 <b>Petits potagers</b> : il y en a 1 à 3 dans chaque région (46 en tout), avec une culture locale (blé au Village et au Marché). Ils sont gratuits, ont 2 parcelles et poussent comme tes champs : marche dessus pour planter, arroser et récolter pendant tes vols. Remplis ton arrosoir à n'importe quel puits.</p>
      <p>⏱️ <b>Commandes express</b> : toutes les minutes environ, un client apparaît près d'un point de dépôt (tanière ou relais) avec une commande chronométrée : voler des objets, apporter des récoltes ou des plats. Livre-la à temps pour une grosse prime en pièces et en os. Chaque commande réussie fait monter ta série (×1,5, ×2, ×2,5 puis ×3). Si tu rates, la série retombe à zéro, rien de plus.</p>
      <p>🔥 <b>Combo de butin</b> : ramasse des objets à moins de 2 secondes d'intervalle. Dès 3 objets, leur valeur passe à ×2, puis ×3 dès 6 et ×5 dès 10. Si un chien te poursuit pendant le combo, c'est « Butin chaud » : +50 % en plus. Le bonus est payé en pièces quand tu déposes ton sac.</p>
      <p>🌳 <b>Vergers magiques</b> : chaque graine spéciale devient un arbre magnifique dans son verger. Arrose-le, attends, puis reviens réclamer sa récolte. Après sa récolte, l'arbre disparaît : il faut replanter une graine. Chaque verger a 8 emplacements.</p>
      <p>✨ <b>Verger magique</b> (Village, à droite de ta ferme) : graine rare 🔆, 24 h, pièces.<br>💜 <b>Bosquet épique</b> (Forêt Profonde) : graine épique 💠, 48 h, environ 3 fois plus de pièces + des os.<br>👑 <b>Jardin légendaire</b> (pied du Château) : graine légendaire 🌟, 72 h, environ 8 fois plus de pièces + os, fragments 🧩 et une graine rare.</p>
      <p>🎎 <b>Territoires nature</b> (à gauche et en haut de la carte) : chacun a son verger, pour des graines rares, épiques, légendaires ou exceptionnelles.</p>
      <p>📅 <b>Calendrier de 30 jours</b> : coffre rare au jour 7, coffre épique au jour 14, décoration exclusive au jour 21, skin exclusif au jour 30.</p></div>`, `<h3 id="g9">🧩 9. Gifts, ads and decorations</h3><div class="box gstep">
      <p>🎁 <b>Session gifts</b>: while you play, a gift arrives at 3, 4, 5… 10 minutes (from the Small Gift to the Mythic Chest), then a chest every 10 minutes. The 🎁 button under your resources shows the time left.</p>
      <p>▶ <b>Optional ads</b>: they are never required, but save a lot of time: double a harvest, a sale, a quest or the daily reward, fill the watering can, speed up crops by 10 min, finish a recipe or a building, open one more chest, get a rare seed, bring back the merchant or replace a quest.</p>
      <p>🧩 <b>Each ad gives 1 Deco Fragment.</b> With 10 / 50 / 200 / 500 fragments, place common, rare, epic or legendary decorations in the Royal Garden: they give permanent bonuses (harvest, crafting, XP, storage, critical, recipe discovery, rare items).</p>
      <p>🦡 <b>Traveling merchant</b>: next to the garden, buy rare 🔆, epic 💠 (Den 4) and legendary 🌟 (Den 8, for bones) seeds from him, plus rare ingredients. His offers change every 30 minutes.</p>
      <p>🌙 <b>Day and night</b>: every 10 minutes, night falls for about 3 minutes (2 minutes of full darkness). House windows, street lamps, the lighthouse and the magic trees light up. In the dark, dogs see 20% less far: the perfect time to steal!</p>
      <p>🌱 <b>Small gardens</b>: there are 1 to 3 in each region (46 in total), with a local crop (wheat in the Village and the Market). They are free, have 2 plots and grow like your fields: walk on them to plant, water and harvest during your raids. Fill your watering can at any well.</p>
      <p>⏱️ <b>Express orders</b>: about every minute, a customer appears near a drop-off point (den or relay) with a timed order: steal items, bring crops or dishes. Deliver it in time for a big bonus in coins and bones. Each successful order raises your streak (×1.5, ×2, ×2.5 then ×3). If you miss, the streak drops back to zero, nothing more.</p>
      <p>🔥 <b>Loot combo</b>: pick up items less than 2 seconds apart. From 3 items their value becomes ×2, then ×3 from 6 and ×5 from 10. If a dog is chasing you during the combo, it's "Hot loot": +50% more. The bonus is paid in coins when you drop off your bag.</p>
      <p>🌳 <b>Magic orchards</b>: each special seed becomes a magnificent tree in its orchard. Water it, wait, then come back to claim its harvest. After its harvest the tree is gone: plant a new seed. Each orchard has 8 slots.</p>
      <p>✨ <b>Magic Orchard</b> (Village, right of your farm): rare seed 🔆, 24 h, coins.<br>💜 <b>Epic Grove</b> (Deep Forest): epic seed 💠, 48 h, about 3 times more coins + bones.<br>👑 <b>Legendary Garden</b> (foot of the Castle): legendary seed 🌟, 72 h, about 8 times more coins + bones, fragments 🧩 and a rare seed.</p>
      <p>🎎 <b>Nature territories</b> (left and top of the map): each one has its own orchard, for rare, epic, legendary or exceptional seeds.</p>
      <p>📅 <b>30-day calendar</b>: rare chest on day 7, epic chest on day 14, exclusive decoration on day 21, exclusive skin on day 30.</p></div>`);
  }
  if (curPanel === 'decos') {
    const next = DECOS.filter(d => d.cost > 0 && !S.decos[d.id]).sort((a, b) => a.cost - b.cost)[0];
    h += L(`<div class="box den-head"><div class="den-ico">🧩</div><div style="flex:1"><h2>${fmt(S.frag || 0)} Fragments Déco</h2>
      <p class="sub">1 publicité regardée = <b>1 fragment</b> (les cadeaux en donnent aussi). Les décorations donnent des <b>bonus permanents</b> et s'installent dans le Jardin du Royaume.</p>
      ${next ? `<div class="pbar" style="height:14px"><i style="width:${Math.min(100, (S.frag || 0) / next.cost * 100)}%"></i></div><small>Prochaine : ${next.e} ${next.n} (${S.frag || 0}/${next.cost})</small>` : ''}</div></div>
      <p class="sub" style="margin:8px 0">Commune 10 🧩 · Rare 50 · Épique 200 · Légendaire 500. Les publicités sont toujours facultatives.</p><div class="grid">`, `<div class="box den-head"><div class="den-ico">🧩</div><div style="flex:1"><h2>${fmt(S.frag || 0)} Deco Fragments</h2>
      <p class="sub">1 ad watched = <b>1 fragment</b> (gifts give some too). Decorations give <b>permanent bonuses</b> and are placed in the Royal Garden.</p>
      ${next ? `<div class="pbar" style="height:14px"><i style="width:${Math.min(100, (S.frag || 0) / next.cost * 100)}%"></i></div><small>Next: ${next.e} ${next.n} (${S.frag || 0}/${next.cost})</small>` : ''}</div></div>
      <p class="sub" style="margin:8px 0">Common 10 🧩 · Rare 50 · Epic 200 · Legendary 500. Ads are always optional.</p><div class="grid">`);
    const tot = ['harvest', 'craft', 'xp', 'storage', 'crit', 'disc', 'rare'].map(k => [k, deco(k)]).filter(x => x[1] > 0);
    for (const d of DECOS) {
      const own = S.decos[d.id];
      h += `<div class="ucard ${own ? 'eq' : ''}" style="border-color:${DECO_COL[d.r]}"><div class="top"><div class="ic">${d.e}</div><div><b>${d.n}</b><div class="lv" style="color:${DECO_COL[d.r]}">${decoRar(d.r)}</div></div></div><div class="d">${d.d}</div>
        ${own ? L('<button class="btn small" disabled>✅ Installée</button>', '<button class="btn small" disabled>✅ Placed</button>') : d.cost < 0 ? `<button class="btn small" disabled>🔒 ${d.lock}</button>` : `<button class="btn small purple" data-act="buydeco" data-id="${d.id}" ${S.frag >= d.cost ? '' : 'disabled'}>🧩 ${d.cost}</button>`}</div>`;
    }
    h += `</div>${tot.length ? L(`<h3>Bonus actifs</h3><div class="row">${tot.map(([k, v]) => `<span class="cost">${{ harvest: '🌾 Récolte', craft: '🏭 Fabrication', xp: '⭐ XP', storage: '🎒 Stockage', crit: '💥 Critique', disc: '📜 Découverte', rare: '💎 Objets rares' }[k]} +${Math.round(v * 100)} %</span>`).join('')}</div>`, `<h3>Active bonuses</h3><div class="row">${tot.map(([k, v]) => `<span class="cost">${{ harvest: '🌾 Harvest', craft: '🏭 Crafting', xp: '⭐ XP', storage: '🎒 Storage', crit: '💥 Critical', disc: '📜 Discovery', rare: '💎 Rare items' }[k]} +${Math.round(v * 100)}%</span>`).join('')}</div>`) : ''}`;
  }
  if (curPanel === 'farm') {
    const FLa = fieldList(true).filter(f => !f.patch);
    const allP = fieldList().flatMap(f => f.plots.slice(0, f.own));
    const thirsty = allP.filter(p => p.s >= 0 && p.s < 3 && !p.w).length, ready = allP.filter(p => p.s === 3).length, dead = allP.filter(p => p.s === 4).length, wilt = allP.filter(p => p.s === 3 && (p.age || 0) > rotTime(cropOf(p)) * WILT).length;
    h += L(`<div class="box den-head"><div class="den-ico">🌾</div><div style="flex:1"><h2>Ferme & champs</h2>
      <p class="sub">💧 ${S.water}/${canCap()} · ${thirsty} parcelle${thirsty > 1 ? 's' : ''} assoiffée${thirsty > 1 ? 's' : ''} · ${ready} prête${ready > 1 ? 's' : ''} à récolter${wilt ? ` · <b style="color:#c0502e">⚠️ ${wilt} en train de faner</b>` : ''}${dead ? ` · <b style="color:#8a6a3a">🥀 ${dead} fanée${dead > 1 ? 's' : ''} à arracher</b>` : ''} · ${Object.keys(S.cropH).length}/${CROPS.length} cultures découvertes</p>
      <p class="sub">Marche sur une parcelle : elle est plantée, arrosée ou récoltée. Choisis la semence de chaque champ ci-dessous. Culture locale dans un champ régional = <b>+1 par récolte</b>.</p>
      <p class="sub">⏳ Une récolte mûre ne t'attend pas indéfiniment : si tu ne la ramasses pas, elle fane au bout de <b>15 heures</b> (⚠️ pendant les 30 dernières minutes). Une culture fanée ne rapporte rien et doit être arrachée avant de replanter. Le hérisson de la ferme récolte et arrache les cultures fanées pour toi.</p>
      <p class="sub">🌱 <b>${fieldList().filter(f => f.patch).length} petits potagers</b> sont ouverts dans tes régions (2 parcelles gratuites chacun) : récolte-les en passant pendant tes vols. Approche-toi de leur panneau pour changer de graine.</p></div></div>
      <div class="row" style="margin-top:10px"><button class="btn purple small" data-act="rain" ${thirsty && G.time - (G.lastRainAd || -999) > 180 ? '' : 'disabled'}>🌧️ Pluie magique sur tous les champs ▶ pub</button>
      <button class="btn purple small" data-act="grow10" ${allP.some(p => p.s >= 0 && p.s < 3) && G.time - (G.lastGrowAd || -999) > 180 ? '' : 'disabled'}>⏩ Avancer toutes les cultures de 10 min ▶ pub</button>
      <button class="btn purple small" data-act="seedad" ${G.time - (G.lastSeedAd || -999) > 300 ? '' : 'disabled'}>🔆 Graine rare gratuite ▶ pub</button>
      <button class="btn small" data-act="jump" data-id="s-orch">🌳 Vergers magiques</button></div>`, `<div class="box den-head"><div class="den-ico">🌾</div><div style="flex:1"><h2>Farm & fields</h2>
      <p class="sub">💧 ${S.water}/${canCap()} · ${thirsty} thirsty plot${thirsty > 1 ? 's' : ''} · ${ready} ready to harvest${wilt ? ` · <b style="color:#c0502e">⚠️ ${wilt} wilting</b>` : ''}${dead ? ` · <b style="color:#8a6a3a">🥀 ${dead} wilted, to pull up</b>` : ''} · ${Object.keys(S.cropH).length}/${CROPS.length} crops discovered</p>
      <p class="sub">Walk on a plot: it gets planted, watered or harvested. Choose each field's seeds below. Local crop in a regional field = <b>+1 per harvest</b>.</p>
      <p class="sub">⏳ A ripe harvest won't wait forever: if you don't pick it up, it wilts after <b>15 hours</b> (⚠️ in the last 30 minutes). A wilted crop gives nothing and must be pulled up before replanting. The farm hedgehog harvests and pulls up wilted crops for you.</p>
      <p class="sub">🌱 <b>${fieldList().filter(f => f.patch).length} small gardens</b> are open in your regions (2 free plots each): harvest them as you pass by during your raids. Walk up to their sign to change seeds.</p></div></div>
      <div class="row" style="margin-top:10px"><button class="btn purple small" data-act="rain" ${thirsty && G.time - (G.lastRainAd || -999) > 180 ? '' : 'disabled'}>🌧️ Magic rain on all fields ▶ ad</button>
      <button class="btn purple small" data-act="grow10" ${allP.some(p => p.s >= 0 && p.s < 3) && G.time - (G.lastGrowAd || -999) > 180 ? '' : 'disabled'}>⏩ Speed up all crops by 10 min ▶ ad</button>
      <button class="btn purple small" data-act="seedad" ${G.time - (G.lastSeedAd || -999) > 300 ? '' : 'disabled'}>🔆 Free rare seed ▶ ad</button>
      <button class="btn small" data-act="jump" data-id="s-orch">🌳 Magic orchards</button></div>`);
    h += orchardHTML();
    h += L(`<h3>Champs</h3>`, `<h3>Fields</h3>`);
    for (const f of FLa) {
      const lock = f.id !== 'home' && !unlocked(f.zi), N = f.id === 'home' ? PLOT_N : FIELD_N;
      const cs = f.id === 'home' ? CROPS : CROPS.filter(c => c.zi === f.zi);
      h += `<div class="wcard ${lock ? 'locked' : ''}"><div class="top"><div class="ic">${f.id === 'home' ? '🏡' : ZONES[f.zi].ico}</div><div style="flex:1"><b>${f.name}</b> <span class="lv">${lock ? L('🔒 Tanière niv ', '🔒 Den level ') + ZONES[f.zi].lvl : L(`${f.own}/${N} parcelles`, `${f.own}/${N} plots`)}</span></div>
        ${!lock && f.own < N ? (() => { const c2 = f.id === 'home' ? plotCost(f.own) : fieldPlotCost(f.zi, f.own); return L(`<button class="btn small orange" data-act="buyplot" data-id="${f.id}" ${S.coins >= c2 ? '' : 'disabled'}>＋ Parcelle 🪙 ${fmt(c2)}</button>${S.coins < c2 && nowMs() > (S.adCD.plot || 0) ? `<button class="btn small purple" data-act="plotad" data-id="${f.id}">▶ Débloquer maintenant (pub)</button>` : ''}`, `<button class="btn small orange" data-act="buyplot" data-id="${f.id}" ${S.coins >= c2 ? '' : 'disabled'}>＋ Plot 🪙 ${fmt(c2)}</button>${S.coins < c2 && nowMs() > (S.adCD.plot || 0) ? `<button class="btn small purple" data-act="plotad" data-id="${f.id}">▶ Unlock now (ad)</button>` : ''}`); })() : ''}</div>
        <div class="row">${cs.map(c => { const av = f.id === 'home' ? cropAvail(c) : !lock; return `<button class="seed ${f.sel === c.id ? 'on' : ''}" data-act="seed" data-id="${f.id}:${c.id}" ${av ? '' : 'disabled'} title="${c.n}">${c.e}<small>${av ? c.n : '🔒'}</small><i>${fmtT(growTime(c) * 3)}</i></button>`; }).join('')}</div></div>`;
    }
    h += L(`<h3>Outils de la ferme</h3><div class="grid">`, `<h3>Farm tools</h3><div class="grid">`);
    for (const u of FARM_UPG) {
      const l = S.fupg[u.id], cst = fupgCost(u, l);
      h += `<div class="ucard"><div class="top"><div class="ic">${u.e}</div><div><b>${u.n}</b><div class="lv">${L('Niv', 'Lv')} ${l}/${u.max}</div></div></div><div class="d">${u.d(l)} → <b>${u.d(l + 1)}</b></div>
        ${l >= u.max ? '<button class="btn small" disabled>MAX</button>' : `<button class="btn small" data-act="fupg" data-id="${u.id}" ${S.coins >= cst ? '' : 'disabled'}>🪙 ${fmt(cst)}</button>`}</div>`;
    }
    h += L(`</div><h3>Assistants animaux <small style="font-weight:600">(travaillent même quand tu n'es pas là, 8 h max)</small></h3><div class="grid">`, `</div><h3>Animal helpers <small style="font-weight:600">(work even when you are away, 8 h max)</small></h3><div class="grid">`);
    for (const hp of HELPERS) {
      const n = S.helpers[hp.id] || 0, cst = helperCost(hp, n), lock = S.den < hp.den;
      const rate = n ? (hp.prod ? L(`1 ${info(hp.prod).e} toutes les ${Math.round(hp.int / n)} s`, `1 ${info(hp.prod).e} every ${Math.round(hp.int / n)} s`) : (hp.fixed ? L(`arrose tout toutes les 20 min · prochain dans ${fmtT(Math.max(0, hp.int - (S.hacc[hp.id] || 0)))}`, `waters everything every 20 min · next in ${fmtT(Math.max(0, hp.int - (S.hacc[hp.id] || 0)))}`) : L(`agit toutes les ${Math.round(hp.int / n)} s`, `acts every ${Math.round(hp.int / n)} s`))) : hp.d;
      const full = n && helperFull(hp), capTxt = hp.prod ? L(`s'arrête à ${AUTO_CAP} ${info(hp.prod).e} en stock`, `stops at ${AUTO_CAP} ${info(hp.prod).e} in stock`) : hp.id === 'squirrel' ? L(`s'arrête à ${FLOUR_CAP} farines et garde ${WHEAT_KEEP} 🌾`, `stops at ${FLOUR_CAP} flour and keeps ${WHEAT_KEEP} 🌾`) : hp.id === 'hedgehog' ? L(`ne récolte plus une culture au-delà de ${CROP_CAP} en stock`, `stops harvesting a crop above ${CROP_CAP} in stock`) : hp.id === 'owl' ? L(`rien au-delà de ${AUTO_CAP} par ingrédient`, `nothing above ${AUTO_CAP} per ingredient`) : '';
      h += `<div class="ucard ${n ? 'eq' : ''}"><div class="top"><div class="ic">${hp.e}</div><div><b>${hp.n}</b><div class="lv">${n}/${hp.max}</div></div></div><div class="d">${hp.d}${n ? ' · ' + rate : ''}${capTxt ? `<br><small>${capTxt}</small>` : ''}${full ? `<br><b style="color:#b5651d">${L('⏸ En pause : stock plein', '⏸ Paused: stock full')}</b>` : ''}</div>
        ${n >= hp.max ? '<button class="btn small" disabled>MAX</button>' : lock ? L(`<button class="btn small" disabled>🔒 Tanière niv ${hp.den}</button>`, `<button class="btn small" disabled>🔒 Den level ${hp.den}</button>`) : `<button class="btn small orange" data-act="helper" data-id="${hp.id}" ${S.coins >= cst ? '' : 'disabled'}>${n ? L('Recruter +1', 'Recruit +1') : L('Recruter', 'Recruit')} · 🪙 ${fmt(cst)}</button>`}</div>`;
    }
    h += `</div>`;
  }
  if (curPanel === 'works') {
    h += L(`<div class="steps"><div><b>1</b>🌾<span>Récolte ou ramasse les ingrédients</span></div><div><b>2</b>▶<span>Clique « Fabriquer » sur une recette</span></div><div><b>3</b>🧺<span>Le produit arrive au garde-manger : vends-le ou sers-le au restaurant</span></div></div>`, `<div class="steps"><div><b>1</b>🌾<span>Harvest or pick up ingredients</span></div><div><b>2</b>▶<span>Click "Make" on a recipe</span></div><div><b>3</b>🧺<span>The product goes to the pantry: sell it or serve it at the restaurant</span></div></div>`);
    const built = BUILDINGS.filter(b => S.works[b.id]), notBuilt = BUILDINGS.filter(b => !S.works[b.id]);
    if (!built.length) h += L(`<p class="sub" style="margin:10px 0">Tu n'as encore aucun atelier. Commence par construire le <b>🌀 Moulin</b> ci-dessous : il transforme le blé en farine.</p>`, `<p class="sub" style="margin:10px 0">You don't have any workshop yet. Start by building the <b>🌀 Mill</b> below: it turns wheat into flour.</p>`);
    for (const b of built) {
      const w = S.works[b.id];
      h += L(`<div class="wcard" id="w-${b.id}"><div class="top"><div class="ic">${b.e}</div><div style="flex:1"><b>${b.n}</b> <span class="lv">Niveau ${w.lvl}/5</span><br><small>${b.id === 'restaurant' ? 'Vend tout seul ton surplus (au-delà de 10)' : `${w.jobs.length ? w.jobs.length + ' recette' + (w.jobs.length > 1 ? 's' : '') + ' en cours' : 'Rien en cours'} · jusqu'à ${workQueue(b.id)} à la suite`}</small></div></div>`, `<div class="wcard" id="w-${b.id}"><div class="top"><div class="ic">${b.e}</div><div style="flex:1"><b>${b.n}</b> <span class="lv">Level ${w.lvl}/5</span><br><small>${b.id === 'restaurant' ? 'Sells your surplus on its own (beyond 10)' : `${w.jobs.length ? `${w.jobs.length} recipe(s) in progress` : 'Nothing in progress'} · up to ${workQueue(b.id)} in a row`}</small></div></div>`);
      if (w.build > 0) { h += L(`<div class="buildbar">🔨 Construction en cours : <b>${fmtT(w.build)}</b><div class="pbar"><i style="width:${100 - w.build / buildTime(b.id, 0) * 100}%"></i></div><small>Attends la fin, ou termine tout de suite :</small><button class="btn small purple" data-act="buildad" data-id="${b.id}">⚡ Terminer maintenant ▶ pub</button></div></div>`, `<div class="buildbar">🔨 Building: <b>${fmtT(w.build)}</b><div class="pbar"><i style="width:${100 - w.build / buildTime(b.id, 0) * 100}%"></i></div><small>Wait for it to finish, or finish it right now:</small><button class="btn small purple" data-act="buildad" data-id="${b.id}">⚡ Finish now ▶ ad</button></div></div>`); continue; }
      if (b.id === 'restaurant') {
        const menu = restoMenu();
        h += L(`<p class="sub">Un client arrive toutes les <b>${fmtT(restoInterval())}</b> et achète tout seul ta meilleure recette en stock, à <b>160 %</b> de son prix${WEV.resto ? ' (+30 % cette semaine)' : ''}. Il <b>garde toujours ${RESTO_KEEP} exemplaires de chaque recette</b> pour tes fabrications et ne vend que le surplus (bouton « Garder » au Garde-manger pour n'en vendre aucun). Clients servis : <b>${fmt(S.stats.restoSold || 0)}</b>.</p>
          <p class="sub">À vendre : ${menu.length ? menu.map(k => `${RMAP[k].e} ${RMAP[k].n} ×${S.inv[k] - RESTO_KEEP}`).join(', ') : '<i>rien pour l\'instant : fabrique des recettes dans les autres ateliers !</i>'}</p>`, `<p class="sub">A customer arrives every <b>${fmtT(restoInterval())}</b> and buys your best recipe in stock on their own, at <b>160%</b> of its price${WEV.resto ? ' (+30% this week)' : ''}. It <b>always keeps ${RESTO_KEEP} of each recipe</b> for your crafting and only sells the surplus ("Keep" button in the Pantry to sell none). Customers served: <b>${fmt(S.stats.restoSold || 0)}</b>.</p>
          <p class="sub">For sale: ${menu.length ? menu.map(k => `${RMAP[k].e} ${RMAP[k].n} ×${S.inv[k] - RESTO_KEEP}`).join(', ') : '<i>nothing yet: make recipes in the other workshops!</i>'}</p>`);
      } else {
        if (w.jobs.length) {
          h += `<div class="jobs">`;
          w.jobs.forEach((j, ji) => { const r = RMAP[j.r]; h += `<div class="job">${r.e}<small style="min-width:110px">${ji ? L('En attente', 'Waiting') : r.n}${j.auto ? ' 🐿️' : ''}</small><div class="pbar"><i data-jobbar="${b.id}-${ji}" style="width:${ji ? 0 : Math.min(100, j.p / r.t * 100)}%"></i></div>${ji === 0 && r.t - j.p > 15 ? L(`<button class="btn purple small" data-act="speed" data-id="${b.id}">⏩ Finir ▶ pub</button>`, `<button class="btn purple small" data-act="speed" data-id="${b.id}">⏩ Finish ▶ ad</button>`) : ''}</div>`; });
          h += `</div>`;
        }
        const full = w.jobs.length >= workQueue(b.id), soon = [], scrolls = [];
        let secrets = 0;
        for (const r of RECIPES.filter(x => x.b === b.id)) {
          if (r.tier === 2 && !recipeAvail(r)) { secrets++; continue; }
          const lz = ingLock(r.id);
          if (lz != null) { soon.push(L(`<span class="soon">${r.e} ${r.n} <small>🔒 ${ZONES[lz].n} (tanière ${ZONES[lz].lvl})</small></span>`, `<span class="soon">${r.e} ${r.n} <small>🔒 ${ZONES[lz].n} (den ${ZONES[lz].lvl})</small></span>`)); continue; }
          if (r.tier === 3 && !recipeAvail(r)) { soon.push(L(`<span class="soon">${r.e} ${r.n} <small>👑 tanière ${r.den}</small></span>`, `<span class="soon">${r.e} ${r.n} <small>👑 den ${r.den}</small></span>`)); continue; }
          if (r.tier === 1 && !recipeAvail(r)) { scrolls.push(r); continue; }
          const miss = Object.entries(r.in).filter(([k, n]) => invQ(k) < n);
          h += L(`<div class="rec2 ${miss.length ? 'miss' : 'ok'}"><div class="re">${r.e}</div><div style="flex:1"><b>${r.n}</b> <small>· ⏱ ${fmtT(r.t / workSpeed(b.id))} · se vend ${fmt(r.v)} 🪙</small>
            <div class="needs">Il faut : ${Object.entries(r.in).map(([k, n]) => `<span class="need ${invQ(k) < n ? 'no' : 'yes'}">${n} × ${info(k).e} ${info(k).n} <i>(tu as ${invQ(k)})</i></span>`).join(' ')}</div>
            ${miss.length ? `<div class="hint">💡 ${info(miss[0][0]).n} : ${ingHint(miss[0][0])}</div>` : ''}</div>
            <button class="btn ${miss.length || full ? '' : 'go'}" data-act="craft" data-id="${r.id}" ${!miss.length && !full ? '' : 'disabled'}>${full ? 'File pleine' : miss.length ? `Il manque ${miss[0][1] - invQ(miss[0][0])} ${info(miss[0][0]).e}` : '▶ Fabriquer'}</button></div>`, `<div class="rec2 ${miss.length ? 'miss' : 'ok'}"><div class="re">${r.e}</div><div style="flex:1"><b>${r.n}</b> <small>· ⏱ ${fmtT(r.t / workSpeed(b.id))} · sells for ${fmt(r.v)} 🪙</small>
            <div class="needs">Needs: ${Object.entries(r.in).map(([k, n]) => `<span class="need ${invQ(k) < n ? 'no' : 'yes'}">${n} × ${info(k).e} ${info(k).n} <i>(you have ${invQ(k)})</i></span>`).join(' ')}</div>
            ${miss.length ? `<div class="hint">💡 ${info(miss[0][0]).n}: ${ingHint(miss[0][0])}</div>` : ''}</div>
            <button class="btn ${miss.length || full ? '' : 'go'}" data-act="craft" data-id="${r.id}" ${!miss.length && !full ? '' : 'disabled'}>${full ? 'Queue full' : miss.length ? `Missing ${miss[0][1] - invQ(miss[0][0])} ${info(miss[0][0]).e}` : '▶ Make'}</button></div>`);
        }
        if (scrolls.length) h += L(`<div class="soonbox">📜 <b>À débloquer avec un parchemin</b> (onglet 📕 Livre) : ${scrolls.map(r => `<span class="soon">${r.e} ${r.n} <small>${fmt(r.cost)} 🪙</small></span>`).join(' ')}</div>`, `<div class="soonbox">📜 <b>Unlock with a scroll</b> (📕 Book tab): ${scrolls.map(r => `<span class="soon">${r.e} ${r.n} <small>${fmt(r.cost)} 🪙</small></span>`).join(' ')}</div>`);
        if (soon.length) h += L(`<div class="soonbox">🔜 <b>Plus tard</b> : ${soon.join(' ')}</div>`, `<div class="soonbox">🔜 <b>Later</b>: ${soon.join(' ')}</div>`);
        if (secrets) h += L(`<div class="soonbox">❓ <b>${secrets} recette${secrets > 1 ? 's' : ''} secrète${secrets > 1 ? 's' : ''}</b> à découvrir avec les parchemins violets cachés dans les territoires.</div>`, `<div class="soonbox">❓ <b>${secrets} secret recipe${secrets > 1 ? 's' : ''}</b> to discover with the purple scrolls hidden in the territories.</div>`);
      }
      if (w.up > 0) h += L(`<div class="buildbar">⬆️ Amélioration vers le niveau ${w.lvl + 1} : <b>${fmtT(w.up)}</b> (la production continue) <button class="btn small purple" data-act="buildad" data-id="${b.id}">⚡ Terminer ▶ pub</button></div>`, `<div class="buildbar">⬆️ Upgrading to level ${w.lvl + 1}: <b>${fmtT(w.up)}</b> (production continues) <button class="btn small purple" data-act="buildad" data-id="${b.id}">⚡ Finish ▶ ad</button></div>`);
      else if (w.lvl < 5) {
        const uc = workUpCost(b, w.lvl), can = S.coins >= uc.c && S.wood >= uc.w && S.stone >= uc.s;
        h += L(`<div class="upbox"><div style="flex:1"><b>⬆️ Passer au niveau ${w.lvl + 1}</b><br><small>${b.id === 'restaurant' ? 'Clients plus fréquents' : '+20 % de vitesse et 1 place d\'attente en plus'} · ${fmtT(buildTime(b.id, w.lvl))} de travaux</small><div class="row" style="margin-top:4px">${costChip('🪙', uc.c, S.coins)}${costChip('🪵', uc.w, S.wood)}${uc.s ? costChip('🪨', uc.s, S.stone) : ''}</div></div>
          <button class="btn small ${can ? 'orange' : ''}" data-act="wup" data-id="${b.id}" ${can ? '' : 'disabled'}>${can ? 'Améliorer' : 'Pas assez'}</button></div>`, `<div class="upbox"><div style="flex:1"><b>⬆️ Upgrade to level ${w.lvl + 1}</b><br><small>${b.id === 'restaurant' ? 'More frequent customers' : '+20% speed and 1 more queue slot'} · ${fmtT(buildTime(b.id, w.lvl))} of work</small><div class="row" style="margin-top:4px">${costChip('🪙', uc.c, S.coins)}${costChip('🪵', uc.w, S.wood)}${uc.s ? costChip('🪨', uc.s, S.stone) : ''}</div></div>
          <button class="btn small ${can ? 'orange' : ''}" data-act="wup" data-id="${b.id}" ${can ? '' : 'disabled'}>${can ? 'Upgrade' : 'Not enough'}</button></div>`);
      }
      h += `</div>`;
    }
    if (notBuilt.length) {
      h += L(`<h3>🔨 Autres ateliers</h3>`, `<h3>🔨 Other workshops</h3>`);
      for (const b of notBuilt) {
        const can = S.den >= b.den, afford = S.coins >= b.c && S.wood >= b.w && S.stone >= b.s;
        const what = { moulin: L('blé → farine, tournesol → huile', 'wheat → flour, sunflower → oil'), boulangerie: L('pains, galettes, bretzels, croissants', 'breads, flatbreads, pretzels, croissants'), patisserie: L('biscuits, gâteaux, confitures, tartes', 'cookies, cakes, jams, tarts'), cuisine: L('sandwichs, pop-corn, frites, pizzas', 'sandwiches, popcorn, fries, pizzas'), restaurant: L('vend tes recettes tout seul', 'sells your recipes on its own'), atelier: L('recettes secrètes et légendaires', 'secret and legendary recipes') }[b.id];
        h += `<div class="wcard small2 ${can ? '' : 'locked'}" id="w-${b.id}"><div class="top"><div class="ic">${b.e}</div><div style="flex:1"><b>${b.n}</b><br><small>${what}</small></div>
          ${can ? `<div class="row">${costChip('🪙', b.c, S.coins)}${costChip('🪵', b.w, S.wood)}${b.s ? costChip('🪨', b.s, S.stone) : ''}<button class="btn small ${afford ? 'orange' : ''}" data-act="build" data-id="${b.id}" ${afford ? '' : 'disabled'}>${afford ? L('🔨 Construire', '🔨 Build') : L('Pas assez', 'Not enough')}</button></div>` : L(`<span class="cost">🔒 Tanière niveau ${b.den}</span>`, `<span class="cost">🔒 Den level ${b.den}</span>`)}</div></div>`;
      }
    }
  }
  if (curPanel === 'works') h += tbHTML();
  if (curPanel === 'pantry') {
    const keys = Object.keys(S.inv).filter(k => S.inv[k] > 0);
    const ings = keys.filter(k => !RMAP[k]).sort((a, b) => info(a).r - info(b).r), prods = keys.filter(k => RMAP[k]);
    h += L(`<div class="gnav" style="margin-top:0"><button class="btn small" data-act="jump" data-id="s-merch">🦡 Marchand ambulant</button></div><h2>🧺 Garde-manger</h2><p class="sub">Tes récoltes, ingrédients et recettes.${S.works.moulin ? '' : ' Tant que le Moulin n\'est pas construit, œufs, miel, lait… sont vendus au dépôt.'}</p>`, `<div class="gnav" style="margin-top:0"><button class="btn small" data-act="jump" data-id="s-merch">🦡 Traveling merchant</button></div><h2>🧺 Pantry</h2><p class="sub">Your crops, ingredients and recipes.${S.works.moulin ? '' : ' Until the Mill is built, eggs, honey, milk… are sold at the drop-off.'}</p>`);
    const row = (k, prod) => { const d = info(k), val = Math.round(d.v * (prod ? valMul() : 1)); return L(`<div class="rec">${d.e}<div style="flex:1"><b>${d.n}</b> <span class="cost">×${fmt(S.inv[k])}</span><br><small style="color:${RARITY[d.r || 0].c}">${prod ? TIER_N[RMAP[k].tier] : RARITY[d.r || 0].n}</small> <small>· ${fmt(val)} 🪙 pièce</small></div>
      ${prod ? `<button class="btn small ${S.keep[k] ? 'red' : 'ghost'}" data-act="keep" data-id="${k}" title="Le restaurant ne vendra pas cette recette">${S.keep[k] ? '🔒 Gardé' : 'Garder'}</button>` : ''}
      ${SEEDS_SP.includes(k) ? `<span class="cost">🌳 À planter : ${ORCHS.find(o => o.seed === k).n}</span>` : `<input class="qty" type="number" inputmode="numeric" min="1" max="${S.inv[k]}" value="1" data-qty="sell" data-id="${k}" aria-label="Quantité"><button class="btn small orange" data-act="selln" data-id="${k}">Vendre</button><button class="btn small orange" data-act="sellall" data-id="${k}">Tout</button>`}</div>`, `<div class="rec">${d.e}<div style="flex:1"><b>${d.n}</b> <span class="cost">×${fmt(S.inv[k])}</span><br><small style="color:${RARITY[d.r || 0].c}">${prod ? TIER_N[RMAP[k].tier] : RARITY[d.r || 0].n}</small> <small>· ${fmt(val)} 🪙 each</small></div>
      ${prod ? `<button class="btn small ${S.keep[k] ? 'red' : 'ghost'}" data-act="keep" data-id="${k}" title="${L('Le restaurant ne vendra pas cette recette', 'The restaurant won\'t sell this recipe')}">${S.keep[k] ? L('🔒 Gardé', '🔒 Kept') : L('Garder', 'Keep')}</button>` : ''}
      ${SEEDS_SP.includes(k) ? `<span class="cost">🌳 Plant in: ${ORCHS.find(o => o.seed === k).n}</span>` : `<input class="qty" type="number" inputmode="numeric" min="1" max="${S.inv[k]}" value="1" data-qty="sell" data-id="${k}" aria-label="Quantity"><button class="btn small orange" data-act="selln" data-id="${k}">Sell</button><button class="btn small orange" data-act="sellall" data-id="${k}">All</button>`}</div>`); };
    h += L(`<h3>🍽️ Recettes</h3>${prods.length ? prods.map(k => row(k, true)).join('') : '<p class="sub">Aucune recette en stock.</p>'}`, `<h3>🍽️ Recipes</h3>${prods.length ? prods.map(k => row(k, true)).join('') : '<p class="sub">No recipes in stock.</p>'}`);
    h += L(`<h3>🧺 Ingrédients</h3>${ings.length ? ings.map(k => row(k, false)).join('') : '<p class="sub">Vide. Récolte du blé et explore le monde !</p>'}`, `<h3>🧺 Ingredients</h3>${ings.length ? ings.map(k => row(k, false)).join('') : '<p class="sub">Empty. Harvest wheat and explore the world!</p>'}`);
  }
  if (curPanel === 'pantry') {
    checkMerchant();
    h += L(`<button class="btn purple small" data-act="tab" data-id="troc" style="margin:0 0 10px">🔄 Magasin de troc : échange tes produits</button>`, `<button class="btn purple small" data-act="tab" data-id="troc" style="margin:0 0 10px">🔄 Barter shop: trade your products</button>`);
    const left = Math.max(0, (S.merchant.t - nowMs()) / 1000);
    h += L(`<div class="box den-head" id="s-merch" style="margin-top:18px"><div class="den-ico">🦡</div><div style="flex:1"><h2>Marchand ambulant</h2><p class="sub">Achète-lui des ingrédients rares et des graines spéciales : <b>rares 🔆</b>, <b>épiques 💠</b> et <b>légendaires 🌟</b>. Chacune se plante dans son verger magique et devient un arbre qui donne des pièces. Il se trouve à côté du Jardin du Royaume.</p>
      <p class="sub">Nouvelles offres dans <b>${fmtT(left)}</b>.</p></div></div>
      <div class="row" style="margin:10px 0"><button class="btn purple small" data-act="merchreroll" ${G.time - (G.lastMerchAd || -999) > 120 ? '' : 'disabled'}>🔄 Faire revenir le marchand maintenant ▶ pub</button></div><div class="grid">`, `<div class="box den-head" id="s-merch" style="margin-top:18px"><div class="den-ico">🦡</div><div style="flex:1"><h2>Traveling merchant</h2><p class="sub">Buy rare ingredients and special seeds from him: <b>rare 🔆</b>, <b>epic 💠</b> and <b>legendary 🌟</b>. Each one is planted in its magic orchard and becomes a tree that gives coins. He stands next to the Royal Garden.</p>
      <p class="sub">New offers in <b>${fmtT(left)}</b>.</p></div></div>
      <div class="row" style="margin:10px 0"><button class="btn purple small" data-act="merchreroll" ${G.time - (G.lastMerchAd || -999) > 120 ? '' : 'disabled'}>🔄 Bring the merchant back now ▶ ad</button></div><div class="grid">`);
    if (S.pup || S.pupGone) { const mp = MEAT_PRICE();
      h += `<div class="ucard"><div class="top"><div class="ic"><img src="img/steak.png?v=${ART_V}" alt="" style="width:40px;height:40px;object-fit:contain"></div><div><b>${L('Viande pour le louveteau', 'Meat for the pup')}</b><div class="lv" style="color:#e2452f">${L(`Toujours en stock · tu en as ${S.pupMeat}`, `Always in stock · you have ${S.pupMeat}`)}</div></div></div>
        <p class="sub" style="margin:4px 0">${L('Un repas tient 2 jours. Va dans la bergerie et appuie sur « Nourrir le louveteau ».', 'One meal lasts 2 days. Go to the sheepfold and press "Feed the pup".')}</p>
        <div class="row"><button class="btn small orange" data-act="buymeat" data-id="1" ${S.coins >= mp ? '' : 'disabled'}>1 · 🪙 ${fmt(mp)}</button><button class="btn small orange" data-act="buymeat" data-id="3" ${S.coins >= mp * 3 ? '' : 'disabled'}>3 · 🪙 ${fmt(mp * 3)}</button></div></div>`; }
    S.merchant.offers.forEach((o, i) => {
      const d = info(o.k), have = o.cur === 'b' ? S.bones : S.coins;
      h += `<div class="ucard ${o.sold ? 'eq' : ''}"><div class="top"><div class="ic">${d.e}</div><div><b>${o.n} × ${d.n}</b><div class="lv" style="color:${RARITY[d.r || 0].c}">${RARITY[d.r || 0].n}</div></div></div>
        ${o.sold ? L('<button class="btn small" disabled>Vendu ✅</button>', '<button class="btn small" disabled>Sold ✅</button>') : `<button class="btn small orange" data-act="buyoffer" data-id="${i}" ${have >= o.price ? '' : 'disabled'}>${o.cur === 'b' ? '🦴' : '🪙'} ${fmt(o.price)}</button>`}</div>`;
    });
    h += `</div>`;
  }
  if (curPanel === 'cauldron') {
    if (!S.works.atelier) h += L(`<div class="box" style="text-align:center"><div style="font-size:60px">🧪</div><h2>Chaudron d'expérimentation</h2><p>Construis l'<b>Atelier légendaire</b> (tanière niveau 6) pour mélanger des ingrédients et découvrir les 8 recettes secrètes.</p></div>`, `<div class="box" style="text-align:center"><div style="font-size:60px">🧪</div><h2>Experiment cauldron</h2><p>Build the <b>Legendary workshop</b> (den level 6) to mix ingredients and discover the 8 secret recipes.</p></div>`);
    else {
      const sel = G.caul;
      h += L(`<div class="box" style="text-align:center"><h2>🧪 Chaudron du Loup</h2><p class="sub">Mélange 2 à 4 ingrédients ou recettes différents. Si c'est une recette secrète, elle rejoint le Livre ! Un échec consomme les ingrédients (sauf les légendaires).</p>
        <div class="cslots">${[0, 1, 2, 3].map(i => sel[i] ? `<button class="cslot on" data-act="cdel" data-id="${i}">${info(sel[i]).e}<small>${info(sel[i]).n}</small></button>` : '<div class="cslot">＋</div>').join('')}</div>
        <div class="row" style="justify-content:center"><button class="btn purple" data-act="brew" ${sel.length >= 2 ? '' : 'disabled'}>✨ Mélanger !</button><button class="btn small red" data-act="cclear">Vider</button></div>
        ${G.caulMsg ? `<p style="margin-top:10px;font-weight:800">${G.caulMsg}</p>` : ''}<p class="sub" style="margin-top:6px">Mélanges essayés : ${S.tried.length} · Secrets découverts : ${S.stats.secret || 0}/8</p></div>
        <h3>Ton garde-manger</h3><div class="coll">`, `<div class="box" style="text-align:center"><h2>🧪 Wolf's Cauldron</h2><p class="sub">Mix 2 to 4 different ingredients or recipes. If it's a secret recipe, it joins the Book! A failure uses up the ingredients (except legendary ones).</p>
        <div class="cslots">${[0, 1, 2, 3].map(i => sel[i] ? `<button class="cslot on" data-act="cdel" data-id="${i}">${info(sel[i]).e}<small>${info(sel[i]).n}</small></button>` : '<div class="cslot">＋</div>').join('')}</div>
        <div class="row" style="justify-content:center"><button class="btn purple" data-act="brew" ${sel.length >= 2 ? '' : 'disabled'}>✨ Mix!</button><button class="btn small red" data-act="cclear">Empty</button></div>
        ${G.caulMsg ? `<p style="margin-top:10px;font-weight:800">${G.caulMsg}</p>` : ''}<p class="sub" style="margin-top:6px">Mixes tried: ${S.tried.length} · Secrets discovered: ${S.stats.secret || 0}/8</p></div>
        <h3>Your pantry</h3><div class="coll">`);
      Object.keys(S.inv).filter(k => S.inv[k] > 0).sort((a, b) => (RMAP[a] ? 1 : 0) - (RMAP[b] ? 1 : 0)).forEach(k => {
        const d = info(k), used = sel.includes(k);
        h += `<button class="citem r${d.r || 0}" data-act="cadd" data-id="${k}" ${used || sel.length >= 4 ? 'disabled' : ''} style="${used ? 'opacity:.4' : ''}"><div class="c">x${fmt(S.inv[k])}</div><div class="e">${d.e}</div><div class="n">${d.n}</div></button>`;
      });
      h += `</div>`;
    }
  }
  if (curPanel === 'book') {
    const pct = bookPct();
    h += L(`<div class="gnav" style="margin-top:0"><button class="btn small" data-act="jump" data-id="s-rec">📕 Recettes</button><button class="btn small" data-act="jump" data-id="s-coll">🌿 Herbier</button><button class="btn small" data-act="jump" data-id="s-food">📖 Aliments</button></div>`, `<div class="gnav" style="margin-top:0"><button class="btn small" data-act="jump" data-id="s-rec">📕 Recipes</button><button class="btn small" data-act="jump" data-id="s-coll">🌿 Herbarium</button><button class="btn small" data-act="jump" data-id="s-food">📖 Foods</button></div>`);
    h += L(`<div class="box" id="s-rec"><h2>📕 Livre des Recettes du Loup — ${bookCount()}/${RECIPES.length} (${pct} %)</h2><div class="pbar" style="height:16px"><i style="width:${pct}%"></i></div>
      <div class="row" style="margin-top:10px">${BOOK_REW.map(r => `<div class="brew ${S.bookRew[r.p] ? 'got' : ''}"><b>${r.p} %</b><small>${r.t}</small>${S.bookRew[r.p] ? '✅' : `<button class="btn small orange" data-act="bookrew" data-id="${r.p}" ${pct >= r.p ? '' : 'disabled'}>Récupérer</button>`}</div>`).join('')}</div></div>`, `<div class="box" id="s-rec"><h2>📕 Wolf's Recipe Book — ${bookCount()}/${RECIPES.length} (${pct}%)</h2><div class="pbar" style="height:16px"><i style="width:${pct}%"></i></div>
      <div class="row" style="margin-top:10px">${BOOK_REW.map(r => `<div class="brew ${S.bookRew[r.p] ? 'got' : ''}"><b>${r.p}%</b><small>${r.t}</small>${S.bookRew[r.p] ? '✅' : `<button class="btn small orange" data-act="bookrew" data-id="${r.p}" ${pct >= r.p ? '' : 'disabled'}>Claim</button>`}</div>`).join('')}</div></div>`);
    for (const [tier, title] of [[0, L('🥖 Recettes communes', '🥖 Common recipes')], [1, L('⭐ Recettes rares', '⭐ Rare recipes')], [2, L('🔮 Recettes secrètes', '🔮 Secret recipes')], [3, L('👑 Recettes légendaires multi-régions', '👑 Multi-region legendary recipes')]]) {
      h += `<h3>${title}</h3><div class="book">`;
      for (const r of RECIPES.filter(x => x.tier === tier)) {
        const got = S.book[r.id];
        if (got) { h += L(`<div class="bentry r${tier + 1}"><div class="e">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')} → ${BMAP[r.b].e}</small><small>Préparée ${fmt(got)} fois · ${fmt(r.v)} 🪙</small></div>`, `<div class="bentry r${tier + 1}"><div class="e">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')} → ${BMAP[r.b].e}</small><small>Cooked ${fmt(got)} times · ${fmt(r.v)} 🪙</small></div>`); continue; }
        if (tier === 3) {
          const zs = recipeZones(r.id).map(i => ZONES[i].ico).join('');
          h += L(`<div class="bentry unk leg"><div class="e" style="opacity:.6">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')}</small><small>Régions : ${zs || '—'} · ${fmt(r.v)} 🪙</small><small>${S.den >= r.den ? '✨ Prête à préparer dans l\'Atelier légendaire' : '🔒 Tanière niv ' + r.den}</small></div>`, `<div class="bentry unk leg"><div class="e" style="opacity:.6">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')}</small><small>Regions: ${zs || '—'} · ${fmt(r.v)} 🪙</small><small>${S.den >= r.den ? '✨ Ready to cook in the Legendary workshop' : '🔒 Den level ' + r.den}</small></div>`); continue;
        }
        if (tier === 2 && S.revealed[r.id]) { h += L(`<div class="bentry unk"><div class="e">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')}</small><small>📜 Révélée par un parchemin : prépare-la à l'Atelier légendaire</small></div>`, `<div class="bentry unk"><div class="e">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')}</small><small>📜 Revealed by a scroll: cook it in the Legendary workshop</small></div>`); continue; }
        if (tier === 2) {
          const clue = Object.keys(r.in).some(k => S.seen[k] && (ING[k] && ING[k].r >= 1));
          h += L(`<div class="bentry unk"><div class="e">❓</div><b>???</b><small>${clue ? '💡 ' + r.hint : 'Explore de nouveaux territoires pour trouver un indice…'}</small><small>📜 Un parchemin se cache peut-être ${ZONES[r.zone].n.replace(/^(Le|La|Les)\s/, m => ({ 'Le ': 'au ', 'La ': 'à la ', 'Les ': 'aux ' })[m])}</small></div>`, `<div class="bentry unk"><div class="e">❓</div><b>???</b><small>${clue ? '💡 ' + r.hint : 'Explore new territories to find a clue…'}</small><small>📜 A scroll may be hidden in ${ZONES[r.zone].n}</small></div>`); continue;
        }
        const known = tier === 0 || S.recipesKnown[r.id];
        h += `<div class="bentry unk"><div class="e" style="filter:none;opacity:.55">${r.e}</div><b>${r.n}</b><small>${Object.entries(r.in).map(([k, n]) => `${info(k).e}${n > 1 ? '×' + n : ''}`).join(' + ')} → ${BMAP[r.b].e} ${BMAP[r.b].n}</small>
          ${known ? L('<small>À préparer une première fois pour l\'inscrire</small>', '<small>Cook it once to write it in</small>') : S.den < r.den ? L(`<small>🔒 Tanière niv ${r.den}</small>`, `<small>🔒 Den level ${r.den}</small>`) : L(`<button class="btn small purple" data-act="buyrec" data-id="${r.id}" ${S.coins >= r.cost ? '' : 'disabled'}>📜 Parchemin 🪙 ${fmt(r.cost)}</button>`, `<button class="btn small purple" data-act="buyrec" data-id="${r.id}" ${S.coins >= r.cost ? '' : 'disabled'}>📜 Scroll 🪙 ${fmt(r.cost)}</button>`)}</div>`;
      }
      h += `</div>`;
    }
  }
  if (curPanel === 'book') {
    h += L(`<h2 id="s-coll" style="margin-top:18px">🌿 Herbier des cultures : ${Object.keys(S.cropH).length}/${CROPS.length}</h2><p class="sub">Toutes les cultures d'un champ régional récoltées = 3 🦴 + pièces.</p><div class="coll" style="margin:8px 0 14px">`, `<h2 id="s-coll" style="margin-top:18px">🌿 Crop herbarium: ${Object.keys(S.cropH).length}/${CROPS.length}</h2><p class="sub">All crops of a regional field harvested = 3 🦴 + coins.</p><div class="coll" style="margin:8px 0 14px">`);
    for (const c of CROPS) { const n = S.cropH[c.id]; h += `<div class="citem ${n ? 'r1' : 'unk'}"><div class="c">${n ? 'x' + fmt(n) : ''}</div><div class="e">${c.e}</div><div class="n">${n ? c.n : '???'}</div><div class="n">${ZONES[c.zi].ico}${c.home ? ' 🏡' : ''}</div></div>`; }
    h += `</div>`;
    h += L(`<h2 id="s-food" style="margin-top:18px">📖 Aliments trouvés : ${discCount()}/${ITEM_KEYS.length}</h2><p class="sub">Tous les aliments d'un territoire trouvés = 5 🦴 + pièces.</p>`, `<h2 id="s-food" style="margin-top:18px">📖 Foods found: ${discCount()}/${ITEM_KEYS.length}</h2><p class="sub">All foods of a territory found = 5 🦴 + coins.</p>`);
    ZONES.forEach((z, zi) => {
      const got = z.items.filter(k => S.disc[k]).length;
      h += `<h3>${z.ico} ${z.n} — ${got}/${z.items.length} ${S.zoneSets[zi] ? '✅' : ''}${unlocked(zi) ? '' : ' 🔒'}</h3><div class="coll">`;
      for (const k of z.items.slice().sort((a, b) => ITEMS[a].r - ITEMS[b].r)) {
        const d = ITEMS[k], has = S.disc[k];
        h += `<div class="citem r${d.r} ${has ? '' : 'unk'}"><div class="c">${has ? 'x' + fmt(has) : ''}</div><div class="e">${d.e}</div><div class="n">${has ? d.n : '???'}</div><div class="n" style="color:${RARITY[d.r].c}">${RARITY[d.r].n}</div></div>`;
      }
      h += `</div>`;
    });
  }
  if (curPanel === 'ach') {
    const sc = renown(), lb = Platform.lbType();
    h += L(`<div class="box den-head" id="s-rank"><div class="den-ico">🥇</div><div><h2>Renommée du chef : ${fmt(sc)}</h2><p class="sub">Elle augmente avec tes pièces, ton Livre, ta tanière et ton niveau.</p></div></div>`, `<div class="box den-head" id="s-rank"><div class="den-ico">🥇</div><div><h2>Chef renown: ${fmt(sc)}</h2><p class="sub">It grows with your coins, your Book, your den and your level.</p></div></div>`);
    if (lb === 'in_game') { h += L(`<h3>🌍 Classement mondial</h3><div id="lb-list"><p class="sub">Chargement…</p></div>`, `<h3>🌍 World leaderboard</h3><div id="lb-list"><p class="sub">Loading…</p></div>`); loadLeaderboard(); }
    else if (lb === 'native' || lb === 'native_popup') h += L(`<h3>🌍 Classement mondial</h3><p class="sub">Ton score est envoyé au classement de la plateforme.</p>`, `<h3>🌍 World leaderboard</h3><p class="sub">Your score is sent to the platform's leaderboard.</p>`);
    else h += L(`<h3>🌍 Classement mondial</h3><p class="sub">Le classement mondial s'affiche quand le jeu tourne sur une plateforme qui le propose. Ton score y sera envoyé automatiquement.</p>`, `<h3>🌍 World leaderboard</h3><p class="sub">The world leaderboard appears when the game runs on a platform that offers one. Your score will be sent automatically.</p>`);
    const all = RIVAL_CHEFS.map(r => ({ ...r, me: false })).concat([{ n: L('Toi, le Loup', 'You, the Wolf'), e: '🐺', s: sc, me: true }]).sort((a, b) => b.s - a.s);
    h += L(`<h3>👑 Rivaux du royaume <small style="font-weight:600">(personnages du jeu)</small></h3>`, `<h3>👑 Rivals of the realm <small style="font-weight:600">(game characters)</small></h3>`);
    all.forEach((r, i) => { h += `<div class="ach ${r.me ? 'ok' : ''}"><b style="width:28px">#${i + 1}</b><div class="ai">${r.e}</div><div class="at"><b>${r.n}</b></div><b>${fmt(r.s)}</b></div>`; });
  }
  if (curPanel === 'ach') {
    const n = ACH.filter(a => S.ach[a.id]).length;
    h += L(`<h2 style="margin-top:18px">🏆 Succès : ${n}/${ACH.length}</h2><p class="sub" style="margin-bottom:10px">Chaque succès rapporte des os dorés 🦴.</p>`, `<h2 style="margin-top:18px">🏆 Achievements: ${n}/${ACH.length}</h2><p class="sub" style="margin-bottom:10px">Each achievement gives golden bones 🦴.</p>`);
    for (const a of ACH) {
      const v = Math.min(a.g, statVal(a.k)), ok = S.ach[a.id];
      h += `<div class="ach ${ok ? 'ok' : ''}"><div class="ai">${ok ? a.e : '🔒'}</div><div class="at"><b>${a.n}</b><div>${a.d}</div>${ok ? '' : `<div class="pbar"><i style="width:${v / a.g * 100}%"></i></div>`}</div><b>${ok ? '✅' : `+${a.b} 🦴`}</b></div>`;
    }
  }
  const keepScroll = G.lastPanel === curPanel ? c.scrollTop : 0;
  if (c._h !== h || G.lastPanel !== curPanel) { c._h = h; c.innerHTML = artHTML(h); c.scrollTop = keepScroll; if (!Platform.adsOK()) c.querySelectorAll('.btn.purple').forEach(b => { if (b.textContent.includes('▶')) b.remove(); }); }
  G.lastPanel = curPanel; G.panelDirty = false;
  if (G.focusSec) { scrollToSec(document.getElementById(G.focusSec)); G.focusSec = null; }
  if (G.focusWork && curPanel === 'works') { scrollToSec(document.getElementById('w-' + G.focusWork)); G.focusWork = null; }
}
function ingZones(k) {
  const zs = new Set();
  ZONES.forEach((z, i) => { if (z.items.includes(k) || (z.ings && z.ings.includes(k)) || z.legend === k) zs.add(i); });
  CROPS.filter(c => c.out === k).forEach(c => zs.add(c.home ? 0 : c.zi));
  if (k === 'goldwheat') zs.add(0);
  return [...zs];
}
function recipeZones(k, acc = new Set(), depth = 0) {
  const r = RMAP[k];
  if (r && depth < 6) Object.keys(r.in).forEach(i => recipeZones(i, acc, depth + 1));
  else if (!r) ingZones(k).forEach(z => acc.add(z));
  return [...acc].sort((a, b) => ZONES[a].lvl - ZONES[b].lvl);
}
function ingLock(k, depth = 0) {
  if (depth > 5) return null;
  const r = RMAP[k];
  if (r) { let worst = null; for (const i of Object.keys(r.in)) { const l = ingLock(i, depth + 1); if (l != null && (worst == null || ZONES[l].lvl > ZONES[worst].lvl)) worst = l; } return worst; }
  const zs = ingZones(k); if (!zs.length) return null;
  const best = zs.reduce((a, b) => ZONES[a].lvl <= ZONES[b].lvl ? a : b);
  return unlocked(best) ? null : best;
}
function ingHint(k) {
  const r = RMAP[k]; if (r) return L(`se fabrique à l'atelier ${BMAP[r.b].e} ${BMAP[r.b].n}`, `is made at the ${BMAP[r.b].e} ${BMAP[r.b].n} workshop`);
  const c = CROPS.find(x => x.out === k);
  const help = { egg: L(' (ou recrute des poules 🐔)', ' (or recruit hens 🐔)'), honey: L(' (ou installe une ruche 🐝)', ' (or set up a beehive 🐝)'), milk: L(' (ou recrute une vache 🐮)', ' (or recruit a cow 🐮)'), cheese: L(' (ou une chèvre 🐐)', ' (or a goat 🐐)') }[k] || '';
  if (c) return L(`se cultive à la ferme (choisis la semence ${c.e} ${c.n})${help}`, `is grown at the farm (choose the ${c.e} ${c.n} seeds)${help}`);
  if (k === 'goldwheat') return L('tombe parfois en récoltant tes champs', 'sometimes drops when harvesting your fields');
  const zs = ingZones(k).filter(unlocked).map(i => ZONES[i].n);
  return zs.length ? L(`se ramasse dans : ${zs.join(', ')}, puis rapporte-le au dépôt${help}`, `is picked up in: ${zs.join(', ')}, then bring it to the drop-off${help}`) : L('se trouve dans un territoire encore verrouillé', 'is found in a territory that is still locked');
}
function guideNext() {
  const c = BMAP;
  if (!S.stats.deposits) return { e: '🎒', t: L('Ramasse de la nourriture et rapporte ton sac au 🏠 DÉPÔT', 'Pick up food and bring your bag to the 🏠 DROP-OFF'), d: L('Le dépôt est le cercle doré devant la tanière. Tu gagnes des pièces pour construire.', 'The drop-off is the golden circle in front of the den. You earn coins to build.') };
  if (!S.works.moulin) return { e: '🌀', t: L(`Construis le Moulin (${c.moulin.c} 🪙 + ${c.moulin.w} 🪵)`, `Build the Mill (${c.moulin.c} 🪙 + ${c.moulin.w} 🪵)`), d: L(`Tu as ${fmt(S.coins)} 🪙 et ${fmt(S.wood)} 🪵. Ramasse du bois 🪵 dans le village si besoin.`, `You have ${fmt(S.coins)} 🪙 and ${fmt(S.wood)} 🪵. Pick up wood 🪵 in the village if needed.`), tab: 'works' };
  if (!S.stats.harvest) return { e: '🌱', t: L('Plante, arrose une fois et récolte ton premier blé', 'Plant, water once and harvest your first wheat'), d: L(`Ferme sous la tanière · eau au puits à droite · le blé pousse en ${fmtT(growTime() * 3)}.`, `Farm below the den · water at the well on the right · wheat grows in ${fmtT(growTime() * 3)}.`) };
  if (!S.book.farine) return { e: '🥣', t: L('Lance ta première Farine au Moulin (3 🌾)', 'Start your first Flour at the Mill (3 🌾)'), d: `Tu as ${invQ('wheat')} 🌾.`, tab: 'works' };
  if (S.den < 2) return { e: '🏠', t: L('Agrandis la tanière au niveau 2', 'Expand the den to level 2'), d: L('Elle débloque la Boulangerie et Le Marché.', 'It unlocks the Bakery and The Market.'), tab: 'den' };
  if (!S.works.boulangerie) return { e: '🥖', t: L('Construis la Boulangerie', 'Build the Bakery'), tab: 'works' };
  if (!S.book.pain) return { e: '🍞', t: L('Prépare ton premier Pain (2 farines)', 'Cook your first Bread (2 flour)'), tab: 'works' };
  if (!S.helpers.hen) return { e: '🐔', t: L('Recrute des poules pour avoir des œufs', 'Recruit hens to get eggs'), d: L('Onglet Ferme → Assistants animaux.', 'Farm tab → Animal helpers.'), tab: 'farm' };
  if (S.den < 3) return { e: '🏠', t: L('Agrandis la tanière au niveau 3', 'Expand the den to level 3'), d: L('Elle débloque la Pâtisserie, La Ferme et son champ (orge, seigle).', 'It unlocks the Pastry shop, The Farm and its field (barley, rye).'), tab: 'den' };
  if (!S.works.patisserie) return { e: '🧁', t: L('Construis la Pâtisserie', 'Build the Pastry shop'), tab: 'works' };
  const fl = fieldList().find(f => f.id !== 'home' && !f.patch && !CROPS.some(x => x.zi === f.zi && S.cropH[x.id]));
  if (fl) return { e: ZONES[fl.zi].ico, t: L(`Cultive ton ${fl.name} (${CROPS.filter(x => x.zi === fl.zi).map(x => x.e).join(' ')})`, `Grow your ${fl.name} (${CROPS.filter(x => x.zi === fl.zi).map(x => x.e).join(' ')})`), d: L('Chaque territoire a son champ avec un puits. Les cultures locales y donnent +1 (terroir).', 'Each territory has its own field with a well. Local crops give +1 there.'), tab: 'farm' };
  const todo = RECIPES.find(r => r.tier === 0 && !S.book[r.id] && S.works[r.b] && hasAll(r.in));
  if (todo) return { e: todo.e, t: L(`Prépare ta première recette « ${todo.n} » (${BMAP[todo.b].n})`, `Cook your first "${todo.n}" recipe (${BMAP[todo.b].n})`), d: L('Tu as tous les ingrédients !', 'You have all the ingredients!'), tab: 'works' };
  const nextB = BUILDINGS.find(b => !S.works[b.id]);
  if (nextB && S.den >= nextB.den) return { e: nextB.e, t: L(`Construis : ${nextB.n}`, `Build: ${nextB.n}`), tab: 'works' };
  const rare = RECIPES.find(r => r.tier === 1 && !S.recipesKnown[r.id] && S.den >= r.den);
  if (rare) return { e: '📜', t: L(`Achète le parchemin rare « ${rare.e} ${rare.n} » (${fmt(rare.cost)} 🪙)`, `Buy the rare scroll "${rare.e} ${rare.n}" (${fmt(rare.cost)} 🪙)`), tab: 'book' };
  const leg = RECIPES.find(r => r.tier === 3 && !S.book[r.id] && S.den >= r.den && S.works.atelier);
  if (leg) return { e: '👑', t: L(`Prépare la recette légendaire ${leg.e} ${leg.n}`, `Cook the legendary recipe ${leg.e} ${leg.n}`), d: L('Ingrédients : ', 'Ingredients: ') + Object.entries(leg.in).map(([k, n]) => `${info(k).e}×${n}`).join(' '), tab: 'works' };
  const secN = RECIPES.filter(r => r.tier === 2 && S.book[r.id]).length;
  if (S.works.atelier && secN < 9 && RECIPES.some(r => r.tier === 2 && !S.book[r.id] && !S.revealed[r.id] && unlocked(r.zone))) return { e: '🧪', t: L(`Découvre les recettes secrètes (${secN}/9)`, `Discover the secret recipes (${secN}/9)`), d: L('Trouve les parchemins violets 📜 cachés dans les territoires, puis prépare-les à l\'Atelier légendaire.', 'Find the purple scrolls 📜 hidden in the territories, then cook them at the Legendary workshop.'), tab: 'book' };
  const nz = ZONES.filter((z, i) => !unlocked(i)).sort((a, b) => a.lvl - b.lvl)[0];
  if (nz) return { e: nz.ico, t: L(`Agrandis la tanière au niveau ${nz.lvl} pour débloquer ${nz.n}`, `Expand the den to level ${nz.lvl} to unlock ${nz.n}`), d: CROPS.filter(x => x.zi === ZONES.indexOf(nz)).length ? L('Nouvelles cultures : ', 'New crops: ') + CROPS.filter(x => x.zi === ZONES.indexOf(nz)).map(x => x.e + ' ' + x.n).join(', ') : '', tab: 'den' };
  if (S.den < DEN_MAX) return { e: '🏠', t: L(`Agrandis la tanière au niveau ${S.den + 1} (bonus global de production)`, `Expand the den to level ${S.den + 1} (global production bonus)`), tab: 'den' };
  if (secN < 9) return { e: '🧪', t: L(`Découvre les dernières recettes secrètes (${secN}/9)`, `Discover the last secret recipes (${secN}/9)`), d: L('Explore les territoires : des parchemins violets 📜 les révèlent.', 'Explore the territories: purple scrolls 📜 reveal them.'), tab: 'book' };
  if (bookPct() < 100) return { e: '📕', t: L(`Complète le Livre des Recettes (${bookPct()} %)`, `Complete the Recipe Book (${bookPct()}%)`), tab: 'book' };
  if (Object.keys(S.cropH).length < CROPS.length) return { e: '🌿', t: L(`Complète l'herbier (${Object.keys(S.cropH).length}/${CROPS.length} cultures)`, `Complete the herbarium (${Object.keys(S.cropH).length}/${CROPS.length} crops)`), tab: 'book' };
  return { e: '👑', t: L('Tu es le Grand Chef du Royaume ! Grimpe au classement', 'You are the Grand Chef of the Realm! Climb the leaderboard'), tab: 'ach' };
}
async function loadLeaderboard() {
  const e = await Platform.entries(), el = document.getElementById('lb-list'); if (!el) return;
  if (!e || !e.length) { el.innerHTML = L('<p class="sub">Aucune entrée pour le moment.</p>', '<p class="sub">No entries yet.</p>'); return; }
  el.innerHTML = e.slice(0, 50).map(x => `<div class="ach"><b style="width:34px">#${x.rank}</b><div class="at"><b>${String(x.name || L('Joueur', 'Player')).replace(/[<>&]/g, '')}</b></div><b>${fmt(x.score)}</b></div>`).join('');
}
// quantité tapée dans un champ (troc, vente), bornée entre 1 et le stock
function qtyOf(kind, id, max) {
  const el = document.querySelector(`#panel-content input[data-qty="${kind}"]${id ? `[data-id="${id}"]` : ''}`);
  const v = Math.floor(Number(el && el.value)); return Math.max(1, Math.min(max, Number.isFinite(v) ? v : 1));
}
$('#panel-content').addEventListener('input', e => {
  const el = e.target; if (!el.matches || !el.matches('input.qty')) return;
  const max = Number(el.max) || 1;
  if (el.value !== '' && Number(el.value) > max) el.value = max;   // jamais plus que l'inventaire
  if (el.dataset.qty === 'troc' && G.troc && G.troc.give && G.troc.get) {
    const T = G.troc, W = trocWanted(); T.n = qtyOf('troc', null, trocQ(T.give));
    const out = trocOut(T.give, T.get, T.n, W), a = $('#troc-ng'), b = $('#troc-out'), go = $('#troc-go');
    if (a) a.textContent = `${fmt(T.n)} ${trocInfo(T.give).e}`; if (b) b.textContent = `${fmt(out)} ${trocInfo(T.get).e}`; if (go) go.disabled = out < 1;
    c_resetH();
  }
});
// le contenu du panneau a changé hors du rendu : le prochain rendu doit tout redessiner
function c_resetH() { const c = $('#panel-content'); if (c) c._h = null; }
function refreshPanelLive() {
  if (document.activeElement && document.activeElement.matches && document.activeElement.matches('#panel-content input')) return;   // le joueur tape un nombre
  if (['works', 'farm', 'pantry', 'book', 'den'].includes(curPanel) && G.panelDirty && !G.ptrDown && performance.now() - (G.lastRender || 0) > 1500) { G.lastRender = performance.now(); renderPanel(); return; }
  document.querySelectorAll('[data-jobbar]').forEach(el => { const [bid, ji] = el.dataset.jobbar.split('-'); const w = S.works[bid]; const j = w && w.jobs[+ji]; if (j) el.style.width = Math.min(100, j.p / RMAP[j.r].t * 100) + '%'; });
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { curPanel = b.dataset.tab; sfx('click'); renderPanel(); } });
$('#modal-close').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.querySelectorAll('.menu-btns button').forEach(b => b.addEventListener('click', () => { audio(); openPanel(b.dataset.panel); }));
$('#panel-content').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const act = b.dataset.act, id = b.dataset.id;
  if (act === 'den') upgradeDen();
  if (act === 'tbbuild') { tbBuild(id); }
  if (act && act.startsWith('troc')) trocAct(act, id);
  if (act === 'pupname') {
    const i = +id, el = document.querySelector(`#panel-content input[data-qty="pupname"][data-id="${i}"]`);
    if (!S.pupNames) S.pupNames = []; S.pupNames[i] = cleanName(el && el.value); sfx('coin');
    toast(S.pupNames[i] ? L(`🐺 Ton louveteau s'appelle maintenant ${S.pupNames[i]} !`, `🐺 Your pup is now called ${S.pupNames[i]}!`) : L('Nom retiré', 'Name removed'));
  }
  if (act === 'defi') { defiStart(+id); closeModal(true); return; }
  if (act === 'defiquit') { if (G.defi) { G.defi.fail = true; defiEnd(L('Abandonné.', 'Given up.')); } }
  if (act === 'tab') { if (TAB_ALIAS[id]) { G.focusSec = TAB_ALIAS[id][1]; curPanel = TAB_ALIAS[id][0]; } else curPanel = id; G.lastPanel = null; }
  if (act === 'jump') { scrollToSec(document.getElementById(id), true); return; }
  if (act === 'gjump') { scrollToSec(document.getElementById(id), true); return; }
  if (act === 'buyplot') {
    if (!id || id === 'home') { const c2 = plotCost(S.plotsOwned); if (S.coins >= c2 && S.plotsOwned < PLOT_N) { S.coins -= c2; S.plotsOwned++; sfx('level'); toast(L('🌾 Nouvelle parcelle !', '🌾 New plot!'), 'gold'); } }
    else { const st = S.fields[id], c2 = fieldPlotCost(+id, st.own); if (S.coins >= c2 && st.own < FIELD_N) { S.coins -= c2; st.own++; sfx('level'); toast(L(`🌾 Nouvelle parcelle au ${ZONES[+id].n} !`, `🌾 New plot in ${ZONES[+id].n}!`), 'gold'); } }
  }
  if (act === 'seed') { const [fid, cid] = id.split(':'); if (fid === 'home') { if (cropAvail(CMAP[cid])) S.homeSel = cid; } else S.fields[fid].sel = cid; sfx('click'); }
  if (act === 'rain') doRain();
  if (act === 'fupg') { const u = FARM_UPG.find(x => x.id === id), cst = fupgCost(u, S.fupg[id]); if (S.coins >= cst && S.fupg[id] < u.max) { S.coins -= cst; S.fupg[id]++; sfx('level'); } }
  if (act === 'helper') { const hp = HELPERS.find(x => x.id === id), n = S.helpers[id] || 0, cst = helperCost(hp, n); if (S.coins >= cst && n < hp.max && S.den >= hp.den) { S.coins -= cst; S.helpers[id] = n + 1; sfx('level'); toast(L(`${hp.e} ${hp.n} rejoint la ferme !`, `${hp.e} ${hp.n} joins the farm!`), 'gold'); checkAch(); } }
  if (act === 'build') { const bd = BMAP[id]; if (S.coins >= bd.c && S.wood >= bd.w && S.stone >= bd.s && S.den >= bd.den && !S.works[id]) { S.coins -= bd.c; S.wood -= bd.w; S.stone -= bd.s; S.works[id] = { lvl: 1, jobs: [], build: buildTime(id, 0) }; sfx('level'); toast(L(`🔨 Construction de ${bd.e} ${bd.n} lancée (${fmtT(buildTime(id, 0))}) : attends ou termine-la tout de suite avec une pub`, `🔨 Building ${bd.e} ${bd.n} started (${fmtT(buildTime(id, 0))}): wait, or finish it right away with an ad`), 'legend', 4500); const r = workRect(BUILDINGS.indexOf(bd)); confetti(r.x + 43, r.y, 50); } }
  if (act === 'wup') { const bd = BMAP[id], w = S.works[id], uc = workUpCost(bd, w.lvl); if (w.lvl < 5 && !(w.up > 0) && !(w.build > 0) && S.coins >= uc.c && S.wood >= uc.w && S.stone >= uc.s) { S.coins -= uc.c; S.wood -= uc.w; S.stone -= uc.s; w.up = buildTime(id, w.lvl); sfx('level'); toast(L(`⬆️ Amélioration de ${bd.e} ${bd.n} lancée (${fmtT(w.up)})`, `⬆️ Upgrade of ${bd.e} ${bd.n} started (${fmtT(w.up)})`), 'gold'); } }
  if (act === 'buildad') Platform.rewarded(() => { const w = S.works[id]; if (w) { if (w.build > 0) w.build = .01; if (w.up > 0) w.up = .01; tickBuild(.02); renderPanel(); } });
  if (act === 'grow10') { G.lastGrowAd = G.time; Platform.rewarded(() => { const n = speedCrops(600); toast(L(`⏩ ${n} culture${n > 1 ? 's' : ''} avancée${n > 1 ? 's' : ''} de 10 minutes !`, `⏩ ${n} crop${n > 1 ? 's' : ''} sped up by 10 minutes!`), 'gold'); renderPanel(); }); }
  if (act === 'seedad') { G.lastSeedAd = G.time; Platform.rewarded(() => { const n = WEV.adx3 ? 2 : 1; addInv('rareseed', n); toast(L(`🔆 +${n} Graine${n > 1 ? 's' : ''} rare${n > 1 ? 's' : ''} !`, `🔆 +${n} Rare seed${n > 1 ? 's' : ''}!`), 'gold'); renderPanel(); }); }
  if (act === 'plotad') Platform.rewarded(() => { S.adCD.plot = nowMs() + 20 * 60000; if (id === 'home') { if (S.plotsOwned < PLOT_N) S.plotsOwned++; } else { const st = S.fields[id]; if (st.own < FIELD_N) st.own++; } toast(L('🌾 Parcelle débloquée !', '🌾 Plot unlocked!'), 'gold'); renderPanel(); });
  if (act === 'buydeco') buyDeco(id);
  if (act === 'buyoffer') buyOffer(+id);
  if (act === 'buymeat') buyMeat(+id || 1);
  if (act === 'orchbuy') { const o = OMAP[id], O = orchS(o), i = O.own; if (i < ORCH_N && S.coins >= o.cost[i]) { S.coins -= o.cost[i]; O.own++; sfx('level'); toast(L(`${o.ico} Nouvel emplacement : ${o.n} !`, `${o.ico} New slot: ${o.n}!`), 'gold'); renderPanel(); } }
  if (act === 'treead') { const o = OMAP[id.replace(/\d+$/, '')], i = +id.match(/\d+$/)[0]; G.treeAd = G.treeAd || {}; G.treeAd[id] = G.time; Platform.rewarded(() => { const T = orchS(o).trees[i]; if (T.w) T.t -= 3 * 3600000; toast(L(`⏩ ${o.pal[i % o.pal.length].n} : 3 h de gagnées !`, `⏩ ${o.pal[i % o.pal.length].n}: 3 h saved!`), 'gold'); renderPanel(); }); }
  if (act === 'merchreroll') { G.lastMerchAd = G.time; Platform.rewarded(() => { genMerchant(); toast(L('🦡 Le marchand revient avec de nouvelles offres !', '🦡 The merchant is back with new offers!'), 'gold'); renderPanel(); }); }
  if (act === 'daily2') Platform.rewarded(() => { if (S.daily.second === dayNum()) return; S.daily.second = dayNum(); const day = (S.daily.streak - 1) % 30 + 1, r = calReward(day); const rr = (r.chest || r.deco || r.skin) ? { c: Math.round((200 + day * 40) * (1 + .35 * (S.den - 1))), b: 2 } : r; giveCal(rr, 1); toast(L(`🎁 Récompense bonus du jour : ${rr.t || fmt(rr.c) + ' 🪙 + 2 🦴'}`, `🎁 Daily bonus reward: ${rr.t || fmt(rr.c) + ' 🪙 + 2 🦴'}`), 'legend'); renderPanel(); });
  if (act === 'questx2') { const q = S.quests.list.find(x => x.id === id); if (q && q.done && !q.claimed) Platform.rewarded(() => { if (q.claimed) return; const m = adMult(); q.claimed = true; S.bones += q.b * (EV.bones || 1) * m; addCoins(q.c * m); track('quests'); sfx('quest'); toast(L(`📜 Quête x${m} : +${q.b * (EV.bones || 1) * m} 🦴 +${fmt(q.c * m)} 🪙`, `📜 Quest x${m}: +${q.b * (EV.bones || 1) * m} 🦴 +${fmt(q.c * m)} 🪙`), 'legend'); renderPanel(); }); return; }
  if (act === 'questre') { Platform.rewarded(() => { const q = S.quests.list.find(x => x.id === id); if (!q || q.done) return; const tier = Math.min(2, Math.floor((S.den - 1) / 3)); const pool = QUEST_TYPES.filter(t => (!t.req || t.req()) && !S.quests.list.some(x => x.id === t.id)); const t = pick(pool); if (!t) return; Object.assign(q, { id: t.id, k: t.k, n: t.n[tier], p: 0, txt: t.t(t.n[tier]), done: false }); toast(L(`🔄 Nouvelle quête : ${q.txt}`, `🔄 New quest: ${q.txt}`), 'gold'); renderPanel(); }); return; }
  if (act === 'craft') enqueue(id);
  if (act === 'speed') { Platform.rewarded(() => { const w = S.works[id]; if (w && w.jobs[0]) { w.jobs[0].p = RMAP[w.jobs[0].r].t; tickEconomy(0); toast(L('⏩ Recette terminée !', '⏩ Recipe finished!'), 'gold'); renderPanel(); } }); }
  if ((act === 'sell' || act === 'selln' || act === 'sellall') && SEEDS_SP.includes(id)) return;
  if (act === 'sell' || act === 'selln' || act === 'sellall') { const n = act === 'sell' ? 1 : act === 'selln' ? qtyOf('sell', id, invQ(id)) : invQ(id), d = info(id); if (n > 0) { const v = Math.round(d.v * (RMAP[id] ? valMul() : 1)) * n; addInv(id, -n); addCoins(v); sfx('coin');
    if (v >= 80 && G.time - (G.lastSaleAd || -999) > 60) { G.lastSaleAd = G.time; const m = adMult(); promptToast(L(`💰 Vendu ${n} ${d.e} : +${fmt(v)} 🪙`, `💰 Sold ${n} ${d.e}: +${fmt(v)} 🪙`), L(`x${m} ▶ pub`, `x${m} ▶ ad`), () => Platform.rewarded(() => { addCoins(v * (m - 1)); toast(L(`💰 Vente x${m} : +${fmt(v * (m - 1))} 🪙`, `💰 Sale x${m}: +${fmt(v * (m - 1))} 🪙`), 'gold'); })); }
    else toast(L(`💰 Vendu ${n} ${d.e} : +${fmt(v)} 🪙`, `💰 Sold ${n} ${d.e}: +${fmt(v)} 🪙`)); } }
  if (act === 'keep') { S.keep[id] = !S.keep[id]; }
  if (act === 'cadd') { if (G.caul.length < 4 && !G.caul.includes(id) && invQ(id) > 0) { G.caul.push(id); sfx('click'); } }
  if (act === 'cdel') { G.caul.splice(+id, 1); }
  if (act === 'cclear') { G.caul = []; G.caulMsg = ''; }
  if (act === 'brew') brew();
  if (act === 'buyrec') { const r = RMAP[id]; if (S.coins >= r.cost && S.den >= r.den && !S.recipesKnown[id]) { S.coins -= r.cost; S.recipesKnown[id] = true; sfx('level'); toast(L(`📜 Recette apprise : ${r.e} ${r.n} (${BMAP[r.b].n})`, `📜 Recipe learned: ${r.e} ${r.n} (${BMAP[r.b].n})`), 'gold'); } }
  if (act === 'bookrew') claimBookReward(+id);
  if (act === 'week') { const i = +id, t = WEEK_TIERS[i]; if (S.week.pts >= t.g && !S.week.got.includes(i)) { S.week.got.push(i); addCoins(t.r.c || 0); S.bones += t.r.b || 0; S.wood += t.r.w || 0; S.stone += t.r.s || 0; if (t.r.chest) openChest(t.r.chest); sfx('legend'); toast(L(`📅 Récompense de la semaine : ${t.t}`, `📅 Weekly reward: ${t.t}`), 'legend'); } }
  if (act === 'skin') { S.skin = id; sfx('click'); }
  if (act === 'buyskin') { const k = SKINS.find(x => x.id === id); if (k.cost > 0 && S.bones >= k.cost) { S.bones -= k.cost; S.skins[id] = true; S.skin = id; sfx('level'); toast(L(`${k.e} Nouveau skin : ${k.n} !`, `${k.e} New skin: ${k.n}!`), 'gold'); } }
  if (act === 'upg') { const u = UPGRADES.find(x => x.id === id), cst = upgCost(u, S.upg[id]); if (S.coins >= cst && S.upg[id] < upgMax()) { S.coins -= cst; S.upg[id]++; sfx('level'); toast(L(`${u.e} ${u.n} niveau ${S.upg[id]} !`, `${u.e} ${u.n} level ${S.upg[id]}!`), 'gold'); } }
  if (act === 'quest') { const q = S.quests.list.find(x => x.id === id); if (q && q.done && !q.claimed) { q.claimed = true; S.bones += q.b * (EV.bones || 1); addCoins(q.c); track('quests'); sfx('quest'); toast(`📜 +${q.b * (EV.bones || 1)} 🦴 +${fmt(q.c)} 🪙`, 'gold'); } }
  if (act === 'bonus') { if (!S.quests.bonus) { S.quests.bonus = true; S.bones += 5; S.wood += 20 * S.den; S.stone += 12 * S.den; sfx('legend'); toast(L(`🧰 Coffre bonus : +5 🦴 +${20 * S.den} 🪵 +${12 * S.den} 🪨`, `🧰 Bonus chest: +5 🦴 +${20 * S.den} 🪵 +${12 * S.den} 🪨`), 'legend'); openChest('silver'); } }
  if (act === 'daily') { closeModal(true); showDaily(); return; }
  if (act === 'power') { const p = POWERS.find(x => x.id === id); if (S.bones >= p.cost) { S.bones -= p.cost; S.powers[id] = true; sfx('level'); toast(L(`${p.e} Pouvoir débloqué : ${p.n} !`, `${p.e} Power unlocked: ${p.n}!`), 'gold'); } }
  if (act === 'buyc') { const c2 = COSTUMES.find(x => x.id === id); if (c2.cost > 0 && S.bones >= c2.cost) { S.bones -= c2.cost; S.costumes[id] = true; S.costume = id; sfx('level'); toast(L(`${c2.e} Nouveau costume : ${c2.n} !`, `${c2.e} New costume: ${c2.n}!`), 'gold'); } }
  if (act === 'wear') { S.costume = id; sfx('click'); }
  if (act === 'sound') { S.sound = !S.sound; }
  if (act === 'music') { S.music = !S.music; }
  if (act === 'lang') {
    const lg = LANG_OK(b.dataset.id) ? b.dataset.id : 'en'; if (lg === LANG) return;
    S.lang = lg; let ok = false;
    if (Platform.pg) { save(true); document.querySelectorAll('[data-act=lang]').forEach(x => x.disabled = true); Promise.resolve(bridge.storage.set([LANG_KEY], [lg])).catch(() => { }).then(() => Platform.saveNow()).then(() => setTimeout(() => location.reload(), 300)); return; }
    try { localStorage.setItem(LANG_KEY, lg); ok = localStorage.getItem(LANG_KEY) === lg; } catch (e) { }
    save(true);
    if (ok) { document.querySelectorAll('[data-act=lang]').forEach(x => x.disabled = true); Platform.saveNow().then(() => setTimeout(() => location.reload(), 300)); }
    else toast(L('Impossible de changer de langue dans ce navigateur', 'Could not change the language in this browser'), 'bad');
    return;
  }
  if (act === 'reset') { if (b.dataset.confirm) { Platform.pending = null; clearTimeout(Platform.timer); G.wiping = true; Platform.wipe().then(() => location.reload()); return; } b.dataset.confirm = '1'; b.textContent = L('⚠️ Cliquer encore pour confirmer', '⚠️ Click again to confirm'); return; }
  updateBadges(); updateHUD(); renderPanel(); save();
});
function upgradeDen() {
  if (S.den >= DEN_MAX) return;
  const c = denCost(S.den);
  if (S.coins < c.c || S.wood < c.w || S.stone < c.s) { sfx('no'); return; }
  S.coins -= c.c; S.wood -= c.w; S.stone -= c.s; S.den++;
  syncBonusDogs(true);
  sfx('level'); toast(L(`🏠 Tanière niveau ${S.den} !`, `🏠 Den level ${S.den}!`), 'gold'); confetti(DEN.x + DEN.w / 2, DEN.y, 60);
  ZONES.forEach((z, zi) => { if (z.lvl === S.den) pSet(() => { const cs = CROPS.filter(c => c.zi === zi); toast(L(`🗺️ Nouveau territoire : ${z.ico} ${z.n} !${cs.length ? ' Nouvelles cultures : ' + cs.map(c => c.e + ' ' + c.n).join(', ') : ''}`, `🗺️ New territory: ${z.ico} ${z.n}!${cs.length ? ` New crops: ${cs.map(c => c.e + ' ' + c.n).join(', ')}` : ''}`), 'legend', 5000); sfx('legend'); }, 600); });
  RELAYS.forEach(r => { if (ZONES[r.zi].lvl === S.den) pSet(() => toast(L(`🏠 Nouveau terrier relais (${r.n}) : tu peux y déposer ton butin !`, `🏠 New relay burrow (${r.n}): you can drop off your loot there!`), 'gold', 4500), 1400); });
  if (!ZONES.some(z => z.lvl === S.den) && S.den > 10) pSet(() => toast(L(`✨ Bonus global de la tanière : +${Math.round((denBoost() - 1) * 100)} % production et cultures !`, `✨ Den global bonus: +${Math.round((denBoost() - 1) * 100)}% production and crops!`), 'legend', 4000), 600);
  checkAch(); save(); Platform.happy();
  Tel.denDone();
  G.adOwed = true;   // pub à la prochaine fermeture de menu
}

/* ================= Popups (quotidien / hors ligne) ================= */
const popQueue = [];
function popup(html, buttons) { if (buttons && !Platform.adsOK()) buttons = buttons.filter(b => !/▶/.test(b.label)); popQueue.push({ html, buttons }); if ($('#popup').classList.contains('hidden')) nextPopup(); }
function nextPopup() {
  const p = popQueue.shift(), el = $('#popup');
  if (!p) { el.classList.add('hidden'); G.paused = !$('#modal').classList.contains('hidden'); return; }
  G.paused = true; el.classList.remove('hidden');
  const box = $('#popbox'); box.innerHTML = artHTML(p.html) + `<div class="btns">${p.buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>`;
  box.querySelectorAll('[data-i]').forEach(btn => btn.addEventListener('click', () => { audio(); sfx('click'); const b = p.buttons[+btn.dataset.i]; nextPopup(); if (b.fn) b.fn(); updateHUD(); updateBadges(); save(); }));
}

/* ---------- Bergerie du bébé loup ---------- */
// série de connexion telle qu'elle est aujourd'hui (elle retombe à 0 si le joueur a sauté un jour)
function curStreak() { const dn = dayNum(); return S.daily.last === dn || S.daily.last === dn - 1 ? S.daily.streak : 0; }
const PUP = { x: BERG.x + 190, y: BERG.y + 140, tx: 0, ty: 0, face: 1, moving: false, wait: 2, sleep: 0, hop: 0, near: false };
// portée : un louveteau après 3, 6 puis 9 jours de série, 3 au maximum, chacun avec son bandana et son rôle
const PUP_MAX = 3;
const BANDANAS = [
  { c: '#d8342c', d: '#8e1d18', n: L('rouge', 'red') }, { c: '#2f6fd6', d: '#1a3f80', n: L('bleu', 'blue') }, { c: '#2fa84f', d: '#196330', n: L('vert', 'green') },
  { c: '#f2b81e', d: '#9a6a08', n: L('jaune', 'yellow') }, { c: '#8e44c8', d: '#53237a', n: L('violet', 'purple') }];
const PUPS = [PUP, ...[1, 2].map(i => ({ x: BERG.x + 60 + i * 45, y: BERG.y + 90 + (i % 2) * 50, tx: 0, ty: 0, face: i % 2 ? -1 : 1, moving: false, wait: 1 + i, sleep: 0, hop: 0 }))];
// rôle de chacun : le rouge ramasse l'or, le bleu garde le loup, le vert vide le sac. Nourris seulement, et avec des siestes dans la bergerie.
const PUP_ROLES = [
  L('Ramasseur : il court chercher les pièces de la pluie d\'or', 'Collector: it runs to fetch the gold rain coins'),
  L('Gardien : il te suit et court après les chiens pour les faire fuir', 'Guard: it follows you and runs after dogs to scare them away'),
  L('Assistant foufou : il vient prendre ton butin et court le déposer à la tanière (toutes les 3 min au plus)', 'Goofy assistant: it grabs your loot and runs to drop it off at the den (every 3 min at most)')];
const PUP_NEST = [[90, 151], [172, 164], [246, 152]];   // un nid de paille par louveteau
const PUP_REST = [40, 45, 25], PUP_AWAKE = [Infinity, 240, 60];   // durée des siestes et temps d'activité entre deux siestes (s)
const pupHX = i => BERG.x + PUP_NEST[i][0], pupHY = i => BERG.y + PUP_NEST[i][1];
const pupOff = () => Math.hypot(VW, VH) / 2 / SCALE + 60;   // au-delà, hors de l'écran
const TRAIL = [];   // traces du loup : le gardien passe là où il est passé, donc jamais à travers une maison
// avance vers un point ; s'il bute trop longtemps, il se faufile
function pupGo(Q, x, y, sp, dt, ghost) {
  const dx = x - Q.x, dy = y - Q.y, d = Math.hypot(dx, dy); if (d < 2) { Q.moving = false; return 0; }
  const st = Math.min(d, sp * dt), ox = Q.x, oy = Q.y;
  if (ghost || Q.gh > 0) { Q.gh = Math.max(0, (Q.gh || 0) - dt); Q.x += dx / d * st; Q.y += dy / d * st; }
  else { moveEnt(Q, dx / d * st, dy / d * st, 8, blocked); if (Math.hypot(Q.x - ox, Q.y - oy) < st * .4) { Q.stk = (Q.stk || 0) + dt; if (Q.stk > .2) { Q.stk = 0; Q.gh = .5; } } else Q.stk = 0; }
  Q.moving = true; if (Math.abs(dx) > 3) Q.face = dx > 0 ? 1 : -1;
  return d;
}
// trop loin du loup : il arrive en courant depuis le bord de l'écran, du côté de la bergerie
function pupArrive(Q) {
  const o = pupOff(); if (dist(Q.x, Q.y, P.x, P.y) < o * 1.25) return;
  const a = Math.atan2(BERG.y + 100 - P.y, BERG.x + 150 - P.x); Q.x = P.x + Math.cos(a) * o; Q.y = P.y + Math.sin(a) * o;
}
const rainOnGround = () => G.rainT > 0 || (G.rainClean > 0 && G.items.some(it => it.rain));
const PUP_WANT = [() => rainOnGround(), () => true, () => true];
// un chien détale devant le louveteau, puis reprend sa ronde
function dogFlee(g, Q) { g.state = 'flee'; g.timer = 4; g.from = Q; g.turn = 0; g.chased = false; floatText(g.x, g.y - 50, L('Kaï kaï !', 'Yelp!'), '#fff', 1.1); }
function pupBark(Q, txt) { floatText(Q.x, Q.y - 58, txt, '#ffd34a', 1.1); tone(520, .09, 'square', .06); pSet(() => tone(620, .1, 'square', .06), 110); track('pupBark'); }
// voyage de l'assistant : sac rempli au tiers (5 objets minimum), loin d'un dépôt, et 3 minutes au moins depuis le voyage précédent
const HELPER_CD = 180000;
const helperDue = () => S.intro >= 3 && !S.pupLoot && S.bag.length >= Math.max(5, Math.floor(bagCap() * .33)) && nowMs() - (S.pupRunT || 0) >= HELPER_CD && P.stunT <= 0 && !depots().some(d => dist(d.x, d.y, P.x, P.y) < 260);
// vend le butin porté par l'assistant, sans toucher à ce que le loup a remis dans son sac entre-temps
function helperSell(at) {
  const loot = S.pupLoot; S.pupLoot = null; if (!loot || !loot.length) return;
  const bag = S.bag, on = Tel.heistOn, c0 = S.coins; Tel.heistOn = false; S.bag = loot;
  try { deposit(at); } finally { S.bag = bag; Tel.heistOn = on; }
  if (dist(at.x, at.y, P.x, P.y) > 300 && S.coins > c0) floatText(P.x, P.y - 70, `🐾 +${fmt(Math.round(S.coins - c0))} 🪙`, '#ffd34a', 1.5);
  updateHUD(); save();
}
const PUP_WORK = [
  // le ramasseur : la pièce tombée la plus proche ; il laisse au joueur les sacs d'or et ce qui est tout près de lui
  (Q, dt) => {
    pupArrive(Q); Q.look = (Q.look || 0) - dt;
    if (Q.eat > 0) { Q.eat -= dt; Q.moving = false; return; }   // petit temps d'arrêt après chaque pièce
    if (!Q.coin || Q.look <= 0 || !G.items.includes(Q.coin)) {
      Q.look = .4; Q.coin = null; let bd = 1e9; const lim = pupOff();
      for (const it of G.items) { if (!it.rain || it.big || it.drop > 0) continue; const dp = dist(it.x, it.y, P.x, P.y); if (dp > lim || dp < 90) continue; const d = dist(it.x, it.y, Q.x, Q.y); if (d < bd) { bd = d; Q.coin = it; } }
    }
    if (!Q.coin) { if (dist(Q.x, Q.y, P.x, P.y) > 130) pupGo(Q, P.x, P.y, 240, dt); else Q.moving = false; return; }
    if (pupGo(Q, Q.coin.x, Q.coin.y, 230, dt) < 16) { Q.eat = .3; const k = G.items.indexOf(Q.coin), c0 = S.coins; if (k >= 0 && pickup(Q.coin)) { G.items.splice(k, 1); Q.got = (Q.got || 0) + S.coins - c0; } Q.coin = null; }
  },
  // le gardien : derrière le loup ; il fait fuir les chiens qui le poursuivent, et de temps en temps il part
  // de lui-même courser un chien du coin, puis revient
  (Q, dt) => {
    pupArrive(Q);
    const danger = guards.some(g => g.state === 'chase' && dist(g.x, g.y, P.x, P.y) < 280);
    // course en cours : il galope derrière le chien qui détale (il lâche tout si le loup est en danger)
    if (Q.hunt) {
      Q.huntT -= dt; const g = Q.hunt;
      if (Q.huntT > 0 && !(danger && (G.pupBarkCD || 0) <= 0) && dist(Q.x, Q.y, P.x, P.y) < 620) {
        const d = dist(g.x, g.y, Q.x, Q.y);
        if (g.state !== 'flee' && d < 150) { dogFlee(g, Q); pupBark(Q, L('Wouf !', 'Woof!')); Q.huntT = 3.5; }
        if (d > 46) pupGo(Q, g.x, g.y, g.state === 'flee' ? 205 : 300, dt); else Q.moving = false;
        return;
      }
      Q.hunt = null;
    }
    if (Q.atk && Q.atk.state !== 'chase') Q.atk = null;
    if (!Q.atk && danger && (G.pupBarkCD || 0) <= 0) { let bd = 280; for (const g of guards) if (g.state === 'chase') { const d = dist(g.x, g.y, P.x, P.y); if (d < bd) { bd = d; Q.atk = g; } } }
    if (Q.atk) {
      const g = Q.atk;
      if (pupGo(Q, g.x, g.y, 430, dt, true) < 54) {
        Q.atk = null; G.pupBarkCD = 12;
        for (const o of guards) if (o.state === 'chase' && dist(o.x, o.y, Q.x, Q.y) < 200) dogFlee(o, Q);
        pupBark(Q, L('🐺 Wouf ! Ton louveteau te protège', '🐺 Woof! Your pup protects you'));
        Q.hunt = g; Q.huntT = 2.2; Q.huntCD = 20 + R() * 15;
      }
      return;
    }
    // de temps en temps (toutes les 20 à 35 s), il repère un chien à l'écran et part le courser
    Q.huntCD = (Q.huntCD == null ? 8 : Q.huntCD) - dt;
    if (Q.huntCD <= 0) {
      let bd = 420, hg = null;
      for (const g of guards) if (unlocked(g.zone) && !(g.intro && S.intro < 3) && (g.state === 'patrol' || g.state === 'search')) { const d = dist(g.x, g.y, P.x, P.y); if (d < bd) { bd = d; hg = g; } }
      if (hg) { Q.hunt = hg; Q.huntT = 4; Q.huntCD = 20 + R() * 15; return; }
      Q.huntCD = 1;
    }
    const n = TRAIL.length, t = n > 5 ? TRAIL[n - 5] : null, d = dist(Q.x, Q.y, P.x, P.y);
    if (d >= 58 && !t) { pupGo(Q, P.x, P.y, 300, dt); return; }
    if (d < 58) { Q.moving = false; if (Math.abs(P.x - Q.x) > 6) Q.face = P.x > Q.x ? 1 : -1; return; }
    // rattrape la trace la plus proche, puis la remonte
    let k = 0, bd = 1e9; for (let i = 0; i < n; i++) { const e = dist(TRAIL[i][0], TRAIL[i][1], Q.x, Q.y); if (e <= bd) { bd = e; k = i; } }
    const to = TRAIL[Math.min(n - 4, k + 2)] || t; pupGo(Q, to[0], to[1], d > 150 ? speed() * 2 : speed() * 1.15, dt, bd < 40);
  },
  // l'assistant foufou : quand le sac se remplit, il fonce vers le loup en sautant, prend le butin et court le déposer
  // à la tanière (ou au relais le plus proche). Entre deux voyages, il fait le fou autour de la bergerie.
  (Q, dt) => {
    if (!Q.run && helperDue()) { Q.run = 'go'; Q.runT = 0; Q.spin = 0; pupArrive(Q); }
    if (Q.run) {
      Q.hopT = (Q.hopT || 0) + dt; Q.hop = Math.abs(Math.sin(Q.hopT * 9)) * 18; Q.runT += dt;
      if (Q.run === 'go') {
        if (!S.bag.length || Q.runT > 12) { Q.run = null; return; }   // le loup a déjà tout déposé
        if (pupGo(Q, P.x, P.y, Math.max(330, speed() * 1.6), dt, true) < 44) {
          S.pupLoot = S.bag; S.bag = []; S.pupRunT = nowMs(); Tel.heistEnd(true, S.pupLoot.length, { by_pup: true });
          Q.run = 'home'; Q.runT = 0; Q.to = depots().reduce((a, b) => dist(b.x, b.y, Q.x, Q.y) < dist(a.x, a.y, Q.x, Q.y) ? b : a);
          pupBark(Q, L('Je m\'en occupe !', 'I\'m on it!')); updateHUD(); save();
        }
        return;
      }
      // sorti de l'écran (ou trop long) : il est arrivé
      if (dist(Q.x, Q.y, P.x, P.y) > pupOff() || Q.runT > 15) { Q.x = Q.to.x; Q.y = Q.to.y; }
      if (pupGo(Q, Q.to.x, Q.to.y, 300, dt, true) < 24) { helperSell(Q.to); Q.run = null; Q.px = null; if (dist(Q.x, Q.y, P.x, P.y) > pupOff()) { Q.x = pupHX(2); Q.y = pupHY(2); } }
      return;
    }
    if (dist(BERG.x + 150, BERG.y + 100, P.x, P.y) > 1500) { Q.moving = false; return; }   // personne ne le voit : inutile de calculer
    Q.hopT = (Q.hopT || 0) + dt; Q.hop = Math.abs(Math.sin(Q.hopT * 7)) * 22;
    if (Q.spin > 0) { Q.spin -= dt; Q.moving = false; Q.face = Math.floor(Q.hopT * 5) % 2 ? 1 : -1; Q.hop *= 1.5; return; }
    if (Q.px == null || pupGo(Q, Q.px, Q.py, 165, dt) < 8) {
      if (Q.px != null && R() < .35) { Q.spin = .9; if (dist(Q.x, Q.y, P.x, P.y) < 500) for (let k = 0; k < 5; k++) G.parts.push({ x: Q.x + (R() - .5) * 20, y: Q.y - 24, vx: (R() - .5) * 70, vy: -40 - R() * 30, t: 0, life: .8, c: k % 2 ? '#ffd34a' : '#8fe36a', s: 3, g: 60 }); }
      const play = dist(P.x, P.y, BERG.x + 150, BERG.y + 100) < 380 && R() < .5;
      for (let t = 0; t < 8; t++) { const x = play ? P.x + (R() - .5) * 200 : BERG.x - 70 + R() * (BERG.w + 140), y = play ? P.y + (R() - .5) * 140 : BERG.y + 50 + R() * (BERG.h + 60); if (!blocked(x, y, 14) && unlocked(zoneAt(x, y))) { Q.px = x; Q.py = y; break; } }
    }
  }];
function pupUpdate(i, dt, inside) {
  const Q = PUPS[i], fed = pupLeft() > 0, B = BERG; Q.hop = 0; if (!Q.mode) Q.mode = 'home';
  if (Q.mode === 'work') {
    Q.awake = (Q.awake || 0) + dt;
    const tired = Q.awake > PUP_AWAKE[i] && !Q.atk && !Q.hunt && !Q.run;
    if (Q.run === 'home') { PUP_WORK[i](Q, dt); return; }   // il finit toujours son voyage
    if (fed && !tired && PUP_WANT[i]()) { PUP_WORK[i](Q, dt); return; }
    // fini, fatigué ou affamé : retour à la bergerie pour une sieste
    if (Q.got > 0) floatText(Q.x, Q.y - 56, `+${fmt(Q.got)} 🪙`, '#ffd34a', 1.3);
    Q.mode = 'back'; Q.awake = 0; Q.got = 0; Q.atk = Q.hunt = Q.coin = Q.run = null; Q.rest = fed ? PUP_REST[i] : 0;
  }
  if (i === 2 && fed && Q.mode !== 'work' && helperDue()) { Q.mode = 'work'; Q.rest = Q.sleep = Q.awake = 0; Q.px = null; return; }   // le sac est plein : fini la sieste
  if (Q.mode === 'back') {
    const hx = pupHX(i), hy = pupHY(i);
    if (dist(Q.x, Q.y, P.x, P.y) > pupOff() && dist(Q.x, Q.y, hx, hy) > 200) { Q.x = hx; Q.y = hy; }   // sorti de l'écran : il est rentré
    if (pupGo(Q, hx, hy, 250, dt) < 6) { Q.mode = 'home'; Q.moving = false; Q.sleep = Q.rest; Q.wait = .5; }
    return;
  }
  if (Q.rest > 0) { Q.rest -= dt; Q.sleep = Math.max(0, Q.rest); Q.moving = false; return; }
  if (!fed) { Q.sleep = 0; if (pupGo(Q, pupHX(i), pupHY(i), 40, dt) < 4) Q.moving = false; return; }   // affamé : il attend dans son nid
  if (PUP_WANT[i]()) { Q.mode = 'work'; Q.sleep = 0; Q.awake = 0; Q.px = null; return; }
  movePup(Q, B, PUP.near, inside, dt);
}
// noms des louveteaux (26/12) : choisis par le joueur, gardés seulement dans sa sauvegarde (jamais envoyés ailleurs)
const PUP_NAME_MAX = 12;
const pupName = i => (S.pupNames || [])[i] || '';
const cleanName = t => String(t || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, PUP_NAME_MAX);
const escH = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function pupNamesHTML() {
  const n = pupCount(); if (!n) return '';
  let h = L(`<div class="box" id="s-pupnames" style="margin-top:14px"><h2>🐺 Tes louveteaux</h2><p class="sub">Donne un nom à chacun (${PUP_NAME_MAX} lettres max). Il s'affiche au-dessus de lui dans la bergerie.</p>`,
    `<div class="box" id="s-pupnames" style="margin-top:14px"><h2>🐺 Your pups</h2><p class="sub">Give each one a name (${PUP_NAME_MAX} letters max). It shows above them in the sheepfold.</p>`);
  for (let i = 0; i < n; i++) {
    const bd = BANDANAS[i] || BANDANAS[0];
    h += `<div class="row" style="margin:6px 0;align-items:center"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${bd.c};border:2px solid ${bd.d};margin-right:6px"></span>
      <span style="min-width:120px">${L('Bandana', 'Bandana')} ${bd.n}</span>
      <input class="qty pupname" type="text" maxlength="${PUP_NAME_MAX}" data-qty="pupname" data-id="${i}" value="${escH(pupName(i))}" placeholder="${L('Nom…', 'Name…')}" style="width:130px;text-align:left">
      <button class="btn small orange" data-act="pupname" data-id="${i}">${L('Nommer', 'Name')}</button></div><p class="sub" style="margin:0 0 8px">${PUP_ROLES[i]}</p>`;
  }
  return h + '</div>';
}
const pupCount = () => S.pup ? Math.max(1, Math.min(PUP_MAX, S.pupN || 1)) : 0;
// paille du sol, tirée une fois pour toutes
const STRAW = (() => { const r = mulberry32(7), a = []; for (let i = 0; i < 260; i++) a.push([BERG.x + 14 + r() * (BERG.w - 28), BERG.y + 40 + r() * (BERG.h - 50), r() * TAU, 5 + r() * 9, r() < .5 ? '#e8c46a' : r() < .5 ? '#d9a948' : '#f3dc8e']); return a; })();
function drawBergGround(vx0, vy0, vx1, vy1) {
  const B = BERG; if (B.x > vx1 || B.x + B.w < vx0 || B.y - 40 > vy1 || B.y + B.h < vy0) return;
  // litière de paille
  ctx.fillStyle = '#c9a457'; ctx.beginPath(); ctx.roundRect(B.x + 6, B.y + 32, B.w - 12, B.h - 36, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,235,170,.25)'; ctx.beginPath(); ctx.roundRect(B.x + 14, B.y + 38, B.w - 28, B.h - 54, 12); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineWidth = 1.6;
  for (const [x, y, a, l, c] of STRAW) { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .5); ctx.stroke(); }
  ctx.lineCap = 'butt';
  // nid de paille où dort le louveteau
  for (let i = 0; i < Math.max(1, pupCount()); i++) { const nx = pupHX(i), ny = pupHY(i) - 1; ell(nx, ny + 4, 36, 13, 'rgba(90,60,20,.3)'); ell(nx, ny, 32, 11, '#b88a3c'); ell(nx, ny - 2, 25, 7, '#e3bd62'); }
  woodFence(B.x, B.y + 30, B.w, B.h - 26);
  // panneau
  const sx = B.x + B.w / 2, lab = pupCount() > 1 ? L(`BERGERIE · ${pupCount()}/${PUP_MAX} LOUVETEAUX`, `SHEEPFOLD · ${pupCount()}/${PUP_MAX} PUPS`) : L('BERGERIE DU LOUVETEAU', "PUP'S SHEEPFOLD");
  ctx.font = '900 13px system-ui,"Segoe UI",Roboto,sans-serif'; const tw = Math.max(220, ctx.measureText(lab).width + 30);
  woodSign(sx - tw / 2, B.y - 14, tw, 44);
  ctx.fillStyle = '#fff4dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, sx, B.y);
  ctx.font = '700 11px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.fillStyle = '#ffe3a0';
  const hl = pupLeft(), hungry = S.pup && hl < 12 * 3600e3;
  if (hungry) ctx.fillStyle = Math.floor(G.t * 2) % 2 ? '#ff9a7a' : '#ffd0b0';
  ctx.fillText(S.pup ? (hl <= 0 ? L('Affamé ! Nourris-le pour retrouver les os dorés', 'Starving! Feed it to get golden bones back') : hungry ? L(`Il a faim ! Nourris-le (reste ${fmtH(hl)})`, `It's hungry! Feed it (${fmtH(hl)} left)`) : pupNextIn() >= 0 && G.t % 8 < 4 ? (pupNextIn() > 1 ? L(`Prochain bébé loup dans ${pupNextIn()} jours`, `Next baby wolf in ${pupNextIn()} days`) : L('Prochain bébé loup : demain !', 'Next baby wolf: tomorrow!')) : L(`Rassasié · à nourrir dans ${fmtH(hl)}`, `Full · feed it within ${fmtH(hl)}`))
    : S.pupGone ? L(`Il revient dans ${PUP_DAYS - pupRetN()} jour${PUP_DAYS - pupRetN() > 1 ? 's' : ''} de suite`, `Back after ${PUP_DAYS - pupRetN()} more day${PUP_DAYS - pupRetN() > 1 ? 's' : ''} in a row`)
    : L(`Série de connexion : ${Math.min(PUP_DAYS, curStreak())}/${PUP_DAYS} jours`, `Login streak: ${Math.min(PUP_DAYS, curStreak())}/${PUP_DAYS} days`), sx, B.y + 17);
}
function bergObjs() {
  const B = BERG, a = [{ k: 'barn', x: B.x + 58, y: B.y + 112 }, { k: 'hay', x: B.x + B.w - 46, y: B.y + 82 }, { k: 'hay', x: B.x + B.w - 80, y: B.y + 100 }, { k: 'sheaf', x: B.x + 34, y: B.y + 178 }];
  if (!S.pup) a.push({ k: 'wait', x: B.x + 90, y: B.y + 151 });
  return a;
}
function drawBergObj(o) {
  if (o.k === 'barn') { if (!drawArt('barn', o.x, o.y, 82, 1)) { ctx.fillStyle = '#8a4636'; ctx.fillRect(o.x - 40, o.y - 60, 80, 60); } return; }
  if (o.k === 'hay') { drawArt('haybale', o.x, o.y, 40, 1); return; }
  if (o.k === 'sheaf') { drawArt('sheaf', o.x, o.y, 38, 1); return; }
  if (o.k === 'wait') {   // place vide : un petit cadenas doré flotte au-dessus du nid
    const b = Math.sin(G.t * 2.4) * 3; ell(o.x, o.y - 30 + b, 20, 20, 'rgba(255,220,120,.25)');
    ctx.fillStyle = '#f2c230'; ctx.strokeStyle = '#7a4e0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(o.x - 9, o.y - 34 + b, 18, 14, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(o.x, o.y - 34 + b, 6, Math.PI, 0); ctx.stroke(); return;
  }
  // le louveteau : le loup du joueur en tout petit, qui trotte, s'assied et fait la sieste
  const Q = PUPS[o.i] || PUP, bd = BANDANAS[o.i] || BANDANAS[0], hop = Q.hop || 0;
  if (Q.run === 'home' && S.pupLoot) drawEmo('🎒', 24, o.x - Q.face * 15, o.y - hop - 21);   // le butin sur le dos, derrière lui
  ctx.save(); ctx.translate(o.x, o.y - hop);
  if (Q.sleep > 0) { const br = 1 + Math.sin(G.t * 2 + o.i) * .03; ctx.scale(.62, .4 * br); }   // couché en boule, il respire doucement
  else ctx.scale(.55, .55);
  drawCanine(0, 0, Q.face, G.t * 1.4 + o.i * .7, Q.moving, Object.assign({}, (SKINS[0] || {}).pal || {}, { spr: 'wolf', closed: Q.sleep > 0, hop: hop / .55 }));
  drawBandana(Q, bd);
  ctx.restore();
  if (o.i === 0 && pupLeft() < 12 * 3600e3) {   // bulle « j'ai faim » avec un morceau de viande
    const by = o.y - 64 + Math.sin(G.t * 3) * 2; ctx.fillStyle = '#fff'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(o.x + 18, by, 15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(o.x + 8, by + 11); ctx.lineTo(o.x + 4, by + 22); ctx.lineTo(o.x + 15, by + 13); ctx.fill();
    if (!drawArt('steak', o.x + 18, by + 9, 18, 1, { shadow: false })) { ctx.fillStyle = '#b84a3a'; ctx.beginPath(); ctx.ellipse(o.x + 18, by, 9, 6, 0, 0, TAU); ctx.fill(); }
  }
  if (pupName(o.i)) {   // le nom choisi par le joueur, dans la couleur de son bandana
    ctx.font = '800 12px system-ui,"Segoe UI",Roboto,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,10,.75)'; ctx.strokeText(pupName(o.i), o.x, o.y - (Q.sleep > 0 ? 38 : 48) - hop); ctx.fillStyle = bd.c === '#f2b81e' ? '#ffe27a' : '#fff'; ctx.fillText(pupName(o.i), o.x, o.y - (Q.sleep > 0 ? 38 : 48) - hop);
  }
  if (Q.sleep > 0 && Math.floor(G.t * 1.5 + o.i) % 2) { ctx.font = '800 13px Georgia,serif'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'center'; ctx.fillText('z', o.x + 16, o.y - 36 - (G.t * 10 % 10)); }
}
// bandana noué au cou (repère du sprite du loup, échelle 1 avant le ×0,55)
function drawBandana(Q, bd) {
  const H = 74, moving = Q.moving, bob = moving ? Math.abs(Math.sin((G.t * 1.4) * 12)) * 4 : 0;
  ctx.save(); ctx.translate(0, -bob); ctx.scale(Q.face, 1);
  const nx = H * .04, ny = -H * .6;
  ctx.scale(1.2, 1.2); ctx.translate(nx * (1 / 1.2 - 1), ny * (1 / 1.2 - 1));
  ctx.lineWidth = 2; ctx.strokeStyle = bd.d; ctx.fillStyle = bd.c; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(nx - 13, ny - 6); ctx.quadraticCurveTo(nx, ny + 2, nx + 14, ny - 8); ctx.lineTo(nx + 11, ny - 1); ctx.lineTo(nx + 1, ny + 15); ctx.lineTo(nx - 11, ny + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; for (const [dx, dy] of [[-4, 1], [4, 0], [1, 7]]) { ctx.beginPath(); ctx.arc(nx + dx, ny + dy, 1.6, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function movePup(Q, B, near, inside, dt) {
  if (Q.sleep > 0) { Q.sleep -= dt; Q.moving = false; return; }
  if (Q.wait > 0) { Q.wait -= dt; Q.moving = false; if (Q.wait <= 0) { if (!near && R() < .25) { Q.sleep = 8 + R() * 10; Q.tx = B.x + 70 + R() * 50; Q.ty = B.y + 140 + R() * 16; } else { Q.tx = B.x + 40 + R() * (B.w - 80); Q.ty = B.y + 70 + R() * (B.h - 90); } } return; }
  const dx = Q.tx - Q.x, dy = Q.ty - Q.y, d = Math.hypot(dx, dy);
  if (d < 3) { Q.moving = false; Q.wait = .8 + R() * 2.5; if (near && inside) { Q.tx = clamp(P.x + (R() - .5) * 90, B.x + 30, B.x + B.w - 30); Q.ty = clamp(P.y + 10 + (R() - .5) * 40, B.y + 60, B.y + B.h - 18); Q.wait = .4 + R() * .6; } return; }
  const sp = near ? 80 : 38; Q.x += dx / d * Math.min(d, sp * dt); Q.y += dy / d * Math.min(d, sp * dt); Q.moving = true; if (Math.abs(dx) > 1) Q.face = dx > 0 ? 1 : -1;
}
// jours restants avant le prochain louveteau (0 = il est dû, -1 = portée complète) :
// un par tranche de 3 jours de série ; sinon 3 jours après le dernier arrivé, avec au moins 3 jours de suite
function pupNextIn() {
  const n = pupCount(), st = curStreak(); if (n >= PUP_MAX) return -1;
  if (!n) return Math.max(0, PUP_DAYS - st);
  if (Math.floor(st / PUP_DAYS) > n) return 0;
  return Math.max(0, PUP_DAYS - st, PUP_DAYS - (dayNum() - Math.max(S.pup, S.pupAdd || 0)));
}
// un nouveau louveteau rejoint la portée dès qu'il est dû (vérifié à l'ouverture et toutes les 5 s)
function addPup() {
  const dn = dayNum();
  if (!S.pup || S.daily.last !== dn || pupNextIn() !== 0) return;
  S.pupN = pupCount() + 1; S.pupAdd = dn; S.pupMeat += 1; save(true);
  const bd = BANDANAS[S.pupN - 1], Q = PUPS[S.pupN - 1]; Q.x = BERG.x + 120; Q.y = BERG.y + 130;
  Tel.send('pup_unlocked', { streak: Math.min(S.daily.streak, 99), pups: S.pupN });
  popup(L(`<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>Un nouveau bébé loup !</h2><p>Encore <b>${PUP_DAYS} jours de suite</b> : un louveteau au <b style="color:${bd.c}">bandana ${bd.n}</b> rejoint la bergerie. Tu as maintenant <b>${S.pupN} louveteau${S.pupN > 1 ? 'x' : ''}</b> sur ${PUP_MAX}.</p><p class="sub">Chacun t'apporte 3 os dorés par jour quand tu passes les voir. Le marchand t'offre 1 viande. Un repas nourrit toute la portée pour 2 jours.${S.pupN < PUP_MAX ? ` Prochain louveteau : encore ${PUP_DAYS} jours de suite.` : ' La portée est au complet !'}</p>`,
    `<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>A new baby wolf!</h2><p>Another <b>${PUP_DAYS} days in a row</b>: a pup with a <b style="color:${bd.c}">${bd.n} bandana</b> joins the sheepfold. You now have <b>${S.pupN} pup${S.pupN > 1 ? 's' : ''}</b> out of ${PUP_MAX}.</p><p class="sub">Each one brings you 3 golden bones a day when you visit. The merchant gives you 1 meat. One meal feeds the whole litter for 2 days.${S.pupN < PUP_MAX ? ` Next pup: another ${PUP_DAYS} days in a row.` : ' The litter is complete!'}</p>`) + `<p class="sub"><b>${PUP_ROLES[S.pupN - 1]}</b><br>${L('Entre deux sorties, il rentre dormir dans la bergerie.', 'Between outings, it goes back to sleep in the sheepfold.')}</p>`,
    [{ label: L('Aller les voir', 'Go see them'), cls: 'orange', fn: () => { G.pupGuide = true; } }]);
}
// petit comportement du louveteau, et accueil quand le loup entre dans l'enclos
function updatePup(dt) {
  G.pupChk = (G.pupChk || 0) - dt; if (G.pupChk <= 0) { G.pupChk = 5; checkPupHunger(); countPupReturn(); checkMidnight(); if (!G.dayPop && !dogChasing()) addPup(); }
  const B = BERG, inside = inRect(P.x, P.y, { x: B.x - 20, y: B.y + 10, w: B.w + 40, h: B.h + 30 });
  if (inside && !PUP.near) {
    PUP.near = true;
    if (!S.pup && S.pupGone) toast(L(`Ton louveteau est reparti dans la forêt. Reviens jouer ${PUP_DAYS} jours de suite pour qu'il revienne (${pupRetN()}/${PUP_DAYS}).`, `Your pup went back to the forest. Come back and play ${PUP_DAYS} days in a row to bring it back (${pupRetN()}/${PUP_DAYS}).`), 'gold', 4200);
    else if (!S.pup) toast(L(`Reviens jouer ${PUP_DAYS} jours de suite : un bébé loup viendra vivre dans cette bergerie ! (série : ${Math.min(PUP_DAYS, curStreak())}/${PUP_DAYS})`, `Come back and play ${PUP_DAYS} days in a row: a baby wolf will come and live in this sheepfold! (streak: ${Math.min(PUP_DAYS, curStreak())}/${PUP_DAYS})`), 'gold', 4200);
    else {
      if (!(PUP.rest > 0) && (PUP.mode || 'home') === 'home') PUP.sleep = 0; PUP.tx = P.x; PUP.ty = clamp(P.y, B.y + 60, B.y + B.h - 20); PUP.wait = 0;
      if (pupLeft() <= 0) { sfx('no'); toast(S.pupMeat > 0 ? L('Affamés, tes louveteaux ne t\'apportent pas d\'os : appuie sur « Nourrir » !', 'Starving, your pups bring no bones: press "Feed"!') : L('Affamés, tes louveteaux ne t\'apportent pas d\'os : achète de la viande chez le marchand ambulant !', 'Starving, your pups bring no bones: buy meat from the traveling merchant!'), 'bad', 3800); }
      else if (S.pupPet !== dayNum()) { S.pupPet = dayNum(); const nb = 3 * pupCount(); S.bones += nb; sfx('legend'); toast(pupCount() > 1 ? L(`Tes ${pupCount()} louveteaux te font la fête et t'apportent ${nb} os dorés !`, `Your ${pupCount()} pups are thrilled to see you and bring you ${nb} golden bones!`) : L('Ton louveteau te fait la fête et t\'apporte 3 os dorés !', 'Your pup is thrilled to see you and brings you 3 golden bones!'), 'legend', 3600); updateHUD(); save(); }
      else if (pupLeft() < 24 * 3600e3) { sfx('click'); toast(S.pupMeat > 0 ? L('Ton louveteau a faim : appuie sur « Nourrir le louveteau » !', 'Your pup is hungry: press "Feed the pup"!') : L('Ton louveteau a faim ! Achète de la viande chez le marchand ambulant (le blaireau).', 'Your pup is hungry! Buy meat from the traveling merchant (the badger).'), 'gold', 3600); }
      else { sfx('click'); toast(L('Ton louveteau remue la queue en te voyant !', 'Your pup wags its tail when it sees you!'), 'gold'); }
    }
  } else if (!inside && dist(P.x, P.y, B.x + B.w / 2, B.y + B.h / 2) > 260) PUP.near = false;
  if (!S.pup) return;
  if (PUP.near && inside && (PUP.mode || 'home') === 'home' && R() < dt * 2) G.parts.push({ x: PUP.x + (R() - .5) * 14, y: PUP.y - 34, vx: (R() - .5) * 20, vy: -34, t: 0, life: .9, c: '#ff7a9a', s: 3, g: -10 });
  const lt = TRAIL[TRAIL.length - 1];
  if (!lt || dist(lt[0], lt[1], P.x, P.y) > 13) { if (lt && dist(lt[0], lt[1], P.x, P.y) > 200) TRAIL.length = 0; TRAIL.push([P.x, P.y]); if (TRAIL.length > 90) TRAIL.shift(); }
  for (let i = 0; i < pupCount(); i++) pupUpdate(i, dt, inside);
}
const fmtH = ms => { const h = Math.max(0, Math.ceil(ms / 3600e3)); return h >= 24 ? L(`${Math.floor(h / 24)} j ${h % 24} h`, `${Math.floor(h / 24)}d ${h % 24}h`) : `${h} h`; };
const pupLeft = () => S.pup ? PUP_HUNGER - (nowMs() - (S.pupFed || nowMs())) : Infinity;
const pupRetN = () => { const dn = dayNum(), r = S.pupRet || { last: 0, n: 0 }; return r.last === dn || r.last === dn - 1 ? r.n : 0; };
const MEAT_PRICE = () => Math.round(60 * (1 + .4 * (S.den - 1)));
// plus de 2 jours sans manger : le louveteau repart dans la forêt chercher à manger
function checkPupHunger() {
  // les louveteaux ne partent jamais (ils serviront plus tard) : affamés, ils ne rapportent plus d'os jusqu'au repas suivant
  if (!S.pup || pupLeft() > 0 || G.pupStarveSaid) return;
  G.pupStarveSaid = true;
  if (G.state === 'play') toast(pupCount() > 1 ? L('Tes louveteaux sont affamés ! Nourris-les pour retrouver tes os dorés.', 'Your pups are starving! Feed them to get your golden bones again.') : L('Ton louveteau est affamé ! Nourris-le pour retrouver tes os dorés.', 'Your pup is starving! Feed it to get your golden bones again.'), 'bad', 4200);
}
// après une fugue : 7 jours de jeu d'affilée pour le faire revenir
function countPupReturn() {
  if (S.pup || !S.pupGone) return;
  const dn = dayNum(), r = S.pupRet || (S.pupRet = { last: 0, n: 0 });
  if (r.last === dn) return;
  r.n = r.last === dn - 1 ? r.n + 1 : 1; r.last = dn; save();
  if (r.n < PUP_DAYS) { toast(L(`Retour du louveteau : jour ${r.n}/${PUP_DAYS}. Reviens demain !`, `Pup's return: day ${r.n}/${PUP_DAYS}. Come back tomorrow!`), 'gold', 3600); return; }
  S.pup = dn; S.pupGone = 0; S.pupFed = nowMs(); S.pupMeat += 1; save(true);
  Tel.send('pup_returned', { days: r.n });
  popup(L(`<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>Ton louveteau est revenu !</h2><p>Tu es revenu ${PUP_DAYS} jours de suite : il a retrouvé le chemin de la bergerie. Le marchand t'offre un morceau de viande pour fêter ça.</p><p class="sub">N'oublie pas : de la viande au moins tous les 2 jours.</p>`,
    `<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>Your pup is back!</h2><p>You came back ${PUP_DAYS} days in a row: it found its way back to the sheepfold. The merchant gives you a piece of meat to celebrate.</p><p class="sub">Don't forget: meat at least every 2 days.</p>`),
    [{ label: L('Aller le voir', 'Go see it'), cls: 'orange', fn: () => { G.pupGuide = true; } }]);
}
function feedPup() {
  if (!S.pup) return;
  if (S.pupMeat < 1) { sfx('no'); toast(L('Tu n\'as pas de viande : achète-en chez le marchand ambulant !', "You have no meat: buy some from the traveling merchant!"), 'bad', 3200); openPanel('merchant'); return; }
  const wasStarving = pupLeft() <= 0; S.pupMeat--; S.pupFed = nowMs(); G.pupStarveSaid = false; if (wasStarving) PUP.near = false; sfx('legend'); PUPS.forEach(q => { q.sleep = 0; q.rest = 0; });
  for (let i = 0; i < 14; i++) G.parts.push({ x: PUP.x + (R() - .5) * 20, y: PUP.y - 30, vx: (R() - .5) * 60, vy: -50 - R() * 30, t: 0, life: 1, c: i % 2 ? '#ff7a9a' : '#ffd34a', s: 3, g: 40 });
  toast(pupCount() > 1 ? L(`Miam ! Tes ${pupCount()} louveteaux sont rassasiés pour 2 jours. (viande restante : ${S.pupMeat})`, `Yum! Your ${pupCount()} pups are full for 2 days. (meat left: ${S.pupMeat})`) : L(`Miam ! Ton louveteau est rassasié pour 2 jours. (viande restante : ${S.pupMeat})`, `Yum! Your pup is full for 2 days. (meat left: ${S.pupMeat})`), 'legend', 3200);
  Tel.send('pup_fed', { meat: Math.min(99, S.pupMeat) }); updateHUD(); save();
}
function buyMeat(n) {
  const c = MEAT_PRICE() * n; if (S.coins < c) { sfx('no'); return; }
  S.coins -= c; S.pupMeat += n; sfx('deposit');
  toast(L(`Acheté : ${n} viande${n > 1 ? 's' : ''} pour le louveteau`, `Bought: ${n} meat for the pup`), 'gold');
}
// 3 jours de suite : le louveteau arrive (appelé quand la série du jour est comptée)
function checkPup() {
  if (S.pup || S.pupGone || S.daily.streak < PUP_DAYS) return;
  S.pup = dayNum(); S.pupFed = nowMs(); S.pupMeat += 1; save(true);
  Tel.send('pup_unlocked', { streak: Math.min(S.daily.streak, 99) });
  popup(L(`<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>Un bébé loup est arrivé !</h2><p>Tu es revenu <b>${PUP_DAYS} jours de suite</b> : un adorable louveteau s'est installé dans la <b>bergerie</b>, à droite de la route près de ta tanière.</p><p><b>Attention</b> : il faut le <b>nourrir avec de la viande au moins tous les 2 jours</b>. La viande s'achète chez le <b>marchand ambulant</b>. Le marchand t'offre déjà un premier morceau.</p><p class="sub">Il ne s'en va jamais, mais s'il a faim depuis plus de 2 jours, il ne t'apporte plus d'os dorés tant qu'il n'a pas mangé. Chaque jour, quand tu lui rends visite, il t'apporte 3 os dorés.</p>`,
    `<img src="img/wolf.png?v=${ART_V}" alt="" style="height:96px;transform:scale(.8)"><h2>A baby wolf has arrived!</h2><p>You came back <b>${PUP_DAYS} days in a row</b>: an adorable pup has moved into the <b>sheepfold</b>, to the right of the road near your den.</p><p><b>Careful</b>: you must <b>feed it meat at least every 2 days</b>. Meat is sold by the <b>traveling merchant</b>, who gives you a first piece for free.</p><p class="sub">It never leaves, but if it has been hungry for more than 2 days, it stops bringing you golden bones until it eats. Every day you visit, it brings you 3 golden bones.</p>`) + `<p class="sub"><b>${PUP_ROLES[0]}</b><br>${L('Entre deux sorties, il rentre dormir dans la bergerie.', 'Between outings, it goes back to sleep in the sheepfold.')}</p>`,
    [{ label: L('Aller le voir', 'Go see it'), cls: 'orange', fn: () => { G.pupGuide = true; } }]);
}
// compte le jour de connexion en cours. Horloge revenue un jour en arrière (voyage, fuseau horaire) : on ne touche à rien.
function countDay() {
  const dn = dayNum(), l = S.daily.last; if (l === dn || l === dn + 1) return false;
  S.daily.streak = l === dn - 1 ? S.daily.streak + 1 : 1; S.daily.last = dn; checkAch(); return true;
}
// minuit passe pendant la partie : le nouveau jour compte tout de suite si le joueur est vraiment là (un geste depuis moins de 2 min),
// puis le calendrier s'ouvre dès que le moment est calme (aucune fenêtre, aucun chien aux trousses, pas de pluie d'or)
function checkMidnight() {
  if (S.intro < 3 || S.playTime < 180 || !S.daily.last || G.calPending) return;
  if (Date.now() - (G.actT || 0) < 120000 && countDay()) { G.dayPop = true; updateBadges(); save(true); }
  if (!G.dayPop) return;
  if (!$('#popup').classList.contains('hidden') || !$('#modal').classList.contains('hidden') || dogChasing() || G.rainT > 0) return;
  G.dayPop = false;
  if (!S.quests.list.some(q => q.done && !q.claimed)) genQuests();   // une quête finie mais pas encore récupérée n'est pas perdue
  updateHUD(); updateBadges(); showDaily();
}
function showDaily() {
  const dn = dayNum();
  if (S.daily.claimed === dn || S.daily.claimed === dn + 1) return;
  countDay();
  if (!S.pup && S.daily.streak >= PUP_DAYS) pSet(checkPup, 50);
  else if (S.pup) pSet(addPup, 60);
  const day = (S.daily.streak - 1) % 30 + 1, r = calReward(day);
  let cells = '';
  for (let d = 1; d <= 30; d++) { const c = calReward(d); cells += L(`<div class="day ${d < day ? 'past' : d === day ? 'cur' : ''} ${[7, 14, 21, 30].includes(d) ? 'big' : ''}">J${d}<div class="de">${d < day ? '✅' : c.e}</div></div>`, `<div class="day ${d < day ? 'past' : d === day ? 'cur' : ''} ${[7, 14, 21, 30].includes(d) ? 'big' : ''}">D${d}<div class="de">${d < day ? '✅' : c.e}</div></div>`); }
  const claim = m => { S.daily.claimed = dn; giveCal(r, m); sfx('legend'); toast(L(`🎁 Jour ${day} : ${r.t}${m > 1 ? ' (x' + m + ')' : ''}`, `🎁 Day ${day}: ${r.t}${m > 1 ? ' (x' + m + ')' : ''}`), 'legend'); updateBadges(); save(); };
  popup(L(`<h2>📅 Calendrier du Loup — jour ${day}/30</h2><p>Série de connexion : <b>${S.daily.streak} jour${S.daily.streak > 1 ? 's' : ''}</b> 🔥 · J7 coffre rare · J14 coffre épique · J21 décoration exclusive · J30 skin exclusif</p><p class="sub">${S.pup ? `Ton bébé loup t'attend dans la bergerie : à nourrir dans ${fmtH(pupLeft())}.` : S.pupGone ? `Ton louveteau revient après ${PUP_DAYS} jours de suite (${pupRetN()}/${PUP_DAYS}).` : `Encore ${Math.max(0, PUP_DAYS - S.daily.streak)} jour${PUP_DAYS - S.daily.streak > 1 ? 's' : ''} de suite et un <b>bébé loup</b> viendra vivre dans la bergerie !`}</p><div class="days cal">${cells}</div><p>Aujourd'hui : <b>${r.t}</b></p>
    <p class="sub" style="font-size:12px;margin-top:6px">🎉 ${EV.n} — ${EV.d} · 📅 ${WEV.n}${WEV.ad ? ' (' + WEV.ad + ')' : ''}</p>`, `<h2>📅 Wolf's Calendar — day ${day}/30</h2><p>Login streak: <b>${S.daily.streak} day${S.daily.streak > 1 ? 's' : ''}</b> 🔥 · D7 rare chest · D14 epic chest · D21 exclusive decoration · D30 exclusive skin</p><p class="sub">${S.pup ? `Your baby wolf is waiting in the sheepfold: feed it within ${fmtH(pupLeft())}.` : S.pupGone ? `Your pup comes back after ${PUP_DAYS} days in a row (${pupRetN()}/${PUP_DAYS}).` : `${Math.max(0, PUP_DAYS - S.daily.streak)} more day${PUP_DAYS - S.daily.streak > 1 ? 's' : ''} in a row and a <b>baby wolf</b> will come and live in the sheepfold!`}</p><div class="days cal">${cells}</div><p>Today: <b>${r.t}</b></p>
    <p class="sub" style="font-size:12px;margin-top:6px">🎉 ${EV.n} — ${EV.d} · 📅 ${WEV.n}${WEV.ad ? ' (' + WEV.ad + ')' : ''}</p>`),
    [{ label: L('Récupérer', 'Claim'), cls: 'orange', fn: () => claim(1) }, { label: L(`x${adMult()} ▶ Pub`, `x${adMult()} ▶ Ad`), cls: 'purple', fn: () => Platform.rewarded(() => claim(adMult()), () => claim(1)) }]);
}
function checkOffline() {
  const mins = Math.min(480, (Date.now() - (S.lastSeen || Date.now())) / 60000);
  if (mins < 2) return;
  const c = Math.round(mins * denIncome());
  const keys = Object.keys(G.offSum || {}).filter(k => k !== 'coins');
  const prod = keys.length ? L(`<p>Tes assistants et tes ateliers ont produit :</p><div class="row" style="justify-content:center;margin:8px 0">${keys.map(k => `<span class="cost">${info(k).e} ${G.offSum[k]}</span>`).join(' ')}</div>`, `<p>Your helpers and workshops produced:</p><div class="row" style="justify-content:center;margin:8px 0">${keys.map(k => `<span class="cost">${info(k).e} ${G.offSum[k]}</span>`).join(' ')}</div>`) : '';
  const resto = G.offSum && G.offSum.coins ? L(`<p>Ventes du restaurant : <b>+${fmt(G.offSum.coins)} 🪙</b> (déjà ajoutées)</p>`, `<p>Restaurant sales: <b>+${fmt(G.offSum.coins)} 🪙</b> (already added)</p>`) : '';
  popup(L(`<div class="big-e">🐺💤</div><h2>Bon retour !</h2><p>Absent ${mins >= 60 ? Math.floor(mins / 60) + ' h ' : ''}${Math.round(mins % 60)} min. Revenu passif de la tanière :</p><h2 style="margin-top:6px">+${fmt(c)} 🪙</h2>${prod}${resto}`, `<div class="big-e">🐺💤</div><h2>Welcome back!</h2><p>Away for ${mins >= 60 ? Math.floor(mins / 60) + ' h ' : ''}${Math.round(mins % 60)} min. Den passive income:</p><h2 style="margin-top:6px">+${fmt(c)} 🪙</h2>${prod}${resto}`),
    [{ label: L('Récupérer', 'Claim'), cls: 'orange', fn: () => { addCoins(c); sfx('deposit'); } }, { label: L('x2 ▶ Pub', 'x2 ▶ Ad'), cls: 'purple', fn: () => Platform.rewarded(() => { addCoins(c * 2); sfx('deposit'); toast(`💰 +${fmt(c * 2)} 🪙`, 'gold'); }) }]);
}
function genQuests() {
  const dn = dayNum(); if (S.quests.day === dn && S.quests.list.length) return;
  const r = mulberry32(dn * 7919 + 13), tier = Math.min(2, Math.floor((S.den - 1) / 3)), list = [];
  let guard = 0;
  const pool = QUEST_TYPES.filter(q => !q.req || q.req());
  while (list.length < 3 && guard++ < 100) {
    const q = pick(list.length === 0 ? pool.filter(x => x.farm) : pool, r); if (list.some(x => x.id === q.id)) continue;
    const n = q.n[tier];
    list.push({ id: q.id, k: q.k, n, p: 0, txt: q.t(n), done: false, claimed: false, b: 2 + tier + (list.length === 2 ? 1 : 0), c: 60 * (tier + 1) * S.den });
  }
  S.quests = { day: dn, list, bonus: false };
}

/* ================= Boucle ================= */
function resize() {
  DPR = Math.max(1, Math.min(document.body.classList.contains('touch') ? 1.5 : 2, window.devicePixelRatio || 1) * (G.qual || 1)); VW = innerWidth; VH = innerHeight;
  cvs.width = Math.round(VW * DPR); cvs.height = Math.round(VH * DPR); cvs.style.width = VW + 'px'; cvs.style.height = VH + 'px';
  SCALE = clamp(Math.min(VW / 980, VH / 640), .58, 1.3); G.holdDraw = true;
}
addEventListener('resize', resize);
let last = performance.now();
function frame(now) {
  holdSync();
  // pause de la plateforme ou pub : l'image reste figée, rien n'avance
  if (clkAt) { last = now; document.body.classList.toggle('no-focus', !document.hasFocus()); if (G.holdDraw) { G.holdDraw = false; render(); } Tel.tick(); Tel.frame(performance.now(), false); requestAnimationFrame(frame); return; }
  if ((G.sbT = (G.sbT || 0) + 1) % 6 === 0) SBARS.forEach(sbarOne);
  const rawDt = (now - last) / 1000, dt = Math.min(.05, rawDt); last = now;
  G.t += dt;
  // qualité adaptative : si l'appareil peine (moins de ~40 images/s pendant 4 s), on baisse la résolution de rendu
  if (!document.hidden && rawDt < .5) { G.fpsN = (G.fpsN || 0) + 1; G.fpsT = (G.fpsT || 0) + rawDt;
    if (G.fpsT > 4) { const avg = G.fpsT / G.fpsN; G.fpsN = 0; G.fpsT = 0; if (avg > 1 / 40 && (G.qual || 1) > .6) { G.qual = Math.max(.6, (G.qual || 1) - .2); resize(); } } }
  if (G.state === 'play' && !platformHold()) {
    tickEconomy(dt); updateGifts(dt);
    G.panelT -= dt;
    if (G.panelT <= 0) { G.panelT = .5; if (!$('#modal').classList.contains('hidden')) refreshPanelLive(); }
    G.lbT -= dt; if (G.lbT <= 0) { G.lbT = 60; const sc = renown(); if (sc !== S.lbSent) { S.lbSent = sc; Platform.submitScore(sc); } }
  }
  if (G.state === 'play' && !G.paused && !platformHold()) {
    update(dt);
    G.cam.x += (P.x - G.cam.x) * Math.min(1, dt * 6); G.cam.y += (P.y - 20 - G.cam.y) * Math.min(1, dt * 6);
  } else if (G.state === 'title') {
    G.cam.x = 520 + Math.sin(G.t * .15) * 240; G.cam.y = 1380 + Math.cos(G.t * .12) * 120;
    for (const r of rivals) if (r.zone === 0) r.t += dt;
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  const hw = VW / 2 / SCALE, hh = VH / 2 / SCALE;
  G.cam.x = clamp(G.cam.x, X_MIN + hw - 200, W_WORLD - hw + 200); G.cam.y = clamp(G.cam.y, Y_MIN + hh - 200, H_WORLD - hh + 200);
  render();
  Tel.tick();
  Tel.frame(performance.now(), G.state === 'play' && !G.paused && !platformHold() && $('#modal').classList.contains('hidden'));
  if (G.state === 'play') {
    G.hudT -= dt; if (G.hudT <= 0) { G.hudT = .12; updateHUD(); }
    if ((G.mmT = (G.mmT || 0) + 1) % 3 === 0) drawMinimap();
    if (!G.paused) scheduleMusic();
  }
  requestAnimationFrame(frame);
}
function startGame() {
  audio(); sfx('level');
  $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden');
  G.state = 'play'; G.cam.x = P.x; G.cam.y = P.y;
  if (G.squirrelRefund) { toast(L(`🐿️ L'Écureuil meunier est parti : ${fmt(G.squirrelRefund)} 🪙 remboursées`, `🐿️ The miller squirrel left: ${fmt(G.squirrelRefund)} 🪙 refunded`), '', 6000); G.squirrelRefund = 0; save(); }
  if (G.newZones && G.newZones.length) { const zs = G.newZones.map(z => z.ico + ' ' + z.n).join(', '); pSet(() => { toast(L(`🗺️ Nouveaux territoires offerts, à gauche de ta tanière : ${zs} !`, `🗺️ New territories for free, to the left of your den: ${zs}!`), 'legend', 9000); sfx('legend'); }, 2500); G.newZones = null; }
  $('#event-banner').textContent = `🎉 ${EV.n} · 📅 ${WEV.n}`;
  simulateOffline(); checkMerchant();
  genQuests(); updateHUD(); updateBadges(); drawMinimap();
  if (S.pupLoot) helperSell(DEPOSIT);   // jeu fermé pendant un voyage : le butin n'est pas perdu
  checkOffline();
  checkPupHunger(); countPupReturn();
  if (S.pup && pupLeft() < 24 * 3600e3) pSet(() => toast(L(`Ton louveteau a faim : nourris-le dans moins de ${fmtH(pupLeft())} (viande chez le marchand).`, `Your pup is hungry: feed it within ${fmtH(pupLeft())} (meat at the merchant).`), 'gold', 4500), 1500);
  // calendrier : tout de suite pour un joueur qui revient, après 3 min de jeu pour une nouvelle partie
  if (S.intro >= 3 && S.playTime >= 180) showDaily(); else G.calPending = true;
  S.guideSeen = true;      // plus de fenêtre « Besoin d'aide ? » : le tuto se fait en jouant, le bouton ❓ arrive ensuite
  if (S.intro < 3) introStart();
  if (false) { popup(L(`<div class="big-e">❓</div><h2>Besoin d'aide ?</h2><p>Le <b>Tuto</b> explique tout : la ferme, le blé, les ateliers, les recettes, où trouver les ingrédients… et te donne ton prochain objectif.</p><p class="sub">Tu le retrouves à tout moment avec le bouton ❓ en haut à droite.</p>`, `<div class="big-e">❓</div><h2>Need help?</h2><p>The <b>Tutorial</b> explains everything: the farm, wheat, workshops, recipes, where to find ingredients… and gives you your next goal.</p><p class="sub">You can open it anytime with the ❓ button at the top right.</p>`), [{ label: L('Ouvrir le tuto', 'Open the tutorial'), cls: 'orange', fn: () => openPanel('guide') }, { label: L('Plus tard', 'Later') }]); }
  G.zoneNow = zoneAt(P.x, P.y); showZoneTitle(ZONES[G.zoneNow]);
  Platform.start(); save();
}
addEventListener('pagehide', () => { try { Tel.exit(); } catch (e) { } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(true); if (G.state === 'play') Platform.stop(); if (AC) AC.suspend(); }
  else { if (G.state === 'play') Platform.start(); if (AC && !platformHold()) AC.resume(); Platform.resync(); }
});
// jeu laissé affiché sans y toucher (3 min) : on revérifie aussi au premier geste
{ let last = Date.now(); const act = () => { const n = Date.now(); if (n - last > 180000) Platform.resync(); last = G.actT = n; }; addEventListener('pointerdown', act, true); addEventListener('keydown', act, true); }
addEventListener('pagehide', () => save(true));
// Chrome gèle la page quand on ferme le capot ou qu'il met l'onglet en veille : on sauvegarde juste avant
document.addEventListener('freeze', () => save(true));

async function init() {
  { const h = document.createElement('div'); h.id = 'hold'; h.innerHTML = `<b>${L('Pause', 'Paused')}<small>${L('Touche le jeu pour continuer', 'Tap the game to continue')}</small></b>`; document.body.appendChild(h); }
  // 1. le SDK d'abord, avant de charger quoi que ce soit du jeu
  await Platform.init();
  Platform.progress(10);
  // 2. la progression du joueur
  RAW_SAVE = await Platform.loadSave();
  Platform.progress(35);
  resize(); load(); RAW_SAVE = null;
  // écran titre : on annonce le bébé loup des 3 jours de connexion d'affilée
  { const pn = $('#pup-note'), n = Math.min(PUP_DAYS, curStreak());
    const img = `<img src="img/wolf.png?v=${ART_V}" alt="">`, hl = pupLeft(), rn = pupRetN();
    if (pn) pn.innerHTML = S.pup ? (hl < 24 * 3600e3 ? L(`${img}<span>Ton <b>bébé loup</b> a faim ! Donne-lui de la viande du marchand.<small>${hl <= 0 ? 'Affamé : plus d\'os dorés tant qu\'il n\'a pas mangé' : 'À nourrir dans ' + fmtH(hl)}</small></span>`, `${img}<span>Your <b>baby wolf</b> is hungry! Give it meat from the merchant.<small>${hl <= 0 ? 'Starving: no golden bones until it eats' : 'Feed it within ' + fmtH(hl)}</small></span>`)
        : L(`${img}<span>Ton <b>bébé loup</b> t'attend dans la bergerie !<small>Nourris-le avec de la viande au moins tous les 2 jours</small></span>`, `${img}<span>Your <b>baby wolf</b> is waiting in the sheepfold!<small>Feed it meat at least every 2 days</small></span>`))
      : S.pupGone ? L(`${img}<span>Ton <b>bébé loup</b> est reparti dans la forêt. Reviens jouer <b>3 jours de suite</b> pour qu'il revienne !<small>Retour : ${rn}/3</small></span>`, `${img}<span>Your <b>baby wolf</b> went back to the forest. Come back and play <b>3 days in a row</b> to bring it back!<small>Return: ${rn}/3</small></span>`)
      : L(`${img}<span>Reviens jouer <b>3 jours de suite</b> : un <b>bébé loup</b> viendra vivre dans ta bergerie ! Il faudra le nourrir tous les 2 jours.<small>Série actuelle : ${n}/3 jour${n > 1 ? 's' : ''}</small></span>`, `${img}<span>Come back and play <b>3 days in a row</b>: a <b>baby wolf</b> will come and live in your sheepfold! You'll feed it every 2 days.<small>Current streak: ${n}/3 day${n !== 1 ? 's' : ''}</small></span>`); }
  Platform.progress(55);
  genWorld(); spawnNPCs(); syncBonusDogs(false);
  Platform.progress(85);
  if (!playerBlocked(S.px, S.py, P.r) && unlocked(zoneAt(S.px, S.py))) { P.x = S.px; P.y = S.py; }
  for (let i = 0; i < 6; i++) maintainItems();
  G.cam.x = 520; G.cam.y = 1380;
  // sans pubs (CrazyGames Basic Launch, test local) : aucune mention de pub dans les événements de la semaine
  if (!Platform.adsOK()) { document.body.classList.add('no-ads'); WEEKLY.forEach(w => { delete w.ad; }); }
  $('#btn-play').addEventListener('click', startGame);
  $('#intro-skip').textContent = L('Passer le tuto ⏭', 'Skip tutorial ⏭');
  $('#intro-skip').addEventListener('click', () => { audio(); sfx('click'); if (S.intro < 3) introDone(true); });
  requestAnimationFrame(frame);
  Platform.progress(100);
  // 3. première image jouable à l'écran : on prévient la plateforme, puis le joueur entre directement dans le jeu
  //    (plus d'écran titre à franchir : la moitié des joueurs partaient avant d'appuyer sur Jouer)
  //    (prévenu après la 1re image dessinée, ou au plus tard 300 ms après : un onglet caché ne dessine rien et le signal n'arrivait jamais)
  { let sent = false; const go = () => { if (sent) return; sent = true; Platform.ready(); if (G.newPlayer && G.state === 'title') startGame(); };
    requestAnimationFrame(go); setTimeout(go, 300); }
  // le navigateur n'autorise le son qu'après un premier geste du joueur : on le démarre au premier toucher, clic ou touche
  const unlock = () => { audio(); ['pointerdown', 'keydown', 'touchstart'].forEach(ev => removeEventListener(ev, unlock, true)); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, true));
}
init();
try { startDeEmoji(); } catch (e) { }
})();
