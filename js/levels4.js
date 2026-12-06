// Niveaux 25 à 28 de L'Aventure : ennemis et mécaniques « jeu de plateforme ».
// Tuiles en plus : 'K' pics caoutchouc (repoussent sans tuer)   'Q' bloc qui s'effondre
//                  'R' / 'U' blocs rouges / bleus (un seul des deux est solide à la fois, réglage blink)
// Objets en plus : enemies (bousiers qui patrouillent, guêpes qui volent), cannons (canons à boulets),
// rings (anneaux turbo), chase (la grosse boule qui roule derrière l'équipe)
import { T } from './level.js?v=11';
import { builder, c, beetle, wasp, cannon } from './lvlkit.js?v=11';
import { base, sign } from './levels2.js?v=11';

// ---------------------------------------------------------------- 25. Les Bousiers
export function buildLevel25() {
  const b = builder(124, 24);
  b.fill(0, 21, 22, 23, '#');
  b.fill(23, 22, 28, 23, '~');
  b.fill(29, 21, 40, 23, '#');
  // Piliers étroits au-dessus des pics, une guêpe garde chaque saut
  b.fill(41, 22, 62, 23, '#'); b.fill(41, 21, 62, 21, '^');
  for (const x of [46, 52, 58]) b.fill(x, 18, x + 1, 21, '#');
  b.fill(63, 21, 92, 23, '#');
  // Couloir bas de plafond : les guêpes montent et descendent
  b.fill(66, 0, 88, 15, '#'); b.fill(68, 16, 86, 16, 'v');
  b.fill(70, 20, 70, 20, '#'); b.fill(78, 20, 78, 20, '#');
  // Fosse et plateau final gardé par trois bousiers
  b.fill(93, 22, 97, 23, '~');
  b.fill(98, 21, 122, 23, '#');
  b.fill(113, 21, 119, 21, 'E');
  return base(b, {
    name: 'Les Bousiers', theme: 'forest',
    spawn: c(3, 20), exit: { x: 116.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(31, 20), c(64, 20), c(99, 20)],
    beans: [c(20, 20), c(39, 20), c(52, 16), c(90, 20)],
    melons: [c(25, 14), c(55, 12), c(77, 19)],
    enemies: [
      beetle(10, 19, 21), beetle(31, 39, 21, 110),
      wasp(49, 17, 0, 2.2, 3), wasp(55, 16, 0, 2.5, 3.4, 1.5),
      wasp(74, 18, 0, 1.6, 2.6), wasp(81, 18, 0, 1.6, 2.6, 1.6), wasp(86, 18, 0, 1.6, 2.2, 3),
      beetle(100, 111, 21, 90), beetle(103, 111, 21, 130), beetle(106, 111, 21, 60),
    ],
    signs: [
      sign(7, 15, '🪲 Un bousier ! Le toucher = Aïe'),
      sign(7, 16, 'Saute-lui DESSUS pour l\'écraser'),
      sign(7, 17, 'ou pète-lui dessus pour l\'assommer 💫'),
      sign(44, 15, '🐝 Guêpes : attends le bon moment !'),
      sign(116, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 26. Le Rythme
export function buildLevel26() {
  const b = builder(130, 24);
  b.fill(0, 21, 10, 23, '#');
  // Pont rouge / bleu au-dessus des pics : ils s'échangent toutes les 2 s
  b.fill(11, 23, 40, 23, '#'); b.fill(11, 22, 40, 22, '^');
  b.fill(13, 19, 16, 19, 'R'); b.fill(19, 19, 22, 19, 'U'); b.fill(25, 19, 28, 19, 'R'); b.fill(31, 19, 34, 19, 'U');
  b.fill(37, 19, 40, 23, '#');
  b.fill(41, 21, 50, 23, '#');
  // Le tunnel caoutchouc : plafond qui renvoie vers les pics, saut bien rasant
  b.fill(51, 23, 72, 23, '#'); b.fill(51, 22, 72, 22, '^');
  b.fill(51, 0, 72, 15, '#'); b.fill(51, 16, 72, 16, 'K');
  b.fill(57, 21, 58, 22, '#'); b.fill(65, 21, 66, 22, '#');
  b.fill(73, 21, 82, 23, '#');
  b.fill(82, 17, 82, 20, 'K');                                // un poteau caoutchouc à franchir
  // Le grand vide aux anneaux : enchaîne-les sans toucher le sol
  b.fill(83, 23, 112, 23, '#'); b.fill(83, 22, 112, 22, '^');
  b.fill(113, 21, 128, 23, '#');
  b.fill(119, 21, 125, 21, 'E');
  return base(b, {
    name: 'Le Rythme', theme: 'night', roof: false,
    blink: { period: 2 },
    spawn: c(3, 20), exit: { x: 122.5 * T, y: 20 * T },
    checkpoints: [c(3, 20), c(43, 20), c(75, 20), c(114, 20)],
    beans: [c(9, 20), c(48, 20), c(78, 20)],
    rings: [c(88, 17), c(95, 15), c(102, 16), c(108, 17)],
    melons: [c(27, 15), c(62, 19), c(98, 9)],
    signs: [
      sign(5, 14, '🔴🔵 Blocs rouges et bleus :'),
      sign(5, 15, 'un seul des deux est solide !'),
      sign(5, 16, 'Ils clignotent avant de changer'),
      sign(46, 14, '🟣 Pics caoutchouc : BOING !'),
      sign(46, 15, 'Ils ne tuent pas… ils renvoient'),
      sign(77, 11, '⭕ Anneau turbo : il te relance ↑'),
      sign(77, 12, 'et remet du gaz. Enchaîne-les !'),
      sign(121, 17, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 27. Le Pont qui S'effondre
export function buildLevel27() {
  const b = builder(126, 30);
  b.fill(0, 27, 10, 29, '#');
  // Long pont de blocs friables au-dessus de l'acide, un canon tire depuis le mur d'en face
  b.fill(11, 28, 52, 29, '~');
  b.fill(11, 27, 30, 27, 'Q');
  b.fill(31, 27, 32, 29, '#');
  b.fill(33, 27, 49, 27, 'Q');
  b.fill(50, 27, 51, 29, '#');
  b.fill(53, 23, 56, 29, '#');
  // La cheminée : on grimpe sur des blocs friables pendant qu'un canon tire d'en haut
  b.fill(57, 27, 80, 29, '#');
  b.fill(57, 0, 59, 19, '#'); b.fill(80, 6, 82, 26, '#');
  for (const [x, y, k] of [[62, 23, '#'], [70, 20, 'Q'], [64, 17, '#'], [72, 14, '#'], [66, 10, 'Q']]) b.fill(x, y, x + 1, y, k);
  b.fill(73, 6, 79, 6, '#');
  // Descente finale : plateformes étroites, pics et deux canons croisés
  b.fill(83, 6, 92, 7, '#');
  b.fill(83, 28, 124, 29, '#'); b.fill(93, 27, 110, 27, '^');
  b.fill(95, 0, 112, 13, '#'); b.fill(95, 14, 110, 14, 'v');    // plafond à pics : on reste bas
  for (const x of [93, 99, 105]) b.fill(x, 20, x + 1, 27, '#');
  b.fill(111, 24, 124, 27, '#');
  b.fill(116, 24, 122, 24, 'E');
  return base(b, {
    name: 'Le Pont qui S\'effondre', theme: 'cave',
    spawn: c(3, 26), exit: { x: 119.5 * T, y: 23 * T },
    checkpoints: [c(3, 26), c(60, 26), c(86, 5), c(112, 23)],
    beans: [c(31, 25), c(76, 26), c(74, 5), c(100, 18)],
    melons: [c(30, 18), c(68, 8), c(108, 21)],
    cannons: [cannon(55, 22, -1, 0, 2.6), cannon(79, 11, -1, 0, 2.2, 0.6), cannon(123, 18, -1, 0, 3, 0.5)],
    enemies: [wasp(102, 17, 0, 1.5, 2.8)],
    signs: [
      sign(5, 21, '🟫 Blocs friables : ils tombent'),
      sign(5, 22, 'juste après qu\'on a marché dessus. FONCE !'),
      sign(5, 23, '💣 Boulet : pète dessus ou saute dessus'),
      sign(66, 25, '🟫 Les blocs friables ne t\'attendent pas !'),
      sign(119, 21, '🏁 Tous dans la boue !'),
    ],
  });
}

// ---------------------------------------------------------------- 28. La Boule de Bouse
export function buildLevel28() {
  const b = builder(190, 26);
  b.fill(0, 22, 30, 25, '#');
  b.fill(14, 21, 15, 21, 'K');
  // Fosses, piliers et bousiers : on ne traîne pas !
  b.fill(31, 24, 40, 25, '~');
  b.fill(41, 22, 60, 25, '#');
  b.fill(61, 24, 70, 25, '#'); b.fill(61, 23, 70, 23, '^');
  b.fill(64, 19, 65, 23, '#');
  b.fill(71, 22, 92, 25, '#');
  b.fill(80, 17, 92, 21, '#');
  // Pont friable
  b.fill(93, 24, 112, 25, '~');
  b.fill(93, 21, 110, 21, 'Q');
  b.fill(111, 22, 130, 25, '#');
  b.fill(120, 0, 122, 17, '#'); b.fill(120, 18, 122, 18, 'K');
  // Rouge / bleu au-dessus des pics
  b.fill(131, 25, 156, 25, '#'); b.fill(131, 24, 156, 24, '^');
  b.fill(133, 20, 136, 20, 'R'); b.fill(140, 20, 143, 20, 'U'); b.fill(147, 20, 150, 20, 'R');
  b.fill(157, 22, 188, 25, '#');
  b.fill(178, 22, 185, 22, 'E');
  return base(b, {
    name: 'La Boule de Bouse', theme: 'marsh',
    blink: { period: 1.8 },
    chase: { x: -6 * T, speed: 105, pause: 4, end: 176 * T },
    spawn: c(4, 21), exit: { x: 181.5 * T, y: 21 * T },
    checkpoints: [c(4, 21), c(44, 21), c(113, 21), c(159, 21)],
    beans: [c(28, 21), c(58, 21), c(90, 16), c(128, 21), c(155, 22)],
    rings: [c(36, 18), c(98, 16)],
    melons: [c(36, 12), c(103, 14), c(145, 14)],
    enemies: [beetle(46, 58, 22, 100), beetle(73, 79, 22, 90), wasp(116, 18, 0, 2, 2.4), beetle(160, 176, 22, 120)],
    cannons: [cannon(92, 16, -1, 0, 3.2)],
    signs: [
      sign(8, 16, '💩 LA BOULE DE BOUSE ARRIVE !'),
      sign(8, 17, 'Ne traîne pas : elle écrase tout'),
      sign(8, 18, '🚩 Chaque drapeau la met en pause'),
      sign(181, 18, '🏁 Tous dans la boue !'),
    ],
  });
}
