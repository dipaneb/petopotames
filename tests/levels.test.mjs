// Vérifie que chaque passage des niveaux 2 à 4 est faisable, en cherchant
// automatiquement des prouts (direction + durée de charge) qui marchent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, R } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { T } from '../js/level.js';

const DT = 1 / 60;
const run = (s, secs, fn) => { for (let i = 0; i < secs * 60; i++) { fn && fn(i); s.step(DT); } };
function mk(lv) { const s = new Sim(LEVELS[lv]()); s.addPlayer('p0', 'P'); return s; }
const tp = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };

// Essaie toutes les combinaisons ; `ok(h, s)` dit si on est arrivé.
// Cherche les sauts qui marchent. Au joystick : tous les angles. Au clavier : 8 directions
// (« k » dans le résultat), en se dirigeant ensuite en l'air avec ← / → (keySteer).
function findJumps(lv, start, ok, { secs = 2.5, setup, steer = 0 } = {}) {
  const wins = [];
  const tries = [];
  for (const ax of [-1, -0.5, -0.25, 0, 0.25, 0.5, 1]) for (const ay of [-1, -0.6, -0.3, 0]) tries.push([ax, ay, steer]);
  for (const ax of [-1, 0, 1]) for (const ay of [-1, 0]) for (const st of [-1, 0, 1]) tries.push([ax, ay, st, 'k']);
  for (const [ax, ay, steer, k] of tries)
    for (let hold = 0; hold <= 1.01; hold += 0.1) {
      if (ax === 0 && ay === 0) continue;
      const s = mk(lv); const h = s.hippos[0];
      setup && setup(s);
      tp(h, start[0], start[1]); run(s, 0.4);
      if (start[2]) { h.x += start[2]; }
      s.setInput('p0', { ax, ay, fp: 1, fr: 0 }); run(s, hold);
      s.setInput('p0', { ax, ay, fp: 1, fr: 1 }); s.step(DT);
      s.setInput('p0', { ax: steer, ay: 0, fp: 1, fr: 1 });
      let good = false;
      for (let i = 0; i < secs * 60; i++) { s.step(DT); if (h.dead) break; if (ok(h, s)) { good = true; break; } }
      if (good) wins.push(`${k || ''}${ax},${ay},${hold.toFixed(1)}`);
    }
  return wins;
}
const report = (name, w) => {
  const k = w.filter(x => x[0] === 'k').length;
  console.log(`  ${name}: ${w.length - k} combinaisons OK au joystick, ${k} au clavier`);
  assert.ok(w.length - k >= 3, name + ' trop dur / impossible');
  assert.ok(k >= 2, name + ' : trop dur / impossible au clavier');
};

test('tous les niveaux sont rectangulaires', () => {
  for (const L of LEVELS.map(f => f()).filter(L => L.tiles)) {
    for (const r of L.tiles) assert.equal(r.length, L.w, L.name);
    assert.equal(L.tiles.length, L.h, L.name);
  }
});

// ------------------------------------------------ Niveau 2
test('N2 : le ventilo monte sur la corniche', () => {
  const s = mk(1); const h = s.hippos[0];
  run(s, 0.5);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 5);
  assert.ok(h.y < 12 * T && h.x > 12 * T, `x=${h.x / T} y=${h.y / T}`);
});
test('N2 : nénuphars', () => {
  const onPad = (x0, x1) => h => h.grounded && h.x > x0 * T && h.x < (x1 + 1) * T && h.y < 14 * T;
  report('corniche → nénuphar 1', findJumps(1, [29, 11], onPad(34, 36)));
  report('nénuphar 1 → 2', findJumps(1, [35, 13], onPad(41, 43)));
  report('nénuphar 2 → 3', findJumps(1, [42, 13], onPad(48, 50)));
  report('nénuphar 3 → rive', findJumps(1, [49, 13], h => h.grounded && h.x > 55 * T && h.y < 12 * T));
});
test('N2 : ascenseur à caisse (souffle) puis bouton', () => {
  const s = mk(1); const h = s.hippos[0]; const cr = s.crates[0];
  const P = () => `caisse x=${(cr.x / T).toFixed(1)} y=${(cr.y / T).toFixed(1)} hippo x=${(h.x / T).toFixed(1)} y=${(h.y / T).toFixed(1)}`;
  tp(h, 65, 20); run(s, 0.4);
  // 1. pousser la caisse sur le ventilo
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 6 && cr.x < 70.8 * T; i++) s.step(DT);
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 }); run(s, 1.5);
  assert.ok(cr.y < 10 * T, 'la caisse flotte ' + P());
  // 2. monter dans le courant d'air à gauche de la caisse
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 }); run(s, 0.25);     // (entrées clavier uniquement)
  s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 }); run(s, 1);
  // 3. prout vers la gauche : le souffle pousse la caisse sur la corniche
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 0 }); run(s, 0.5);
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 1 }); run(s, 1);
  assert.ok(cr.x > 73.5 * T && cr.y < 10 * T, 'caisse sur la corniche ' + P());
  assert.ok(s.plates[0].pressed && s.doors.A.open, 'caisse sur le bouton ' + P());
  // 4. revenir par le ventilo et filer jusqu'à l'arrivée
  for (let i = 0; i < 60 * 15 && h.x < 85 * T; i++) {
    if (h.x > 73 * T && h.x < 78 * T && h.grounded && h.inp.fp === 1) {
      s.setInput('p0', { ax: 0, ay: -1, fp: 2, fr: 1 }); s.step(DT); s.step(DT);
      s.setInput('p0', { ax: 0, ay: -1, fp: 2, fr: 2 }); s.step(DT);
    }
    s.setInput('p0', { ...h.inp, ax: 1, ay: 0 });
    s.step(DT);
  }
  assert.ok(h.x > 85 * T, 'passé la porte ' + P());
  assert.ok(s.doors.A.open);
});
// ------------------------------------------------ Niveau 3
test('N3 : la torche donne un super prout', () => {
  report('torche → corniche', findJumps(2, [14, 22], h => h.y < 9 * T && h.x > 16 * T, { steer: 1, secs: 3 }));
  // sans torche c'est impossible
  const w = findJumps(2, [8, 22], h => h.y < 9 * T && h.x > 16 * T, { steer: 1, secs: 3 });
  assert.equal(w.length, 0, 'sans torche ça ne devrait pas passer');
});
test('N3 : casser le sol fissuré', () => {
  const s = mk(2); const h = s.hippos[0];
  tp(h, 42, 8); h.x += 20; run(s, 0.4);
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 0 }); run(s, 1);
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 1 }); run(s, 3);
  assert.ok(h.y > 20 * T && !h.dead, 'tombé dans la grotte y=' + h.y / T);
});
test('N3 : deux caisses sur le bouton lourd', () => {
  const s = mk(2); const h = s.hippos[0];
  tp(h, 48, 22); run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 10 && !s.doors.B.open; i++) s.step(DT);
  assert.ok(s.doors.B.open, `charge=${s.plates[0].load} caisses=${s.crates.map(c => (c.x / T).toFixed(1))}`);
});
test('N3 : fosse à pics avec la torche', () => {
  report('torche → au-delà des pics', findJumps(2, [77, 22], h => h.grounded && h.x > 92 * T, { secs: 3 }));
});

// ------------------------------------------------ Niveau 4
const inCol = x => h => h.x > x * T && h.x < (x + 2) * T && h.y < 18 * T;
test('N4 : ventilos au-dessus de la lave', () => {
  report('départ → ventilo 1', findJumps(3, [10, 20], inCol(18), { secs: 3 }));
  report('ventilo 1 → 2', findJumps(3, [18, 13, 20], inCol(26), { secs: 3 }));
  report('ventilo 2 → 3', findJumps(3, [26, 13, 20], inCol(34), { secs: 3 }));
  report('ventilo 3 → plateau', findJumps(3, [34, 13, 20], h => h.grounded && h.x > 41 * T, { secs: 3 }));
});
test('N4 : mur fissuré, caisse, bouton, porte', () => {
  const s = mk(3); const h = s.hippos[0];
  tp(h, 47, 17); run(s, 0.4);
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 0 }); run(s, 1);
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 1 }); run(s, 0.6);
  assert.equal(s.grid[15][48], '.', 'mur cassé');
  tp(h, 43, 17); run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: 0, fp: 1, fr: 1 });
  for (let i = 0; i < 60 * 8 && !s.doors.A.open; i++) s.step(DT);
  assert.ok(s.doors.A.open, 'caisse x=' + s.crates[0].x / T);
});
test('N4 : torche pour le grand mur', () => {
  report('torche → haut du mur', findJumps(3, [70, 17], h => h.grounded && h.y < 4 * T && h.x > 71 * T, { steer: 1, secs: 3 }));
});
test('N4 : descente au-dessus des pics', () => {
  report('mur → après les pics', findJumps(3, [79, 3], h => h.grounded && h.x > 97 * T && h.y > 20 * T, { secs: 4 }));
});
test('N4 : caisse + hippo sur le bouton lourd, puis victoire', () => {
  const s = mk(3); const h = s.hippos[0];
  tp(h, 98, 22); run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 8 && !s.doors.B.open; i++) s.step(DT);
  assert.ok(s.doors.B.open, `charge=${s.plates[1].load}`);
  s.setInput('p0', { ax: 1, ay: -1, fp: 1, fr: 0 }); run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: -1, fp: 1, fr: 1 }); run(s, 0.1);
  s.setInput('p0', { ax: 1, ay: 0, fp: 1, fr: 1 }); run(s, 4);
  assert.ok(s.finished, 'victoire ; x=' + h.x / T);
});
