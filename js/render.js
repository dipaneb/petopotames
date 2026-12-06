// Rendu Canvas 2D. Dessine un "instantané" (snapshot) du jeu.
import { T } from './level.js?v=11';
import { R, CRATE_H, GAS_MAX, GOLD_MAX, SIZES, SIZE_IDS, ropeLen } from './sim.js?v=11';
import { COLORS, colorOf, hatOf, drawHatSide } from './skins.js?v=11';

const THEMES = {
  meadow: { sky: ['#7fd3ff', '#d9f4ff'], cloud: 'rgba(255,255,255,0.85)', hill: 'rgba(150, 210, 140, 0.55)',
    dirt: '#8a5a3b', dirt2: '#7a4e33', grass: '#5fbf3f', grass2: '#4aa52f', acid: '#7ee04f', acid2: '#b8ff8a' },
  marsh: { sky: ['#ff9f7a', '#ffe1bd'], cloud: 'rgba(255,240,230,0.7)', hill: 'rgba(110, 140, 100, 0.5)',
    dirt: '#6b5a3a', dirt2: '#5b4b2f', grass: '#7aa83a', grass2: '#5f8a2a', acid: '#8fae3c', acid2: '#c4dc6a' },
  cave: { sky: ['#241b33', '#3d2f52'], cloud: null, hill: 'rgba(70, 55, 95, 0.6)',
    dirt: '#5d5368', dirt2: '#4c4357', grass: '#7a6e8a', grass2: '#685d78', acid: '#7ee04f', acid2: '#b8ff8a' },
  volcano: { sky: ['#ff6a3d', '#ffc58a'], cloud: 'rgba(90,70,70,0.45)', hill: 'rgba(120, 50, 40, 0.5)',
    dirt: '#5a3a32', dirt2: '#4a2e28', grass: '#3d2a26', grass2: '#2e1f1c', acid: '#ff5a1f', acid2: '#ffc23d' },
  ice: { sky: ['#a9d8ff', '#eef8ff'], cloud: 'rgba(255,255,255,0.9)', hill: 'rgba(215, 235, 250, 0.8)',
    dirt: '#7d8fa6', dirt2: '#6c7d93', grass: '#f4fbff', grass2: '#cfe6f5', acid: '#3fb6e8', acid2: '#bdeeff' },
  forest: { sky: ['#8fdc9a', '#e8ffd9'], cloud: 'rgba(255,255,255,0.7)', hill: 'rgba(50, 130, 70, 0.5)',
    dirt: '#6b4a2b', dirt2: '#5a3d22', grass: '#3fa34d', grass2: '#2e8a3c', acid: '#a35cd6', acid2: '#d9a6ff' },
  night: { sky: ['#1b2350', '#4a3a78'], cloud: 'rgba(200,200,255,0.18)', hill: 'rgba(40, 40, 90, 0.6)',
    dirt: '#4b3b57', dirt2: '#3d3048', grass: '#3f8f6f', grass2: '#2f7058', acid: '#b14cff', acid2: '#e0a0ff', stars: true },
  space: { sky: ['#120c2e', '#3b2a6b'], cloud: null, hill: 'rgba(120, 110, 160, 0.45)',
    dirt: '#8d8aa0', dirt2: '#77748a', grass: '#c9c6d9', grass2: '#a9a6bd', acid: '#5df2c8', acid2: '#b8ffe9', stars: true },
  sea: { sky: ['#4fc3e8', '#c8f1ff'], cloud: 'rgba(255,255,255,0.85)', hill: 'rgba(240, 220, 160, 0.55)',
    dirt: '#c9a86a', dirt2: '#b8955a', grass: '#e8d39a', grass2: '#d4bd7d', acid: '#7ee04f', acid2: '#b8ff8a' },
  storm: { sky: ['#5f6b7a', '#b4bfcc'], cloud: 'rgba(80,90,105,0.7)', hill: 'rgba(90, 110, 100, 0.55)',
    dirt: '#5e5a4f', dirt2: '#4e4a40', grass: '#6f8f5a', grass2: '#5a7849', acid: '#7ee04f', acid2: '#b8ff8a' },
  lab: { sky: ['#e9e4ff', '#fdf6ff'], cloud: 'rgba(255,255,255,0.8)', hill: 'rgba(200, 180, 240, 0.45)',
    dirt: '#7a6a96', dirt2: '#695a83', grass: '#9fd36b', grass2: '#86ba54', acid: '#ff5ac8', acid2: '#ffb1e6' },
};
const ZONE_COL = { moon: 'rgba(150, 120, 255, 0.16)', flip: 'rgba(255, 120, 200, 0.14)', water: 'rgba(40, 140, 230, 0.33)' };
const POTION = { mini: ['#4fb3ff', 'S'], mega: ['#ff5d5d', 'XL'], n: ['#7bd85a', 'M'] };
const PLATE_COLS = ['#ff5d5d', '#4f7dff', '#ffb020', '#b05dff'];

const WORDS = ['PROUT !', 'PRRRT', 'POUET', 'BRAAAP', 'FRRRT', 'PFIOU', 'BLORP'];

export class Renderer {
  constructor(canvas, level) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.setLevel(level);
    this.cam = { x: level.spawn.x, y: level.spawn.y, z: 1, init: false };
    this.parts = [];
    this.texts = [];
    this.shake = 0;
    this.time = 0;
    this.doorAmt = {};
    this.resize();
  }

  setLevel(level) {
    this.level = level;
    this.th = THEMES[level.theme] || THEMES.meadow;
    this.cam = { x: level.spawn.x, y: level.spawn.y, z: 1, init: false };
    this.parts = []; this.texts = []; this.doorAmt = {};
    this.plateCells = (level.plates || []).map(p => {
      const cells = [];
      (level.tiles || []).forEach((r, y) => [...r].forEach((ch, x) => { if (ch === p.id) cells.push([x, y]); }));
      return cells;
    });
  }

  plateIdx(ch) { return this.level.plates.findIndex(p => p.id === ch || p.door === ch); }
  // Couleur commune à une porte et à tous ses boutons
  doorCol(door) { return PLATE_COLS[Math.max(0, this.level.plates.findIndex(p => p.door === door)) % PLATE_COLS.length]; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.w = this.cv.clientWidth; this.h = this.cv.clientHeight;
    this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr);
  }

  // ---------- Effets déclenchés par les événements
  onEvent(e, roster) {
    const rnd = (a, b) => a + Math.random() * (b - a);
    if (e.t === 'fart') {
      const n = 6 + Math.round(14 * e.c);
      for (let i = 0; i < n; i++) {
        const sp = rnd(60, 160 + 260 * e.c);
        const a = Math.atan2(-e.dy, -e.dx) + rnd(-0.7, 0.7);
        this.parts.push({
          x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: rnd(5, 9 + 8 * e.c), gr: rnd(14, 30), life: rnd(0.7, 1.3 + e.c), age: 0,
          col: e.f ? (Math.random() < 0.5 ? [255, 110, 30] : [255, 200, 50]) : Math.random() < 0.5 ? [150, 190, 70] : [190, 170, 80], kind: 'gas',
        });
      }
      if (e.c > 0.6) {
        this.texts.push({ x: e.x, y: e.y - 10, txt: WORDS[(Math.random() * WORDS.length) | 0], life: 1, age: 0, s: 14 + 14 * e.c });
        this.shake = Math.max(this.shake, 4 + 8 * e.c);
      }
    } else if (e.t === 'die') {
      for (let i = 0; i < 18; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(80, 300);
        const col = hexRgb(colorOf(roster, e.id));
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, r: rnd(3, 7), gr: 0, life: rnd(0.5, 1), age: 0, col, kind: 'drop' });
      }
      this.texts.push({ x: e.x, y: e.y - 20, txt: 'Aïe !', life: 1, age: 0, s: 16 });
    } else if (e.t === 'bean' || e.t === 'melon') {
      for (let i = 0; i < 12; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(60, 180);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 4), gr: 0, life: 0.6, age: 0, col: e.t === 'melon' ? [255, 215, 60] : [255, 255, 255], kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 20, txt: e.t === 'melon' ? '+1 🍈' : 'Gaz à fond !', life: 1, age: 0, s: 14 });
    } else if (e.t === 'break') {
      for (let i = 0; i < 10; i++) {
        this.parts.push({ x: e.x + rnd(-15, 15), y: e.y + rnd(-15, 15), vx: rnd(-200, 200), vy: rnd(-300, 0), r: rnd(4, 8), gr: 0, life: 1, age: 0, col: [120, 85, 55], kind: 'rock' });
      }
      this.shake = 10;
    } else if (e.t === 'fire') {
      for (let i = 0; i < 26; i++) {
        const a = Math.atan2(-e.dy, -e.dx) + rnd(-0.6, 0.6), sp = rnd(150, 450);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(5, 10), gr: rnd(10, 20), life: rnd(0.4, 0.8), age: 0, col: Math.random() < 0.5 ? [255, 120, 30] : [255, 210, 60], kind: 'gas' });
      }
      this.texts.push({ x: e.x, y: e.y - 30, txt: 'SUPER PROUT 🔥', life: 1.2, age: 0, s: 22 });
      this.shake = 14;
    } else if (e.t === 'cp') {
      this.texts.push({ x: e.x, y: e.y - 50, txt: 'Checkpoint !', life: 1.4, age: 0, s: 16 });
    } else if (e.t === 'boom' || e.t === 'pop') {
      const r = e.r || 110;
      for (let i = 0; i < 40; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(100, r * 4);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(6, 14), gr: rnd(15, 35), life: rnd(0.4, 0.9), age: 0, col: [[255, 120, 30], [255, 210, 60], [120, 110, 100]][i % 3], kind: 'gas' });
      }
      this.texts.push({ x: e.x, y: e.y - 20, txt: e.t === 'boom' ? 'BOUM !' : 'PLOF !', life: 1.2, age: 0, s: 30 });
      this.shake = 20;
    } else if (e.t === 'gold') {
      for (let i = 0; i < 24; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(80, 260);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 5), gr: 0, life: 0.9, age: 0, col: [255, 210, 40], kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 24, txt: '✨ Jauge ×2 !', life: 1.6, age: 0, s: 18 });
    } else if (e.t === 'chili') {
      this.texts.push({ x: e.x, y: e.y - 24, txt: '🌶️ Prouts de feu !', life: 1.5, age: 0, s: 17 });
    } else if (e.t === 'potion') {
      for (let i = 0; i < 16; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(60, 200);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(3, 6), gr: 4, life: 0.7, age: 0, col: hexRgb(POTION[e.k][0]), kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 24, txt: e.k === 'mini' ? 'Mini !' : e.k === 'mega' ? 'MÉGA !' : 'Taille normale', life: 1.3, age: 0, s: e.k === 'mega' ? 24 : 15 });
    } else if (e.t === 'roar') {
      this.texts.push({ x: e.x, y: e.y - 70, txt: 'GRAOUUU !!', life: 1.6, age: 0, s: 34 });
      this.shake = 24;
    } else if (e.t === 'inflate') {
      this.texts.push({ x: e.x, y: e.y - 30, txt: 'Je retiens…', life: 1, age: 0, s: 13 });
    } else if (e.t === 'chaos') {
      const txt = { mini: '🎲 Mini !', mega: '🎲 MÉGA !', ballon: '🎲 Ballon !', fire: '🎲 Prouts de feu !', flip: '🎲 À l\'envers !' }[e.k];
      this.texts.push({ x: e.x, y: e.y - 36, txt, life: 1.6, age: 0, s: 20 });
    } else if (e.t === 'boing') {
      this.texts.push({ x: e.x, y: e.y - 20, txt: 'BOING !', life: 0.8, age: 0, s: 18 });
    } else if (e.t === 'stomp') {
      for (let i = 0; i < 12; i++) {
        const a = rnd(Math.PI, Math.PI * 2), sp = rnd(80, 220);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 5), gr: 0, life: 0.6, age: 0, col: [255, 255, 255], kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 26, txt: 'SPLATCH !', life: 1, age: 0, s: 20 });
      this.shake = Math.max(this.shake, 6);
    } else if (e.t === 'stun') {
      this.texts.push({ x: e.x, y: e.y - 30, txt: '💫 Assommé !', life: 1, age: 0, s: 15 });
    } else if (e.t === 'ring') {
      for (let i = 0; i < 14; i++) {
        const a = rnd(0, Math.PI * 2), sp = rnd(80, 220);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 5), gr: 0, life: 0.6, age: 0, col: [255, 220, 60], kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 26, txt: 'ZIOUM !', life: 0.8, age: 0, s: 18 });
    } else if (e.t === 'fall') {
      for (let i = 0; i < 8; i++) {
        this.parts.push({ x: e.x + rnd(-15, 15), y: e.y + rnd(-10, 10), vx: rnd(-80, 80), vy: rnd(0, 120), r: rnd(4, 8), gr: 0, life: 1, age: 0, col: [205, 160, 100], kind: 'rock' });
      }
    } else if (e.t === 'windturn') {
      this.texts.push({ x: this.cam.x, y: this.cam.y - 120, txt: e.s > 0 ? '🌬️ Le vent tourne →' : '← Le vent tourne 🌬️', life: 1.5, age: 0, s: 20 });
    }
    if (e.t === 'die' && e.why) {
      const t = this.texts[this.texts.length - 1];
      if (t && t.txt === 'Aïe !') t.txt = { drown: 'Glouglou…', lava: 'Ça brûle !', bear: 'Sauve qui peut !', pop: 'Aïe !', enemy: 'Mordu !', shot: 'Touché !', chase: 'Écrabouillé !' }[e.why] || 'Aïe !';
    }
  }

  // ---------- Boucle de dessin
  draw(snap, world, myId, roster, dt) {
    this.time += dt;
    const ctx = this.ctx, L = this.level;
    if (!snap) return;
    const hippos = snap.h.map(unpackHippo);
    const me = hippos.find(h => h.id === myId);

    // Caméra : zoom fixe (réglable), suit mon hippo avec un peu d'anticipation.
    // Les copains hors écran sont signalés par des flèches au bord.
    const baseZ = Math.min(this.h / (10.5 * T), this.w / (17 * T)) * (this.zoomMul || 1);
    const alive = hippos.filter(h => !h.dead);
    let tx = this.cam.x, ty = this.cam.y;
    const tz = baseZ;
    if (me && !me.dead) {
      const visW = this.w / tz, visH = this.h / tz;
      tx = me.x + clamp(me.vx * 0.18, -visW * 0.15, visW * 0.15);
      ty = me.y - T * 0.5 + clamp(me.vy * 0.08, -visH * 0.1, visH * 0.12);
      // Si toute l'équipe tient dans l'écran, on se recentre un peu vers elle
      const others = alive.filter(h => h !== me);
      if (others.length) {
        let x0 = me.x, x1 = me.x, y0 = me.y, y1 = me.y;
        for (const h of others) { x0 = Math.min(x0, h.x); x1 = Math.max(x1, h.x); y0 = Math.min(y0, h.y); y1 = Math.max(y1, h.y); }
        if (x1 - x0 < visW * 0.7 && y1 - y0 < visH * 0.6) { tx += ((x0 + x1) / 2 - tx) * 0.35; ty += ((y0 + y1) / 2 - ty) * 0.35; }
      }
    } else if (!me && alive.length) {
      tx = alive.reduce((a, h) => a + h.x, 0) / alive.length; ty = alive.reduce((a, h) => a + h.y, 0) / alive.length;
    }
    // (mort : la caméra reste sur place jusqu'à la réapparition)
    const k = this.cam.init ? 1 - Math.exp(-dt * 6) : 1;
    const kz = this.cam.init ? 1 - Math.exp(-dt * 4) : 1;
    this.cam.init = true;
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * kz;
    this.cam.z = tz;
    const z = this.cam.z;
    const vw = this.w / z, vh = this.h / z;
    this.cam.x = clamp(this.cam.x, vw / 2, Math.max(vw / 2, L.w * T - vw / 2));
    this.cam.y = clamp(this.cam.y, Math.min(L.h * T - vh / 2, vh / 2 - 2 * T), L.h * T - vh / 2);
    this.shake *= Math.exp(-dt * 10);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawSky();
    ctx.save();
    ctx.translate(this.w / 2 + sx, this.h / 2 + sy);
    ctx.scale(z, z);
    ctx.translate(-this.cam.x, -this.cam.y);
    const view = { x0: this.cam.x - vw / 2 - T, x1: this.cam.x + vw / 2 + T, y0: this.cam.y - vh / 2 - T, y1: this.cam.y + vh / 2 + T };

    this.drawHills(view);
    this.drawZones(view, false);
    this.drawTiles(world, snap, view, dt);
    this.drawVents(view);
    if (snap.mv) for (let i = 0; i < snap.mv.length; i++) this.drawMover(L.movers[i], snap.mv[i][0], snap.mv[i][1]);
    this.drawSigns(view);
    this.drawItems(snap, world);
    this.drawRings(snap);
    this.drawCannons();
    this.drawEnemies(snap);
    this.drawBears(snap);
    this.drawClouds(snap);
    for (const c of snap.c) this.drawCrate(c[0], c[1], c[2]);
    if (snap.rp) this.drawRope(hippos);
    // hippos : le mien au-dessus
    const sorted = [...hippos].sort((a, b) => (a.id === myId) - (b.id === myId));
    for (const h of sorted) if (!h.dead) this.drawHippo(h, colorOf(roster, h.id), h.id === myId, hatOf(roster, h.id));
    this.drawZones(view, true);
    if (snap.sh) for (const [x, y] of snap.sh) this.drawShot(x, y);
    if (snap.cs !== undefined) this.drawChase(snap.cs, view);
    if (snap.la !== undefined) this.drawLava(snap.la, view);
    this.drawParticles(dt);
    for (const h of hippos) if (!h.dead) this.drawLabel(h, roster, h.id === myId);
    ctx.restore();
    this.drawOffscreen(hippos, roster, myId, z);
    if (snap.wd) this.drawWind(snap.wd);
    if (snap.la !== undefined) this.drawLavaWarn(snap.la, z);
    if (snap.cs !== undefined) this.drawChaseWarn(snap.cs, z);
    return { me, hippos };
  }

  drawSky() {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, this.th.sky[0]); g.addColorStop(1, this.th.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
    if (this.th.stars) {
      ctx.fillStyle = 'rgba(255,255,240,0.8)';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 211 - this.cam.x * 0.05) % this.w + this.w) % this.w, y = (i * 97) % (this.h * 0.6);
        const tw = 1 + Math.sin(this.time * 2 + i) * 0.6;
        ctx.fillRect(x, y, tw, tw);
      }
    }
    if (!this.th.cloud) return;
    // nuages
    ctx.fillStyle = this.th.cloud;
    for (let i = 0; i < 6; i++) {
      const x = ((i * 397 - this.cam.x * 0.1 + this.time * 8) % (this.w + 300) + this.w + 300) % (this.w + 300) - 150;
      const y = 40 + (i * 71) % (this.h * 0.4);
      blob(ctx, x, y, 34 + (i % 3) * 10);
    }
  }

  drawHills(v) {
    const ctx = this.ctx;
    ctx.fillStyle = this.th.hill;
    const base = this.level.h * T;
    ctx.beginPath();
    ctx.moveTo(v.x0, base);
    for (let x = Math.floor(v.x0 / 40) * 40; x <= v.x1 + 40; x += 40) {
      const px = x + (this.cam.x - x) * 0.5;
      ctx.lineTo(x, base - 230 - Math.sin(px * 0.004) * 90 - Math.sin(px * 0.011) * 30);
    }
    ctx.lineTo(v.x1 + 40, base); ctx.closePath(); ctx.fill();
  }

  drawTiles(world, snap, v, dt) {
    const ctx = this.ctx, L = this.level;
    const tx0 = Math.max(0, Math.floor(v.x0 / T)), tx1 = Math.min(L.w - 1, Math.floor(v.x1 / T));
    const ty0 = Math.max(0, Math.floor(v.y0 / T)), ty1 = Math.min(L.h - 1, Math.floor(v.y1 / T));
    const th = this.th;
    const solid = (x, y) => { const c = world.tile(x, y); return c === '#' || c === 'X' || c === 'W' || c === 'I' || c === 'Y' || c === 'Q'; };
    const shaking = new Set((snap.cr || []).filter(c => c[1]).map(c => c[0]));
    const bk = snap.bk || [0, 0];
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const ch = world.tile(x, y);
      let px = x * T, py = y * T;
      if (ch === 'K') {
        // pics caoutchouc : bloc violet tout en bosses souples
        ctx.fillStyle = '#7a3fb0'; roundRect(ctx, px + 2, py + 2, T - 4, T - 4, 8); ctx.fill();
        ctx.fillStyle = '#c792ff';
        const wob = Math.sin(this.time * 6 + x + y) * 1.5;
        for (const [ox, oy] of [[10, 0], [30, 0], [10, T], [30, T], [0, 10], [0, 30], [T, 10], [T, 30]]) {
          ctx.beginPath(); ctx.arc(px + ox, py + oy, 6 + wob, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#f2e4ff'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('≋', px + T / 2, py + T / 2);
        continue;
      }
      if (ch === 'Q') {
        // bloc qui s'effondre (il tremble avant de tomber)
        if (shaking.has(y * L.w + x)) { px += Math.sin(this.time * 70 + x) * 3; }
        ctx.fillStyle = '#d6a96b'; ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        ctx.fillStyle = '#b8864a'; ctx.fillRect(px + 1, py + T - 8, T - 2, 7);
        ctx.strokeStyle = '#7d5530'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px + 8, py + 4); ctx.lineTo(px + 16, py + 18); ctx.lineTo(px + 12, py + 30);
        ctx.moveTo(px + 30, py + 6); ctx.lineTo(px + 24, py + 20); ctx.lineTo(px + 32, py + 34); ctx.stroke();
        continue;
      }
      if (ch === 'R' || ch === 'U') {
        // blocs rouges / bleus : un seul solide à la fois (ils clignotent avant de changer)
        const on = (ch === 'R') === (bk[0] === 0);
        const col = ch === 'R' ? '#e0413a' : '#3a7be0';
        const blink = bk[1] && Math.sin(this.time * 30) > 0;
        if (on) {
          ctx.globalAlpha = blink ? 0.45 : 1;
          ctx.fillStyle = col; ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px + 4, py + 4, T - 8, 6);
          ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, T - 4, T - 4);
        } else {
          ctx.strokeStyle = col; ctx.lineWidth = blink ? 4 : 2; ctx.setLineDash([6, 5]);
          ctx.strokeRect(px + 4, py + 4, T - 8, T - 8); ctx.setLineDash([]);
        }
        continue;
      }
      if (ch === '#') {
        ctx.fillStyle = th.dirt; ctx.fillRect(px, py, T + 0.5, T + 0.5);
        ctx.fillStyle = th.dirt2;
        const hsh = (x * 73856093 ^ y * 19349663) >>> 0;
        ctx.fillRect(px + (hsh % 28) + 4, py + ((hsh >>> 5) % 28) + 4, 5, 4);
        ctx.fillRect(px + ((hsh >>> 9) % 28) + 4, py + ((hsh >>> 13) % 28) + 4, 4, 3);
        if (!solid(x, y - 1) && y > 0) {
          ctx.fillStyle = th.grass; ctx.fillRect(px, py, T + 0.5, 9);
          ctx.fillStyle = th.grass2; ctx.fillRect(px, py + 7, T + 0.5, 3);
        }
      } else if (ch === 'I') {
        ctx.fillStyle = '#bfe8ff'; ctx.fillRect(px, py, T + 0.5, T + 0.5);
        ctx.fillStyle = '#e8f8ff'; ctx.fillRect(px, py, T + 0.5, 6);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px + 8, py + 14); ctx.lineTo(px + 18, py + 10); ctx.moveTo(px + 22, py + 28); ctx.lineTo(px + 32, py + 22); ctx.stroke();
        ctx.strokeStyle = 'rgba(80,140,190,0.35)'; ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
      } else if (ch === 'M') {
        const sq = 1 + Math.sin(this.time * 6 + x) * 0.04;
        ctx.fillStyle = '#f3e2c4'; ctx.fillRect(px + 13, py + 18, 14, T - 18);
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.ellipse(px + 20, py + 20, 21 * sq, 18 / sq, 0, Math.PI, 0); ctx.fill();
        ctx.fillRect(px - 1, py + 18, T + 2, 5);
        ctx.fillStyle = '#fff';
        for (const [ox, oy, r] of [[10, 12, 3.5], [22, 7, 4], [31, 14, 3]]) { ctx.beginPath(); ctx.arc(px + ox, py + oy, r, 0, 7); ctx.fill(); }
      } else if (ch === 'Y') {
        ctx.fillStyle = '#7d8590'; ctx.fillRect(px, py, T + 0.5, T + 0.5);
        ctx.fillStyle = '#9aa3ad'; ctx.fillRect(px + 3, py + 3, T - 6, T - 6);
        ctx.fillStyle = '#5b626b';
        for (const [ox, oy] of [[7, 7], [33, 7], [7, 33], [33, 33]]) { ctx.beginPath(); ctx.arc(px + ox, py + oy, 2.5, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#ffb020'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💥', px + 20, py + 21);
      } else if (ch === 'G') {
        ctx.fillStyle = 'rgba(60,70,80,0.25)'; ctx.fillRect(px, py, T, T);
        ctx.fillStyle = '#5b6570';
        ctx.fillRect(px, py, T, 4); ctx.fillRect(px, py + T - 4, T, 4);
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 10, py, 4, T);
      } else if (ch === 'X') {
        ctx.fillStyle = '#9b7653'; ctx.fillRect(px, py, T, T);
        ctx.strokeStyle = '#4b3020'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(px + 8, py + 2); ctx.lineTo(px + 18, py + 16); ctx.lineTo(px + 12, py + 26); ctx.lineTo(px + 24, py + 38);
        ctx.moveTo(px + 18, py + 16); ctx.lineTo(px + 32, py + 12); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(px + 1, py + 1, T - 2, T - 2);
      } else if (ch === '=') {
        ctx.fillStyle = '#c98f4f'; ctx.fillRect(px, py, T + 0.5, 10);
        ctx.fillStyle = '#9c6a35'; ctx.fillRect(px, py + 10, T + 0.5, 3);
        ctx.fillRect(px + 6, py + 10, 4, 10); ctx.fillRect(px + 30, py + 10, 4, 10);
      } else if (ch === '^') {
        ctx.fillStyle = '#d7dde3';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(px + i * 10, py + T); ctx.lineTo(px + i * 10 + 5, py + 16); ctx.lineTo(px + i * 10 + 10, py + T); ctx.fill();
        }
        ctx.fillStyle = '#9aa4ad'; ctx.fillRect(px, py + T - 4, T, 4);
      } else if (ch === 'v') {
        ctx.fillStyle = '#d7dde3';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(px + i * 10, py); ctx.lineTo(px + i * 10 + 5, py + 24); ctx.lineTo(px + i * 10 + 10, py); ctx.fill();
        }
        ctx.fillStyle = '#9aa4ad'; ctx.fillRect(px, py, T, 4);
      } else if (ch === '~') {
        const top = world.tile(x, y - 1) !== '~';
        ctx.fillStyle = th.acid;
        const wave = top ? Math.sin(this.time * 3 + x) * 3 + 6 : 0;
        ctx.fillRect(px, py + wave, T + 0.5, T - wave + 0.5);
        if (top) {
          ctx.fillStyle = th.acid2;
          ctx.fillRect(px, py + wave, T + 0.5, 4);
          const b = (this.time * 0.8 + x * 0.37) % 1;
          ctx.beginPath(); ctx.arc(px + 20 + Math.sin(x) * 10, py + 30 - b * 20, 3 * (1 - b) + 1, 0, 7); ctx.fill();
        }
      } else if (ch === 'E') {
        ctx.fillStyle = '#6b4226'; ctx.fillRect(px, py + 6, T + 0.5, T - 6);
        ctx.fillStyle = '#7d4f2f'; ctx.fillRect(px, py + 6, T + 0.5, 6);
        const b = (this.time * 0.6 + x * 0.41) % 1;
        ctx.fillStyle = '#8f5f3a';
        ctx.beginPath(); ctx.arc(px + 20 + Math.sin(x * 3) * 10, py + 12 - b * 8, 4 * (1 - b) + 1, 0, 7); ctx.fill();
      } else if (ch >= 'a' && ch <= 'd' && this.plateIdx(ch) >= 0) {
        const idx = this.level.plates.findIndex(p => p.id === ch);
        const pressed = snap.p[idx];
        const col = this.doorCol(this.level.plates[idx].door);
        ctx.fillStyle = '#555'; ctx.fillRect(px + 2, py + T - 6, T - 4, 6);
        ctx.fillStyle = col; ctx.fillRect(px + 5, py + T - (pressed ? 9 : 14), T - 10, pressed ? 3 : 8);
      } else if (ch === 'W') {
        ctx.fillStyle = '#5c6470'; ctx.fillRect(px, py, T + 0.5, T + 0.5);
        ctx.fillStyle = '#2d3238'; ctx.fillRect(px + 3, py + 3, T - 6, 12);
        const a = this.time * 25 + x;
        ctx.strokeStyle = '#9aa4ad'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px + 20 + Math.cos(a) * 15, py + 9); ctx.lineTo(px + 20 - Math.cos(a) * 15, py + 9); ctx.stroke();
      } else if (ch === 'F') {
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px + 17, py + 16, 6, T - 16);
        ctx.fillStyle = '#3d2a18'; ctx.fillRect(px + 13, py + 12, 14, 6);
        const fl = Math.sin(this.time * 20 + x) * 2;
        ctx.fillStyle = 'rgba(255,200,60,0.35)'; ctx.beginPath(); ctx.arc(px + 20, py + 6, 22 + fl, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.ellipse(px + 20, py + 4, 7 + fl * 0.5, 11 + fl, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.ellipse(px + 20, py + 7, 3.5, 6, 0, 0, 7); ctx.fill();
      } else if (ch >= 'A' && ch <= 'D' && this.plateIdx(ch) >= 0) {
        const open = world.doorOpen(ch);
        const a = this.doorAmt[x + ',' + y] ?? (open ? 1 : 0);
        const na = a + ((open ? 1 : 0) - a) * Math.min(1, dt * 8);
        this.doorAmt[x + ',' + y] = na;
        const col = this.doorCol(ch);
        const hgt = T * (1 - na);
        if (hgt > 1) {
          ctx.fillStyle = '#6d6f78'; ctx.fillRect(px + 6, py, T - 12, hgt);
          ctx.fillStyle = col; ctx.fillRect(px + 14, py + Math.max(0, hgt - 26), T - 28, Math.min(hgt, 20));
          ctx.fillStyle = '#4b4d55'; ctx.fillRect(px + 6, py, 3, hgt); ctx.fillRect(px + T - 9, py, 3, hgt);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(px + 4, py, 2, T); ctx.fillRect(px + T - 6, py, 2, T);
      }
    }
  }

  drawVents(v) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    for (const vt of this.level.vents || []) {
      if (vt.x1 < v.x0 || vt.x0 > v.x1) continue;
      const hgt = vt.bot - vt.top;
      for (let i = 0; i < 7; i++) {
        const k = ((this.time * 0.9 + i / 7) % 1);
        const y = vt.bot - k * hgt;
        const x = vt.x0 + 8 + ((i * 37) % (vt.x1 - vt.x0 - 16)) + Math.sin(this.time * 4 + i) * 3;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 22); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawZones(v, front) {
    const ctx = this.ctx;
    for (const z of this.level.zones || []) {
      if (z.x1 < v.x0 || z.x0 > v.x1 || z.y1 < v.y0 || z.y0 > v.y1) continue;
      if ((z.kind === 'water') !== front) continue;
      ctx.fillStyle = ZONE_COL[z.kind];
      ctx.fillRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0);
      if (z.kind === 'water') {
        ctx.fillStyle = 'rgba(200,240,255,0.55)';
        for (let x = z.x0; x < z.x1; x += 20) ctx.fillRect(x, z.y0 + Math.sin(this.time * 2.5 + x * 0.05) * 3, 20.5, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        for (let i = 0; i < (z.x1 - z.x0) / 60; i++) {
          const k = (this.time * 0.4 + i * 0.37) % 1;
          ctx.beginPath(); ctx.arc(z.x0 + ((i * 97) % (z.x1 - z.x0)), z.y1 - k * (z.y1 - z.y0), 2 + (i % 3), 0, 7); ctx.fill();
        }
      } else if (z.kind === 'moon') {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (let i = 0; i < (z.x1 - z.x0) * (z.y1 - z.y0) / 9000; i++) {
          const x = z.x0 + (i * 211) % (z.x1 - z.x0), y = z.y0 + (i * 137) % (z.y1 - z.y0);
          const tw = 1.5 + Math.sin(this.time * 2 + i) * 1;
          ctx.fillRect(x, y, tw, tw);
        }
      } else if (z.kind === 'flip') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
        for (let x = z.x0 + 30; x < z.x1; x += 80) for (let y0 = z.y0; y0 < z.y1; y0 += 120) {
          const y = y0 + 120 - ((this.time * 40 + x) % 120);
          if (y < z.y0 + 10 || y > z.y1 - 10) continue;
          ctx.beginPath(); ctx.moveTo(x - 8, y + 6); ctx.lineTo(x, y - 4); ctx.lineTo(x + 8, y + 6); ctx.stroke();
        }
      }
    }
  }

  drawLava(la, v) {
    if (la > v.y1) return;
    const ctx = this.ctx, top = la;
    const g = ctx.createLinearGradient(0, top - 60, 0, top + 200);
    g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(0.3, 'rgba(255,120,30,0.5)'); g.addColorStop(1, 'rgba(255,60,10,0.7)');
    ctx.fillStyle = g; ctx.fillRect(v.x0, top - 60, v.x1 - v.x0, 60);
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.moveTo(v.x0, v.y1 + 50);
    for (let x = Math.floor(v.x0 / 20) * 20; x <= v.x1 + 20; x += 20) ctx.lineTo(x, top + Math.sin(this.time * 3 + x * 0.04) * 6);
    ctx.lineTo(v.x1 + 20, v.y1 + 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc23d';
    for (let x = Math.floor(v.x0 / 20) * 20; x <= v.x1; x += 20) ctx.fillRect(x, top + Math.sin(this.time * 3 + x * 0.04) * 6, 20.5, 5);
    ctx.fillStyle = 'rgba(255,230,120,0.7)';
    for (let i = 0; i < 12; i++) {
      const k = (this.time * 0.7 + i * 0.29) % 1;
      ctx.beginPath(); ctx.arc(v.x0 + ((i * 173) % (v.x1 - v.x0)), top + 30 - k * 40, 4 * (1 - k) + 1, 0, 7); ctx.fill();
    }
  }
  // Lueur en bas de l'écran quand la lave approche
  drawLavaWarn(la, z) {
    const sy = (la - this.cam.y) * z + this.h / 2;
    if (sy < this.h || sy > this.h + 400) return;
    const a = 0.55 * (1 - (sy - this.h) / 400);
    const ctx = this.ctx, g = ctx.createLinearGradient(0, this.h - 80, 0, this.h);
    g.addColorStop(0, 'rgba(255,80,20,0)'); g.addColorStop(1, `rgba(255,80,20,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, this.h - 80, this.w, 80);
    ctx.font = '900 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = `rgba(255,240,200,${Math.min(1, a * 2)})`; ctx.fillText('🌋 La lave monte !', this.w / 2, this.h - 8);
  }

  drawWind(wd) {
    const ctx = this.ctx, w = wd[0] / 100;
    // traînées de vent
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    const n = Math.round(Math.abs(w) * 14);
    for (let i = 0; i < n; i++) {
      const y = (i * 53) % this.h, len = 40 + (i % 4) * 20;
      const x = (((this.time * 900 * Math.sign(w) + i * 191) % (this.w + 200)) + this.w + 200) % (this.w + 200) - 100;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(w) * len, y); ctx.stroke();
    }
    // girouette
    const cx = this.w / 2, cy = 30;
    ctx.fillStyle = wd[1] && Math.sin(this.time * 12) > 0 ? 'rgba(255,200,60,0.95)' : 'rgba(255,248,225,0.9)';
    roundRect(ctx, cx - 46, cy - 16, 92, 32, 12); ctx.fill();
    ctx.fillStyle = '#5a3a1e'; ctx.font = '900 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.abs(w) < 0.15 ? '🌬️ ·' : w > 0 ? '🌬️ →' : '← 🌬️', cx, cy + 1);
  }

  drawBears(snap) {
    if (!snap.br) return;
    const ctx = this.ctx;
    (this.level.bears || []).forEach((b, i) => {
      const [n, awake] = snap.br[i] || [0, 0];
      const x = b.x, y = b.y + 20;
      ctx.save(); ctx.translate(x, y);
      const sh = awake ? Math.sin(this.time * 40) * 2 : 0;
      ctx.translate(sh, 0);
      ctx.fillStyle = '#6d4c33';
      if (awake) {
        // debout, bras levés
        ctx.beginPath(); ctx.ellipse(0, -48, 30, 46, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(0, -104, 24, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-18, -124, 9, 0, 7); ctx.arc(18, -124, 9, 0, 7); ctx.fill();
        ctx.fillRect(-44, -110, 14, 40); ctx.fillRect(30, -110, 14, 40);
        ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(0, -96, 12, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#300'; ctx.beginPath(); ctx.ellipse(0, -92, 8, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-9, -110, 4, 0, 7); ctx.arc(9, -110, 4, 0, 7); ctx.fill();
      } else {
        // endormi, couché
        const br = 1 + Math.sin(this.time * 1.5) * 0.03;
        ctx.beginPath(); ctx.ellipse(0, -26, 52 * br, 28 * br, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(44, -24, 20, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(36, -42, 7, 0, 7); ctx.arc(52, -42, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(58, -20, 9, 7, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2b1a10'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(46, -28, 4, 0.2, Math.PI - 0.2); ctx.stroke();
        ctx.font = '900 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
        const k = (this.time * 0.6) % 1;
        ctx.globalAlpha = 1 - k; ctx.fillText('z', 60 + k * 20, -60 - k * 40); ctx.globalAlpha = 1;
      }
      // jauge de bruit
      const w = 90, f = n / 100;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, -w / 2, -150, w, 12, 6); ctx.fill();
      ctx.fillStyle = f > 0.66 ? '#ff4d4d' : f > 0.33 ? '#ffb020' : '#7bd85a';
      if (f > 0.02) { roundRect(ctx, -w / 2, -150, w * f, 12, 6); ctx.fill(); }
      ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(awake ? '😡' : '🤫', -w / 2 - 4, -144);
      ctx.restore();
    });
  }

  drawClouds(snap) {
    if (!snap.cl) return;
    const ctx = this.ctx;
    for (const [x, y, r, t10, lit] of snap.cl) {
      const t = t10 / 10, a = Math.min(1, t * 4) * Math.min(1, (5 - t) / 1.5);
      ctx.fillStyle = lit ? `rgba(255,150,40,${0.55 * a})` : `rgba(140,190,60,${0.35 * a})`;
      for (let i = 0; i < 5; i++) {
        const an = i * 1.26 + this.time * 0.5;
        ctx.beginPath(); ctx.arc(x + Math.cos(an) * r * 0.4, y + Math.sin(an) * r * 0.3, r * 0.55, 0, 7); ctx.fill();
      }
    }
  }

  drawRope(hippos) {
    const ctx = this.ctx, live = hippos.filter(h => !h.dead).sort((a, b) => a.x - b.x);
    const len = ropeLen(live.length);
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i + 1 < live.length; i++) {
      const a = live[i], b = live[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y);
      const sag = Math.max(0, len - d) * 0.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y); ctx.stroke();
    }
  }

  drawRings(snap) {
    if (!snap.rg) return;
    const ctx = this.ctx;
    (this.level.rings || []).forEach((r, i) => {
      const on = snap.rg[i];
      const k = 1 + Math.sin(this.time * 6 + i) * 0.08;
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(k, k);
      ctx.globalAlpha = on ? 1 : 0.25;
      ctx.strokeStyle = 'rgba(255,220,60,0.4)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ffc61a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff6c0'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('↑', 0, 1);
      ctx.restore();
    });
  }

  drawCannons() {
    const ctx = this.ctx;
    for (const k of this.level.cannons || []) {
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.atan2(k.dy, k.dx));
      ctx.fillStyle = '#2f2f36'; roundRect(ctx, -14, -13, 36, 26, 6); ctx.fill();
      ctx.fillStyle = '#4a4a55'; ctx.fillRect(14, -16, 10, 32);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(24, 0, 9, 0, 7); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#5b4632'; ctx.beginPath(); ctx.arc(k.x, k.y, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd23c'; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('☠', k.x, k.y + 1);
    }
  }
  drawShot(x, y) {
    const ctx = this.ctx;
    ctx.fillStyle = '#1d1d22'; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - 4, y - 4, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5a1f'; ctx.beginPath(); ctx.arc(x, y - 13, 3 + Math.sin(this.time * 30) * 1.5, 0, 7); ctx.fill();
  }

  drawEnemies(snap) {
    if (!snap.en) return;
    const ctx = this.ctx;
    (this.level.enemies || []).forEach((e, i) => {
      const [x, y, stun, dir] = snap.en[i] || [e.x, e.y, 0, 1];
      ctx.save(); ctx.translate(x, y);
      if (e.kind === 'beetle') {
        // bousier : carapace violette, pattes qui gigotent ; assommé = sur le dos
        if (stun) ctx.scale(1, -1);
        ctx.scale(dir || 1, 1);
        const leg = stun ? Math.sin(this.time * 30) * 4 : Math.sin(this.time * 18) * 4;
        ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 3;
        for (const lx of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + leg * (lx ? Math.sign(lx) : 1), 17); ctx.stroke(); }
        ctx.fillStyle = '#5b2a86'; ctx.beginPath(); ctx.ellipse(0, 0, 19, 14, 0, Math.PI, 0); ctx.lineTo(19, 6); ctx.lineTo(-19, 6); ctx.fill();
        ctx.fillStyle = '#8a4fc0'; ctx.beginPath(); ctx.ellipse(-4, -6, 8, 4, -0.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#2a1830'; ctx.beginPath(); ctx.arc(16, 0, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(18, -2, 2.5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2a1830'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(20, -4); ctx.quadraticCurveTo(28, -14, 24, -18); ctx.stroke();
      } else {
        // guêpe : rayée jaune et noir, ailes qui battent ; assommée = elle tourne sur place
        ctx.scale(dir || 1, 1);
        if (stun) ctx.rotate(Math.sin(this.time * 8) * 0.6);
        const wing = stun ? 0.3 : Math.abs(Math.sin(this.time * 40));
        ctx.fillStyle = 'rgba(220,240,255,0.8)';
        ctx.beginPath(); ctx.ellipse(-2, -12, 7, 12 * wing + 3, -0.4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5, -12, 6, 10 * wing + 3, 0.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffcc1a'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#1d1d1d'; ctx.fillRect(-7, -9, 4, 18); ctx.fillRect(1, -10, 4, 20);
        ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-23, 2); ctx.lineTo(-15, 4); ctx.fill();
        ctx.beginPath(); ctx.arc(13, -1, 6, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(15, -3, 2.2, 0, 7); ctx.fill();
      }
      ctx.restore();
      if (stun) {
        ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let k = 0; k < 3; k++) {
          const a = this.time * 5 + k * 2.1;
          ctx.fillText('⭐', x + Math.cos(a) * 16, y - 24 + Math.sin(a) * 5);
        }
      }
    });
  }

  // La grosse boule de bouse qui roule derrière l'équipe
  drawChase(cs, v) {
    if (cs < v.x0 - 400) return;
    const ctx = this.ctx, R0 = 170, rot = cs / R0;
    const y0 = Math.floor(v.y0 / (R0 * 1.6)) * R0 * 1.6;
    for (let y = y0; y < v.y1 + R0; y += R0 * 1.6) {
      ctx.save(); ctx.translate(cs - R0 + 20, y); ctx.rotate(rot + y * 0.01);
      ctx.fillStyle = '#5a3b1c'; ctx.beginPath(); ctx.arc(0, 0, R0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6e4a25';
      for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * 0.9) * R0 * 0.6, Math.sin(k * 1.7) * R0 * 0.6, 22 + (k % 3) * 8, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#3f2810';
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(Math.cos(k * 1.3 + 1) * R0 * 0.75, Math.sin(k * 1.3 + 1) * R0 * 0.75, 10, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    ctx.fillStyle = '#5a3b1c'; ctx.fillRect(v.x0 - 50, v.y0 - 50, Math.max(0, cs - R0 - v.x0 + 60), v.y1 - v.y0 + 100);
    // mouches
    ctx.fillStyle = '#111';
    for (let k = 0; k < 6; k++) ctx.fillRect(cs + 10 + Math.sin(this.time * 7 + k * 2) * 25, v.y0 + ((k * 137 + this.time * 40) % (v.y1 - v.y0)), 3, 3);
  }
  drawChaseWarn(cs, z) {
    const sx = (cs - this.cam.x) * z + this.w / 2;
    if (sx > 0 || sx < -500) return;
    const a = 0.55 * (1 + sx / 500);
    const ctx = this.ctx, g = ctx.createLinearGradient(0, 0, 80, 0);
    g.addColorStop(0, `rgba(120,70,20,${a})`); g.addColorStop(1, 'rgba(120,70,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 80, this.h);
    ctx.font = '900 18px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255,240,200,${Math.min(1, a * 2)})`; ctx.fillText('💩 La boule arrive ! →', 12, this.h - 70);
  }

  drawSigns(v) {
    const ctx = this.ctx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (const s of this.level.signs) {
      if (s.x < v.x0 - 200 || s.x > v.x1 + 200) continue;
      const w = ctx.measureText(s.text).width + 16;
      ctx.fillStyle = 'rgba(255,248,225,0.9)';
      roundRect(ctx, s.x - w / 2, s.y - 13, w, 26, 8); ctx.fill();
      ctx.fillStyle = '#5a3a1e'; ctx.fillText(s.text, s.x, s.y + 1);
    }
  }

  drawItems(snap, world) {
    const ctx = this.ctx, L = this.level;
    // checkpoints
    L.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const active = snap.cp >= i;
      const bx = cp.x, by = cp.y + T / 2;
      ctx.fillStyle = '#5b4632'; ctx.fillRect(bx - 2, by - 60, 4, 60);
      ctx.fillStyle = active ? '#45d16a' : '#e04b4b';
      const wave = Math.sin(this.time * 5) * 3;
      ctx.beginPath(); ctx.moveTo(bx + 2, by - 60); ctx.lineTo(bx + 30, by - 52 + wave); ctx.lineTo(bx + 2, by - 42); ctx.fill();
    });
    // haricots
    L.beans.forEach((b, i) => {
      if (!snap.b[i]) return;
      const bob = Math.sin(this.time * 3 + i) * 3;
      ctx.save(); ctx.translate(b.x, b.y + bob);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#8b3a1f';
      ctx.beginPath(); ctx.ellipse(-4, 2, 6, 9, 0.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, -1, 6, 9, -0.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#c96a44'; ctx.beginPath(); ctx.ellipse(3, -4, 2, 3, -0.4, 0, 7); ctx.fill();
      ctx.restore();
    });
    // haricots dorés
    (L.goldBeans || []).forEach((b, i) => {
      if (!snap.gb || !snap.gb[i]) return;
      const bob = Math.sin(this.time * 3 + i) * 4;
      ctx.save(); ctx.translate(b.x, b.y + bob);
      ctx.fillStyle = `rgba(255,220,80,${0.35 + Math.sin(this.time * 5) * 0.12})`; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc61a'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(-5, 2, 8, 12, 0.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(6, -1, 8, 12, -0.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.ellipse(4, -6, 2.5, 4, -0.4, 0, 7); ctx.fill();
      ctx.restore();
    });
    // piments
    (L.chilis || []).forEach((p, i) => {
      if (!snap.ch || !snap.ch[i]) return;
      const bob = Math.sin(this.time * 3 + i) * 3;
      ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(0.5);
      ctx.fillStyle = 'rgba(255,120,60,0.3)'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8261c'; ctx.beginPath(); ctx.ellipse(0, 2, 6, 14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3c9a2e'; ctx.fillRect(-3, -15, 6, 5);
      ctx.restore();
    });
    // potions
    (L.potions || []).forEach((p, i) => {
      if (!snap.pt || !snap.pt[i]) return;
      const [col, lbl] = POTION[p.kind];
      const bob = Math.sin(this.time * 2.5 + i) * 3;
      ctx.save(); ctx.translate(p.x, p.y + bob);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.strokeStyle = '#3b2a4a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 4, 11, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8e0f0'; ctx.fillRect(-4, -14, 8, 9); ctx.strokeRect(-4, -14, 8, 9);
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-5, -17, 10, 4);
      ctx.fillStyle = '#fff'; ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lbl, 0, 5);
      ctx.restore();
    });
    // melons dorés
    L.melons.forEach((m, i) => {
      if (snap.m[i]) return;
      const bob = Math.sin(this.time * 2.5 + i) * 4;
      ctx.save(); ctx.translate(m.x, m.y + bob);
      ctx.fillStyle = 'rgba(255,230,120,0.4)'; ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(this.time * 4) * 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 12, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d8a000'; ctx.lineWidth = 2;
      for (const o of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(o, 0, 3, 11, 0, 0, 7); ctx.stroke(); }
      ctx.fillStyle = '#4d8c2a'; ctx.fillRect(-1, -16, 3, 5);
      ctx.restore();
    });
    // poids des boutons lourds
    ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    L.plates.forEach((p, i) => {
      if (p.weight < 2) return;
      const cells = this.plateCells[i];
      if (!cells || !cells.length) return;
      const x = (cells[0][0] + cells[cells.length - 1][0] + 1) / 2 * T, y = cells[0][1] * T + 6;
      const load = snap.p[i] ? p.weight : null;
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; roundRect(ctx, x - 17, y - 11, 34, 20, 8); ctx.fill();
      ctx.fillStyle = load ? '#2e7d32' : '#5a3a1e';
      ctx.fillText('⚖️' + p.weight, x, y);
    });
    // panneau d'arrivée
    const ex = L.exit.x, ey = L.exit.y;
    ctx.fillStyle = '#5b4632'; ctx.fillRect(ex - 2, ey - 70, 4, 70);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#222' : '#fff'; ctx.fillRect(ex + 2 + i * 9, ey - 70 + j * 9, 9, 9);
    }
  }

  drawMover(m, x, y) {
    if (!m) return;
    const ctx = this.ctx, l = x - m.hw, t = y - m.hh, w = m.hw * 2, h = m.hh * 2;
    // rail indiquant le trajet
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(m.x0, m.y0); ctx.lineTo(m.x1, m.y1); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#8d6e63'; roundRect(ctx, l, t, w, h, 6); ctx.fill();
    ctx.fillStyle = '#ffca28'; ctx.fillRect(l + 4, t + 3, w - 8, 5);
    ctx.fillStyle = '#5d4037';
    for (let bx = l + 12; bx < l + w - 6; bx += 22) { ctx.beginPath(); ctx.arc(bx, t + h - 7, 3, 0, 7); ctx.fill(); }
  }

  drawCrate(x, y, bal) {
    const ctx = this.ctx, S = CRATE_H;
    if (bal !== undefined) {
      const b = bal / 100, r = 9 + 16 * Math.min(1, b) + 6 * Math.max(0, b - 1);
      const by = y - S - 18 - r - Math.sin(this.time * 2) * 2;
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - S); ctx.quadraticCurveTo(x + 5, (y - S + by + r) / 2, x, by + r); ctx.stroke();
      ctx.fillStyle = b > 1 ? '#ff4b6e' : '#ff8fa6';
      ctx.beginPath(); ctx.ellipse(x, by, r * 0.9, r, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, by - r * 0.4, r * 0.2, r * 0.3, -0.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#c8873e'; ctx.fillRect(x - S, y - S, S * 2, S * 2);
    ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 3;
    ctx.strokeRect(x - S + 1.5, y - S + 1.5, S * 2 - 3, S * 2 - 3);
    ctx.beginPath(); ctx.moveTo(x - S + 3, y - S + 3); ctx.lineTo(x + S - 3, y + S - 3);
    ctx.moveTo(x + S - 3, y - S + 3); ctx.lineTo(x - S + 3, y + S - 3); ctx.stroke();
  }

  drawHippo(h, col, mine, hat) {
    const ctx = this.ctx;
    const charging = h.charging, c = h.charge;
    ctx.save();
    let ox = 0;
    if (charging) ox = (Math.random() - 0.5) * 3 * c;
    const puff = h.puff || 0, over = h.over || 0, gd = h.flip ? -1 : 1;
    if (over > 0) ox += (Math.random() - 0.5) * 6 * over;
    ctx.translate(h.x + ox, h.y);
    if (h.fire) {
      ctx.fillStyle = `rgba(255,120,30,${0.25 + Math.sin(this.time * 20) * 0.08})`;
      ctx.beginPath(); ctx.arc(0, 0, (h.r || R) + 10, 0, 7); ctx.fill();
    }
    // inclinaison en vol
    const tilt = h.grounded ? 0 : clamp(h.vy / 1600, -0.45, 0.45) * h.facing * gd;
    ctx.rotate(tilt);
    const sq = h.squash, k = (h.r || R) / R;
    const sxx = (1 + 0.12 * c - 0.08 * sq + 0.35 * puff) * k, syy = (1 - 0.1 * c + 0.12 * sq + 0.55 * puff) * k;
    ctx.scale(h.facing * sxx, syy * gd);
    const dark = shade(col, -0.25), light = shade(col, 0.25);
    // pattes
    const ph = h.grounded && Math.abs(h.vx) > 20 ? this.time * 18 : 0;
    ctx.fillStyle = dark;
    [-13, -6, 6, 13].forEach((lx, i) => {
      const off = Math.sin(ph + i * Math.PI / 2) * 2.5;
      roundRect(ctx, lx - 3.5, 8 + off * 0.3, 7, 10 - Math.abs(off) * 0.4, 3); ctx.fill();
    });
    // queue
    ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-21, -3); ctx.quadraticCurveTo(-29, -8, -26, -12); ctx.stroke();
    // corps (rougit quand il va exploser)
    if (over > 0) col = mix(col, '#ff3030', over * (0.5 + 0.5 * Math.sin(this.time * 25)));
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(-3, 0, 21, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(-2, 6, 14, 7, 0, 0, 7); ctx.fill();
    // tête
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(14, -5, 12, 11, 0, 0, 7); ctx.fill();
    // oreilles
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(8, -15, 3.5, 4.5, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(15, -16, 3.5, 4.5, 0.2, 0, 7); ctx.fill();
    // museau
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(23, 0, 9, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(25, -4, 1.6, 2.2, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(29, -3, 1.6, 2.2, 0, 0, 7); ctx.fill();
    // bouche
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(24, 3, 4, 0.2, Math.PI - 0.6); ctx.stroke();
    // joues qui gonflent
    if (charging) {
      ctx.fillStyle = `rgba(255,80,80,${0.25 + 0.5 * c})`;
      ctx.beginPath(); ctx.arc(15, 1, 3 + 3 * c, 0, 7); ctx.fill();
    }
    // œil
    if (charging && c > 0.5) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(13, -10); ctx.lineTo(19, -8); ctx.lineTo(13, -6); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, -8, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(17.2, -8, 2, 0, 7); ctx.fill();
    }
    drawHatSide(ctx, hat);
    ctx.restore();

    // flèche de visée pendant la charge
    if (charging) {
      const len = (30 + 45 * c) * (h.r || R) / R + 20 * puff;
      const ax = h.aimX, ay = h.aimY;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.strokeStyle = `rgba(255,255,255,0.9)`; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax * 22, ay * 22); ctx.lineTo(ax * len, ay * len); ctx.stroke();
      const a = Math.atan2(ay, ax);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(ax * (len + 10), ay * (len + 10));
      ctx.lineTo(ax * len + Math.cos(a + 2.2) * 9, ay * len + Math.sin(a + 2.2) * 9);
      ctx.lineTo(ax * len + Math.cos(a - 2.2) * 9, ay * len + Math.sin(a - 2.2) * 9);
      ctx.fill();
      // anneau de charge
      ctx.strokeStyle = c >= 0.99 ? '#ff4040' : '#ffd23c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 13 + (h.r || R) * (1 + 0.5 * puff), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c); ctx.stroke();
      ctx.restore();
    }
  }

  drawLabel(h, roster, mine) {
    const ctx = this.ctx;
    const p = roster.find(p => p.id === h.id);
    const name = p ? p.name : '?';
    ctx.font = `bold ${mine ? 13 : 12}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    // au-dessus de la tête (en dessous quand on marche au plafond)
    const off = (h.r || R) * (1 + 0.55 * (h.puff || 0)) + 11;
    const ly = h.flip ? h.y + off + 22 : h.y - off - 2;
    ctx.strokeText(name, h.x, ly);
    ctx.fillStyle = colorOf(roster, h.id);
    ctx.fillText(name, h.x, ly);
    // jauge de gaz (dorée et deux fois plus longue avec le haricot doré)
    const max = h.gold ? GOLD_MAX : GAS_MAX, w = 34 * max / GAS_MAX, g = Math.min(1, h.gas / max);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(h.x - w / 2, ly + 2, w, 5);
    ctx.fillStyle = h.gold ? '#ffc61a' : g > 0.35 ? '#9be15d' : '#ff9b3d';
    ctx.fillRect(h.x - w / 2, ly + 2, w * g, 5);
    // air sous l'eau
    if (h.air < 0.99) {
      ctx.font = '12px system-ui, sans-serif'; ctx.textBaseline = 'middle';
      const n = Math.ceil(h.air * 5);
      ctx.fillStyle = h.air < 0.3 ? '#ff6b6b' : '#e8f8ff';
      for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(h.x - 16 + i * 8, ly + 14, 3.2, 0, 7); ctx.fill(); }
    }
  }

  // Flèches au bord de l'écran vers les copains hors champ
  drawOffscreen(hippos, roster, myId, z) {
    const ctx = this.ctx, m = 34;
    for (const h of hippos) {
      if (h.dead || h.id === myId) continue;
      const sx = (h.x - this.cam.x) * z + this.w / 2, sy = (h.y - this.cam.y) * z + this.h / 2;
      if (sx > -10 && sx < this.w + 10 && sy > -10 && sy < this.h + 10) continue;
      const cx = this.w / 2, cy = this.h / 2, dx = sx - cx, dy = sy - cy;
      const k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
      const ex = cx + dx * k, ey = cy + dy * k, a = Math.atan2(dy, dx);
      const col = colorOf(roster, h.id);
      ctx.save(); ctx.translate(ex, ey);
      ctx.fillStyle = col; ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.stroke();
      ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(15, -8); ctx.lineTo(15, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      const p = roster.find(p => p.id === h.id);
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3b2412'; ctx.fillText((p ? p.name : '?').slice(0, 2).toUpperCase(), ex, ey + 1);
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.parts = this.parts.filter(p => (p.age += dt) < p.life);
    for (const p of this.parts) {
      const t = p.age / p.life;
      if (p.kind === 'gas') { p.vx *= Math.exp(-dt * 3); p.vy *= Math.exp(-dt * 3); p.vy -= 20 * dt; }
      else p.vy += 900 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const r = p.r + p.gr * t;
      const a = p.kind === 'gas' ? 0.55 * (1 - t) : 1 - t;
      ctx.fillStyle = `rgba(${p.col[0]},${p.col[1]},${p.col[2]},${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
    this.texts = this.texts.filter(p => (p.age += dt) < p.life);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of this.texts) {
      const t = p.age / p.life;
      ctx.font = `900 ${p.s * (1 + 0.3 * Math.sin(Math.min(1, t * 4) * Math.PI))}px system-ui, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = `rgba(60,40,10,${1 - t})`;
      ctx.strokeText(p.txt, p.x, p.y - t * 40);
      ctx.fillStyle = `rgba(255,240,120,${1 - t})`;
      ctx.fillText(p.txt, p.x, p.y - t * 40);
    }
  }
}

export function unpackHippo(a) {
  return {
    id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], facing: a[5], charge: a[6] / 100, gas: a[7],
    dead: !!(a[8] & 1), grounded: !!(a[8] & 2), charging: !!(a[8] & 4), mud: !!(a[8] & 8),
    aimX: a[9] / 100, aimY: a[10] / 100, squash: a[11] / 100,
    size: SIZE_IDS[a[12] || 0], r: SIZES[SIZE_IDS[a[12] || 0]].r, puff: (a[13] || 0) / 100,
    air: a[14] === undefined ? 1 : a[14] / 100, over: (a[15] || 0) / 100,
    flip: !!(a[8] & 16), fire: !!(a[8] & 32), gold: !!(a[8] & 64), water: !!(a[8] & 128),
  };
}
export { colorOf };
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7); ctx.arc(x + r, y + 6, r * 0.8, 0, 7); ctx.arc(x - r, y + 8, r * 0.7, 0, 7);
  ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function mix(a, b, k) {
  const A = a.startsWith('#') ? hexRgb(a) : a.match(/\d+/g).map(Number), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const m = v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
