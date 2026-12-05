// Sons 100% synthétisés (Web Audio) — aucun fichier à charger.
export class Sfx {
  constructor() { this.ctx = null; this.muted = localStorage.getItem('ptp-mute') === '1'; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('ptp-mute', this.muted ? '1' : '0');
    return this.muted;
  }
  ok() { return this.ctx && !this.muted && this.ctx.state === 'running'; }

  fart(c, vol = 1) {
    if (!this.ok()) return;
    const ac = this.ctx, t = ac.currentTime;
    const dur = 0.13 + 0.55 * c + Math.random() * 0.12;
    const base = 95 - 40 * c + Math.random() * 50;
    const out = ac.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.55 * vol, t + 0.015);
    out.gain.setValueAtTime(0.5 * vol, t + dur * 0.7);
    out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500 + Math.random() * 700; lp.Q.value = 4 + Math.random() * 6;
    lp.connect(out); out.connect(this.master);
    // "bourdon" principal
    const osc = ac.createOscillator();
    osc.type = Math.random() < 0.5 ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * (0.6 + Math.random() * 0.5), t + dur);
    // trémolo pour le côté "flap-flap"
    const lfo = ac.createOscillator();
    lfo.frequency.value = 18 + Math.random() * 30;
    const lfoG = ac.createGain(); lfoG.gain.value = base * 0.45;
    lfo.connect(lfoG); lfoG.connect(osc.frequency);
    const am = ac.createGain(); am.gain.value = 0.7;
    const amLfo = ac.createOscillator(); amLfo.frequency.value = 12 + Math.random() * 25;
    const amG = ac.createGain(); amG.gain.value = 0.3;
    amLfo.connect(amG); amG.connect(am.gain);
    osc.connect(am); am.connect(lp);
    // souffle
    const n = ac.createBufferSource(); n.buffer = this.noise;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 250 + Math.random() * 300; bp.Q.value = 1;
    const ng = ac.createGain(); ng.gain.value = 0.25 + 0.3 * c;
    n.connect(bp); bp.connect(ng); ng.connect(lp);
    for (const s of [osc, lfo, amLfo, n]) { s.start(t); s.stop(t + dur + 0.05); }
  }

  tone(type, f0, f1, dur, vol = 0.25, delay = 0) {
    if (!this.ok()) return;
    const ac = this.ctx, t = ac.currentTime + delay;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseHit(dur, f, vol = 0.4) {
    if (!this.ok()) return;
    const ac = this.ctx, t = ac.currentTime;
    const n = ac.createBufferSource(); n.buffer = this.noise;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(lp); lp.connect(g); g.connect(this.master); n.start(t); n.stop(t + dur);
  }

  fire() { this.noiseHit(0.6, 1800, 0.5); this.tone('sawtooth', 220, 60, 0.5, 0.2); }
  dry() { this.tone('sine', 700, 250, 0.18, 0.12); }
  bean() { this.tone('sine', 300, 900, 0.15, 0.25); this.tone('sine', 500, 1300, 0.12, 0.15, 0.08); }
  melon() { [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.2, i * 0.07)); }
  die() { this.tone('square', 400, 60, 0.4, 0.15); this.noiseHit(0.3, 900, 0.3); }
  checkpoint() { this.tone('triangle', 660, 660, 0.12, 0.2); this.tone('triangle', 990, 990, 0.2, 0.2, 0.12); }
  breakWall() { this.noiseHit(0.45, 500, 0.6); this.tone('sine', 120, 40, 0.4, 0.4); }
  door() { this.tone('sawtooth', 90, 60, 0.25, 0.12); }
  plate() { this.tone('square', 200, 300, 0.06, 0.1); }
  win() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.22, i * 0.13)); setTimeout(() => this.fart(1, 0.8), 900); }
  join() { this.tone('sine', 440, 880, 0.15, 0.15); }
}
