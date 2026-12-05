// Niveaux 2 à 4 + registre de tous les niveaux.
// Tuiles en plus du niveau 1 :  'W' ventilo (souffle vers le haut)   'F' torche (prout x1.7 !)
import { T, buildLevel1 } from './level.js?v=5';
import { buildRiver } from './river/sim.js?v=5';
import { buildIce, buildJungle, buildDam } from './river/tracks.js?v=5';

function builder(W, H) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
  const vents = [];
  const B = {
    g, vents,
    fill(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; },
    set(x, y, c) { g[y][x] = c; },
    // Ventilo posé en (x0..x1, y) qui souffle sur h cases au-dessus
    vent(x0, x1, y, h) { B.fill(x0, y, x1, y, 'W'); vents.push({ x0: x0 * T, x1: (x1 + 1) * T, top: (y - h) * T, bot: y * T }); },
    done() { return g.map(r => r.join('')); },
  };
  B.fill(0, 0, 0, H - 1, '#'); B.fill(W - 1, 0, W - 1, H - 1, '#');
  return B;
}
const c = (cx, cy) => ({ x: cx * T + T / 2, y: cy * T + T / 2 });
const torches = tiles => {
  const out = [];
  tiles.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'F') out.push(c(x, y)); }));
  return out;
};

// ---------------------------------------------------------------- Niveau 2
export function buildLevel2() {
  const W = 100, H = 24, b = builder(W, H);
  // Départ + premier ventilo
  b.fill(0, 21, 11, 23, '#');
  b.vent(9, 10, 21, 11);
  b.fill(11, 12, 30, 23, '#');
  // Le marais : nénuphars au-dessus de l'eau toxique
  b.fill(31, 22, 56, 23, '#');
  b.fill(31, 19, 54, 21, '~');
  b.fill(34, 14, 36, 14, '=');
  b.fill(41, 14, 43, 14, '=');
  b.fill(48, 14, 50, 14, '=');
  // Rive
  b.fill(55, 12, 64, 23, '#');
  // Fosse de la caisse + ascenseur à ventilo
  b.fill(65, 21, 72, 23, '#');
  b.vent(71, 72, 21, 13);
  // Corniche haute avec bouton, butée et porte
  b.fill(73, 10, 84, 23, '#');
  b.fill(73, 0, 98, 5, '#');
  b.fill(74, 9, 76, 9, 'a');
  b.set(77, 9, '#');
  b.fill(83, 6, 83, 9, 'A');
  // Arrivée en contrebas
  b.fill(85, 21, 98, 23, '#');
  b.fill(90, 21, 96, 21, 'E');
  const tiles = b.done();
  return {
    name: 'Le Marais Venteux', w: W, h: H, tiles, vents: b.vents, torches: [],
    theme: 'marsh',
    spawn: c(3, 20),
    exit: { x: 93.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(57, 11), c(66, 20)],
    beans: [c(14, 11), c(42, 13), c(60, 11), c(80, 9)],
    melons: [c(46, 8), c(65, 13), c(97, 15)],
    crates: [c(67, 20)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: false }],
    signs: [
      { ...c(5, 16), text: 'Ventilo : laisse-toi porter ↑' },
      { ...c(5, 17), text: 'puis file sur le côté →' },
      { ...c(37, 10), text: 'Saute de nénuphar en nénuphar' },
      { ...c(60, 8), text: 'La caisse doit monter là-haut…' },
      { ...c(60, 9), text: '…pousse-la sur le ventilo !' },
      { ...c(75, 7), text: 'Souffle la caisse sur le bouton !' },
      { ...c(93, 16), text: '🏁 Tous dans la boue !' },
    ],
  };
}

// ---------------------------------------------------------------- Niveau 3
export function buildLevel3() {
  const W = 110, H = 26, b = builder(W, H);
  b.fill(0, 0, W - 1, 1, '#');                 // plafond de la grotte
  // Départ + grand bloc à escalader avec la torche
  b.fill(0, 23, 15, 25, '#');
  b.set(13, 22, 'F');
  b.fill(16, 9, 45, 25, '#');
  // Couloir du haut : murs fissurés
  b.fill(16, 2, 45, 4, '#');
  b.fill(28, 5, 28, 8, 'X');
  b.fill(36, 5, 36, 8, 'X');
  b.fill(46, 2, 47, 8, '#');                    // fond du couloir
  b.fill(42, 9, 43, 10, 'X');                   // sol fissuré
  b.fill(42, 11, 60, 22, '.');                  // la grotte du bas
  b.fill(44, 9, 60, 10, '#');
  b.fill(48, 2, 60, 8, '#');
  b.fill(42, 23, 75, 25, '#');
  // Bouton lourd (2 cases) + butée + porte
  b.fill(61, 2, 75, 10, '#');
  b.set(66, 22, 'b'); b.set(67, 22, 'b');
  b.set(68, 22, '#');
  b.fill(72, 11, 72, 22, 'B');
  // Fosse à pics, propulsé par une torche
  b.fill(73, 2, 108, 12, '#');
  b.fill(73, 23, 108, 25, '#');
  b.set(76, 22, 'F');
  b.fill(79, 22, 91, 22, '^');
  b.fill(100, 23, 106, 23, 'E');
  const tiles = b.done();
  return {
    name: 'La Grotte aux Torches', w: W, h: H, tiles, vents: [], torches: torches(tiles),
    theme: 'cave',
    spawn: c(3, 22),
    exit: { x: 103.5 * T, y: 22 * T },
    checkpoints: [c(3, 22), c(18, 8), c(44, 22), c(74, 22), c(94, 22)],
    beans: [c(32, 8), c(40, 8), c(55, 22), c(74, 21)],
    melons: [c(24, 5), c(58, 12), c(85, 14)],
    crates: [c(50, 22), c(57, 22)],
    plates: [{ id: 'b', door: 'B', weight: 2, latch: true }],
    signs: [
      { ...c(7, 18), text: '🔥 Pète SUR la torche…' },
      { ...c(7, 19), text: '…= SUPER PROUT !' },
      { ...c(22, 6), text: 'Gros prout, fesses vers les murs fissurés' },
      { ...c(40, 6), text: 'Gros prout vers le haut ↑' },
      { ...c(40, 7), text: '= casse le sol fissuré' },
      { ...c(60, 17), text: 'Bouton lourd : poids 2' },
      { ...c(60, 18), text: '(2 caisses, 2 hippos…)' },
      { ...c(80, 16), text: 'Torche + prout vers la droite = turbo →' },
      { ...c(103, 18), text: '🏁 Tous dans la boue !' },
    ],
  };
}

// ---------------------------------------------------------------- Niveau 4
export function buildLevel4() {
  const W = 120, H = 26, b = builder(W, H);
  // Départ
  b.fill(0, 21, 12, 25, '#');
  // Lac de lave avec ventilos sur piliers
  b.fill(13, 23, 40, 25, '#');
  b.fill(13, 21, 40, 22, '~');
  for (const x of [18, 26, 34]) { b.fill(x, 21, x + 1, 22, '#'); b.vent(x, x + 1, 20, 7); }
  // Plateau : mur fissuré, caisse, bouton, porte
  b.fill(41, 18, 70, 25, '#');
  b.fill(41, 0, 62, 12, '#');
  b.fill(48, 13, 48, 17, 'X');
  b.set(54, 17, 'a');
  b.fill(55, 17, 57, 17, '#');
  b.fill(58, 13, 58, 16, 'A');
  // Grand mur, à grimper avec la torche
  b.set(69, 17, 'F');
  b.fill(71, 4, 80, 25, '#');
  // Descente au-dessus des pics
  b.fill(81, 23, 118, 25, '#');
  b.fill(84, 22, 96, 22, '^');
  // Bouton lourd + porte finale
  b.fill(97, 0, 118, 8, '#');
  b.set(104, 22, 'b'); b.set(105, 22, 'b');
  b.set(106, 22, '#');
  b.fill(110, 9, 110, 22, 'B');
  b.fill(112, 23, 117, 23, 'E');
  const tiles = b.done();
  return {
    name: 'Le Volcan Final', w: W, h: H, tiles, vents: b.vents, torches: torches(tiles),
    theme: 'volcano',
    spawn: c(3, 20),
    exit: { x: 114.5 * T, y: 22 * T },
    checkpoints: [c(3, 20), c(43, 17), c(64, 17), c(75, 3), c(99, 22)],
    beans: [c(18, 15), c(26, 15), c(34, 15), c(66, 17)],
    melons: [c(30, 9), c(78, 1), c(90, 15)],
    crates: [c(45, 17), c(100, 22)],
    plates: [
      { id: 'a', door: 'A', weight: 1, latch: false },
      { id: 'b', door: 'B', weight: 2, latch: true },
    ],
    signs: [
      { ...c(6, 16), text: '🌋 Finale ! Les ventilos te portent' },
      { ...c(6, 17), text: 'au-dessus de la lave' },
      { ...c(44, 14), text: 'Casse le mur, pousse la caisse' },
      { ...c(66, 13), text: '🔥 Torche = super prout ↑' },
      { ...c(88, 16), text: 'Saute par-dessus les pics !' },
      { ...c(102, 17), text: 'Poids 2 : caisse + hippo' },
      { ...c(114, 18), text: '🏁 Tous dans la boue !' },
    ],
  };
}

export const LEVELS = [buildLevel1, buildLevel2, buildLevel3, buildLevel4, buildRiver, buildIce, buildJungle, buildDam].map((f, i) => () => ({ ...f(), index: i }));
export const LEVEL_NAMES = ['1. La Grande Traversée', '2. Le Marais Venteux', '3. La Grotte aux Torches', '4. Le Volcan Final', '1. La Rivière Folle', '2. La Banquise ❄️', '3. La Jungle des Geysers 🌴', '4. Le Grand Barrage 🚧'];
export const RIVER_START = 4;
