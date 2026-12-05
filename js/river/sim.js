// "La Descente" : course de hippos sur bouées, vue de dessus.
// La rivière coule vers la droite (+x). Le prout propulse dans la direction visée.
// Pas de DOM ici : testable sous Node.

export const HR = 24;              // rayon d'une bouée
const BR = 18;                     // rayon d'un tonneau
const STEP = 20;                   // échantillonnage de la rivière
const FART_MIN = 300, FART_MAX = 820, CHARGE_TIME = 0.8;
export const GAS_MAX = 100;
const COST_MIN = 18, COST_VAR = 32, GAS_REGEN = 20;
const DRAG = 1.5;
const MAXV = 1300;
const COUNTDOWN = 3.5;
const AFTER_FIRST = 25;            // secondes laissées aux retardataires
const fartCost = c => COST_MIN + COST_VAR * c;

// ---------------------------------------------------------------- Le parcours
// Construit la géométrie d'une rivière à partir de tronçons.
// Un tronçon : longueur, virage (dy), largeur, vitesse du courant, ice (glace : pas de courant, ça glisse)
export function makeTrack(name, theme, sections) {
  const n = Math.ceil(sections.reduce((a, s) => a + s.len, 0) / STEP) + 1;
  const cy = new Float32Array(n), w = new Float32Array(n), v = new Float32Array(n);
  let x0 = 0, y0 = 0, w0 = sections[0].w, v0 = sections[0].v;
  const smooth = t => t * t * (3 - 2 * t);
  const ice = [];
  for (const s of sections) {
    const i0 = Math.round(x0 / STEP), i1 = Math.round((x0 + s.len) / STEP);
    for (let i = i0; i <= i1 && i < n; i++) {
      const t = (i - i0) / Math.max(1, i1 - i0), k = smooth(t);
      cy[i] = y0 + s.dy * k;
      w[i] = w0 + (s.w - w0) * smooth(Math.min(1, t * 3));
      v[i] = v0 + (s.v - v0) * smooth(Math.min(1, t * 3));
    }
    if (s.ice) ice.push([x0 + 60, x0 + s.len - 60]);
    x0 += s.len; y0 += s.dy; w0 = s.w; v0 = s.v;
  }
  const R = {
    kind: 'river', name, theme, step: STEP, n, cy, w, v, length: x0, ice,
    startX: 360, finishX: x0 - 700,
    rocks: [], whirlpools: [], crocs: [], waterfalls: [], beans: [], melons: [], barrels: [], signs: [],
    paddles: [], gates: [], geysers: [], boosts: [], algae: [], chilis: [],
  };
  R.at = (x, off) => ({ x, y: centerY(R, x) + off * widthAt(R, x) / 2 });
  R.croc = c => ({ ...c, y0: centerY(R, c.x), half: widthAt(R, c.x) / 2 });
  return R;
}

export function buildRiver() {
  const sections = [
    { len: 1300, dy: 0, w: 560, v: 70 },        // bassin de départ
    { len: 900, dy: 220, w: 470, v: 150 },
    { len: 900, dy: -260, w: 450, v: 160 },
    { len: 1200, dy: 120, w: 330, v: 330 },     // rapides
    { len: 300, dy: 0, w: 380, v: 260 },        // cascade
    { len: 2000, dy: -80, w: 680, v: 110 },     // lac aux tourbillons + île
    { len: 2000, dy: 160, w: 480, v: 150 },     // allée des crocos
    { len: 700, dy: -300, w: 380, v: 220 },     // zigzags
    { len: 700, dy: 320, w: 380, v: 220 },
    { len: 700, dy: -280, w: 380, v: 220 },
    { len: 1300, dy: 60, w: 330, v: 340 },      // rapides 2 + cascade
    { len: 1600, dy: -100, w: 500, v: 170 },    // dernière ligne droite
    { len: 900, dy: 0, w: 640, v: 50 },         // bassin d'arrivée
  ];
  const R = makeTrack('La Rivière Folle', 'river', sections);
  const at = R.at, length = R.length;
  // Obstacles et bonus (off = position latérale, -1 rive haute, +1 rive basse)
  R.rocks = [
    [1700, -0.35, 34], [2050, 0.4, 40], [2350, -0.1, 30], [2700, 0.45, 36], [2900, -0.5, 30],
    [3500, 0.2, 32], [3800, -0.35, 30], [4100, 0.3, 28],
    [8500, 0.5, 34], [9000, -0.45, 32], [9400, 0.4, 30],
    [10700, -0.3, 30], [11000, 0.35, 28], [11400, 0, 30],
    [12500, 0.45, 34], [13000, -0.4, 30],
  ].map(([x, o, r]) => ({ ...at(x, o), r }));
  // L'île au milieu du lac
  R.rocks.push({ ...at(5700, 0.05), r: 120 });
  R.whirlpools = [[5050, -0.45], [6350, 0.45], [13400, 0.1]].map(([x, o]) => ({ ...at(x, o), r: 130 }));
  R.crocs = [
    { x: 7100, amp: 0.75, speed: 1.1, phase: 0 },
    { x: 7650, amp: 0.75, speed: 1.4, phase: 2 },
    { x: 8200, amp: 0.7, speed: 1.0, phase: 4 },
    { x: 12800, amp: 0.7, speed: 1.3, phase: 1 },
  ].map(R.croc);
  R.waterfalls = [4450, 11650];
  R.beans = [[1500, 0.3], [2550, -0.3], [3300, 0], [4900, 0.3], [6000, -0.55], [7400, 0.3],
    [8800, 0], [9900, -0.3], [10400, 0.3], [12100, 0]].map(([x, o]) => at(x, o));
  R.melons = [[2350, 0.5], [5700, -0.75], [7900, -0.6], [10050, 0.6], [13050, 0.1]].map(([x, o]) => at(x, o));
  R.barrels = [[2200, 0.1], [3100, -0.2], [9200, 0], [9600, -0.2], [12300, 0.2]].map(([x, o]) => at(x, o));
  R.signs = [
    { ...at(150, -0.6), text: '🏁 Course jusqu\'au bassin d\'arrivée !' },
    { ...at(150, 0.6), text: 'Vise + PROUT = tu fonces. Fais pas tomber les copains… ou si !' },
    // Sur la berge, juste avant la 1re rencontre de chaque obstacle
    { ...at(1950, -1.2), text: '🛢️ Tonneaux : souffle-les sur les autres !' },
    { ...at(4150, -1.2), text: '🌊 Cascade : WOUHOU ! (en l\'air, on ne se cogne pas)' },
    { ...at(4750, 1.2), text: '🌀 Tourbillon : ça aspire ! Pète pour en sortir' },
    { ...at(6800, -1.2), text: '🐊 Crocos ! Passe quand ils s\'éloignent' },
  ];
  return R;
}
const idxOf = (R, x) => Math.max(0, Math.min(R.n - 2, x / R.step));
export function centerY(R, x) { const f = idxOf(R, x), i = f | 0, t = f - i; return R.cy[i] + (R.cy[i + 1] - R.cy[i]) * t; }
export function widthAt(R, x) { const f = idxOf(R, x), i = f | 0, t = f - i; return R.w[i] + (R.w[i + 1] - R.w[i]) * t; }
export function speedAt(R, x) { const f = idxOf(R, x), i = f | 0, t = f - i; return R.v[i] + (R.v[i + 1] - R.v[i]) * t; }
export function slopeAt(R, x) { return (centerY(R, x + 10) - centerY(R, x - 10)) / 20; }
export function iceAt(R, x) { return R.ice.some(([a, b]) => x > a && x < b); }
export function gateCenter(R, g, t) { return centerY(R, g.x) + Math.sin(t * g.speed + g.phase) * g.amp * widthAt(R, g.x) / 2; }
export function geyserState(g, t) { const p = ((t + g.phase) % g.period + g.period) % g.period; return p > g.period - 0.55 ? 2 : p > g.period - 1.7 ? 1 : 0; }
export function crocY(c, t) { return c.y0 + Math.sin(t * c.speed + c.phase) * c.amp * c.half; }

// ---------------------------------------------------------------- Simulation
export class RiverSim {
  constructor(level) {
    this.level = level;
    this.gen = 0;
    this.hippos = [];
    this.reset();
  }

  reset() {
    const L = this.level;
    this.gen++;
    this.tick = 0; this.time = 0; this.raceTime = 0;
    this.countdown = COUNTDOWN;
    this.events = [];
    this.finished = null;
    this.order = [];
    this.firstFinish = null;
    this.beans = L.beans.map(b => ({ ...b, t: 0 }));
    this.melons = L.melons.map(m => ({ ...m, taken: false }));
    this.chilis = (L.chilis || []).map(c => ({ ...c, t: 0 }));
    this.barrels = L.barrels.map(b => ({ kind: 'barrel', x: b.x, y: b.y, vx: 0, vy: 0, r: BR, m: 0.7 }));
    const old = this.hippos;
    this.hippos = [];
    for (const h of old) this.addPlayer(h.id, h.name);
  }

  addPlayer(id, name) {
    if (this.hippos.find(h => h.id === id)) return;
    const h = {
      kind: 'hippo', id, name, x: 0, y: 0, vx: 0, vy: 0, r: HR, m: 1, ang: 0, spin: 0,
      gas: GAS_MAX, charging: false, charge: 0, stun: 0, inv: 0, air: 0, fire: 0, boostCd: 0, done: false, place: 0, finishT: 0,
      inp: { ax: 0, ay: 0, fp: 0, fr: 0 }, seenP: 0, seenR: 0, aimX: 1, aimY: 0,
      stats: { farts: 0, bites: 0, melons: 0, bumps: 0 },
    };
    this.hippos.push(h);
    // Sur la ligne de départ, ou au niveau du dernier si la course a commencé
    const L = this.level;
    const slot = this.hippos.length - 1;
    let x = L.startX - 120;
    if (this.countdown <= 0) {
      const racing = this.hippos.filter(o => o !== h && !o.done);
      x = racing.length ? Math.min(...racing.map(o => o.x)) : L.startX;
    }
    h.x = x; h.y = centerY(L, x) + (slot - 1.5) * 64;
    if (this.countdown <= 0) h.inv = 2;
  }
  removePlayer(id) { this.hippos = this.hippos.filter(h => h.id !== id); }
  setInput(id, inp) {
    const h = this.hippos.find(h => h.id === id);
    if (!h) return;
    if (h.seenP === 0 && h.seenR === 0 && inp.fp > 1) { h.seenP = inp.fp; h.seenR = inp.fr; }
    h.inp = { ax: +inp.ax || 0, ay: +inp.ay || 0, fp: inp.fp | 0, fr: inp.fr | 0 };
  }
  respawn(id) {
    const h = this.hippos.find(h => h.id === id);
    if (!h || h.done) return;
    h.y = centerY(this.level, h.x); h.vx = h.vy = 0; h.stun = 0; h.inv = 1.5;
    this.events.push({ t: 'splash', x: h.x, y: h.y });
  }

  step(dt) {
    if (this.finished) return;
    this.tick++; this.time += dt;
    const L = this.level;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before) this.events.push({ t: after > 0 ? 'beep' : 'go', n: after });
      for (const h of this.hippos) { this.handleFart(h, dt, true); h.vx = h.vy = 0; }
      return;
    }
    this.raceTime += dt;
    for (const h of this.hippos) this.controlHippo(h, dt);
    const bodies = [...this.hippos, ...this.barrels];
    // Courant, tourbillons
    for (const b of bodies) {
      if (b.air > 0) continue;
      const sp = speedAt(L, b.x), sl = slopeAt(L, b.x);
      const half = widthAt(L, b.x) / 2, d = (b.y - centerY(L, b.x)) / half;
      const tl = Math.hypot(1, sl);
      const prof = sp * (1 - 0.45 * d * d);
      const tx = prof / tl, ty = prof * sl / tl;
      let k = 1 - Math.exp(-DRAG * dt * (b.stun > 0 ? 0.5 : 1)), cx = tx, cyv = ty;
      if (L.ice.length && iceAt(L, b.x)) { k = 1 - Math.exp(-0.12 * dt); cx = 0; cyv = 0; }
      for (const al of L.algae) {
        if (Math.hypot(b.x - al.x, b.y - al.y) < al.r) { k = 1 - Math.exp(-4.5 * dt); cx = tx * 0.2; cyv = ty * 0.2; }
      }
      b.vx += (cx - b.vx) * k; b.vy += (cyv - b.vy) * k;
      for (const wp of L.whirlpools) {
        const ex = wp.x - b.x, ey = wp.y - b.y, dd = Math.hypot(ex, ey);
        if (dd > wp.r || dd < 1) continue;
        const f = 1 - dd / wp.r;
        b.vx += ((ex / dd) * 260 * f + (-ey / dd) * 520 * f) * dt;
        b.vy += ((ey / dd) * 260 * f + (ex / dd) * 520 * f) * dt;
        if (b.kind === 'hippo') b.spin = Math.max(b.spin, 9 * f);
      }
    }
    // Intégration + collisions (sous-pas)
    const SUB = 3, sdt = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      for (const b of bodies) {
        const v = Math.hypot(b.vx, b.vy);
        if (v > MAXV) { b.vx *= MAXV / v; b.vy *= MAXV / v; }
        const px = b.x;
        b.x += b.vx * sdt; b.y += b.vy * sdt;
        if (b.kind === 'hippo') this.checkWaterfall(b, px);
      }
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) this.collidePair(bodies[i], bodies[j]);
      for (const b of bodies) { if (b.air <= 0) { this.collideRocks(b); this.collideMovers(b); } this.collideBanks(b); }
    }
    this.updateWorld(dt);
  }

  handleFart(h, dt, frozen) {
    const inp = h.inp;
    const mag = Math.hypot(inp.ax, inp.ay);
    if (mag > 0.3) { h.aimX = inp.ax / mag; h.aimY = inp.ay / mag; }
    const maxCharge = Math.max(0, Math.min(1, (h.gas - COST_MIN) / COST_VAR));
    if (inp.fp > h.seenP) {
      h.seenP = inp.fp;
      if (h.stun > 0 || h.done) { /* rien */ }
      else if (h.gas >= COST_MIN) { h.charging = true; h.charge = 0; }
      else this.events.push({ t: 'dry', id: h.id, x: h.x, y: h.y });
    }
    if (h.charging) h.charge = Math.min(maxCharge, h.charge + dt / CHARGE_TIME);
    if (inp.fr > h.seenR) {
      h.seenR = inp.fr;
      if (h.charging && !frozen) this.fart(h);
      else if (h.charging && frozen) this.events.push({ t: 'fart', id: h.id, x: h.x - h.aimX * HR, y: h.y - h.aimY * HR, dx: h.aimX, dy: h.aimY, c: 0.2 });
      h.charging = false;
    }
  }

  controlHippo(h, dt) {
    this.handleFart(h, dt, false);
    if (h.stun > 0) h.stun -= dt;
    if (h.inv > 0) h.inv -= dt;
    if (h.fire > 0) h.fire -= dt;
    if (h.boostCd > 0) h.boostCd -= dt;
    if (h.air > 0) { h.air -= dt; if (h.air <= 0) this.events.push({ t: 'splash', x: h.x, y: h.y }); }
    if (!h.charging) h.gas = Math.min(GAS_MAX, h.gas + GAS_REGEN * dt);
    // Orientation : vers la visée pendant la charge, sinon vers où on va
    const target = h.charging ? Math.atan2(h.aimY, h.aimX) : Math.atan2(h.vy, h.vx);
    if (h.spin > 0.2) { h.ang += h.spin * dt; h.spin *= Math.exp(-2.5 * dt); }
    else if (h.charging || Math.hypot(h.vx, h.vy) > 40) h.ang += angDiff(h.ang, target) * Math.min(1, dt * (h.charging ? 14 : 3));
  }

  fart(h) {
    const c = h.charge;
    h.gas = Math.max(0, h.gas - fartCost(c));
    const dx = h.aimX, dy = h.aimY;
    const imp = (FART_MIN + (FART_MAX - FART_MIN) * c) * (h.fire > 0 ? 1.5 : 1);
    const proj = h.vx * dx + h.vy * dy;
    if (proj < 0) { h.vx -= dx * proj * 0.8; h.vy -= dy * proj * 0.8; }
    h.vx += dx * imp; h.vy += dy * imp;
    h.ang = Math.atan2(dy, dx);
    h.spin = 0;
    h.stats.farts++;
    const bx = h.x - dx * HR * 1.1, by = h.y - dy * HR * 1.1;
    const rad = 70 + 90 * c;
    for (const b of [...this.hippos, ...this.barrels]) {
      if (b === h || b.air > 0) continue;
      const ex = b.x - bx, ey = b.y - by, l = Math.hypot(ex, ey) || 1;
      const d = Math.max(0, l - b.r);
      if (d >= rad) continue;
      const fall = 1 - d / rad;
      let px = (ex / l) * 0.5 - dx * 0.5, py = (ey / l) * 0.5 - dy * 0.5;
      const pl = Math.hypot(px, py) || 1;
      const str = (380 + 700 * c) * fall / b.m;
      b.vx += px / pl * str; b.vy += py / pl * str;
      if (b.kind === 'hippo') { b.spin = Math.max(b.spin, 10 * fall); this.events.push({ t: 'gassed', id: b.id, by: h.id }); }
    }
    this.events.push({ t: 'fart', id: h.id, x: bx, y: by, dx, dy, c: Math.round(c * 100) / 100, f: h.fire > 0 ? 1 : 0 });
  }

  checkWaterfall(h, px) {
    for (const wx of this.level.waterfalls) {
      if (px < wx && h.x >= wx && h.air <= 0) {
        h.air = 0.7; h.vx = Math.max(h.vx, 320);
        this.events.push({ t: 'fall', id: h.id, x: h.x, y: h.y });
      }
    }
  }

  collidePair(a, b) {
    if ((a.air > 0) !== (b.air > 0)) return;
    let nx = b.x - a.x, ny = b.y - a.y;
    const d = Math.hypot(nx, ny), min = a.r + b.r;
    if (d >= min || d < 1e-6) return;
    nx /= d; ny /= d;
    const pen = min - d, tm = a.m + b.m;
    a.x -= nx * pen * b.m / tm; a.y -= ny * pen * b.m / tm;
    b.x += nx * pen * a.m / tm; b.y += ny * pen * a.m / tm;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rv >= 0) return;
    const e = 0.9; // bouées rebondissantes
    const j = -(1 + e) * rv / (1 / a.m + 1 / b.m);
    a.vx -= nx * j / a.m; a.vy -= ny * j / a.m;
    b.vx += nx * j / b.m; b.vy += ny * j / b.m;
    if (-rv > 140) {
      if (a.kind === 'hippo') { a.spin = Math.max(a.spin, -rv / 80); a.stats.bumps++; }
      if (b.kind === 'hippo') { b.spin = Math.max(b.spin, -rv / 80); b.stats.bumps++; }
      this.events.push({ t: 'boing', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, s: Math.min(1, -rv / 600) });
    }
  }

  // Tourniquets (croix qui tournent) et barrages mobiles
  collideMovers(b) {
    const L = this.level, t = this.raceTime;
    for (const p of L.paddles) {
      const a = p.speed * t;
      for (const aa of [a, a + Math.PI / 2]) {
        const dx = Math.cos(aa) * p.len, dy = Math.sin(aa) * p.len;
        this.collideSeg(b, p.x - dx, p.y - dy, p.x + dx, p.y + dy, 10, q => [-p.speed * (q[1] - p.y), p.speed * (q[0] - p.x)]);
      }
    }
    for (const g of L.gates) {
      const c = centerY(L, g.x), half = widthAt(L, g.x) / 2, gy = gateCenter(L, g, t);
      this.collideSeg(b, g.x, c - half - 60, g.x, gy - g.gap / 2, 14, null);
      this.collideSeg(b, g.x, gy + g.gap / 2, g.x, c + half + 60, 14, null);
    }
  }
  collideSeg(b, ax, ay, bx, by, th, velAt) {
    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
    let u = ((b.x - ax) * ex + (b.y - ay) * ey) / l2;
    u = Math.max(0, Math.min(1, u));
    const qx = ax + ex * u, qy = ay + ey * u;
    let nx = b.x - qx, ny = b.y - qy;
    const d = Math.hypot(nx, ny), min = b.r + th;
    if (d >= min) return;
    if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
    b.x = qx + nx * min; b.y = qy + ny * min;
    const [svx, svy] = velAt ? velAt([qx, qy]) : [0, 0];
    const vn = (b.vx - svx) * nx + (b.vy - svy) * ny;
    if (vn < 0) {
      b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny;
      if (b.kind === 'hippo' && -vn > 160) { b.spin = Math.max(b.spin, -vn / 80); this.events.push({ t: 'bonk', x: qx, y: qy, s: Math.min(1, -vn / 600) }); }
    }
  }

  collideRocks(b) {
    for (const r of this.level.rocks) {
      let nx = b.x - r.x, ny = b.y - r.y;
      const d = Math.hypot(nx, ny), min = b.r + r.r;
      if (d >= min || d < 1e-6) continue;
      nx /= d; ny /= d;
      b.x = r.x + nx * min; b.y = r.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny;
        if (b.kind === 'hippo' && -vn > 160) { b.spin = Math.max(b.spin, -vn / 90); this.events.push({ t: 'bonk', x: b.x - nx * b.r, y: b.y - ny * b.r, s: Math.min(1, -vn / 600) }); }
      }
    }
  }

  collideBanks(b) {
    const L = this.level;
    if (b.x < b.r) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx * 0.5; }
    if (b.x > L.length - b.r) { b.x = L.length - b.r; if (b.vx > 0) b.vx = -b.vx * 0.5; }
    const c = centerY(L, b.x), half = widthAt(L, b.x) / 2;
    const top = c - half, bot = c + half;
    const sTop = (centerY(L, b.x + 10) - widthAt(L, b.x + 10) / 2 - (centerY(L, b.x - 10) - widthAt(L, b.x - 10) / 2)) / 20;
    const sBot = (centerY(L, b.x + 10) + widthAt(L, b.x + 10) / 2 - (centerY(L, b.x - 10) + widthAt(L, b.x - 10) / 2)) / 20;
    if (b.y - b.r < top) this.bankHit(b, top + b.r - b.y, -sTop, 1);
    if (b.y + b.r > bot) this.bankHit(b, b.y + b.r - bot, -sBot, -1);
  }
  bankHit(b, pen, s, dir) {
    // normale vers l'intérieur de la rivière
    let nx = s * dir, ny = dir;
    const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    b.x += nx * pen * ny * dir; b.y += ny * pen * ny * dir;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny;
      if (b.kind === 'hippo' && -vn > 200) this.events.push({ t: 'bonk', x: b.x - nx * b.r, y: b.y - ny * b.r, s: Math.min(1, -vn / 600) });
    }
  }

  updateWorld(dt) {
    const L = this.level;
    for (const h of this.hippos) {
      if (h.air > 0) continue;
      // crocos
      if (h.inv <= 0 && !h.done) for (const c of L.crocs) {
        const cy = crocY(c, this.raceTime);
        if (Math.abs(h.x - c.x) < 34 + HR * 0.6 && Math.abs(h.y - cy) < 70 + HR * 0.4) {
          h.stun = 1.3; h.inv = 2.5; h.spin = 14;
          h.vx = -380; h.vy = (h.y - cy) * 4;
          h.charging = false;
          h.stats.bites++;
          this.events.push({ t: 'croc', id: h.id, x: h.x, y: h.y });
          break;
        }
      }
      for (const g of L.geysers) {
        if (geyserState(g, this.raceTime) === 2 && Math.hypot(h.x - g.x, h.y - g.y) < g.r + HR * 0.5) {
          h.air = 0.95; h.charging = false;
          h.vx += 120 + Math.random() * 120; h.vy += (Math.random() - 0.5) * 400;
          h.spin = 12;
          this.events.push({ t: 'geyser', id: h.id, x: g.x, y: g.y });
          break;
        }
      }
      if (h.boostCd <= 0) for (const bo of L.boosts) {
        if (Math.hypot(h.x - bo.x, h.y - bo.y) < 48) {
          const ux = Math.cos(bo.dir), uy = Math.sin(bo.dir);
          const along = h.vx * ux + h.vy * uy;
          const px = h.vx - ux * along, py = h.vy - uy * along;
          const nv = Math.max(along, 820);
          h.vx = ux * nv + px * 0.4; h.vy = uy * nv + py * 0.4;
          h.boostCd = 0.6;
          this.events.push({ t: 'boost', id: h.id, x: bo.x, y: bo.y });
        }
      }
      for (const c of this.chilis) {
        if (c.t <= 0 && Math.hypot(h.x - c.x, h.y - c.y) < HR + 14) {
          c.t = 10; h.fire = 6; h.gas = GAS_MAX;
          this.events.push({ t: 'chili', id: h.id, x: c.x, y: c.y });
        }
      }
      for (const b of this.beans) {
        if (b.t <= 0 && Math.hypot(h.x - b.x, h.y - b.y) < HR + 14) {
          b.t = 6; h.gas = GAS_MAX;
          this.events.push({ t: 'bean', id: h.id, x: b.x, y: b.y });
        }
      }
      for (const m of this.melons) {
        if (!m.taken && Math.hypot(h.x - m.x, h.y - m.y) < HR + 16) {
          m.taken = true; h.stats.melons++;
          this.events.push({ t: 'melon', id: h.id, x: m.x, y: m.y });
        }
      }
      if (!h.done && h.x >= L.finishX) {
        h.done = true; h.finishT = Math.round(this.raceTime * 10) / 10;
        this.order.push(h.id); h.place = this.order.length;
        if (this.firstFinish === null) this.firstFinish = this.raceTime;
        this.events.push({ t: 'finish', id: h.id, place: h.place, x: h.x, y: h.y });
      }
    }
    for (const b of this.beans) if (b.t > 0) b.t -= dt;
    for (const c of this.chilis) if (c.t > 0) c.t -= dt;
    // Classement en direct
    const racing = this.hippos.filter(h => !h.done).sort((a, b) => b.x - a.x);
    racing.forEach((h, i) => { h.place = this.order.length + i + 1; });
    // Fin de course
    const allDone = this.hippos.length && this.hippos.every(h => h.done);
    const timeout = this.firstFinish !== null && this.raceTime - this.firstFinish > AFTER_FIRST;
    if (allDone || timeout) {
      const results = this.hippos.map(h => ({
        id: h.id, name: h.name, place: h.place, time: h.done ? h.finishT : null, ...h.stats,
      })).sort((a, b) => a.place - b.place);
      this.finished = {
        kind: 'race', time: Math.round(this.raceTime * 10) / 10,
        melons: this.melons.filter(m => m.taken).length, total: this.melons.length, stats: results,
      };
      this.events.push({ t: 'win' });
    }
  }

  save() { return JSON.parse(JSON.stringify(this, (k, v) => (k === 'level' || k === 'events') ? undefined : v)); }
  static load(level, data) { const s = new RiverSim(level); Object.assign(s, JSON.parse(JSON.stringify(data))); s.events = []; return s; }

  // Temps restant pour les retardataires (affiché en HUD)
  timeLeft() { return this.firstFinish === null ? null : Math.max(0, AFTER_FIRST - (this.raceTime - this.firstFinish)); }

  snapshot() {
    const r1 = v => Math.round(v * 10) / 10;
    const tl = this.timeLeft();
    return {
      lv: this.level.index, g: this.gen, k: this.tick,
      tm: Math.round(this.raceTime * 10) / 10, rt: Math.round(this.raceTime * 1000) / 1000,
      cd: Math.max(0, Math.round(this.countdown * 10) / 10),
      tl: tl === null ? -1 : Math.ceil(tl),
      h: this.hippos.map(h => [
        h.id, r1(h.x), r1(h.y), Math.round(h.vx), Math.round(h.vy), Math.round(h.ang * 100),
        Math.round(h.charge * 100), Math.round(h.gas),
        (h.stun > 0 ? 1 : 0) | (h.air > 0 ? 2 : 0) | (h.charging ? 4 : 0) | (h.done ? 8 : 0) | (h.inv > 0 ? 16 : 0) | (h.fire > 0 ? 32 : 0),
        Math.round(h.aimX * 100), Math.round(h.aimY * 100), h.place, Math.round(Math.max(0, h.air) * 100),
      ]),
      br: this.barrels.map(b => [r1(b.x), r1(b.y)]),
      b: this.beans.map(b => b.t > 0 ? 0 : 1),
      m: this.melons.map(m => m.taken ? 1 : 0),
      ch: this.chilis.map(c => c.t > 0 ? 0 : 1),
      w: this.finished,
    };
  }
}

export function unpackRiverHippo(a) {
  return {
    id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], ang: a[5] / 100, charge: a[6] / 100, gas: a[7],
    stun: !!(a[8] & 1), air: !!(a[8] & 2), charging: !!(a[8] & 4), done: !!(a[8] & 8), inv: !!(a[8] & 16), fire: !!(a[8] & 32),
    aimX: a[9] / 100, aimY: a[10] / 100, place: a[11], airT: a[12] / 100,
  };
}
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
