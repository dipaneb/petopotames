import { T } from './level.js?v=5';
import { LEVELS, LEVEL_NAMES, RIVER_START } from './levels.js?v=5';
import { RiverSim } from './river/sim.js?v=5';
import { RiverRenderer } from './river/render.js?v=5';
import { Sim, COLORS } from './sim.js?v=5';
import { Renderer, unpackHippo } from './render.js?v=5';
import { Controls } from './input.js?v=5';
import { Sfx } from './audio.js?v=5';
import { Host, Client, VERSION } from './net.js?v=5';

const $ = id => document.getElementById(id);
let level = LEVELS[0]();
const isRiver = () => level.kind === 'river';
const canvas = $('game');
const platRenderer = new Renderer(canvas, level);
const riverRenderer = new RiverRenderer(canvas, LEVELS[RIVER_START]());
let renderer = platRenderer;
const controls = new Controls($('touch'));
const sfx = new Sfx();
const DT = 1 / 60;
const SEND_EVERY = 2;      // état envoyé à 30 Hz
const INTERP_DELAY = 90;   // ms

// ---------- Monde vu par le client (tuiles cassées + portes)
class World {
  constructor() { this.gen = -1; this.grid = null; this.doors = [0, 0]; this.nBroken = 0; }
  apply(s) {
    if (s.g !== this.gen || s.x.length < this.nBroken) {
      this.gen = s.g; this.grid = level.tiles.map(r => r.split('')); this.nBroken = 0;
    }
    for (let i = this.nBroken; i < s.x.length; i++) {
      const idx = s.x[i];
      this.grid[Math.floor(idx / level.w)][idx % level.w] = '.';
    }
    this.nBroken = s.x.length;
    this.doors = s.d;
  }
  tile(x, y) { return (x < 0 || y < 0 || x >= level.w || y >= level.h) ? '#' : this.grid[y][x]; }
  doorOpen(ch) { return !!this.doors[ch === 'A' ? 0 : 1]; }
}

// ---------- État global
const G = {
  role: null,          // 'solo' | 'host' | 'client'
  phase: 'home',       // 'home' | 'lobby' | 'game'
  myId: 'host',
  roster: [],          // [{id, name, color}]
  sim: null, net: null,
  snaps: [],           // client : tampon d'instantanés
  current: null,       // instantané affiché
  world: new World(),
  acc: 0, last: performance.now(),
  paused: false,
  sendCount: 0, lastInSent: 0,
  pendingEv: [],
  winShown: false,
};

// ---------- Utilitaires UI
function show(id) {
  for (const s of ['home', 'lobby', 'menu', 'win']) $(s).classList.toggle('hidden', s !== id);
}
let toastT;
function toast(msg, ms = 2500) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}
function myName() {
  const n = $('name').value.trim() || 'Hippo';
  localStorage.setItem('ptp-name', n);
  return n;
}
function freeColor() {
  for (let c = 0; c < 4; c++) if (!G.roster.some(p => p.color === c)) return c;
  return -1;
}
function shareUrl(code) {
  const u = new URL(location.href);
  u.searchParams.set('room', code);
  return u.toString();
}
function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function renderLobby() {
  $('lobby-players').innerHTML = G.roster.map(p =>
    `<li><span class="dot" style="background:${COLORS[p.color]}"></span>${esc(p.name)}${p.id === G.myId ? ' (toi)' : ''}${p.id === 'host' ? ' 👑' : ''}</li>`).join('');
  const n = G.roster.length;
  $('lobby-status').textContent = G.role === 'host'
    ? `${n}/4 hippo${n > 1 ? 's' : ''}. Envoie le code à tes potes, puis lance !`
    : `${n}/4 hippos. En attente que l'hôte lance la partie…`;
}

// ---------- Accueil
$('name').value = localStorage.getItem('ptp-name') || '';
$('level-pick').innerHTML =
  `<optgroup label="🏞️ La Descente (course sur bouées)">${LEVEL_NAMES.slice(RIVER_START).map((n, i) => `<option value="${i + RIVER_START}">${n}</option>`).join('')}</optgroup>` +
  `<optgroup label="🧗 L'Aventure (plateformes coop)">${LEVEL_NAMES.slice(0, RIVER_START).map((n, i) => `<option value="${i}">${n}</option>`).join('')}</optgroup>`;
$('level-pick').value = localStorage.getItem('ptp-level') || String(RIVER_START);
$('level-pick').onchange = () => localStorage.setItem('ptp-level', $('level-pick').value);
const qs = new URLSearchParams(location.search);
if (qs.get('room')) { $('code').value = qs.get('room').toUpperCase().slice(0, 4); }

$('btn-solo').onclick = () => { sfx.unlock(); startSolo(); };
$('btn-host').onclick = () => { sfx.unlock(); startHost(); };
$('btn-join').onclick = () => { sfx.unlock(); startJoin(); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });
$('code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

function startSolo() {
  G.role = 'solo'; G.myId = 'host';
  G.roster = [{ id: 'host', name: myName(), color: 0 }];
  document.body.classList.remove('client');
  beginGame();
}

function startHost() {
  if (typeof Peer === 'undefined') { $('home-err').textContent = 'PeerJS non chargé.'; return; }
  G.role = 'host'; G.myId = 'host';
  G.roster = [{ id: 'host', name: myName(), color: 0 }];
  document.body.classList.remove('client');
  $('lobby-code').textContent = '····';
  $('btn-start').classList.remove('hidden');
  $('btn-start').disabled = true;
  $('btn-share').classList.remove('hidden');
  G.phase = 'lobby'; show('lobby'); renderLobby();
  $('lobby-status').textContent = 'Création de la partie…';
  G.net = new Host({
    onOpen: code => {
      G.code = code;
      $('lobby-code').textContent = code;
      $('hud-code').textContent = 'Code : ' + code;
      $('btn-start').disabled = false;
      renderLobby();
    },
    onJoin: (id, name) => {
      if (!G.net || G.role !== 'host') return false;
      const color = freeColor();
      if (color < 0) return false;
      G.roster.push({ id, name, color });
      G.net.send(id, { t: 'welcome', v: VERSION, id, roster: G.roster, phase: G.phase, code: G.code });
      G.net.broadcast({ t: 'roster', roster: G.roster });
      if (G.phase === 'game' && G.sim) G.sim.addPlayer(id, name);
      toast(`${name} a rejoint la partie !`);
      sfx.join();
      renderLobby();
      return true;
    },
    onLeave: id => {
      if (!G.net || G.role !== 'host') return;
      const p = G.roster.find(p => p.id === id);
      G.roster = G.roster.filter(p => p.id !== id);
      if (G.sim) G.sim.removePlayer(id);
      G.net.broadcast({ t: 'roster', roster: G.roster });
      if (p) toast(`${p.name} est parti.`);
      renderLobby();
    },
    onMsg: (id, msg) => {
      if (!G.sim) return;
      if (msg.t === 'in') G.sim.setInput(id, msg);
      else if (msg.t === 'respawn') G.sim.respawn(id);
    },
    onError: err => {
      console.error(err);
      toast('Erreur réseau : ' + (err.type || err.message), 4000);
      if (G.phase === 'lobby' && !G.code) { $('lobby-status').textContent = 'Impossible de créer la partie (' + (err.type || 'erreur') + ').'; }
    },
  });
}

$('btn-start').onclick = () => {
  if (G.role !== 'host') return;
  G.net.broadcast({ t: 'start' });
  beginGame();
};
$('btn-share').onclick = async () => {
  const url = shareUrl(G.code || '');
  const text = `Viens péter avec moi sur Pétopotames ! Code : ${G.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Pétopotames', text, url });
    else { await navigator.clipboard.writeText(url); toast('Lien copié !'); }
  } catch (e) {
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e2) { prompt('Copie ce lien :', url); }
  }
};
$('btn-leave').onclick = () => leave();

function startJoin() {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) { $('home-err').textContent = 'Le code fait 4 lettres.'; return; }
  if (typeof Peer === 'undefined') { $('home-err').textContent = 'PeerJS non chargé.'; return; }
  $('home-err').textContent = 'Connexion…';
  G.role = 'client';
  document.body.classList.add('client');
  G.net = new Client(code, myName(), {
    onOpen: msg => {
      $('home-err').textContent = '';
      G.myId = msg.id; G.roster = msg.roster; G.code = msg.code;
      $('lobby-code').textContent = msg.code;
      $('hud-code').textContent = 'Code : ' + msg.code;
      $('btn-start').classList.add('hidden');
      if (msg.phase === 'game') beginGame();
      else { G.phase = 'lobby'; show('lobby'); renderLobby(); }
    },
    onMsg: msg => {
      if (msg.t === 'roster') { G.roster = msg.roster; renderLobby(); }
      else if (msg.t === 'start') beginGame();
      else if (msg.t === 's') onState(msg);
    },
    onClose: reason => {
      if (G.phase === 'home') $('home-err').textContent = reason;
      leave(reason);
    },
  });
}

// ---------- Partie
function hasNext(idx) { return idx + 1 < LEVELS.length && (idx + 1 < RIVER_START) === (idx < RIVER_START); }

function loadLevel(idx) {
  G.levelIdx = idx;
  level = LEVELS[idx]();
  renderer = isRiver() ? riverRenderer : platRenderer;
  renderer.setLevel(level);
  G.world = new World();
  G.snaps = []; G.current = null;
  G.winShown = false;
  if (G.phase === 'game') show(null);
  if (G.role !== 'client') {
    G.sim = isRiver() ? new RiverSim(level) : new Sim(level);
    for (const p of G.roster) G.sim.addPlayer(p.id, p.name);
    G.current = G.sim.snapshot();
    if (!isRiver()) G.world.apply(G.current);
  }
  $('w-next').classList.toggle('hidden', !hasNext(idx));
  toast(isRiver() ? '🏞️ ' + LEVEL_NAMES[idx] : 'Niveau ' + LEVEL_NAMES[idx], 2500);
}

function beginGame() {
  G.phase = 'game';
  G.paused = false; G.winShown = false;
  G.snaps = []; G.current = null; G.world = new World();
  show(null);
  $('hud').classList.remove('hidden');
  $('hud-code').classList.toggle('hidden', G.role === 'solo');
  controls.enabled = true;
  if (G.role !== 'client') loadLevel(+$('level-pick').value || 0);
  if (controls.touchMode) {
    requestFullscreen();
    checkOrientation();
  }
  keepAwake();
  renderer.cam.init = false;
}

function onState(msg) {
  const s = msg.s;
  if ((s.lv || 0) !== level.index) loadLevel(s.lv || 0);
  G.snaps.push({ t: performance.now(), s });
  if (G.snaps.length > 30) G.snaps.shift();
  if (!isRiver()) G.world.apply(s);
  for (const e of msg.ev || []) playEvent(e);
}

function playEvent(e) {
  renderer.onEvent(e, G.roster);
  const me = G.current && G.current.h.find(h => h[0] === G.myId);
  let vol = 1;
  if (me && e.x !== undefined) {
    const d = Math.hypot(me[1] - e.x, me[2] - e.y);
    vol = Math.max(0.15, 1 - d / 1400);
  }
  switch (e.t) {
    case 'fart': sfx.fart(e.c, e.id === G.myId ? 1 : vol * 0.8); break;
    case 'dry': if (e.id === G.myId) sfx.dry(); break;
    case 'bean': sfx.bean(); break;
    case 'melon': sfx.melon(); break;
    case 'die': sfx.die(); break;
    case 'cp': sfx.checkpoint(); break;
    case 'break': sfx.breakWall(); break;
    case 'fire': sfx.fire(); break;
    case 'geyser': sfx.breakWall(); break;
    case 'boost': sfx.bean(); break;
    case 'chili': sfx.melon(); sfx.fire(); break;
    case 'croc': sfx.die(); break;
    case 'boing': case 'bonk': sfx.plate(); break;
    case 'splash': case 'fall': sfx.noiseHit(0.25, 1500, 0.25); break;
    case 'beep': sfx.tone('square', 440, 440, 0.15, 0.15); break;
    case 'go': sfx.tone('square', 880, 880, 0.3, 0.2); break;
    case 'finish': sfx.checkpoint(); break;
    case 'door': sfx.door(); break;
    case 'plate': sfx.plate(); break;
    case 'win': sfx.win(); break;
  }
}

// Instantané interpolé côté client
function interpolated() {
  const S = G.snaps;
  if (!S.length) return null;
  const rt = performance.now() - INTERP_DELAY;
  let i = S.length - 1;
  while (i > 0 && S[i - 1].t > rt) i--;
  if (i === 0) return S[0].s;
  const a = S[i - 1], b = S[i];
  if (rt >= b.t) return b.s;
  const k = (rt - a.t) / Math.max(1, b.t - a.t);
  const out = { ...b.s };
  out.h = b.s.h.map(hb => {
    const ha = a.s.h.find(x => x[0] === hb[0]);
    if (!ha || (ha[8] & 1) !== (hb[8] & 1) || Math.abs(ha[1] - hb[1]) > 200) return hb;
    const r = hb.slice();
    r[1] = ha[1] + (hb[1] - ha[1]) * k; r[2] = ha[2] + (hb[2] - ha[2]) * k;
    return r;
  });
  if (b.s.br && a.s.br) out.br = b.s.br.map((bb, j) => { const ba = a.s.br[j]; return ba ? [ba[0] + (bb[0] - ba[0]) * k, ba[1] + (bb[1] - ba[1]) * k] : bb; });
  if (b.s.c) out.c = b.s.c.map((cb, j) => {
    const ca = a.s.c[j];
    return ca ? [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k] : cb;
  });
  return out;
}

function sendInput(now) {
  if (G.role === 'client') {
    if (controls.changed && now - G.lastInSent > 30 || now - G.lastInSent > 250) {
      G.net.send({ t: 'in', ...controls.state() });
      controls.changed = false; G.lastInSent = now;
    }
  } else if (G.sim) {
    G.sim.setInput(G.myId, controls.state());
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - G.last) / 1000);
  G.last = now;
  if (G.phase !== 'game') return;
  controls.pollGamepad();
  sendInput(now);

  if (G.role !== 'client' && G.sim) {
    G.acc += dt;
    let steps = 0;
    while (G.acc >= DT && steps < 6) {
      G.sim.step(DT);
      G.acc -= DT; steps++;
      const ev = G.sim.events.splice(0);
      for (const e of ev) playEvent(e);
      if (G.role === 'host') {
        G.pendingEv.push(...ev);
        if (++G.sendCount % SEND_EVERY === 0) {
          G.net.broadcast({ t: 's', s: G.sim.snapshot(), ev: G.pendingEv });
          G.pendingEv = [];
        }
      }
    }
    if (steps >= 6) G.acc = 0;
    G.current = G.sim.snapshot();
    if (!isRiver()) G.world.apply(G.current);
  } else if (G.role === 'client') {
    const s = interpolated();
    if (s) G.current = s;
  }

  const s = G.current;
  if (!s) {
    const ctx = renderer.ctx;
    ctx.setTransform(renderer.dpr, 0, 0, renderer.dpr, 0, 0);
    ctx.fillStyle = '#7fd3ff'; ctx.fillRect(0, 0, renderer.w, renderer.h);
    return;
  }
  const res = renderer.draw(s, G.world, G.myId, G.roster, dt);
  const ctx = renderer.ctx;
  controls.drawOverlay(ctx, renderer.w, renderer.h, res && res.me);
  $('hud-melons').textContent = `🍈 ${s.m.filter(Boolean).length}/${s.m.length}`;
  $('hud-time').textContent = '⏱ ' + fmtTime(s.w ? s.w.time : s.tm);

  if (s.w && !G.winShown) showWin(s.w);
  if (!s.w && G.winShown) { G.winShown = false; show(null); }
}
requestAnimationFrame(frame);

function showWin(w) {
  G.winShown = true;
  if (w.kind === 'race') return showRace(w);
  $('win-title').textContent = '🎉 Tout le monde est dans la boue !';
  $('win-summary').textContent = `Temps : ${fmtTime(w.time)} — Melons dorés : ${w.melons}/${w.total}`;
  const rows = w.stats.map(st => {
    const p = G.roster.find(p => p.id === st.id);
    const col = p ? COLORS[p.color] : '#ccc';
    return `<tr><td><span class="dot" style="display:inline-block;vertical-align:middle;background:${col}"></span> ${esc(st.name)}</td><td>${st.farts}</td><td>${st.deaths}</td><td>${st.melons}</td></tr>`;
  }).join('');
  $('win-table').innerHTML = `<tr><th>Hippo</th><th>💨 Prouts</th><th>💀 Chutes</th><th>🍈</th></tr>${rows}`;
  const champ = [...w.stats].sort((a, b) => b.farts - a.farts)[0];
  $('win-champ').textContent = champ ? `🏆 Champion du prout : ${champ.name} (${champ.farts} prouts)` : '';
  show('win');
}

function showRace(w) {
  const medal = ['', '🥇', '🥈', '🥉', '4e'];
  $('win-title').textContent = `🏁 ${w.stats[0] ? w.stats[0].name : ''} gagne la course !`;
  $('win-summary').textContent = `Melons dorés ramassés : ${w.melons}/${w.total}`;
  const rows = w.stats.map(st => {
    const p = G.roster.find(p => p.id === st.id);
    const col = p ? COLORS[p.color] : '#ccc';
    return `<tr><td>${medal[st.place] || st.place}</td><td><span class="dot" style="display:inline-block;vertical-align:middle;background:${col}"></span> ${esc(st.name)}</td><td>${st.time !== null ? fmtTime(st.time) : '—'}</td><td>${st.farts}</td><td>${st.bites}</td><td>${st.bumps}</td></tr>`;
  }).join('');
  $('win-table').innerHTML = `<tr><th></th><th>Hippo</th><th>⏱</th><th>💨</th><th>🐊</th><th>💥</th></tr>${rows}`;
  const champ = [...w.stats].sort((a, b) => b.farts - a.farts)[0];
  const croc = [...w.stats].sort((a, b) => b.bites - a.bites)[0];
  $('win-champ').innerHTML = (champ ? `🏆 Champion du prout : ${esc(champ.name)} (${champ.farts})` : '') +
    (croc && croc.bites ? `<br>🐊 Croquettes préférées : ${esc(croc.name)} (${croc.bites} morsure${croc.bites > 1 ? "s" : ""})` : '');
  show('win');
}

// ---------- Menu
$('btn-menu').onclick = () => { show('menu'); };
$('m-resume').onclick = () => show(null);
$('m-respawn').onclick = () => {
  if (G.role === 'client') G.net.send({ t: 'respawn' });
  else G.sim && G.sim.respawn(G.myId);
  show(null);
};
$('m-restart').onclick = () => restart();
$('w-again').onclick = () => restart();
$('w-next').onclick = () => nextLevel();
$('m-full').onclick = () => { requestFullscreen(); show(null); };
$('m-quit').onclick = () => leave();
$('w-quit').onclick = () => leave();
$('btn-sound').onclick = () => {
  sfx.unlock();
  $('btn-sound').textContent = sfx.toggleMute() ? '🔇' : '🔊';
};
$('btn-sound').textContent = sfx.muted ? '🔇' : '🔊';

function nextLevel() {
  if (G.role === 'client' || !G.sim || !hasNext(G.levelIdx)) return;
  loadLevel(G.levelIdx + 1);
  show(null);
}

function restart() {
  if (G.role === 'client' || !G.sim) return;
  G.sim.reset();
  G.winShown = false;
  show(null);
  renderer.cam.init = false;
}

function leave(reason) {
  if (G.net) {
    if (G.role === 'host') G.net.close(); else G.net.close();
  }
  G.net = null; G.sim = null; G.phase = 'home'; G.role = null; G.current = null;
  controls.enabled = false;
  $('hud').classList.add('hidden');
  $('rotate').classList.add('hidden');
  show('home');
  if (reason) { $('home-err').textContent = reason; toast(reason, 4000); }
}

// ---------- Mobile : plein écran, orientation, écran allumé
function requestFullscreen() {
  const el = document.documentElement;
  const f = el.requestFullscreen || el.webkitRequestFullscreen;
  if (f && !document.fullscreenElement) {
    try {
      const p = f.call(el);
      if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    } catch (e) { /* */ }
  }
}
function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  $('rotate').classList.toggle('hidden', !(G.phase === 'game' && controls.touchMode && portrait));
}
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.phase === 'game') keepAwake(); });
window.addEventListener('resize', () => { platRenderer.resize(); riverRenderer.resize(); checkOrientation(); });
window.addEventListener('orientationchange', () => setTimeout(() => { platRenderer.resize(); riverRenderer.resize(); checkOrientation(); }, 200));
document.addEventListener('touchstart', () => sfx.unlock(), { passive: true });
document.addEventListener('keydown', e => {
  sfx.unlock();
  if (e.code === 'Escape' && G.phase === 'game') show($('menu').classList.contains('hidden') ? 'menu' : null);
});

// Pour les tests automatisés
window.__ptp = { G, get level() { return level; }, T, loadLevel };
