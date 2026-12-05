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
