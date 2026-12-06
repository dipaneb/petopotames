// Niveaux 5 à 14 : nouvelles mécaniques (champignons, glace, plateformes mobiles,
// pics au plafond, portes à plusieurs boutons, sauvegarde) et énigmes "prévues".
// La faisabilité complète de chaque niveau est vérifiée par le solveur : npm run solve
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, R } from '../js/sim.js';
import { LEVELS, LEVEL_NAMES, RIVER_START } from '../js/levels.js';
import { T } from '../js/level.js';

const DT = 1 / 60;
const run = (s, secs, fn) => { for (let i = 0; i < secs * 60; i++) { fn && fn(i); s.step(DT); } };
function mk(lv, n = 1) { const s = new Sim(LEVELS[lv]()); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i); return s; }
const tp = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };
const walk = (s, ax, secs, id = 'p0') => { const h = s.hippos.find(h => h.id === id); s.setInput(id, { ...h.inp, ax, ay: 0 }); run(s, secs); s.setInput(id, { ...h.inp, ax: 0 }); };
const P = h => `x=${(h.x / T).toFixed(1)} y=${(h.y / T).toFixed(1)}`;

test('24 niveaux d\'aventure + 4 rivières, tous bien formés', () => {
  assert.equal(RIVER_START, 28);
  assert.equal(LEVEL_NAMES.length, LEVELS.length);
  for (let i = 0; i < RIVER_START; i++) {
    const L = LEVELS[i]();
    assert.equal(L.index, i);
    assert.equal(L.tiles.length, L.h, L.name);
    for (const r of L.tiles) assert.equal(r.length, L.w, L.name);
    assert.ok(L.tiles.join('').includes('E'), L.name + ' : pas de boue');
    // checkpoints, haricots et melons hors des murs
    const s = new Sim(L);
    for (const p of [...L.checkpoints, ...L.beans, ...L.melons, ...(L.goldBeans || []), ...(L.chilis || []), ...(L.potions || [])]) {
      const ch = s.tileAt(Math.floor(p.x / T), Math.floor(p.y / T));
      assert.ok(!s.isSolidCh(ch), `${L.name} : objet dans un mur en ${(p.x / T) | 0},${(p.y / T) | 0}`);
    }
    // chaque bouton a sa porte dans la grille
    for (const p of L.plates) {
      assert.ok(L.tiles.join('').includes(p.id), L.name + ' bouton ' + p.id);
      assert.ok(L.tiles.join('').includes(p.door), L.name + ' porte ' + p.door);
    }
  }
});

test('les 4 hippos réapparaissent hors des murs à chaque checkpoint', () => {
  for (let i = 0; i < RIVER_START; i++) {
    const s = mk(i, 4);
    s.level.checkpoints.forEach((cp, k) => {
      s.cp = k;
      for (const h of s.hippos) {
        s.placeAtCheckpoint(h);
        assert.ok(s.freeAt(h.x, h.y), `${s.level.name} cp ${k} hippo ${h.id} ${P(h)}`);
      }
    });
  }
});

test('champignon : rebond, sauf en maintenant ↓', () => {
  const s = mk(4); const h = s.hippos[0];
  tp(h, 6, 20); run(s, 0.4);
  walk(s, 1, 0.9);
  let top = h.y; run(s, 1, () => { top = Math.min(top, h.y); });
  assert.ok(top < 13 * T, 'rebond haut : ' + (top / T).toFixed(1));
  // ↓ maintenu : on reste posé
  const s2 = mk(4); const h2 = s2.hippos[0];
  tp(h2, 9, 19); s2.setInput('p0', { ax: 0, ay: 1, fp: 0, fr: 0 });
  run(s2, 1.5);
  assert.ok(h2.grounded && h2.y < 21 * T && h2.y > 20 * T, 'posé sur le champignon ' + P(h2));
});

test('N5 : le champignon mène à la corniche', () => {
  const s = mk(4); const h = s.hippos[0];
  tp(h, 6, 20); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  // on file à droite pendant le rebond, puis on relâche au-dessus de la corniche
  for (let i = 0; i < 240; i++) {
    s.step(DT);
    if (h.x > 14 * T) s.setInput('p0', { ax: 0, ay: 0, fp: 0, fr: 0 });
  }
  assert.ok(h.grounded && h.y < 13 * T && h.x > 12 * T, 'sur la corniche ' + P(h));
});

test('glace : on glisse longtemps', () => {
  const s = mk(5); const h = s.hippos[0];
  tp(h, 15, 20); run(s, 0.5);
  walk(s, 1, 1);
  const x0 = h.x; run(s, 0.5);
  assert.ok(h.x - x0 > 40, 'glisse encore après avoir lâché : ' + (h.x - x0).toFixed(0));
  // sur la terre on s'arrête net
  const s2 = mk(5); const h2 = s2.hippos[0];
  tp(h2, 2, 20); run(s2, 0.5);
  walk(s2, 1, 0.4);
  const x1 = h2.x; run(s2, 0.5);
  assert.ok(h2.x - x1 < 20, 'arrêt net sur la neige');
});

test('N6 : la caisse glisse jusqu\'au bouton et ouvre la porte', () => {
  const s = mk(5); const h = s.hippos[0];
  tp(h, 66, 20); run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 6 && !s.doors.A.open; i++) s.step(DT);
  assert.ok(s.doors.A.open, 'porte A ; caisse x=' + (s.crates[0].x / T).toFixed(1));
});

test('plateforme mobile : on est emporté dessus', () => {
  const s = mk(6); const h = s.hippos[0];
  const m = s.movers[0];
  h.x = m.x; h.y = m.y - m.hh - R - 1; h.vx = h.vy = 0;
  const xs = [];
  run(s, 3, () => xs.push(h.x - m.x));
  assert.ok(!h.dead && h.grounded, 'toujours dessus ' + P(h));
  assert.ok(Math.max(...xs.map(Math.abs)) < 6, 'reste au même endroit de la plateforme');
  assert.ok(Math.abs(m.x - m.x0) > 40, 'la plateforme a bougé');
  // ascenseur vertical
  const m2 = s.movers[1];
  h.x = m2.x; h.y = m2.y - m2.hh - R - 1; h.vx = h.vy = 0;
  let minY = h.y; run(s, 4, () => { minY = Math.min(minY, h.y); });
  assert.ok(!h.dead && minY < 11 * T, 'monté avec l\'ascenseur ' + (minY / T).toFixed(1));
});

test('pics au plafond', () => {
  const s = mk(11); const h = s.hippos[0];
  tp(h, 43, 8); h.vy = -400;
  run(s, 0.3);
  assert.ok(h.stats.deaths === 1, 'piqué');
});

test('N9 : deux caisses sur le bouton lourd, puis la caisse de l\'étagère', () => {
  const s = mk(8); const h = s.hippos[0];
  tp(h, 4, 20); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 8 && !s.doors.B.open; i++) s.step(DT);
  assert.ok(s.doors.B.open, 'porte B, poids=' + s.plates[0].load);
  // la caisse de l'étagère poussée dans le vide
  tp(h, 37, 14); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 6 && !s.doors.A.open; i++) s.step(DT);
  assert.ok(s.doors.A.open, 'porte A, caisse x=' + (s.crates[2].x / T).toFixed(1));
});

test('N9 : petit prout sous le plafond bas', () => {
  const s = mk(8); const h = s.hippos[0];
  tp(h, 58, 20); run(s, 0.3);
  s.setInput('p0', { ax: 0.4, ay: -1, fp: 1, fr: 0 }); run(s, 0.45);
  s.setInput('p0', { ax: 0.4, ay: -1, fp: 1, fr: 1 }); s.step(DT);
  s.setInput('p0', { ax: 1, ay: 0, fp: 1, fr: 1 }); run(s, 1.2);
  assert.ok(h.y < 18 * T && h.x > 61 * T, 'sur la marche ' + P(h));
});

test('N11 : une caisse tient la porte, deux boutons pour une porte', () => {
  const s = mk(10); const h = s.hippos[0];
  tp(h, 3, 20); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 4 && !s.doors.A.open; i++) s.step(DT);
  assert.ok(s.doors.A.open, 'porte A ouverte par la caisse');
  run(s, 2);
  assert.ok(s.doors.A.open, 'reste ouverte tant que la caisse est dessus');
  // l'autre bouton de la même porte marche aussi
  const s2 = mk(10); const h2 = s2.hippos[0];
  tp(h2, 23, 20); run(s2, 0.5);
  assert.ok(s2.doors.A.open, 'bouton c');
});

test('N11 : bouton poids 3 = 2 caisses + 1 hippo', () => {
  const s = mk(10); const h = s.hippos[0];
  tp(h, 62, 20); run(s, 0.3);
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  for (let i = 0; i < 60 * 8 && !s.doors.B.open; i++) s.step(DT);
  assert.ok(s.doors.B.open, 'porte B, poids=' + s.plates[2].load);
});

test('N10 : casser le sol fissuré pour descendre', () => {
  const s = mk(9); const h = s.hippos[0];
  tp(h, 26, 7); h.x += 20; run(s, 0.4);
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 0 }); run(s, 0.8);
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 1 }); run(s, 2.5);
  assert.ok(h.y > 9 * T && !h.dead, 'tombé à l\'étage 2 ' + P(h));
});

test('N14 : mur fissuré, caisse, bouton, porte', () => {
  const s = mk(13); const h = s.hippos[0];
  tp(h, 49, 15); run(s, 0.4);
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 0 }); run(s, 1);
  s.setInput('p0', { ax: -1, ay: 0, fp: 1, fr: 1 }); run(s, 0.6);
  assert.equal(s.grid[12][50], '.', 'mur cassé');
  tp(h, 45, 15); h.x += 4; run(s, 0.4);
  s.setInput('p0', { ax: 1, ay: 0, fp: 1, fr: 1 });
  for (let i = 0; i < 60 * 8 && !s.doors.A.open; i++) s.step(DT);
  assert.ok(s.doors.A.open, 'caisse x=' + (s.crates[0].x / T).toFixed(1));
});

test('sauvegarde / reprise : la partie continue à l\'identique', () => {
  const s = mk(6, 2);
  run(s, 2.3, i => s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 }));
  const s2 = Sim.load(s.level, s.save());
  run(s, 1); run(s2, 1);
  for (let k = 0; k < 2; k++) {
    assert.ok(Math.abs(s.hippos[k].x - s2.hippos[k].x) < 1e-6 && Math.abs(s.hippos[k].y - s2.hippos[k].y) < 1e-6, 'hippo ' + k);
  }
  assert.equal(s.movers[0].x, s2.movers[0].x);
  // charger deux fois la même sauvegarde ne mélange rien
  const st = s.save();
  const a = Sim.load(s.level, st), b = Sim.load(s.level, st);
  a.hippos[0].stats.farts = 99;
  assert.equal(b.hippos[0].stats.farts, s.hippos[0].stats.farts);
});

test('debout sur un copain qui marche : on avance avec lui', () => {
  const s = mk(0, 2);
  const [a, b] = s.hippos;
  tp(a, 5, 20); tp(b, 5, 19); b.y = a.y - 2 * R - 1;
  run(s, 0.5);
  const x0 = b.x;
  s.setInput('p0', { ax: 1, ay: 0, fp: 0, fr: 0 });
  run(s, 0.4);
  assert.ok(b.x - x0 > 40, 'emporté : ' + (b.x - x0).toFixed(0));
});
