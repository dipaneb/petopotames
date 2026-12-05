import test from 'node:test';
import assert from 'node:assert/strict';
import { RiverSim, buildRiver, centerY, widthAt, crocY } from '../js/river/sim.js';

const DT = 1 / 60;
const mk = n => { const s = new RiverSim({ ...buildRiver(), index: 4 }); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i); return s; };
function botRace(s, ids, secs) {
  const fp = {};
  for (let i = 0; i < secs * 60 && !s.finished; i++) {
    for (const [k, id] of ids.entries()) {
      const h = s.hippos.find(h => h.id === id); fp[id] = fp[id] || 0;
      const ph = (i + k * 13) % 45;
      if (ph === 0) { const ay = Math.max(-1, Math.min(1, (centerY(s.level, h.x + 200) - h.y) / 150)); fp[id]++; s.setInput(id, { ax: 1, ay, fp: fp[id], fr: fp[id] - 1 }); }
      if (ph === 25) s.setInput(id, { ...h.inp, fr: fp[id] });
    }
    s.step(DT); s.events.length = 0;
  }
}

test('compte à rebours : personne ne bouge avant le départ', () => {
  const s = mk(2);
  s.setInput('p0', { ax: 1, ay: 0, fp: 1, fr: 1 });
  for (let i = 0; i < 120; i++) s.step(DT);
  assert.ok(s.countdown > 0 && s.hippos[0].x < s.level.startX);
});

test('des bots qui pètent finissent la course en 40-90 s, classés', () => {
  const s = mk(3);
  botRace(s, ['p0', 'p1'], 150);
  assert.ok(s.finished, 'course terminée');
  const st = s.finished.stats;
  assert.equal(st.length, 3);
  assert.deepEqual(st.map(r => r.place), [1, 2, 3]);
  const t = st[0].time;
  assert.ok(t > 40 && t < 90, 'temps du 1er = ' + t);
  assert.equal(st[2].time, null, 'le hippo passif n\'a pas fini (fin de course après le délai)');
});

test('le prout propulse dans la direction visée', () => {
  const s = mk(1); const h = s.hippos[0];
  for (let i = 0; i < 230; i++) s.step(DT);
  const y0 = h.y;
  s.setInput('p0', { ax: 0, ay: 1, fp: 1, fr: 0 }); for (let i = 0; i < 30; i++) s.step(DT);
  s.setInput('p0', { ax: 0, ay: 1, fp: 1, fr: 1 }); for (let i = 0; i < 15; i++) s.step(DT);
  assert.ok(h.y - y0 > 60, 'descendu de ' + (h.y - y0));
});

test('le souffle pousse un autre hippo', () => {
  const s = mk(2); const [a, b] = s.hippos;
  for (let i = 0; i < 230; i++) s.step(DT);
  const L = s.level; a.x = b.x = 800; a.y = centerY(L, 800) - 20; b.y = a.y + 60;
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 0 }); for (let i = 0; i < 40; i++) s.step(DT);
  const by = b.y;
  s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 1 }); for (let i = 0; i < 10; i++) s.step(DT);
  assert.ok(b.y - by > 40, 'b poussé de ' + (b.y - by));
});

test('on reste dans la rivière (rives)', () => {
  const s = mk(1); const h = s.hippos[0];
  for (let i = 0; i < 230; i++) s.step(DT);
  let fp = 0;
  for (let i = 0; i < 600; i++) {
    if (i % 30 === 0) { fp++; s.setInput('p0', { ax: 0, ay: -1, fp, fr: fp - 1 }); }
    if (i % 30 === 10) s.setInput('p0', { ...h.inp, fr: fp });
    s.step(DT);
    const top = centerY(s.level, h.x) - widthAt(s.level, h.x) / 2;
    assert.ok(h.y > top - 2, 'sorti par la rive haute');
  }
});

test('le croco mord et renvoie en arrière', () => {
  const s = mk(1); const h = s.hippos[0];
  for (let i = 0; i < 230; i++) s.step(DT);
  const c = s.level.crocs[0];
  h.x = c.x - 30; h.y = crocY(c, s.raceTime); h.vx = h.vy = 0; h.inv = 0;
  s.step(DT);
  assert.equal(h.stats.bites, 1);
  assert.ok(h.vx < 0 && h.stun > 0);
});

test('la cascade fait voler', () => {
  const s = mk(1); const h = s.hippos[0];
  for (let i = 0; i < 230; i++) s.step(DT);
  const wx = s.level.waterfalls[0];
  h.x = wx - 20; h.y = centerY(s.level, wx); h.vx = 300;
  for (let i = 0; i < 10; i++) s.step(DT);
  assert.ok(h.air > 0);
});

// ------------------------------------------------ Nouvelles rivières
import { LEVELS as ALL, RIVER_START } from '../js/levels.js';
const LEVELS = ALL.slice(RIVER_START - 4); // index 4..7 = les rivières
import { gateCenter, geyserState } from '../js/river/sim.js';
const mkL = (idx, n = 1) => { const s = new RiverSim(LEVELS[idx]()); for (let i = 0; i < n; i++) s.addPlayer('p' + i, 'P' + i); for (let i = 0; i < 230; i++) s.step(DT); return s; };

test('toutes les rivières se finissent avec des bots', () => {
  for (const idx of [4, 5, 6, 7]) {
    const s = new RiverSim(LEVELS[idx]()); s.addPlayer('p0', 'A'); s.addPlayer('p1', 'B');
    botRace(s, ['p0', 'p1'], 150);
    assert.ok(s.finished && s.finished.stats.every(r => r.time !== null), LEVELS[idx]().name);
  }
});

test('Banquise : sur la glace, pas de courant et ça glisse', () => {
  const s = mkL(5); const h = s.hippos[0]; const [a] = s.level.ice[0];
  h.x = a + 300; h.y = centerY(s.level, h.x) + 150; h.vx = 0; h.vy = 0;
  for (let i = 0; i < 60; i++) s.step(DT);
  assert.ok(Math.abs(h.vx) < 5, 'immobile sur la glace (vx=' + h.vx + ')');
  h.vx = 300;
  for (let i = 0; i < 60; i++) s.step(DT);
  assert.ok(h.vx > 250, 'glisse (vx=' + h.vx + ')');
});

test('Banquise : le tourniquet repousse (sur la glace, rien d\'autre ne bouge)', () => {
  const s = mkL(5); const h = s.hippos[0]; const p = s.level.paddles[0];
  h.x = p.x + p.len * 0.8; h.y = p.y + 30; h.vx = 0; h.vy = 0;
  const x0 = h.x, y0 = h.y;
  for (let i = 0; i < 180; i++) s.step(DT);
  assert.ok(Math.hypot(h.x - x0, h.y - y0) > 40, 'déplacé de ' + Math.hypot(h.x - x0, h.y - y0));
});

test('Jungle : le geyser envoie en l\'air', () => {
  const s = mkL(6); const h = s.hippos[0]; const g = s.level.geysers[0];
  for (let i = 0; i < 60 * 4 && h.air <= 0; i++) { h.x = g.x; h.y = g.y; h.vx = h.vy = 0; s.step(DT); }
  assert.ok(h.air > 0);
});

test('Jungle : la flèche turbo accélère, les algues ralentissent', () => {
  const s = mkL(6); const h = s.hippos[0]; const bo = s.level.boosts[0];
  h.x = bo.x - 30; h.y = bo.y; h.vx = 100; h.vy = 0;
  for (let i = 0; i < 3; i++) s.step(DT);
  assert.ok(Math.hypot(h.vx, h.vy) > 600, 'turbo');
  const al = s.level.algae[0];
  h.x = al.x; h.y = al.y; h.vx = 400; h.vy = 0;
  for (let i = 0; i < 30; i++) s.step(DT);
  assert.ok(Math.hypot(h.vx, h.vy) < 150, 'collé dans les algues');
});

test('Barrage : le mur bloque, le trou laisse passer', () => {
  const s = mkL(7); const h = s.hippos[0]; const g = s.level.gates[0];
  const t = s.raceTime, gy = gateCenter(s.level, g, t);
  const c = centerY(s.level, g.x), half = widthAt(s.level, g.x) / 2;
  // vers le mur (loin du trou)
  const wallY = gy > c ? c - half * 0.7 : c + half * 0.7;
  h.x = g.x - 80; h.y = wallY; h.vx = 500; h.vy = 0;
  for (let i = 0; i < 15; i++) { s.step(DT); h.y = gateCenter(s.level, g, s.raceTime) > c ? c - half * 0.7 : c + half * 0.7; }
  assert.ok(h.x < g.x, 'bloqué par le barrage');
  // dans le trou
  h.x = g.x - 60; h.vx = 600; h.vy = 0;
  for (let i = 0; i < 15; i++) { h.y = gateCenter(s.level, g, s.raceTime); s.step(DT); }
  assert.ok(h.x > g.x + 20, 'passé par le trou');
});

test('Barrage : le piment donne des prouts de feu (plus forts)', () => {
  const run = fire => {
    const s = mkL(7); const h = s.hippos[0];
    h.x = 1200; h.y = centerY(s.level, 1200); h.vx = h.vy = 0; h.fire = fire;
    s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 0 }); s.step(DT);
    s.setInput('p0', { ax: 0, ay: -1, fp: 1, fr: 1 }); s.step(DT);
    return -h.vy;
  };
  assert.ok(run(5) > run(0) * 1.3);
  const s = mkL(7); const h = s.hippos[0]; const c = s.chilis[0];
  h.x = c.x; h.y = c.y; s.step(DT);
  assert.ok(h.fire > 0, 'piment ramassé');
});
