// Simulation physique du jeu (tourne chez l'hôte, et en solo).
// Aucun accès au DOM : testable sous Node.
import { T } from './level.js?v=11';

export const R = 17;            // rayon d'un hippo normal
export const CRATE_H = 19;      // demi-taille d'une caisse
const G = 1500;
const WALK = 190;
const FART_MIN = 360, FART_MAX = 920, CHARGE_TIME = 0.9;
export const GAS_MAX = 100;
export const GOLD_MAX = 200;    // haricot doré : jauge doublée
const COST_MIN = 18, COST_VAR = 32;
const GROUND_REGEN = 35;
const MAXV = 1500;
const MAX_FALL = 1150;          // vitesse de chute max : on garde le contrôle pendant les longues chutes
const TORCH_BOOST = 1.7;
const VENT_ACC = 2800;
const SPRING_V = 1050;          // champignon : rebond (~9 cases)
const ICE_ACC = 380;            // glace : on accélère et on freine très peu
const PUFF_WAIT = 0.35;         // retenir son prout : on commence à gonfler après 0,35 s à pleine charge
const PUFF_TIME = 1.6;          // temps pour gonfler complètement
const PUFF_OVER = 2.2;          // temps max complètement gonflé avant… BOUM
const LIFT_V = 190;             // vitesse de montée max d'un ballon
const ROPE = 210;               // longueur de la corde (niveau « attachés »)
const AIR_TIME = 10;            // secondes sous l'eau avant de manquer d'air
const FIRE_TIME = 10;
const AIM_GRACE = 0.15;         // on lâche la direction juste avant PROUT : la visée est gardée un court instant
const BUMP_V = 640;             // pics caoutchouc : on est repoussé à cette vitesse
const CRUMBLE_T = 0.45;         // bloc qui s'effondre : secondes avant de tomber
const CRUMBLE_BACK = 4;         // … et avant de revenir
const STOMP_V = 640;            // rebond quand on écrase un ennemi
const RING_V = 900;             // anneau turbo : propulsion vers le haut
const SUB = 3;
export { COLORS } from './skins.js?v=11';

// Tailles : rayon, poids sur les boutons, masse (pour les chocs et le souffle)
export const SIZES = {
  n: { r: 17, w: 1, m: 1, walk: 1, self: 1, blast: 1, rad: 1, cost: 1 },
  mini: { r: 10, w: 0.5, m: 0.45, walk: 0.9, self: 0.9, blast: 0.45, rad: 0.6, cost: 0.8 },
  mega: { r: 27, w: 2, m: 2.6, walk: 0.8, self: 0.85, blast: 1.5, rad: 1.3, cost: 1.4 },
};
export const SIZE_IDS = ['n', 'mini', 'mega'];
export const MOD_IDS = ['moon', 'mini', 'mega', 'infgas', 'ice', 'rope', 'wind', 'chaos'];

const fartCost = c => COST_MIN + COST_VAR * c;

export class Sim {
  constructor(level, mods = {}) {
    this.level = level;
    this.mods = {};
    for (const k of MOD_IDS) if (mods[k]) this.mods[k] = true;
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
    this.gold = (L.goldBeans || []).map(b => ({ x: b.x, y: b.y, by: null }));
    this.chilis = (L.chilis || []).map(b => ({ x: b.x, y: b.y, t: 0 }));
    this.potions = (L.potions || []).map(p => ({ x: p.x, y: p.y, kind: p.kind, t: 0 }));
    this.bears = (L.bears || []).map(b => ({ x: b.x, y: b.y, range: b.range || 9 * T, n: 0, awake: 0 }));
    this.melons = L.melons.map(m => ({ x: m.x, y: m.y, taken: false }));
    this.crates = L.crates.map((c, i) => ({
      kind: 'crate', i, x: c.x, y: c.y, ox: c.x, oy: c.y, vx: 0, vy: 0,
      grounded: false, support: null, w: 1, m: 1.3, gdir: 1, balloon: !!c.balloon, bal: 0,
    }));
    this.clouds = [];
    this.crumble = {};        // index de case -> { s: secondes avant de tomber } ou { back: secondes avant de revenir }
    this.blinkPh = 0; this.blinkWarn = 0;
    this.enemies = (L.enemies || []).map(e => ({ ...e, ex: e.x, ey: e.y, dir: e.dir || 1, stun: 0 }));
    this.cannons = (L.cannons || []).map(k => ({ ...k, t: k.phase || 0 }));
    this.shots = [];
    this.rings = (L.rings || []).map(r => ({ x: r.x, y: r.y, t: 0 }));
    this.chase = L.chase ? L.chase.x : null;
    this.chasePause = L.chase ? (L.chase.pause ?? 3) : 0;
    this.lava = L.rise ? L.rise.y : null;
    this.lavaPause = L.rise ? (L.rise.pause ?? 4) : 0;
    this.wind = 0; this.windWarn = 0;
    this.chaosT = 8;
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

  get ropeOn() { return !!(this.level.rope || this.mods.rope); }
  get windCfg() { return this.level.wind || (this.mods.wind ? { period: 10, force: 650 } : null); }
  defaultSize() { return this.mods.mini ? 'mini' : this.mods.mega ? 'mega' : 'n'; }

  // ---------- Joueurs
  addPlayer(id, name) {
    if (this.hippos.find(h => h.id === id)) return;
    const h = {
      kind: 'hippo', id, name, x: 0, y: 0, vx: 0, vy: 0, facing: 1,
      gas: GAS_MAX, charging: false, charge: 0, grounded: false, groundT: 0,
      support: null, w: 1, m: 1, r: R, size: 'n', sizeT: 0, gdir: 1, zone: null,
      dead: 0, mud: false, squash: 0, walkPhase: 0,
      puff: 0, full: 0, over: 0, forcePuff: 0, flipT: 0, gold: false, fire: 0, air: 1,
      inp: { ax: 0, ay: 0, fp: 0, fr: 0 }, seenP: 0, seenR: 0, aimX: 0, aimY: -1,
      stats: { farts: 0, deaths: 0, melons: 0 },
    };
    this.hippos.push(h);
    this.placeAtCheckpoint(h);
  }
  removePlayer(id) {
    const h = this.hippos.find(h => h.id === id);
    if (h) this.dropGold(h);
    this.hippos = this.hippos.filter(h => h.id !== id);
  }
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

  setSize(h, kind, src) {
    const S = SIZES[kind];
    const ny = h.y - (S.r - h.r) * (h.gdir || 1);
    if (S.r > h.r && !this.fits(h.x, ny, S.r, kind === 'mini')) return false;
    h.size = kind; h.r = S.r; h.m = S.m;
    h.w = src === 'mod' ? 1 : S.w;
    h.y = ny;
    return true;
  }

  placeAtCheckpoint(h) {
    const cp = this.level.checkpoints[this.cp];
    const slot = Math.max(0, this.hippos.indexOf(h));
    const ds = this.defaultSize();
    h.size = ds; h.r = SIZES[ds].r; h.m = SIZES[ds].m; h.w = 1; h.sizeT = 0;
    // On répartit les hippos autour du drapeau, sans jamais les mettre dans un mur
    const offs = [(slot % 4) * 38 - 57, 0, -38, 38, -19, 19];
    h.x = cp.x; h.y = cp.y + R - h.r;
    for (const o of offs) {
      if (this.fits(cp.x + o, h.y, h.r)) { h.x = cp.x + o; break; }
    }
    h.vx = h.vy = 0; h.gas = GAS_MAX; h.charging = false; h.charge = 0; h.dead = 0;
    h.puff = h.full = h.over = h.forcePuff = h.flipT = 0; h.fire = 0; h.air = 1; h.gold = false; h.gdir = 1;
  }

  // Niveau de la lave : on réapparaît sur le copain le plus haut
  placeOnTeammate(h) {
    const safe = o => this.lava !== null ? o.y < this.lava - 3 * T : o.x > this.chase + 5 * T;
    const mates = this.liveHippos().filter(o => o !== h && o.groundedPrev && safe(o)).sort((a, b) => this.lava !== null ? a.y - b.y : b.x - a.x);
    for (const m of mates) {
      for (const [dx, dy] of [[0, -2.2 * T], [-T, -T], [T, -T], [0, -3 * T]]) {
        if (this.fits(m.x + dx, m.y + dy, h.r)) { h.x = m.x + dx; h.y = m.y + dy; return true; }
      }
    }
    return false;
  }

  kill(h, why) {
    h.dead = 1.0; h.charging = false; h.charge = 0;
    h.stats.deaths++;
    this.dropGold(h);
    this.events.push({ t: 'die', id: h.id, x: h.x, y: h.y, why });
    h.vx = h.vy = 0; h.puff = 0;
  }
  dropGold(h) {
    if (!h.gold) return;
    h.gold = false;
    for (const g of this.gold) if (g.by === h.id) { g.by = null; this.events.push({ t: 'goldback', x: g.x, y: g.y }); }
  }

  // Un cercle de rayon r tient-il à cet endroit (sans mur, pics ni acide) ?
  fits(x, y, r, mini) {
    const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T);
    const y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = this.tileAt(tx, ty);
      const bad = (this.isSolidCh(ch) && !(mini && ch === 'G')) || ch === '^' || ch === '~' || ch === 'v';
      if (!bad) continue;
      const cx = clamp(x, tx * T, tx * T + T), cy = clamp(y, ty * T, ty * T + T);
      if (Math.hypot(x - cx, y - cy) < r - 1) return false;
    }
    return true;
  }
  freeAt(x, y) { return this.fits(x, y, R); }

  // ---------- Sauvegarde complète (pour qu'un autre joueur reprenne la partie)
  save() {
    return JSON.parse(JSON.stringify(this, (k, v) =>
      (k === 'level' || k === 'events' || k === 'grid') ? undefined : (k === 'support' || k === 'supportPrev') ? null : v));
  }
  static load(level, data) {
    const s = new Sim(level, data.mods || {});
    Object.assign(s, JSON.parse(JSON.stringify(data)));
    s.events = [];
    s.grid = level.tiles.map(r => r.split(''));
    for (const i of s.broken) s.grid[Math.floor(i / level.w)][i % level.w] = '.';
    for (const [i, c] of Object.entries(s.crumble || {})) if (c.back !== undefined) s.grid[Math.floor(i / level.w)][i % level.w] = '.';
    return s;
  }

  // ---------- Tuiles et zones
  tileAt(x, y) {
    if (x < 0 || x >= this.level.w) return '#';
    if (y < 0) return this.level.roof ? '#' : '.';   // certains niveaux ont un plafond tout en haut
    if (y >= this.level.h) return '.';
    return this.grid[y][x];
  }
  isSolidCh(ch) {
    if (ch === '#' || ch === 'X' || ch === 'W' || ch === 'I' || ch === 'M' || ch === 'Y' || ch === 'G' || ch === 'K' || ch === 'Q') return true;
    if (ch === 'R') return this.blinkPh === 0;      // blocs rouges / bleus : un seul des deux est solide à la fois
    if (ch === 'U') return this.blinkPh === 1;
    const d = this.doors[ch];
    return d ? !d.open : false;
  }
  zoneAt(x, y) {
    const zs = this.level.zones;
    if (!zs) return null;
    for (const z of zs) if (x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) return z;
    return null;
  }
  // Gravité ressentie par un corps (multiplicateur, dans le sens de sa gravité) + met à jour b.gdir
  gravOf(b) {
    const z = this.zoneAt(b.x, b.y);
    b.zone = z ? z.kind : null;
    let g = this.mods.moon ? 0.4 : 1, dir = 1;
    if (z) {
      if (z.kind === 'moon') g *= 0.35;
      else if (z.kind === 'flip') dir = -1;
      else if (z.kind === 'water') g = b.kind === 'hippo' ? -0.12 : 0.35;
    }
    if (b.flipT > 0) dir = -dir;
    if (b.kind === 'crate' && b.bal) g -= 1.4 * b.bal;
    if (b.kind === 'hippo' && b.puff) g -= 1.25 * b.puff;
    b.gdir = dir;
    b.gf = g;
    return g * dir;
  }

  // ---------- Boucle
  step(dt) {
    if (this.finished) return;
    this.tick++;
    this.time += dt;
    this.updateWind(dt);
    this.updateBlink(dt);
    for (const h of this.hippos) this.controlHippo(h, dt);
    this.placeMovers(this.time, dt);
    // Ceux qui sont posés sur une plateforme mobile bougent avec elle
    for (const b of this.bodies()) {
      const sp = b.supportPrev;
      if (sp && sp.kind === 'mover') { b.x += sp.dx; b.y += sp.dy; }
    }
    for (const b of this.bodies()) {
      const g = this.gravOf(b);
      b.vy += G * g * dt; b.grounded = false; b.support = null; b.ice = false;
      if (b.zone === 'water') { const k = Math.exp(-2.2 * dt); b.vx *= k; b.vy *= k; }
      // ballon / hippo gonflé : on monte doucement
      if (b.gf < 0 && b.vy * b.gdir < -LIFT_V) b.vy *= Math.exp(-3 * dt);
      if (this.wind && !b.groundedPrev) {
        const f = this.windCfg.force * this.wind * dt / (b.kind === 'crate' && !b.bal ? 2 : 1);
        if (b.vx * Math.sign(this.wind) < 420) b.vx += f;
      }
    }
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
      if (c.groundedPrev) c.vx *= Math.exp((c.icePrev || this.mods.ice ? -0.4 : -7) * dt);
    }
    const sdt = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      for (const b of this.bodies()) {
        b.pvy = b.y;
        clampV(b);
        const mf = b.zone === 'moon' || this.mods.moon ? 520 : b.zone === 'water' ? 260 : MAX_FALL;
        if (b.vy * b.gdir > mf) b.vy = mf * b.gdir;
        b.x += b.vx * sdt; b.y += b.vy * sdt;
      }
      for (let it = 0; it < 2; it++) {
        this.collideBodies();
        for (const h of this.liveHippos()) this.collideCircleTiles(h);
        for (const c of this.crates) this.collideCrateTiles(c);
        if (this.movers.length) for (const b of this.bodies()) this.collideMovers(b);
      }
      if (this.ropeOn) this.applyRope();
    }
    for (const c of this.crates) { c.groundedPrev = c.grounded; c.icePrev = c.ice; c.supportPrev = c.support; }
    this.updateWorld(dt);
  }

  bodies() { return [...this.liveHippos(), ...this.crates]; }
  liveHippos() { return this.hippos.filter(h => !h.dead); }

  controlHippo(h, dt) {
    const L = this.level;
    if (h.dead) {
      h.dead -= dt;
      if (h.dead <= 0) {
        this.placeAtCheckpoint(h);
        if (L.rise || L.chase) this.placeOnTeammate(h);
        this.events.push({ t: 'spawn', id: h.id });
      }
      return;
    }
    const inp = h.inp;
    const gd = h.gdir || 1;
    const mag = Math.hypot(inp.ax, inp.ay);
    h.aimT = mag > 0.3 ? 0 : (h.aimT || 0) + dt;
    if (mag > 0.3) { h.aimX = inp.ax / mag; h.aimY = inp.ay / mag; }
    else if (!(h.charging && h.aimT <= AIM_GRACE)) { h.aimX = 0; h.aimY = -gd; }
    const gmax = h.gold ? GOLD_MAX : GAS_MAX;
    const S = SIZES[h.size];

    const maxCharge = this.mods.infgas ? 1 : Math.max(0, Math.min(1, (h.gas - COST_MIN * S.cost) / (COST_VAR * S.cost)));
    if (inp.fp > h.seenP) {
      h.seenP = inp.fp;
      if (h.gas >= COST_MIN * S.cost || this.mods.infgas) { h.charging = true; h.charge = 0; h.full = 0; h.over = 0; }
      else this.events.push({ t: 'dry', id: h.id, x: h.x, y: h.y });
    }
    if (h.charging) {
      h.charge = Math.min(maxCharge, h.charge + dt / CHARGE_TIME);
      // Retenir son prout : à pleine charge, on gonfle comme un ballon… jusqu'à exploser
      if (h.charge >= 0.999) {
        h.full += dt;
        if (h.full > PUFF_WAIT) {
          if (h.puff === 0) this.events.push({ t: 'inflate', id: h.id, x: h.x, y: h.y });
          if (h.puff < 1) h.puff = Math.min(1, h.puff + dt / PUFF_TIME);
          else if ((h.over += dt) > PUFF_OVER) { this.popHippo(h); return; }
        }
      }
    }
    if (inp.fr > h.seenR) {
      h.seenR = inp.fr;
      if (h.charging) this.fart(h);
      h.charging = false;
      h.full = h.over = 0;
      h.puff = 0;
    }
    if (!h.charging && h.forcePuff <= 0) h.puff = 0;
    if (h.forcePuff > 0) { h.forcePuff -= dt; h.puff = Math.max(h.puff, 0.95); if (h.forcePuff <= 0 && !h.charging) h.puff = 0; }

    // Marche
    const ax = Math.abs(inp.ax) > 0.25 ? inp.ax : 0;
    if (ax) h.facing = ax > 0 ? 1 : -1;
    // Debout sur un copain ou une caisse qui bouge : on est emporté avec
    const sup = h.supportPrev, base = sup && typeof sup === 'object' && sup.kind !== 'mover' ? sup.vx : 0;
    const target = base + (h.charging ? 0 : ax * WALK * S.walk * (h.mud ? 0.5 : 1));
    if (h.zone === 'water') {
      // Nage : le joystick fait avancer dans toutes les directions
      const ay = Math.abs(inp.ay) > 0.25 ? inp.ay : 0;
      if (ax) h.vx = approach(h.vx, ax * 230, 600 * dt);
      if (ay) h.vy = approach(h.vy, ay * 230, 600 * dt);
    } else if (h.groundedPrev) {
      const acc = (h.icePrev || this.mods.ice) ? ICE_ACC : (Math.abs(h.vx) > WALK + 20 ? 3600 : 2600);
      h.vx = approach(h.vx, target, acc * dt);
      if (ax) h.walkPhase += dt * 14;
    } else if (h.puff > 0.2) {
      h.vx = approach(h.vx, ax * 130, 420 * dt);       // ballon : on dérive doucement
    } else if (ax) {
      if ((ax > 0 && h.vx < target) || (ax < 0 && h.vx > target)) h.vx = approach(h.vx, target, 700 * dt);
    }
    // Air sous l'eau
    const head = this.zoneAt(h.x, h.y - h.r * gd);
    if (head && head.kind === 'water') {
      h.air -= dt / AIR_TIME;
      if (h.air <= 0) { this.kill(h, 'drown'); return; }
    } else h.air = Math.min(1, h.air + dt * 0.8);
    // Gaz : recharge au sol
    if (this.mods.infgas) h.gas = gmax;
    else if (h.groundedPrev) {
      h.groundT += dt;
      if (h.groundT > 0.25 && !h.charging && !L.noRegen) h.gas = Math.min(gmax, h.gas + GROUND_REGEN * dt);
    } else h.groundT = 0;
    if (h.fire > 0) h.fire -= dt;
    if (h.flipT > 0) h.flipT -= dt;
    if (h.sizeT > 0 && (h.sizeT -= dt) <= 0) { if (!this.setSize(h, this.defaultSize(), 'mod')) h.sizeT = 0.5; }
    if (h.mud) { h.vx *= Math.exp(-4 * dt); h.vy *= Math.exp(-6 * dt); }
    h.squash = Math.max(0, h.squash - dt * 4);
  }

  // Trop gonflé : BOUM (on réapparaît au checkpoint, les voisins sont soufflés)
  popHippo(h) {
    const x = h.x, y = h.y;
    this.kill(h, 'pop');
    this.blast(x, y, 120, 700, h);
    this.events.push({ t: 'pop', id: h.id, x, y });
    this.noise(x, y, 1);
  }

  fart(h) {
    const c = h.charge;
    const S = SIZES[h.size];
    const cost = fartCost(c) * S.cost;
    if (h.gas < COST_MIN * S.cost && !this.mods.infgas) return;
    if (!this.mods.infgas) h.gas = Math.max(0, h.gas - cost);
    const dx = h.aimX, dy = h.aimY;
    const puff = h.puff, fire = h.fire > 0;
    let imp = (FART_MIN + (FART_MAX - FART_MIN) * c) * S.self * (1 + 0.5 * puff) * (fire ? 1.25 : 1) * (h.zone === 'water' ? 0.7 : 1);
    const bx0 = h.x - dx * h.r * 1.1, by0 = h.y - dy * h.r * 1.1;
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
    const bx = h.x - dx * h.r * 1.1, by = h.y - dy * h.r * 1.1;
    const rad = (45 + 65 * c) * S.rad * (1 + 0.5 * puff);
    for (const b of this.bodies()) {
      if (b === h) continue;
      const ex = b.x - bx, ey = b.y - by;
      const d = Math.max(0, Math.hypot(ex, ey) - (b.kind === 'hippo' ? b.r : CRATE_H));
      if (d >= rad) continue;
      const fall = 1 - d / rad;
      const l = Math.hypot(ex, ey) || 1;
      let px = (ex / l) * 0.5 - dx * 0.5, py = (ey / l) * 0.5 - dy * 0.5;
      const pl = Math.hypot(px, py) || 1;
      px /= pl; py /= pl;
      const str = (320 + 620 * c) * fall * S.blast * (1 + 0.4 * puff) / (b.kind === 'crate' ? 1.4 : b.m);
      b.vx += px * str; b.vy += py * str - (b.kind === 'hippo' ? 80 * fall : 0);
      // Le souffle gonfle les ballons des caisses
      if (b.balloon) b.bal = Math.min(2, b.bal + (0.6 + 0.8 * c) * Math.min(1, fall * 2));
    }
    // Le souffle assomme les ennemis et détruit les boulets
    for (const e of this.enemies) {
      if (Math.hypot(e.ex - bx, e.ey - by) < rad + 14) {
        if (!(e.stun > 0)) this.events.push({ t: 'stun', x: Math.round(e.ex), y: Math.round(e.ey) });
        e.stun = Math.max(e.stun, 2.5 + 2.5 * c);
      }
    }
    for (const sh of this.shots) if (!sh.dead && Math.hypot(sh.x - bx, sh.y - by) < rad + 10) { sh.dead = true; this.events.push({ t: 'pop', x: sh.x, y: sh.y }); }
    // Murs fissurés
    if (c >= 0.55) this.breakAround(bx, by, rad, 'X');
    // Prout de feu (piment) : allume les nuages de gaz
    if (fire) {
      for (const cl of this.clouds) if (Math.hypot(cl.x - bx, cl.y - by) < rad + cl.r + 20) cl.fuse = Math.min(cl.fuse ?? 9, 0.05);
    } else if (c >= 0.55) {
      // Un gros prout laisse un nuage de gaz… inflammable
      this.clouds.push({ x: bx - dx * 20, y: by - dy * 20, r: 34 + 44 * c * S.rad, t: 0, fuse: null });
      if (this.clouds.length > 10) this.clouds.shift();
    }
    this.noise(bx, by, (0.25 + 0.6 * c) * (1 + puff));
    this.events.push({ t: 'fart', id: h.id, x: bx, y: by, dx, dy, c: Math.round(c * 100) / 100, f: fire ? 1 : 0 });
  }

  breakAround(x, y, rad, kinds) {
    const x0 = Math.floor((x - rad) / T), x1 = Math.floor((x + rad) / T);
    const y0 = Math.floor((y - rad) / T), y1 = Math.floor((y + rad) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!kinds.includes(this.tileAt(tx, ty))) continue;
      const cx = clamp(x, tx * T, tx * T + T), cy = clamp(y, ty * T, ty * T + T);
      if (Math.hypot(x - cx, y - cy) < rad) this.breakTile(tx, ty);
    }
  }
  breakTile(tx, ty) {
    this.grid[ty][tx] = '.';
    this.broken.push(ty * this.level.w + tx);
    this.events.push({ t: 'break', x: tx * T + T / 2, y: ty * T + T / 2 });
    this.noise(tx * T + T / 2, ty * T + T / 2, 0.5);
  }

  // Souffle radial (explosions)
  blast(x, y, rad, power, skip) {
    for (const b of this.bodies()) {
      if (b === skip) continue;
      const ex = b.x - x, ey = b.y - y, d = Math.hypot(ex, ey);
      if (d >= rad) continue;
      const f = 1 - d / rad, l = d || 1;
      const str = (power * 0.3 + power * f) / (b.kind === 'crate' ? 1.4 : b.m);
      b.vx += ex / l * str; b.vy += ey / l * str - 250 * f;
    }
  }

  explode(cl) {
    const Re = cl.r * 1.7 + 40;
    cl.dead = true;
    this.blast(cl.x, cl.y, Re, 1000);
    this.breakAround(cl.x, cl.y, Re * 0.75, 'XY');
    this.noise(cl.x, cl.y, 1.3);
    this.events.push({ t: 'boom', x: Math.round(cl.x), y: Math.round(cl.y), r: Math.round(Re) });
    // Réaction en chaîne
    for (const o of this.clouds) if (!o.dead && o.fuse === null && Math.hypot(o.x - cl.x, o.y - cl.y) < Re * 0.8 + o.r) o.fuse = 0.12;
  }

  // Bruit : réveille les ours qui dorment
  noise(x, y, amt) {
    for (const b of this.bears) {
      if (b.awake > 0) continue;
      const f = 1 - Math.hypot(b.x - x, b.y - y) / b.range;
      if (f > 0) b.n += amt * f;
    }
  }

  updateWind(dt) {
    const W = this.windCfg;
    if (!W) { this.wind = 0; return; }
    const P = W.period, t = this.time % (2 * P), s = t < P ? 1 : -1, u = t % P;
    // le vent souffle, faiblit avant de tourner, puis repart dans l'autre sens
    const k = Math.min(1, u / 1.2, (P - u) / 0.8);
    this.wind = s * Math.max(0, k);
    this.windWarn = P - u < 2 ? 1 : 0;
    if (P - u < dt && P - u >= 0) this.events.push({ t: 'windturn', s: -s });
  }

  // Blocs rouges / bleus : ils s'échangent toutes les `period` secondes (avec un clignotement avant)
  updateBlink(dt) {
    const B = this.level.blink;
    if (!B) return;
    const t = this.time + (B.phase || 0), ph = Math.floor(t / B.period) % 2;
    this.blinkWarn = B.period - (t % B.period) < 0.7 ? 1 : 0;
    if (ph !== this.blinkPh) {
      this.blinkPh = ph;
      this.events.push({ t: 'blink', ph });
      // Un bloc qui apparaît sur quelqu'un le pousse dehors (vers le haut)
      for (const h of this.liveHippos()) {
        for (let i = 0; i < 4 && !this.fits(h.x, h.y, h.r - 3); i++) h.y -= T / 2;
      }
    }
  }

  updateCrumble(dt) {
    for (const [k, c] of Object.entries(this.crumble)) {
      const tx = k % this.level.w, ty = Math.floor(k / this.level.w);
      if (c.s !== undefined) {
        if ((c.s -= dt) <= 0) {
          this.grid[ty][tx] = '.';
          this.crumble[k] = { back: CRUMBLE_BACK };
          this.events.push({ t: 'fall', x: tx * T + T / 2, y: ty * T + T / 2 });
        }
      } else if ((c.back -= dt) <= 0) {
        // il revient quand plus personne n'est dedans
        const busy = this.bodies().some(b => {
          const hs = b.kind === 'hippo' ? b.r : CRATE_H;
          return b.x + hs > tx * T && b.x - hs < tx * T + T && b.y + hs > ty * T && b.y - hs < ty * T + T;
        });
        if (busy) c.back = 0.3;
        else { this.grid[ty][tx] = 'Q'; delete this.crumble[k]; }
      }
    }
  }

  // Ennemis : bousiers qui patrouillent, guêpes qui volent, boulets de canon.
  // Les toucher = retour au checkpoint. Leur sauter dessus les écrase (et on rebondit),
  // un prout les assomme quelques secondes.
  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.stun > 0) { e.stun -= dt; continue; }
      if (e.kind === 'beetle') {
        e.ex += e.dir * (e.speed ?? 70) * dt;
        if (e.ex > e.x1) { e.ex = e.x1; e.dir = -1; } else if (e.ex < e.x0) { e.ex = e.x0; e.dir = 1; }
      } else {
        const w = 2 * Math.PI / (e.period || 4), t = this.time * w + (e.ph || 0);
        const nx = e.x + (e.ax || 0) * Math.sin(t), ny = e.y + (e.ay || 0) * Math.sin(2 * t);
        e.dir = nx >= e.ex ? 1 : -1;
        e.ex = nx; e.ey = ny;
      }
    }
    for (const k of this.cannons) {
      if ((k.t += dt) >= k.period) {
        k.t -= k.period;
        const sp = k.speed || 260;
        this.shots.push({ x: k.x + k.dx * 26, y: k.y + k.dy * 26, vx: k.dx * sp, vy: k.dy * sp, age: 0 });
        this.events.push({ t: 'cannon', x: k.x, y: k.y });
      }
    }
    for (const sh of this.shots) {
      sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.age += dt;
      if (sh.age > 12 || this.isSolidCh(this.tileAt(Math.floor(sh.x / T), Math.floor(sh.y / T)))) sh.dead = true;
    }
    this.shots = this.shots.filter(sh => !sh.dead);
    // Contacts avec les hippos
    const foes = [...this.enemies.filter(e => !(e.stun > 0)).map(e => ({ o: e, x: e.ex, y: e.ey, r: e.kind === 'wasp' ? 14 : 16 })),
      ...this.shots.map(sh => ({ o: sh, x: sh.x, y: sh.y, r: 12, shot: true }))];
    for (const h of this.liveHippos()) {
      const gd = h.gdir || 1;
      for (const f of foes) {
        if (f.o.dead || f.o.stun > 0) continue;
        if (Math.hypot(h.x - f.x, h.y - f.y) > h.r + f.r - 3) continue;
        // On lui retombe dessus : écrasé !
        if ((f.y - h.y) * gd > f.r * 0.4 && (h.vy * gd > 60 || h.puff > 0.2)) {
          if (f.shot) f.o.dead = true; else f.o.stun = 6;
          h.vy = -STOMP_V * gd;
          this.events.push({ t: 'stomp', id: h.id, x: Math.round(f.x), y: Math.round(f.y) });
          this.noise(f.x, f.y, 0.3);
        } else { this.kill(h, f.shot ? 'shot' : 'enemy'); break; }
      }
    }
  }

  // Corde : on attache les hippos de gauche à droite (jamais en croisant), et elle s'allonge
  // quand on est plus nombreux (à 4, c'était beaucoup trop serré)
  ropeLen(n) { return ropeLen(n); }
  applyRope() {
    const hs = this.liveHippos().sort((a, b) => a.x - b.x);
    const L = ropeLen(hs.length);
    for (let i = 0; i + 1 < hs.length; i++) {
      const a = hs[i], b = hs[i + 1];
      const ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey);
      if (d <= L) continue;
      const nx = ex / d, ny = ey / d;
      const ma = a.m * (a.groundedPrev ? 3 : 1), mb = b.m * (b.groundedPrev ? 3 : 1);
      const corr = d - L;
      a.x += nx * corr * mb / (ma + mb); a.y += ny * corr * mb / (ma + mb);
      b.x -= nx * corr * ma / (ma + mb); b.y -= ny * corr * ma / (ma + mb);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv > 0) {
        const j = rv / (1 / ma + 1 / mb);
        a.vx += nx * j / ma; a.vy += ny * j / ma;
        b.vx -= nx * j / mb; b.vy -= ny * j / mb;
      }
    }
  }

  // ---------- Collisions
  collideCircleTiles(h) {
    const r = h.r, gd = h.gdir || 1;
    const x0 = Math.floor((h.x - r) / T), x1 = Math.floor((h.x + r) / T);
    const y0 = Math.floor((h.y - r) / T), y1 = Math.floor((h.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = this.tileAt(tx, ty);
      const left = tx * T, top = ty * T;
      if (ch === '=') {
        if (h.inp.ay > 0.7 || gd < 0) continue;
        if (h.vy >= 0 && h.pvy + r <= top + 4 && h.y + r > top && h.x > left - r * 0.6 && h.x < left + T + r * 0.6) {
          h.y = top - r; h.vy = 0; h.grounded = true; h.support = 'ground';
        }
        continue;
      }
      if (!this.isSolidCh(ch)) continue;
      if (ch === 'G' && h.size === 'mini') continue;          // les mini-hippos passent à travers les grilles
      const cx = clamp(h.x, left, left + T), cy = clamp(h.y, top, top + T);
      let nx = h.x - cx, ny = h.y - cy;
      let d = Math.hypot(nx, ny);
      if (d >= r) continue;
      if (d < 1e-6) { nx = 0; ny = -gd; d = 0; } else { nx /= d; ny /= d; }
      const vn = h.vx * nx + h.vy * ny;
      // Méga-hippo qui retombe lourdement : il défonce le sol fissuré
      if (ch === 'X' && h.size === 'mega' && ny * gd < -0.6 && vn < -420) { this.breakTile(tx, ty); continue; }
      const pen = r - d;
      h.x += nx * pen; h.y += ny * pen;
      if (vn < 0) { h.vx -= nx * vn; h.vy -= ny * vn; }
      if (ch === 'K') {
        // Pics caoutchouc : BOING, on est renvoyé (comme les crocos de la rivière : ça ne tue pas)
        const out = h.vx * nx + h.vy * ny;
        if (out < BUMP_V) { h.vx += nx * (BUMP_V - out); h.vy += ny * (BUMP_V - out); }
        if (!(h.boingT > this.time - 0.2)) { this.events.push({ t: 'boing', id: h.id, x: Math.round(cx), y: Math.round(cy) }); this.noise(cx, cy, 0.2); }
        h.boingT = this.time;
        continue;
      }
      if (ch === 'Q' && ny * gd < -0.6) {
        const k = ty * this.level.w + tx;
        if (!this.crumble[k]) { this.crumble[k] = { s: CRUMBLE_T }; this.events.push({ t: 'crack', x: left + T / 2, y: top }); }
      }
      if (ny * gd < -0.6) {
        h.grounded = true; h.support = 'ground';
        if (ch === 'I') h.ice = true;
        if (ch === 'M' && !(h.inp.ay * gd > 0.7)) this.bounce(h, left + T / 2, top);
      }
    }
  }

  // Champignon : rebond (maintenir ↓ pour rester dessus)
  bounce(b, x, y) {
    b.vy = -SPRING_V * (b.kind === 'crate' ? 0.8 : 1) * (b.gdir || 1);
    b.grounded = false; b.support = null;
    if (!(b.springT > this.time - 0.15)) { this.events.push({ t: 'spring', x, y }); this.noise(x, y, 0.2); }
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
    const hippo = b.kind === 'hippo', S = hippo ? b.r : CRATE_H, gd = b.gdir || 1;
    for (const m of this.movers) {
      const l = m.x - m.hw, r = m.x + m.hw, t = m.y - m.hh, btm = m.y + m.hh;
      let nx, ny, pen;
      if (hippo) {
        const cx = clamp(b.x, l, r), cy = clamp(b.y, t, btm);
        nx = b.x - cx; ny = b.y - cy;
        const d = Math.hypot(nx, ny);
        if (d >= S) continue;
        if (d < 1e-6) { nx = 0; ny = -1; pen = S + (b.y - t); } else { nx /= d; ny /= d; pen = S - d; }
      } else {
        const ox = Math.min(b.x + S - l, r - (b.x - S)), oy = Math.min(b.y + S - t, btm - (b.y - S));
        if (ox <= 0 || oy <= 0) continue;
        if (oy <= ox) { nx = 0; ny = b.y < m.y ? -1 : 1; pen = oy; } else { nx = b.x < m.x ? -1 : 1; ny = 0; pen = ox; }
      }
      b.x += nx * pen; b.y += ny * pen;
      const vn = (b.vx - m.vx) * nx + (b.vy - m.vy) * ny;
      if (vn < 0) { b.vx -= nx * vn; b.vy -= ny * vn; }
      if (ny * gd < -0.6) { b.grounded = true; b.support = m; if ((b.vy - m.vy) * gd > 0) b.vy = m.vy; }
    }
  }

  collideCrateTiles(c) {
    const S = CRATE_H, gd = c.gdir || 1;
    const x0 = Math.floor((c.x - S) / T), x1 = Math.floor((c.x + S - 0.01) / T);
    const y0 = Math.floor((c.y - S) / T), y1 = Math.floor((c.y + S - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = this.tileAt(tx, ty);
      const left = tx * T, top = ty * T;
      if (ch === '=') {
        if (gd > 0 && c.vy >= 0 && c.pvy + S <= top + 4 && c.y + S > top) {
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
          c.y -= oy; if (c.vy > 0) c.vy = 0;
          if (gd > 0) {
            c.grounded = true; c.support = 'ground';
            if (ch === 'I') c.ice = true;
            if (ch === 'M' && vy0 > 150) this.bounce(c, left + T / 2, top);
          }
        } else {
          c.y += oy; if (c.vy < 0) c.vy = 0;
          if (gd < 0) { c.grounded = true; c.support = 'ground'; }
        }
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
      const d = Math.hypot(nx, ny), rr = a.r + b.r;
      if (d >= rr || d < 1e-6) continue;
      nx /= d; ny /= d;
      const pen = rr - d, ma = a.m, mb = b.m;
      a.x -= nx * pen * mb / (ma + mb); a.y -= ny * pen * mb / (ma + mb);
      b.x += nx * pen * ma / (ma + mb); b.y += ny * pen * ma / (ma + mb);
      resolveVel(a, b, nx, ny, ma, mb);
      if (ny * a.gdir > 0.6) { a.grounded = true; a.support = b; }      // a est posé sur b
      if (-ny * b.gdir > 0.6) { b.grounded = true; b.support = a; }
    }
    // hippo / caisse
    for (const h of hs) for (const c of cs) {
      const S = CRATE_H, r = h.r;
      const cx = clamp(h.x, c.x - S, c.x + S), cy = clamp(h.y, c.y - S, c.y + S);
      let nx = h.x - cx, ny = h.y - cy;      // de la caisse vers l'hippo
      let d = Math.hypot(nx, ny);
      if (d >= r) continue;
      if (d < 1e-6) { nx = 0; ny = h.y < c.y ? -1 : 1; d = 0; } else { nx /= d; ny /= d; }
      const pen = r - d;
      const mh = h.m, mc = c.m;
      h.x += nx * pen * mc / (mh + mc); h.y += ny * pen * mc / (mh + mc);
      c.x -= nx * pen * mh / (mh + mc); c.y -= ny * pen * mh / (mh + mc);
      resolveVel(c, h, nx, ny, mc, mh);
      if (ny * h.gdir < -0.6) { h.grounded = true; h.support = c; }
      if (ny * c.gdir > 0.6) { c.grounded = true; c.support = h; }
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
        if (s * a.gdir > 0) { a.grounded = true; a.support = b; }
        if (-s * b.gdir > 0) { b.grounded = true; b.support = a; }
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
    // Lave qui monte
    if (L.rise) {
      const live = this.liveHippos();
      if (this.lavaPause > 0) this.lavaPause -= dt;
      else {
        const low = live.length ? Math.max(...live.map(h => h.y)) : this.lava;
        const sp = L.rise.speed * (this.lava - low > 12 * T ? 2.5 : 1);
        this.lava = Math.max(L.rise.top ?? 0, this.lava - sp * dt);
      }
    }
    // La grosse boule qui roule derrière vous
    if (L.chase) {
      const live = this.liveHippos();
      if (this.chasePause > 0) this.chasePause -= dt;
      else {
        const back = live.length ? Math.min(...live.map(h => h.x)) : this.chase;
        const sp = L.chase.speed * (back - this.chase > 14 * T ? 2.5 : 1);
        this.chase = Math.min(L.chase.end ?? Infinity, this.chase + sp * dt);
      }
    }
    this.updateCrumble(dt);
    this.updateEnemies(dt);
    // Dangers et zones
    for (const h of this.liveHippos()) {
      if (h.y > L.h * T + 200 || h.y < -400) { this.kill(h); continue; }
      if (this.lava !== null && h.y + h.r > this.lava + 8) { this.kill(h, 'lava'); continue; }
      if (this.chase !== null && h.x - h.r < this.chase) { this.kill(h, 'chase'); continue; }
      h.mud = false;
      const r = h.r;
      const x0 = Math.floor((h.x - r + 4) / T), x1 = Math.floor((h.x + r - 4) / T);
      const y0 = Math.floor((h.y - r + 4) / T), y1 = Math.floor((h.y + r - 2) / T);
      let dead = false;
      for (let ty = y0; ty <= y1 && !dead; ty++) for (let tx = x0; tx <= x1; tx++) {
        const ch = this.tileAt(tx, ty);
        if (ch === '^' && h.y + r > ty * T + 22) { dead = true; break; }
        if (ch === 'v' && h.y - r < ty * T + 18) { dead = true; break; }
        if (ch === '~' && h.y + r > ty * T + 10) { dead = true; break; }
        if (ch === 'E') h.mud = true;
      }
      if (dead) { this.kill(h); continue; }
      const near = (o, d) => Math.hypot(h.x - o.x, h.y - o.y) < r + d;
      // haricots
      for (const b of this.beans) {
        if (b.t <= 0 && near(b, 12)) {
          b.t = 7; h.gas = Math.max(h.gas, h.gold ? GOLD_MAX : GAS_MAX);
          this.events.push({ t: 'bean', id: h.id, x: b.x, y: b.y });
        }
      }
      // haricot doré : un seul hippo peut l'avoir (il revient si son porteur tombe)
      for (const g of this.gold) {
        if (g.by === null && !h.gold && near(g, 14)) {
          g.by = h.id; h.gold = true; h.gas = GOLD_MAX;
          this.events.push({ t: 'gold', id: h.id, x: g.x, y: g.y });
        }
      }
      for (const p of this.chilis) {
        if (p.t <= 0 && near(p, 12)) {
          p.t = 6; h.fire = FIRE_TIME;
          this.events.push({ t: 'chili', id: h.id, x: p.x, y: p.y });
        }
      }
      for (const p of this.potions) {
        if (p.t <= 0 && h.size !== p.kind && near(p, 12) && this.setSize(h, p.kind, 'potion')) {
          p.t = 3; h.sizeT = 0;
          this.events.push({ t: 'potion', id: h.id, k: p.kind, x: p.x, y: p.y });
        }
      }
      for (const rg of this.rings) {
        if (rg.t <= 0 && near(rg, 18)) {
          rg.t = 1.2;
          const gd = h.gdir || 1;
          if (h.vy * gd > -RING_V) h.vy = -RING_V * gd;
          h.gas = Math.min(h.gold ? GOLD_MAX : GAS_MAX, h.gas + 35);
          this.events.push({ t: 'ring', id: h.id, x: rg.x, y: rg.y });
        }
      }
      for (const m of this.melons) {
        if (!m.taken && near(m, 16)) {
          m.taken = true; h.stats.melons++;
          this.events.push({ t: 'melon', id: h.id, x: m.x, y: m.y });
        }
      }
      L.checkpoints.forEach((cp, i) => {
        if (i > this.cp && Math.abs(h.x - cp.x) < 40 && Math.abs(h.y - cp.y) < 60) {
          this.cp = i;
          if (L.rise) this.lavaPause = Math.max(this.lavaPause, 3);
          if (L.chase) this.chasePause = Math.max(this.chasePause, 3);
          this.events.push({ t: 'cp', id: h.id, x: cp.x, y: cp.y });
        }
      });
    }
    // Lave : si toute l'équipe est tombée, elle redescend sous le checkpoint
    if (L.rise && this.hippos.length && this.hippos.every(h => h.dead)) {
      this.lava = Math.max(this.lava, L.checkpoints[this.cp].y + 7 * T);
      this.lavaPause = 3;
    }
    // Boule : si toute l'équipe est tombée, elle recule derrière le checkpoint
    if (L.chase && this.hippos.length && this.hippos.every(h => h.dead)) {
      this.chase = Math.min(this.chase, L.checkpoints[this.cp].x - 9 * T);
      this.chasePause = 3;
    }
    for (const r of this.rings) if (r.t > 0) r.t -= dt;
    for (const b of this.beans) if (b.t > 0) b.t -= dt;
    for (const b of this.chilis) if (b.t > 0) b.t -= dt;
    for (const b of this.potions) if (b.t > 0) b.t -= dt;
    // Ours : ils s'endorment petit à petit… sauf s'il y a trop de bruit
    for (const b of this.bears) {
      if (b.awake > 0) { b.awake -= dt; continue; }
      b.n = Math.max(0, b.n - 0.1 * dt);
      if (b.n >= 1) {
        b.n = 0; b.awake = 3.5;
        this.events.push({ t: 'roar', x: b.x, y: b.y });
        for (const h of this.liveHippos()) if (Math.hypot(h.x - b.x, h.y - b.y) < b.range * 1.15) this.kill(h, 'bear');
      }
    }
    // Nuages de gaz : ils montent doucement, s'enflamment près d'une torche
    for (const cl of this.clouds) {
      cl.t += dt;
      cl.y -= 14 * dt;
      cl.x += this.wind * 60 * dt;
      if (cl.fuse === null && (L.torches || []).some(t => Math.hypot(t.x - cl.x, t.y - cl.y) < cl.r + 45)) cl.fuse = 0.35;
      if (cl.fuse !== null && (cl.fuse -= dt) <= 0 && !cl.dead) this.explode(cl);
    }
    this.clouds = this.clouds.filter(cl => !cl.dead && cl.t < 5);
    // Caisses perdues, ballons
    for (const c of this.crates) {
      if (c.bal > 0) c.bal = Math.max(0, c.bal - 0.1 * dt);
      if (c.bal > 0.3) {
        const top = this.tileAt(Math.floor(c.x / T), Math.floor((c.y - CRATE_H - 20 - 30 * c.bal) / T));
        if (top === 'v' || top === '^') { c.bal = 0; this.events.push({ t: 'pop', x: c.x, y: c.y - 50 }); }
      }
      const ch = this.tileAt(Math.floor(c.x / T), Math.floor((c.y + CRATE_H - 2) / T));
      if (c.y > L.h * T + 200 || c.y < -400 || ch === '~' || (this.lava !== null && c.y > this.lava)) {
        c.x = c.ox; c.y = c.oy; c.vx = c.vy = 0; c.bal = 0;
        this.events.push({ t: 'crate', x: c.x, y: c.y });
      }
    }
    // Chaos : de temps en temps, un hippo au hasard change
    if (this.mods.chaos && (this.chaosT -= dt) <= 0) {
      this.chaosT = 9;
      const live = this.liveHippos();
      if (live.length) {
        const h = live[Math.floor(Math.random() * live.length)];
        const ks = ['mini', 'mega', 'ballon', 'fire', 'flip'];
        const k = ks[Math.floor(Math.random() * ks.length)];
        let ok = true;
        if (k === 'mini' || k === 'mega') { ok = h.size !== k && this.setSize(h, k, 'mod'); if (ok) h.sizeT = 8; }
        else if (k === 'ballon') h.forcePuff = 3;
        else if (k === 'fire') h.fire = 8;
        else h.flipT = 4;
        if (ok) this.events.push({ t: 'chaos', id: h.id, k, x: h.x, y: h.y });
      }
    }
    // Boutons
    const all = this.bodies();
    for (const p of this.plates) {
      const direct = new Set();
      const l = Math.min(...p.cells.map(c => c.x)) * T, r = (Math.max(...p.cells.map(c => c.x)) + 1) * T;
      const bot = p.cells[0].y * T + T;
      for (const b of all) {
        const hs = b.kind === 'hippo' ? b.r : CRATE_H;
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
          const hs = b.kind === 'hippo' ? b.r : CRATE_H;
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
    const s = {
      lv: this.level.index || 0,
      g: this.gen,
      k: this.tick,
      tm: Math.round(this.time * 10) / 10,
      h: this.hippos.map(h => [
        h.id, r1(h.x), r1(h.y), Math.round(h.vx), Math.round(h.vy), h.facing,
        Math.round(h.charge * 100), Math.round(h.gas),
        (h.dead > 0 ? 1 : 0) | (h.grounded ? 2 : 0) | (h.charging ? 4 : 0) | (h.mud ? 8 : 0) |
        (h.gdir < 0 ? 16 : 0) | (h.fire > 0 ? 32 : 0) | (h.gold ? 64 : 0) | (h.zone === 'water' ? 128 : 0),
        Math.round(h.aimX * 100), Math.round(h.aimY * 100), Math.round(h.squash * 100),
        SIZE_IDS.indexOf(h.size), Math.round(h.puff * 100), Math.round(h.air * 100), Math.round(Math.min(1, h.over / PUFF_OVER) * 100),
      ]),
      c: this.crates.map(c => c.balloon ? [r1(c.x), r1(c.y), Math.round(c.bal * 100)] : [r1(c.x), r1(c.y)]),
      mv: this.movers.map(m => [r1(m.x), r1(m.y)]),
      d: Object.values(this.doors).map(d => d.open ? 1 : 0),
      p: this.plates.map(p => (p.pressed || p.latched) ? 1 : 0),
      b: this.beans.map(b => b.t > 0 ? 0 : 1),
      m: this.melons.map(m => m.taken ? 1 : 0),
      x: this.broken,
      cp: this.cp,
      w: this.finished,
    };
    if (this.gold.length) s.gb = this.gold.map(g => g.by === null ? 1 : 0);
    if (this.chilis.length) s.ch = this.chilis.map(p => p.t > 0 ? 0 : 1);
    if (this.potions.length) s.pt = this.potions.map(p => p.t > 0 ? 0 : 1);
    if (this.bears.length) s.br = this.bears.map(b => [Math.round(Math.min(1, b.n) * 100), b.awake > 0 ? 1 : 0]);
    if (this.clouds.length) s.cl = this.clouds.map(c => [Math.round(c.x), Math.round(c.y), Math.round(c.r), Math.round(c.t * 10), c.fuse !== null ? 1 : 0]);
    if (this.lava !== null) s.la = Math.round(this.lava);
    if (this.windCfg) s.wd = [Math.round(this.wind * 100), this.windWarn];
    if (this.ropeOn) s.rp = 1;
    if (this.level.blink) s.bk = [this.blinkPh, this.blinkWarn];
    const cr = Object.entries(this.crumble);
    if (cr.length) s.cr = cr.map(([k, c]) => [+k, c.s !== undefined ? 1 : 0]);
    if (this.enemies.length) s.en = this.enemies.map(e => [Math.round(e.ex), Math.round(e.ey), e.stun > 0 ? 1 : 0, e.dir]);
    if (this.shots.length) s.sh = this.shots.map(sh => [Math.round(sh.x), Math.round(sh.y)]);
    if (this.rings.length) s.rg = this.rings.map(r => r.t > 0 ? 0 : 1);
    if (this.chase !== null) s.cs = Math.round(this.chase);
    const md = Object.keys(this.mods);
    if (md.length) s.md = md;
    return s;
  }
}

export function ropeLen(n) { return ROPE + 45 * Math.max(0, n - 2); }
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
