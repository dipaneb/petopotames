// Sons synthétisés (Web Audio) + sons de prout personnalisés (enregistrés ou importés).
export const FART_STYLES = [
  { id: 'classic', name: 'Classique 💨' },
  { id: 'deep', name: 'Gros grave 🐘' },
  { id: 'squeak', name: 'Couinement 🐭' },
  { id: 'wet', name: 'Mouillé 💦' },
  { id: 'trumpet', name: 'Trompette 🎺' },
  { id: 'machine', name: 'Mitraillette 🔫' },
  { id: 'duck', name: 'Canard 🦆' },
  { id: 'random', name: 'Surprise 🎲' },
  { id: 'custom', name: 'Mon son 🎙️' },
];
const SYNTHS = ['classic', 'deep', 'squeak', 'wet', 'trumpet', 'machine', 'duck'];
export const SAMPLE_RATE = 16000;
export const SAMPLE_MAX = 2.5;    // secondes

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('ptp-mute') === '1';
    this.volume = +(localStorage.getItem('ptp-vol') ?? 0.7);
    this.buffers = new Map();     // code μ-law (base64) -> AudioBuffer décodé
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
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
  setVolume(v) {
    this.volume = v;
    localStorage.setItem('ptp-vol', String(v));
    if (this.master) this.master.gain.value = v;
  }
  ok() { return this.ctx && !this.muted && this.ctx.state === 'running'; }

  // voice : {style, sample (base64 μ-law)}
  fart(c, vol = 1, voice) {
    if (!this.ok()) return;
    let style = voice && voice.style || 'classic';
    if (style === 'custom') {
      const buf = voice.sample && this.sampleBuffer(voice.sample);
      if (buf) return this.playSample(buf, c, vol);
      style = 'classic';
    }
    if (style === 'random' || !SYNTHS.includes(style)) style = SYNTHS[(Math.random() * SYNTHS.length) | 0];
    if (style === 'machine') {
      const n = 3 + Math.round(c * 5);
      for (let i = 0; i < n; i++) this.synth('classic', 0.05, vol * (0.7 + 0.3 * Math.random()), i * (0.07 + Math.random() * 0.03));
      return;
    }
    if (style === 'duck') {
      const n = c > 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) this.synth('duck', c, vol, i * 0.22);
      return;
    }
    this.synth(style, c, vol, 0);
  }

  synth(style, c, vol, delay) {
    const ac = this.ctx, t = ac.currentTime + delay;
    const P = {
      classic: { base: 95 - 40 * c + Math.random() * 50, dur: 0.13 + 0.55 * c, lp: 500 + Math.random() * 700, q: 4 + Math.random() * 6, noise: 0.25 + 0.3 * c, wave: Math.random() < 0.5 ? 'sawtooth' : 'square', trem: 18 + Math.random() * 30, am: 12 + Math.random() * 25 },
      deep: { base: 45 - 12 * c + Math.random() * 15, dur: 0.3 + 0.8 * c, lp: 260 + Math.random() * 200, q: 6, noise: 0.35, wave: 'sawtooth', trem: 9 + Math.random() * 8, am: 8 + Math.random() * 8 },
      squeak: { base: 420 + Math.random() * 250 - 120 * c, dur: 0.12 + 0.35 * c, lp: 3000, q: 8, noise: 0.08, wave: 'triangle', trem: 35 + Math.random() * 25, am: 30 + Math.random() * 20 },
      wet: { base: 70 + Math.random() * 40, dur: 0.2 + 0.5 * c, lp: 700 + Math.random() * 500, q: 2, noise: 0.9, wave: 'square', trem: 40 + Math.random() * 40, am: 30 + Math.random() * 30 },
      trumpet: { base: 160 + Math.random() * 60, dur: 0.25 + 0.6 * c, lp: 1600, q: 12, noise: 0.05, wave: 'sawtooth', trem: 6, am: 5 },
      duck: { base: 520 + Math.random() * 80, dur: 0.16, lp: 1200, q: 10, noise: 0.1, wave: 'square', trem: 4, am: 3 },
    }[style] || null;
    if (!P) return;
    const dur = P.dur + Math.random() * 0.1;
    const out = ac.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.55 * vol, t + 0.015);
    out.gain.setValueAtTime(0.5 * vol, t + dur * 0.7);
    out.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const lp = ac.createBiquadFilter();
    lp.type = style === 'trumpet' || style === 'duck' ? 'bandpass' : 'lowpass';
    lp.frequency.value = P.lp; lp.Q.value = P.q;
    lp.connect(out); out.connect(this.master);
    const osc = ac.createOscillator();
    osc.type = P.wave;
    osc.frequency.setValueAtTime(P.base, t);
    if (style === 'trumpet') { osc.frequency.linearRampToValueAtTime(P.base * 1.25, t + dur * 0.3); osc.frequency.linearRampToValueAtTime(P.base * 0.8, t + dur); }
    else if (style === 'duck') osc.frequency.exponentialRampToValueAtTime(P.base * 0.55, t + dur);
    else osc.frequency.linearRampToValueAtTime(P.base * (0.6 + Math.random() * 0.5), t + dur);
    const lfo = ac.createOscillator(); lfo.frequency.value = P.trem;
    const lfoG = ac.createGain(); lfoG.gain.value = P.base * (style === 'trumpet' ? 0.04 : 0.45);
    lfo.connect(lfoG); lfoG.connect(osc.frequency);
    const am = ac.createGain(); am.gain.value = 0.7;
    const amLfo = ac.createOscillator(); amLfo.frequency.value = P.am;
    const amG = ac.createGain(); amG.gain.value = style === 'wet' ? 0.6 : 0.3;
    amLfo.connect(amG); amG.connect(am.gain);
    osc.connect(am); am.connect(lp);
    const n = ac.createBufferSource(); n.buffer = this.noise;
    n.loopStart = Math.random() * 0.5;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (style === 'wet' ? 500 : 250) + Math.random() * 300; bp.Q.value = 1;
    const ng = ac.createGain(); ng.gain.value = P.noise;
    n.connect(bp); bp.connect(ng); ng.connect(style === 'wet' ? am : lp);
    for (const s of [osc, lfo, amLfo, n]) { s.start(t); s.stop(t + dur + 0.05); }
  }

  // ---------- Sons personnalisés
  sampleBuffer(code) {
    if (!this.ctx || !code) return null;
    let b = this.buffers.get(code);
    if (!b) {
      const pcm = decodeMulaw(code);
      if (!pcm.length) return null;
      b = this.ctx.createBuffer(1, pcm.length, SAMPLE_RATE);
      b.getChannelData(0).set(pcm);
      if (this.buffers.size > 12) this.buffers.clear();
      this.buffers.set(code, b);
    }
    return b;
  }
  playSample(buf, c, vol) {
    const ac = this.ctx, t = ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = buf;
    // gros prout = plus grave et plus long, petit prout = plus aigu et coupé court
    src.playbackRate.value = (1.2 - 0.35 * c) * (0.95 + Math.random() * 0.1);
    const g = ac.createGain();
    const len = Math.min(buf.duration / src.playbackRate.value, 0.35 + 2.2 * c);
    g.gain.setValueAtTime(0.9 * vol, t);
    g.gain.setValueAtTime(0.9 * vol, t + Math.max(0.01, len - 0.06));
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    src.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + len + 0.02);
  }

  // Transforme n'importe quel AudioBuffer en petit son mono 16 kHz, recadré et normalisé
  async prepare(buffer) {
    const len = Math.max(1, Math.ceil(buffer.duration * SAMPLE_RATE));
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(1, len, SAMPLE_RATE);
    const src = off.createBufferSource(); src.buffer = buffer; src.connect(off.destination); src.start();
    const out = await off.startRendering();
    let d = out.getChannelData(0);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    if (peak < 0.01) throw new Error('Son trop faible (rien entendu)');
    const th = peak * 0.08;
    let a = 0, b = d.length - 1;
    while (a < b && Math.abs(d[a]) < th) a++;
    while (b > a && Math.abs(d[b]) < th) b--;
    a = Math.max(0, a - 400);
    b = Math.min(d.length, b + 800, a + SAMPLE_MAX * SAMPLE_RATE);
    d = d.slice(a, b);
    const k = 0.95 / peak;
    const fade = Math.min(400, d.length >> 2);
    for (let i = 0; i < d.length; i++) {
      d[i] *= k;
      if (i < 40) d[i] *= i / 40;
      if (i > d.length - fade) d[i] *= (d.length - i) / fade;
    }
    return encodeMulaw(d);
  }
  async importFile(file) {
    this.unlock();
    const data = await file.arrayBuffer();
    const buf = await new Promise((ok, ko) => {
      const p = this.ctx.decodeAudioData(data, ok, ko);
      if (p && p.then) p.then(ok, ko);
    });
    return this.prepare(buf);
  }
  // Enregistre au micro pendant `secs` secondes (onTick(reste) appelé pendant l'enregistrement)
  async record(secs = 2.5, onTick) {
    this.unlock();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const ac = this.ctx;
    const src = ac.createMediaStreamSource(stream);
    const proc = ac.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    proc.onaudioprocess = e => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    const mute = ac.createGain(); mute.gain.value = 0;
    src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
    const t0 = performance.now();
    await new Promise(r => {
      const iv = setInterval(() => {
        const left = secs - (performance.now() - t0) / 1000;
        onTick && onTick(Math.max(0, left));
        if (left <= 0) { clearInterval(iv); r(); }
      }, 100);
    });
    proc.disconnect(); src.disconnect(); mute.disconnect();
    stream.getTracks().forEach(t => t.stop());
    const n = chunks.reduce((a, c) => a + c.length, 0);
    const buf = ac.createBuffer(1, Math.max(1, n), ac.sampleRate);
    let o = 0;
    for (const c of chunks) { buf.getChannelData(0).set(c, o); o += c.length; }
    return this.prepare(buf);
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
  spring() { this.tone('sine', 200, 900, 0.18, 0.25); }
  win(voice) { [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.22, i * 0.13)); setTimeout(() => this.fart(1, 0.8, voice), 900); }
  join() { this.tone('sine', 440, 880, 0.15, 0.15); }
  boom() { this.noiseHit(0.9, 400, 0.8); this.tone('sine', 110, 30, 0.8, 0.5); }
  roar() { this.tone('sawtooth', 160, 70, 1.1, 0.3); this.tone('sawtooth', 120, 55, 1.1, 0.25, 0.05); this.noiseHit(0.8, 700, 0.3); }
  inflate() { this.tone('sine', 200, 520, 1.4, 0.12); }
  potion(k) { if (k === 'mini') this.tone('sine', 400, 1600, 0.35, 0.2); else if (k === 'mega') this.tone('square', 300, 70, 0.5, 0.15); else this.tone('triangle', 300, 600, 0.3, 0.18); }
  gold() { [784, 988, 1175, 1568].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.22, 0.2, i * 0.06)); }
  bubble() { this.tone('sine', 300, 900, 0.08, 0.12); }
  whoosh() { this.noiseHit(0.7, 1200, 0.2); }
}

// ---------- Compression μ-law 8 bits (un son de 2,5 s ≈ 53 Ko en base64)
function encodeMulaw(f32) {
  const bytes = new Uint8Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const x = Math.max(-1, Math.min(1, f32[i]));
    const y = Math.sign(x) * Math.log1p(255 * Math.abs(x)) / Math.log1p(255);
    bytes[i] = Math.round((y + 1) * 127.5);
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function decodeMulaw(b64) {
  let s;
  try { s = atob(b64); } catch (e) { return new Float32Array(0); }
  const out = new Float32Array(Math.min(s.length, SAMPLE_RATE * SAMPLE_MAX + 10));
  for (let i = 0; i < out.length; i++) {
    const y = s.charCodeAt(i) / 127.5 - 1;
    out[i] = Math.sign(y) * (Math.pow(256, Math.abs(y)) - 1) / 255;
  }
  return out;
}
