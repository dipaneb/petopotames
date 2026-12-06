// Niveaux 2 à 4 + registre de tous les niveaux.
// Tuiles en plus du niveau 1 :  'W' ventilo (souffle vers le haut)   'F' torche (prout x1.7 !)
import { T, buildLevel1 } from './level.js?v=11';
import { buildRiver } from './river/sim.js?v=11';
import { buildIce, buildJungle, buildDam } from './river/tracks.js?v=11';

import { builder, c, torches } from './lvlkit.js?v=11';
import { buildLevel15, buildLevel16, buildLevel17, buildLevel18, buildLevel19, buildLevel20, buildLevel21, buildLevel22, buildLevel23, buildLevel24 } from './levels3.js?v=11';
import { buildLevel5, buildLevel6, buildLevel7, buildLevel8, buildLevel9, buildLevel10, buildLevel11, buildLevel12, buildLevel13, buildLevel14 } from './levels2.js?v=11';
import { buildLevel25, buildLevel26, buildLevel27, buildLevel28 } from './levels4.js?v=11';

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
    chilis: [c(20, 8)],
    melons: [c(24, 5), c(58, 12), c(85, 14)],
    crates: [c(50, 22), c(57, 22)],
    plates: [{ id: 'b', door: 'B', weight: 2, latch: true }],
    signs: [
      { ...c(7, 16), text: '🔥 Pète SUR la torche…' },
      { ...c(7, 17), text: '…= SUPER PROUT !' },
      { ...c(7, 19), text: '☁️ Un gros prout laisse un nuage de gaz' },
      { ...c(7, 20), text: 'Près d\'une torche : BOUM ! 💥 (ça pousse)' },
      { ...c(22, 6), text: 'Gros prout, fesses vers les murs fissurés' },
      { ...c(21, 7), text: '🌶️ Piment : prouts de FEU pendant 10 s !' },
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

const PLATFORM = [buildLevel1, buildLevel2, buildLevel3, buildLevel4, buildLevel5, buildLevel6, buildLevel7, buildLevel8,
  buildLevel9, buildLevel10, buildLevel11, buildLevel12, buildLevel13, buildLevel14,
  buildLevel15, buildLevel16, buildLevel17, buildLevel18, buildLevel19, buildLevel20, buildLevel21, buildLevel22, buildLevel23, buildLevel24,
  buildLevel25, buildLevel26, buildLevel27, buildLevel28];
const RIVERS = [buildRiver, buildIce, buildJungle, buildDam];
export const LEVELS = [...PLATFORM, ...RIVERS].map((f, i) => () => ({ movers: [], vents: [], torches: [], ...f(), index: i }));
export const LEVEL_NAMES = ['1. La Grande Traversée', '2. Le Marais Venteux', '3. La Grotte aux Torches', '4. Le Volcan',
  '5. Les Champignons Sauteurs 🍄', '6. La Banquise Glissante 🧊', '7. Le Chantier Mobile 🚧', '8. La Tour des Ventilos 💨',
  '9. La Mine aux Caisses 📦', '10. Le Labyrinthe Fissuré 🔥', '11. Le Pont des Copains 🤝', '12. La Forêt des Pics 🌲',
  '13. Les Glaçons Volants ❄️', '14. Le Grand Final du Prout 🏆',
  '15. La Lune Molle 🌙', '16. Le Monde à l\'Envers 🙃', '17. La Plongée 🫧', '18. Les Potions Magiques 🧪', '19. Boum ! 💥',
  '20. Les Ballons 🎈', '21. Chut ! L\'Ours Dort 🐻', '22. La Tempête 🌬️', '23. Les Inséparables 🔗', '24. La Lave qui Monte 🌋',
  '25. Les Bousiers 🪲', '26. Le Rythme 🔴🔵', '27. Le Pont qui S\'effondre 💣', '28. La Boule de Bouse 💩',
  '1. La Rivière Folle', '2. La Banquise ❄️', '3. La Jungle des Geysers 🌴', '4. Le Grand Barrage 🚧'];
export const RIVER_START = PLATFORM.length;
