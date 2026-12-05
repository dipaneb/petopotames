// Rendu vue de dessus de "La Descente".
import { HR, centerY, widthAt, speedAt, crocY, unpackRiverHippo, GAS_MAX, gateCenter, geyserState } from './sim.js?v=5';

const THEMES = {
  river: { ground: '#6cbf4f', sand: '#e8d49a', water: '#3aa0d8', tree: ['#3f8f3a', '#4aa040'], barrel: 'wood' },
  ice: { ground: '#eef6fb', sand: '#cfe3ee', water: '#2f7fb8', tree: ['#2f6b4f', '#3a7d5c'], barrel: 'ice' },
  jungle: { ground: '#2f8a3a', sand: '#7a5a34', water: '#2aa39a', tree: ['#1f6b2a', '#3f9a2f'], barrel: 'wood' },
  dam: { ground: '#9aa0a6', sand: '#6f757c', water: '#5a8fa8', tree: ['#5f7f4f', '#6f8f5a'], barrel: 'wood' },
};
import { COLORS } from '../sim.js?v=5';

const WORDS = ['PROUT !', 'PRRRT', 'POUET', 'BRAAAP', 'FRRRT', 'BLOUB'];
const PLACES = ['', '1er', '2e', '3e', '4e'];

export class RiverRenderer {
  constructor(canvas, level) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.time = 0; this.shake = 0;
    this.setLevel(level);
    this.resize();
  }
  setLevel(level) {
    this.level = level;
    this.th = THEMES[level.theme] || THEMES.river;
    this.cam = { x: level.startX, y: centerY(level, level.startX), z: 1, init: false };
    this.parts = []; this.texts = [];
    // arbres décoratifs sur les rives (positions fixes)
    this.trees = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let x = -300; x < level.length + 300; x += 70) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.55) {
          const xx = x + rnd() * 60;
          const edge = centerY(level, xx) + side * widthAt(level, xx) / 2;
          this.trees.push({ x: xx, y: edge + side * (70 + rnd() * 220), r: 26 + rnd() * 22, k: rnd() });
        }
      }
    }
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr; this.w = this.cv.clientWidth; this.h = this.cv.clientHeight;
    this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr);
  }

  onEvent(e, roster) {
    const rnd = (a, b) => a + Math.random() * (b - a);
    if (e.t === 'fart') {
      const n = 8 + Math.round(16 * e.c);
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(-e.dy, -e.dx) + rnd(-0.7, 0.7), sp = rnd(60, 180 + 300 * e.c);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(6, 10 + 8 * e.c), gr: rnd(16, 34), life: rnd(0.8, 1.4 + e.c), age: 0, col: e.f ? (Math.random() < 0.5 ? [255, 120, 30] : [255, 210, 60]) : (Math.random() < 0.5 ? [150, 190, 70] : [190, 170, 80]), kind: 'gas' });
      }
      // bulles dans l'eau
      for (let i = 0; i < 6; i++) this.parts.push({ x: e.x + rnd(-10, 10), y: e.y + rnd(-10, 10), vx: rnd(-30, 30), vy: rnd(-30, 30), r: rnd(2, 4), gr: 2, life: rnd(0.5, 1), age: 0, col: [230, 250, 255], kind: 'bubble' });
      if (e.c > 0.6) {
        this.texts.push({ x: e.x, y: e.y - 20, txt: WORDS[(Math.random() * WORDS.length) | 0], life: 1, age: 0, s: 16 + 14 * e.c });
        this.shake = Math.max(this.shake, 3 + 6 * e.c);
      }
    } else if (e.t === 'croc') {
      this.texts.push({ x: e.x, y: e.y - 30, txt: 'CROC ! 🐊', life: 1.2, age: 0, s: 22 });
      this.splash(e.x, e.y, 16); this.shake = 12;
    } else if (e.t === 'splash' || e.t === 'fall') {
      this.splash(e.x, e.y, e.t === 'fall' ? 6 : 20);
      if (e.t === 'fall') this.texts.push({ x: e.x, y: e.y - 30, txt: 'WOUHOU !', life: 1, age: 0, s: 18 });
    } else if (e.t === 'boing' || e.t === 'bonk') {
      this.texts.push({ x: e.x, y: e.y - 10, txt: e.t === 'boing' ? 'BOING' : 'BONK', life: 0.6, age: 0, s: 12 + 10 * e.s });
      this.splash(e.x, e.y, 5);
    } else if (e.t === 'bean' || e.t === 'melon') {
      for (let i = 0; i < 12; i++) {
        const a = rnd(0, 7), sp = rnd(60, 180);
        this.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 4), gr: 0, life: 0.6, age: 0, col: e.t === 'melon' ? [255, 215, 60] : [255, 255, 255], kind: 'spark' });
      }
      this.texts.push({ x: e.x, y: e.y - 20, txt: e.t === 'melon' ? '+1 🍈' : 'Gaz à fond !', life: 1, age: 0, s: 14 });
    } else if (e.t === 'finish') {
      this.texts.push({ x: e.x, y: e.y - 40, txt: `${PLACES[e.place] || e.place + 'e'} ! 🏁`, life: 2, age: 0, s: 26 });
    } else if (e.t === 'geyser') {
      this.splash(e.x, e.y, 30); this.shake = 10;
      this.texts.push({ x: e.x, y: e.y - 40, txt: 'PSCHIIIT !', life: 1, age: 0, s: 22 });
    } else if (e.t === 'boost') {
      this.texts.push({ x: e.x, y: e.y - 30, txt: 'TURBO !', life: 0.8, age: 0, s: 18 });
    } else if (e.t === 'chili') {
      this.texts.push({ x: e.x, y: e.y - 30, txt: '🌶️ PROUTS DE FEU !', life: 1.4, age: 0, s: 20 });
    } else if (e.t === 'gassed') {
      // rien de plus : le nuage suffit
    }
  }
  splash(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, sp = 60 + Math.random() * 200;
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 4, gr: 0, life: 0.5 + Math.random() * 0.4, age: 0, col: [220, 245, 255], kind: 'drop' });
    }
  }

  draw(snap, world, myId, roster, dt) {
    this.time += dt;
    if (!snap) return;
    const ctx = this.ctx, L = this.level;
    const hippos = snap.h.map(unpackRiverHippo);
    const me = hippos.find(h => h.id === myId);
    const rt = snap.rt || 0;

    // Caméra : un peu en avance sur mon hippo, la rivière remplit l'écran
    const z = Math.max(0.5, Math.min(1.15, this.h / 500, this.w / 800));
    let tx, ty;
    if (me) { tx = me.x + this.w / z * 0.18; ty = me.y * 0.4 + centerY(L, me.x + 150) * 0.6; }
    else if (hippos.length) { const lead = hippos.reduce((a, b) => a.x > b.x ? a : b); tx = lead.x; ty = lead.y; }
    else { tx = L.startX; ty = centerY(L, L.startX); }
    const k = this.cam.init ? 1 - Math.exp(-dt * 5) : 1;
    this.cam.init = true;
    this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; this.cam.z += (z - this.cam.z) * k;
    const zz = this.cam.z, vw = this.w / zz, vh = this.h / zz;
    this.shake *= Math.exp(-dt * 10);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = this.th.ground; ctx.fillRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.translate(this.w / 2 + sx, this.h / 2 + sy); ctx.scale(zz, zz); ctx.translate(-this.cam.x, -this.cam.y);
    const x0 = this.cam.x - vw / 2 - 100, x1 = this.cam.x + vw / 2 + 100;

    this.drawRiver(x0, x1);
    this.drawLines(L);
    // arbres
    for (const t of this.trees) {
      if (t.x < x0 - 60 || t.x > x1 + 60) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.arc(t.x + 8, t.y + 8, t.r, 0, 7); ctx.fill();
      ctx.fillStyle = this.th.tree[t.k < 0.5 ? 0 : 1]; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.5, 0, 7); ctx.fill();
    }
    // tourbillons
    for (const wp of L.whirlpools) {
      if (wp.x < x0 - 150 || wp.x > x1 + 150) continue;
      ctx.save(); ctx.translate(wp.x, wp.y); ctx.rotate(this.time * 3);
      ctx.fillStyle = 'rgba(20,70,120,0.35)'; ctx.beginPath(); ctx.arc(0, 0, wp.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
      for (let a = 0; a < 3; a++) {
        ctx.beginPath();
        for (let t = 0; t < 1; t += 0.05) {
          const ang = a * 2.09 + t * 4, rr = wp.r * (1 - t) * 0.95;
          t === 0 ? ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    this.drawMechanics(x0, x1, rt, snap);
    // rochers
    for (const r of L.rocks) {
      if (r.x < x0 - r.r || r.x > x1 + r.r) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(r.x - 6, r.y, r.r + 6, 0, 7); ctx.fill();
      ctx.fillStyle = r.r > 80 ? '#c9b27a' : '#8a8f96'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.fill();
      ctx.fillStyle = r.r > 80 ? '#6cbf4f' : '#a7adb5'; ctx.beginPath(); ctx.arc(r.x - r.r * 0.2, r.y - r.r * 0.25, r.r * (r.r > 80 ? 0.75 : 0.55), 0, 7); ctx.fill();
      if (r.r > 80) { ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.arc(r.x - 20, r.y - 30, 30, 0, 7); ctx.arc(r.x + 25, r.y - 10, 26, 0, 7); ctx.fill(); }
    }
    // haricots, melons
    L.beans.forEach((b, i) => {
      if (!snap.b[i] || b.x < x0 || b.x > x1) return;
      const bob = Math.sin(this.time * 3 + i) * 2;
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(b.x, b.y, 16 + bob, 0, 7); ctx.fill();
      ctx.fillStyle = '#8b3a1f';
      ctx.beginPath(); ctx.ellipse(b.x - 4, b.y + 2, 6, 9, 0.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(b.x + 5, b.y - 1, 6, 9, -0.4, 0, 7); ctx.fill();
    });
    L.melons.forEach((m, i) => {
      if (snap.m[i] || m.x < x0 || m.x > x1) return;
      ctx.fillStyle = 'rgba(255,230,120,0.45)'; ctx.beginPath(); ctx.arc(m.x, m.y, 22 + Math.sin(this.time * 4) * 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd23c'; ctx.beginPath(); ctx.ellipse(m.x, m.y, 15, 12, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#d8a000'; ctx.lineWidth = 2;
      for (const o of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(m.x + o, m.y, 3, 11, 0, 0, 7); ctx.stroke(); }
    });
    // tonneaux
    for (const b of snap.br) {
      if (b[0] < x0 || b[0] > x1) continue;
      if (this.th.barrel === 'ice') {
        ctx.fillStyle = 'rgba(220,245,255,0.95)'; ctx.fillRect(b[0] - 17, b[1] - 17, 34, 34);
        ctx.strokeStyle = '#8fc3e0'; ctx.lineWidth = 3; ctx.strokeRect(b[0] - 17, b[1] - 17, 34, 34);
        continue;
      }
      ctx.fillStyle = '#9c6a35'; ctx.beginPath(); ctx.arc(b[0], b[1], 18, 0, 7); ctx.fill();
      ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b[0], b[1], 13, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(b[0], b[1], 6, 0, 7); ctx.stroke();
    }
    // crocos
    for (const c of L.crocs) {
      if (c.x < x0 - 100 || c.x > x1 + 100) continue;
      const cy = crocY(c, rt);
      const dir = Math.cos(rt * c.speed + c.phase) >= 0 ? 1 : -1;
      this.drawCroc(c.x, cy, dir);
    }
    // hippos (les "en l'air" par-dessus)
    const sorted = [...hippos].sort((a, b) => (a.air - b.air) || ((a.id === myId) - (b.id === myId)));
    for (const h of sorted) this.drawHippo(h, colorOf(roster, h.id));
    this.drawParticles(dt);
    for (const h of hippos) this.drawLabel(h, roster, h.id === myId);
    ctx.restore();

    this.drawHud(snap, me, hippos, roster);
    return { me };
  }

  drawRiver(x0, x1) {
    const ctx = this.ctx, L = this.level;
    const xs = [];
    for (let x = Math.floor(x0 / 20) * 20; x <= x1 + 20; x += 20) xs.push(x);
    const top = x => centerY(L, x) - widthAt(L, x) / 2, bot = x => centerY(L, x) + widthAt(L, x) / 2;
    // sable
    ctx.fillStyle = this.th.sand;
    ctx.beginPath();
    xs.forEach((x, i) => i ? ctx.lineTo(x, top(x) - 26) : ctx.moveTo(x, top(x) - 26));
    for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], bot(xs[i]) + 26);
    ctx.closePath(); ctx.fill();
    // eau
    ctx.fillStyle = this.th.water;
    ctx.beginPath();
    xs.forEach((x, i) => i ? ctx.lineTo(x, top(x)) : ctx.moveTo(x, top(x)));
    for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], bot(xs[i]));
    ctx.closePath(); ctx.fill();
    // eau plus foncée au centre
    ctx.fillStyle = 'rgba(20,90,160,0.25)';
    ctx.beginPath();
    xs.forEach((x, i) => { const y = centerY(L, x) - widthAt(L, x) * 0.25; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], centerY(L, xs[i]) + widthAt(L, xs[i]) * 0.25);
    ctx.closePath(); ctx.fill();
    // traits de courant + écume des rapides
    for (let x = Math.floor(x0 / 90) * 90; x <= x1; x += 90) {
      const sp = speedAt(L, x);
      for (let j = -2; j <= 2; j++) {
        const off = ((this.time * sp) % 90);
        const xx = x + off + ((j * 37) % 90 + 90) % 90 * 0.3;
        const y = centerY(L, xx) + j * widthAt(L, xx) * 0.17;
        const len = 14 + sp * 0.08;
        ctx.strokeStyle = sp > 250 ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.3)';
        ctx.lineWidth = sp > 250 ? 4 : 2;
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + len, centerY(L, xx + len) + j * widthAt(L, xx + len) * 0.17); ctx.stroke();
      }
    }
    // cascades
    for (const wx of L.waterfalls) {
      if (wx < x0 - 60 || wx > x1 + 60) continue;
      ctx.fillStyle = 'rgba(10,50,100,0.5)';
      ctx.beginPath(); ctx.moveTo(wx, top(wx)); ctx.lineTo(wx + 50, top(wx + 50)); ctx.lineTo(wx + 50, bot(wx + 50)); ctx.lineTo(wx, bot(wx)); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let y = top(wx); y < bot(wx); y += 16) {
        ctx.beginPath(); ctx.arc(wx + 50 + Math.sin(this.time * 10 + y) * 4, y + 8, 9, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(wx - 4, top(wx), 6, bot(wx) - top(wx));
    }
  }

  drawMechanics(x0, x1, rt, snap) {
    const ctx = this.ctx, L = this.level;
    // glace
    for (const [a, b] of L.ice) {
      if (b < x0 || a > x1) continue;
      ctx.fillStyle = 'rgba(225,245,255,0.92)';
      ctx.beginPath();
      const xa = Math.max(a, x0), xb = Math.min(b, x1);
      for (let x = xa; x <= xb; x += 20) ctx.lineTo(x, centerY(L, x) - widthAt(L, x) / 2);
      for (let x = xb; x >= xa; x -= 20) ctx.lineTo(x, centerY(L, x) + widthAt(L, x) / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140,190,220,0.8)'; ctx.lineWidth = 2;
      for (let x = Math.ceil(xa / 120) * 120; x < xb; x += 120) {
        const c = centerY(L, x), h = widthAt(L, x) / 2;
        ctx.beginPath(); ctx.moveTo(x, c - h * 0.8); ctx.lineTo(x + 30, c - h * 0.2); ctx.lineTo(x - 10, c + h * 0.3); ctx.lineTo(x + 25, c + h * 0.8); ctx.stroke();
      }
    }
    // algues
    for (const al of L.algae) {
      if (al.x < x0 - al.r || al.x > x1 + al.r) continue;
      ctx.fillStyle = 'rgba(60,120,40,0.55)'; ctx.beginPath(); ctx.arc(al.x, al.y, al.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(40,100,30,0.9)'; ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63, rr = al.r * (0.3 + (i % 3) * 0.2);
        ctx.beginPath(); ctx.moveTo(al.x + Math.cos(a) * rr, al.y + Math.sin(a) * rr);
        ctx.quadraticCurveTo(al.x + Math.cos(a + 0.4) * rr + Math.sin(this.time * 2 + i) * 6, al.y + Math.sin(a + 0.4) * rr, al.x + Math.cos(a + 0.8) * rr * 1.1, al.y + Math.sin(a + 0.8) * rr * 1.1);
        ctx.stroke();
      }
    }
    // flèches turbo
    for (const bo of L.boosts) {
      if (bo.x < x0 - 60 || bo.x > x1 + 60) continue;
      ctx.save(); ctx.translate(bo.x, bo.y); ctx.rotate(bo.dir);
      ctx.fillStyle = 'rgba(255,215,60,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 48, 0, 7); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const k = ((this.time * 2 + i / 3) % 1);
        ctx.fillStyle = `rgba(255,230,90,${0.4 + 0.6 * (1 - Math.abs(k - 0.5) * 2)})`;
        const x = -30 + i * 22;
        ctx.beginPath(); ctx.moveTo(x, -20); ctx.lineTo(x + 18, 0); ctx.lineTo(x, 20); ctx.lineTo(x + 8, 0); ctx.fill();
      }
      ctx.restore();
    }
    // geysers
    for (const g of L.geysers) {
      if (g.x < x0 - 80 || g.x > x1 + 80) continue;
      const st = geyserState(g, rt);
      ctx.fillStyle = st === 2 ? 'rgba(255,255,255,0.9)' : 'rgba(40,90,120,0.35)';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (st === 2 ? 1.1 : 0.8), 0, 7); ctx.fill();
      if (st >= 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 8; i++) {
          const a = i * 0.8 + this.time * 3, rr = g.r * 0.6 * ((this.time * 2 + i * 0.3) % 1);
          ctx.beginPath(); ctx.arc(g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr, 4 + (st === 2 ? 6 : 0), 0, 7); ctx.fill();
        }
      }
      if (st === 2) {
        ctx.fillStyle = 'rgba(220,245,255,0.85)';
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + this.time * 5; ctx.beginPath(); ctx.arc(g.x + Math.cos(a) * 30, g.y + Math.sin(a) * 30 - 10, 18, 0, 7); ctx.fill(); }
      }
    }
    // barrages
    for (const gt of L.gates) {
      if (gt.x < x0 - 40 || gt.x > x1 + 40) continue;
      const c = centerY(L, gt.x), half = widthAt(L, gt.x) / 2, gy = gateCenter(L, gt, rt);
      for (const [ya, yb] of [[c - half - 40, gy - gt.gap / 2], [gy + gt.gap / 2, c + half + 40]]) {
        ctx.fillStyle = '#8d939a'; ctx.fillRect(gt.x - 14, ya, 28, yb - ya);
        ctx.fillStyle = '#ffd23c';
        for (let y = ya; y < yb - 10; y += 28) ctx.fillRect(gt.x - 14, y, 28, 12);
        ctx.fillStyle = '#e04b4b'; ctx.beginPath(); ctx.arc(gt.x, yb === gy - gt.gap / 2 ? yb - 6 : ya + 6, 7, 0, 7); ctx.fill();
      }
    }
    // tourniquets
    for (const p of L.paddles) {
      if (p.x < x0 - p.len || p.x > x1 + p.len) continue;
      const a = p.speed * rt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
      ctx.fillStyle = 'rgba(0,30,60,0.25)'; ctx.fillRect(-p.len + 6, -4, p.len * 2, 20); ctx.fillRect(-4, -p.len + 6, 20, p.len * 2);
      ctx.fillStyle = '#a0662f'; ctx.fillRect(-p.len, -10, p.len * 2, 20); ctx.fillRect(-10, -p.len, 20, p.len * 2);
      ctx.fillStyle = '#e04b4b';
      for (const e of [-1, 1]) { ctx.fillRect(e * p.len - 8, -10, 16, 20); ctx.fillRect(-10, e * p.len - 8, 20, 16); }
      ctx.fillStyle = '#5b3a1a'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
      ctx.restore();
    }
    // piments
    (L.chilis || []).forEach((c, i) => {
      if (!snap.ch || !snap.ch[i] || c.x < x0 || c.x > x1) return;
      const bob = Math.sin(this.time * 4 + i) * 3;
      ctx.fillStyle = 'rgba(255,120,60,0.35)'; ctx.beginPath(); ctx.arc(c.x, c.y, 18 + bob, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(0.6);
      ctx.fillStyle = '#e0301e'; ctx.beginPath(); ctx.ellipse(0, 2, 6, 14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3f8f3a'; ctx.fillRect(-3, -15, 6, 6);
      ctx.restore();
    });
  }

  drawLines(L) {
    const ctx = this.ctx;
    for (const [x, kind] of [[L.startX, 'start'], [L.finishX, 'finish']]) {
      const c = centerY(L, x), hw = widthAt(L, x) / 2 + 26;
      const sq = 16;
      for (let y = c - hw, i = 0; y < c + hw; y += sq, i++) {
        for (let k = 0; k < 2; k++) {
          ctx.fillStyle = (i + k) % 2 ? (kind === 'finish' ? '#222' : '#e04b4b') : '#fff';
          ctx.fillRect(x + k * sq, y, sq, sq);
        }
      }
      // poteaux + banderole
      ctx.fillStyle = '#5b4632';
      ctx.fillRect(x + 8, c - hw - 40, 10, 40); ctx.fillRect(x + 8, c + hw, 10, 40);
      ctx.save(); ctx.translate(x + 13, c - hw - 50);
      ctx.fillStyle = kind === 'finish' ? '#ffd23c' : '#fff8e6'; ctx.fillRect(-70, -18, 140, 36);
      ctx.fillStyle = '#5a3a1e'; ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(kind === 'finish' ? 'ARRIVÉE' : 'DÉPART', 0, 1);
      ctx.restore();
    }
    ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of L.signs) {
      const w = ctx.measureText(s.text).width + 16;
      ctx.fillStyle = 'rgba(255,248,225,0.92)'; ctx.fillRect(s.x - w / 2, s.y - 14, w, 28);
      ctx.fillStyle = '#5a3a1e'; ctx.fillText(s.text, s.x, s.y + 1);
    }
  }

  drawCroc(x, y, dir) {
    const ctx = this.ctx;
    const snap = (Math.sin(this.time * 8) + 1) / 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    ctx.fillStyle = 'rgba(0,40,20,0.25)'; ctx.beginPath(); ctx.ellipse(4, 4, 70, 24, 0, 0, 7); ctx.fill();
    // queue + corps
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath(); ctx.moveTo(-80, 0); ctx.quadraticCurveTo(-40, Math.sin(this.time * 6) * 10 - 14, 0, -18); ctx.lineTo(0, 18); ctx.quadraticCurveTo(-40, Math.sin(this.time * 6) * 10 + 14, -80, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, 0, 32, 20, 0, 0, 7); ctx.fill();
    // mâchoires
    ctx.fillStyle = '#4f9a48';
    ctx.save(); ctx.rotate(-0.25 * snap); ctx.fillRect(30, -12, 42, 11); ctx.restore();
    ctx.save(); ctx.rotate(0.25 * snap); ctx.fillRect(30, 1, 42, 11); ctx.restore();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(36 + i * 9, -1 - 2 * snap); ctx.lineTo(40 + i * 9, 4); ctx.lineTo(44 + i * 9, -1 - 2 * snap); ctx.fill(); }
    // yeux
    ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(22, -13, 6, 0, 7); ctx.arc(22, 13, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(21, -17, 2, 8); ctx.fillRect(21, 9, 2, 8);
    // écailles
    ctx.fillStyle = '#2f6a2b';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-10 - i * 12, 0, 4, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  drawHippo(h, col) {
    const ctx = this.ctx;
    const lift = h.air ? Math.sin(Math.min(1, h.airT / 0.7) * Math.PI) : 0;
    const sc = 1 + lift * 0.45;
    // ombre
    ctx.fillStyle = 'rgba(0,30,60,0.25)';
    ctx.beginPath(); ctx.ellipse(h.x + 6 + lift * 25, h.y + 8 + lift * 25, HR * 1.05, HR * 0.9, 0, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(sc, sc);
    if (h.inv && Math.floor(this.time * 10) % 2) ctx.globalAlpha = 0.5;
    // bouée
    ctx.rotate(h.ang);
    const dark = shade(col, -0.3);
    ctx.lineWidth = 11;
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = i % 2 ? (h.fire ? '#ffd23c' : '#fff') : (h.stun ? '#999' : (h.fire ? '#ff5a1f' : col));
      ctx.beginPath(); ctx.arc(0, 0, HR - 5, i * Math.PI / 4, (i + 1) * Math.PI / 4 + 0.02); ctx.stroke();
    }
    // hippo vu de dessus : derrière (fesses) à l'arrière, tête vers l'avant
    ctx.fillStyle = shade(col, -0.05);
    ctx.beginPath(); ctx.ellipse(-4, 0, 15, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(-17, 0, 3, 0, 7); ctx.fill();   // petite queue
    // pattes qui pagaient
    const pad = Math.sin(this.time * 12) * 3;
    ctx.fillStyle = dark;
    for (const [lx, ly] of [[4, -14], [4, 14], [-12, -13], [-12, 13]]) { ctx.beginPath(); ctx.ellipse(lx + (ly > 0 ? pad : -pad) * 0.5, ly, 5, 3.5, 0, 0, 7); ctx.fill(); }
    // tête
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(14, 0, 11, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade(col, 0.25); ctx.beginPath(); ctx.ellipse(23, 0, 7, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(26, -3, 1.6, 0, 7); ctx.arc(26, 3, 1.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -9, 3, 4, 0, 0, 7); ctx.ellipse(9, 9, 3, 4, 0, 0, 7); ctx.fill();
    // yeux
    if (h.stun) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(14, s * 5 - 3); ctx.lineTo(19, s * 5 + 3); ctx.moveTo(19, s * 5 - 3); ctx.lineTo(14, s * 5 + 3); ctx.stroke(); }
    } else {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, -5, 3.5, 0, 7); ctx.arc(16, 5, 3.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(17, -5, 1.8, 0, 7); ctx.arc(17, 5, 1.8, 0, 7); ctx.fill();
    }
    if (h.charging) {
      ctx.fillStyle = `rgba(255,80,80,${0.3 + 0.5 * h.charge})`;
      ctx.beginPath(); ctx.arc(-4, 0, 6 + 6 * h.charge, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (h.charging) {
      const len = 40 + 60 * h.charge, ax = h.aimX, ay = h.aimY;
      ctx.save(); ctx.translate(h.x, h.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax * 30, ay * 30); ctx.lineTo(ax * len, ay * len); ctx.stroke();
      const a = Math.atan2(ay, ax);
      ctx.fillStyle = '#fff'; ctx.beginPath();
      ctx.moveTo(ax * (len + 12), ay * (len + 12));
      ctx.lineTo(ax * len + Math.cos(a + 2.2) * 10, ay * len + Math.sin(a + 2.2) * 10);
      ctx.lineTo(ax * len + Math.cos(a - 2.2) * 10, ay * len + Math.sin(a - 2.2) * 10); ctx.fill();
      ctx.strokeStyle = h.charge > 0.99 ? '#ff4040' : '#ffd23c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, HR + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.charge); ctx.stroke();
      ctx.restore();
    }
  }

  drawLabel(h, roster, mine) {
    const ctx = this.ctx;
    const p = roster.find(p => p.id === h.id);
    ctx.font = `bold ${mine ? 14 : 12}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const txt = (p ? p.name : '?') + (h.done ? ' 🏁' : '');
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(txt, h.x, h.y - HR - 10);
    ctx.fillStyle = p ? COLORS[p.color] : '#fff'; ctx.fillText(txt, h.x, h.y - HR - 10);
    const w = 40, g = h.gas / GAS_MAX;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(h.x - w / 2, h.y - HR - 8, w, 5);
    ctx.fillStyle = g > 0.35 ? '#9be15d' : '#ff9b3d'; ctx.fillRect(h.x - w / 2, h.y - HR - 8, w * g, 5);
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.parts = this.parts.filter(p => (p.age += dt) < p.life);
    for (const p of this.parts) {
      const t = p.age / p.life;
      const damp = p.kind === 'gas' ? 2.5 : 4;
      p.vx *= Math.exp(-dt * damp); p.vy *= Math.exp(-dt * damp);
      p.x += p.vx * dt; p.y += p.vy * dt;
      const a = p.kind === 'gas' ? 0.55 * (1 - t) : 1 - t;
      ctx.fillStyle = `rgba(${p.col[0]},${p.col[1]},${p.col[2]},${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + p.gr * t, 0, 7); ctx.fill();
    }
    this.texts = this.texts.filter(p => (p.age += dt) < p.life);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of this.texts) {
      const t = p.age / p.life;
      ctx.font = `900 ${p.s * (1 + 0.3 * Math.sin(Math.min(1, t * 4) * Math.PI))}px system-ui, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = `rgba(60,40,10,${1 - t})`; ctx.strokeText(p.txt, p.x, p.y - t * 40);
      ctx.fillStyle = `rgba(255,240,120,${1 - t})`; ctx.fillText(p.txt, p.x, p.y - t * 40);
    }
  }

  drawHud(snap, me, hippos, roster) {
    const ctx = this.ctx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // compte à rebours
    if (snap.cd > 0 || snap.tm < 1) {
      const n = Math.ceil(snap.cd);
      const txt = snap.cd > 0 ? String(n) : 'PROUT !';
      const s = Math.min(this.w, this.h) * 0.28;
      ctx.font = `900 ${s}px system-ui, sans-serif`;
      ctx.lineWidth = 10; ctx.strokeStyle = '#5a3a1e'; ctx.strokeText(txt, this.w / 2, this.h / 2);
      ctx.fillStyle = snap.cd > 0 ? '#fff8e6' : '#8be07a'; ctx.fillText(txt, this.w / 2, this.h / 2);
    }
    // ma place
    if (me) {
      const s = Math.max(30, Math.min(56, this.h * 0.09));
      ctx.font = `900 ${s}px system-ui, sans-serif`;
      const txt = (me.done ? '🏁 ' : '') + (PLACES[me.place] || me.place + 'e') + (hippos.length > 1 ? `/${hippos.length}` : '');
      ctx.lineWidth = 6; ctx.strokeStyle = '#5a3a1e'; ctx.strokeText(txt, this.w / 2, s * 0.7 + 6);
      ctx.fillStyle = me.place === 1 ? '#ffd23c' : '#fff8e6'; ctx.fillText(txt, this.w / 2, s * 0.7 + 6);
    }
    if (snap.tl >= 0) {
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = '#5a3a1e';
      const t = `Fin de course dans ${snap.tl} s`;
      ctx.strokeText(t, this.w / 2, this.h - 24); ctx.fillStyle = '#ff9b9b'; ctx.fillText(t, this.w / 2, this.h - 24);
    }
    // mini-carte de progression
    const L = this.level, mw = Math.min(260, this.w * 0.3), mx = this.w / 2 - mw / 2, my = Math.max(70, this.h * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(mx, my, mw, 6);
    ctx.fillStyle = '#fff'; ctx.fillRect(mx + mw * (L.finishX / L.length) - 1, my - 4, 3, 14);
    for (const h of hippos) {
      const p = roster.find(p => p.id === h.id);
      ctx.fillStyle = p ? COLORS[p.color] : '#fff';
      ctx.beginPath(); ctx.arc(mx + mw * Math.min(1, h.x / L.length), my + 3, h === me ? 7 : 5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}

function colorOf(roster, id) { const p = roster.find(p => p.id === id); return COLORS[p ? p.color : 0]; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const m = v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
