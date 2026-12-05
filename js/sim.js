// Simulation physique du jeu (tourne chez l'hôte, et en solo).
// Aucun accès au DOM : testable sous Node.
import { T } from './level.js?v=6';

export const R = 17;            // rayon d'un hippo
export const CRATE_H = 19;      // demi-taille d'une caisse
const G = 1500;
const WALK = 190;
const FART_MIN = 360, FART_MAX = 920, CHARGE_TIME = 0.9;
export const GAS_MAX = 100;
const COST_MIN = 18, COST_VAR = 32;
const GROUND_REGEN = 35;
const MAXV = 1500;
const MAX_FALL = 1150;          // vitesse de chute max : on garde le contrôle pendant les longues chutes
const TORCH_BOOST = 1.7;
const VENT_ACC = 2800;
const SPRING_V = 1050;          // champignon : rebond (~9 cases)
const ICE_ACC = 380;            // glace : on accélère et on freine très peu
const SUB = 3;
export { COLORS } from './skins.js?v=6';

const fartCost = c => COST_MIN + COST_VAR * c;

export class Sim {
  constructor(level) {
    this.level = level;
    this.gen = 0;
    this.reset();
  }

  reset() {
    const L = this.level;
    this.gen++;
    this.grid = L.tiles.map(r => r.split(''));
    this.broken = [];
    this.tick = 0;
    this.time = 0;
    this.finished = null;
    this.events = [];
    this.cp = 0;
    this.beans = L.beans.map(b => ({ x: b.x, y: b.y, t: 0 }));
    this.melons = L.melons.map(m => ({ x: m.x, y: m.y, taken: false }));
    this.crates = L.crates.map((c, i) => ({
      kind: 'crate', i, x: c.x, y: c.y, ox: c.x, oy: c.y, vx: 0, vy: 0,
      grounded: false, support: null, w: 1,
    }));
    // Boutons et portes
    this.plates = L.plates.map(p => {
      const cells = [];
      this.grid.forEach((row, y) => row.forEach((ch, x) => { if (ch === p.id) cells.push({ x, y }); }));
      return { ...p, cells, pressed: false, latched: false, load: 0 };
    });
    // Plateformes mobiles (va-et-vient)
    this.movers = (L.movers || []).map((m, i) => ({ kind: 'mover', i, ...m, x: m.x0, y: m.y0, vx: 0, vy: 0, dx: 0, dy: 0 }));
    this.placeMovers(0, 0);
    this.doors = {};
    for (const p of this.plates) {
      const cells = [];
      this.grid.forEach((row, y) => row.forEach((ch, x) => { if (ch === p.door) cells.push({ x, y }); }));
      this.doors[p.door] = { id: p.door, cells, open: false };
    }
    const old = this.hippos || [];
    this.hippos = [];
    for (const h of old) this.addPlayer(h.id, h.name);
  }

  // ---------- Joueurs
  addPlayer(id, name) {
    if (this.hippos.find(h => h.id === id)) return;
    const h = {
      kind: 'hippo', id, name, x: 0, y: 0, vx: 0, vy: 0, facing: 1,
      gas: GAS_MAX, charging: false, charge: 0, grounded: false, groundT: 0,
      support: null, w: 1, dead: 0, mud: false, squash: 0, walkPhase: 0,
      inp: { ax: 0, ay: 0, fp: 0, fr: 0 }, seenP: 0, seenR: 0, aimX: 0, aimY: -1,
      stats: { farts: 0, deaths: 0, melons: 0 },
    };
    this.hippos.push(h);
    this.placeAtCheckpoint(h);
  }
  removePlayer(id) { this.hippos = this.hippos.filter(h => h.id !== id); }
  setInput(id, inp) {
    const h = this.hippos.find(h => h.id === id);
    if (!h) return;
    // Si le joueur vient d'arriver (compteurs déjà avancés), on se synchronise
    if (h.seenP === 0 && h.seenR === 0 && inp.fp > 1) { h.seenP = inp.fp; h.seenR = inp.fr; }
    h.inp = { ax: +inp.ax || 0, ay: +inp.ay || 0, fp: inp.fp | 0, fr: inp.fr | 0 };
  }
  respawn(id) {
    const h = this.hippos.find(h => h.id === id);
    if (h && !h.dead) this.kill(h);
  }

  placeAtCheckpoint(h) {
    const cp = this.level.checkpoints[this.cp];
    const slot = Math.max(0, this.hippos.indexOf(h));
    // On répartit les hippos autour du drapeau, sans jamais les mettre dans un mur
    const offs = [(slot % 4) * 38 - 57, 0, -38, 38, -19, 19];
    h.x = cp.x; h.y = cp.y;
    for (const o of offs) {
      if (this.freeAt(cp.x + o, cp.y)) { h.x = cp.x + o; break; }
    }
    h.vx = h.vy = 0; h.gas = GAS_MAX; h.charging = false; h.charge = 0; h.dead = 0;
  }

  kill(h) {
    h.dead = 1.0; h.charging = false; h.charge = 0;
    h.stats.deaths++;
    this.events.push({ t: 'die', id: h.id, x: h.x, y: h.y });
    h.vx = h.vy = 0;
  }

  freeAt(x, y) {
    for (const [dx, dy] of [[-R, 0], [R, 0], [0, -R], [0, R - 2], [0, 0]]) {
      const ch = this.tileAt(Math.floor((x + dx) / T), Math.floor((y + dy) / T));
      if (this.isSolidCh(ch) || ch === '^' || ch === '~') return false;
    }
    return true;
  }

  // ---------- Sauvegarde complète (pour qu'un autre joueur reprenne la partie)
  save() {
    return JSON.parse(JSON.stringify(this, (k, v) =>
      (k === 'level' || k === 'events' || k === 'grid') ? undefined : (k === 'support' || k === 'supportPrev') ? null : v));
  }
  static load(level, data) {
    const s = new Sim(level);
    Object.assign(s, JSON.parse(JSON.stringify(data)));
    s.events = [];
    s.grid = level.tiles.map(r => r.split(''));
    for (const i of s.broken) s.grid[Math.floor(i / level.w)][i % level.w] = '.';
    return s;
  }

  // ---------- Tuiles
  tileAt(x, y) {
    if (x < 0 || x >= this.level.w) return '#';
    if (y < 0) return '.';
    if (y >= this.level.h) return '.';
    return this.grid[y][x];
  }
  isSolidCh(ch) {
    if (ch === '#' || ch === 'X' || ch === 'W' || ch === 'I' || ch === 'M') return true;
    const d = this.doors[ch];
    return d ? !d.open : false;
  }

  // ---------- Boucle
  step(dt) {
    if (this.finished) return;
    this.tick++;
    this.time += dt;
    for (const h of this.hippos) this.controlHippo(h, dt);
    this.placeMovers(this.time, dt);
    // Ceux qui sont posés sur une plateforme mobile bougent avec elle
    for (const b of this.bodies()) {
      const sp = b.supportPrev;
      if (sp && sp.kind === 'mover') { b.x += sp.dx; b.y += sp.dy; }
    }
    for (const b of this.bodies()) { b.vy += G * dt; b.grounded = false; b.support = null; b.ice = false; }
    // Ventilos : courant d'air ascendant, qui faiblit en haut de la colonne
    for (const v of this.level.vents || []) {
      for (const b of this.bodies()) {
        if (b.x < v.x0 || b.x > v.x1 || b.y > v.bot || b.y < v.top - 20) continue;
        const f = Math.max(0, Math.min(1, (b.y - v.top) / 60));
        b.vy -= VENT_ACC * f * dt;
        if (b.vy < -520) b.vy = -520;
        b.vy *= Math.exp(-1.5 * dt);
      }
    }
    for (const c of this.crates) {
      if (c.groundedPrev) c.vx *= Math.exp((c.icePrev ? -0.4 : -7) * dt);
    }
    const sdt = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      for (const b of this.bodies()) {
        b.pvy = b.y;
        clampV(b);
        if (b.vy > MAX_FALL) b.vy = MAX_FALL;
        b.x += b.vx * sdt; b.y += b.vy * sdt;
      }
      for (let it = 0; it < 2; it++) {
        this.collideBodies();
        for (const h of this.liveHippos()) this.collideCircleTiles(h);
        for (const c of this.crates) this.collideCrateTiles(c);
        if (this.movers.length) for (const b of this.bodies()) this.collideMovers(b);
      }
    }
    for (const c of this.crates) { c.groundedPrev = c.grounded; c.icePrev = c.ice; c.supportPrev = c.support; }
    this.updateWorld(dt);
  }

  bodies() { return [...this.liveHippos(), ...this.crates]; }
  liveHippos() { return this.hippos.filter(h => !h.dead); }

  controlHippo(h, dt) {
    if (h.dead) {
      h.dead -= dt;
      if (h.dead <= 0) { this.placeAtCheckpoint(h); this.events.push({ t: 'spawn', id: h.id }); }
      return;
    }
    const inp = h.inp;
    const mag = Math.hypot(inp.ax, inp.ay);
    if (mag > 0.3) { h.aimX = inp.ax / mag; h.aimY = inp.ay / mag; }
    else { h.aimX = 0; h.aimY = -1; }

    const maxCharge = Math.max(0, Math.min(1, (h.gas - COST_MIN) / COST_VAR));
    if (inp.fp > h.seenP) {
      h.seenP = inp.fp;
      if (h.gas >= COST_MIN) { h.charging = true; h.charge = 0; }
      else this.events.push({ t: 'dry', id: h.id, x: h.x, y: h.y });
    }
    if (h.charging) h.charge = Math.min(maxCharge, h.charge + dt / CHARGE_TIME);
    if (inp.fr > h.seenR) {
      h.seenR = inp.fr;
      if (h.charging) this.fart(h);
      h.charging = false;
    }

    // Marche
    const ax = Math.abs(inp.ax) > 0.25 ? inp.ax : 0;
    if (ax) h.facing = ax > 0 ? 1 : -1;
    // Debout sur un copain ou une caisse qui bouge : on est emporté avec
    const sup = h.supportPrev, base = sup && typeof sup === 'object' && sup.kind !== 'mover' ? sup.vx : 0;
    const target = base + (h.charging ? 0 : ax * WALK * (h.mud ? 0.5 : 1));
    if (h.groundedPrev) {
      const acc = h.icePrev ? ICE_ACC : (Math.abs(h.vx) > WALK + 20 ? 3600 : 2600);
      h.vx = approach(h.vx, target, acc * dt);
      if (ax) h.walkPhase += dt * 14;
    } else if (ax) {
      if ((ax > 0 && h.vx < target) || (ax < 0 && h.vx > target)) h.vx = approach(h.vx, target, 700 * dt);
    }
    // Gaz : recharge au sol
    if (h.groundedPrev) {
      h.groundT += dt;
      if (h.groundT > 0.25 && !h.charging) h.gas = Math.min(GAS_MAX, h.gas + GROUND_REGEN * dt);
    } else h.groundT = 0;
    if (h.mud) { h.vx *= Math.exp(-4 * dt); h.vy *= Math.exp(-6 * dt); }
    h.squash = Math.max(0, h.squash - dt * 4);
  }

  fart(h) {
    const c = h.charge;
    const cost = fartCost(c);
    if (h.gas < COST_MIN) return;
    h.gas = Math.max(0, h.gas - cost);
    const dx = h.aimX, dy = h.aimY;
    let imp = FART_MIN + (FART_MAX - FART_MIN) * c;
    const bx0 = h.x - dx * R * 1.1, by0 = h.y - dy * R * 1.1;
    const torch = (this.level.torches || []).find(t => Math.hypot(t.x - bx0, t.y - by0) < 62);
    if (torch) {
      imp *= TORCH_BOOST;
      this.events.push({ t: 'fire', x: torch.x, y: torch.y, dx, dy });
    }
    const proj = h.vx * dx + h.vy * dy;
    if (proj < 0) { h.vx -= dx * proj; h.vy -= dy * proj; }
    h.vx += dx * imp; h.vy += dy * imp;
    if (dx) h.facing = dx > 0 ? 1 : -1;
    h.squash = 1;
    h.stats.farts++;
    // Nuage de gaz côté fesses
    const bx = h.x - dx * R * 1.1, by = h.y - dy * R * 1.1;
    const rad = 45 + 65 * c;
    for (const b of this.bodies()) {
      if (b === h) continue;
      const ex = b.x - bx, ey = b.y - by;
      const d = Math.max(0, Math.hypot(ex, ey) - (b.kind === 'hippo' ? R : CRATE_H));
      if (d >= rad) continue;
      const fall = 1 - d / rad;
      const l = Math.hypot(ex, ey) || 1;
      let px = (ex / l) * 0.5 - dx * 0.5, py = (ey / l) * 0.5 - dy * 0.5;
      const pl = Math.hypot(px, py) || 1;
      px /= pl; py /= pl;
      const str = (320 + 620 * c) * fall / (b.kind === 'crate' ? 1.4 : 1);
      b.vx += px * str; b.vy += py * str - (b.kind === 'hippo' ? 80 * fall : 0);
    }
    // Murs fissurés
    if (c >= 0.55) {
      const x0 = Math.floor((bx - rad) / T), x1 = Math.floor((bx + rad) / T);
      const y0 = Math.floor((by - rad) / T), y1 = Math.floor((by + rad) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (this.tileAt(tx, ty) !== 'X') continue;
        const cx = clamp(bx, tx * T, tx * T + T), cy = clamp(by, ty * T, ty * T + T);
        if (Math.hypot(bx - cx, by - cy) < rad) {
          this.grid[ty][tx] = '.';
          this.broken.push(ty * this.level.w + tx);
          this.events.push({ t: 'break', x: tx * T + T / 2, y: ty * T + T / 2 });
        }
      }
    }
    this.events.push({ t: 'fart', id: h.id, x: bx, y: by, dx, dy, c: Math.round(c * 100) / 100 });
  }

  // ---------- Collisions
  collideCircleTiles(h) {
    const x0 = Math.floor((h.x - R) / T), x1 = Math.floor((h.x + R) / T);
    const y0 = Math.floor((h.y - R) / T), y1 = Math.floor((h.y + R) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = this.tileAt(tx, ty);
      const left = tx * T, top = ty * T;
      if (ch === '=') {
        if (h.inp.ay > 0.7) continue;
        if (h.vy >= 0 && h.pvy + R <= top + 4 && h.y + R > top && h.x > left - R * 0.6 && h.x < left + T + R * 0.6) {
          h.y = top - R; h.vy = 0; h.grounded = true; h.support = 'ground';
        }
        continue;
      }
      if (!this.isSolidCh(ch)) continue;
      const cx = clamp(h.x, left, left + T), cy = clamp(h.y, top, top + T);
      let nx = h.x - cx, ny = h.y - cy;
      let d = Math.hypot(nx, ny);
      if (d >= R) continue;
      if (d < 1e-6) { nx = 0; ny = -1; d = 0; } else { nx /= d; ny /= d; }
      const pen = R - d;
      h.x += nx * pen; h.y += ny * pen;
      const vn = h.vx * nx + h.vy * ny;
      if (vn < 0) { h.vx -= nx * vn; h.vy -= ny * vn; }
      if (ny < -0.6) {
        h.grounded = true; h.support = 'ground';
        if (ch === 'I') h.ice = true;
        if (ch === 'M' && !(h.inp.ay > 0.7)) this.bounce(h, left + T / 2, top);
      }
    }
  }

  // Champignon : rebond (maintenir ↓ pour rester dessus)
  bounce(b, x, y) {
    b.vy = -SPRING_V * (b.kind === 'crate' ? 0.8 : 1);
    b.grounded = false; b.support = null;
    if (!(b.springT > this.time - 0.15)) this.events.push({ t: 'spring', x, y });
    b.springT = this.time;
  }

  placeMovers(t, dt) {
    for (const m of this.movers) {
      const k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / m.period + (m.phase || 0)));
      const nx = m.x0 + (m.x1 - m.x0) * k, ny = m.y0 + (m.y1 - m.y0) * k;
      m.dx = nx - m.x; m.dy = ny - m.y;
      m.vx = dt ? m.dx / dt : 0; m.vy = dt ? m.dy / dt : 0;
      m.x = nx; m.y = ny;
    }
  }
  collideMovers(b) {
    const hippo = b.kind === 'hippo', S = hippo ? R : CRATE_H;
    for (const m of this.movers) {
      const l = m.x - m.hw, r = m.x + m.hw, t = m.y - m.hh, btm = m.y + m.hh;
      let nx, ny, pen;
      if (hippo) {
        const cx = clamp(b.x, l, r), cy = clamp(b.y, t, btm);
        nx = b.x - cx; ny = b.y - cy;
        const d = Math.hypot(nx, ny);
        if (d >= R) continue;
        if (d < 1e-6) { nx = 0; ny = -1; pen = R + (b.y - t); } else { nx /= d; ny /= d; pen = R - d; }
      } else {
        const ox = Math.min(b.x + S - l, r - (b.x - S)), oy = Math.min(b.y + S - t, btm - (b.y - S));
        if (ox <= 0 || oy <= 0) continue;
        if (oy <= ox) { nx = 0; ny = b.y < m.y ? -1 : 1; pen = oy; } else { nx = b.x < m.x ? -1 : 1; ny = 0; pen = ox; }
      }
      b.x += nx * pen; b.y += ny * pen;
      const vn = (b.vx - m.vx) * nx + (b.vy - m.vy) * ny;
      if (vn < 0) { b.vx -= nx * vn; b.vy -= ny * vn; }
      if (ny < -0.6) { b.grounded = true; b.support = m; if (b.vy > m.vy) b.vy = m.vy; }
    }
  }

  collideCrateTiles(c) {
    const S = CRATE_H;
    const x0 = Math.floor((c.x - S) / T), x1 = Math.floor((c.x + S - 0.01) / T);
    const y0 = Math.floor((c.y - S) / T), y1 = Math.floor((c.y + S - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = this.tileAt(tx, ty);
      const left = tx * T, top = ty * T;
      if (ch === '=') {
        if (c.vy >= 0 && c.pvy + S <= top + 4 && c.y + S > top) {
          c.y = top - S; c.vy = 0; c.grounded = true; c.support = 'ground';
        }
        continue;
      }
      if (!this.isSolidCh(ch)) continue;
      const ox = Math.min(c.x + S - left, left + T - (c.x - S));
      const oy = Math.min(c.y + S - top, top + T - (c.y - S));
      if (ox <= 0 || oy <= 0) continue;
      if (oy <= ox) {
        if (c.y < top + T / 2) {
          const vy0 = c.vy;
          c.y -= oy; if (c.vy > 0) c.vy = 0; c.grounded = true; c.support = 'ground';
          if (ch === 'I') c.ice = true;
          if (ch === 'M' && vy0 > 150) this.bounce(c, left + T / 2, top);
        }
        else { c.y += oy; if (c.vy < 0) c.vy = 0; }
      } else {
        if (c.x < left + T / 2) { c.x -= ox; if (c.vx > 0) c.vx = 0; }
        else { c.x += ox; if (c.vx < 0) c.vx = 0; }
      }
    }
  }

  collideBodies() {
    const hs = this.liveHippos(), cs = this.crates;
    // hippo / hippo
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      const a = hs[i], b = hs[j];
      let nx = b.x - a.x, ny = b.y - a.y;
      const d = Math.hypot(nx, ny);
      if (d >= 2 * R || d < 1e-6) continue;
      nx /= d; ny /= d;
      const pen = 2 * R - d;
      a.x -= nx * pen / 2; a.y -= ny * pen / 2;
      b.x += nx * pen / 2; b.y += ny * pen / 2;
      resolveVel(a, b, nx, ny, 1, 1);
      if (ny > 0.6) { a.grounded = true; a.support = b; }      // a est sur b
      if (ny < -0.6) { b.grounded = true; b.support = a; }
    }
    // hippo / caisse
    for (const h of hs) for (const c of cs) {
      const S = CRATE_H;
      const cx = clamp(h.x, c.x - S, c.x + S), cy = clamp(h.y, c.y - S, c.y + S);
      let nx = h.x - cx, ny = h.y - cy;      // de la caisse vers l'hippo
      let d = Math.hypot(nx, ny);
      if (d >= R) continue;
      if (d < 1e-6) { nx = 0; ny = h.y < c.y ? -1 : 1; d = 0; } else { nx /= d; ny /= d; }
      const pen = R - d;
      const mh = 1, mc = 1.3;
      h.x += nx * pen * mc / (mh + mc); h.y += ny * pen * mc / (mh + mc);
      c.x -= nx * pen * mh / (mh + mc); c.y -= ny * pen * mh / (mh + mc);
      resolveVel(c, h, nx, ny, mc, mh);
      if (ny < -0.6) { h.grounded = true; h.support = c; }
      if (ny > 0.6) { c.grounded = true; c.support = h; }
    }
    // caisse / caisse
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j], S2 = CRATE_H * 2;
      const ox = S2 - Math.abs(b.x - a.x), oy = S2 - Math.abs(b.y - a.y);
      if (ox <= 0 || oy <= 0) continue;
      if (oy < ox) {
        const s = b.y > a.y ? 1 : -1;
        a.y -= s * oy / 2; b.y += s * oy / 2;
        resolveVel(a, b, 0, s, 1, 1);
        if (s > 0) { a.grounded = true; a.support = b; } else { b.grounded = true; b.support = a; }
      } else {
        const s = b.x > a.x ? 1 : -1;
        a.x -= s * ox / 2; b.x += s * ox / 2;
        resolveVel(a, b, s, 0, 1, 1);
      }
    }
  }

  // ---------- Monde
  updateWorld(dt) {
    const L = this.level;
    // Dangers et zones
    for (const h of this.liveHippos()) {
      if (h.y > L.h * T + 200) { this.kill(h); continue; }
      h.mud = false;
      const x0 = Math.floor((h.x - R + 4) / T), x1 = Math.floor((h.x + R - 4) / T);
      const y0 = Math.floor((h.y - R + 4) / T), y1 = Math.floor((h.y + R - 2) / T);
      let dead = false;
      for (let ty = y0; ty <= y1 && !dead; ty++) for (let tx = x0; tx <= x1; tx++) {
        const ch = this.tileAt(tx, ty);
        if (ch === '^' && h.y + R > ty * T + 22) { dead = true; break; }
        if (ch === 'v' && h.y - R < ty * T + 18) { dead = true; break; }
        if (ch === '~' && h.y + R > ty * T + 10) { dead = true; break; }
        if (ch === 'E') h.mud = true;
      }
      if (dead) { this.kill(h); continue; }
      // haricots
      for (const b of this.beans) {
        if (b.t <= 0 && Math.hypot(h.x - b.x, h.y - b.y) < R + 12) {
          b.t = 7; h.gas = GAS_MAX;
          this.events.push({ t: 'bean', id: h.id, x: b.x, y: b.y });
        }
      }
      for (const m of this.melons) {
        if (!m.taken && Math.hypot(h.x - m.x, h.y - m.y) < R + 16) {
          m.taken = true; h.stats.melons++;
          this.events.push({ t: 'melon', id: h.id, x: m.x, y: m.y });
        }
      }
      L.checkpoints.forEach((cp, i) => {
        if (i > this.cp && Math.abs(h.x - cp.x) < 40 && Math.abs(h.y - cp.y) < 60) {
          this.cp = i;
          this.events.push({ t: 'cp', id: h.id, x: cp.x, y: cp.y });
        }
      });
    }
    for (const b of this.beans) if (b.t > 0) b.t -= dt;
    // Caisses perdues
    for (const c of this.crates) {
      const ch = this.tileAt(Math.floor(c.x / T), Math.floor((c.y + CRATE_H - 2) / T));
      if (c.y > L.h * T + 200 || ch === '~') {
        c.x = c.ox; c.y = c.oy; c.vx = c.vy = 0;
        this.events.push({ t: 'crate', x: c.x, y: c.y });
      }
    }
    // Boutons
    const all = this.bodies();
    for (const p of this.plates) {
      const direct = new Set();
      const l = Math.min(...p.cells.map(c => c.x)) * T, r = (Math.max(...p.cells.map(c => c.x)) + 1) * T;
      const bot = p.cells[0].y * T + T;
      for (const b of all) {
        const hs = b.kind === 'hippo' ? R : CRATE_H;
        if (b.x > l && b.x < r && b.y + hs > bot - 10 && b.y + hs < bot + 6) direct.add(b);
      }
      let load = 0;
      for (const b of all) {
        let s = b, n = 0;
        while (s && s !== 'ground' && n < 8) {
          if (direct.has(s)) { load += b.w; break; }
          s = s.support; n++;
        }
      }
      p.load = load;
      const was = p.pressed;
      p.pressed = load >= p.weight;
      if (p.pressed && !was) this.events.push({ t: 'plate', x: p.cells[0].x * T + T / 2, y: p.cells[0].y * T + T });
      if (p.pressed && p.latch) p.latched = true;
    }
    // Portes (une porte peut avoir plusieurs boutons : elle s'ouvre si l'un d'eux est actif)
    for (const d of Object.values(this.doors)) {
      const want = this.plates.some(p => p.door === d.id && (p.pressed || p.latched));
      if (want && !d.open) {
        d.open = true;
        this.events.push({ t: 'door', x: d.cells[0].x * T + T / 2, y: d.cells[0].y * T });
      } else if (!want && d.open) {
        const blocked = all.some(b => d.cells.some(cell => {
          const hs = b.kind === 'hippo' ? R : CRATE_H;
          return b.x + hs > cell.x * T && b.x - hs < cell.x * T + T && b.y + hs > cell.y * T && b.y - hs < cell.y * T + T;
        }));
        if (!blocked) { d.open = false; this.events.push({ t: 'door', x: d.cells[0].x * T + T / 2, y: d.cells[0].y * T }); }
      }
    }
    // Victoire : tous les hippos dans la boue
    const live = this.hippos;
    if (live.length && live.every(h => !h.dead && h.mud)) {
      this.finished = {
        time: Math.round(this.time * 10) / 10,
        melons: this.melons.filter(m => m.taken).length,
        total: this.melons.length,
        stats: this.hippos.map(h => ({ id: h.id, name: h.name, ...h.stats })),
      };
      this.events.push({ t: 'win' });
    }
    for (const h of this.hippos) { h.groundedPrev = h.grounded; h.supportPrev = h.support; h.icePrev = h.ice; }
  }

  // ---------- Instantané (réseau + rendu)
  snapshot() {
    const r1 = v => Math.round(v * 10) / 10;
    return {
      lv: this.level.index || 0,
      g: this.gen,
      k: this.tick,
      tm: Math.round(this.time * 10) / 10,
      h: this.hippos.map(h => [
        h.id, r1(h.x), r1(h.y), Math.round(h.vx), Math.round(h.vy), h.facing,
        Math.round(h.charge * 100), Math.round(h.gas),
        (h.dead > 0 ? 1 : 0) | (h.grounded ? 2 : 0) | (h.charging ? 4 : 0) | (h.mud ? 8 : 0),
        Math.round(h.aimX * 100), Math.round(h.aimY * 100), Math.round(h.squash * 100),
      ]),
      c: this.crates.map(c => [r1(c.x), r1(c.y)]),
      mv: this.movers.map(m => [r1(m.x), r1(m.y)]),
      d: Object.values(this.doors).map(d => d.open ? 1 : 0),
      p: this.plates.map(p => (p.pressed || p.latched) ? 1 : 0),
      b: this.beans.map(b => b.t > 0 ? 0 : 1),
      m: this.melons.map(m => m.taken ? 1 : 0),
      x: this.broken,
      cp: this.cp,
      w: this.finished,
    };
  }
}

function resolveVel(a, b, nx, ny, ma, mb) {
  // n pointe de a vers b
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv >= 0) return;
  const j = -rv / (1 / ma + 1 / mb);
  a.vx -= nx * j / ma; a.vy -= ny * j / ma;
  b.vx += nx * j / mb; b.vy += ny * j / mb;
}
function clampV(b) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > MAXV) { b.vx *= MAXV / s; b.vy *= MAXV / s; }
}
function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
