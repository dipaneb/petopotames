// Niveau 1 : "La Grande Traversée"
// Légende des tuiles :
//  '.' vide   '#' terre   'X' mur fissuré (cassable par un gros prout)
//  '=' plateforme traversable par le dessous   '^' pics   '~' acide
//  'E' bain de boue (arrivée)   'a','b' boutons (plaques de pression)
//  'A','B' portes (ouvertes par les boutons correspondants)
export const T = 40;

export function buildLevel1() {
  const W = 130, H = 24;
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
  const fill = (x0, y0, x1, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c;
  };

  // Bords
  fill(0, 0, 0, H - 1, '#');
  fill(W - 1, 0, W - 1, H - 1, '#');

  // --- Zone 1 : départ
  fill(0, 21, 44, 23, '#');
  // Marche à franchir en pétant
  fill(15, 18, 24, 20, '#');
  // --- Zone 2 : fosse d'acide
  fill(25, 19, 33, 20, '~');
  // Plateau d'atterrissage
  fill(34, 18, 44, 20, '#');
  // --- Zone 3 : le puits
  fill(43, 0, 44, 13, '#');          // mur gauche du puits
  fill(45, 18, 52, 23, '#');         // sol du puits
  fill(45, 0, 52, 1, '#');           // plafond
  fill(49, 14, 52, 14, '=');
  fill(45, 11, 48, 11, '=');
  fill(49, 8, 52, 8, '=');
  // --- Zone 4 : couloir du haut (caisse + bouton + mur fissuré)
  fill(53, 7, 75, 23, '#');          // masse sous le couloir
  fill(53, 0, 75, 2, '#');           // plafond du couloir
  g[6][59] = 'a';                    // bouton A (posé sur le sol)
  fill(60, 6, 75, 6, '#');           // marche : la caisse bute dessus
  fill(64, 3, 64, 5, 'A');           // porte A
  fill(70, 3, 70, 5, 'X');           // mur fissuré
  // --- Zone 5 : la descente
  fill(76, 0, 79, 2, '#');
  fill(76, 21, 128, 23, '#');        // sol du bas
  // --- Zone 6 : tunnel à pics
  fill(80, 0, 100, 13, '#');
  fill(84, 20, 99, 20, '^');
  fill(89, 20, 92, 20, '#');         // petit pilier de repos
  // --- Zone 7 : bouton lourd + porte + arrivée
  fill(101, 0, 128, 9, '#');
  g[20][106] = 'b'; g[20][107] = 'b'; // bouton B (2 de poids), 2 cases
  fill(112, 10, 112, 20, 'B');       // porte B
  fill(114, 15, 116, 15, '#');       // corniche du melon
  fill(117, 21, 124, 21, 'E');       // bain de boue

  const tiles = g.map(r => r.join(''));

  const c = (cx, cy) => ({ x: cx * T + T / 2, y: cy * T + T / 2 });

  return {
    name: 'La Grande Traversée',
    w: W, h: H, tiles,
    spawn: { x: 3 * T, y: 20 * T },
    exit: { x: 120.5 * T, y: 20 * T },
    vents: [], torches: [], theme: 'meadow',
    checkpoints: [c(3, 20), c(37, 17), c(78, 20)],
    beans: [c(21, 17), c(46, 10), c(91, 19), c(40, 17)],
    melons: [c(29, 10), c(46, 3), c(115, 14)],
    crates: [c(55, 6), c(103, 20)],
    plates: [
      { id: 'a', door: 'A', weight: 1, latch: false },
      { id: 'b', door: 'B', weight: 2, latch: true },
    ],
    signs: [
      { ...c(7, 14), text: 'Joystick / flèches : marcher et viser' },
      { ...c(7, 15), text: 'PROUT / Espace : se propulser !' },
      { ...c(7, 16), text: 'Maintiens PROUT pour charger ↑' },
      { ...c(7, 17), text: 'Trop longtemps ? Tu gonfles 🎈… puis PLOF !' },
      { ...c(20, 14), text: '🫘 Haricot = gaz à fond' },
      { ...c(20, 15), text: '⛽ La jauge se vide en pétant, se remplit au sol' },
      { ...c(29, 13), text: 'Vise en diagonale ↗' },
      { ...c(29, 16), text: '🟢 Acide = aïe ! Passe par-dessus' },
      { ...c(39, 15), text: '🚩 Drapeau = checkpoint' },
      { ...c(48, 15), text: '🚀 En l\'air, re-prout ! (tant qu\'il y a du gaz)' },
      { ...c(48, 16), text: 'Grimpe ! (↓ pour traverser)' },
      { ...c(57, 3), text: 'Pousse la caisse sur le bouton' },
      { ...c(57, 4), text: '…il ouvre la porte de sa couleur' },
      { ...c(67, 2), text: '🧱 Mur fissuré : GROS prout, fesses contre !' },
      { ...c(86, 15), text: '⚠️ Pics ! Vise haut, pose-toi sur le pilier' },
      { ...c(105, 14), text: 'Bouton lourd : poids 2' },
      { ...c(105, 15), text: '(2 hippos, ou hippo + caisse)' },
      { ...c(120, 15), text: '🏁 Tous dans la boue !' },
    ],
  };
}
