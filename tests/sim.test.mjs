import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, R } from '../js/sim.js';
import { buildLevel1, T } from '../js/level.js';

const DT = 1 / 60;
function run(sim, secs, fn) {
  for (let i = 0; i < secs * 60; i++) { fn && fn(i); sim.step(DT); }
}
function mk(n = 1) {
  const s = new Sim(buildLevel1());
  for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i);
  return s;
}
// Presse puis relâche le bouton prout après `hold` secondes
function fart(sim, id, ax, ay, hold) {
  const h = sim.hippos.find(h => h.id === id);
  const inp = { ...h.inp, ax, ay, fp: h.inp.fp + 1 };
  sim.setInput(id, inp);
  run(sim, hold);
  sim.setInput(id, { ...inp, fr: h.inp.fr + 1 });
  sim.step(DT);
}
const tp = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };

test('le niveau est rectangulaire', () => {
  const L = buildLevel1();
  for (const r of L.tiles) assert.equal(r.length, L.w);
  assert.equal(L.tiles.length, L.h);
});

test('un hippo tombe et se pose au sol', () => {
  const s = mk();
  run(s, 1);
  const h = s.hippos[0];
  assert.ok(h.grounded);
  assert.ok(Math.abs(h.y - (21 * T - R)) < 1.5, 'y=' + h.y);
});

test('marcher vers la droite', () => {
  const s = mk(); const h = s.hippos[0];
  run(s, 0.5);
  const x0 = h.x;
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 1);
  assert.ok(h.x - x0 > 150, 'dx=' + (h.x - x0));
});

test('un petit prout ne passe pas la marche, un gros oui', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 13, 20); run(s, 0.5);
  fart(s, 'p0', 0.5, -1, 0);   // tap
  let maxUp = 0; run(s, 1, () => { maxUp = Math.max(maxUp, 840 - (h.y + R)); });
  assert.ok(maxUp < 120, 'tap haut=' + maxUp);
  tp(h, 13, 20); h.gas = 100; run(s, 0.5);
  fart(s, 'p0', 0.35, -1, 1);
  run(s, 2, () => s.setInput('p0', { ...h.inp, ax: 1, ay: 0 }));
  assert.ok(h.x > 16 * T && h.y < 18 * T, `sur la marche ? x=${h.x} y=${h.y}`);
  assert.ok(h.stats.farts === 2);
});

test('le gaz baisse et un haricot le remplit', () => {
  const s = mk(); const h = s.hippos[0];
  run(s, 0.5);
  fart(s, 'p0', 0, -1, 1);
  assert.ok(h.gas < 60, 'gas=' + h.gas);
  tp(h, 21, 17); run(s, 0.1);
  assert.equal(h.gas, 100);
  assert.equal(s.beans[0].t > 0, true);
});

test('traverser la fosse d\'acide en diagonale', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 23, 17); run(s, 0.5);
  fart(s, 'p0', 1, -0.9, 1);
  run(s, 1.5);
  assert.equal(h.dead > 0, false, 'mort dans l\'acide');
  assert.ok(h.x > 34 * T, 'x=' + h.x / T);
});

test('l\'acide tue et on réapparaît au checkpoint', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 29, 17); run(s, 0.6);
  assert.ok(h.stats.deaths === 1);
  run(s, 1.2);
  assert.ok(!h.dead && h.x < 5 * T);
});

test('checkpoint activé', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 37, 17); run(s, 0.2);
  assert.equal(s.cp, 1);
});

test('pousser la caisse sur le bouton ouvre la porte A', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 53, 6); run(s, 0.3);
  assert.equal(s.doors.A.open, false);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 300 && !s.plates[0].pressed; i++) s.step(DT);
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  run(s, 0.5);
  assert.equal(s.plates[0].pressed, true, 'caisse x=' + s.crates[0].x / T);
  assert.equal(s.doors.A.open, true);
  // sauter par-dessus la caisse
  fart(s, 'p0', 0.4, -1, 0.5);
  run(s, 2, () => s.setInput('p0', { ...h.inp, ax: 1, ay: 0 }));
  assert.equal(s.doors.A.open, true, 'caisse restée sur le bouton');
  assert.ok(h.x > 65 * T, 'passé la porte x=' + h.x / T);
});

test('la porte A se referme si le bouton est libéré', () => {
  const s = mk(); const h = s.hippos[0];
  s.crates[0].x = 70 * T; // caisse ailleurs (derrière le mur, peu importe)
  s.crates[0].y = 0;
  tp(h, 59, 6); run(s, 0.5);
  assert.equal(s.doors.A.open, true);
  s.setInput('p0', { ax: -1, ay: 0, fp: 0, fr: 0 });
  // sortir de l'encoche avec un petit prout
  fart(s, 'p0', -0.6, -1, 0.2);
  run(s, 1.5);
  assert.equal(s.doors.A.open, false);
});

test('un gros prout casse le mur fissuré, un petit non', () => {
  const s = mk(); const h = s.hippos[0];
  s.doors.A.open = true;
  tp(h, 69, 5); run(s, 0.3);
  fart(s, 'p0', -1, 0, 0.1);
  assert.equal(s.grid[3][70], 'X');
  tp(h, 69, 5); h.gas = 100; run(s, 0.3);
  fart(s, 'p0', -1, 0, 1);
  assert.equal(s.grid[4][70], '.');
  assert.ok(s.broken.length >= 3);
});

test('le prout pousse un autre hippo', () => {
  const s = mk(2); const [a, b] = s.hippos;
  tp(a, 8, 20); tp(b, 9, 20); run(s, 0.5);
  const bx = b.x;
  fart(s, 'p0', -1, 0, 0.8); // fesses vers la droite → souffle b
  run(s, 0.3);
  assert.ok(b.x - bx > 40, 'b poussé de ' + (b.x - bx));
});

test('un hippo peut se tenir sur un autre', () => {
  const s = mk(2); const [a, b] = s.hippos;
  tp(a, 8, 20); tp(b, 8, 18); run(s, 1.5);
  assert.ok(b.y < a.y - 25, 'empilés');
  assert.equal(b.support, a);
});

test('bouton lourd : caisse + hippo verrouille la porte B', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 101, 20); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 2.5);
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  run(s, 0.5);
  assert.equal(s.doors.B.open, true, `charge=${s.plates[1].load} caisse=${s.crates[1].x / T} h=${h.x / T}`);
  // On s'en va : verrouillé
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  fart(s, 'p0', 1, -1, 0.3);
  run(s, 2);
  assert.equal(s.doors.B.open, true);
});

test('bouton lourd : un seul hippo ne suffit pas', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 106, 20); run(s, 1);
  assert.equal(s.plates[1].load, 1);
  assert.equal(s.doors.B.open, false);
});

test('deux hippos empilés sur le bouton lourd', () => {
  const s = mk(2); const [a, b] = s.hippos;
  s.crates[1].x = 90 * T;
  tp(a, 106, 20); tp(b, 106, 18); run(s, 1.5);
  assert.equal(s.plates[1].load, 2);
  assert.equal(s.doors.B.open, true);
});

test('victoire quand tout le monde est dans la boue', () => {
  const s = mk(2); const [a, b] = s.hippos;
  tp(a, 119, 19); tp(b, 30, 10); run(s, 0.6);
  assert.equal(s.finished, null);
  tp(a, 119, 19); tp(b, 121, 19); run(s, 1);
  assert.ok(s.finished);
  assert.equal(s.finished.stats.length, 2);
});

test('tunnel à pics : traversable avec le pilier', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 81, 20); run(s, 0.4);
  fart(s, 'p0', 1, -0.7, 0.8);
  s.setInput('p0', { ...h.inp, ax: 0, ay: 0 });
  run(s, 1.5);
  assert.ok(!h.dead, 'mort sur la 1re moitié x=' + h.x / T);
  assert.ok(h.x > 88.5 * T && h.x < 93 * T, 'sur le pilier x=' + h.x / T);
  run(s, 0.5);
  fart(s, 'p0', 1, -0.7, 0.8);
  run(s, 1.5);
  assert.ok(!h.dead, 'mort sur la 2e moitié x=' + h.x / T);
  assert.ok(h.x > 100 * T, 'x=' + h.x / T);
});

test('le puits se grimpe jusqu\'au couloir', () => {
  const s = mk(); const h = s.hippos[0];
  tp(h, 50, 17); run(s, 0.5);
  fart(s, 'p0', 0, -1, 0.8);  // vers la plateforme y=14
  run(s, 1.2);
  assert.ok(h.y < 14 * T, 'plateforme 1 y=' + h.y / T);
  // à gauche vers plateforme 11
  s.setInput('p0', { ax: -1, ay: 0, fp: h.inp.fp, fr: h.inp.fr });
  fart(s, 'p0', -0.5, -1, 0.8);
  run(s, 1.2, () => s.setInput('p0', { ...h.inp, ax: -1, ay: 0 }));
  s.setInput('p0', { ...h.inp, ax: 0, ay: 0 });
  run(s, 0.5);
  assert.ok(h.y < 11 * T, 'plateforme 2 y=' + h.y / T + ' x=' + h.x / T);
  h.gas = 100;
  fart(s, 'p0', 0.6, -1, 1);
  run(s, 1.5, () => s.setInput('p0', { ...h.inp, ax: 1, ay: 0 }));
  assert.ok(h.y < 7 * T && h.x > 53 * T, `couloir x=${h.x / T} y=${h.y / T}`);
});
