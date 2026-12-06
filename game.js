/* Le Loup des Bonnes Affaires — jeu HTML5 (canvas 2D, sans dépendance) */
'use strict';
(() => {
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
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/* ================= Données ================= */
const W_WORLD = 3600, H_WORLD = 2700;
const RARITY = [
  { n: 'Commun', c: '#9aa5b1', w: 62 },
  { n: 'Rare', c: '#3fa7ff', w: 26 },
  { n: 'Épique', c: '#b05cff', w: 9 },
  { n: 'Légendaire', c: '#ffb21e', w: 1.6 },
];
const ITEMS = {
  apple: { n: 'Pomme', e: '🍎', r: 0, v: 3 }, bread: { n: 'Baguette', e: '🥖', r: 0, v: 4 }, carrot: { n: 'Carotte', e: '🥕', r: 0, v: 3 },
  egg: { n: 'Œuf frais', e: '🥚', r: 0, v: 4 }, corn: { n: 'Épi de maïs', e: '🌽', r: 0, v: 4 }, mushroom: { n: 'Champignon', e: '🍄', r: 0, v: 5 },
  cherries: { n: 'Cerises', e: '🍒', r: 0, v: 4 }, fish: { n: 'Poisson', e: '🐟', r: 0, v: 6 }, milk: { n: 'Lait', e: '🥛', r: 0, v: 5 },
  grapes: { n: 'Raisin', e: '🍇', r: 0, v: 5 },
  cheese: { n: 'Fromage', e: '🧀', r: 1, v: 14 }, croissant: { n: 'Croissant', e: '🥐', r: 1, v: 12 }, drumstick: { n: 'Pilon rôti', e: '🍗', r: 1, v: 15 },
  sausage: { n: 'Saucisse', e: '🌭', r: 1, v: 13 }, shrimp: { n: 'Crevette', e: '🦐', r: 1, v: 16 }, chestnut: { n: 'Châtaigne', e: '🌰', r: 1, v: 11 },
  strawberry: { n: 'Fraise', e: '🍓', r: 1, v: 12 }, pretzel: { n: 'Bretzel', e: '🥨', r: 1, v: 13 },
  pie: { n: 'Tarte aux pommes', e: '🥧', r: 2, v: 38 }, honey: { n: 'Pot de miel', e: '🍯', r: 2, v: 42 }, lobster: { n: 'Homard', e: '🦞', r: 2, v: 50 },
  cake: { n: 'Part de gâteau', e: '🍰', r: 2, v: 40 }, steak: { n: 'Steak juteux', e: '🥩', r: 2, v: 45 }, chocolate: { n: 'Chocolat', e: '🍫', r: 2, v: 36 },
  sushi: { n: 'Sushi', e: '🍣', r: 2, v: 48 },
  royalcake: { n: 'Pièce montée', e: '🎂', r: 3, v: 180 }, gigot: { n: 'Gigot royal', e: '🍖', r: 3, v: 220 }, turkey: { n: 'Dinde dorée', e: '🦃', r: 3, v: 200 },
  crystal: { n: 'Sucre de cristal', e: '🍬', r: 3, v: 190 }, amphora: { n: 'Miel antique', e: '🏺', r: 3, v: 240 }, oyster: { n: 'Huître perlière', e: '🦪', r: 3, v: 260 },
  flan: { n: 'Flan doré', e: '🍮', r: 3, v: 280 },
};
const ITEM_KEYS = Object.keys(ITEMS);
const RES = { wood: { n: 'Bois', e: '🪵' }, stone: { n: 'Pierre', e: '🪨' }, coin: { n: 'Pièces', e: '🪙' } };

const ZONES = [
  { n: 'Le Village', ico: '🏘️', x: 0, y: 900, w: 1400, h: 900, lvl: 1, tier: 0, g: '#86cc5e', d: ['#76bd50', '#99da70', '#6cb046'], style: 'house', nb: 7, nt: 16, nbush: 10, guards: 2, rivals: ['🐷', '🐰'], tree: 'round',
    items: ['apple', 'bread', 'carrot', 'egg', 'cherries', 'cheese', 'croissant', 'pretzel', 'pie', 'cake', 'royalcake'], res: { wood: 2, stone: 1, coin: 3 } },
  { n: 'Le Marché', ico: '🛒', x: 1400, y: 900, w: 1200, h: 900, lvl: 2, tier: 1, g: '#d8c597', d: ['#cbb585', '#e5d5ab', '#c2ab78'], style: 'stall', nb: 13, nt: 6, nbush: 6, guards: 3, rivals: ['🐷', '🐔', '🐮'], tree: 'round',
    items: ['bread', 'grapes', 'apple', 'milk', 'cheese', 'sausage', 'croissant', 'pretzel', 'chocolate', 'cake', 'steak', 'crystal'], res: { wood: 1, stone: 2, coin: 5 } },
  { n: 'La Ferme', ico: '🌾', x: 0, y: 0, w: 1400, h: 900, lvl: 3, tier: 1, g: '#9ad46a', d: ['#8bc75c', '#a8de7a', '#7fbb52'], style: 'barn', nb: 4, nt: 12, nbush: 10, guards: 3, fields: 6, rivals: ['🐔', '🐮', '🐑'], tree: 'round',
    items: ['egg', 'corn', 'milk', 'carrot', 'drumstick', 'strawberry', 'cheese', 'honey', 'steak', 'turkey'], res: { wood: 2, stone: 1, coin: 2 } },
  { n: 'La Forêt Profonde', ico: '🌲', x: 0, y: 1800, w: 1400, h: 900, lvl: 4, tier: 2, g: '#4f9a4a', d: ['#448c40', '#5aa854', '#3d7f39'], style: 'cabin', nb: 3, nt: 55, nbush: 22, guards: 4, rivals: ['🐻', '🦔', '🦉'], tree: 'pine',
    items: ['mushroom', 'cherries', 'apple', 'chestnut', 'strawberry', 'honey', 'pie', 'amphora'], res: { wood: 6, stone: 1, coin: 2 } },
  { n: 'Le Port', ico: '⚓', x: 2600, y: 900, w: 1000, h: 900, lvl: 6, tier: 3, g: '#e3d3a6', d: ['#d6c492', '#ede0b9', '#cbb886'], style: 'warehouse', nb: 5, nt: 6, nbush: 6, guards: 4, water: true, rivals: ['🦆', '🐧', '🦭'], tree: 'palm',
    items: ['fish', 'bread', 'milk', 'shrimp', 'sausage', 'lobster', 'sushi', 'oyster'], res: { wood: 2, stone: 2, coin: 4 } },
  { n: 'Le Château Gourmand', ico: '🏰', x: 1400, y: 0, w: 2200, h: 900, lvl: 8, tier: 4, g: '#a5cf78', d: ['#97c26a', '#b2da86', '#8ab65e'], style: 'castle', nb: 6, nt: 22, nbush: 14, guards: 6, rivals: ['🦚', '🐴', '🦢'], tree: 'round',
    items: ['grapes', 'bread', 'cherries', 'cheese', 'drumstick', 'croissant', 'cake', 'chocolate', 'steak', 'gigot'], res: { wood: 1, stone: 4, coin: 5 } },
  { n: 'Les Collines Dorées', ico: '🌻', x: 1400, y: 1800, w: 2200, h: 900, lvl: 10, tier: 5, g: '#e2c46c', d: ['#d6b65c', '#ecd282', '#cba852'], style: 'mill', nb: 5, nt: 20, nbush: 12, guards: 6, fields: 8, rivals: ['🐑', '🐐', '🦙'], tree: 'golden',
    items: ['corn', 'grapes', 'apple', 'egg', 'strawberry', 'chestnut', 'pretzel', 'honey', 'pie', 'sushi', 'flan'], res: { wood: 2, stone: 4, coin: 4 } },
];
const DEN = { x: 120, y: 1215, w: 210, h: 125, kind: 'den' };
const DEPOSIT = { x: 240, y: 1430, r: 85 };
const ROADS = [{ x1: 330, y1: 1430, x2: 3260, y2: 1430 }, { x1: 700, y1: 0, x2: 700, y2: 2700 }, { x1: 2000, y1: 0, x2: 2000, y2: 2700 }];
const WATER = { x: 3260, y: 900, w: 340, h: 900 };

const UPGRADES = [
  { id: 'speed', n: 'Pattes agiles', e: '👟', d: l => `Vitesse +${l * 6}%`, base: 40 },
  { id: 'bag', n: 'Grand sac', e: '🎒', d: l => `+${l * 3} places dans le sac`, base: 30 },
  { id: 'magnet', n: 'Museau aimanté', e: '🧲', d: l => `Rayon de ramassage +${l * 12}`, base: 35 },
  { id: 'stealth', n: 'Pas de velours', e: '🐾', d: l => `Détection des chiens -${l * 6}%`, base: 60 },
  { id: 'stamina', n: 'Souffle du loup', e: '💨', d: l => `Endurance +${l * 15}%`, base: 45 },
  { id: 'haggle', n: 'Marchandage', e: '💰', d: l => `Valeur du butin +${l * 8}%`, base: 80 },
];
const COSTUMES = [
  { id: 'none', n: 'Loup des bois', e: '🐺', d: 'Le style au naturel', cost: 0, b: {} },
  { id: 'beret', n: 'Béret de gourmet', e: '🎨', d: '+6% valeur du butin', cost: 8, b: { val: .06 } },
  { id: 'straw', n: 'Chapeau de paille', e: '👒', d: '+5% vitesse', cost: 15, b: { speed: .05 } },
  { id: 'chef', n: 'Toque de chef', e: '🍳', d: '+12% valeur du butin', cost: 25, b: { val: .12 } },
  { id: 'pirate', n: 'Bandana pirate', e: '🏴‍☠️', d: '+20% chance d\'objet rare', cost: 35, b: { luck: .2 } },
  { id: 'tophat', n: 'Haut-de-forme', e: '🎩', d: '+30% gains des promos', cost: 45, b: { deal: .3 } },
  { id: 'ninja', n: 'Masque de ninja', e: '🥷', d: '-15% détection', cost: 60, b: { stealth: .15 } },
  { id: 'crown', n: 'Couronne du Roi Loup', e: '👑', d: '+10% valeur, vitesse, chance et discrétion', cost: 150, b: { val: .1, speed: .05, luck: .1, stealth: .08 } },
];
const POWERS = [
  { id: 'dash', n: 'Ruée', e: '⚡', d: 'Fonce et traverse les chiens sans te faire prendre', cost: 0, key: 'Espace', cd: 3 },
  { id: 'lure', n: 'Leurre saucisse', e: '🌭', d: 'Lance une saucisse : les chiens proches courent la manger', cost: 5, key: 'E', cd: 14 },
  { id: 'flair', n: 'Flair', e: '👃', d: 'Révèle les objets épiques et légendaires sur la carte (12 s)', cost: 10, key: 'F', cd: 30 },
  { id: 'shadow', n: 'Ombre', e: '👻', d: 'Deviens invisible pendant 4 secondes', cost: 18, key: 'R', cd: 22 },
];
const QUEST_TYPES = [
  { id: 'collect', e: '🍎', t: n => `Ramasse ${n} aliments`, n: [15, 30, 50], k: 'pick' },
  { id: 'rare', e: '💎', t: n => `Trouve ${n} objets rares ou mieux`, n: [3, 6, 10], k: 'pickRare' },
  { id: 'deposit', e: '🏠', t: n => `Vends ${n} 🪙 de butin à la tanière`, n: [120, 400, 1200], k: 'depositValue' },
  { id: 'deal', e: '📢', t: n => `Rafle ${n} bonne${n > 1 ? 's' : ''} affaire${n > 1 ? 's' : ''}`, n: [1, 2, 3], k: 'deal' },
  { id: 'escape', e: '🐕', t: n => `Échappe ${n} fois aux chiens`, n: [2, 4, 6], k: 'escape' },
  { id: 'wood', e: '🪵', t: n => `Récolte ${n} bois`, n: [8, 20, 40], k: 'wood' },
  { id: 'stone', e: '🪨', t: n => `Récolte ${n} pierres`, n: [5, 14, 30], k: 'stone' },
  { id: 'dash', e: '⚡', t: n => `Utilise ${n} ruées`, n: [5, 10, 20], k: 'dash' },
];
const ACH = [
  { id: 'first', e: '🍎', n: 'Premier larcin', d: 'Ramasse ton premier aliment', k: 'pick', g: 1, b: 2 },
  { id: 'p100', e: '😋', n: 'Petit creux', d: 'Ramasse 100 aliments', k: 'pick', g: 100, b: 5 },
  { id: 'p1000', e: '🤤', n: 'Gros appétit', d: 'Ramasse 1 000 aliments', k: 'pick', g: 1000, b: 15 },
  { id: 'p5000', e: '🐺', n: 'Estomac sans fond', d: 'Ramasse 5 000 aliments', k: 'pick', g: 5000, b: 40 },
  { id: 'r10', e: '🔎', n: 'Œil de lynx', d: 'Trouve 10 objets rares ou mieux', k: 'pickRare', g: 10, b: 5 },
  { id: 'r100', e: '💎', n: 'Fin connaisseur', d: 'Trouve 100 objets rares ou mieux', k: 'pickRare', g: 100, b: 15 },
  { id: 'l1', e: '✨', n: 'Trésor de légende', d: 'Trouve un objet légendaire', k: 'legend', g: 1, b: 8 },
  { id: 'l10', e: '🌟', n: 'Gourmet légendaire', d: 'Trouve 10 objets légendaires', k: 'legend', g: 10, b: 25 },
  { id: 'd1', e: '📢', n: 'Chasseur de promos', d: 'Rafle ta première bonne affaire', k: 'deal', g: 1, b: 3 },
  { id: 'd10', e: '🛍️', n: 'Roi des soldes', d: 'Rafle 10 bonnes affaires', k: 'deal', g: 10, b: 10 },
  { id: 'd50', e: '🤑', n: 'Requin des bonnes affaires', d: 'Rafle 50 bonnes affaires', k: 'deal', g: 50, b: 30 },
  { id: 'e5', e: '💨', n: 'Insaisissable', d: 'Échappe 5 fois aux chiens', k: 'escape', g: 5, b: 5 },
  { id: 'e50', e: '🥷', n: 'Fantôme du village', d: 'Échappe 50 fois aux chiens', k: 'escape', g: 50, b: 20 },
  { id: 'c1', e: '🙈', n: 'Pris la patte dans le sac', d: 'Te faire attraper par un chien', k: 'caught', g: 1, b: 1 },
  { id: 't3', e: '🏠', n: 'Petit chez-soi', d: 'Tanière niveau 3', k: 'den', g: 3, b: 5 },
  { id: 't6', e: '🏡', n: 'Belle demeure', d: 'Tanière niveau 6', k: 'den', g: 6, b: 15 },
  { id: 't10', e: '🏰', n: 'Palais du gourmand', d: 'Tanière niveau 10', k: 'den', g: 10, b: 50 },
  { id: 'col20', e: '📖', n: 'Collectionneur', d: 'Découvre 20 objets', k: 'disc', g: 20, b: 10 },
  { id: 'colall', e: '📚', n: 'Encyclopédie gourmande', d: `Découvre les ${ITEM_KEYS.length} objets`, k: 'disc', g: ITEM_KEYS.length, b: 60 },
  { id: 'rich', e: '🪙', n: 'Bas de laine', d: 'Gagne 10 000 pièces au total', k: 'coinsEarned', g: 10000, b: 15 },
  { id: 'rich2', e: '💰', n: 'Magot du siècle', d: 'Gagne 250 000 pièces au total', k: 'coinsEarned', g: 250000, b: 40 },
  { id: 'streak7', e: '📅', n: 'Fidèle au poste', d: '7 jours de connexion d\'affilée', k: 'streak', g: 7, b: 20 },
  { id: 'q10', e: '📜', n: 'Toujours partant', d: 'Termine 10 quêtes', k: 'quests', g: 10, b: 10 },
  { id: 'q50', e: '🎖️', n: 'Héros du quotidien', d: 'Termine 50 quêtes', k: 'quests', g: 50, b: 30 },
  { id: 'lv10', e: '⭐', n: 'Loup expérimenté', d: 'Atteins le niveau 10', k: 'lvl', g: 10, b: 10 },
];
const DAILY_EVENTS = [
  { n: 'Grand Marché du Dimanche', d: 'Expérience x2', xp: 2 },
  { n: 'Lundi des Promos', d: 'Bonnes affaires bien plus fréquentes', deal: .55 },
  { n: 'Mardi Fromager', d: 'Fromages partout et +20% de valeur', cheese: true },
  { n: 'Mercredi Doré', d: 'Chance d\'objet légendaire x2', leg: 2 },
  { n: 'Jeudi Dodo', d: 'Les chiens sont somnolents (lents et distraits)', sleep: true },
  { n: 'Vendredi Festin', d: '+25% de pièces sur tout le butin', coin: .25 },
  { n: 'Samedi des Os', d: 'Os dorés des quêtes x2', bones: 2 },
];
const DAILY_REWARDS = [
  { c: 100, e: '🪙' }, { w: 15, s: 8, e: '🪵' }, { b: 2, e: '🦴' }, { c: 300, e: '💰' }, { w: 30, s: 20, e: '🪨' }, { b: 4, e: '🦴' }, { c: 800, b: 8, e: '🎁' },
];
const EV = DAILY_EVENTS[new Date().getDay()];

/* ================= Sauvegarde ================= */
const SAVE_KEY = 'loup_bonnes_affaires_v1';
const DEFAULT = () => ({
  v: 1, coins: 0, wood: 0, stone: 0, bones: 0, xp: 0, lvl: 1, den: 1,
  upg: { speed: 0, bag: 0, magnet: 0, stealth: 0, stamina: 0, haggle: 0 },
  bag: [], disc: {}, powers: { dash: true, lure: false, flair: false, shadow: false },
  costumes: { none: true }, costume: 'none', ach: {}, zoneSets: {},
  stats: { pick: 0, pickRare: 0, legend: 0, deal: 0, escape: 0, caught: 0, wood: 0, stone: 0, dash: 0, lure: 0, coinsEarned: 0, quests: 0, deposits: 0, depositValue: 0 },
  daily: { last: 0, streak: 0, claimed: 0 }, quests: { day: 0, list: [], bonus: false },
  tut: 0, lastSeen: Date.now(), sound: true, music: true, px: 300, py: 1500, playTime: 0,
});
let S = DEFAULT();
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw), def = DEFAULT();
      S = Object.assign(def, d);
      for (const k of ['upg', 'powers', 'stats', 'daily', 'quests']) S[k] = Object.assign(def[k], d[k] || {});
    }
  } catch (e) { S = DEFAULT(); }
}
function save() {
  S.lastSeen = Date.now(); S.px = P.x; S.py = P.y;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ }
}

/* ================= Plateformes (Playgama / CrazyGames) ================= */
const Platform = {
  name: 'web', lastInter: -999,
  async init() {
    try {
      if (window.bridge && bridge.initialize) { await bridge.initialize(); this.name = 'playgama'; }
      else if (window.CrazyGames && CrazyGames.SDK) { await CrazyGames.SDK.init(); this.name = 'crazygames'; }
    } catch (e) { console.warn('SDK', e); this.name = 'web'; }
  },
  ready() { try { if (this.name === 'playgama') bridge.platform.sendMessage('game_ready'); else if (this.name === 'crazygames') CrazyGames.SDK.game.loadingStop(); } catch (e) { } },
  start() { try { if (this.name === 'playgama') bridge.platform.sendMessage('gameplay_started'); else if (this.name === 'crazygames') CrazyGames.SDK.game.gameplayStart(); } catch (e) { } },
  stop() { try { if (this.name === 'playgama') bridge.platform.sendMessage('gameplay_stopped'); else if (this.name === 'crazygames') CrazyGames.SDK.game.gameplayStop(); } catch (e) { } },
  rewarded(ok) {
    const resume = () => { G.adPause = false; setMute(false); };
    G.adPause = true; setMute(true);
    try {
      if (this.name === 'playgama') {
        let got = false;
        const ev = bridge.EVENT_NAME.REWARDED_STATE_CHANGED;
        const h = st => {
          if (st === 'rewarded') got = true;
          if (st === 'closed' || st === 'failed') { bridge.advertisement.off(ev, h); resume(); if (got) ok(); else toast('Publicité indisponible pour le moment', 'bad'); }
        };
        bridge.advertisement.on(ev, h); bridge.advertisement.showRewarded(); return;
      }
      if (this.name === 'crazygames') {
        CrazyGames.SDK.ad.requestAd('rewarded', { adFinished: () => { resume(); ok(); }, adError: () => { resume(); toast('Publicité indisponible pour le moment', 'bad'); } });
        return;
      }
    } catch (e) { console.warn(e); }
    resume(); ok();
  },
  interstitial() {
    if (G.time - this.lastInter < 180) return;
    this.lastInter = G.time;
    try {
      if (this.name === 'playgama') { bridge.advertisement.showInterstitial(); }
      else if (this.name === 'crazygames') { G.adPause = true; setMute(true); CrazyGames.SDK.ad.requestAd('midgame', { adFinished: () => { G.adPause = false; setMute(false); }, adError: () => { G.adPause = false; setMute(false); } }); }
    } catch (e) { }
  },
};

/* ================= Audio ================= */
let AC = null, master = null, musicGain = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 1; master.connect(AC.destination);
      musicGain = AC.createGain(); musicGain.gain.value = .5; musicGain.connect(master);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function setMute(m) { if (master) master.gain.value = m ? 0 : 1; }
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
  }
}
// petite musique d'ambiance procédurale
const MEL = [0, 2, 4, 2, 4, 7, 4, 2, 0, -1, 0, 2, 4, -1, 2, -1, 4, 5, 7, 5, 4, 2, 0, -1, 2, 4, 2, 0, -3, -1, 0, -1];
const BASS = [0, 0, -3, -3, -7, -7, -5, -5];
let musicNext = 0, musicStep = 0;
function scheduleMusic() {
  if (!AC || !S.music || !S.sound || G.adPause) return;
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

/* ================= Monde ================= */
const rects = [], trees = [], bushes = [], fields = [], decor = [];
function nearRoad(x, y, pad) {
  for (const r of ROADS) {
    if (r.y1 === r.y2) { if (x >= r.x1 - pad && x <= r.x2 + pad && Math.abs(y - r.y1) < pad) return true; }
    else if (y >= r.y1 - pad && y <= r.y2 + pad && Math.abs(x - r.x1) < pad) return true;
  }
  return false;
}
function rectFree(x, y, w, h, pad) {
  for (const b of rects) if (x < b.x + b.w + pad && x + w + pad > b.x && y < b.y + b.h + pad && y + h + pad > b.y) return false;
  for (const f of fields) if (x < f.x + f.w + pad && x + w + pad > f.x && y < f.y + f.h + pad && y + h + pad > f.y) return false;
  for (const t of trees) if (t.x > x - pad - 20 && t.x < x + w + pad + 20 && t.y > y - pad - 20 && t.y < y + h + pad + 20) return false;
  for (const r of ROADS) {
    if (r.y1 === r.y2) { if (x < r.x2 && x + w > r.x1 && y < r.y1 + 42 + pad && y + h > r.y1 - 42 - pad) return false; }
    else if (y < r.y2 && y + h > r.y1 && x < r.x1 + 42 + pad && x + w > r.x1 - 42 - pad) return false;
  }
  if (x < DEN.x + DEN.w + 140 && x + w > DEN.x - 80 && y < DEN.y + DEN.h + 200 && y + h > DEN.y - 100) return false;
  return true;
}
const HOUSE_WALLS = ['#f4e1c1', '#f7d6a0', '#e9c9a8', '#fbe7d0', '#e8d9c4'];
const HOUSE_ROOFS = ['#d9534f', '#e07b39', '#4a90c2', '#7a5ac8', '#3c9a6a'];
const AWN = [['#e8473a', '#fff'], ['#2f8be0', '#fff'], ['#3fae35', '#fff5d6'], ['#f5a623', '#fff'], ['#b05cff', '#fff']];
const STALL_GOODS = ['🍎', '🧀', '🥖', '🍇', '🥕', '🐟', '🍓', '🥐', '🌽'];

function genWorld() {
  rects.push(DEN);
  rects.push({ x: WATER.x, y: WATER.y, w: WATER.w, h: WATER.h, kind: 'water' });
  ZONES.forEach((z, zi) => {
    const r = mulberry32(1000 + zi * 77);
    const m = 70;
    const maxX = z.water ? WATER.x - 40 : z.x + z.w;
    // patterns sol
    const pc = document.createElement('canvas'); pc.width = pc.height = 256; const g = pc.getContext('2d');
    g.fillStyle = z.g; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) {
      const x = r() * 256, y = r() * 256, rx = 8 + r() * 22, ry = 5 + r() * 12; g.globalAlpha = .35; g.fillStyle = z.d[i % z.d.length];
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, TAU); g.fill(); }
    }
    g.globalAlpha = .5; g.strokeStyle = shade(z.d[2], -.15); g.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) { const x = r() * 240 + 8, y = r() * 240 + 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 6); g.moveTo(x, y); g.lineTo(x + 1, y - 7); g.moveTo(x, y); g.lineTo(x + 4, y - 5); g.stroke(); }
    z.pat = ctx.createPattern(pc, 'repeat');
    // château
    if (z.style === 'castle') rects.push({ x: 2480, y: 230, w: 460, h: 240, kind: 'castle', zone: zi });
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
      const size = { house: [110, 80], stall: [92, 58], barn: [150, 105], cabin: [96, 72], warehouse: [170, 108], mill: [96, 96] }[kind];
      for (let t = 0; t < 80; t++) {
        const x = z.x + m + r() * (maxX - z.x - 2 * m - size[0]), y = z.y + m + 30 + r() * (z.h - 2 * m - size[1] - 30);
        if (rectFree(x, y, size[0], size[1], kind === 'stall' ? 45 : 60)) {
          const b = { x, y, w: size[0], h: size[1], kind, zone: zi };
          if (kind === 'house') { b.wall = pick(HOUSE_WALLS, r); b.roof = z.style === 'castle' ? pick(['#6d6f8a', '#7a5ac8', '#4a6a9a'], r) : pick(HOUSE_ROOFS, r); b.door = '#8a5a2b'; }
          if (kind === 'cabin') { b.wall = '#a8703c'; b.roof = '#3f7a3a'; b.door = '#5a3315'; }
          if (kind === 'barn') { b.wall = '#c8423a'; b.roof = '#7d7f8c'; b.door = '#8a2a20'; }
          if (kind === 'warehouse') { b.wall = '#8aa3b8'; b.roof = '#56687a'; b.door = '#4a5a6a'; }
          if (kind === 'mill') { b.wall = '#f2e6cc'; b.roof = '#b8552e'; b.door = '#8a5a2b'; b.rot = r() * TAU; }
          if (kind === 'stall') { b.awn = pick(AWN, r); b.goods = [pick(STALL_GOODS, r), pick(STALL_GOODS, r), pick(STALL_GOODS, r)]; }
          if (b.wall) b.wallD = shade(b.wall, -.18);
          rects.push(b); break;
        }
      }
    }
    // arbres
    for (let n = 0, t = 0; n < z.nt && t < z.nt * 25; t++) {
      const x = z.x + 40 + r() * (maxX - z.x - 80), y = z.y + 60 + r() * (z.h - 90);
      if (rectFree(x - 22, y - 22, 44, 44, 14)) { trees.push({ x, y, cr: 13, s: .85 + r() * .4, type: z.tree, fruit: r() < .3, zone: zi, ph: r() * TAU }); n++; }
    }
    // buissons (cachettes)
    for (let n = 0, t = 0; n < z.nbush && t < 400; t++) {
      const x = z.x + 60 + r() * (maxX - z.x - 120), y = z.y + 60 + r() * (z.h - 120);
      if (rectFree(x - 30, y - 30, 60, 60, 6) && !bushes.some(b => dist(b.x, b.y, x, y) < 90)) { bushes.push({ x, y, r: 30 + r() * 8, zone: zi, berry: r() < .4 }); n++; }
    }
    // décor
    for (let n = 0; n < 70; n++) {
      const x = z.x + r() * (maxX - z.x), y = z.y + r() * z.h;
      if (nearRoad(x, y, 46)) continue;
      const t = r();
      decor.push({ x, y, type: t < .6 ? 'flower' : t < .85 ? 'rock' : 'tuft', c: pick(['#ff6b8a', '#ffd84a', '#ffffff', '#b98cff', '#ff9f43'], r), s: .7 + r() * .6 });
    }
  });
}
function blocked(x, y, r) {
  if (x < r || y < r || x > W_WORLD - r || y > H_WORLD - r) return true;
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
function randomSpot(zi, r = 16, tries = 30) {
  const z = ZONES[zi], maxX = z.water ? WATER.x - 30 : z.x + z.w;
  for (let i = 0; i < tries; i++) {
    const x = z.x + 40 + R() * (maxX - z.x - 80), y = z.y + 40 + R() * (z.h - 80);
    if (!blocked(x, y, r)) return { x, y };
  }
  return null;
}

/* ================= État de jeu ================= */
const G = {
  state: 'title', paused: false, adPause: false, time: 0, t: 0,
  cam: { x: 600, y: 1400 }, shake: 0,
  items: [], deal: null, dealTimer: 22, lure: null, floats: [], parts: [],
  rainT: 0, rainNext: 150 + R() * 90, spawnT: 0, hudT: 0, saveT: 0, incomeAcc: 0,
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
      while ((blocked(x, y, 20) || dist(x, y, DEPOSIT.x, DEPOSIT.y) < 520 || (z.water && x > WATER.x - 40)) && t < 120);
      guards.push({ x, y, hx: x, hy: y, zone: zi, state: 'patrol', wx: x, wy: y, face: 1, t: r() * 10, lost: 0, timer: 0, chased: false,
        spd: 1 + z.tier * .05, det: 1 + z.tier * .05, moving: false });
    }
    const n = zi === 0 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const s = randomSpot(zi, 18, 80) || { x: z.x + z.w / 2, y: z.y + z.h / 2 };
      rivals.push({ x: s.x, y: s.y, zone: zi, e: z.rivals[k % z.rivals.length], wx: s.x, wy: s.y, face: 1, t: r() * 10, target: false, wait: 0, delay: 0 });
    }
  });
}

/* ================= Formules ================= */
const cos = () => (COSTUMES.find(c => c.id === S.costume) || COSTUMES[0]).b;
const bagCap = () => 8 + 2 * (S.den - 1) + 3 * S.upg.bag;
const speed = () => 175 * (1 + .06 * S.upg.speed + (cos().speed || 0));
const magnetR = () => 34 + 12 * S.upg.magnet;
const stealth = () => Math.min(.75, .06 * S.upg.stealth + (cos().stealth || 0));
const valMul = () => (1 + .08 * S.upg.haggle + (cos().val || 0)) * (1 + (EV.coin || 0));
const luck = () => (cos().luck || 0) + (S.lvl - 1) * .012;
const denIncome = () => Math.round(1.5 * Math.pow(S.den, 1.45) * 10) / 10;
const xpNeed = l => Math.round(40 * Math.pow(1.32, l - 1));
const upgCost = (u, l) => Math.round(u.base * Math.pow(1.6, l));
const upgMax = () => Math.min(10, S.den + 2);
function denCost(l) { return { c: Math.round(60 * Math.pow(1.85, l - 1)), w: Math.round(12 * Math.pow(1.6, l - 1)), s: l >= 2 ? Math.round(8 * Math.pow(1.65, l - 2)) : 0 }; }
const discCount = () => ITEM_KEYS.filter(k => S.disc[k]).length;

/* ================= Objets au sol ================= */
function rollItem(zi, minR = 0) {
  const z = ZONES[zi], L = luck();
  const w = RARITY.map((r, i) => i < minR ? 0 : r.w * (i === 0 ? 1 : (1 + L)) * (i === 3 ? (EV.leg || 1) * (1 + z.tier * .15) : 1) * (i === 2 ? 1 + z.tier * .08 : 1));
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
    const tw = 7 + z.res.wood + z.res.stone + z.res.coin, roll = R() * tw;
    kind = roll < 7 ? rollItem(zi) : roll < 7 + z.res.wood ? 'wood' : roll < 7 + z.res.wood + z.res.stone ? 'stone' : 'coin';
  }
  const it = { x, y, k: kind, zone: zi, ph: R() * TAU, drop: 0 };
  if (kind === 'wood' || kind === 'stone') it.a = 1 + Math.floor(R() * (1 + z.tier * .6)) + (kind === 'wood' && z.style === 'cabin' ? 1 : 0);
  if (kind === 'coin') it.a = 1 + z.tier * 2 + Math.floor(R() * 3);
  G.items.push(it); return it;
}
function maintainItems() {
  const counts = ZONES.map(() => 0);
  for (const it of G.items) counts[it.zone]++;
  ZONES.forEach((z, zi) => {
    if (!unlocked(zi)) return;
    const target = Math.round(z.w * z.h / 42000);
    let n = Math.min(3, target - counts[zi]);
    while (n-- > 0) spawnItem(zi);
  });
}

/* ================= Suivi / progression ================= */
function statVal(k) { return k === 'den' ? S.den : k === 'disc' ? discCount() : k === 'streak' ? S.daily.streak : k === 'lvl' ? S.lvl : (S.stats[k] || 0); }
function track(k, a = 1) {
  S.stats[k] = (S.stats[k] || 0) + a;
  for (const q of S.quests.list) {
    if (q.k === k && !q.done) { q.p = Math.min(q.n, q.p + a); if (q.p >= q.n) { q.done = true; toast(`📜 Quête accomplie : ${q.txt}`, 'gold'); sfx('quest'); } }
  }
  checkAch(); updateBadges();
}
function checkAch() {
  for (const a of ACH) {
    if (S.ach[a.id]) continue;
    if (statVal(a.k) >= a.g) { S.ach[a.id] = true; S.bones += a.b; toast(`🏆 Succès : ${a.n} (+${a.b} 🦴)`, 'gold'); sfx('quest'); }
  }
}
function addCoins(a) { S.coins += a; S.stats.coinsEarned += a; checkAch(); }
function addXP(a) {
  S.xp += a;
  while (S.xp >= xpNeed(S.lvl)) {
    S.xp -= xpNeed(S.lvl); S.lvl++; S.bones += 1;
    toast(`⭐ Niveau ${S.lvl} ! Le loup gagne en ruse (+1 🦴)`, 'gold'); sfx('level'); confetti(P.x, P.y - 40, 40);
  }
  checkAch();
}
function checkZoneSets() {
  ZONES.forEach((z, zi) => {
    if (S.zoneSets[zi]) return;
    if (z.items.every(k => S.disc[k])) { S.zoneSets[zi] = true; S.bones += 5; addCoins(200 * (z.tier + 1)); toast(`📖 Collection « ${z.n} » complète ! +5 🦴 +${200 * (z.tier + 1)} 🪙`, 'legend'); sfx('legend'); }
  });
}

/* ================= Actions joueur ================= */
function pickup(it) {
  if (it.k === 'coin') { addCoins(it.a); floatText(it.x, it.y, `+${it.a} 🪙`, '#ffd34a'); sfx('coin'); return true; }
  if (S.bag.length >= bagCap()) return false;
  if (it.k === 'wood' || it.k === 'stone') {
    S.bag.push({ k: it.k, a: it.a }); track(it.k, it.a);
    floatText(it.x, it.y, `+${it.a} ${RES[it.k].e}`, '#fff'); sfx('pick'); return true;
  }
  const d = ITEMS[it.k]; S.bag.push({ k: it.k });
  const isNew = !S.disc[it.k]; S.disc[it.k] = (S.disc[it.k] || 0) + 1;
  track('pick');
  if (d.r >= 1) track('pickRare');
  if (d.r === 3) { track('legend'); S.bones += 1; toast(`✨ LÉGENDAIRE ! ${d.e} ${d.n} (+1 🦴)`, 'legend'); sfx('legend'); G.shake = 10; confetti(it.x, it.y, 50); }
  else if (d.r >= 1) { sfx('rare'); sparkle(it.x, it.y, RARITY[d.r].c, 14); } else sfx('pick');
  if (isNew) { toast(`📖 Nouveau : ${d.e} ${d.n} — ${RARITY[d.r].n}`, 'r' + d.r); checkZoneSets(); checkAch(); }
  floatText(it.x, it.y, d.e + ' ' + d.n, RARITY[d.r].c);
  if (S.tut === 1) S.tut = 2;
  return true;
}
function deposit() {
  if (!S.bag.length) return;
  let coins = 0, wood = 0, stone = 0, xp = 0, n = 0;
  for (const it of S.bag) {
    if (it.k === 'wood') wood += it.a; else if (it.k === 'stone') stone += it.a;
    else { const d = ITEMS[it.k]; let v = d.v; if (EV.cheese && it.k === 'cheese') v *= 1.2; coins += v; xp += Math.ceil(v / 2); n++; }
  }
  coins = Math.round(coins * valMul());
  S.bag = []; S.wood += wood; S.stone += stone;
  addCoins(coins); addXP(Math.round(xp * (EV.xp || 1)));
  track('deposits'); if (coins) track('depositValue', coins);
  const parts = []; if (coins) parts.push(`+${fmt(coins)} 🪙`); if (wood) parts.push(`+${wood} 🪵`); if (stone) parts.push(`+${stone} 🪨`);
  floatText(DEPOSIT.x, DEPOSIT.y - 60, parts.join('  '), '#ffd34a', 1.4);
  sfx('deposit'); confetti(DEPOSIT.x, DEPOSIT.y - 20, 24, ['#ffd34a', '#ffb21e', '#fff']);
  if (S.tut === 2) S.tut = 3;
  G.depositCount++;
  if (coins >= 60 && G.time - G.lastDoubleOffer > 150) {
    G.lastDoubleOffer = G.time;
    promptToast(`Butin vendu : ${parts.join(' ')}`, 'x2 ▶', () => Platform.rewarded(() => { addCoins(coins); toast(`💰 Butin doublé ! +${fmt(coins)} 🪙`, 'gold'); sfx('deposit'); }));
  } else toast(`🏠 Butin vendu : ${parts.join(' ')}`);
  if (G.depositCount % 6 === 0) Platform.interstitial();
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
  if (!S.powers.lure) { toast('🔒 Débloque le Leurre dans la Garde-robe', 'bad'); return; }
  if (P.lureCD > 0) return;
  const x = P.x - P.face * 60, y = P.y + 10;
  G.lure = { x: blocked(x, y, 8) ? P.x : x, y: blocked(x, y, 8) ? P.y : y, t: 7 };
  P.lureCD = POWERS[1].cd; track('lure'); sfx('click'); floatText(P.x, P.y - 50, '🌭 Leurre !', '#ff9f43');
}
function useShadow() {
  if (!S.powers.shadow) { toast('🔒 Débloque l\'Ombre dans la Garde-robe', 'bad'); return; }
  if (P.shadowCD > 0) return;
  P.shadowT = 4; P.shadowCD = POWERS[3].cd; sfx('dash');
}
function useFlair() {
  if (!S.powers.flair) { toast('🔒 Débloque le Flair dans la Garde-robe', 'bad'); return; }
  if (P.flairCD > 0) return;
  P.flairT = 12; P.flairCD = POWERS[2].cd; sfx('rare'); toast('👃 Le loup renifle les trésors… (regarde la mini-carte)');
}
function caught(g) {
  const n = Math.ceil(S.bag.length / 2);
  const lost = [];
  for (let i = 0; i < n; i++) lost.push(S.bag.splice(Math.floor(R() * S.bag.length), 1)[0]);
  P.stunT = .8; P.invT = 2.6; G.shake = 12;
  const a = Math.atan2(P.y - g.y, P.x - g.x);
  moveEnt(P, Math.cos(a) * 40, Math.sin(a) * 40, P.r, playerBlocked);
  g.state = 'gloat'; g.timer = 2.5; g.chased = false;
  track('caught'); sfx('caught');
  floatText(P.x, P.y - 60, 'Ouaf ! Attrapé !', '#ff6b5a', 1.3);
  if (lost.length >= 3) promptToast(`🐕 Le chien t'a pris ${lost.length} objets !`, 'Récupérer ▶', () => Platform.rewarded(() => { S.bag.push(...lost); toast('🎒 Butin récupéré !', 'gold'); }), 'bad');
  else if (lost.length) toast(`🐕 Le chien t'a pris ${lost.length} objet${lost.length > 1 ? 's' : ''} !`, 'bad');
  else toast('🐕 Attrapé ! Heureusement, ton sac était vide…', 'bad');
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
    toast(`📢 Bonne affaire ${ZONES[zi].n.replace(/^(Le|La|Les)\s/, m => ({ 'Le ': 'au ', 'La ': 'à la ', 'Les ': 'aux ' })[m])} ! Fonce avant les autres !`, 'gold');
    sfx('deal'); return;
  }
  G.dealTimer = 10;
}
function endDeal() { G.deal = null; for (const r of rivals) r.target = false; G.dealTimer = (35 + R() * 25) * (EV.deal || 1); }
function claimDeal() {
  const d = G.deal, z = ZONES[d.zone];
  const coins = Math.round((40 + S.den * 25 + z.tier * 30) * (1 + (cos().deal || 0)));
  addCoins(coins);
  const k = rollItem(d.zone, 1); S.bag.push({ k }); S.disc[k] = (S.disc[k] || 0) + 1;
  if (ITEMS[k].r === 3) { track('legend'); S.bones += 1; }
  track('pickRare');
  let bone = R() < .3 ? 1 : 0; S.bones += bone;
  track('deal');
  toast(`🛍️ Bonne affaire raflée ! +${coins} 🪙 + ${ITEMS[k].e} ${ITEMS[k].n}${bone ? ' + 1 🦴' : ''}`, 'gold');
  sfx('deal'); confetti(d.x, d.y, 40); checkZoneSets();
  endDeal();
}
function confetti(x, y, n, cols) {
  cols = cols || ['#ff6b8a', '#ffd34a', '#6bd4ff', '#8fe36a', '#b98cff', '#ff9f43'];
  for (let i = 0; i < n; i++) { const a = R() * TAU, s = 80 + R() * 220; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 140, t: 0, life: .8 + R() * .6, c: pick(cols), s: 4 + R() * 4, g: 400, sq: true }); }
}
function sparkle(x, y, c, n) { for (let i = 0; i < n; i++) { const a = R() * TAU, s = 40 + R() * 90; G.parts.push({ x, y: y - 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: .6, c, s: 4 }); } }
function floatText(x, y, txt, c = '#fff', size = 1) { G.floats.push({ x, y: y - 20, txt, c, t: 0, size }); }

/* ================= Entrées ================= */
const keys = {};
const JOY = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let touchSprint = false;
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (G.state !== 'play') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!$('#modal').classList.contains('hidden') || !$('#popup').classList.contains('hidden')) { if (e.code === 'Escape') closeModal(); return; }
  if (e.code === 'Space') dash();
  if (e.code === 'KeyE') useLure();
  if (e.code === 'KeyR') useShadow();
  if (e.code === 'KeyF') useFlair();
  if (e.code === 'Escape' || e.code === 'KeyP') openPanel('den');
});
addEventListener('keyup', e => { keys[e.code] = false; });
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
if ('ontouchstart' in window || matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

/* ================= Mise à jour ================= */
function update(dt) {
  G.time += dt; S.playTime += dt;
  updatePlayer(dt); updateGuards(dt); updateRivals(dt); updateItems(dt); updateDeal(dt); updateEvents(dt);
  // revenu passif du garde-manger
  G.incomeAcc += denIncome() / 60 * dt;
  if (G.incomeAcc >= 1) { const a = Math.floor(G.incomeAcc); G.incomeAcc -= a; addCoins(a); }
  G.spawnT -= dt; if (G.spawnT <= 0) { G.spawnT = .5; maintainItems(); }
  G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 5; save(); }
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
  moveEnt(P, mx, my, P.r, playerBlocked);
  P.moved += Math.hypot(P.x - ox, P.y - oy);
  for (const k of ['dashCD', 'lureCD', 'shadowCD', 'flairCD', 'shadowT', 'flairT', 'invT']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
  P.hidden = bushes.some(b => dist(b.x, b.y, P.x, P.y) < b.r - 4);
  if (dist(P.x, P.y, DEPOSIT.x, DEPOSIT.y) < DEPOSIT.r && S.bag.length) deposit();
  if (P.sprint && R() < .5) G.parts.push({ x: P.x - P.face * 14, y: P.y, vx: -P.face * 30, vy: -20 - R() * 20, t: 0, life: .4, c: 'rgba(230,215,180,.8)', s: 5 });
}
function guardCanSee(g, det) {
  if (P.hidden || P.shadowT > 0) return false;
  if (dist(P.x, P.y, DEPOSIT.x, DEPOSIT.y) < 230) return false;
  return dist(g.x, g.y, P.x, P.y) < det;
}
function guardMove(g, tx, ty, s, dt) {
  const dx = tx - g.x, dy = ty - g.y, l = Math.hypot(dx, dy);
  if (l < 2) { g.moving = false; return true; }
  const st = Math.min(l, s * dt);
  const ox = g.x, oy = g.y;
  moveEnt(g, dx / l * st, dy / l * st, 16, (x, y, r) => blocked(x, y, r) || zoneAt(x, y) !== g.zone || dist(x, y, DEPOSIT.x, DEPOSIT.y) < 200);
  g.moving = true; if (Math.abs(dx) > 4) g.face = dx > 0 ? 1 : -1;
  if (Math.hypot(g.x - ox, g.y - oy) < st * .3) { g.stuck = (g.stuck || 0) + dt; if (g.stuck > .6) { g.stuck = 0; return true; } } else g.stuck = 0;
  return l < 8;
}
function updateGuards(dt) {
  const det0 = 150 * (1 - stealth()) * (EV.sleep ? .75 : 1);
  for (const g of guards) {
    g.t += dt;
    if (!unlocked(g.zone)) continue;
    const dP = dist(g.x, g.y, P.x, P.y);
    if (dP > 1400 && g.state === 'patrol') continue;
    const det = det0 * g.det;
    const see = guardCanSee(g, det);
    if (G.lure && g.state !== 'eat' && g.state !== 'gloat' && dist(g.x, g.y, G.lure.x, G.lure.y) < 340) g.state = 'lure';
    const base = 165 * g.spd * (EV.sleep ? .85 : 1);
    switch (g.state) {
      case 'patrol':
        if (guardMove(g, g.wx, g.wy, 62, dt)) {
          for (let t = 0; t < 10; t++) { const a = R() * TAU, r = 60 + R() * 240, x = g.hx + Math.cos(a) * r, y = g.hy + Math.sin(a) * r; if (!blocked(x, y, 16) && zoneAt(x, y) === g.zone && dist(x, y, DEPOSIT.x, DEPOSIT.y) > 420) { g.wx = x; g.wy = y; break; } }
        }
        if (see && P.invT <= 0) { g.state = 'chase'; g.lost = 0; g.chased = true; sfx('alert'); }
        break;
      case 'chase':
        guardMove(g, P.x, P.y, base, dt);
        if (see) g.lost = 0; else g.lost += dt;
        if (g.lost > 1.4 || dP > det * 2.8) { g.state = 'search'; g.timer = 2.5; g.wx = P.x; g.wy = P.y; }
        break;
      case 'search':
        g.timer -= dt;
        if (guardMove(g, g.wx, g.wy, 80, dt)) { g.wx = g.x + (R() - .5) * 160; g.wy = g.y + (R() - .5) * 160; }
        if (see && P.invT <= 0) { g.state = 'chase'; g.lost = 0; sfx('alert'); }
        else if (g.timer <= 0) { g.state = 'patrol'; g.wx = g.hx; g.wy = g.hy; if (g.chased) { g.chased = false; track('escape'); floatText(g.x, g.y - 50, 'Grrr… perdu !', '#fff'); } }
        break;
      case 'lure':
        if (!G.lure) { g.state = 'patrol'; break; }
        if (guardMove(g, G.lure.x, G.lure.y, base * .9, dt) || dist(g.x, g.y, G.lure.x, G.lure.y) < 22) { g.state = 'eat'; g.timer = 4; if (g.chased) { g.chased = false; track('escape'); } }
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
    const test = (x, y, rr) => blocked(x, y, rr) || zoneAt(x, y) !== r.zone;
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
    if (it.drop > 0) { it.drop = Math.max(0, it.drop - dt * 2); continue; }
    const d = dist(it.x, it.y, P.x, P.y);
    const canTake = it.k === 'coin' || !full;
    if (canTake && d < mr && P.stunT <= 0) {
      const pull = 420 * dt * (1.2 - d / mr);
      it.x += (P.x - it.x) / d * Math.min(d, pull); it.y += (P.y - it.y) / d * Math.min(d, pull);
    }
    if (d < P.r + 14) {
      if (pickup(it)) G.items.splice(i, 1);
      else if (G.time - G.lastFullHint > 4) { G.lastFullHint = G.time; floatText(P.x, P.y - 60, '🎒 Sac plein ! Retour à la tanière', '#ff8a6b'); sfx('no'); }
    }
  }
  for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.t += dt; f.y -= 34 * dt; if (f.t > 1.4) G.floats.splice(i, 1); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; else { p.vx *= .92; p.vy *= .92; } if (p.t > p.life) G.parts.splice(i, 1); }
}
function updateDeal(dt) {
  if (!G.deal) { G.dealTimer -= dt; if (G.dealTimer <= 0 && S.tut >= 3) spawnDeal(); return; }
  const d = G.deal; d.t -= dt;
  if (dist(d.x, d.y, P.x, P.y) < 36) { claimDeal(); return; }
  for (const r of rivals) if (r.target && dist(r.x, r.y, d.x, d.y) < 24) {
    toast(`😤 Trop tard ! ${r.e} a raflé la bonne affaire…`, 'bad'); sfx('lose'); floatText(d.x, d.y - 40, 'Vendu !', '#ff6b5a'); endDeal(); return;
  }
  if (d.t <= 0) { toast('⌛ La promo est terminée…', 'bad'); endDeal(); }
}
function updateEvents(dt) {
  if (G.rainT > 0) {
    G.rainT -= dt;
    if (R() < dt * 5) {
      const a = R() * TAU, r = 60 + R() * 380, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r, zi = zoneAt(x, y);
      if (unlocked(zi) && !blocked(x, y, 12)) { const it = spawnItem(zi, x, y, 'coin'); it.drop = 1; }
    }
    if (G.rainT <= 0) toast('🌤️ La pluie de pièces est finie');
  } else {
    G.rainNext -= dt;
    if (G.rainNext <= 0 && S.tut >= 3) { G.rainT = 18; G.rainNext = 160 + R() * 120; toast('🌧️🪙 Pluie de pièces ! Ramasse-en un max !', 'gold'); sfx('deal'); }
  }
}
const TUTO = [
  () => document.body.classList.contains('touch') ? 'Déplace le loup avec le joystick 🕹️' : 'Déplace le loup avec ZQSD, WASD ou les flèches',
  () => 'Ramasse de la nourriture 🍎 en passant dessus',
  () => 'Rapporte ton butin à la tanière 🏠 pour le vendre (suis la flèche)',
  () => 'Ouvre la Tanière 🏠 pour l\'améliorer et débloquer Le Marché !',
  () => 'Méfie-toi des chiens 🐕 ! Cache-toi dans les buissons 🌿 ou fais une Ruée ⚡',
];
function updateTutorial(dt) {
  if (S.tut === 0 && P.moved > 220) S.tut = 1;
  if (S.tut === 3 && S.den >= 2) { S.tut = 4; G.hintT = 9; }
  if (S.tut === 4) { G.hintT -= dt; if (G.hintT <= 0) S.tut = 5; }
  const h = $('#hint');
  if (S.tut < TUTO.length) { const txt = TUTO[S.tut](); if (h.textContent !== txt) { h.textContent = txt; h.classList.remove('hidden'); } }
  else if (S.bag.length >= bagCap()) { const txt = '🎒 Sac plein ! Rapporte ton butin à la tanière'; if (h.textContent !== txt) h.textContent = txt; h.classList.remove('hidden'); }
  else h.classList.add('hidden');
}

/* ================= Rendu ================= */
const ECACHE = {};
function emo(e, s) {
  const k = e + s; let c = ECACHE[k]; if (c) return c;
  c = document.createElement('canvas'); const p = Math.ceil(s * 1.35); c.width = c.height = p * 2;
  const g = c.getContext('2d'); g.scale(2, 2); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(e, p / 2, p / 2 + s * .07);
  c._s = p; return ECACHE[k] = c;
}
function drawEmo(e, s, x, y, flip) {
  const c = emo(e, s), p = c._s;
  if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(c, -p / 2, -p / 2, p, p); ctx.restore(); }
  else ctx.drawImage(c, x - p / 2, y - p / 2, p, p);
}
function ell(x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } }
const OUT = '#3a2a20';

const WOLF = { body: '#8e9aab', light: '#cdd6e2', body2: '#6c7788', belly: '#f1f3f7', dark: '#2b3140' };
const DOG = { body: '#b9773f', light: '#e6b277', body2: '#8f5a2c', belly: '#f6e2c0', dark: '#3a2414', dog: true };
function drawCanine(x, y, face, t, moving, o) {
  ctx.save(); ctx.translate(x, y);
  ell(0, 1, 24, 8, 'rgba(0,0,0,.25)');
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.scale(face, 1);
  const spd = moving ? (o.sprint ? 18 : 12) : 0;
  const bob = moving ? Math.abs(Math.sin(t * spd)) * 3.5 : Math.sin(t * 2.5) * 1;
  const sw = moving ? Math.sin(t * spd) * 6 : 0;
  ctx.lineWidth = 2.5; ctx.strokeStyle = o.dark; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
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
    ctx.strokeStyle = o.dark; ctx.lineWidth = 2.5;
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
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hx + 5, hy - 3, 4.5, 5, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 2.5;
    ell(hx + 6.5, hy - 2.5, 2.4, 2.8, o.dark); ell(hx + 7.2, hy - 3.6, .9, .9, '#fff');
    ctx.beginPath(); if (o.dog) { ctx.moveTo(hx + 1, hy - 10); ctx.lineTo(hx + 9, hy - 9); } else { ctx.moveTo(hx - 1, hy - 11); ctx.lineTo(hx + 10, hy - 8); } ctx.stroke();
  }
  // bouche
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + 9, hy + 8); ctx.quadraticCurveTo(hx + 15, hy + 12, hx + 21, hy + 7); ctx.stroke();
  if (!o.dog) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(hx + 12, hy + 9.5); ctx.lineTo(hx + 14, hy + 13); ctx.lineTo(hx + 15.5, hy + 10.3); ctx.fill(); }
  if (o.sprint || o.tongue) { ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(hx + 17, hy + 13, 3.5, 5, .3, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.lineWidth = 2.5;
  if (o.hat) drawHat(o.hat, hx, hy, o.dark);
  ctx.restore();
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
    case 'crown': ctx.fillStyle = '#ffc928'; ctx.beginPath(); ctx.moveTo(hx - 11, hy - 11); ctx.lineTo(hx - 12, hy - 25); ctx.lineTo(hx - 5, hy - 18); ctx.lineTo(hx, hy - 28); ctx.lineTo(hx + 5, hy - 18); ctx.lineTo(hx + 12, hy - 25); ctx.lineTo(hx + 11, hy - 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      ell(hx, hy - 15, 2.5, 2.5, '#e8352a'); ell(hx - 7, hy - 14, 1.8, 1.8, '#2f8be0'); ell(hx + 7, hy - 14, 1.8, 1.8, '#3fae35'); break;
  }
  ctx.lineWidth = 2.5;
}
function drawBuilding(b) {
  const { x, y, w, h } = b;
  ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  if (b.kind === 'den') return drawDen(b);
  if (b.kind === 'castle') return drawCastle(b);
  ell(x + w / 2 + 12, y + h + 2, w * .62, 13, 'rgba(0,0,0,.18)');
  if (b.kind === 'stall') return drawStall(b);
  if (b.kind === 'mill') return drawMill(b);
  const wallH = b.kind === 'warehouse' ? 58 : b.kind === 'barn' ? 62 : 46, wy = y + h - wallH;
  const g = ctx.createLinearGradient(0, wy, 0, y + h); g.addColorStop(0, b.wall); g.addColorStop(1, b.wallD);
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, wy, w, wallH, 4); ctx.fill(); ctx.stroke();
  if (b.kind === 'cabin') { ctx.strokeStyle = 'rgba(60,30,10,.45)'; ctx.lineWidth = 1.5; for (let ly = wy + 9; ly < y + h - 2; ly += 9) { ctx.beginPath(); ctx.moveTo(x + 3, ly); ctx.lineTo(x + w - 3, ly); ctx.stroke(); } ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; }
  if (b.kind === 'warehouse') { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; for (let lx = x + 12; lx < x + w; lx += 12) { ctx.beginPath(); ctx.moveTo(lx, wy + 3); ctx.lineTo(lx, y + h - 3); ctx.stroke(); } ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; }
  const dw = b.kind === 'barn' ? 42 : b.kind === 'warehouse' ? 48 : 22, dh = b.kind === 'barn' ? 44 : b.kind === 'warehouse' ? 40 : 30;
  ctx.fillStyle = b.door; ctx.beginPath(); ctx.roundRect(x + w / 2 - dw / 2, y + h - dh, dw, dh, [8, 8, 0, 0]); ctx.fill(); ctx.stroke();
  if (b.kind === 'barn') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + w / 2 - dw / 2 + 4, y + h - dh + 6); ctx.lineTo(x + w / 2 + dw / 2 - 4, y + h - 3); ctx.moveTo(x + w / 2 + dw / 2 - 4, y + h - dh + 6); ctx.lineTo(x + w / 2 - dw / 2 + 4, y + h - 3); ctx.stroke(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; }
  else { ell(x + w / 2 + dw / 2 - 5, y + h - dh / 2, 2, 2, '#ffd34a'); }
  if (b.kind === 'house' || b.kind === 'cabin') {
    for (const sx of [x + 12, x + w - 28]) {
      ctx.fillStyle = '#bfe6ff'; ctx.beginPath(); ctx.roundRect(sx, wy + 11, 16, 15, 3); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx + 8, wy + 11); ctx.lineTo(sx + 8, wy + 26); ctx.moveTo(sx, wy + 18.5); ctx.lineTo(sx + 16, wy + 18.5); ctx.stroke(); ctx.lineWidth = 2.5;
      ctx.fillStyle = '#ff7a8a'; ctx.fillRect(sx - 1, wy + 27, 18, 4);
    }
  }
  const top = y - (b.kind === 'barn' ? 38 : 30), ry = wy + 4;
  const rg = ctx.createLinearGradient(0, top, 0, ry); rg.addColorStop(0, shade(b.roof, .2)); rg.addColorStop(1, shade(b.roof, -.12));
  ctx.fillStyle = rg;
  if (b.kind === 'warehouse') { ctx.beginPath(); ctx.roundRect(x - 5, top + 12, w + 10, ry - top - 12, 3); ctx.fill(); ctx.stroke(); }
  else {
    ctx.beginPath(); ctx.moveTo(x - 10, ry); ctx.lineTo(x + w + 10, ry); ctx.lineTo(x + w - 4, top); ctx.lineTo(x + 4, top); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { const f = i / 4, yy = top + (ry - top) * f; ctx.beginPath(); ctx.moveTo(x + 4 - 14 * f, yy); ctx.lineTo(x + w - 4 + 14 * f, yy); ctx.stroke(); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
    if (b.kind === 'house') { ctx.fillStyle = '#9a5a3a'; ctx.beginPath(); ctx.rect(x + w - 30, top - 14, 13, 20); ctx.fill(); ctx.stroke();
      const sm = (G.t * .6 + b.x * .01) % 1; ctx.fillStyle = `rgba(255,255,255,${.6 * (1 - sm)})`; ctx.beginPath(); ctx.arc(x + w - 23 + sm * 8, top - 20 - sm * 26, 5 + sm * 6, 0, TAU); ctx.fill(); }
  }
}
function drawStall(b) {
  const { x, y, w, h } = b;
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
  ell(x + w / 2 + 16, y + h + 4, w * .6, 22, 'rgba(0,0,0,.2)');
  const stone = '#c9c4d6', stoneD = '#9d97b0';
  // donjon
  let g = ctx.createLinearGradient(0, y - 90, 0, y + h); g.addColorStop(0, '#e2deec'); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(x + 130, y - 90, 200, h); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.roundRect(x + 160 + i * 55, y - 50, 18, 26, [9, 9, 0, 0]); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#7a4fd6'; ctx.beginPath(); ctx.moveTo(x + 120, y - 88); ctx.lineTo(x + 340, y - 88); ctx.lineTo(x + 230, y - 170); ctx.closePath(); ctx.fill(); ctx.stroke();
  // muraille
  const wy = y + h - 100;
  g = ctx.createLinearGradient(0, wy, 0, y + h); g.addColorStop(0, stone); g.addColorStop(1, stoneD);
  ctx.fillStyle = g; ctx.beginPath(); ctx.rect(x, wy, w, 100); ctx.fill(); ctx.stroke();
  for (let cx = x; cx < x + w - 10; cx += 30) { ctx.beginPath(); ctx.rect(cx, wy - 16, 18, 16); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1.5;
  for (let ry = wy + 18; ry < y + h; ry += 18) for (let rx = x + ((ry / 18) % 2) * 20; rx < x + w; rx += 40) { ctx.strokeRect(rx, ry - 18, 40, 18); }
  ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
  ctx.fillStyle = '#5a3315'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 36, y + h - 70, 72, 70, [36, 36, 0, 0]); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + w / 2 - 36 + i * 18, y + h - 66); ctx.lineTo(x + w / 2 - 36 + i * 18, y + h); ctx.stroke(); } ctx.strokeStyle = OUT;
  drawEmo('🍰', 26, x + w / 2, y + h - 86);
  // tours
  for (const tx of [x - 10, x + w - 60]) {
    g = ctx.createLinearGradient(tx, 0, tx + 70, 0); g.addColorStop(0, '#e2deec'); g.addColorStop(1, stoneD);
    ctx.fillStyle = g; ctx.beginPath(); ctx.rect(tx, y - 20, 70, h + 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.roundRect(tx + 27, y + 30, 16, 22, [8, 8, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9534f'; ctx.beginPath(); ctx.moveTo(tx - 8, y - 18); ctx.lineTo(tx + 78, y - 18); ctx.lineTo(tx + 35, y - 100); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + 35, y - 100); ctx.lineTo(tx + 35, y - 130); ctx.stroke();
    const wv = Math.sin(G.t * 5 + tx) * 4;
    ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.moveTo(tx + 35, y - 130); ctx.quadraticCurveTo(tx + 50, y - 126 + wv, tx + 62, y - 122); ctx.lineTo(tx + 35, y - 114); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function drawDen(b) {
  const { x, y, w, h } = b, cx = x + w / 2, L = S.den;
  ell(cx + 14, y + h + 2, w * .62, 16, 'rgba(0,0,0,.22)');
  const g = ctx.createRadialGradient(cx - 30, y - 10, 10, cx, y + 40, 150); g.addColorStop(0, '#c9b49a'); g.addColorStop(1, '#7d6a58');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 6, y + h); ctx.bezierCurveTo(x - 20, y - 20, x + 40, y - 70, cx, y - 66); ctx.bezierCurveTo(x + w - 40, y - 70, x + w + 20, y - 20, x + w + 6, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  // mousse / herbe
  ctx.fillStyle = L >= 7 ? '#ffc928' : '#6fbf4a';
  ctx.beginPath(); ctx.moveTo(x + 20, y - 34); ctx.bezierCurveTo(x + 50, y - 72, x + w - 50, y - 72, x + w - 20, y - 34); ctx.bezierCurveTo(x + w - 60, y - 48, x + 60, y - 48, x + 20, y - 34); ctx.fill(); ctx.stroke();
  // pierres
  ctx.fillStyle = 'rgba(255,255,255,.12)'; for (const [sx, sy, r] of [[x + 30, y + 40, 14], [x + w - 40, y + 30, 18], [x + 60, y - 10, 10], [x + w - 70, y - 20, 12]]) { ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill(); }
  // entrée
  ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.moveTo(cx - 38, y + h); ctx.lineTo(cx - 38, y + h - 40); ctx.arc(cx, y + h - 40, 38, Math.PI, 0); ctx.lineTo(cx + 38, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.moveTo(cx - 30, y + h); ctx.lineTo(cx - 30, y + h - 38); ctx.arc(cx, y + h - 38, 30, Math.PI, 0); ctx.lineTo(cx + 30, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,30,10,.5)'; ctx.lineWidth = 2; for (const dx of [-15, 0, 15]) { ctx.beginPath(); ctx.moveTo(cx + dx, y + h - 2); ctx.lineTo(cx + dx, y + h - 62 + Math.abs(dx)); ctx.stroke(); } ctx.strokeStyle = OUT; ctx.lineWidth = 2.5;
  ell(cx + 18, y + h - 30, 3.5, 3.5, '#ffd34a');
  // enseigne
  ctx.fillStyle = '#e9c08a'; ctx.beginPath(); ctx.roundRect(cx - 52, y - 30, 104, 30, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a3315'; ctx.font = '900 15px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TANIÈRE', cx, y - 19); ctx.fillStyle = '#f08a24'; ctx.font = '900 10px sans-serif'; ctx.fillText('★'.repeat(Math.min(L, 10)), cx, y - 7);
  // décorations débloquées
  if (L >= 2) { ctx.beginPath(); ctx.moveTo(x + 20, y + h); ctx.lineTo(x + 20, y + h - 50); ctx.stroke(); const fl = .8 + Math.sin(G.t * 10) * .2; ell(x + 20, y + h - 56, 8 * fl, 9 * fl, 'rgba(255,200,80,.4)'); ell(x + 20, y + h - 56, 5, 6, '#ffd34a'); ctx.stroke(); }
  if (L >= 3) { const fx = x + w - 30; ctx.beginPath(); ctx.moveTo(fx, y - 30); ctx.lineTo(fx, y - 90); ctx.stroke(); const wv = Math.sin(G.t * 5) * 4; ctx.fillStyle = '#e8473a'; ctx.beginPath(); ctx.moveTo(fx, y - 90); ctx.quadraticCurveTo(fx + 16, y - 86 + wv, fx + 30, y - 82); ctx.lineTo(fx, y - 72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (L >= 5) { for (const bx of [x + 8, x + w - 48]) { ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.rect(bx, y + h - 14, 40, 14); ctx.fill(); ctx.stroke(); for (let i = 0; i < 4; i++) ell(bx + 6 + i * 9, y + h - 18, 4, 4, ['#ff6b8a', '#ffd84a', '#fff', '#b98cff'][i]); } }
  if (L >= 6) drawEmo('🍖', 22, x + 40, y + 10);
  if (L >= 8) drawEmo('💰', 24, x + w - 44, y + 4);
  if (L >= 10) drawEmo('👑', 34, cx, y - 82 + Math.sin(G.t * 2) * 3);
}
function drawTree(t) {
  const s = t.s, x = t.x, y = t.y, sw = Math.sin(G.t * 1.5 + t.ph) * 1.5;
  ell(x + 10, y + 2, 28 * s, 9 * s, 'rgba(0,0,0,.2)');
  ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
  if (t.type === 'palm') {
    ctx.fillStyle = '#b8864a'; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x - 4, y - 50 * s, x + 10 * s + sw, y - 92 * s); ctx.lineTo(x + 18 * s + sw, y - 90 * s); ctx.quadraticCurveTo(x + 6, y - 50 * s, x + 6, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    const tx = x + 14 * s + sw, ty = y - 92 * s;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; ctx.fillStyle = i % 2 ? '#3fae35' : '#52c445'; ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * 22 * s, ty + Math.sin(a) * 10 * s + 4, 26 * s, 8 * s, a, 0, TAU); ctx.fill(); ctx.stroke(); }
    ell(tx - 4, ty + 6, 5, 5, '#8a5a2b'); ell(tx + 5, ty + 7, 5, 5, '#8a5a2b');
    return;
  }
  ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.roundRect(x - 6 * s, y - 34 * s, 12 * s, 36 * s, 3); ctx.fill(); ctx.stroke();
  if (t.type === 'pine') {
    const cols = ['#2f7a3a', '#3a8c44', '#48a050'];
    for (let i = 0; i < 3; i++) {
      const by = y - 22 * s - i * 26 * s, hw = (34 - i * 8) * s;
      ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(x - hw, by); ctx.lineTo(x + hw, by); ctx.lineTo(x + sw, by - 44 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return;
  }
  const gold = t.type === 'golden';
  const c1 = gold ? '#ffd166' : '#7fd65a', c2 = gold ? '#e8902a' : '#3f9a3a';
  const circ = [[-20, -46, 22], [20, -48, 24], [sw, -66, 32]];
  for (const [dx, dy, r] of circ) {
    const g = ctx.createRadialGradient(x + dx * s - r * .4 * s, y + dy * s - r * .4 * s, 2, x + dx * s, y + dy * s, r * s * 1.1);
    g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ell(x - 8 * s + sw, y - 80 * s, 8 * s, 5 * s, 'rgba(255,255,255,.3)');
  if (t.fruit) for (const [dx, dy] of [[-14, -60], [12, -70], [22, -44], [-24, -40]]) ell(x + dx * s + sw, y + dy * s, 3.5, 3.5, gold ? '#e8473a' : '#ff4a4a');
}
function drawBush(b) {
  const x = b.x, y = b.y, r = b.r, inside = P.hidden && dist(b.x, b.y, P.x, P.y) < b.r;
  const wob = inside ? Math.sin(G.t * 14) * 2 : 0;
  ell(x + 6, y + 4, r * 1.05, r * .38, 'rgba(0,0,0,.18)');
  ctx.lineWidth = 2.5; ctx.strokeStyle = OUT;
  for (const [dx, dy, rr] of [[-r * .5, -r * .3, r * .62], [r * .5, -r * .28, r * .6], [wob, -r * .6, r * .7]]) {
    const g = ctx.createRadialGradient(x + dx - rr * .4, y + dy - rr * .4, 2, x + dx, y + dy, rr * 1.1); g.addColorStop(0, '#5ecb4f'); g.addColorStop(1, '#2a8a36');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, TAU); ctx.fill(); ctx.stroke();
  }
  if (b.berry) for (const [dx, dy] of [[-10, -20], [8, -30], [14, -12]]) ell(x + dx, y + dy, 3, 3, '#e8352a');
  if (inside) { ell(x - 6, y - 26, 3, 3.5, '#fff'); ell(x + 6, y - 26, 3, 3.5, '#fff'); ell(x - 5, y - 26, 1.5, 1.8, '#000'); ell(x + 7, y - 26, 1.5, 1.8, '#000'); }
}
function drawItem(it) {
  const bob = Math.sin(G.t * 3 + it.ph) * 3, dy = it.drop * 220;
  if (it.k === 'coin' || it.k === 'wood' || it.k === 'stone') {
    ell(it.x, it.y + 2, 10, 4, 'rgba(0,0,0,.22)');
    drawEmo(RES[it.k].e, it.k === 'coin' ? 20 : 24, it.x, it.y - 12 + bob - dy);
    return;
  }
  const d = ITEMS[it.k], rc = RARITY[d.r].c;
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
  ctx.fillStyle = '#fff'; ctx.font = '900 14px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PROMO -50%', d.x, d.y - 63.5);
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(d.x, d.y - 22, 30, 0, TAU); ctx.stroke();
  ctx.strokeStyle = p > .35 ? '#ffd34a' : '#ff5a4a'; ctx.beginPath(); ctx.arc(d.x, d.y - 22, 30, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke();
}
function drawGuard(g) {
  const det = 150 * (1 - stealth()) * (EV.sleep ? .75 : 1) * g.det;
  const dP = dist(g.x, g.y, P.x, P.y);
  if ((g.state === 'patrol' || g.state === 'search') && dP < det * 1.7) {
    ctx.fillStyle = g.state === 'search' ? 'rgba(255,180,60,.12)' : 'rgba(255,80,60,.08)';
    ctx.strokeStyle = g.state === 'search' ? 'rgba(255,170,50,.45)' : 'rgba(255,80,60,.35)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(g.x, g.y - 8, det, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  }
  const sleepy = g.state === 'eat' || (EV.sleep && g.state === 'patrol' && Math.sin(g.t * .4) > .7);
  drawCanine(g.x, g.y, g.face, g.t, g.moving, Object.assign({}, DOG, { closed: sleepy, tongue: g.state === 'chase' }));
  const ix = g.x, iy = g.y - 74 + Math.sin(G.t * 6) * 2;
  if (g.state === 'chase') bubble(ix, iy, '!', '#e8352a');
  else if (g.state === 'search') bubble(ix, iy, '?', '#f5a623');
  else if (g.state === 'eat') drawEmo('😋', 20, ix, iy);
  else if (g.state === 'lure') drawEmo('🌭', 18, ix, iy);
  else if (g.state === 'gloat') drawEmo('😎', 20, ix, iy);
  else if (sleepy) { ctx.fillStyle = '#fff'; ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('z', ix + 8, iy); ctx.fillText('Z', ix + 16, iy - 10); }
}
function bubble(x, y, t, c) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c; ctx.font = '900 18px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y + 1);
}
function drawRival(r) {
  const bob = r.moving ? Math.abs(Math.sin(r.t * 10)) * 4 : Math.sin(r.t * 2) * 1;
  ell(r.x, r.y + 2, 16, 6, 'rgba(0,0,0,.22)');
  drawEmo(r.e, 34, r.x, r.y - 18 - bob, r.face > 0);
  if (r.target && G.deal) {
    if (r.delay > 0) drawEmo('👀', 16, r.x + 14, r.y - 44);
    else { drawEmo('💨', 16, r.x - r.face * 22, r.y - 10); bubble(r.x, r.y - 50, '$', '#3fae35'); }
  }
}
function drawPlayer() {
  const a = P.shadowT > 0 ? .35 : P.hidden ? .55 : (P.invT > 0 && P.stunT <= 0 && Math.floor(G.t * 12) % 2) ? .5 : 1;
  if (P.shadowT > 0) { ell(P.x, P.y - 22, 34, 34, 'rgba(150,100,255,.18)'); }
  if (P.dashT > 0) { ctx.globalAlpha = .3; drawCanine(P.x - P.dashX * 26, P.y - P.dashY * 26, P.face, G.t, true, Object.assign({}, WOLF, { hat: S.costume === 'none' ? null : S.costume })); ctx.globalAlpha = 1; }
  drawCanine(P.x, P.y, P.face, G.t, P.moving, Object.assign({}, WOLF, { alpha: a, sprint: P.sprint, hat: S.costume === 'none' ? null : S.costume, bag: S.bag.length / bagCap(), closed: P.stunT > 0 }));
  if (P.stunT > 0) for (let i = 0; i < 3; i++) { const an = G.t * 6 + i * TAU / 3; drawEmo('⭐', 12, P.x + Math.cos(an) * 18, P.y - 74 + Math.sin(an) * 5); }
}
function drawGround(vx0, vy0, vx1, vy1) {
  ZONES.forEach(z => { if (z.x > vx1 || z.x + z.w < vx0 || z.y > vy1 || z.y + z.h < vy0) return; ctx.fillStyle = z.pat; ctx.fillRect(z.x, z.y, z.w, z.h); });
  // champs
  for (const f of fields) {
    if (f.x > vx1 || f.x + f.w < vx0 || f.y > vy1 || f.y + f.h < vy0) continue;
    ctx.fillStyle = '#9a6a3a'; ctx.strokeStyle = '#6a4220'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(f.x, f.y, f.w, f.h, 10); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = f.crop; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let yy = f.y + 16; yy < f.y + f.h - 8; yy += 20) { ctx.beginPath(); ctx.moveTo(f.x + 14, yy); ctx.lineTo(f.x + f.w - 14, yy); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  // eau
  if (WATER.x < vx1) {
    const g = ctx.createLinearGradient(WATER.x, 0, WATER.x + WATER.w, 0); g.addColorStop(0, '#5cc6e8'); g.addColorStop(1, '#2b7fc0');
    ctx.fillStyle = '#f0dca0'; ctx.fillRect(WATER.x - 16, WATER.y, 22, WATER.h);
    ctx.fillStyle = g; ctx.fillRect(WATER.x, WATER.y, WATER.w, WATER.h);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3;
    for (let yy = WATER.y + 20; yy < WATER.y + WATER.h; yy += 46) for (let xx = WATER.x + 20; xx < WATER.x + WATER.w; xx += 80) {
      const o = Math.sin(G.t * 2 + yy * .05 + xx) * 8; ctx.beginPath(); ctx.arc(xx + o, yy, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
    for (const [bx, by] of [[3400, 1050], [3470, 1500]]) {
      const bb = Math.sin(G.t * 1.5 + bx) * 3;
      ctx.fillStyle = '#a8703c'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(bx - 50, by + bb); ctx.lineTo(bx + 50, by + bb); ctx.lineTo(bx + 34, by + 26 + bb); ctx.lineTo(bx - 34, by + 26 + bb); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by + bb); ctx.lineTo(bx, by - 70 + bb); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(bx + 3, by - 66 + bb); ctx.lineTo(bx + 40, by - 10 + bb); ctx.lineTo(bx + 3, by - 10 + bb); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // routes
  ctx.lineCap = 'round';
  for (const [wdt, col] of [[84, '#b8935a'], [70, '#e6cf9c']]) {
    ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.beginPath();
    for (const r of ROADS) { ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(160,120,70,.35)'; ctx.lineWidth = 4; ctx.setLineDash([14, 22]); ctx.beginPath();
  for (const r of ROADS) { ctx.moveTo(r.x1, r.y1); ctx.lineTo(r.x2, r.y2); } ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  // décor
  for (const d of decor) {
    if (d.x < vx0 - 20 || d.x > vx1 + 20 || d.y < vy0 - 20 || d.y > vy1 + 20) continue;
    if (d.type === 'flower') { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ell(d.x + Math.cos(a) * 4 * d.s, d.y + Math.sin(a) * 4 * d.s, 3 * d.s, 3 * d.s, d.c); } ell(d.x, d.y, 2.4 * d.s, 2.4 * d.s, '#ffb21e'); }
    else if (d.type === 'rock') { ctx.fillStyle = '#a9a9b5'; ctx.strokeStyle = '#5a5a66'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(d.x, d.y, 9 * d.s, 6 * d.s, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    else { ctx.strokeStyle = '#3f8a35'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 5, d.y - 10); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 1, d.y - 12); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 6, d.y - 9); ctx.stroke(); }
  }
  // zone de dépôt
  const pulse = Math.sin(G.t * 3) * 6;
  ctx.fillStyle = 'rgba(255,215,90,.22)'; ctx.beginPath(); ctx.arc(DEPOSIT.x, DEPOSIT.y, DEPOSIT.r + pulse * .3, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,40,.9)'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -G.t * 20;
  ctx.beginPath(); ctx.arc(DEPOSIT.x, DEPOSIT.y, DEPOSIT.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.fillStyle = 'rgba(90,50,20,.75)'; ctx.font = '900 16px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏠 DÉPÔT', DEPOSIT.x, DEPOSIT.y + 48);
}
const FOG = ZONES.map((z, i) => { const r = mulberry32(3000 + i), a = []; for (let k = 0; k < Math.round(z.w * z.h / 60000); k++) a.push([z.x + r() * z.w, z.y + r() * z.h, 50 + r() * 70, r() * TAU]); return a; });
function drawFog(vx0, vy0, vx1, vy1) {
  ZONES.forEach((z, i) => {
    if (unlocked(i) || z.x > vx1 || z.x + z.w < vx0 || z.y > vy1 || z.y + z.h < vy0) return;
    ctx.fillStyle = 'rgba(40,32,70,.62)'; ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.fillStyle = 'rgba(255,255,255,.13)';
    for (const [x, y, r, ph] of FOG[i]) { const ox = Math.sin(G.t * .3 + ph) * 20; ctx.beginPath(); ctx.arc(x + ox, y, r, 0, TAU); ctx.arc(x + ox + r * .7, y + 10, r * .7, 0, TAU); ctx.fill(); }
    // barrière
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.setLineDash([22, 10]); ctx.strokeRect(z.x + 3, z.y + 3, z.w - 6, z.h - 6); ctx.setLineDash([]);
    const cx = clamp((vx0 + vx1) / 2, z.x + 260, z.x + z.w - 260), cy = clamp((vy0 + vy1) / 2, z.y + 120, z.y + z.h - 120);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 38px "Trebuchet MS",sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#2a1a40'; ctx.strokeText(`🔒 ${z.n}`, cx, cy); ctx.fillStyle = '#fff'; ctx.fillText(`🔒 ${z.n}`, cx, cy);
    ctx.font = '900 22px "Trebuchet MS",sans-serif'; ctx.strokeText(`Tanière niveau ${z.lvl} requis`, cx, cy + 40); ctx.fillStyle = '#ffd34a'; ctx.fillText(`Tanière niveau ${z.lvl} requis`, cx, cy + 40);
  });
}
function camLeft() { return G.cam.x - VW / 2 / SCALE; }
function camTop() { return G.cam.y - VH / 2 / SCALE; }
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#2f6e36'; ctx.fillRect(0, 0, VW, VH);
  const sx = G.shake > 0 ? (R() - .5) * G.shake : 0, sy = G.shake > 0 ? (R() - .5) * G.shake : 0;
  const vx0 = camLeft(), vy0 = camTop(), vx1 = vx0 + VW / SCALE, vy1 = vy0 + VH / SCALE;
  ctx.setTransform(DPR * SCALE, 0, 0, DPR * SCALE, (-vx0 * SCALE + sx) * DPR, (-vy0 * SCALE + sy) * DPR);
  drawGround(vx0, vy0, vx1, vy1);
  const list = [], pad = 200;
  const inV = (x, y) => x > vx0 - pad && x < vx1 + pad && y > vy0 - 60 && y < vy1 + pad;
  for (const b of rects) if (b.kind !== 'water' && b.x < vx1 + pad && b.x + b.w > vx0 - pad && b.y < vy1 + pad && b.y + b.h > vy0 - 60) list.push([b.y + b.h, 0, b]);
  for (const t of trees) if (inV(t.x, t.y)) list.push([t.y, 1, t]);
  for (const b of bushes) if (inV(b.x, b.y)) list.push([b.y, 2, b]);
  for (const it of G.items) if (inV(it.x, it.y)) list.push([it.y, 3, it]);
  for (const g of guards) if (unlocked(g.zone) && inV(g.x, g.y)) list.push([g.y, 4, g]);
  for (const r of rivals) if (unlocked(r.zone) && inV(r.x, r.y)) list.push([r.y, 5, r]);
  if (G.deal && inV(G.deal.x, G.deal.y)) list.push([G.deal.y, 6, G.deal]);
  if (G.lure) list.push([G.lure.y, 7, G.lure]);
  if (G.state === 'play' || G.state === 'title') list.push([P.y + .1, 8, P]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, k, o] of list) {
    switch (k) {
      case 0: drawBuilding(o); break; case 1: drawTree(o); break; case 2: drawBush(o); break; case 3: drawItem(o); break;
      case 4: drawGuard(o); break; case 5: drawRival(o); break; case 6: drawDeal(o); break;
      case 7: ell(o.x, o.y + 2, 10, 4, 'rgba(0,0,0,.2)'); drawEmo('🌭', 24, o.x, o.y - 10 + Math.sin(G.t * 10) * 2); break;
      case 8: drawPlayer(); break;
    }
  }
  for (const p of G.parts) {
    const a = 1 - p.t / p.life; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.c;
    if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 10); ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * a + 1, 0, TAU); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  drawFog(vx0, vy0, vx1, vy1);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of G.floats) {
    ctx.globalAlpha = Math.min(1, 2 * (1.4 - f.t)); ctx.font = `900 ${Math.round(17 * f.size)}px "Trebuchet MS",sans-serif`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,20,10,.85)'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillStyle = f.c; ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // écran
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.state === 'play') {
    if (G.deal) pointer(G.deal.x, G.deal.y, '#ffd34a', '🎁', Math.ceil(G.deal.t) + 's');
    if (S.bag.length >= bagCap() || S.tut === 2 || (S.bag.length >= bagCap() * .7)) pointer(DEPOSIT.x, DEPOSIT.y, '#8fe36a', '🏠', '');
  }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .45, VW / 2, VH / 2, Math.max(VW, VH) * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, P.shadowT > 0 ? 'rgba(60,20,120,.35)' : 'rgba(0,0,0,.25)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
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
  const ex = clamp(sx, m, VW - m), ey = clamp(sy, m + 50, VH - m - 30);
  let px = cx + Math.cos(a) * 9999, py = cy + Math.sin(a) * 9999;
  const tX = (Math.cos(a) > 0 ? VW - m - cx : m - cx) / (Math.cos(a) || 1e-6), tY = (Math.sin(a) > 0 ? VH - m - 30 - cy : m + 50 - cy) / (Math.sin(a) || 1e-6);
  const t = Math.min(Math.abs(tX), Math.abs(tY)); px = cx + Math.cos(a) * t; py = cy + Math.sin(a) * t;
  void ex; void ey;
  ctx.save(); ctx.translate(px, py);
  ctx.fillStyle = col; ctx.strokeStyle = OUT; ctx.lineWidth = 3;
  ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(22, -11); ctx.lineTo(22, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.font = '20px sans-serif'; ctx.fillText(icon, 0, 1);
  if (label) { ctx.font = '900 13px "Trebuchet MS",sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(label, 0, 34); ctx.fillStyle = '#fff'; ctx.fillText(label, 0, 34); }
  ctx.restore();
}
function drawMinimap() {
  const w = mm.width, h = mm.height, k = w / W_WORLD;
  mctx.clearRect(0, 0, w, h);
  ZONES.forEach((z, i) => { mctx.fillStyle = unlocked(i) ? z.g : '#3b3550'; mctx.fillRect(z.x * k, z.y * k, z.w * k, z.h * k); });
  mctx.fillStyle = '#2b7fc0'; mctx.fillRect(WATER.x * k, WATER.y * k, WATER.w * k, WATER.h * k);
  mctx.strokeStyle = '#e6cf9c'; mctx.lineWidth = 2.5; mctx.beginPath(); for (const r of ROADS) { mctx.moveTo(r.x1 * k, r.y1 * k); mctx.lineTo(r.x2 * k, r.y2 * k); } mctx.stroke();
  mctx.fillStyle = 'rgba(80,50,30,.55)'; for (const b of rects) if (b.kind !== 'water') mctx.fillRect(b.x * k, b.y * k, Math.max(2, b.w * k), Math.max(2, b.h * k));
  mctx.strokeStyle = 'rgba(0,0,0,.3)'; mctx.lineWidth = 1; ZONES.forEach(z => mctx.strokeRect(z.x * k, z.y * k, z.w * k, z.h * k));
  if (P.flairT > 0) for (const it of G.items) { const d = ITEMS[it.k]; if (d && d.r >= 2) { mctx.fillStyle = RARITY[d.r].c; mctx.beginPath(); mctx.arc(it.x * k, it.y * k, d.r === 3 ? 3.5 : 2.5, 0, TAU); mctx.fill(); } }
  for (const g of guards) if (unlocked(g.zone)) { mctx.fillStyle = g.state === 'chase' ? '#ff2a1a' : '#c0392b'; mctx.fillRect(g.x * k - 1.5, g.y * k - 1.5, 3, 3); }
  if (G.deal && Math.floor(G.t * 4) % 2) { mctx.fillStyle = '#ffd34a'; mctx.beginPath(); mctx.arc(G.deal.x * k, G.deal.y * k, 5, 0, TAU); mctx.fill(); mctx.strokeStyle = '#000'; mctx.stroke(); }
  mctx.font = '12px sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('🏠', (DEN.x + DEN.w / 2) * k, (DEN.y + 40) * k);
  mctx.strokeStyle = 'rgba(255,255,255,.7)'; mctx.lineWidth = 1; mctx.strokeRect(camLeft() * k, camTop() * k, VW / SCALE * k, VH / SCALE * k);
  mctx.fillStyle = '#fff'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(P.x * k, P.y * k, 4, 0, TAU); mctx.fill(); mctx.stroke();
}

/* ================= HUD ================= */
function updateHUD() {
  $('#h-lvl').textContent = 'Niv ' + S.lvl;
  $('#h-xp').style.width = (S.xp / xpNeed(S.lvl) * 100) + '%';
  $('#h-coins').textContent = fmt(S.coins); $('#h-wood').textContent = fmt(S.wood); $('#h-stone').textContent = fmt(S.stone); $('#h-bones').textContent = fmt(S.bones);
  const cap = bagCap(); $('#h-bag').style.width = Math.min(100, S.bag.length / cap * 100) + '%'; $('#h-bagtxt').textContent = `${S.bag.length}/${cap}`;
  $('#h-bagcard').classList.toggle('full', S.bag.length >= cap);
  const st = $('#stamina'); st.querySelector('i').style.width = P.stamina + '%'; st.classList.toggle('low', P.stamina < 25); st.style.opacity = P.stamina >= 100 ? .25 : 1;
  const cd = (id, v, max, own) => { const el = $(id); el.querySelector('.cd').style.setProperty('--cd', own ? v / max : 1); el.classList.toggle('locked', !own); };
  cd('#pw-dash', P.dashCD, POWERS[0].cd, true); cd('#pw-lure', P.lureCD, POWERS[1].cd, S.powers.lure);
  cd('#pw-flair', P.flairCD, POWERS[2].cd, S.powers.flair); cd('#pw-shadow', P.shadowCD, POWERS[3].cd, S.powers.shadow);
  $('#pw-shadow').classList.toggle('active', P.shadowT > 0); $('#pw-flair').classList.toggle('active', P.flairT > 0);
}
function updateBadges() {
  const c = denCost(S.den);
  $('#b-den').textContent = S.den < 10 && S.coins >= c.c && S.wood >= c.w && S.stone >= c.s ? '!' : '';
  const q = S.quests.list.filter(q => q.done && !q.claimed).length + (S.daily.claimed !== dayNum() ? 1 : 0);
  $('#b-quests').textContent = q ? q : '';
  const w = COSTUMES.some(c => !S.costumes[c.id] && c.cost && S.bones >= c.cost) || POWERS.some(p => !S.powers[p.id] && S.bones >= p.cost);
  $('#b-wardrobe').textContent = w ? '!' : '';
}
function showZoneTitle(z) { const el = $('#zone-title'); el.textContent = `${z.ico} ${z.n}`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
function toast(txt, cls = '', dur = 2800) {
  const box = $('#toasts'), el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = txt; box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, dur);
  return el;
}
function promptToast(txt, label, fn, cls = 'gold') {
  const el = toast(txt, cls, 6500);
  const b = document.createElement('button'); b.className = 'btn small purple'; b.textContent = label;
  b.addEventListener('click', e => { e.stopPropagation(); b.disabled = true; el.remove(); fn(); });
  el.appendChild(b);
}

/* ================= Panneaux ================= */
const TABS = [['den', '🏠 Tanière'], ['quests', '📜 Quêtes'], ['collection', '📖 Collection'], ['wardrobe', '🎩 Garde-robe'], ['ach', '🏆 Succès'], ['settings', '⚙️ Options']];
let curPanel = 'den';
function openPanel(p) {
  if (G.state !== 'play') return;
  curPanel = p; G.paused = true; $('#modal').classList.remove('hidden'); sfx('click'); renderPanel();
}
function closeModal() { $('#modal').classList.add('hidden'); G.paused = !$('#popup').classList.contains('hidden'); save(); }
function costChip(e, need, have) { return `<span class="cost ${have < need ? 'miss' : ''}">${e} ${fmt(need)}</span>`; }
function renderPanel() {
  $('#tabs').innerHTML = TABS.map(([id, n]) => `<button data-tab="${id}" class="${id === curPanel ? 'on' : ''}">${n}</button>`).join('');
  const c = $('#panel-content'); let h = '';
  if (curPanel === 'den') {
    const cost = denCost(S.den), next = ZONES.find(z => z.lvl === S.den + 1);
    const can = S.coins >= cost.c && S.wood >= cost.w && S.stone >= cost.s;
    h += `<div class="box den-head"><div class="den-ico">🏠</div><div style="flex:1"><h2>Tanière niveau ${S.den}/10</h2><div class="stars">${'★'.repeat(S.den)}${'☆'.repeat(10 - S.den)}</div>
      <p class="sub">Garde-manger : <b>${denIncome()} 🪙/min</b> (même hors ligne, 4 h max) · Sac : <b>${bagCap()} places</b></p></div></div>`;
    if (S.den < 10) {
      h += `<h3>Prochain niveau</h3><div class="box"><div class="row">${costChip('🪙', cost.c, S.coins)}${costChip('🪵', cost.w, S.wood)}${cost.s ? costChip('🪨', cost.s, S.stone) : ''}</div>
        <p class="sub" style="margin:8px 0">+2 places de sac · revenu ${Math.round(1.5 * Math.pow(S.den + 1, 1.45) * 10) / 10} 🪙/min${next ? ` · <b>Débloque ${next.ico} ${next.n}</b>` : ''} · améliorations jusqu'au niv ${Math.min(10, S.den + 3)}</p>
        <button class="btn orange" data-act="den" ${can ? '' : 'disabled'}>⬆️ Agrandir la tanière</button></div>`;
    } else h += `<h3>Niveau maximum atteint 👑</h3>`;
    h += `<h3>Territoires</h3><div class="zones">${ZONES.map((z, i) => `<span class="zchip ${unlocked(i) ? '' : 'lock'}">${unlocked(i) ? z.ico : '🔒'} ${z.n}${unlocked(i) ? '' : ' (niv ' + z.lvl + ')'}</span>`).join('')}</div>`;
    h += `<h3>Améliorations du loup <small style="font-weight:600">(max niv ${upgMax()})</small></h3><div class="grid">`;
    for (const u of UPGRADES) {
      const l = S.upg[u.id], cst = upgCost(u, l), max = l >= upgMax();
      h += `<div class="ucard"><div class="top"><div class="ic">${u.e}</div><div><b>${u.n}</b><div class="lv">Niv ${l}/10</div></div></div>
        <div class="d">${l ? u.d(l) : 'Pas encore amélioré'} → <b>${u.d(l + 1)}</b></div>
        ${l >= 10 ? '<button class="btn small" disabled>MAX</button>' : max ? `<button class="btn small" disabled>🏠 Tanière niv ${l - 1} requise</button>` : `<button class="btn small" data-act="upg" data-id="${u.id}" ${S.coins >= cst ? '' : 'disabled'}>🪙 ${fmt(cst)}</button>`}</div>`;
    }
    h += `</div>`;
  }
  if (curPanel === 'quests') {
    h += `<div class="event-card">🎉 Événement du jour : ${EV.n}<small>${EV.d}</small></div>`;
    const dc = S.daily.claimed === dayNum();
    h += `<h3>Récompense quotidienne · série de ${S.daily.streak} jour${S.daily.streak > 1 ? 's' : ''}</h3><div class="box row" style="justify-content:space-between"><span>${dc ? '✅ Déjà récupérée aujourd\'hui. Reviens demain pour continuer ta série !' : '🎁 Ta récompense du jour t\'attend !'}</span>${dc ? '' : '<button class="btn orange small" data-act="daily">Ouvrir</button>'}</div>`;
    h += `<h3>Quêtes du jour</h3>`;
    for (const q of S.quests.list) {
      const qt = QUEST_TYPES.find(t => t.id === q.id) || { e: '📜' };
      h += `<div class="quest ${q.done ? 'done' : ''} ${q.claimed ? 'claimed' : ''}"><div class="qi">${qt.e}</div><div class="qt">${q.txt}<div class="pbar"><i style="width:${q.p / q.n * 100}%"></i></div><small>${fmt(q.p)}/${fmt(q.n)} · Récompense : ${q.b * (EV.bones || 1)} 🦴 + ${fmt(q.c)} 🪙</small></div>
        ${q.claimed ? '✅' : q.done ? `<button class="btn small" data-act="quest" data-id="${q.id}">Récupérer</button>` : ''}</div>`;
    }
    const all = S.quests.list.length && S.quests.list.every(q => q.claimed);
    h += `<div class="box row" style="justify-content:space-between"><span>🧰 <b>Coffre bonus</b> — termine les 3 quêtes : 5 🦴 + bois et pierre</span>${S.quests.bonus ? '✅' : `<button class="btn orange small" data-act="bonus" ${all ? '' : 'disabled'}>Ouvrir</button>`}</div>
      <p class="sub" style="margin-top:8px">Nouvelles quêtes chaque jour à minuit.</p>`;
  }
  if (curPanel === 'collection') {
    h += `<h2>Collection gourmande : ${discCount()}/${ITEM_KEYS.length}</h2><p class="sub">Compléter tous les aliments d'un territoire rapporte 5 🦴 et des pièces.</p>`;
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
  if (curPanel === 'wardrobe') {
    h += `<h2>Garde-robe</h2><p class="sub">Dépense tes os dorés 🦴 (quêtes, succès, objets légendaires, niveaux). Tu en as <b>${S.bones}</b>.</p><h3>Pouvoirs</h3><div class="grid">`;
    for (const p of POWERS) {
      const own = S.powers[p.id];
      h += `<div class="ucard ${own ? 'eq' : ''}"><div class="top"><div class="ic">${p.e}</div><div><b>${p.n}</b><div class="lv">Touche ${p.key} · recharge ${p.cd} s</div></div></div><div class="d">${p.d}</div>
        ${own ? '<button class="btn small" disabled>✅ Débloqué</button>' : `<button class="btn small purple" data-act="power" data-id="${p.id}" ${S.bones >= p.cost ? '' : 'disabled'}>🦴 ${p.cost}</button>`}</div>`;
    }
    h += `</div><h3>Costumes</h3><div class="grid">`;
    for (const c2 of COSTUMES) {
      const own = S.costumes[c2.id], eq = S.costume === c2.id;
      h += `<div class="ucard ${eq ? 'eq' : ''}"><div class="top"><div class="ic">${c2.e}</div><div><b>${c2.n}</b></div></div><div class="d">${c2.d}</div>
        ${eq ? '<button class="btn small" disabled>Porté</button>' : own ? `<button class="btn small orange" data-act="wear" data-id="${c2.id}">Porter</button>` : `<button class="btn small purple" data-act="buyc" data-id="${c2.id}" ${S.bones >= c2.cost ? '' : 'disabled'}>🦴 ${c2.cost}</button>`}</div>`;
    }
    h += `</div>`;
  }
  if (curPanel === 'ach') {
    const n = ACH.filter(a => S.ach[a.id]).length;
    h += `<h2>Succès : ${n}/${ACH.length}</h2><p class="sub" style="margin-bottom:10px">Chaque succès rapporte des os dorés 🦴.</p>`;
    for (const a of ACH) {
      const v = Math.min(a.g, statVal(a.k)), ok = S.ach[a.id];
      h += `<div class="ach ${ok ? 'ok' : ''}"><div class="ai">${ok ? a.e : '🔒'}</div><div class="at"><b>${a.n}</b><div>${a.d}</div>${ok ? '' : `<div class="pbar"><i style="width:${v / a.g * 100}%"></i></div>`}</div><b>${ok ? '✅' : `+${a.b} 🦴`}</b></div>`;
    }
  }
  if (curPanel === 'settings') {
    h += `<h2>Options</h2>
      <div class="toggle">🔊 Effets sonores <button class="btn small ${S.sound ? '' : 'red'}" data-act="sound">${S.sound ? 'Activés' : 'Coupés'}</button></div>
      <div class="toggle">🎵 Musique <button class="btn small ${S.music ? '' : 'red'}" data-act="music">${S.music ? 'Activée' : 'Coupée'}</button></div>
      <h3>Comment jouer</h3><div class="box" style="font-size:14px;line-height:1.6">
      🐺 Ramasse la nourriture et les ressources, puis rapporte ton sac au <b>dépôt de la tanière</b> pour le vendre.<br>
      🏠 Agrandis la tanière pour débloquer de nouveaux territoires plus riches.<br>
      📢 Les <b>bonnes affaires</b> apparaissent régulièrement : arrive avant les habitants !<br>
      🐕 Les chiens te volent la moitié de ton sac. Cache-toi dans les buissons 🌿, fais une ruée ⚡ ou lance un leurre 🌭.<br>
      📅 Reviens chaque jour : récompense, quêtes et événement changent quotidiennement.<br>
      <span class="desktop-only">⌨️ ZQSD/WASD/flèches · Maj sprint · Espace ruée · E leurre · R ombre · F flair · Échap menu</span></div>
      <h3>Statistiques</h3><div class="box" style="font-size:13px;line-height:1.7">Aliments ramassés : <b>${fmt(S.stats.pick)}</b> · Légendaires : <b>${S.stats.legend}</b> · Promos raflées : <b>${S.stats.deal}</b><br>
      Évasions : <b>${S.stats.escape}</b> · Captures : <b>${S.stats.caught}</b> · Pièces gagnées : <b>${fmt(S.stats.coinsEarned)}</b> · Temps de jeu : <b>${Math.floor(S.playTime / 60)} min</b></div>
      <h3>Zone dangereuse</h3><button class="btn small red" data-act="reset">🗑️ Effacer la sauvegarde</button>`;
  }
  c.innerHTML = h;
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { curPanel = b.dataset.tab; sfx('click'); renderPanel(); } });
$('#modal-close').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.querySelectorAll('.menu-btns button').forEach(b => b.addEventListener('click', () => { audio(); openPanel(b.dataset.panel); }));
$('#panel-content').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const act = b.dataset.act, id = b.dataset.id;
  if (act === 'den') upgradeDen();
  if (act === 'upg') { const u = UPGRADES.find(x => x.id === id), cst = upgCost(u, S.upg[id]); if (S.coins >= cst && S.upg[id] < upgMax()) { S.coins -= cst; S.upg[id]++; sfx('level'); toast(`${u.e} ${u.n} niveau ${S.upg[id]} !`, 'gold'); } }
  if (act === 'quest') { const q = S.quests.list.find(x => x.id === id); if (q && q.done && !q.claimed) { q.claimed = true; S.bones += q.b * (EV.bones || 1); addCoins(q.c); track('quests'); sfx('quest'); toast(`📜 +${q.b * (EV.bones || 1)} 🦴 +${fmt(q.c)} 🪙`, 'gold'); } }
  if (act === 'bonus') { if (!S.quests.bonus) { S.quests.bonus = true; S.bones += 5; S.wood += 20 * S.den; S.stone += 12 * S.den; sfx('legend'); toast(`🧰 Coffre bonus : +5 🦴 +${20 * S.den} 🪵 +${12 * S.den} 🪨`, 'legend'); } }
  if (act === 'daily') { closeModal(); showDaily(); return; }
  if (act === 'power') { const p = POWERS.find(x => x.id === id); if (S.bones >= p.cost) { S.bones -= p.cost; S.powers[id] = true; sfx('level'); toast(`${p.e} Pouvoir débloqué : ${p.n} !`, 'gold'); } }
  if (act === 'buyc') { const c2 = COSTUMES.find(x => x.id === id); if (S.bones >= c2.cost) { S.bones -= c2.cost; S.costumes[id] = true; S.costume = id; sfx('level'); toast(`${c2.e} Nouveau costume : ${c2.n} !`, 'gold'); } }
  if (act === 'wear') { S.costume = id; sfx('click'); }
  if (act === 'sound') { S.sound = !S.sound; }
  if (act === 'music') { S.music = !S.music; }
  if (act === 'reset') { if (b.dataset.confirm) { try { localStorage.removeItem(SAVE_KEY); } catch (er) { } location.reload(); return; } b.dataset.confirm = '1'; b.textContent = '⚠️ Cliquer encore pour confirmer'; return; }
  updateBadges(); updateHUD(); renderPanel(); save();
});
function upgradeDen() {
  if (S.den >= 10) return;
  const c = denCost(S.den);
  if (S.coins < c.c || S.wood < c.w || S.stone < c.s) { sfx('no'); return; }
  S.coins -= c.c; S.wood -= c.w; S.stone -= c.s; S.den++;
  sfx('level'); toast(`🏠 Tanière niveau ${S.den} !`, 'gold'); confetti(DEN.x + DEN.w / 2, DEN.y, 60);
  ZONES.forEach(z => { if (z.lvl === S.den) setTimeout(() => { toast(`🗺️ Nouveau territoire : ${z.ico} ${z.n} !`, 'legend', 4000); sfx('legend'); }, 600); });
  checkAch(); save();
  setTimeout(() => Platform.interstitial(), 800);
}

/* ================= Popups (quotidien / hors ligne) ================= */
const popQueue = [];
function popup(html, buttons) { popQueue.push({ html, buttons }); if ($('#popup').classList.contains('hidden')) nextPopup(); }
function nextPopup() {
  const p = popQueue.shift(), el = $('#popup');
  if (!p) { el.classList.add('hidden'); G.paused = !$('#modal').classList.contains('hidden'); return; }
  G.paused = true; el.classList.remove('hidden');
  const box = $('#popbox'); box.innerHTML = p.html + `<div class="btns">${p.buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>`;
  box.querySelectorAll('[data-i]').forEach(btn => btn.addEventListener('click', () => { audio(); sfx('click'); const b = p.buttons[+btn.dataset.i]; nextPopup(); if (b.fn) b.fn(); updateHUD(); updateBadges(); save(); }));
}
function dailyReward(i) {
  const r = DAILY_REWARDS[i], f = 1 + .35 * (S.den - 1);
  return { c: Math.round((r.c || 0) * f), w: Math.round((r.w || 0) * f), s: Math.round((r.s || 0) * f), b: r.b || 0 };
}
function rewardTxt(r) { return [r.c && `${fmt(r.c)} 🪙`, r.w && `${r.w} 🪵`, r.s && `${r.s} 🪨`, r.b && `${r.b} 🦴`].filter(Boolean).join(' + '); }
function giveReward(r, m = 1) { addCoins(r.c * m); S.wood += r.w * m; S.stone += r.s * m; S.bones += r.b * m; }
function showDaily() {
  const dn = dayNum();
  if (S.daily.claimed === dn) return;
  if (S.daily.last !== dn) { S.daily.streak = S.daily.last === dn - 1 ? S.daily.streak + 1 : 1; S.daily.last = dn; checkAch(); }
  const idx = (S.daily.streak - 1) % 7, r = dailyReward(idx);
  const days = DAILY_REWARDS.map((d, i) => `<div class="day ${i < idx ? 'past' : i === idx ? 'cur' : ''}">J${i + 1}<div class="de">${i < idx ? '✅' : d.e}</div></div>`).join('');
  const claim = m => { S.daily.claimed = dn; giveReward(r, m); sfx('legend'); toast(`🎁 Récompense du jour : ${rewardTxt({ c: r.c * m, w: r.w * m, s: r.s * m, b: r.b * m })}`, 'legend'); updateBadges(); save(); };
  popup(`<div class="big-e">🎁</div><h2>Récompense du jour</h2><p>Série de connexion : <b>${S.daily.streak} jour${S.daily.streak > 1 ? 's' : ''}</b> 🔥</p><div class="days">${days}</div><p>Aujourd'hui : <b>${rewardTxt(r)}</b></p>
    <p class="sub" style="font-size:12px;margin-top:6px">🎉 Événement du jour : <b>${EV.n}</b> — ${EV.d}</p>`,
    [{ label: 'Récupérer', cls: 'orange', fn: () => claim(1) }, { label: 'x2 ▶ Pub', cls: 'purple', fn: () => Platform.rewarded(() => claim(2)) }]);
}
function checkOffline() {
  const mins = Math.min(240, (Date.now() - (S.lastSeen || Date.now())) / 60000);
  if (mins < 2) return;
  const c = Math.round(mins * denIncome());
  if (c < 1) return;
  popup(`<div class="big-e">🐺💤</div><h2>Bon retour !</h2><p>Pendant ton absence (${Math.round(mins)} min), le garde-manger de la tanière a rapporté :</p><h2 style="margin-top:8px">+${fmt(c)} 🪙</h2>`,
    [{ label: 'Récupérer', cls: 'orange', fn: () => { addCoins(c); sfx('deposit'); } }, { label: 'x2 ▶ Pub', cls: 'purple', fn: () => Platform.rewarded(() => { addCoins(c * 2); sfx('deposit'); toast(`💰 +${fmt(c * 2)} 🪙`, 'gold'); }) }]);
}
function genQuests() {
  const dn = dayNum(); if (S.quests.day === dn && S.quests.list.length) return;
  const r = mulberry32(dn * 7919 + 13), tier = Math.min(2, Math.floor((S.den - 1) / 3)), list = [];
  let guard = 0;
  while (list.length < 3 && guard++ < 100) {
    const q = pick(QUEST_TYPES, r); if (list.some(x => x.id === q.id)) continue;
    const n = q.n[tier];
    list.push({ id: q.id, k: q.k, n, p: 0, txt: q.t(n), done: false, claimed: false, b: 2 + tier + (list.length === 2 ? 1 : 0), c: 60 * (tier + 1) * S.den });
  }
  S.quests = { day: dn, list, bonus: false };
}

/* ================= Boucle ================= */
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
  cvs.width = Math.round(VW * DPR); cvs.height = Math.round(VH * DPR); cvs.style.width = VW + 'px'; cvs.style.height = VH + 'px';
  SCALE = clamp(Math.min(VW / 980, VH / 640), .58, 1.3);
}
addEventListener('resize', resize);
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  G.t += dt;
  if (G.state === 'play' && !G.paused && !G.adPause) {
    update(dt);
    G.cam.x += (P.x - G.cam.x) * Math.min(1, dt * 6); G.cam.y += (P.y - 20 - G.cam.y) * Math.min(1, dt * 6);
  } else if (G.state === 'title') {
    G.cam.x = 520 + Math.sin(G.t * .15) * 240; G.cam.y = 1380 + Math.cos(G.t * .12) * 120;
    for (const r of rivals) if (r.zone === 0) r.t += dt;
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  const hw = VW / 2 / SCALE, hh = VH / 2 / SCALE;
  G.cam.x = clamp(G.cam.x, hw - 200, W_WORLD - hw + 200); G.cam.y = clamp(G.cam.y, hh - 200, H_WORLD - hh + 200);
  render();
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
  $('#event-banner').textContent = `🎉 ${EV.n} : ${EV.d}`;
  genQuests(); updateHUD(); updateBadges(); drawMinimap();
  checkOffline(); showDaily();
  G.zoneNow = zoneAt(P.x, P.y); showZoneTitle(ZONES[G.zoneNow]);
  Platform.start(); save();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); if (G.state === 'play') Platform.stop(); if (AC) AC.suspend(); }
  else { if (G.state === 'play') Platform.start(); if (AC) AC.resume(); }
});
addEventListener('pagehide', save);

async function init() {
  resize(); load(); genWorld(); spawnNPCs();
  if (!playerBlocked(S.px, S.py, P.r) && unlocked(zoneAt(S.px, S.py))) { P.x = S.px; P.y = S.py; }
  for (let i = 0; i < 6; i++) maintainItems();
  G.cam.x = 520; G.cam.y = 1380;
  requestAnimationFrame(frame);
  await Platform.init(); Platform.ready();
  $('#btn-play').addEventListener('click', startGame);
}
init();
})();
