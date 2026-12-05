// Contrôles : tactile (joystick + gros bouton), clavier et manette.
export class Controls {
  constructor(el) {
    this.el = el;
    this.ax = 0; this.ay = 0;
    this.held = false; this.fp = 0; this.fr = 0;
    this.keys = new Set();
    this.touchMode = matchMedia('(pointer: coarse)').matches;
    this.joy = null;      // {id, ox, oy, x, y}
    this.btnTouch = null;
    this.padHeld = false; this.padMenu = false;
    this.onMenu = null;   // bouton Start/Select de la manette
    this.lastAim = { x: 0, y: -1, t: 0 };
    this.changed = true;
    this.enabled = false;

    const opt = { passive: false };
    el.addEventListener('touchstart', e => this.onTouch(e, 'start'), opt);
    el.addEventListener('touchmove', e => this.onTouch(e, 'move'), opt);
    el.addEventListener('touchend', e => this.onTouch(e, 'end'), opt);
    el.addEventListener('touchcancel', e => this.onTouch(e, 'end'), opt);
    window.addEventListener('keydown', e => this.onKey(e, true));
    window.addEventListener('keyup', e => this.onKey(e, false));
    window.addEventListener('blur', () => { this.keys.clear(); if (this.held) this.release(); this.joy = null; this.updateAxes(); });
  }

  reset() {
    this.keys.clear(); this.joy = null; this.btnTouch = null;
    if (this.held) this.release();
    this.updateAxes();
  }

  press() { if (!this.held) { this.held = true; this.fp++; this.changed = true; } }
  release() { if (this.held) { this.held = false; this.fr++; this.changed = true; } }

  btnRect() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const r = Math.min(90, Math.max(58, h * 0.16));
    return { x: this.lefty ? r + 34 : w - r - 34, y: h - r - 30, r };
  }

  onTouch(e, phase) {
    if (!this.enabled) return;
    e.preventDefault();
    this.touchMode = true;
    const rect = this.el.getBoundingClientRect();
    const w = rect.width;
    for (const t of e.changedTouches) {
      const x = t.clientX - rect.left, y = t.clientY - rect.top;
      if (phase === 'start') {
        const joySide = this.lefty ? x >= w * 0.5 : x < w * 0.5;
        if (joySide && !this.joy) {
          this.joy = { id: t.identifier, ox: x, oy: y, x, y };
        } else if (!joySide && !this.btnTouch) {
          this.btnTouch = t.identifier; this.press();
        }
      } else if (phase === 'move') {
        if (this.joy && t.identifier === this.joy.id) { this.joy.x = x; this.joy.y = y; }
      } else {
        if (this.joy && t.identifier === this.joy.id) this.joy = null;
        if (t.identifier === this.btnTouch) { this.btnTouch = null; this.release(); }
      }
    }
    this.updateAxes();
  }

  onKey(e, down) {
    if (!this.enabled) return;
    if (e.target && (e.target.tagName === 'INPUT')) return;
    const k = e.code;
    const fartKeys = ['Space', 'KeyJ', 'KeyK', 'Enter', 'ShiftLeft', 'ShiftRight'];
    const dirKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ', 'KeyZ'];
    if (fartKeys.includes(k)) {
      e.preventDefault();
      if (down && !e.repeat) this.press();
      if (!down) this.release();
      return;
    }
    if (dirKeys.includes(k)) {
      e.preventDefault();
      if (down) this.keys.add(k); else this.keys.delete(k);
      this.updateAxes();
    }
  }

  updateAxes() {
    let ax = 0, ay = 0;
    const K = this.keys;
    if (K.has('ArrowLeft') || K.has('KeyA') || K.has('KeyQ')) ax -= 1;
    if (K.has('ArrowRight') || K.has('KeyD')) ax += 1;
    if (K.has('ArrowUp') || K.has('KeyW') || K.has('KeyZ')) ay -= 1;
    if (K.has('ArrowDown') || K.has('KeyS')) ay += 1;
    if (this.joy) {
      const R = 55;
      let dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { // le joystick suit le doigt
        this.joy.ox += dx * (1 - R / d); this.joy.oy += dy * (1 - R / d);
        dx = this.joy.x - this.joy.ox; dy = this.joy.y - this.joy.oy;
      }
      ax = dx / R; ay = dy / R;
      if (Math.hypot(ax, ay) < 0.2) { ax = 0; ay = 0; }
    }
    if (this.pad) { ax = this.pad.ax || ax; ay = this.pad.ay || ay; }
    if (Math.hypot(ax, ay) > 0.3) this.lastAim = { x: ax, y: ay, t: performance.now() };
    if (Math.abs(ax - this.ax) > 0.04 || Math.abs(ay - this.ay) > 0.04 || (ax === 0) !== (this.ax === 0) || (ay === 0) !== (this.ay === 0)) {
      this.ax = ax; this.ay = ay; this.changed = true;
    }
  }

  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find(Boolean);
    if (!p) { this.pad = null; return; }
    let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.hypot(ax, ay) < 0.25) { ax = 0; ay = 0; }
    // Croix directionnelle (manettes standard : 12 haut, 13 bas, 14 gauche, 15 droite)
    const on = i => !!(p.buttons[i] && p.buttons[i].pressed);
    const dx = (on(15) ? 1 : 0) - (on(14) ? 1 : 0), dy = (on(13) ? 1 : 0) - (on(12) ? 1 : 0);
    if (dx || dy) { ax = dx; ay = dy; }
    this.pad = { ax, ay };
    const menu = on(9) || on(8);
    if (menu && !this.padMenu && this.onMenu) this.onMenu();
    this.padMenu = menu;
    const b = p.buttons.some((b, i) => [0, 1, 2, 3, 5, 7].includes(i) && b.pressed);
    if (b && !this.padHeld) { this.padHeld = true; this.press(); }
    if (!b && this.padHeld) { this.padHeld = false; this.release(); }
    this.updateAxes();
  }

  state() { return { ax: round2(this.ax), ay: round2(this.ay), fp: this.fp, fr: this.fr }; }

  drawOverlay(ctx, w, h, me) {
    if (!this.touchMode) return;
    // joystick
    const j = this.joy;
    const jx = j ? j.ox : (this.lefty ? w - 100 : 100), jy = j ? j.oy : h - 100;
    ctx.globalAlpha = j ? 0.55 : 0.3;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(jx, jy, 55, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(jx + this.ax * 55, jy + this.ay * 55, 26, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    // bouton prout
    const b = this.btnRect();
    ctx.globalAlpha = this.held ? 0.85 : 0.55;
    ctx.fillStyle = this.held ? '#6aa52c' : '#8bc34a';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    if (me && me.charging) {
      ctx.strokeStyle = me.charge > 0.99 ? '#ff4040' : '#ffd23c'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * me.charge); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(b.r * 0.36)}px system-ui, sans-serif`;
    ctx.fillText('PROUT', b.x, b.y);
  }
}
const round2 = v => Math.round(v * 100) / 100;
