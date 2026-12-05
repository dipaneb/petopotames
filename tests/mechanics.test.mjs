// Niveaux 15 à 24 : haricot doré, gravité (lune, envers), eau, potions de taille, nuages de gaz
// et explosions, piment, retenir son prout, ours, caisses à ballon, vent, lave qui monte, corde, modificateurs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, R, GAS_MAX, GOLD_MAX, SIZES } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { T } from '../js/level.js';

const DT = 1 / 60;
const run = (s, secs, fn) => { for (let i = 0; i < Math.round(secs * 60); i++) { fn && fn(i); s.step(DT); } };
function mk(lv, n = 1, mods) { const s = new Sim(LEVELS[lv](), mods); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i); return s; }
const tp = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };
const hp = (s, id = 'p0') => s.hippos.find(h => h.id === id);
// appuie sur PROUT, maintient `hold` secondes, puis relâche
function fart(s, id, ax, ay, hold) {
  const h = hp(s, id);
  s.setInput(id, { ax, ay, fp: h.inp.fp + 1, fr: h.inp.fr });
  run(s, hold);
  s.setInput(id, { ax, ay, fp: h.inp.fp, fr: h.inp.fr + 1 });
  s.step(DT);
  s.setInput(id, { ax: 0, ay: 0, fp: h.inp.fp, fr: h.inp.fr });
}
const L15 = 14, L16 = 15, L17 = 16, L18 = 17, L19 = 18, L20 = 19, L21 = 20, L22 = 21, L23 = 22, L24 = 23;

test('haricot doré : un seul hippo l\'a, jauge ×2, il revient si son porteur tombe', () => {
  const s = mk(L15, 2);
  const [a, b] = s.hippos;
  const g = s.level.goldBeans[0];
  a.x = g.x; a.y = g.y; s.step(DT);
  assert.ok(a.gold); assert.equal(a.gas, GOLD_MAX);
  b.x = g.x; b.y = g.y; s.step(DT);
  assert.ok(!b.gold, 'le 2e hippo ne l\'a pas');
  // la recharge au sol monte jusqu'à 200
  tp(a, 60, 24); a.gas = 120; run(s, 4);
  assert.ok(a.gas > 150, 'recharge au-delà de 100 : ' + a.gas);
  s.kill(a);
  assert.equal(s.gold[0].by, null, 'le haricot est revenu');
  b.x = g.x; b.y = g.y; s.step(DT);
  assert.ok(b.gold);
});

test('gravité lunaire : le même prout monte bien plus haut', () => {
  const s = mk(L15);
  const h = hp(s);
  const top = () => { let m = h.y; run(s, 3, () => { m = Math.min(m, h.y); }); return m; };
  tp(h, 5, 24); run(s, 0.5); const y0 = h.y;
  fart(s, 'p0', 0, -1, 0.3); const dEarth = y0 - top();
  tp(h, 39, 19); run(s, 1); const y1 = h.y;
  h.gas = GAS_MAX; fart(s, 'p0', 0, -1, 0.3); const dMoon = y1 - top();
  assert.ok(dMoon > dEarth * 2.2, `lune ${dMoon.toFixed(0)} vs terre ${dEarth.toFixed(0)}`);
});

test('monde à l\'envers : on tombe vers le plafond et on y marche', () => {
  const s = mk(L16);
  const h = hp(s);
  tp(h, 13, 20);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 1.5);
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  run(s, 1);
  assert.equal(h.gdir, -1);
  assert.ok(h.groundedPrev, 'posé au plafond');
  assert.ok(h.y < 5 * T, 'en haut : ' + (h.y / T).toFixed(1));
  assert.equal(h.aimY, 1, 'sans direction, le prout part vers le « haut » (donc le bas)');
  // un prout l'éloigne du plafond, la gravité inversée l'y ramène
  fart(s, 'p0', 0, 0, 0.3);
  run(s, 0.15);
  assert.ok(h.y > 5 * T);
  run(s, 2);
  assert.ok(h.groundedPrev && h.y < 5 * T);
  // sortie de la zone : on retombe normalement
  tp(h, 40, 4); s.setInput('p0', { ax: 1, ay: 0, fp: h.inp.fp, fr: h.inp.fr });
  run(s, 3);
  assert.equal(h.gdir, 1);
  assert.ok(h.y > 19 * T && !h.dead, (h.y / T).toFixed(1));
});

test('eau : on flotte, on nage, et sans air on se noie', () => {
  const s = mk(L17);
  const h = hp(s);
  tp(h, 20, 24); run(s, 2);
  assert.ok(h.y < 24 * T, 'remonte vers la surface');
  // nager à droite
  const x0 = h.x;
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 }); run(s, 1);
  assert.ok(h.x - x0 > 120, 'nage : ' + (h.x - x0));
  // coincé sous le rocher : plus d'air
  tp(h, 38, 25); s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  run(s, 4);
  assert.ok(h.air < 0.6 && h.air > 0, 'air ' + h.air);
  run(s, 5);
  assert.ok(h.dead || h.stats.deaths === 1, 'noyé');
  // la poche d'air redonne de l'air
  run(s, 2);
  tp(h, 45, 21); h.air = 0.3; run(s, 3);
  assert.ok(h.air > 0.9, 'respire dans la poche : ' + h.air);
});

test('eau : le bouton au fond s\'enfonce en nageant vers le bas', () => {
  const s = mk(L17);
  const h = hp(s);
  tp(h, 75, 25);
  s.setInput('p0', { ax: 0, ay: 1, fp: 0, fr: 0 }); run(s, 2);
  assert.ok(s.doors.A.open, P(h));
});

const P = h => `x=${(h.x / T).toFixed(1)} y=${(h.y / T).toFixed(1)}`;

test('potions : mini passe la grille, méga pèse 2 et ne passe pas les couloirs bas', () => {
  const s = mk(L18);
  const h = hp(s);
  // normal : bloqué par la grille
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  tp(h, 10, 20); h.size = 'n';
  // la potion mini est en (8,20) : on la saute en arrivant par la droite
  run(s, 2);
  assert.equal(h.size, 'n');
  assert.ok(h.x < 15 * T, 'bloqué par la grille ' + P(h));
  // mini : passe
  tp(h, 7, 20); run(s, 3.5);
  assert.equal(h.size, 'n', 'a repris la taille normale après la grille (potion verte)');
  assert.ok(h.x > 17 * T, 'est passé ' + P(h));
  // méga : pèse 2 sur le bouton
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  tp(h, 45, 20); run(s, 0.5);
  assert.equal(h.size, 'mega'); assert.equal(h.r, SIZES.mega.r); assert.equal(h.w, 2);
  tp(h, 50.5, 19); run(s, 1);
  assert.ok(s.doors.B.open, 'méga ouvre le bouton lourd');
  // méga : ne rentre pas dans le couloir bas
  tp(h, 43, 19); s.setInput('p0', { ax: -1, ay: 0, fp: 0, fr: 0 }); run(s, 2);
  assert.ok(h.x > 40.5 * T, 'trop gros pour le couloir ' + P(h));
});

test('potions : le méga écrase le sol fissuré en retombant', () => {
  const s = mk(L18);
  const h = hp(s);
  tp(h, 70, 20); run(s, 0.5);
  assert.equal(h.size, 'mega');
  tp(h, 65.5, 18); run(s, 0.2);
  fart(s, 'p0', 0, -1, 0.5);
  run(s, 2);
  assert.ok(s.broken.length > 0, 'sol cassé');
  assert.ok(h.y > 23 * T, 'tombé dans la grotte ' + P(h));
});

test('gros prout près d\'une torche = BOUM : le mur renforcé saute', () => {
  const s = mk(L19);
  const h = hp(s);
  tp(h, 13, 20); run(s, 0.3);
  // un gros prout simple ne casse pas le mur renforcé…
  const before = s.tileAt(15, 18);
  assert.equal(before, 'Y');
  fart(s, 'p0', -1, 0, 0.7);
  let boom = false;
  run(s, 1, () => { if (s.events.some(e => e.t === 'boom')) boom = true; });
  assert.ok(boom, 'explosion');
  assert.ok(s.broken.length > 0, 'mur cassé');
});

test('piment : un prout de feu enflamme le nuage d\'un copain', () => {
  const s = mk(L19, 2);
  const [a, b] = s.hippos;
  tp(a, 38, 20); tp(b, 33, 20); run(s, 0.3);
  // a fait un gros prout contre le mur (nuage), b mange le piment et pète du feu dedans
  fart(s, 'p0', -1, -0.3, 0.7);
  assert.ok(s.clouds.length >= 1, 'nuage');
  b.x = s.level.chilis[0].x; b.y = s.level.chilis[0].y; s.step(DT);
  assert.ok(b.fire > 0, 'piment');
  tp(b, 36, 20); run(s, 0.2);
  fart(s, 'p1', -1, 0, 0.1);
  let boom = false;
  run(s, 0.6, () => { if (s.events.some(e => e.t === 'boom')) boom = true; });
  assert.ok(boom, 'BOUM');
  assert.ok(s.broken.length > 0, 'mur renforcé cassé');
});

test('retenir son prout : on gonfle, on s\'envole… et on explose si on tient trop', () => {
  const s = mk(L20, 2);
  const [h, o] = s.hippos;
  tp(h, 5, 26); tp(o, 8, 26); run(s, 0.5);
  const y0 = h.y;
  s.setInput('p0', { ax: 0, ay: 0, fp: 1, fr: 0 });
  run(s, 3.5);
  assert.ok(h.puff > 0.9, 'gonflé ' + h.puff);
  assert.ok(y0 - h.y > 80, 'il monte : ' + (y0 - h.y).toFixed(0));
  run(s, 2.5);
  assert.ok(h.dead, 'BOUM !');
  // gonfler puis lâcher : méga prout qui passe le mur
  run(s, 1.2);
  // (au clavier : on gonfle sans direction, puis on lâche en diagonale ↑+→ quand on est bien rouge)
  tp(h, 13, 26); run(s, 0.5);
  s.setInput('p0', { ax: 0, ay: 0, fp: 2, fr: 0 });
  run(s, 4.3);
  s.setInput('p0', { ax: 1, ay: -1, fp: 2, fr: 0 }); s.step(DT);
  s.setInput('p0', { ax: 1, ay: -1, fp: 2, fr: 1 }); s.step(DT);
  s.setInput('p0', { ax: 1, ay: 0, fp: 2, fr: 1 });
  run(s, 3);
  assert.ok(!h.dead && h.x > 18 * T, 'passe le mur ' + P(h));
});

test('caisse à ballon : souffler dessus la fait monter, puis elle redescend', () => {
  const s = mk(L20);
  const h = hp(s), c = s.crates[0];
  const y0 = c.y;
  tp(h, 38, 26); run(s, 0.3);
  for (let i = 0; i < 3 && c.bal < 1; i++) { tp(h, Math.floor(c.x / T) - 2, 26); h.gas = GAS_MAX; run(s, 0.2); fart(s, 'p0', -1, 0, 0.6); run(s, 0.3); }
  assert.ok(c.bal > 1, 'ballon gonflé ' + c.bal);
  run(s, 2);
  assert.ok(y0 - c.y > 200, 'la caisse monte ' + ((y0 - c.y) / T).toFixed(1));
  run(s, 14);
  assert.ok(c.bal < 0.5 && c.groundedPrev, 'redescend');
});

test('ours : un gros prout près de lui le réveille, marcher non', () => {
  const s = mk(L21);
  const h = hp(s);
  tp(h, 20, 20); s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 1);
  assert.equal(s.bears[0].n, 0);
  tp(h, 28, 20); s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 }); run(s, 0.3);
  fart(s, 'p0', 0, -1, 0.9); run(s, 1.5);
  assert.ok(s.bears[0].n > 0.5, 'bruit ' + s.bears[0].n);
  h.gas = GAS_MAX;
  fart(s, 'p0', 0, -1, 0.9); run(s, 0.5);
  assert.ok(h.dead || h.stats.deaths > 0, 'GRAOU');
  // petits prouts loin de l'ours : pas de souci
  const t = mk(L21);
  const g = hp(t);
  tp(g, 15, 20); run(t, 0.3);
  for (let i = 0; i < 6; i++) { fart(t, 'p0', 0, -1, 0); run(t, 0.8); }
  assert.ok(t.bears[0].n < 0.5 && g.stats.deaths === 0, 'bruit ' + t.bears[0].n);
});

test('tempête : le vent pousse en l\'air et change de sens, pas de recharge au sol', () => {
  const s = mk(L22);
  const h = hp(s);
  run(s, 3);
  assert.ok(Math.abs(s.wind) > 0.9);
  const w = Math.sign(s.wind);
  tp(h, 5, 10);
  run(s, 0.5);
  assert.ok(h.vx * w > 150, 'poussé par le vent ' + h.vx);
  run(s, 6);
  assert.equal(Math.sign(s.wind), -w, 'le vent a tourné');
  tp(h, 8, 21); h.gas = 30; run(s, 3);
  assert.ok(h.gas <= 30.01, 'pas de recharge ' + h.gas);
});

test('attachés : la corde retient le copain qui tombe', () => {
  const s = mk(L23, 2);
  const [a, b] = s.hippos;
  tp(a, 11, 21); tp(b, 12, 21); run(s, 0.5);
  b.x = 16 * T; b.y = 20 * T; b.vx = 300;
  run(s, 2);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 240, 'distance limitée');
  assert.ok(!b.dead, 'retenu au-dessus de l\'acide ' + P(b));
});

test('lave qui monte : elle monte, tue, et on réapparaît sur un copain', () => {
  const s = mk(L24, 2);
  const [a, b] = s.hippos;
  const l0 = s.lava;
  run(s, 8);
  assert.ok(s.lava < l0 - 100, 'monte');
  tp(a, 20, 30); a.gas = GAS_MAX;
  s.lava = b.y - 5; run(s, 0.1);
  assert.ok(b.dead, 'brûlé');
  s.lava = 70 * T; run(s, 1.2);
  assert.ok(!b.dead && b.y < 31 * T, 'réapparu sur le copain ' + P(b));
  // tout le monde tombe : la lave redescend sous le checkpoint
  s.lava = 0; run(s, 0.1);
  assert.ok(s.hippos.every(h => h.dead));
  assert.ok(s.lava >= s.level.checkpoints[s.cp].y + 6 * T);
});

test('modificateurs : lune, gaz infini, tous mini, et la sauvegarde les garde', () => {
  const s = mk(4, 1, { moon: true, infgas: true, mini: true });
  const h = hp(s);
  assert.equal(h.size, 'mini'); assert.equal(h.w, 1, 'les minis du modificateur pèsent 1');
  run(s, 1);
  fart(s, 'p0', 0, -1, 0.9);
  assert.equal(h.gas, GAS_MAX, 'gaz infini');
  const t = Sim.load(s.level, s.save());
  assert.deepEqual(t.mods, { moon: true, infgas: true, mini: true });
  assert.ok(s.snapshot().md.includes('moon'));
});

test('chaos : un hippo change régulièrement', () => {
  const s = mk(0, 2, { chaos: true });
  let n = 0;
  run(s, 30, () => { n += s.events.filter(e => e.t === 'chaos').length; });
  assert.ok(n >= 2, 'effets chaos : ' + n);
});

test('Les Ballons : la caisse gonflée monte, on la souffle sur la corniche, elle ouvre la porte', () => {
  const s = mk(L20);
  const h = hp(s), c = s.crates[0];
  tp(h, 38, 26); run(s, 0.3);
  fart(s, 'p0', -1, 0, 0.6);
  run(s, 3);
  assert.ok(c.y < 15 * T, 'la caisse est montée ' + P(c));
  // on charge, on se place à côté de la caisse et on lâche (fesses vers elle)
  h.gas = GAS_MAX; s.setInput('p0', { ax: -1, ay: 0, fp: h.inp.fp + 1, fr: h.inp.fr }); run(s, 0.5);
  h.x = c.x - 40; h.y = c.y; h.vx = h.vy = 0;
  s.setInput('p0', { ax: -1, ay: 0, fp: h.inp.fp, fr: h.inp.fr + 1 }); s.step(DT);
  s.setInput('p0', { ax: 0, ay: 0, fp: h.inp.fp, fr: h.inp.fr });
  run(s, 16);
  assert.ok(c.groundedPrev && c.y < 17 * T && c.x > 44 * T, 'posée sur la corniche ' + P(c));
  h.x = c.x - 60; h.y = 16.5 * T; h.vx = h.vy = 0;
  s.setInput('p0', { ax: 1, ay: 0, fp: h.inp.fp, fr: h.inp.fr }); run(s, 3);
  assert.ok(s.doors.A.open, 'porte ouverte');
});

test('La Plongée : tout le parcours à la nage (rocher, poche d\'air, bouton au fond, sortie)', () => {
  const s = mk(L17);
  const h = hp(s);
  const swim = (ax, ay, t) => { s.setInput('p0', { ax, ay, fp: h.inp.fp, fr: h.inp.fr }); run(s, t); assert.ok(!h.dead, 'noyé en ' + P(h)); };
  // depuis le départ, on marche jusqu'à l'eau
  swim(1, 0, 5);
  // (entrées clavier uniquement : 8 directions)
  swim(0, 1, 1); swim(1, 1, 1.8); swim(1, -1, 1.8); swim(1, -1, 1.8);        // sous le rocher → poche d'air
  assert.ok(h.x > 44 * T && h.x < 47 * T && h.air > 0.95, 'dans la poche ' + P(h));
  swim(1, 1, 1); swim(1, 0, 1.8); swim(1, 1, 1.8); swim(1, 1, 1.8);          // → le bouton au fond
  assert.ok(s.doors.A.open, 'porte ouverte');
  swim(0, -1, 3.5); swim(1, 0, 4);
  fart(s, 'p0', 1, -1, 0.5);
  s.setInput('p0', { ax: 1, ay: 0, fp: h.inp.fp, fr: h.inp.fr }); run(s, 4.5);
  assert.ok(s.finished, 'arrivé ' + P(h));
});
