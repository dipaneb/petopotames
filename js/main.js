import { T } from './level.js?v=12';
import { LEVELS, LEVEL_NAMES, RIVER_START } from './levels.js?v=12';
import { RiverSim } from './river/sim.js?v=12';
import { RiverRenderer } from './river/render.js?v=12';
import { Sim, MOD_IDS } from './sim.js?v=12';
import { Renderer, unpackHippo } from './render.js?v=12';
import { COLORS, COLOR_NAMES, HATS } from './skins.js?v=12';
import { Controls } from './input.js?v=12';
import { Sfx, FART_STYLES } from './audio.js?v=12';
import { Host, Client, VERSION, netReady } from './net.js?v=12';
import { Tips } from './tips.js?v=12';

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
const TICK_MS = 1000 / 60;
const SEND_EVERY = 2;      // état envoyé à 30 Hz
const INTERP_DELAY = 85;   // ms de retard volontaire pour lisser les autres joueurs
const BACKUP_EVERY = 30;   // sauvegarde complète envoyée au successeur toutes les 0,5 s
const HOST_TIMEOUT = 5000; // sans nouvelles de l'hôte pendant 5 s → un autre reprend

// ---------- Préférences du joueur (stockées sur l'appareil)
const prefs = Object.assign({ color: 0, hat: 'none', snd: 'classic', zoom: 1, lefty: false, full: true },
  JSON.parse(localStorage.getItem('ptp-prefs') || '{}'));
prefs.sample = localStorage.getItem('ptp-sample') || '';
function savePrefs() {
  const { sample, ...rest } = prefs;
  localStorage.setItem('ptp-prefs', JSON.stringify(rest));
  try { localStorage.setItem('ptp-sample', sample || ''); } catch (e) { toast('Son trop gros pour être gardé sur cet appareil'); }
}
function applyPrefs() {
  platRenderer.zoomMul = riverRenderer.zoomMul = prefs.zoom;
  controls.lefty = !!prefs.lefty;
}
applyPrefs();
// Modificateurs de partie (choisis par l'hôte, pour L'Aventure)
const MODS = [
  { id: 'moon', name: '🌙 Gravité lune', desc: 'Tout le monde tombe tout doucement' },
  { id: 'mini', name: '🐭 Tous mini', desc: 'Petits et légers : vous passez les grilles' },
  { id: 'mega', name: '🐘 Tous méga', desc: 'Gros et lourds : comptent double sur les boutons' },
  { id: 'infgas', name: '♾️ Gaz infini', desc: 'La jauge ne se vide jamais' },
  { id: 'ice', name: '🧊 Tout glisse', desc: 'Tout le sol devient de la glace' },
  { id: 'rope', name: '🔗 Attachés', desc: 'Une corde relie les hippos' },
  { id: 'wind', name: '🌬️ Vent', desc: 'Un vent qui change de sens souffle partout' },
  { id: 'chaos', name: '🎲 Chaos', desc: 'Toutes les 9 s, un effet surprise au hasard' },
];
function cleanMods(m) {
  const o = {};
  for (const k of MOD_IDS) if (m && m[k]) o[k] = true;
  if (o.mini && o.mega) delete o.mega;
  return o;
}
function renderMods() {
  const ro = G.role === 'client';
  const html = MODS.map(m => `<button data-m="${m.id}" title="${m.desc}" class="${G.mods[m.id] ? 'sel' : ''}">${m.name}</button>`).join('');
  for (const id of ['lobby-mods', 'm-mods']) {
    const el = $(id);
    el.innerHTML = html;
    el.classList.toggle('ro', ro);
    el.classList.toggle('none', ro && !Object.keys(G.mods).length);
  }
}
function toggleMod(id, live) {
  if (G.role === 'client') return;
  const m = { ...G.mods, [id]: !G.mods[id] };
  if (id === 'mini' && m.mini) m.mega = false;
  if (id === 'mega' && m.mega) m.mini = false;
  G.mods = cleanMods(m);
  localStorage.setItem('ptp-mods', JSON.stringify(G.mods));
  renderMods();
  broadcastRoster();
  if (live && G.sim && !isRiver()) {
    G.sim.mods = { ...G.mods };
    G.sim.reset();
    G.winShown = false;
    toast('🎲 Modificateurs appliqués : on recommence le niveau !');
  }
}
$('lobby-mods').onclick = e => { const b = e.target.closest('button'); if (b) toggleMod(b.dataset.m, false); };
$('m-mods').onclick = e => { const b = e.target.closest('button'); if (b) toggleMod(b.dataset.m, true); };
const validHat = h => HATS.some(x => x.id === h) ? h : 'none';
const validSnd = s => FART_STYLES.some(x => x.id === s) ? s : 'classic';
function publicPrefs() { return { name: myName(), color: prefs.color, hat: prefs.hat, snd: prefs.snd }; }

// ---------- Monde vu par le client (tuiles cassées + portes)
class World {
  constructor() { this.gen = -1; this.grid = null; this.doors = []; this.nBroken = 0; this.doorIdx = {}; }
  apply(s) {
    if (s.g !== this.gen || s.x.length < this.nBroken || !this.grid) {
      this.gen = s.g; this.grid = level.tiles.map(r => r.split('')); this.nBroken = 0;
      this.doorIdx = {};
      [...new Set(level.plates.map(p => p.door))].forEach((d, i) => { this.doorIdx[d] = i; });
    }
    for (let i = this.nBroken; i < s.x.length; i++) {
      const idx = s.x[i];
      this.grid[Math.floor(idx / level.w)][idx % level.w] = '.';
    }
    this.nBroken = s.x.length;
    this.doors = s.d;
    this.gone = new Set((s.cr || []).filter(c => !c[1]).map(c => c[0]));   // blocs effondrés
  }
  tile(x, y) {
    if (x < 0 || y < 0 || x >= level.w || y >= level.h) return '#';
    const ch = this.grid[y][x];
    return ch === 'Q' && this.gone && this.gone.has(y * level.w + x) ? '.' : ch;
  }
  doorOpen(ch) { return !!this.doors[this.doorIdx[ch]]; }
}

// ---------- État global
const G = {
  role: null,          // 'solo' | 'host' | 'client'
  phase: 'home',       // 'home' | 'lobby' | 'game'
  myId: 'host', hostId: 'host',
  roster: [],          // [{id, name, color, hat, snd}]
  samples: {},         // id -> son perso (base64)
  pick: 0,             // niveau choisi pour le lancement
  mods: {},            // modificateurs de partie
  sim: null, net: null,
  snaps: [],           // client : tampon d'instantanés
  clockOff: null,      // client : décalage entre l'horloge locale et les ticks de l'hôte
  current: null,       // instantané affiché
  world: new World(),
  acc: 0, last: performance.now(),
  sendCount: 0, lastInSent: 0, lastMsgAt: 0,
  pendingEv: [],
  winShown: false,
  backup: null, migrating: false, rejoinWait: null,
  ownFartAt: 0, lastFr: 0,
};

// ---------- Utilitaires UI
const SCREENS = ['home', 'lobby', 'menu', 'win', 'settings', 'howto'];
let ui = 'home';
function show(id) {
  ui = id;
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  const playing = G.phase === 'game' && id === null;
  if (!playing && controls.enabled) controls.reset();
  controls.enabled = playing;
  $('tip').classList.toggle('away', !playing);
  $('menu-paused').classList.toggle('hidden', G.role !== 'solo');
}
// ---------- Bulles d'aide (1re rencontre d'une mécanique)
const tips = new Tips((id, text) => {
  const el = $('tip');
  if (id) { el.textContent = text; el.dataset.id = id; }
  el.classList.toggle('show', !!id);
}, {
  get: () => JSON.parse(localStorage.getItem('ptp-tips') || '[]'),
  set: v => localStorage.setItem('ptp-tips', JSON.stringify(v)),
});
$('tip').onclick = () => tips.skip();
let tipLevel = null;
let toastT;
function toast(msg, ms = 2500) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}
function setWait(msg) { $('wait').textContent = msg || ''; $('wait').classList.toggle('hidden', !msg); }
function myName() {
  const n = $('name').value.trim() || 'Hippo';
  localStorage.setItem('ptp-name', n);
  return n;
}
// L'adresse de la page suit toujours la partie en cours (?room=CODE), et l'oublie quand on la quitte
function setRoomUrl(code) {
  try {
    const u = new URL(location.href);
    if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
    u.searchParams.delete('maj');
    if (u.href !== location.href) history.replaceState(null, '', u.href);
  } catch (e) { /* */ }
}
// Recharge la page en contournant le cache (nouvelle version du jeu), en gardant le code de la partie
function reloadFresh(code) {
  const u = new URL(location.href);
  if (code) u.searchParams.set('room', code);
  u.searchParams.set('maj', Date.now().toString(36));
  location.replace(u.href);
}
function shareUrl(code) {
  const u = new URL(location.href);
  for (const k of [...u.searchParams.keys()]) if (!/^peer/.test(k)) u.searchParams.delete(k);
  u.searchParams.set('room', code);
  return u.toString();
}
function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const nameOf = id => { const p = G.roster.find(p => p.id === id); return p ? p.name : '?'; };
const colOf = p => COLORS[p.color] || COLORS[0];
function voiceOf(id) {
  const p = G.roster.find(p => p.id === id);
  return { style: p ? p.snd : 'classic', sample: G.samples[id] };
}

function levelOptions() {
  return `<optgroup label="🏞️ La Descente (course sur bouées)">${LEVEL_NAMES.slice(RIVER_START).map((n, i) => `<option value="${i + RIVER_START}">${n}</option>`).join('')}</optgroup>` +
    `<optgroup label="🧗 L'Aventure (plateformes coop)">${LEVEL_NAMES.slice(0, RIVER_START).map((n, i) => `<option value="${i}">${n}</option>`).join('')}</optgroup>`;
}
const levelLabel = i => (i >= RIVER_START ? '🏞️ La Descente — ' : '🧗 L\'Aventure — ') + (LEVEL_NAMES[i] || '?');

function renderLobby() {
  $('lobby-players').innerHTML = G.roster.map(p => {
    const hat = HATS.find(h => h.id === p.hat);
    const snd = FART_STYLES.find(s => s.id === p.snd);
    return `<li><span class="dot" style="background:${colOf(p)}"></span>${esc(p.name)}${p.id === G.myId ? ' (toi)' : ''}${p.id === G.hostId ? ' 👑' : ''}` +
      `<span class="hat">${hat && hat.id !== 'none' ? esc(hat.name) + ' · ' : ''}${snd ? snd.name.split(' ').pop() : ''}</span></li>`;
  }).join('');
  const n = G.roster.length;
  $('lobby-status').textContent = G.role === 'host'
    ? (G.code ? `${n}/4 hippo${n > 1 ? 's' : ''}. Envoie le code à tes potes, puis lance !` : 'Création de la partie…')
    : `${n}/4 hippos. En attente que l'hôte lance la partie…`;
  $('lobby-level').value = String(G.pick);
  $('lobby-level-name').textContent = 'Niveau : ' + levelLabel(G.pick);
  $('btn-start').disabled = G.role === 'host' && !G.code;
  renderMods();
}

// ---------- Accueil
$('name').value = localStorage.getItem('ptp-name') || '';
$('level-pick').innerHTML = levelOptions();
$('lobby-level').innerHTML = levelOptions();
$('m-level').innerHTML = levelOptions();
const savedPick = localStorage.getItem('ptp-pick2');
$('level-pick').value = savedPick !== null && LEVELS[+savedPick] ? savedPick : String(RIVER_START);
$('level-pick').onchange = () => localStorage.setItem('ptp-pick2', $('level-pick').value);
$('name').addEventListener('change', () => { myName(); sendPrefs(); });
const qs = new URLSearchParams(location.search);
if (qs.get('room')) { $('code').value = qs.get('room').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); }
if (qs.get('maj')) {
  $('home-err').textContent = qs.get('room') ? '✅ Jeu mis à jour ! Clique sur « Rejoindre ».' : '✅ Jeu mis à jour !';
  setRoomUrl(qs.get('room') || null);
}
// Une version plus récente est en ligne alors que cette page vient du cache ? On recharge tout de suite.
if (!qs.get('peerhost') && typeof fetch !== 'undefined') {
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(j => {
    if (+j.v > VERSION && G.phase === 'home' && !qs.get('maj')) reloadFresh(qs.get('room'));
  }).catch(() => { /* hors ligne */ });
}

$('btn-solo').onclick = () => { sfx.unlock(); autoFullscreen(); startSolo(); };
$('btn-host').onclick = () => { sfx.unlock(); autoFullscreen(); startHost(); };
$('btn-join').onclick = () => { sfx.unlock(); autoFullscreen(); startJoin(); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });
$('code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });

function me() { return { id: G.myId, ...publicPrefs(), color: COLORS[prefs.color] ? prefs.color : 0 }; }

function savedMods() { try { return cleanMods(JSON.parse(localStorage.getItem('ptp-mods') || '{}')); } catch (e) { return {}; } }
function startSolo() {
  G.role = 'solo'; G.myId = 'host'; G.hostId = 'host'; G.mods = savedMods();
  G.roster = [me()];
  G.samples = { host: prefs.sample };
  G.pick = +$('level-pick').value || 0;
  document.body.classList.remove('client');
  beginGame();
}

// ---------- Hôte
function pickColor(want, id) {
  const taken = c => G.roster.some(p => p.id !== id && p.color === c);
  if (COLORS[want] !== undefined && !taken(want)) return want;
  for (let c = 0; c < COLORS.length; c++) if (!taken(c)) return c;
  return 0;
}
function welcome(id) {
  G.net.send(id, { t: 'welcome', v: VERSION, id, roster: G.roster, phase: G.phase, code: G.code, host: G.myId, pick: G.pick, mods: G.mods });
  for (const [sid, d] of Object.entries(G.samples)) if (d && sid !== id) G.net.send(id, { t: 'sample', id: sid, d });
}
function broadcastRoster() {
  if (G.role === 'host' && G.net) G.net.broadcast({ t: 'roster', roster: G.roster, host: G.myId, pick: G.pick, mods: G.mods });
  if (G.phase === 'lobby') renderLobby();
}
function dropPlayer(id, quiet) {
  const p = G.roster.find(p => p.id === id);
  if (!p) return;
  G.roster = G.roster.filter(p => p.id !== id);
  delete G.samples[id];
  if (G.sim) G.sim.removePlayer(id);
  if (G.rejoinWait) G.rejoinWait.delete(id);
  broadcastRoster();
  if (!quiet) toast(`${p.name} est parti.`);
}
function hostHandlers() {
  return {
    onOpen: code => {
      G.code = code;
      setRoomUrl(code);
      $('lobby-code').textContent = code;
      $('hud-code').textContent = 'Code : ' + code;
      renderLobby();
    },
    onJoin: (id, msg) => {
      if (!G.net || G.role !== 'host') return 'Cette partie n\'existe plus.';
      const name = String(msg.name || 'Hippo').slice(0, 14);
      let p = G.roster.find(p => p.id === id);
      const fresh = !p;
      if (fresh) {
        if (G.roster.length >= 4) return 'La partie est pleine (4 hippos max).';
        p = { id };
        G.roster.push(p);
      }
      Object.assign(p, { name, color: pickColor(+msg.color || 0, id), hat: validHat(msg.hat), snd: validSnd(msg.snd) });
      if (G.rejoinWait) G.rejoinWait.delete(id);
      welcome(id);
      broadcastRoster();
      if (G.phase === 'game' && G.sim) G.sim.addPlayer(id, name);
      if (fresh) { toast(`${name} a rejoint la partie !`); sfx.join(); }
      return true;
    },
    onLeave: id => {
      if (!G.net || G.role !== 'host') return;
      dropPlayer(id);
    },
    onMsg: (id, msg) => {
      if (msg.t === 'in') { if (G.sim) G.sim.setInput(id, msg); }
      else if (msg.t === 'respawn') { if (G.sim) G.sim.respawn(id); }
      else if (msg.t === 'prefs') {
        const p = G.roster.find(p => p.id === id);
        if (!p) return;
        Object.assign(p, { name: String(msg.name || p.name).slice(0, 14), color: pickColor(+msg.color || 0, id), hat: validHat(msg.hat), snd: validSnd(msg.snd) });
        if (G.sim) { const h = G.sim.hippos.find(h => h.id === id); if (h) h.name = p.name; }
        broadcastRoster();
      } else if (msg.t === 'sample') {
        const d = typeof msg.d === 'string' && msg.d.length < 90000 ? msg.d : '';
        G.samples[id] = d;
        G.net.broadcast({ t: 'sample', id, d }, id);
      } else if (msg.t === 'leave') G.net.kick(id);
      else if (msg.t === 'moved') onMovedAway(msg.to);
    },
    // Inscription du code auprès du serveur perdue / retrouvée (les joueurs présents continuent de jouer)
    onSignal: ok => {
      if (G.role !== 'host') return;
      if (ok) toast('✅ Connexion au serveur retrouvée : on peut de nouveau rejoindre ta partie.', 3500);
      else toast('⚠️ Connexion au serveur perdue : personne ne peut rejoindre pour l\'instant… reconnexion en cours.', 5000);
    },
    // Quelqu'un a trouvé la partie mais n'arrive pas à s'y connecter
    onBlocked: () => toast('⚠️ Un joueur essaie de te rejoindre mais vos réseaux bloquent la connexion directe (voir « Comment jouer »).', 6000),
    onVersion: v => {
      if (v > VERSION) toast('⚠️ Un joueur a une version plus récente du jeu : recharge la page puis recrée la partie.', 6000);
      else toast('⚠️ Un joueur a une ancienne version du jeu : il doit recharger sa page.', 5000);
    },
    onError: err => {
      console.error(err);
      if (G.phase === 'lobby' && !G.code) {
        $('lobby-status').textContent = 'Impossible de créer la partie (' + (err.type || 'erreur') + ').';
        toast('Erreur réseau : ' + (err.type || err.message), 4000);
      }
    },
  };
}

async function startHost() {
  if (typeof Peer === 'undefined') { $('home-err').textContent = 'PeerJS non chargé.'; return; }
  if (G.phase !== 'home') return;
  await netReady;
  G.role = 'host'; G.myId = 'host'; G.hostId = 'host'; G.code = null; G.mods = savedMods();
  G.roster = [me()];
  G.samples = { host: prefs.sample };
  G.pick = +$('level-pick').value || 0;
  document.body.classList.remove('client');
  $('lobby-code').textContent = '····';
  G.phase = 'lobby'; show('lobby'); renderLobby();
  G.net = new Host(hostHandlers());
}

$('btn-start').onclick = () => {
  if (G.role !== 'host' || !G.code) return;
  G.net.broadcast({ t: 'start' });
  beginGame();
};
$('lobby-level').onchange = () => {
  G.pick = +$('lobby-level').value;
  localStorage.setItem('ptp-pick2', String(G.pick));
  $('level-pick').value = String(G.pick);
  broadcastRoster();
};
$('btn-share').onclick = async () => {
  const url = shareUrl(G.code || '');
  const text = `Viens péter avec moi sur Pétopotames ! Code : ${G.code}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Pétopotames', text, url });
    else { await navigator.clipboard.writeText(url); toast('Lien copié !'); }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e2) { prompt('Copie ce lien :', url); }
  }
};
$('btn-leave').onclick = () => leave();

// ---------- Client
function clientHandlers() {
  return {
    hello: () => publicPrefs(),
    onOpen: msg => {
      $('home-err').textContent = '';
      const wasPlaying = G.phase === 'game';
      G.myId = msg.id; G.roster = msg.roster; G.code = msg.code; G.hostId = msg.host; G.pick = msg.pick || 0; G.mods = cleanMods(msg.mods);
      G.migrating = false; G.lastMsgAt = performance.now();
      setWait(null);
      setRoomUrl(msg.code);
      $('lobby-code').textContent = msg.code || '····';
      $('hud-code').textContent = 'Code : ' + (msg.code || '');
      if (prefs.snd === 'custom' && prefs.sample) G.net.send({ t: 'sample', d: prefs.sample });
      if (msg.phase === 'game') { if (!wasPlaying) beginGame(); }
      else { G.phase = 'lobby'; show('lobby'); renderLobby(); }
    },
    onMsg: msg => {
      G.lastMsgAt = performance.now();
      if (msg.t === 'roster') { G.roster = msg.roster; G.hostId = msg.host || G.hostId; G.pick = msg.pick ?? G.pick; G.mods = cleanMods(msg.mods); renderMods(); if (G.phase === 'lobby') renderLobby(); }
      else if (msg.t === 'start') beginGame();
      else if (msg.t === 's') onState(msg);
      else if (msg.t === 'sample') G.samples[msg.id] = msg.d;
      else if (msg.t === 'bk') G.backup = msg;
    },
    onClose: (reason, info = {}) => {
      if (info.old && G.phase === 'home') {   // c'est MA version qui est dépassée : on se met à jour tout seul
        $('home-err').textContent = '🔄 Nouvelle version du jeu : mise à jour…';
        G.net = null; G.role = null;
        setTimeout(() => reloadFresh($('code').value), 1200);
        return;
      }
      if (G.phase === 'home') $('home-err').textContent = reason;
      leave(reason);
    },
    onHostLost: why => onHostLost(why),
  };
}

async function startJoin() {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) { $('home-err').textContent = 'Le code fait 4 lettres.'; return; }
  if (typeof Peer === 'undefined') { $('home-err').textContent = 'PeerJS non chargé.'; return; }
  if (G.net) return;   // déjà en train de rejoindre
  $('home-err').textContent = 'Connexion…';
  await netReady;
  if (G.net) return;
  G.role = 'client'; G.samples = {};
  document.body.classList.add('client');
  G.net = new Client(code, clientHandlers());
}

// ---------- Migration d'hôte : si l'hôte disparaît, le plus ancien des autres joueurs reprend
function onHostLost(why) {
  if (G.role !== 'client' || G.migrating) return;
  G.migrating = true;
  const old = G.hostId, oldName = nameOf(old);
  const cands = G.roster.filter(p => p.id !== old).map(p => p.id);
  G.roster = G.roster.filter(p => p.id !== old);
  delete G.samples[old];
  toast(`${oldName} (l'hôte) ${why === 'bye' ? 'est parti' : 'ne répond plus'}…`, 3500);
  const tryCand = i => {
    if (!G.net || G.role !== 'client') return;
    if (i >= cands.length) return leave("L'hôte a quitté la partie.");
    const c = cands[i];
    if (c === G.myId) return becomeHost(old);
    setWait(`🔄 ${nameOf(c)} reprend la partie…`);
    G.net.migrateTo(c, () => {
      G.roster = G.roster.filter(p => p.id !== c);
      tryCand(i + 1);
    });
  };
  tryCand(0);
}

function becomeHost(oldHost) {
  const peer = G.net.retire();
  G.role = 'host'; G.hostId = G.myId; G.migrating = false;
  renderMods();
  document.body.classList.remove('client');
  G.net = new Host(hostHandlers(), { peer, code: G.code });
  G.samples[G.myId] = prefs.sample;
  // Les autres ont quelques secondes pour se reconnecter
  G.rejoinWait = new Set(G.roster.filter(p => p.id !== G.myId).map(p => p.id));
  setTimeout(() => { if (G.role === 'host' && G.rejoinWait) { for (const id of [...G.rejoinWait]) dropPlayer(id); G.rejoinWait = null; } }, 12000);
  if (G.phase === 'game') {
    const Cls = isRiver() ? RiverSim : Sim;
    const bk = G.backup && G.backup.lv === level.index ? G.backup : null;
    G.sim = bk ? Cls.load(level, bk.d) : new Cls(level, G.mods);
    G.sim.removePlayer(oldHost);
    for (const p of G.roster) G.sim.addPlayer(p.id, p.name);
    G.levelIdx = level.index;
    G.acc = 0; G.snaps = []; G.pendingEv = [];
    G.current = G.sim.snapshot();
    $('w-next').classList.toggle('hidden', !hasNext(level.index));
  } else renderLobby();
  setWait(null);
  if (ui === 'win' || ui === 'menu') show(ui);
  toast('👑 Tu reprends la partie : tu es le nouvel hôte !', 3500);
}

// L'ancien hôte apprend que les autres ont continué sans lui : il les rejoint
function onMovedAway(to) {
  if (G.role !== 'host' || G.movedTo) return;
  G.movedTo = to;
  setTimeout(() => {
    const keepPhase = G.phase;
    try { G.net.close(); } catch (e) { /* */ }
    G.movedTo = null;
    G.sim = null; G.role = 'client'; G.samples = {}; G.snaps = []; G.clockOff = null;
    document.body.classList.add('client');
    toast('La partie a continué sans toi : reconnexion…', 3000);
    setWait('🔄 Reconnexion à la partie…');
    G.net = new Client(to, clientHandlers(), { direct: true });
    if (keepPhase !== 'game') { G.phase = 'home'; show('home'); }
  }, 800);
}

// ---------- Partie
function hasNext(idx) { return idx + 1 < LEVELS.length && (idx + 1 < RIVER_START) === (idx < RIVER_START); }

function loadLevel(idx) {
  G.levelIdx = idx;
  level = LEVELS[idx]();
  renderer = isRiver() ? riverRenderer : platRenderer;
  renderer.setLevel(level);
  G.world = new World();
  G.snaps = []; G.current = null; G.clockOff = null;
  G.winShown = false; G.backup = null;
  if (G.phase === 'game') show(null);
  if (G.role !== 'client') {
    G.sim = isRiver() ? new RiverSim(level) : new Sim(level, G.mods);
    for (const p of G.roster) G.sim.addPlayer(p.id, p.name);
    G.current = G.sim.snapshot();
    if (!isRiver()) G.world.apply(G.current);
    if (G.role === 'host') { G.pick = idx; broadcastRoster(); }
  }
  tipLevel = level;
  $('w-next').classList.toggle('hidden', !hasNext(idx));
  $('m-level').value = String(idx);
  toast(levelLabel(idx), 2500);
}

function beginGame() {
  G.phase = 'game';
  G.winShown = false;
  G.snaps = []; G.current = null; G.world = new World(); G.clockOff = null;
  G.lastMsgAt = performance.now(); G.lastFr = controls.fr;
  show(null);
  $('hud').classList.remove('hidden');
  $('hud-code').classList.toggle('hidden', G.role === 'solo');
  if (G.role !== 'client') loadLevel(G.pick);
  tipLevel = level;
  if (controls.touchMode) checkOrientation();
  keepAwake();
  renderer.cam.init = false;
}

function onState(msg) {
  const s = msg.s;
  if ((s.lv || 0) !== level.index) loadLevel(s.lv || 0);
  const last = G.snaps[G.snaps.length - 1];
  // Nouveau niveau, redémarrage ou nouvel hôte : on repart de zéro
  if (last && (s.g !== last.s.g || s.k <= last.s.k)) { G.snaps = []; G.clockOff = null; }
  const now = performance.now();
  const off = now - s.k * TICK_MS;
  if (G.clockOff === null || off < G.clockOff) G.clockOff = off;
  else G.clockOff += (off - G.clockOff) * 0.02;   // suit doucement si l'hôte ralentit
  G.snaps.push({ k: s.k, s });
  if (G.snaps.length > 40) G.snaps.shift();
  if (!isRiver()) G.world.apply(s);
  for (const e of msg.ev || []) playEvent(e);
}

function playEvent(e) {
  renderer.onEvent(e, G.roster);
  const meH = G.current && G.current.h.find(h => h[0] === G.myId);
  if (meH && !isRiver()) tips.onEvent(e, G.myId, unpackHippo(meH), false);
  else tips.onEvent(e, G.myId, null, isRiver());
  let vol = 1;
  if (meH && e.x !== undefined) {
    const d = Math.hypot(meH[1] - e.x, meH[2] - e.y);
    vol = Math.max(0.15, 1 - d / 1400);
  }
  switch (e.t) {
    case 'fart':
      // mon propre prout a déjà été joué au moment où j'ai lâché le bouton
      if (e.id === G.myId && G.role === 'client' && performance.now() - G.ownFartAt < 800) { G.ownFartAt = 0; break; }
      sfx.fart(e.c, e.id === G.myId ? 1 : vol * 0.8, voiceOf(e.id)); break;
    case 'dry': if (e.id === G.myId) sfx.dry(); break;
    case 'bean': sfx.bean(); break;
    case 'melon': sfx.melon(); break;
    case 'die': sfx.die(); break;
    case 'cp': sfx.checkpoint(); break;
    case 'break': sfx.breakWall(); break;
    case 'fire': sfx.fire(); break;
    case 'spring': sfx.spring(); break;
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
    case 'win': sfx.win(voiceOf(G.myId)); break;
    case 'boom': sfx.boom(); break;
    case 'pop': sfx.boom(); break;
    case 'roar': sfx.roar(); break;
    case 'inflate': if (e.id === G.myId) sfx.inflate(); break;
    case 'potion': sfx.potion(e.k); break;
    case 'gold': sfx.gold(); break;
    case 'windturn': sfx.whoosh(); break;
    case 'chaos': sfx.potion('n'); break;
    case 'goldback': sfx.bubble(); break;
    case 'stomp': sfx.spring(); break;
    case 'stun': sfx.bubble(); break;
    case 'ring': sfx.gold(); break;
    case 'crack': sfx.noiseHit(0.12, 2500, 0.12); break;
    case 'cannon': sfx.noiseHit(0.3, 300, 0.3); break;
    case 'blink': sfx.tone('square', e.ph ? 520 : 390, e.ph ? 520 : 390, 0.08, 0.08); break;
  }
}

// Instantané affiché côté client : les autres sont interpolés (léger retard pour lisser),
// mon hippo est pris dans le dernier état reçu et prolongé selon sa vitesse (plus réactif).
function interpolated(now) {
  const S = G.snaps;
  if (!S.length) return null;
  const nowK = (now - G.clockOff) / TICK_MS;
  const rk = nowK - INTERP_DELAY / TICK_MS;
  let i = S.length - 1;
  while (i > 0 && S[i - 1].k > rk) i--;
  let out;
  if (i === 0 || rk >= S[i].k) out = { ...S[i].s };
  else {
    const a = S[i - 1], b = S[i];
    const k = (rk - a.k) / Math.max(1, b.k - a.k);
    const lerp2 = (pa, pb) => pa ? [pa[0] + (pb[0] - pa[0]) * k, pa[1] + (pb[1] - pa[1]) * k, ...pb.slice(2)] : pb;
    out = { ...b.s };
    out.h = b.s.h.map(hb => {
      const ha = a.s.h.find(x => x[0] === hb[0]);
      if (!ha || (ha[8] & 1) !== (hb[8] & 1) || Math.abs(ha[1] - hb[1]) > 200 || Math.abs(ha[2] - hb[2]) > 200) return hb;
      const r = hb.slice();
      r[1] = ha[1] + (hb[1] - ha[1]) * k; r[2] = ha[2] + (hb[2] - ha[2]) * k;
      return r;
    });
    if (b.s.br && a.s.br) out.br = b.s.br.map((bb, j) => lerp2(a.s.br[j], bb));
    if (b.s.c && a.s.c) out.c = b.s.c.map((cb, j) => lerp2(a.s.c[j], cb));
    if (b.s.mv && a.s.mv) out.mv = b.s.mv.map((mb, j) => lerp2(a.s.mv[j], mb));
  }
  // Mon hippo : dernier état connu + prédiction courte
  const last = S[S.length - 1];
  const mine = last.s.h.find(h => h[0] === G.myId);
  if (mine) {
    const r = mine.slice();
    if (!(r[8] & 1)) {
      const ahead = Math.max(0, Math.min(4, nowK - last.k)) / 60;
      r[1] += r[3] * ahead; r[2] += r[4] * ahead;
    }
    out.h = out.h.map(h => h[0] === G.myId ? r : h);
    if (!out.h.some(h => h[0] === G.myId)) out.h = [...out.h, r];
  }
  return out;
}

// Ma visée s'affiche tout de suite, sans attendre l'aller-retour réseau
function echoAim(s) {
  const mag = Math.hypot(controls.ax, controls.ay);
  return { ...s, h: s.h.map(h => {
    if (h[0] !== G.myId) return h;
    const r = h.slice();
    const la = controls.lastAim, lm = Math.hypot(la.x, la.y);
    if (mag > 0.3) { r[9] = Math.round(controls.ax / mag * 100); r[10] = Math.round(controls.ay / mag * 100); }
    else if ((r[8] & 4) && performance.now() - la.t < 150) { r[9] = Math.round(la.x / lm * 100); r[10] = Math.round(la.y / lm * 100); }
    else if (!isRiver()) { r[9] = 0; r[10] = (r[8] & 16) ? 100 : -100; }
    return r;
  }) };
}

function sendInput(now) {
  if (G.role === 'client') {
    if (G.migrating) return;
    if ((controls.changed && now - G.lastInSent > 30) || now - G.lastInSent > 250) {
      G.net.send({ t: 'in', ...controls.state() });
      controls.changed = false; G.lastInSent = now;
    }
    // Son de mon prout joué tout de suite si je chargeais (l'hôte confirmera)
    if (controls.fr !== G.lastFr) {
      G.lastFr = controls.fr;
      const meH = G.current && G.current.h.find(h => h[0] === G.myId);
      if (meH && (meH[8] & 4)) { sfx.fart(meH[6] / 100, 1, voiceOf(G.myId)); G.ownFartAt = performance.now(); }
    }
  } else if (G.sim) {
    G.sim.setInput(G.myId, controls.state());
  }
}

const paused = () => G.role === 'solo' && ui !== null && ui !== 'win';

function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - G.last) / 1000;
  const dt = Math.min(0.1, rawDt);
  G.last = now;
  if (G.phase !== 'game') return;
  if (rawDt > 1) G.lastMsgAt = now;      // on sort de veille : on laisse le temps aux messages d'arriver
  controls.pollGamepad();
  sendInput(now);

  if (G.role !== 'client' && G.sim) {
    if (!paused()) G.acc += dt;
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
        if (G.sendCount % BACKUP_EVERY === 0) {
          const succ = G.roster.find(p => p.id !== G.myId);
          if (succ) G.net.send(succ.id, { t: 'bk', lv: level.index, d: G.sim.save() });
        }
      }
    }
    if (steps >= 6) G.acc = 0;
    G.current = G.sim.snapshot();
    if (!isRiver()) G.world.apply(G.current);
  } else if (G.role === 'client') {
    const s = interpolated(now);
    if (s) G.current = s;
    if (!G.migrating) {
      const silent = now - G.lastMsgAt;
      if (silent > HOST_TIMEOUT) { setWait(null); G.net.lost('timeout'); }
      else setWait(silent > 1500 ? '⏳ L\'hôte ne répond plus…' : null);
    }
  }

  const s = G.current;
  if (!s) {
    const ctx = renderer.ctx;
    ctx.setTransform(renderer.dpr, 0, 0, renderer.dpr, 0, 0);
    ctx.fillStyle = '#7fd3ff'; ctx.fillRect(0, 0, renderer.w, renderer.h);
    return;
  }
  const res = renderer.draw(echoAim(s), G.world, G.myId, G.roster, paused() ? 0 : dt);
  const ctx = renderer.ctx;
  controls.drawOverlay(ctx, renderer.w, renderer.h, res && res.me);
  if (tipLevel === level) { tipLevel = null; tips.onLevel(level); }
  if (!isRiver()) {
    const meH = s.h.find(h => h[0] === G.myId);
    if (meH) tips.watch(level, s, unpackHippo(meH));
  }
  tips.tick(ui === null && !s.w ? dt : 0);
  $('hud-melons').textContent = `🍈 ${s.m.filter(Boolean).length}/${s.m.length}`;
  $('hud-time').textContent = '⏱ ' + fmtTime(s.w ? s.w.time : s.tm);

  if (s.w && !G.winShown) showWin(s.w);
  if (!s.w && G.winShown) { G.winShown = false; if (ui === 'win') show(null); }
}
requestAnimationFrame(frame);

function showWin(w) {
  G.winShown = true;
  if (w.kind === 'race') showRace(w);
  else {
    $('win-title').textContent = '🎉 Tout le monde est dans la boue !';
    $('win-summary').textContent = `Temps : ${fmtTime(w.time)} — Melons dorés : ${w.melons}/${w.total}`;
    const rows = w.stats.map(st => {
      const p = G.roster.find(p => p.id === st.id);
      const col = p ? colOf(p) : '#ccc';
      return `<tr><td><span class="dot" style="display:inline-block;vertical-align:middle;background:${col}"></span> ${esc(st.name)}</td><td>${st.farts}</td><td>${st.deaths}</td><td>${st.melons}</td></tr>`;
    }).join('');
    $('win-table').innerHTML = `<tr><th>Hippo</th><th>💨 Prouts</th><th>💀 Chutes</th><th>🍈</th></tr>${rows}`;
    const champ = [...w.stats].sort((a, b) => b.farts - a.farts)[0];
    $('win-champ').textContent = champ ? `🏆 Champion du prout : ${champ.name} (${champ.farts} prouts)` : '';
  }
  if (ui !== 'settings') show('win');
}

function showRace(w) {
  const medal = ['', '🥇', '🥈', '🥉', '4e'];
  $('win-title').textContent = `🏁 ${w.stats[0] ? w.stats[0].name : ''} gagne la course !`;
  $('win-summary').textContent = `Melons dorés ramassés : ${w.melons}/${w.total}`;
  const rows = w.stats.map(st => {
    const p = G.roster.find(p => p.id === st.id);
    const col = p ? colOf(p) : '#ccc';
    return `<tr><td>${medal[st.place] || st.place}</td><td><span class="dot" style="display:inline-block;vertical-align:middle;background:${col}"></span> ${esc(st.name)}</td><td>${st.time !== null ? fmtTime(st.time) : '—'}</td><td>${st.farts}</td><td>${st.bites}</td><td>${st.bumps}</td></tr>`;
  }).join('');
  $('win-table').innerHTML = `<tr><th></th><th>Hippo</th><th>⏱</th><th>💨</th><th>🐊</th><th>💥</th></tr>${rows}`;
  const champ = [...w.stats].sort((a, b) => b.farts - a.farts)[0];
  const croc = [...w.stats].sort((a, b) => b.bites - a.bites)[0];
  $('win-champ').innerHTML = (champ ? `🏆 Champion du prout : ${esc(champ.name)} (${champ.farts})` : '') +
    (croc && croc.bites ? `<br>🐊 Croquettes préférées : ${esc(croc.name)} (${croc.bites} morsure${croc.bites > 1 ? "s" : ""})` : '');
}

// ---------- Menu
$('btn-menu').onclick = () => { $('m-level').value = String(level.index ?? 0); renderMods(); show('menu'); };
$('m-resume').onclick = () => show(G.winShown ? 'win' : null);
$('m-respawn').onclick = () => {
  if (G.role === 'client') G.net.send({ t: 'respawn' });
  else if (G.sim) G.sim.respawn(G.myId);
  show(null);
};
$('m-restart').onclick = () => restart();
$('m-go').onclick = () => { if (G.role !== 'client' && G.sim) { loadLevel(+$('m-level').value); show(null); } };
$('w-again').onclick = () => restart();
$('w-next').onclick = () => nextLevel();
$('w-menu').onclick = () => { $('m-level').value = String(level.index ?? 0); show('menu'); };
$('m-full').onclick = () => {
  if (!CAN_FS) { show(null); toast('📲 Sur iPhone : Partager ⬆️ puis « Sur l\'écran d\'accueil », et lance le jeu depuis l\'icône.', 7000); return; }
  if (isFullscreen()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); prefs.full = false; savePrefs(); }
  else { prefs.full = true; savePrefs(); goFullscreen(); }
  show(null);
};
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
  if (!isRiver()) G.sim.mods = { ...G.mods };
  G.sim.reset();
  G.winShown = false;
  show(null);
  renderer.cam.init = false;
}

function leave(reason) {
  if (G.net) { const n = G.net; G.net = null; n.close(); }
  G.sim = null; G.phase = 'home'; G.role = null; G.current = null; G.migrating = false; G.rejoinWait = null;
  G.backup = null; G.snaps = [];
  setWait(null);
  $('hud').classList.add('hidden');
  $('rotate').classList.add('hidden');
  show('home');
  setRoomUrl(null);
  $('home-err').textContent = reason || '';
  if (reason) toast(reason, 4000);
}

// ---------- Comment jouer
let howtoBack = 'home';
function openHowto() { howtoBack = ui; sfx.unlock(); show('howto'); $('howto').scrollTop = 0; }
$('btn-howto').onclick = openHowto;
$('btn-lobby-howto').onclick = openHowto;
$('m-howto').onclick = openHowto;
$('h-ok').onclick = () => show(howtoBack === 'howto' ? 'home' : howtoBack);
$('h-reset').onclick = () => { tips.reset(); toast('💬 Les bulles d\'aide vont réapparaître !'); };

// ---------- Personnalisation
let settingsBack = 'home';
function openSettings() {
  settingsBack = ui;
  renderSettings();
  show('settings');
}
$('btn-settings').onclick = () => { sfx.unlock(); openSettings(); };
$('btn-lobby-settings').onclick = () => { sfx.unlock(); openSettings(); };
$('m-settings').onclick = () => { sfx.unlock(); openSettings(); };
$('set-ok').onclick = () => { savePrefs(); applyPrefs(); sendPrefs(); drawPreview($('home-preview')); show(settingsBack === 'settings' ? 'home' : settingsBack); };

function takenColors() { return new Set(G.roster.filter(p => p.id !== G.myId).map(p => p.color)); }
function renderSettings() {
  const taken = G.phase === 'home' ? new Set() : takenColors();
  $('set-colors').innerHTML = COLORS.map((c, i) =>
    `<button data-c="${i}" class="${i === prefs.color ? 'sel' : ''} ${taken.has(i) ? 'taken' : ''}" style="background:${c}" aria-label="${COLOR_NAMES[i]}" title="${COLOR_NAMES[i]}${taken.has(i) ? ' (déjà prise)' : ''}"></button>`).join('');
  $('set-hats').innerHTML = HATS.map(h => `<button data-h="${h.id}" class="${h.id === prefs.hat ? 'sel' : ''}">${h.name}</button>`).join('');
  $('set-sounds').innerHTML = FART_STYLES.map(s => `<button data-s="${s.id}" class="${s.id === prefs.snd ? 'sel' : ''}">${s.name}</button>`).join('');
  $('set-custom').classList.toggle('hidden', prefs.snd !== 'custom');
  $('set-custom-status').textContent = prefs.sample ? `✅ Ton son est prêt (${(decodeLen(prefs.sample) / 16000).toFixed(1)} s). Touche « Mon son » pour l'écouter.` : 'Enregistre-toi (2,5 s max) ou importe un fichier son.';
  $('set-vol').value = String(sfx.volume);
  $('set-zoom').value = String(prefs.zoom);
  $('set-lefty').checked = !!prefs.lefty;
  $('set-full').checked = prefs.full !== false;
  drawPreview($('set-preview'));
}
const decodeLen = b64 => Math.floor(b64.length * 3 / 4);
$('set-colors').onclick = e => { const b = e.target.closest('button'); if (!b) return; prefs.color = +b.dataset.c; renderSettings(); };
$('set-hats').onclick = e => { const b = e.target.closest('button'); if (!b) return; prefs.hat = b.dataset.h; renderSettings(); };
$('set-sounds').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  prefs.snd = b.dataset.s; renderSettings();
  sfx.unlock();
  if (prefs.snd !== 'custom' || prefs.sample) sfx.fart(0.3 + Math.random() * 0.7, 1, { style: prefs.snd, sample: prefs.sample });
};
$('set-vol').oninput = () => { sfx.setVolume(+$('set-vol').value); };
$('set-vol').onchange = () => { sfx.unlock(); sfx.fart(0.5, 1, { style: prefs.snd, sample: prefs.sample }); };
$('set-zoom').oninput = () => { prefs.zoom = +$('set-zoom').value; };
$('set-lefty').onchange = () => { prefs.lefty = $('set-lefty').checked; };
$('set-full').onchange = () => { prefs.full = $('set-full').checked; if (prefs.full) goFullscreen(); };
$('set-rec').onclick = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('set-custom-status').textContent = '❌ Pas de micro accessible sur ce navigateur. Essaie « Importer ».'; return; }
  $('set-rec').disabled = true;
  try {
    const code = await sfx.record(2.5, left => { $('set-custom-status').textContent = `🔴 Enregistrement… ${left.toFixed(1)} s — fais ton plus beau prout !`; });
    prefs.sample = code; savePrefs();
    renderSettings();
    sfx.fart(0.5, 1, { style: 'custom', sample: code });
  } catch (e) {
    $('set-custom-status').textContent = '❌ ' + (e && e.name === 'NotAllowedError' ? 'Micro refusé. Autorise le micro, ou importe un fichier.' : (e.message || 'Échec de l\'enregistrement'));
  }
  $('set-rec').disabled = false;
};
$('set-file').onclick = () => $('set-file-input').click();
$('set-file-input').onchange = async () => {
  const f = $('set-file-input').files[0];
  $('set-file-input').value = '';
  if (!f) return;
  if (f.size > 15e6) { $('set-custom-status').textContent = '❌ Fichier trop gros (15 Mo max).'; return; }
  $('set-custom-status').textContent = '⏳ Préparation du son…';
  try {
    prefs.sample = await sfx.importFile(f); savePrefs();
    renderSettings();
    sfx.fart(0.5, 1, { style: 'custom', sample: prefs.sample });
  } catch (e) {
    $('set-custom-status').textContent = '❌ Impossible de lire ce fichier son (' + (e && e.message || 'format inconnu') + ').';
  }
};

// Envoie mes réglages aux autres (en partie)
function sendPrefs() {
  const pub = publicPrefs();
  if (G.role === 'client' && G.net) {
    G.net.send({ t: 'prefs', ...pub });
    if (pub.snd === 'custom' && prefs.sample) G.net.send({ t: 'sample', d: prefs.sample });
  } else if (G.role === 'host' || G.role === 'solo') {
    const p = G.roster.find(p => p.id === G.myId);
    if (p) Object.assign(p, pub, { color: pickColor(pub.color, G.myId) });
    if (G.sim) { const h = G.sim.hippos.find(h => h.id === G.myId); if (h) h.name = pub.name; }
    G.samples[G.myId] = prefs.sample;
    if (G.role === 'host' && G.net) G.net.broadcast({ t: 'sample', id: G.myId, d: prefs.snd === 'custom' ? prefs.sample : '' });
    broadcastRoster();
  }
}

// Aperçu animé de mon hippo
const preview = { r: new Renderer(document.createElement('canvas'), level), t: 0 };
function drawPreview(cv) {
  if (!cv || !cv.clientWidth) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#5fbf3f'; ctx.fillRect(0, h - 10, w, 10);
  const sc = Math.min(w / 80, h / 58);
  ctx.translate(w / 2, h - 10 - 18 * sc);
  ctx.scale(sc, sc);
  const r = preview.r;
  r.ctx = ctx; r.time = preview.t;
  const bob = Math.sin(preview.t * 3);
  r.drawHippo({ x: 0, y: 0, vx: 0, vy: 0, facing: 1, charging: false, charge: 0, grounded: true, squash: Math.max(0, bob) * 0.3, aimX: 0, aimY: -1 },
    COLORS[prefs.color] || COLORS[0], true, prefs.hat);
}
setInterval(() => {
  preview.t += 0.05;
  if (ui === 'settings') drawPreview($('set-preview'));
  else if (ui === 'home') drawPreview($('home-preview'));
}, 50);
drawPreview($('home-preview'));

// ---------- Plein écran, orientation, écran allumé
// Le navigateur n'accepte le plein écran qu'au moment d'un clic / d'un toucher : on le demande
// en cliquant Solo / Créer / Rejoindre, puis au premier toucher en jeu si on en était sorti.
// Sur iPhone, Safari ne le permet pas du tout : seul le jeu installé sur l'écran d'accueil
// s'affiche sans barre (manifest.webmanifest + apple-mobile-web-app-capable).
const STANDALONE = (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)) || navigator.standalone === true;
const CAN_FS = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const IS_IOS = /iPhone|iPod|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function goFullscreen() {
  if (!CAN_FS || isFullscreen() || STANDALONE) return;
  const el = document.documentElement;
  const f = el.requestFullscreen || el.webkitRequestFullscreen;
  try {
    const p = f.call(el, { navigationUI: 'hide' });
    if (p && p.then) p.then(() => {
      if (controls.touchMode && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
      // Ordinateur : Échap ouvre toujours le menu (le maintenir appuyé quitte le plein écran)
      if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(() => {});
    }).catch(() => {});
  } catch (e) { /* */ }
}
function autoFullscreen() { if (prefs.full !== false) goFullscreen(); }
// Téléphone / tablette : en jeu, un toucher remet le plein écran si le système l'a quitté
// (sur ordinateur, si on le quitte, c'est voulu : on ne le remet qu'au prochain Solo / Créer / Rejoindre)
document.addEventListener('pointerdown', e => {
  if (controls.touchMode && G.phase === 'game' && ui === null && !e.target.closest('button')) autoFullscreen();
}, { passive: true });
// iPhone dans Safari : on explique comment installer le jeu (c'est la seule façon d'avoir le plein écran)
if (IS_IOS && !CAN_FS && !STANDALONE && localStorage.getItem('ptp-install-hide') !== '1') $('install').classList.remove('hidden');
$('install-x').onclick = () => { $('install').classList.add('hidden'); localStorage.setItem('ptp-install-hide', '1'); };
if (STANDALONE) $('m-full').classList.add('hidden');
else if (!CAN_FS) $('m-full').textContent = '📲 Plein écran : installer le jeu';
if (!CAN_FS) $('set-full-row').classList.add('hidden');
function checkOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  $('rotate').classList.toggle('hidden', !(G.phase === 'game' && controls.touchMode && portrait));
}
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.phase === 'game') keepAwake(); });
const onResize = () => { platRenderer.resize(); riverRenderer.resize(); checkOrientation(); };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
document.addEventListener('touchstart', () => sfx.unlock(), { passive: true });
// Échap (ou Start sur la manette) : ouvre / referme le menu
function toggleMenu() {
  if (G.phase !== 'game') return;
  if (ui === null) $('btn-menu').click();
  else if (ui === 'menu') show(G.winShown ? 'win' : null);
  else if (ui === 'settings') $('set-ok').click();
  else if (ui === 'howto') $('h-ok').click();
}
controls.onMenu = toggleMenu;
document.addEventListener('keydown', e => {
  sfx.unlock();
  if (e.code === 'Escape') toggleMenu();
});

// Pour les tests automatisés
window.__ptp = { G, get level() { return level; }, T, loadLevel, prefs, sfx, tips, applyPrefs, controls };
