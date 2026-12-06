// Rivières 2 à 4 de "La Descente", chacune avec ses mécaniques.
import { makeTrack } from './sim.js?v=11';

const pts = (R, list) => list.map(([x, o]) => R.at(x, o));

// ------------------------------------------------ 2. La Banquise : glace + tourniquets
export function buildIce() {
  const R = makeTrack('La Banquise', 'ice', [
    { len: 1300, dy: 0, w: 560, v: 70 },
    { len: 900, dy: 200, w: 480, v: 160 },
    { len: 1500, dy: 0, w: 600, v: 0, ice: true },        // 2200-3700 : patinoire
    { len: 900, dy: -250, w: 420, v: 190 },
    { len: 800, dy: 0, w: 360, v: 310 },                  // rapides
    { len: 1700, dy: 100, w: 620, v: 0, ice: true },      // 5400-7100 : grande patinoire
    { len: 900, dy: -200, w: 440, v: 180 },
    { len: 1200, dy: 150, w: 360, v: 290 },
    { len: 900, dy: 0, w: 640, v: 50 },
  ]);
  const at = R.at;
  R.paddles = [
    { ...at(2950, 0), len: 140, speed: 1.4 },
    { ...at(5900, -0.35), len: 120, speed: -1.9 },
    { ...at(6600, 0.35), len: 120, speed: 2.1 },
    { ...at(8700, 0), len: 110, speed: -1.6 },
  ];
  R.rocks = [[1700, 0.3, 32], [2000, -0.35, 30], [2500, 0.6, 28], [3400, -0.55, 30],
    [4300, 0.3, 30], [4700, -0.2, 28], [5000, 0.25, 26], [6250, 0, 34], [7500, 0.4, 30],
    [8100, -0.3, 30], [8400, 0.35, 28]].map(([x, o, r]) => ({ ...at(x, o), r }));
  R.waterfalls = [5250];
  R.barrels = pts(R, [[2400, -0.2], [2600, 0.3], [5600, 0], [6900, -0.3], [7300, 0.2]]);   // glaçons
  R.beans = pts(R, [[1500, 0], [2700, -0.5], [3550, 0.4], [4500, 0], [6100, 0.5], [7700, 0], [8600, 0.5]]);
  R.chilis = pts(R, [[3200, 0.55], [6300, -0.6]]);
  R.melons = pts(R, [[2950, -0.7], [4800, 0.5], [6600, -0.1], [8300, 0.6]]);
  R.signs = [
    { ...at(150, -0.6), text: '❄️ La Banquise : sur la glace, pas de courant…' },
    { ...at(150, 0.6), text: '…ça glisse ! Pète pour avancer. Gare aux tourniquets !' },
    { ...at(2950, -1.2), text: '🌶️ Piment = prouts de FEU pendant 6 s !' },
  ];
  return R;
}

// ------------------------------------------------ 3. La Jungle des Geysers : geysers, turbos, algues
export function buildJungle() {
  const R = makeTrack('La Jungle des Geysers', 'jungle', [
    { len: 1300, dy: 0, w: 560, v: 70 },
    { len: 1000, dy: 250, w: 460, v: 160 },
    { len: 1700, dy: -100, w: 660, v: 120 },               // 2300-4000 : champ de geysers
    { len: 1000, dy: -300, w: 420, v: 200 },
    { len: 1400, dy: 200, w: 540, v: 140 },                // algues + crocos
    { len: 900, dy: 0, w: 360, v: 320 },
    { len: 1300, dy: -150, w: 560, v: 160 },
    { len: 900, dy: 0, w: 640, v: 50 },
  ]);
  const at = R.at;
  R.geysers = [
    [2600, -0.4, 2.6, 0], [2800, 0.3, 2.2, 0.8], [3050, -0.1, 2.4, 1.6], [3300, 0.45, 2.0, 0.4],
    [3500, -0.35, 2.3, 1.2], [3750, 0.1, 2.1, 2.0], [7300, -0.3, 2.2, 0.5], [7600, 0.3, 2.0, 1.4],
  ].map(([x, o, period, phase]) => ({ ...at(x, o), r: 55, period, phase }));
  R.boosts = [
    { ...at(1900, 0), dir: 0.4 }, { ...at(4200, 0.25), dir: -0.5 }, { ...at(4500, -0.2), dir: -0.4 },
    { ...at(6450, 0), dir: 0 }, { ...at(7950, 0.2), dir: 0 },
  ];
  R.algae = [[5200, -0.5, 110], [5550, 0.45, 120], [5900, -0.3, 100], [8200, 0.5, 100]]
    .map(([x, o, r]) => ({ ...at(x, o), r }));
  R.crocs = [{ x: 5400, amp: 0.7, speed: 1.2, phase: 0 }, { x: 5750, amp: 0.7, speed: 1.5, phase: 2.5 }].map(R.croc);
  R.rocks = [[1600, 0.35, 32], [2100, -0.3, 30], [4400, 0.55, 28], [6600, -0.4, 28], [6900, 0.35, 28],
    [8400, -0.2, 32]].map(([x, o, r]) => ({ ...at(x, o), r }));
  R.whirlpools = [{ ...at(8650, 0.1), r: 120 }];
  R.beans = pts(R, [[1500, -0.3], [2450, 0], [3650, -0.6], [4700, 0], [6100, 0], [7100, 0.5], [8000, -0.4]]);
  R.chilis = pts(R, [[3200, 0.1]]);
  R.melons = pts(R, [[2900, -0.7], [3900, 0.6], [5550, -0.5], [7450, 0]]);
  R.barrels = pts(R, [[2000, 0.2], [6300, -0.2]]);
  R.signs = [
    { ...at(150, -0.6), text: '🌴 Geysers : attention aux bulles… ça va souffler !' },
    { ...at(150, 0.6), text: '➡️ Flèches = turbo. 🌿 Algues = ça colle.' },
  ];
  return R;
}

// ------------------------------------------------ 4. Le Grand Barrage : barrages mobiles, piments
export function buildDam() {
  const R = makeTrack('Le Grand Barrage', 'dam', [
    { len: 1300, dy: 0, w: 560, v: 70 },
    { len: 1200, dy: 150, w: 480, v: 160 },
    { len: 1500, dy: 0, w: 520, v: 140 },                  // 2500-4000
    { len: 900, dy: -200, w: 380, v: 300 },
    { len: 300, dy: 0, w: 400, v: 260 },                   // cascade ~5000
    { len: 1800, dy: 100, w: 560, v: 150 },                // 5200-7000
    { len: 1200, dy: -150, w: 420, v: 220 },
    { len: 300, dy: 0, w: 420, v: 260 },                   // cascade ~8300
    { len: 1300, dy: 0, w: 500, v: 170 },
    { len: 900, dy: 0, w: 640, v: 50 },
  ]);
  const at = R.at;
  R.gates = [
    { x: 2200, gap: 170, amp: 0.6, speed: 1.2, phase: 0 },
    { x: 3300, gap: 160, amp: 0.65, speed: 1.5, phase: 1.5 },
    { x: 3700, gap: 160, amp: 0.65, speed: 1.5, phase: 4.6 },
    { x: 6000, gap: 150, amp: 0.65, speed: 1.7, phase: 0.7 },
    { x: 9100, gap: 140, amp: 0.65, speed: 1.9, phase: 2.2 },
  ];
  R.paddles = [{ ...at(6600, 0), len: 130, speed: 1.8 }, { ...at(7500, 0), len: 110, speed: -2.2 }];
  R.boosts = [{ ...at(1800, 0), dir: 0 }, { ...at(5500, 0), dir: 0 }, { ...at(8700, 0), dir: 0 }];
  R.waterfalls = [5050, 8350];
  R.rocks = [[2700, -0.4, 30], [2900, 0.4, 30], [4300, 0.3, 26], [4600, -0.3, 26], [7000, 0.5, 28],
    [8000, -0.4, 28], [9500, 0.4, 30]].map(([x, o, r]) => ({ ...at(x, o), r }));
  R.crocs = [{ x: 9800, amp: 0.7, speed: 1.3, phase: 1 }].map(R.croc);
  R.whirlpools = [{ ...at(6300, 0.45), r: 110 }];
  R.beans = pts(R, [[1500, 0], [2500, 0.4], [3500, 0], [4800, 0], [6300, -0.4], [7900, 0.3], [9300, 0]]);
  R.chilis = pts(R, [[2050, -0.6], [5800, 0.5], [8900, -0.5]]);
  R.melons = pts(R, [[3000, 0], [6600, -0.7], [8200, 0.5], [9950, 0]]);
  R.barrels = pts(R, [[2600, 0], [5600, 0.3], [7200, -0.2]]);
  R.signs = [
    { ...at(150, -0.6), text: '🚧 Les barrages s\'ouvrent et se ferment : vise le trou !' },
    { ...at(150, 0.6), text: '🌶️ Piment = prouts de FEU pendant 6 s' },
  ];
  return R;
}
