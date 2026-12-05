// Solveur automatique : explore un niveau en essayant marches, attentes et prouts depuis chaque
// situation atteinte (recherche en largeur). Chaque situation est une sauvegarde complète de la
// simulation (caisses, portes, plateformes mobiles, murs cassés…), donc les énigmes comptent aussi.
import { Sim } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { T } from '../js/level.js';

const DT = 1 / 60;
const AIMS = [];
for (const ax of [-1, -0.6, -0.3, 0, 0.3, 0.6, 1]) for (const ay of [-1, -0.6, -0.25, 0]) if (ax || ay) AIMS.push([ax, ay]);
const HOLDS = [0, 0.25, 0.5, 0.75, 1];

export function makeSim(idx, { openDoors = false, noCracks = false } = {}) {
  const L = LEVELS[idx]();
  if (noCracks) L.tiles = L.tiles.map(r => r.replace(/X/g, '.'));
  const s = new Sim(L);
  s.addPlayer('p', 'P');
  if (openDoors) for (const p of s.plates) p.latched = true;
  return s;
}

function relV(h) {
  const sp = h.supportPrev;
  return sp && sp.kind === 'mover' ? [h.vx - sp.vx, h.vy - sp.vy] : [h.vx, h.vy];
}
export function settle(s, h, maxSecs) {
  let calm = 0, air = 0;
  for (let i = 0; i < maxSecs * 60; i++) {
    s.step(DT);
    if (h.dead || s.finished) return;
    // au-dessus d'un champignon : on maintient ↓ pour s'y poser (comme un joueur)
    const under = s.tileAt(Math.floor(h.x / T), Math.floor((h.y + 17 + 6) / T));
    if (under === 'M' && h.vy >= 0 && h.inp.ay !== 1) s.setInput('p', { ...h.inp, ay: 1 });
    // on lâche le joystick en touchant le sol (sinon on continuerait à marcher)
    if (!h.groundedPrev) air++;
    else if (air > 3 && h.inp.ax) s.setInput('p', { ...h.inp, ax: 0 });
    // flotter immobile dans un ventilo compte comme une position
    if (!h.groundedPrev && Math.abs(h.vy) < 40 && Math.abs(h.vx) < 30 && (s.level.vents || []).some(v => h.x > v.x0 && h.x < v.x1 && h.y < v.bot && h.y > v.top - 40)) { if (++calm > 40) return true; continue; }
    const [vx, vy] = relV(h);
    if (h.groundedPrev && Math.abs(vy) < 5 && Math.abs(vx) < 30) { if (++calm > 6) return true; } else calm = 0;
  }
  return false;
}

// Une action : marcher, attendre ou péter (éventuellement un 2e prout au sommet du saut)
export function act(s, h, a) {
  let fp = h.inp.fp, fr = h.inp.fr;
  if (a[0] === 'walk') {
    s.setInput('p', { ax: a[1], ay: 0, fp, fr });
    for (let i = 0; i < a[2] * 60; i++) { s.step(DT); if (h.dead) return null; }
    s.setInput('p', { ax: 0, ay: 0, fp, fr });
  } else if (a[0] === 'wait') {
    for (let i = 0; i < a[1] * 60; i++) { s.step(DT); if (h.dead) return null; }
  } else {
    const [, ax, ay, hold, second] = a;
    s.setInput('p', { ax, ay, fp: ++fp, fr });
    for (let i = 0; i < hold * 60; i++) s.step(DT);
    s.setInput('p', { ax, ay, fp, fr: ++fr }); s.step(DT);
    s.setInput('p', { ax: Math.sign(ax), ay: 0, fp, fr });
    if (second) {
      for (let i = 0; i < 90 && h.vy < 0 && !h.dead; i++) s.step(DT);
      s.setInput('p', { ax: second[0], ay: second[1], fp: ++fp, fr });
      for (let i = 0; i < second[2] * 60; i++) s.step(DT);
      s.setInput('p', { ax: second[0], ay: second[1], fp, fr: ++fr }); s.step(DT);
      s.setInput('p', { ax: Math.sign(second[0]), ay: 0, fp, fr });
    }
  }
  const ok = settle(s, h, 4);
  if (s.finished) return 'win';
  if (!ok || h.dead) return null;
  return h;
}

function actions({ doubles = true, waits = false }) {
  const out = [['walk', -1, 0.12], ['walk', 1, 0.12], ['walk', -1, 0.35], ['walk', 1, 0.35], ['walk', -1, 1], ['walk', 1, 1]];
  if (waits) out.push(['wait', 0.7], ['wait', 1.5], ['wait', 3]);
  for (const [ax, ay] of AIMS) for (const hold of HOLDS) out.push(['fart', ax, ay, hold]);
  if (doubles) for (const ax of [-0.5, 0, 0.5]) for (const ax2 of [-1, -0.5, 0, 0.5, 1]) out.push(['fart', ax, -1, 0.6, [ax2, -1, 0.6]]);
  return out;
}

// Recherche : renvoie {win, visited, path, seen}
export function solve(idx, opts = {}) {
  const { maxNodes = 600, prepare } = opts;
  const base = makeSim(idx, opts);
  prepare && prepare(base);
  const L = base.level;
  settle(base, base.hippos[0], 2);
  const key = s => {
    const h = s.hippos[0];
    return `${Math.floor(h.x / (T / 2))},${Math.floor(h.y / T)}|${Object.values(s.doors).map(d => d.open ? 1 : 0).join('')}${s.plates.map(p => p.latched ? 1 : 0).join('')}|${s.broken.length}`;
  };
  const seen = new Map([[key(base), []]]);
  const queue = [{ st: base.save(), path: [] }];
  const acts = actions(opts);
  let n = 0;
  while (queue.length && n < maxNodes) {
    const node = queue.shift(); n++;
    for (const a of acts) {
      const s = Sim.load(L, node.st);
      const h = s.hippos[0];
      if (h.groundedPrev) h.gas = 100;     // on peut toujours attendre que le gaz remonte au sol
      const r = act(s, h, a);
      if (r === 'win') return { win: true, visited: seen.size, path: [...node.path, a] };
      if (!r) continue;
      const k = key(s);
      if (seen.has(k)) continue;
      seen.set(k, [...node.path, a]);
      queue.push({ st: s.save(), path: [...node.path, a] });
    }
  }
  return { win: false, visited: seen.size, seen };
}

export function farthest(r) {
  const pts = [...r.seen.keys()].map(k => k.split('|')[0].split(',').map(Number)).map(([x, y]) => [x / 2, y]);
  const mx = Math.max(...pts.map(p => p[0]));
  return `x=${mx} (y=${[...new Set(pts.filter(p => p[0] === mx).map(p => p[1]))].join('/')})`;
}

// Exécution directe : node tests/solver.mjs 4 5 6 …
if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = process.argv.slice(2).map(Number);
  for (const i of ids) {
    const t0 = Date.now();
    const L = LEVELS[i]();
    const r = solve(i, { maxNodes: +(process.env.NODES || 1500), waits: !!(L.movers && L.movers.length) });
    console.log(`${i} ${L.name}: ${r.win ? 'OK en ' + r.path.length + ' actions' : 'BLOQUÉ — le plus loin : ' + farthest(r)} (${r.visited} situations, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
