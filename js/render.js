// Rendu Canvas 2D. Dessine un "instantané" (snapshot) du jeu.
import { T } from './level.js?v=6';
import { R, CRATE_H, GAS_MAX } from './sim.js?v=6';
import { COLORS, colorOf, hatOf, drawHatSide } from './skins.js?v=6';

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
};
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
          col: Math.random() < 0.5 ? [150, 190, 70] : [190, 170, 80], kind: 'gas',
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
    this.drawTiles(world, snap, view, dt);
    this.drawVents(view);
    if (snap.mv) for (let i = 0; i < snap.mv.length; i++) this.drawMover(L.movers[i], snap.mv[i][0], snap.mv[i][1]);
    this.drawSigns(view);
    this.drawItems(snap, world);
    for (const c of snap.c) this.drawCrate(c[0], c[1]);
    // hippos : le mien au-dessus
    const sorted = [...hippos].sort((a, b) => (a.id === myId) - (b.id === myId));
    for (const h of sorted) if (!h.dead) this.drawHippo(h, colorOf(roster, h.id), h.id === myId, hatOf(roster, h.id));
    this.drawParticles(dt);
    for (const h of hippos) if (!h.dead) this.drawLabel(h, roster, h.id === myId);
    ctx.restore();
    this.drawOffscreen(hippos, roster, myId, z);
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
    const solid = (x, y) => { const c = world.tile(x, y); return c === '#' || c === 'X' || c === 'W' || c === 'I'; };
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const ch = world.tile(x, y);
      const px = x * T, py = y * T;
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

  drawCrate(x, y) {
    const ctx = this.ctx, S = CRATE_H;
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
    ctx.translate(h.x + ox, h.y);
    // inclinaison en vol
    const tilt = h.grounded ? 0 : clamp(h.vy / 1600, -0.45, 0.45) * h.facing;
    ctx.rotate(tilt);
    const sq = h.squash;
    const sxx = 1 + 0.12 * c - 0.08 * sq, syy = 1 - 0.1 * c + 0.12 * sq;
    ctx.scale(h.facing * sxx, syy);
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
    // corps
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
      const len = 30 + 45 * c;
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
      ctx.beginPath(); ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c); ctx.stroke();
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
    ctx.strokeText(name, h.x, h.y - 30);
    ctx.fillStyle = colorOf(roster, h.id);
    ctx.fillText(name, h.x, h.y - 30);
    // jauge de gaz
    const w = 34, g = h.gas / GAS_MAX;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(h.x - w / 2, h.y - 28, w, 5);
    ctx.fillStyle = g > 0.35 ? '#9be15d' : '#ff9b3d';
    ctx.fillRect(h.x - w / 2, h.y - 28, w * g, 5);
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
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const m = v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
