// Niveaux 5 à 14 de L'Aventure.
// Tuiles en plus : 'M' champignon (rebond)   'I' glace (ça glisse)
// Plateformes mobiles : b.mover(...)
import { T } from './level.js?v=11';
import { builder, c, torches, beetle, wasp, cannon } from './lvlkit.js?v=11';

export const base = (b, o) => {
  const tiles = b.done();
  return { vents: b.vents, movers: b.movers, zones: b.zones, torches: torches(tiles), crates: [], plates: [], beans: [], melons: [], signs: [], ...o, tiles, w: b.g[0].length, h: b.g.length };
};
export const sign = (x, y, text) => ({ ...c(x, y), text });

// ---------------------------------------------------------------- 5. Les Champignons Sauteurs
export function buildLevel5() {
  const b = builder(110, 24);
  b.fill(0, 21, 25, 23, '#');
  b.set(9, 21, 'M');                       // premier champignon dans le sol
  b.fill(12, 13, 21, 13, '#');             // corniche
  b.fill(26, 10, 30, 23, '#');             // grand mur
  // Lac d'acide et piliers à champignons
  b.fill(31, 22, 56, 23, '#');
  b.fill(31, 20, 56, 21, '~');
  for (const x of [35, 41, 47, 53]) { b.fill(x, 16, x + 1, 21, '#'); b.fill(x, 15, x + 1, 15, 'M'); }
  b.fill(57, 18, 64, 23, '#');
  b.set(62, 18, 'M');
  b.fill(65, 6, 67, 23, '#');              // la falaise
  // Plaine finale : champignons à melons et nénuphar
  b.fill(68, 21, 108, 23, '#');
  b.set(80, 21, 'M');
  b.set(89, 21, 'M');
  b.fill(86, 13, 92, 13, '=');
  b.fill(99, 21, 105, 21, 'E');
  return base(b, {
    name: 'Les Champignons Sauteurs', theme: 'meadow',
    spawn: c(3, 20), exit: { x: 102.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(28, 9), c(59, 17), c(70, 20)],
    beans: [c(17, 12), c(44, 9), c(60, 17), c(75, 20)],
    melons: [c(23, 6), c(80, 9), c(89, 11)],
    enemies: [beetle(71, 79, 21, 90), beetle(90, 98, 21, 120)],
    signs: [
      sign(5, 16, '🍄 Champignon = BOING !'),
      sign(5, 17, 'Maintiens ↓ pour ne pas rebondir'),
      sign(16, 10, 'Du haut de la corniche, prout ↑ !'),
      sign(44, 12, 'De champignon en champignon →'),
      sign(61, 13, 'BOING + gros prout ↑'),
      sign(72, 15, '🪲 Bousier ! Le toucher = Aïe'),
      sign(72, 16, 'Saute-lui DESSUS (ou pète-lui dessus)'),
      sign(102, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 6. La Banquise Glissante
export function buildLevel6() {
  const b = builder(120, 24);
  b.fill(0, 21, 10, 23, '#');
  b.fill(11, 21, 33, 23, 'I');
  b.fill(34, 21, 40, 23, '~');             // eau glacée
  b.fill(41, 21, 64, 23, 'I');
  b.fill(52, 20, 54, 20, '^');             // pics sur la glace
  // La caisse qui glisse jusqu'au bouton
  b.fill(65, 21, 83, 23, 'I');
  b.fill(76, 20, 77, 20, 'a');
  b.set(78, 20, '#');
  b.fill(81, 0, 96, 13, '#');              // plafond : on ne passe que par la porte
  b.fill(84, 14, 84, 20, 'A');
  b.fill(84, 21, 92, 23, '#');
  b.fill(93, 21, 99, 23, '~');
  b.fill(100, 21, 118, 23, '#');
  b.set(102, 21, 'M');
  b.fill(108, 21, 114, 21, 'E');
  return base(b, {
    name: 'La Banquise Glissante', theme: 'ice',
    spawn: c(3, 20), exit: { x: 111.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(43, 20), c(66, 20), c(88, 20)],
    beans: [c(25, 19), c(48, 19), c(70, 19), c(90, 19)],
    melons: [c(37, 15), c(53, 15), c(102, 11)],
    crates: [c(68, 20)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: true }],
    signs: [
      sign(6, 15, '🧊 La glace, ça glisse !'),
      sign(6, 16, 'Pète en arrière pour freiner'),
      sign(53, 17, 'Attention aux pics !'),
      sign(72, 16, 'Pousse la caisse : elle glisse'),
      sign(72, 17, 'jusqu\'au bouton'),
      sign(111, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 7. Le Chantier Mobile
export function buildLevel7() {
  const b = builder(110, 24);
  b.fill(0, 21, 10, 23, '#');
  b.fill(11, 22, 95, 23, '~');
  b.mover(11, 19, 20, 19, 4, 6);
  b.fill(26, 18, 29, 23, '#');
  b.mover(31, 19, 31, 10, 3, 7);
  b.fill(36, 10, 40, 23, '#');
  b.mover(42, 12, 53, 12, 4, 6, 0.5);
  b.fill(59, 14, 61, 23, '#');
  b.mover(63, 14, 74, 18, 4, 7);
  b.fill(80, 18, 83, 23, '#');
  b.mover(85, 18, 91, 18, 3, 4);
  b.fill(96, 21, 108, 23, '#');
  b.fill(101, 21, 106, 21, 'E');
  return base(b, {
    name: 'Le Chantier Mobile', theme: 'forest',
    spawn: c(3, 20), exit: { x: 103.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(27, 17), c(38, 9), c(60, 13), c(81, 17), c(98, 20)],
    beans: [c(28, 17), c(39, 9), c(60, 13), c(82, 17)],
    melons: [c(33, 6), c(48, 8), c(68, 11)],
    signs: [
      sign(5, 16, '🚧 Plateformes mobiles !'),
      sign(5, 17, 'Attends le bon moment'),
      sign(38, 6, 'Sur les plateformes, le gaz remonte'),
      sign(103, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 8. La Tour des Ventilos
export function buildLevel8() {
  const W = 44, H = 56, b = builder(W, H);
  b.fill(0, 0, W - 1, 1, '#');
  b.fill(0, 53, W - 1, 55, '#');
  b.vent(12, 13, 53, 14);                  // ventilo du bas
  b.fill(14, 41, 25, 42, '#');             // 1er palier
  b.fill(27, 37, 30, 37, '=');
  b.fill(32, 33, 35, 33, '=');
  b.fill(37, 33, 42, 34, '#');
  b.vent(38, 39, 33, 13);                  // 2e ventilo
  b.fill(24, 21, 35, 22, '#');             // 2e palier, avec pics et torche
  b.fill(30, 20, 32, 20, '^');
  b.set(26, 20, 'F');
  b.fill(2, 11, 20, 12, '#');              // sommet
  b.fill(3, 11, 8, 11, 'E');
  b.fill(2, 30, 6, 30, '=');               // détour du melon
  b.fill(8, 34, 11, 34, '=');
  return base(b, {
    name: 'La Tour des Ventilos', theme: 'marsh',
    spawn: c(4, 52), exit: { x: 5.5 * T, y: 10 * T },
    checkpoints: [c(4, 52), c(18, 40), c(40, 32), c(28, 20), c(14, 10)],
    beans: [c(20, 40), c(28, 36), c(34, 20), c(9, 33)],
    goldBeans: [c(26, 19)],
    melons: [c(41, 26), c(4, 29), c(17, 6)],
    signs: [
      sign(6, 47, '💨 Monte, monte, monte !'),
      sign(19, 37, 'Les planches se traversent par-dessous'),
      sign(29, 15, '✨ Haricot doré : jauge ×2 !'),
      sign(29, 16, '(un seul hippo peut l\'avoir)'),
      sign(29, 17, '🔥 Torche : super prout ↖'),
      sign(6, 8, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 9. La Mine aux Caisses
export function buildLevel9() {
  const b = builder(110, 24);
  b.fill(0, 0, 109, 1, '#');
  b.fill(0, 21, 60, 23, '#');
  // 1. Deux caisses, un bouton lourd (poids 2)
  b.fill(20, 20, 21, 20, 'b');
  b.set(22, 20, '#');
  b.fill(25, 2, 30, 12, '#');
  b.fill(27, 13, 27, 20, 'B');
  // 2. L'étagère : pousser la caisse dans le vide, sur le bouton
  b.fill(36, 15, 43, 16, '#');
  b.fill(46, 20, 48, 20, 'a');
  b.set(49, 20, '#');
  b.fill(50, 2, 52, 13, '#');
  b.fill(51, 14, 51, 20, 'A');
  // 3. Plafond bas
  b.fill(53, 2, 70, 15, '#');
  b.fill(61, 18, 77, 20, '#');
  b.fill(71, 2, 108, 10, '#');
  b.fill(71, 21, 77, 23, '#');
  b.fill(78, 21, 108, 23, '#');
  b.fill(80, 20, 84, 20, '^');
  b.fill(90, 11, 90, 20, 'X');
  b.fill(96, 21, 103, 21, 'E');
  return base(b, {
    name: 'La Mine aux Caisses', theme: 'cave',
    spawn: c(3, 20), exit: { x: 99.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(32, 20), c(55, 20), c(74, 17), c(92, 20)],
    beans: [c(14, 20), c(39, 14), c(58, 20), c(75, 17)],
    melons: [c(24, 14), c(37, 11), c(87, 14)],
    crates: [c(8, 20), c(13, 20), c(39, 14)],
    plates: [{ id: 'b', door: 'B', weight: 2, latch: true }, { id: 'a', door: 'A', weight: 1, latch: true }],
    signs: [
      sign(10, 15, '📦 Bouton lourd : il faut 2 caisses'),
      sign(40, 10, 'Pousse la caisse dans le vide,'),
      sign(40, 11, 'pile sur le bouton !'),
      sign(57, 17, 'Plafond bas : petit prout !'),
      sign(85, 16, 'Gros prout, fesses vers le mur'),
      sign(99, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 10. Le Labyrinthe Fissuré
// On descend étage par étage en cassant les sols et les murs fissurés.
export function buildLevel10() {
  const b = builder(90, 30);
  b.fill(0, 0, 89, 1, '#');
  b.fill(0, 25, 89, 29, '#');
  // Étage 1
  b.fill(1, 8, 88, 8, '#');
  b.fill(14, 2, 14, 7, 'X');
  b.fill(26, 8, 27, 8, 'X');
  b.fill(40, 7, 46, 7, '^');
  b.fill(55, 2, 55, 7, '#');
  // Étage 2
  b.fill(1, 16, 88, 16, '#');
  b.fill(10, 9, 10, 15, 'X');
  b.fill(40, 9, 40, 15, 'X');
  b.fill(45, 15, 48, 15, '^');
  b.fill(56, 16, 57, 16, 'X');
  b.fill(70, 9, 70, 15, '#');
  // Étage 3
  b.fill(20, 17, 20, 24, '#');
  b.fill(65, 17, 65, 24, 'X');
  b.set(70, 24, 'F');
  b.fill(74, 20, 78, 24, '#');
  b.fill(82, 24, 87, 24, 'E');
  return base(b, {
    name: 'Le Labyrinthe Fissuré', theme: 'night',
    spawn: c(3, 7), exit: { x: 84.5 * T, y: 23 * T },
    checkpoints: [c(3, 7), c(28, 15), c(57, 23), c(72, 23)],
    beans: [c(20, 7), c(33, 15), c(52, 15), c(60, 23), c(72, 23)],
    chilis: [c(7, 7)],
    melons: [c(50, 4), c(5, 12), c(30, 21)],
    signs: [
      sign(7, 4, '🧱 Mur fissuré : GROS prout, fesses vers le mur'),
      sign(22, 4, 'Sol fissuré : gros prout ↑ dessus'),
      sign(33, 12, 'Encore un mur…'),
      sign(52, 12, '…et encore un sol !'),
      sign(70, 20, '🔥 Torche : par-dessus le rocher'),
      sign(84, 21, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 11. Le Pont des Copains
export function buildLevel11() {
  const b = builder(120, 24);
  b.fill(0, 21, 119, 23, '#');
  // Porte A : un bouton de chaque côté (un copain tient la porte, ou une caisse)
  b.set(10, 20, 'a');
  b.set(11, 20, '#');
  b.fill(16, 0, 20, 12, '#');
  b.fill(18, 13, 18, 20, 'A');
  b.set(23, 20, 'c');
  // Planches au-dessus de l'acide
  b.fill(28, 21, 60, 22, '~');
  b.fill(30, 16, 34, 16, '=');
  b.fill(40, 14, 44, 14, '=');
  b.fill(50, 16, 54, 16, '=');
  // Bouton TRÈS lourd (poids 3)
  b.fill(70, 20, 72, 20, 'b');
  b.set(73, 20, '#');
  b.fill(78, 0, 82, 12, '#');
  b.fill(80, 13, 80, 20, 'B');
  b.vent(86, 87, 21, 9);
  b.fill(88, 12, 96, 12, '#');
  b.fill(97, 2, 99, 17, '#');
  b.fill(104, 21, 112, 21, 'E');
  return base(b, {
    name: 'Le Pont des Copains', theme: 'meadow',
    spawn: c(3, 20), exit: { x: 108.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(25, 20), c(63, 20), c(84, 20)],
    beans: [c(32, 15), c(42, 13), c(52, 15), c(76, 20)],
    melons: [c(42, 9), c(92, 9), c(117, 15)],
    crates: [c(6, 20), c(64, 20), c(66, 20)],
    plates: [
      { id: 'a', door: 'A', weight: 1, latch: false },
      { id: 'c', door: 'A', weight: 1, latch: false },
      { id: 'b', door: 'B', weight: 3, latch: true },
    ],
    signs: [
      sign(6, 15, '🤝 Un copain (ou une caisse)'),
      sign(6, 16, 'sur le bouton, et ça passe !'),
      sign(44, 10, 'De planche en planche'),
      sign(71, 15, 'Bouton TRÈS lourd : poids 3'),
      sign(71, 16, '(caisses + hippos)'),
      sign(108, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 12. La Forêt des Pics
export function buildLevel12() {
  const b = builder(120, 24);
  b.fill(0, 0, 119, 2, '#');
  b.fill(0, 21, 12, 23, '#');
  b.fill(13, 22, 104, 23, '#');
  b.fill(13, 21, 104, 21, '^');
  for (const [x, top] of [[18, 17], [26, 15], [34, 18], [43, 14], [52, 17], [60, 13], [70, 16], [79, 12], [88, 15], [97, 17]]) {
    b.fill(x, top, x + 1, 20, '#');
  }
  b.fill(52, 17, 53, 17, 'K');             // tronc caoutchouc : impossible de s'y poser
  b.fill(38, 3, 48, 6, '#');
  b.fill(38, 7, 48, 7, 'v');               // pics au plafond
  b.fill(65, 3, 75, 5, '#');
  b.fill(65, 6, 75, 6, 'v');
  b.fill(105, 21, 119, 23, '#');
  b.fill(110, 21, 116, 21, 'E');
  return base(b, {
    name: 'La Forêt des Pics', theme: 'forest',
    spawn: c(3, 20), exit: { x: 113.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(43, 13), c(79, 11), c(107, 20)],
    beans: [c(22, 13), c(30, 12), c(39, 11), c(48, 11), c(56, 12), c(65, 10), c(75, 11), c(84, 10), c(93, 12), c(101, 14)],
    melons: [c(43, 9), c(70, 9), c(97, 11)],
    enemies: [wasp(30, 12, 0, 2, 3), wasp(65, 11, 0, 2, 3.4, 1), wasp(92, 11, 0, 2.2, 2.8, 2)],
    signs: [
      sign(6, 16, '🌲 Saute de tronc en tronc'),
      sign(22, 8, '🐝 Guêpe : attends qu\'elle s\'écarte'),
      sign(22, 9, 'ou pète-lui dessus pour l\'assommer'),
      sign(48, 10, '🟣 Caoutchouc : BOING, pas d\'escale !'),
      sign(6, 17, 'Les haricots en l\'air = re-gaz !'),
      sign(113, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 13. Les Glaçons Volants
export function buildLevel13() {
  const b = builder(110, 26);
  b.fill(0, 22, 12, 25, 'I');
  b.fill(13, 24, 100, 25, '~');
  b.mover(14, 20, 24, 20, 4, 5);
  b.fill(29, 18, 32, 25, 'I');
  b.set(31, 18, 'M');
  b.fill(36, 11, 41, 12, 'I');
  b.mover(43, 11, 43, 19, 3, 6);
  b.fill(48, 19, 53, 25, 'I');
  b.set(52, 19, 'M');
  b.mover(55, 9, 66, 9, 4, 6, 0.5);
  b.fill(70, 12, 74, 25, 'I');
  b.mover(77, 13, 88, 17, 4, 6);
  b.fill(92, 20, 94, 25, 'I');
  b.fill(101, 22, 109, 25, '#');
  b.fill(95, 24, 100, 25, '~');
  b.fill(103, 22, 108, 22, 'E');
  return base(b, {
    name: 'Les Glaçons Volants', theme: 'ice',
    spawn: c(3, 21), exit: { x: 105.5 * T, y: 21 * T },
    checkpoints: [c(3, 21), c(30, 17), c(38, 10), c(50, 18), c(72, 11), c(93, 19)],
    beans: [c(30, 16), c(39, 9), c(49, 17), c(72, 10), c(93, 18)],
    melons: [c(31, 6), c(52, 8), c(83, 8)],
    signs: [
      sign(6, 17, '❄️ Glace + plateformes mobiles…'),
      sign(6, 18, 'Bon courage !'),
      sign(105, 18, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 14. Le Grand Final du Prout
export function buildLevel14() {
  const b = builder(150, 26);
  b.fill(0, 23, 14, 25, '#');
  // Lave + piliers à champignons
  b.fill(15, 24, 44, 25, '#');
  b.fill(15, 22, 44, 23, '~');
  for (const x of [20, 28, 36]) { b.fill(x, 20, x + 1, 23, '#'); b.fill(x, 19, x + 1, 19, 'M'); }
  // Plateau : mur fissuré, caisse, bouton, porte
  b.fill(45, 16, 60, 25, '#');
  b.fill(45, 0, 60, 8, '#');
  b.fill(50, 9, 50, 15, 'X');
  b.set(56, 15, 'a');
  b.set(57, 15, '#');
  b.fill(59, 9, 59, 15, 'A');
  // Ventilos au-dessus de la lave
  b.fill(61, 24, 84, 25, '#');
  b.fill(61, 22, 84, 23, '~');
  b.fill(66, 21, 67, 23, '#'); b.vent(66, 67, 20, 8);
  b.fill(75, 21, 76, 23, '#'); b.vent(75, 76, 20, 8);
  // Plateformes mobiles
  b.fill(85, 14, 88, 25, '#');
  b.fill(89, 24, 107, 25, '#');
  b.fill(89, 22, 107, 23, '~');
  b.mover(90, 14, 99, 14, 4, 5);
  b.mover(103, 16, 103, 8, 3, 5);
  // Torche et grand saut au-dessus des pics
  b.fill(108, 8, 116, 25, '#');
  b.set(115, 7, 'F');
  b.fill(117, 24, 136, 25, '#');
  b.fill(117, 23, 136, 23, '^');
  b.fill(137, 20, 148, 25, '#');
  b.fill(140, 20, 146, 20, 'E');
  return base(b, {
    name: 'Le Grand Final du Prout', theme: 'volcano',
    spawn: c(3, 22), exit: { x: 143.5 * T, y: 19 * T },
    checkpoints: [c(3, 22), c(47, 15), c(62, 15), c(86, 13), c(110, 7), c(138, 19)],
    beans: [c(24, 15), c(32, 15), c(53, 15), c(66, 13), c(75, 13), c(87, 13), c(112, 7), c(126, 15)],
    chilis: [c(12, 22)],
    melons: [c(28, 8), c(71, 11), c(105, 4)],
    crates: [c(47, 15)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: true }],
    cannons: [cannon(136, 18, -1, 0, 2.6)],
    signs: [
      sign(6, 18, '🏆 Le Grand Final !'),
      sign(6, 19, 'Tout ce que tu as appris…'),
      sign(46, 12, 'Casse, pousse, appuie'),
      sign(72, 15, '💨 Ventilos au-dessus de la lave'),
      sign(97, 10, '🚧 Plateformes mobiles'),
      sign(112, 4, '🔥 Torche : le grand saut →'),
      sign(112, 3, '💣 Gare au canon : pète sur le boulet !'),
      sign(143, 16, '🏁 Tous dans la boue !'),
    ],
  });
}
