// Solveur automatique : explore un niveau en essayant marches, attentes et prouts depuis chaque
// situation atteinte (recherche en largeur). Chaque situation est une sauvegarde complète de la
// simulation (caisses, portes, plateformes mobiles, murs cassés…), donc les énigmes comptent aussi.
import { Sim } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { T } from '../js/level.js';

const DT = 1 / 60;
// KEYS=1 : seulement ce qu'on peut faire au clavier (8 directions, pas d'angle intermédiaire)
const KEYS = !!process.env.KEYS;
const XS = KEYS ? [-1, 0, 1] : [-1, -0.6, -0.3, 0, 0.3, 0.6, 1];
const AIMS = [];
for (const ax of XS) for (const ay of (KEYS ? [-1, 0] : [-1, -0.6, -0.25, 0])) if (ax || ay) AIMS.push([ax, ay]);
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
    // dans l'eau : flotter calmement compte aussi
    if (h.zone === 'water' && Math.abs(h.vy) < 100 && Math.abs(h.vx) < 40) { if (++calm > 30) return true; continue; }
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
  } else if (a[0] === 'swim') {
    s.setInput('p', { ax: a[1], ay: a[2], fp, fr });
    for (let i = 0; i < a[3] * 60; i++) { s.step(DT); if (h.dead) return null; }
    s.setInput('p', { ax: 0, ay: 0, fp, fr });
  } else if (a[0] === 'chain') {
    // prouts enchaînés : on recharge pendant la montée
    const [, ax, n, hold, steer] = a;
    for (let k = 0; k < n; k++) {
      s.setInput('p', { ax, ay: -1, fp: ++fp, fr });
      for (let i = 0; i < hold * 60; i++) s.step(DT);
      s.setInput('p', { ax, ay: -1, fp, fr: ++fr }); s.step(DT);
      if (h.dead) return null;
    }
    s.setInput('p', { ax: steer ?? Math.sign(ax), ay: 0, fp, fr });
  } else if (a[0] === 'puff') {
    // retenir son prout : on gonfle, on dérive, puis on lâche
    const [, ax, secs] = a;
    s.setInput('p', { ax, ay: -1, fp: ++fp, fr });
    for (let i = 0; i < secs * 60; i++) { s.step(DT); if (h.dead) return null; }
    s.setInput('p', { ax, ay: -1, fp, fr: ++fr }); s.step(DT);
    s.setInput('p', { ax: Math.sign(ax), ay: 0, fp, fr });
  } else if (a[0] === 'fsteer') {
    // Clavier : prout dans une des 8 directions, puis on se dirige en l'air avec ← / → (après un délai)
    const [, ax, ay, hold, steer, delay] = a;
    s.setInput('p', { ax, ay, fp: ++fp, fr });
    for (let i = 0; i < hold * 60; i++) s.step(DT);
    s.setInput('p', { ax, ay, fp, fr: ++fr }); s.step(DT);
    s.setInput('p', { ax: 0, ay: 0, fp, fr });
    for (let i = 0; i < delay * 60; i++) { s.step(DT); if (h.dead) return null; }
    s.setInput('p', { ax: steer, ay: 0, fp, fr });
  } else if (a[0] === 'kdouble') {
    // Clavier : deux prouts rapprochés en se dirigeant entre les deux avec ← / →
    const [, ax1, hold1, t2, ax2, hold2, steer] = a;
    for (const [ax, hold, after] of [[ax1, hold1, t2], [ax2, hold2, 0]]) {
      s.setInput('p', { ax, ay: -1, fp: ++fp, fr });
      for (let i = 0; i < hold * 60; i++) s.step(DT);
      s.setInput('p', { ax, ay: -1, fp, fr: ++fr }); s.step(DT);
      s.setInput('p', { ax: steer, ay: 0, fp, fr });
      for (let i = 0; i < after * 60; i++) { s.step(DT); if (h.dead) return null; }
    }
  } else if (a[0] === 'wait') {
    for (let i = 0; i < a[1] * 60; i++) { s.step(DT); if (h.dead) return null; }
  } else {
    const [, ax, ay, hold, ...more] = a;
    s.setInput('p', { ax, ay, fp: ++fp, fr });
    for (let i = 0; i < hold * 60; i++) s.step(DT);
    s.setInput('p', { ax, ay, fp, fr: ++fr }); s.step(DT);
    s.setInput('p', { ax: Math.sign(ax), ay: 0, fp, fr });
    for (const second of more) {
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

function actions({ doubles = true, waits = false, swim = false, triples = false, puff = false, runs = false }) {
  const out = [['walk', -1, 0.12], ['walk', 1, 0.12], ['walk', -1, 0.35], ['walk', 1, 0.35], ['walk', -1, 1], ['walk', 1, 1]];
  // blocs friables : on ne peut pas s'arrêter dessus, il faut courir d'une traite
  if (runs) out.push(['walk', 1, 2.5], ['walk', 1, 4.5], ['walk', -1, 2.5]);
  if (waits) out.push(['wait', 0.7], ['wait', 1.5], ['wait', 3]);
  if (swim) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const d of [0.5, 1.2]) out.push(['swim', ax, ay, d]);
  for (const [ax, ay] of AIMS) for (const hold of HOLDS) out.push(['fart', ax, ay, hold]);
  // au clavier, l'angle intermédiaire s'obtient en se dirigeant en l'air après le prout
  if (KEYS && doubles) for (const ax1 of [-1, 0, 1]) for (const ax2 of [-1, 0, 1]) for (const steer of [-1, 1]) for (const hold1 of [0.5, 0.9]) for (const t2 of [0.1, 0.3]) for (const hold2 of [0.3, 0.6]) out.push(['kdouble', ax1, hold1, t2, ax2, hold2, steer]);
  if (KEYS) for (const ax of [-1, 0, 1]) for (const steer of [-1, 1]) if (steer !== ax) for (const hold of [0.5, 1]) for (const delay of [0, 0.25]) out.push(['fsteer', ax, -1, hold, steer, delay]);
  if (doubles) for (const ax of (KEYS ? [-1, 0, 1] : [-0.5, 0, 0.5])) for (const ax2 of (KEYS ? [-1, 0, 1] : [-1, -0.5, 0, 0.5, 1])) out.push(['fart', ax, -1, 0.6, [ax2, -1, 0.6]]);
  if (puff) for (const ax of (KEYS ? [0, 1, -1] : [0, 0.5, 1, -0.5, -1])) for (const secs of [2.6, 3.4, 4.2]) out.push(['puff', ax, secs]);
  if (triples) for (const ax of (KEYS ? [-1, 0, 1] : [-0.6, -0.3, 0, 0.3, 0.6])) for (const n of [3, 4, 5]) for (const hold of [0.5, 0.9]) out.push(['chain', ax, n, hold]);
  if (triples && KEYS) for (const steer of [-1, 1]) for (const n of [3, 4, 5]) for (const hold of [0.5, 0.9]) out.push(['chain', 0, n, hold, steer]);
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
    return `${Math.floor(h.x / (T / 2))},${Math.floor(h.y / T)}|${h.size}${h.gold ? 'g' : ''}${h.fire > 0 ? 'f' : ''}|${Object.values(s.doors).map(d => d.open ? 1 : 0).join('')}${s.plates.map(p => p.latched ? 1 : 0).join('')}|${s.broken.length}`;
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
      if (h.groundedPrev && !L.noRegen) h.gas = h.gold ? 200 : 100;     // on peut toujours attendre que le gaz remonte au sol
      const r = act(s, h, a);
      if (r && r !== 'win' && opts.goal && opts.goal(s)) return { win: true, visited: seen.size, path: [...node.path, a] };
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
  if (process.env.VERT) { const my = Math.min(...pts.map(p => p[1])); return `y=${my}`; }
  const mx = Math.max(...pts.map(p => p[0]));
  return `x=${mx} (y=${[...new Set(pts.filter(p => p[0] === mx).map(p => p[1]))].join('/')})`;
}

// Exécution directe : node tests/solver.mjs 4 5 6 …
if (import.meta.url === `file://${process.argv[1]}`) {
  const ids = process.argv.slice(2).map(Number);
  for (const i of ids) {
    const t0 = Date.now();
    const L = LEVELS[i]();
    if (L.crates.some(c => c.balloon)) {
      // Les Ballons : le mur (en gonflant) puis la fin ; la caisse à ballon est vérifiée dans tests/mechanics.test.mjs
      const a = solve(i, { maxNodes: 400, puff: true, goal: s => s.hippos[0].x > 19 * T && s.hippos[0].groundedPrev });
      const b = solve(i, { maxNodes: 800, waits: true, prepare: s => { const h = s.hippos[0]; h.x = 47.5 * T; h.y = 16.5 * T; s.cp = 2; s.plates[0].latched = true; } });
      console.log(`${i} ${L.name}: mur ${a.win ? 'OK' : 'BLOQUÉ'}, fin ${b.win ? 'OK' : 'BLOQUÉ'} (caisse : voir tests/mechanics) (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      continue;
    }
    const r = solve(i, { maxNodes: +(process.env.NODES || 1500), waits: !!((L.movers && L.movers.length) || L.chilis || L.crates.some(c => c.balloon) || L.enemies || L.blink || L.cannons || L.chase), swim: !!(L.zones && L.zones.some(z => z.kind === 'water')), triples: !!L.goldBeans, puff: L.crates.some(c => c.balloon), runs: L.tiles.some(r => r.includes('Q')) });
    console.log(`${i} ${L.name}: ${r.win ? 'OK en ' + r.path.length + ' actions' : 'BLOQUÉ — le plus loin : ' + farthest(r)} (${r.visited} situations, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
