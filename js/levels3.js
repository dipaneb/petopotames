// Niveaux 15 à 24 de L'Aventure : nouvelles mécaniques.
// Tuiles en plus : 'Y' mur renforcé (seule une explosion le casse)   'G' grille (seuls les mini-hippos passent)
// Objets en plus : goldBeans (haricot doré, un seul hippo l'a), chilis (prouts de feu), potions (mini/méga/normal),
// bears (ours qui dorment : pas de bruit !), caisses à ballon { balloon: true }
// Réglages de niveau : zones (lune / envers / eau), rise (lave qui monte), wind (vent qui tourne),
// noRegen (pas de recharge au sol), rope (hippos attachés)
import { T } from './level.js?v=11';
import { builder, c } from './lvlkit.js?v=11';
import { base, sign } from './levels2.js?v=11';

const pot = (x, y, kind) => ({ ...c(x, y), kind });
const bear = (x, y, range = 9) => ({ ...c(x, y), range: range * T });

// ---------------------------------------------------------------- 15. La Lune Molle
export function buildLevel15() {
  const b = builder(110, 28);
  b.fill(0, 25, 12, 27, '#');
  // Lac d'acide en gravité lunaire, avec un plafond
  b.zone('moon', 13, 4, 45, 24);
  b.fill(13, 0, 70, 3, '#');
  b.fill(13, 26, 45, 27, '~');
  b.fill(20, 21, 22, 22, '#');
  b.fill(29, 17, 31, 18, '#');
  b.fill(38, 20, 40, 21, '#');
  b.fill(46, 25, 70, 27, '#');
  b.fill(46, 4, 47, 18, '#');              // on sort de la lune par le bas
  // La falaise : seul le porteur du haricot doré monte… et ouvre la porte aux autres
  b.fill(71, 8, 85, 27, '#');
  b.fill(71, 22, 85, 24, '.');
  b.fill(72, 22, 72, 24, 'A');
  b.fill(78, 7, 79, 7, 'a');
  b.fill(86, 25, 108, 27, '#');
  b.zone('moon', 88, 4, 96, 24);
  b.fill(100, 25, 106, 25, 'E');
  return base(b, {
    name: 'La Lune Molle', theme: 'space', roof: true,
    spawn: c(3, 24), exit: { x: 103.5 * T, y: 24 * T },
    checkpoints: [c(3, 24), c(48, 24), c(88, 24)],
    beans: [c(21, 19), c(39, 18), c(60, 24), c(90, 24)],
    goldBeans: [c(55, 20)],
    melons: [c(30, 8), c(82, 4), c(92, 6)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: true }],
    signs: [
      sign(6, 19, '🌙 Gravité lunaire :'),
      sign(6, 20, 'un petit prout va TRÈS loin'),
      sign(55, 15, '✨ Haricot doré : jauge ×2'),
      sign(55, 16, 'mais un seul hippo peut l\'avoir !'),
      sign(64, 20, 'Monte sur la falaise →'),
      sign(64, 21, 'et ouvre la porte aux copains'),
      sign(103, 20, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 16. Le Monde à l'Envers
export function buildLevel16() {
  const b = builder(100, 24);
  b.fill(0, 21, 15, 23, '#');
  // Tunnel à l'envers : on marche au plafond au-dessus des pics
  b.fill(16, 0, 40, 3, '#');
  b.fill(16, 21, 40, 23, '#');
  b.fill(18, 20, 40, 20, '^');
  b.zone('flip', 16, 4, 40, 20);
  b.fill(26, 4, 28, 4, 'v');
  b.fill(41, 21, 60, 23, '#');
  // Le grand mur : on « tombe » vers le plafond pour passer par-dessus
  b.fill(50, 0, 78, 1, '#');
  b.fill(61, 6, 63, 23, '#');
  b.zone('flip', 55, 2, 60, 20);
  b.zone('flip', 61, 2, 75, 5);
  b.fill(68, 2, 69, 2, 'v');
  b.fill(64, 21, 98, 23, '#');
  b.fill(88, 21, 95, 21, 'E');
  return base(b, {
    name: 'Le Monde à l\'Envers', theme: 'lab',
    spawn: c(3, 20), exit: { x: 91.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(45, 20), c(80, 20)],
    beans: [c(10, 20), c(22, 4), c(33, 4), c(50, 20), c(72, 2)],
    melons: [c(33, 12), c(58, 10), c(85, 15)],
    signs: [
      sign(7, 15, '🙃 Zone rose = gravité à l\'envers'),
      sign(7, 16, 'On marche au plafond !'),
      sign(7, 17, '⚠️ Gare aux pics du plafond'),
      sign(46, 15, 'Passe par le plafond →'),
      sign(91, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 17. La Plongée
export function buildLevel17() {
  const b = builder(106, 30);
  b.fill(0, 12, 10, 29, '#');
  b.fill(11, 29, 90, 29, '#');
  b.zone('water', 11, 14, 43, 28);
  b.zone('water', 44, 19, 46, 28);
  b.zone('water', 47, 14, 90, 28);
  // Le rocher : il faut nager dessous (poche d'air au milieu)
  b.fill(30, 0, 60, 20, '#');
  b.fill(44, 14, 46, 20, '.');
  // Bouton au fond de l'eau, porte à la sortie
  b.fill(75, 28, 76, 28, 'a');
  b.fill(91, 13, 105, 29, '#');
  b.fill(91, 0, 105, 9, '#');
  b.fill(96, 10, 96, 12, 'A');
  b.fill(98, 13, 104, 13, 'E');
  return base(b, {
    name: 'La Plongée', theme: 'sea',
    spawn: c(3, 11), exit: { x: 101.5 * T, y: 12 * T },
    checkpoints: [c(3, 11), c(45, 16), c(93, 12)],
    beans: [c(20, 22), c(45, 17), c(70, 24), c(93, 12)],
    melons: [c(36, 26), c(55, 24), c(87, 27)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: true }],
    signs: [
      sign(5, 6, '🫧 Sous l\'eau, le joystick = nager'),
      sign(5, 7, 'Attention à l\'air ! (les bulles)'),
      sign(45, 9, 'Poche d\'air : respire !'),
      sign(75, 10, 'Le bouton est au fond (nage ↓)'),
      sign(101, 9, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 18. Les Potions Magiques
export function buildLevel18() {
  const b = builder(110, 30);
  b.fill(0, 21, 90, 22, '#');
  b.fill(0, 23, 62, 27, '#');
  b.fill(0, 28, 109, 29, '#');
  // Grille : seuls les mini-hippos passent
  b.fill(15, 0, 16, 20, '#');
  b.fill(15, 19, 16, 20, 'G');
  // Couloir bas : trop petit pour un méga
  b.fill(25, 0, 40, 19, '#');
  // Bouton lourd (poids 2) : un méga suffit
  b.fill(50, 20, 51, 20, 'b');
  b.fill(54, 0, 60, 13, '#');
  b.fill(56, 14, 56, 20, 'B');
  // Sol fissuré : le méga l'écrase en retombant
  b.fill(64, 21, 67, 22, 'X');
  b.fill(85, 0, 90, 22, '#');
  // Dans la grotte : nouvelle grille
  b.fill(80, 23, 81, 27, 'G');
  b.fill(99, 28, 106, 28, 'E');
  return base(b, {
    name: 'Les Potions Magiques', theme: 'lab',
    spawn: c(3, 20), exit: { x: 102.5 * T, y: 27 * T },
    checkpoints: [c(3, 20), c(21, 20), c(46, 20), c(72, 20), c(84, 27)],
    potions: [pot(8, 20, 'mini'), pot(20, 20, 'n'), pot(45, 20, 'mega'), pot(75, 27, 'mini'), pot(88, 27, 'n'), pot(70, 20, 'mega')],
    beans: [c(30, 20), c(60, 20), c(77, 25), c(95, 27)],
    melons: [c(8, 12), c(72, 10), c(100, 18)],
    plates: [{ id: 'b', door: 'B', weight: 2, latch: true }],
    signs: [
      sign(7, 15, '🧪 Potion bleue = MINI'),
      sign(7, 16, 'Les minis passent les grilles'),
      sign(20, 15, '🧪 Verte = taille normale'),
      sign(45, 15, '🧪 Rouge = MÉGA (poids 2 !)'),
      sign(68, 15, 'Méga : saute et écrase'),
      sign(68, 16, 'le sol fissuré !'),
      sign(102, 22, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 19. Boum !
export function buildLevel19() {
  const b = builder(110, 30);
  b.fill(0, 0, 109, 1, '#');
  b.fill(0, 21, 109, 21, '#');
  b.fill(0, 22, 59, 29, '#');
  // Torche + mur renforcé : un gros prout près de la torche = BOUM
  b.set(12, 20, 'F');
  b.fill(15, 2, 16, 20, 'Y');
  // Sans torche : un nuage de gaz + un prout de feu (piment)
  b.fill(40, 2, 41, 20, 'Y');
  // Le sol renforcé, à faire sauter pour descendre
  b.set(57, 20, 'F');
  b.fill(60, 21, 63, 21, 'Y');
  b.fill(70, 2, 72, 21, '#');
  b.fill(60, 28, 109, 29, '#');
  b.fill(100, 28, 106, 28, 'E');
  return base(b, {
    name: 'Boum !', theme: 'cave',
    spawn: c(3, 20), exit: { x: 103.5 * T, y: 27 * T },
    checkpoints: [c(3, 20), c(20, 20), c(45, 20), c(66, 27)],
    chilis: [c(36, 20)],
    beans: [c(25, 20), c(50, 20), c(80, 27)],
    melons: [c(8, 8), c(30, 6), c(90, 24)],
    signs: [
      sign(6, 15, '💨 Un GROS prout laisse un nuage de gaz…'),
      sign(6, 16, '…et le gaz, ça brûle ! 🔥'),
      sign(6, 17, 'Gros prout près de la torche = BOUM'),
      sign(28, 14, 'Pas de torche ? Fais un nuage,'),
      sign(28, 15, 'puis mange le piment 🌶️'),
      sign(28, 16, 'et pète du feu dedans !'),
      sign(52, 14, '💥 Mur gris : seul un BOUM le casse'),
      sign(103, 22, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 20. Les Ballons
export function buildLevel20() {
  const b = builder(100, 30);
  b.fill(0, 27, 14, 29, '#');
  // Mur trop haut : il faut retenir son prout pour gonfler
  b.fill(15, 12, 18, 29, '#');
  b.fill(19, 27, 98, 29, '#');
  // La caisse à ballon : souffle dessus pour gonfler, elle monte !
  b.fill(36, 0, 62, 8, '#');
  b.fill(44, 17, 60, 26, '#');
  b.fill(59, 16, 60, 16, 'a');
  b.fill(61, 9, 62, 26, '#');
  b.fill(61, 13, 62, 16, 'A');
  b.fill(88, 27, 95, 27, 'E');
  return base(b, {
    name: 'Les Ballons', theme: 'meadow', roof: true,
    spawn: c(3, 26), exit: { x: 91.5 * T, y: 26 * T },
    checkpoints: [c(3, 26), c(21, 26), c(47, 16), c(66, 26)],
    beans: [c(10, 26), c(30, 26), c(52, 16), c(75, 26)],
    crates: [{ ...c(40, 26), balloon: true }],
    melons: [c(16, 3), c(40, 12), c(80, 12)],
    plates: [{ id: 'a', door: 'A', weight: 1, latch: true }],
    signs: [
      sign(7, 18, '🎈 RETIENS ton prout (maintiens)'),
      sign(7, 19, 'tu gonfles et tu t\'envoles…'),
      sign(7, 20, '…mais lâche avant d\'exploser !'),
      sign(28, 20, 'Souffle sur le ballon de la caisse'),
      sign(28, 21, 'pour la faire monter ↑'),
      sign(52, 12, 'Pose la caisse sur le bouton'),
      sign(91, 22, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 21. Chut ! L'Ours Dort
export function buildLevel21() {
  const b = builder(120, 24);
  b.fill(0, 21, 45, 23, '#');
  b.fill(24, 20, 25, 20, '#');
  b.fill(35, 20, 36, 20, '#');
  // Ventilo (silencieux) au-dessus de l'acide
  b.vent(44, 45, 21, 11);
  b.fill(46, 21, 58, 22, '~');
  b.fill(46, 23, 58, 23, '#');
  b.fill(46, 12, 58, 12, '=');
  b.fill(59, 21, 79, 23, '#');
  // Mur fissuré loin de l'ours (casser, ça fait du bruit !)
  b.fill(70, 0, 79, 16, '#');
  b.fill(76, 17, 76, 20, 'X');
  // Plateforme mobile (silencieuse)
  b.fill(80, 21, 95, 22, '~');
  b.fill(80, 23, 95, 23, '#');
  b.mover(80, 21, 92, 21, 4, 7);
  b.fill(96, 21, 118, 23, '#');
  b.set(104, 21, 'M');
  b.fill(110, 21, 116, 21, 'E');
  return base(b, {
    name: 'Chut ! L\'Ours Dort', theme: 'night',
    spawn: c(3, 20), exit: { x: 113.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(42, 20), c(60, 20), c(97, 20)],
    bears: [bear(30, 20), bear(66, 20, 12), bear(100, 20)],
    beans: [c(15, 20), c(43, 20), c(62, 20), c(98, 20)],
    melons: [c(30, 10), c(52, 10), c(88, 14)],
    signs: [
      sign(8, 14, '🐻 Chut ! Les ours dorment'),
      sign(8, 15, 'Les prouts font du bruit…'),
      sign(8, 16, 'Marcher, c\'est silencieux'),
      sign(8, 17, 'Petit prout loin de l\'ours = ok'),
      sign(52, 8, 'Le ventilo ne fait pas de bruit'),
      sign(113, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 22. La Tempête
export function buildLevel22() {
  const b = builder(130, 26);
  b.fill(0, 22, 10, 25, '#');
  b.fill(11, 24, 104, 25, '~');
  const isl = [[16, 19, 21], [26, 29, 20], [36, 39, 18], [46, 49, 20], [56, 59, 19], [66, 69, 21], [76, 79, 19], [86, 89, 18], [96, 99, 20]];
  for (const [x0, x1, top] of isl) b.fill(x0, top, x1, 25, '#');
  b.fill(105, 20, 128, 25, '#');
  b.fill(118, 20, 125, 20, 'E');
  return base(b, {
    name: 'La Tempête', theme: 'storm',
    wind: { period: 8, force: 700 }, noRegen: true,
    spawn: c(3, 21), exit: { x: 121.5 * T, y: 19 * T },
    checkpoints: [c(3, 21), c(37, 17), c(67, 20), c(97, 19), c(107, 19)],
    beans: [c(5, 21), ...isl.map(([x0, x1, top]) => c((x0 + x1) / 2 | 0, top - 1))],
    goldBeans: [c(47, 14)],
    melons: [c(31, 12), c(61, 10), c(92, 9)],
    signs: [
      sign(6, 15, '🌬️ Le vent tourne toutes les 8 s'),
      sign(6, 16, '⛽ Pas de recharge au sol !'),
      sign(6, 17, 'Seuls les haricots remplissent'),
      sign(47, 11, '✨ Haricot doré = réserve ×2'),
      sign(121, 16, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 23. Les Inséparables
export function buildLevel23() {
  const b = builder(110, 26);
  b.fill(0, 22, 12, 25, '#');
  b.fill(13, 24, 22, 25, '~');
  b.fill(23, 22, 35, 25, '#');
  b.fill(36, 16, 40, 25, '#');
  b.fill(41, 22, 60, 25, '#');
  b.fill(50, 21, 51, 21, 'b');
  b.set(52, 21, '#');
  b.fill(55, 0, 62, 14, '#');
  b.fill(58, 15, 58, 21, 'B');
  b.fill(61, 24, 90, 25, '~');
  b.fill(66, 21, 67, 25, '#');
  b.fill(74, 19, 75, 25, '#');
  b.fill(82, 21, 83, 25, '#');
  b.fill(91, 22, 108, 25, '#');
  b.fill(98, 22, 105, 22, 'E');
  return base(b, {
    name: 'Les Inséparables', theme: 'meadow', rope: true,
    spawn: c(3, 21), exit: { x: 101.5 * T, y: 21 * T },
    checkpoints: [c(3, 21), c(26, 21), c(44, 21), c(92, 21)],
    beans: [c(10, 21), c(30, 21), c(38, 15), c(66, 20), c(74, 18), c(82, 20)],
    melons: [c(18, 14), c(48, 12), c(78, 10)],
    crates: [c(44, 21)],
    plates: [{ id: 'b', door: 'B', weight: 2, latch: true }],
    signs: [
      sign(6, 15, '🔗 Vous êtes attachés !'),
      sign(6, 16, 'Celui qui est au sol retient les autres'),
      sign(47, 17, 'Poids 2 : caisse + hippo'),
      sign(101, 18, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 24. La Lave qui Monte
export function buildLevel24() {
  const H = 90, b = builder(40, H);
  b.fill(0, 0, 39, 2, '#');
  b.fill(1, 87, 38, 89, '#');
  const beans = [], cps = [c(5, 86)];
  // Plateformes étroites (6 cases) qui zigzaguent : gauche, milieu, droite, milieu…
  const spots = [[3, 8], [17, 22], [31, 36], [17, 22]];
  for (let y = 83, i = 0; y >= 11; y -= 4, i++) {
    const [x0, x1] = spots[i % 4];
    const solid = y === 63 || y === 43 || y === 23;
    b.fill(x0, y, x1, y, solid ? '#' : '=');
    if (solid) cps.push(c(x0 + 2, y - 1));
    if (i % 3 === 1) beans.push(c(x0 + 3, y - 1));
  }
  b.set(4, 51, 'M');                   // champignon : grand saut
  // Arrivée tout en haut
  b.fill(8, 7, 31, 8, '#');
  b.fill(12, 7, 27, 7, 'E');
  return base(b, {
    name: 'La Lave qui Monte', theme: 'volcano',
    rise: { y: H * T + 80, speed: 62, pause: 3, top: 9 * T },
    spawn: c(5, 86), exit: { x: 19.5 * T, y: 6 * T },
    checkpoints: cps,
    beans,
    goldBeans: [c(30, 70)],
    melons: [c(2, 60), c(37, 30), c(20, 14)],
    signs: [
      sign(14, 84, '🌋 La lave monte ! GRIMPE !'),
      sign(14, 85, 'Si tu tombes, tu reviens sur un copain'),
      sign(14, 86, '🚩 Chaque drapeau met la lave en pause'),
      sign(20, 4, '🏁 Tous dans la boue !'),
    ],
  });
}
