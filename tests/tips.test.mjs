// Compréhension : chaque mécanique est expliquée (panneau à sa 1re apparition et/ou bulle d'aide),
// les panneaux ne cachent rien, et les bulles se déclenchent au bon moment dans la vraie simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim.js';
import { LEVELS, RIVER_START } from '../js/levels.js';
import { T } from '../js/level.js';
import { Tips, TIPS } from '../js/tips.js';
import { unpackHippo } from '../js/render.js';
import { signProblems } from './signcheck.mjs';

const DT = 1 / 60;
const PLAT = Array.from({ length: RIVER_START }, (_, i) => LEVELS[i]());
const RIVERS = Array.from({ length: LEVELS.length - RIVER_START }, (_, i) => LEVELS[RIVER_START + i]());
const tiles = L => L.tiles.join('');
const zone = k => L => (L.zones || []).some(z => z.kind === k);

// mécanique → [présente dans le niveau ?, panneau attendu à sa 1re apparition (regex), bulle d'aide]
const MECHANICS = {
  'marcher / viser': [() => true, /marcher et viser/i, 'start'],
  'péter': [() => true, /PROUT \/ Espace/, 'start'],
  'charger': [() => true, /charger/i, 'start'],
  'jauge + recharge au sol': [() => true, /jauge.*sol/i, 'gas'],
  'enchaîner les prouts': [() => true, /re-prout/i, 'chain'],
  'retenir son prout (gonfler)': [() => true, /gonfles/i, 'inflate'],
  'haricot': [L => L.beans.length > 0, /haricot/i, null],
  'caisses': [L => L.crates.length > 0, /caisse/i, null],
  'boutons': [L => L.plates.length > 0, /bouton/i, null],
  'portes': [L => L.plates.length > 0, /porte/i, null],
  'bouton lourd': [L => L.plates.some(p => p.weight > 1), /poids 2/i, null],
  'planches': [L => tiles(L).includes('='), /traverser|traversent/i, null],
  'pics': [L => /[\^v]/.test(tiles(L)), /pics/i, null],
  'acide': [L => tiles(L).includes('~'), /acide/i, null],
  'checkpoints': [L => L.checkpoints.length > 1, /checkpoint/i, 'cp'],
  'murs fissurés': [L => tiles(L).includes('X'), /fissuré/i, null],
  'ventilos': [L => tiles(L).includes('W'), /ventilo/i, null],
  'torches': [L => tiles(L).includes('F'), /torche/i, 'torch'],
  'nuages de gaz': [L => tiles(L).includes('F'), /nuage/i, 'cloud'],
  'piment': [L => (L.chilis || []).length > 0, /piment/i, 'chili'],
  'champignons': [L => tiles(L).includes('M'), /champignon/i, null],
  'glace': [L => tiles(L).includes('I'), /glace/i, null],
  'plateformes mobiles': [L => L.movers.length > 0, /plateformes mobiles/i, null],
  'haricot doré': [L => (L.goldBeans || []).length > 0, /haricot doré/i, 'gold'],
  'gravité lunaire': [zone('moon'), /lunaire/i, 'moon'],
  'gravité inversée': [zone('flip'), /envers/i, 'flip'],
  'eau et air': [zone('water'), /air/i, 'water'],
  'potions / grilles': [L => (L.potions || []).length > 0, /grilles/i, 'mini'],
  'méga (poids double, écrase)': [L => (L.potions || []).some(p => p.kind === 'mega'), /MÉGA.*poids 2/i, 'mega'],
  'murs gris (Y)': [L => tiles(L).includes('Y'), /mur gris/i, 'boom'],
  'caisse à ballon': [L => L.crates.some(c => c.balloon), /ballon/i, 'balloon'],
  'ours et bruit': [L => (L.bears || []).length > 0, /ours/i, 'bear'],
  'vent tournant': [L => !!L.wind, /vent tourne/i, 'wind'],
  'pas de recharge': [L => !!L.noRegen, /pas de recharge/i, 'noregen'],
  'corde': [L => !!L.rope, /attachés/i, 'rope'],
  'lave qui monte': [L => !!L.rise, /lave monte/i, 'lava'],
};

test('chaque mécanique a un panneau à sa 1re apparition, et sa bulle d\'aide existe', () => {
  const missing = [];
  for (const [name, [has, re, tip]] of Object.entries(MECHANICS)) {
    const i = PLAT.findIndex(has);
    assert.ok(i >= 0, `${name} n'apparaît nulle part`);
    if (!PLAT[i].signs.some(s => re.test(s.text))) missing.push(`${name} (niveau ${i + 1})`);
    if (tip) assert.ok(TIPS[tip], `bulle « ${tip} » manquante`);
  }
  assert.deepEqual(missing, []);
});

test('chaque modificateur a sa bulle d\'aide', () => {
  for (const m of ['moon', 'mini', 'mega', 'infgas', 'ice', 'rope', 'wind', 'chaos']) assert.ok(TIPS['mod_' + m], m);
});

test('La Descente : chaque obstacle est annoncé par un panneau dans sa 1re course', () => {
  const R = {
    tonneaux: [L => L.barrels.length > 0, /tonneau|glaçon/i], cascade: [L => L.waterfalls.length > 0, /cascade/i],
    tourbillon: [L => L.whirlpools.length > 0, /tourbillon/i], crocos: [L => L.crocs.length > 0, /croco/i],
    glace: [L => L.ice.length > 0, /glace/i], tourniquets: [L => L.paddles.length > 0, /tourniquet/i],
    geysers: [L => L.geysers.length > 0, /geyser/i], turbos: [L => L.boosts.length > 0, /turbo/i],
    algues: [L => L.algae.length > 0, /algue/i], barrages: [L => L.gates.length > 0, /barrage/i],
    piment: [L => L.chilis.length > 0, /piment/i],
  };
  const missing = [];
  for (const [name, [has, re]] of Object.entries(R)) {
    const i = RIVERS.findIndex(has);
    if (i >= 0 && !RIVERS[i].signs.some(s => re.test(s.text))) missing.push(`${name} (course ${i + 1})`);
  }
  assert.deepEqual(missing, []);
});

test('aucun panneau ne cache un danger, un bouton, une porte ou un objet, ni un autre panneau', () => {
  const all = PLAT.flatMap((L, i) => signProblems(L).map(p => `${i + 1} ${L.name} : ${p}`));
  assert.deepEqual(all, []);
});

test('les panneaux sont purement décoratifs : la simulation ne les voit pas', () => {
  for (const i of [0, 2]) {
    const run = signs => {
      const L = LEVELS[i](); L.signs = signs ? L.signs : [];
      const s = new Sim(L); s.addPlayer('p', 'P');
      const h = s.hippos[0];
      s.setInput('p', { ax: 1, ay: 0, fp: 0, fr: 0 });
      for (let k = 0; k < 240; k++) s.step(DT);
      return [h.x, h.y];
    };
    assert.deepEqual(run(true), run(false));
  }
});

// ---------- Bulles d'aide branchées sur la vraie simulation
function harness(lv, mods) {
  const shown = [];
  let stored = [];
  const tips = new Tips(id => { if (id) shown.push(id); }, { get: () => stored, set: v => { stored = v; } });
  const L = LEVELS[lv]();
  const s = new Sim(L, mods); s.addPlayer('p', 'P');
  const h = s.hippos[0];
  tips.onLevel(L);
  const step = (n = 1) => {
    for (let k = 0; k < n; k++) {
      s.step(DT);
      const snap = s.snapshot(), me = unpackHippo(snap.h[0]);
      for (const e of s.events.splice(0)) tips.onEvent(e, 'p', me, false);
      tips.watch(L, snap, me);
      tips.tick(DT, 0.5);
    }
  };
  const until = (id, max = 600) => { for (let k = 0; k < max && !shown.includes(id); k++) step(); return shown.includes(id); };
  return { tips, s, h, L, shown, step, until, stored: () => stored };
}
const at = (h, cx, cy) => { h.x = cx * T + T / 2; h.y = cy * T + T / 2; h.vx = h.vy = 0; };
const press = (s, h, ax, ay) => s.setInput('p', { ax, ay, fp: h.inp.fp + 1, fr: h.inp.fr });
const release = (s, h) => s.setInput('p', { ax: h.inp.ax, ay: h.inp.ay, fp: h.inp.fp, fr: h.inp.fr + 1 });

test('bulles : une à la fois, une seule fois, et mémorisées', () => {
  const t = harness(0);
  assert.ok(t.until('start'), 'bulle de départ');
  t.tips.want('start'); t.tips.want('gold'); t.tips.want('gold');
  t.step(200);
  assert.deepEqual(t.shown.filter(x => x === 'start' || x === 'gold'), ['start', 'gold']);
  assert.ok(t.stored().includes('gold'));
  const again = new Tips(() => {}, { get: () => t.stored(), set: () => {} });
  again.want('gold'); assert.equal(again.queue.length, 0, 'déjà vue sur cet appareil');
  again.reset(); again.want('gold'); assert.equal(again.queue.length, 1, '« Revoir les bulles » remet tout à zéro');
});

test('bulles : prouts, jauge, gonfler, PLOF et checkpoint (niveau 1)', () => {
  const t = harness(0);
  const { s, h } = t;
  t.step(30);
  // un prout depuis le sol, puis un en l'air → « enchaîne »
  press(s, h, 0, -1); t.step(20); release(s, h); t.step(12);
  assert.ok(!h.grounded);
  press(s, h, 0, -1); t.step(5); release(s, h);
  assert.ok(t.until('chain', 120), 'bulle « re-prout en l\'air »');
  // jauge basse en l'air
  at(h, 30, 8); h.gas = 30; assert.ok(t.until('gas', 60), 'bulle jauge');
  // retenir : gonfle, puis PLOF
  at(h, 5, 20); h.gas = 100; t.step(30);
  press(s, h, 0, -1);
  assert.ok(t.until('inflate', 200), 'bulle « tu gonfles »');
  assert.ok(t.until('pop', 400), 'bulle « PLOF »');
  release(s, h);
  // drapeau
  t.step(90); at(h, 37, 17);
  assert.ok(t.until('cp', 60), 'bulle checkpoint');
});

test('bulles : nuage de gaz et BOUM près de la torche (niveau 3)', () => {
  const t = harness(2);
  const { s, h } = t;
  t.step(30);
  // gros prout loin de la torche : il reste un nuage
  press(s, h, 0, -1); t.step(60); release(s, h);
  assert.ok(t.until('cloud', 60), 'bulle nuage');
  t.step(120);
  at(h, 12, 22); t.step(30);
  press(s, h, 1, -0.4); t.step(60); release(s, h);
  assert.ok(t.until('torch', 30), 'bulle torche');
  assert.ok(t.until('boom', 120), 'bulle BOUM');
});

test('bulles : objets (doré, piment, potions) au 1er ramassage', () => {
  const t = harness(7);           // niveau 8 : 1er haricot doré
  const g = t.L.goldBeans[0]; t.h.x = g.x; t.h.y = g.y;
  assert.ok(t.until('gold', 60));
  const c = harness(2);           // niveau 3 : 1er piment
  const p = c.L.chilis[0]; c.h.x = p.x; c.h.y = p.y;
  assert.ok(c.until('chili', 60));
  const q = harness(17);          // niveau 18 : potions
  for (const k of ['mini', 'mega']) {
    const pt = q.L.potions.find(o => o.kind === k);
    q.h.x = pt.x; q.h.y = pt.y;
    assert.ok(q.until(k, 120), k);
  }
});

test('bulles : zones, ours, ballon, vent, corde, lave, pas de recharge, modificateurs', () => {
  const cases = [
    [14, 'moon'], [15, 'flip'], [16, 'water'], [20, 'bear'], [19, 'balloon'],
    [21, 'wind'], [21, 'noregen'], [22, 'rope'], [23, 'lava'],
  ];
  for (const [lv, id] of cases) {
    const t = harness(lv);
    if (id === 'flip' || id === 'water' || id === 'moon') {
      const z = t.L.zones.find(z => z.kind === id);
      t.h.x = (z.x0 + z.x1) / 2; t.h.y = (z.y0 + z.y1) / 2;
    }
    if (id === 'bear') { const b = t.L.bears[0]; t.h.x = b.x - 8 * T; t.h.y = b.y; }
    if (id === 'balloon') { const c = t.L.crates.find(c => c.balloon); t.h.x = c.x - 3 * T; t.h.y = c.y; }
    if (id === 'rope') t.s.addPlayer('q', 'Q');
    assert.ok(t.until(id, 900), `${id} (niveau ${lv + 1})`);
  }
  const m = harness(0, { chaos: true, infgas: true });
  assert.ok(m.until('mod_chaos', 900)); assert.ok(m.until('mod_infgas', 900));
});

test('bulles : La Descente', () => {
  const shown = [];
  const tips = new Tips(id => { if (id) shown.push(id); }, null);
  tips.onLevel(RIVERS[0]);
  tips.onEvent({ t: 'chili', id: 'p' }, 'p', null, true);
  tips.onEvent({ t: 'croc', id: 'p' }, 'p', null, true);
  tips.onEvent({ t: 'dry', id: 'p' }, 'p', null, true);      // pas de « pose-toi au sol » en rivière
  for (let k = 0; k < 2000; k++) tips.tick(DT, 0.5);
  assert.deepEqual(shown, ['river', 'chiliRiver', 'croc']);
});

test('textes des bulles : courts et en français', () => {
  for (const [id, txt] of Object.entries(TIPS)) {
    assert.ok(txt.length <= 130, `${id} trop long (${txt.length})`);
  }
});
