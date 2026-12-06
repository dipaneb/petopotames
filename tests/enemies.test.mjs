// Ennemis et pièges : bousiers, guêpes, canons, pics caoutchouc, blocs friables, blocs rouges / bleus,
let fp = 0;
// anneaux turbo, boule de bouse, corde à 4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, ropeLen } from '../js/sim.js';
import { T } from '../js/level.js';
import { builder, c, beetle, wasp, cannon } from '../js/lvlkit.js';
import { base } from '../js/levels2.js';
import { LEVELS } from '../js/levels.js';

const DT = 1 / 60;
const run = (s, secs) => { for (let i = 0; i < secs * 60; i++) s.step(DT); };
// Petit niveau plat : sol à la rangée 20
function flat(extra = {}, draw) {
  const b = builder(60, 24);
  b.fill(0, 20, 59, 23, '#');
  draw && draw(b);
  return base(b, { name: 'test', spawn: c(3, 19), exit: { x: 58 * T, y: 19 * T }, checkpoints: [c(3, 19)], ...extra });
}
function mk(L, n = 1) { fp = 0; const s = new Sim(L); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i); return s; }
const at = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };

function fart(s, id, ax, ay, hold) {
  s.setInput(id, { ax, ay, fp: ++fp, fr: fp - 1 }); run(s, hold);
  s.setInput(id, { ax, ay, fp, fr: fp }); s.step(DT);
  s.setInput(id, { ax: 0, ay: 0, fp, fr: fp });
}

test('pics caoutchouc : on rebondit sans mourir, et on ne peut pas s\'y poser', () => {
  const s = mk(flat({}, b => b.fill(10, 19, 14, 19, 'K')));
  const h = s.hippos[0];
  at(h, 12, 15); run(s, 0.6);
  assert.ok(!h.dead, 'vivant');
  assert.ok(h.vy < -300 || h.y < 17 * T, 'renvoyé vers le haut');
  run(s, 3);
  assert.ok(!h.dead && !(h.groundedPrev && Math.abs(h.x - 12.5 * T) < 2 * T && h.y < 19 * T && h.y > 17.5 * T), 'jamais posé dessus');
});

test('blocs friables : ils tombent après qu\'on a marché dessus, puis reviennent', () => {
  const s = mk(flat({}, b => { b.fill(20, 20, 24, 23, '.'); b.fill(20, 20, 24, 20, 'Q'); }));
  const h = s.hippos[0];
  at(h, 22, 18); run(s, 0.3);
  assert.equal(s.tileAt(22, 20), 'Q');
  run(s, 0.6);
  assert.equal(s.tileAt(22, 20), '.', 'tombé');
  assert.ok(s.snapshot().cr.length > 0);
  const t = Sim.load(s.level, s.save());
  assert.equal(t.tileAt(22, 20), '.', 'la sauvegarde garde les blocs tombés');
  at(h, 3, 19); run(s, 5);
  assert.equal(s.tileAt(22, 20), 'Q', 'revenu');
});

test('blocs rouges / bleus : un seul des deux est solide, ils s\'échangent', () => {
  const s = mk(flat({ blink: { period: 2 } }, b => { b.fill(10, 15, 12, 15, 'R'); b.fill(14, 15, 16, 15, 'U'); }));
  const h = s.hippos[0];
  run(s, 0.1);
  assert.ok(s.isSolidCh('R') && !s.isSolidCh('U'));
  at(h, 11, 13); run(s, 0.8);
  assert.ok(h.groundedPrev && h.y < 15 * T, 'posé sur le rouge');
  run(s, 1.5);
  assert.ok(!s.isSolidCh('R') && s.isSolidCh('U'), 'échangés');
  assert.ok(h.y > 16 * T, 'le rouge a disparu : on tombe');
  assert.deepEqual(s.snapshot().bk.length, 2);
});

test('bousier : le toucher tue, lui retomber dessus l\'écrase, un prout l\'assomme', () => {
  const L = flat({ enemies: [beetle(10, 20, 20, 0)] });
  // contact de côté
  let s = mk(L); let h = s.hippos[0];
  at(h, 8, 19); s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 }); run(s, 1.5);
  assert.ok(h.dead || h.stats.deaths > 0, 'touché de côté');
  // retomber dessus
  s = mk(L); h = s.hippos[0];
  at(h, 10, 15); run(s, 0.7);
  assert.equal(h.stats.deaths, 0, 'pas mort');
  assert.ok(s.enemies[0].stun > 0, 'écrasé');
  assert.ok(s.events.length >= 0);
  // prout dessus
  s = mk(L); h = s.hippos[0];
  at(h, 12, 19); run(s, 0.3);
  fart(s, 'p0', 1, -0.3, 0.2);
  assert.ok(s.enemies[0].stun > 0, 'assommé par le prout');
  run(s, 0.5);
  assert.equal(h.stats.deaths, 0);
});

test('guêpe : elle vole et pique', () => {
  const s = mk(flat({ enemies: [wasp(20, 17, 3, 1, 2)] }));
  const y0 = s.enemies[0].ey;
  run(s, 0.4);
  assert.ok(Math.abs(s.enemies[0].ex - s.enemies[0].x) > 10 || s.enemies[0].ey !== y0, 'elle bouge');
  const h = s.hippos[0];
  for (let i = 0; i < 240 && !h.stats.deaths; i++) { h.x = s.enemies[0].ex + 25; h.y = s.enemies[0].ey; h.vx = h.vy = 0; s.step(DT); }
  assert.equal(h.stats.deaths, 1, 'piqué');
});

test('canon : les boulets tuent, un prout les détruit', () => {
  const L = flat({ cannons: [cannon(30, 19, -1, 0, 1, 0.9)] });
  let s = mk(L); let h = s.hippos[0];
  at(h, 20, 19); run(s, 2.5);
  assert.ok(h.stats.deaths >= 1, 'touché par un boulet');
  s = mk(L); h = s.hippos[0];
  at(h, 22, 19); run(s, 0.2);
  assert.equal(s.shots.length, 1);
  const sx = s.shots[0].x;
  for (let i = 0; i < 120 && s.shots.length && s.shots[0].x > h.x + 60; i++) s.step(DT);
  fart(s, 'p0', -1, 0, 0.05);
  assert.equal(s.shots.filter(sh => Math.abs(sh.x - h.x) < 4 * T).length, 0, 'boulet détruit ' + JSON.stringify(s.shots.map(q => q.x / T)) + ' ' + h.x / T + ' ' + sx / T);
  assert.equal(h.stats.deaths, 0);
});

test('anneau turbo : relance vers le haut et redonne du gaz', () => {
  const s = mk(flat({ rings: [c(10, 15)] }));
  const h = s.hippos[0];
  at(h, 10, 13); h.vy = 300; h.gas = 10; s.step(DT); s.step(DT);
  run(s, 0.2);
  assert.ok(h.vy < -400, 'relancé ' + h.vy);
  assert.ok(h.gas > 30, 'gaz');
});

test('boule de bouse : elle avance, écrase les traînards, recule si tout le monde tombe', () => {
  const s = mk(flat({ chase: { x: 0, speed: 200, pause: 0 }, checkpoints: [c(3, 19), c(30, 19)] }), 2);
  const [a, b] = s.hippos;
  at(a, 40, 19); at(b, 5, 19);
  run(s, 1.5);
  assert.ok(s.chase > 4 * T, 'elle avance');
  assert.ok(b.stats.deaths >= 1, 'le traînard est écrasé');
  assert.ok(!a.dead);
  run(s, 1.2);
  assert.ok(!b.dead && b.x > s.chase + 2 * T, 'il revient sur son copain');
  at(a, 2, 19); at(b, 2, 19); s.chase = 20 * T; run(s, 0.1);
  assert.ok(s.chase < 3 * T, 'la boule recule derrière le drapeau');
});

test('corde : plus longue à 4, attachée de gauche à droite', () => {
  assert.ok(ropeLen(4) > ropeLen(2));
  const s = mk(flat({ rope: true }), 4);
  const xs = [5, 25, 10, 20];
  s.hippos.forEach((h, i) => at(h, xs[i], 19));
  run(s, 2);
  const sorted = s.hippos.map(h => h.x).sort((p, q) => p - q);
  for (let i = 0; i + 1 < 4; i++) assert.ok(sorted[i + 1] - sorted[i] <= ropeLen(4) + 5, 'chaque voisin à portée de corde');
  assert.ok(sorted[3] - sorted[0] > 2 * ropeLen(2), 'l\'équipe peut s\'étaler bien plus qu\'avant');
});

test('les nouveaux niveaux ont leurs ennemis et pièges, et une sauvegarde complète', () => {
  const names = LEVELS.map(f => f().name);
  for (const n of ['Les Bousiers', 'Le Rythme', 'Le Pont qui S\'effondre', 'La Boule de Bouse']) assert.ok(names.includes(n), n);
  for (const L of LEVELS.map(f => f()).filter(L => L.enemies || L.cannons || L.chase || L.blink)) {
    const s = mk(L, 2); run(s, 3);
    const t = Sim.load(L, s.save()); run(t, 1);
    assert.equal(t.enemies.length, (L.enemies || []).length, L.name);
    assert.ok(JSON.stringify(t.snapshot()).length < 4000, L.name + ' : instantané raisonnable');
  }
});
