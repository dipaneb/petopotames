// Réseau pair-à-pair via PeerJS (WebRTC). L'hôte fait tourner la partie,
// les autres lui envoient leurs commandes et reçoivent l'état du jeu.
// Si l'hôte s'en va, un autre joueur reprend la partie (migration d'hôte) :
// il garde son propre identifiant PeerJS et les autres s'y reconnectent.
import { TURN_CREDENTIALS_URL, EXTRA_ICE } from './turn.js?v=11';

const PREFIX = 'petopotames-v1-';
export const VERSION = 11;   // à incrémenter à chaque mise à jour (avec les ?v= des imports et version.json)
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export function randomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += LETTERS[(Math.random() * LETTERS.length) | 0];
  return s;
}

// Message affiché quand les versions du jeu diffèrent : dit clairement QUI doit recharger.
export function versionMsg(mine, host) {
  if (host > mine) return 'Ta version du jeu est ancienne : recharge la page (tirer vers le bas ou fermer/rouvrir l\'onglet) puis rejoins à nouveau.';
  return `L'hôte a une ancienne version du jeu (v${host}, toi v${mine}) : c'est LUI qui doit recharger la page puis recréer la partie.`;
}

// Serveurs pour traverser les box/pare-feu. STUN : découvrir son adresse publique.
// TURN : relais quand la connexion directe entre deux appareils est impossible.
const BASE_ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478',
    'turn:eu-0.turn.peerjs.com:3478?transport=tcp', 'turn:us-0.turn.peerjs.com:3478?transport=tcp'],
  username: 'peerjs', credential: 'peerjsp' },
];
let extraIce = Array.isArray(EXTRA_ICE) ? EXTRA_ICE : [];
// Relais TURN configuré dans turn.js : on récupère ses identifiants au démarrage (3 s max)
const LOCAL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('peerhost');   // tests sur serveur local
export const netReady = !TURN_CREDENTIALS_URL || LOCAL || typeof fetch === 'undefined' ? Promise.resolve() : Promise.race([
  fetch(TURN_CREDENTIALS_URL).then(r => r.json()).then(list => { if (Array.isArray(list)) extraIce = [...extraIce, ...list]; }),
  new Promise(r => setTimeout(r, 3000)),
]).catch(e => console.warn('Relais TURN indisponible', e));

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const o = { debug: +(q.get('peerdebug') || 1), config: { iceServers: [...BASE_ICE, ...extraIce] } };
  if (q.get('peerhost')) {
    o.host = q.get('peerhost');
    o.port = +(q.get('peerport') || 9000);
    o.path = q.get('peerpath') || '/';
    o.secure = q.get('peersecure') === '1';
    o.config = { iceServers: [] };
  }
  // Tests : force le passage par un relais (sans relais configuré, la connexion échoue)
  if (q.get('peerrelay') === '1') o.config.iceTransportPolicy = 'relay';
  return o;
}

export class Host {
  // handlers : {onOpen(code), onJoin(id, msg) -> true | raison du refus, onLeave(id), onMsg(id, msg), onError(err)}
  // opts.peer : réutilise un Peer déjà ouvert (migration) ; opts.code : code de salle à reprendre
  constructor(handlers, opts = {}) {
    this.h = handlers;
    this.conns = new Map();      // id -> conn
    this.peers = [];
    this.tries = 0;
    if (opts.peer) {
      this.peer = opts.peer;
      this.code = opts.code;
      this.attach(opts.peer);
      if (opts.code) this.claim(opts.code, 0);
    } else this.start();
  }
  start() {
    this.code = randomCode();
    const peer = new Peer(PREFIX + this.code, peerOptions());
    this.peer = peer;
    peer.on('open', () => { if (!this.opened) { this.opened = true; this.room = peer; this.watch(); this.h.onOpen(this.code); } });
    peer.on('error', err => {
      // Code déjà pris à la CRÉATION : on en tire un autre. Une fois la partie ouverte, le code ne change
      // plus jamais (sinon les joueurs déjà là et ceux qui arrivent se retrouveraient dans deux parties).
      if (err.type === 'unavailable-id' && !this.opened && this.tries++ < 5) { peer.destroy(); this.peers = this.peers.filter(p => p !== peer); this.start(); return; }
      if (this.opened) return;   // coupure du serveur : la surveillance (watch) s'en occupe
      this.h.onError(err);
    });
    this.attach(peer);
  }
  // Surveille l'inscription du code auprès du serveur de mise en relation : sans elle, personne ne peut
  // rejoindre (les joueurs déjà connectés, eux, continuent de jouer). On se réinscrit tant qu'il le faut.
  watch() {
    clearInterval(this.watchT);
    let downSince = 0, warned = false;
    this.watchT = setInterval(() => {
      if (this.closed) return clearInterval(this.watchT);
      const p = this.room;
      const up = p && p.open && !p.disconnected && !p.destroyed;
      if (up) {
        if (warned && this.h.onSignal) this.h.onSignal(true);
        downSince = 0; warned = false; return;
      }
      downSince = downSince || Date.now();
      if (!warned && Date.now() - downSince > 5000) { warned = true; if (this.h.onSignal) this.h.onSignal(false); }
      if (!p || p.destroyed) { if (!this.claiming && this.code) this.claim(this.code, 0); }
      else if (p.disconnected) try { p.reconnect(); } catch (e) { /* */ }
    }, 3000);
  }
  // Après une migration : récupère le code de la salle dès que l'ancien hôte l'a libéré
  // (et aussi pour se réinscrire si le serveur a oublié notre code). On réessaie sans limite :
  // tant que le code n'est pas récupéré, personne ne peut rejoindre avec.
  claim(code, n) {
    if (this.closed) return;
    this.claiming = true;
    if (!this.watchT) this.watch();
    const peer = new Peer(PREFIX + code, { ...peerOptions(), debug: 0 });   // « ID pris » est normal ici
    let done = false;
    const again = () => {
      if (done) return; done = true;
      try { peer.destroy(); } catch (e) { /* */ }
      this.peers = this.peers.filter(p => p !== peer);
      this.claimT = setTimeout(() => this.claim(code, n + 1), n < 20 ? 3000 : 8000);
    };
    peer.on('open', () => {
      if (done) return; done = true;
      if (this.closed) return peer.destroy();
      this.claiming = false; this.room = peer; this.attach(peer);
    });
    peer.on('error', err => { if (!peer.open) again(); });
  }
  attach(peer) {
    this.peers.push(peer);
    // Le serveur nous a perdus (veille, changement de réseau…) : on se réinscrit, en patientant un peu
    // si le serveur croit encore que notre code est pris (sa vieille connexion n'a pas expiré).
    peer.on('disconnected', () => {
      if (this.closed || peer.destroyed) return;
      clearTimeout(peer._ptpRe);
      peer._ptpRe = setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch (e) { /* */ } }, 2500);
    });
    peer.on('connection', conn => {
      conn.on('data', msg => {
        if (!msg || typeof msg !== 'object' || this.closed) return;
        if (msg.t === 'hello' && this.conns.get(conn.peer) !== conn) {
          if (msg.v !== VERSION) {
            conn.send({ t: 'old', v: VERSION });
            setTimeout(() => conn.close(), 500);
            if (this.h.onVersion) this.h.onVersion(+msg.v || 0);
            return;
          }
          const old = this.conns.get(conn.peer);
          this.conns.set(conn.peer, conn);
          if (old) try { old.close(); } catch (e) { /* */ }
          const ok = this.h.onJoin(conn.peer, msg);
          if (ok !== true) {
            this.conns.delete(conn.peer);
            conn.send({ t: 'full', why: ok || 'full' });
            setTimeout(() => conn.close(), 500);
          }
          return;
        }
        if (this.conns.get(conn.peer) === conn) this.h.onMsg(conn.peer, msg);
      });
      const gone = () => {
        if (this.conns.get(conn.peer) === conn) { this.conns.delete(conn.peer); if (!this.closed) this.h.onLeave(conn.peer); }
      };
      conn.on('close', gone);
      conn.on('error', gone);
      conn.on('iceStateChanged', s => {
        // Quelqu'un a trouvé la partie mais la connexion directe échoue : on prévient l'hôte
        if (s === 'failed' && !this.conns.has(conn.peer) && this.h.onBlocked) this.h.onBlocked();
        if (s === 'failed' || s === 'closed') gone();
      });
    });
  }
  send(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (c.open && id !== except) c.send(msg); }
  kick(id) { const c = this.conns.get(id); if (c) c.close(); }
  close() {
    this.closed = true;
    clearTimeout(this.claimT); clearInterval(this.watchT);
    for (const c of this.conns.values()) if (c.open) try { c.send({ t: 'bye' }); } catch (e) { /* */ }
    setTimeout(() => { for (const p of this.peers) try { p.destroy(); } catch (e) { /* */ } }, 300);
  }
}

export class Client {
  // handlers : {hello() -> infos envoyées à l'hôte, onOpen(welcome), onMsg(msg), onClose(raison), onHostLost(pourquoi)}
  // target : code de salle (4 lettres), ou identifiant PeerJS direct si opts.direct
  constructor(target, handlers, opts = {}) {
    this.h = handlers;
    this.joined = false;
    this.peer = new Peer(undefined, peerOptions());
    const code = opts.direct ? '' : target.toUpperCase();
    this.code = code;
    this.stage = 'server';   // server → host (connexion directe en cours) → hello (connecté, attend l'accueil)
    this.timer = setTimeout(() => this.fail(this.why()), 20000);
    this.peer.on('open', () => { if (this.stage === 'server') this.stage = 'host'; this.connect(opts.direct ? target : PREFIX + code); });
    this.peer.on('error', err => {
      if (this.retired || this.done || this.migrating) return;   // pendant une migration, c'est le délai qui tranche
      if (err.type === 'peer-unavailable') {
        if (this.joined) this.lost('gone');
        else this.fail(code ? 'Partie ' + code + ' introuvable : vérifie le code (l\'hôte a peut-être quitté ou recréé une partie).' : 'Partie introuvable.');
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        if (!this.joined) this.fail('Impossible de joindre le serveur du jeu (' + err.type + ') : vérifie ta connexion internet puis réessaie.');
      }
    });
    this.peer.on('disconnected', () => { if (!this.done && !this.retired && !this.peer.destroyed) try { this.peer.reconnect(); } catch (e) { /* */ } });
  }
  // Explique pourquoi on n'a pas pu rejoindre, selon l'étape atteinte
  why() {
    const c = this.code ? ' ' + this.code : '';
    if (this.stage === 'server') return 'Impossible de joindre le serveur du jeu : vérifie ta connexion internet puis réessaie.';
    if (this.stage === 'hello') return `L'hôte de la partie${c} ne répond pas. Réessaie dans un instant.`;
    return `Partie${c} trouvée, mais ton appareil n'arrive pas à se connecter à celui de l'hôte : ` +
      'le réseau (box, wifi public, pare-feu) bloque la connexion directe. Essaie qu\'un autre joueur crée la partie, ou passe un des deux appareils en 4G/5G.';
  }
  connect(target) {
    const conn = this.peer.connect(target, { reliable: true });
    if (!conn) return;
    this.conn = conn;
    conn.on('open', () => { if (conn === this.conn) { if (this.stage === 'host') this.stage = 'hello'; conn.send({ t: 'hello', v: VERSION, ...this.h.hello() }); } });
    conn.on('data', msg => {
      if (conn !== this.conn || !msg || this.done || this.retired) return;
      if (msg.t === 'welcome') {
        if (msg.v !== VERSION) return this.fail(versionMsg(VERSION, +msg.v || 0), { old: +msg.v > VERSION });
        clearTimeout(this.timer); clearInterval(this.retry);
        this.joined = true; this.migrating = false;
        this.h.onOpen(msg);
      }
      else if (msg.t === 'old') this.fail(versionMsg(VERSION, +msg.v || 0), { old: +msg.v > VERSION });
      else if (msg.t === 'full') this.fail(msg.why && msg.why !== 'full' ? msg.why : 'La partie est pleine (4 hippos max).');
      else if (msg.t === 'bye') this.lost('bye');
      else this.h.onMsg(msg);
    });
    const closed = () => { if (conn === this.conn && !this.migrating) this.lost('close'); };
    conn.on('close', closed);
    conn.on('error', closed);
    conn.on('iceStateChanged', s => {
      if (s === 'failed' && !this.joined && !this.migrating && conn === this.conn) return this.fail(this.why());
      if (s === 'failed' || s === 'closed') closed();
    });
  }
  lost(why) {
    if (this.done || this.retired || this.migrating) return;
    if (this.joined && this.h.onHostLost) { this.joined = false; this.h.onHostLost(why); }
    else this.fail(why === 'bye' ? "L'hôte a quitté la partie." : this.stage === 'hello' ? "Connexion perdue avec l'hôte." : this.why());
  }
  // Abandonne l'hôte actuel (en le prévenant si possible) et se connecte à un autre joueur.
  // onFail est appelé si personne ne répond à temps.
  migrateTo(peerId, onFail, ms = 7000) {
    this.migrating = true; this.joined = false;
    const old = this.conn;
    this.conn = null;
    if (old) {
      try { if (old.open) old.send({ t: 'moved', to: peerId }); } catch (e) { /* */ }
      setTimeout(() => { try { old.close(); } catch (e) { /* */ } }, 400);
    }
    clearTimeout(this.timer); clearInterval(this.retry);
    // Le nouvel hôte n'écoute peut-être pas encore : on retente tant qu'il n'a pas répondu
    const tryOnce = () => { if (!this.done && !this.retired && this.migrating) this.connect(peerId); };
    setTimeout(tryOnce, 300);
    this.retry = setInterval(tryOnce, 1500);
    this.timer = setTimeout(() => {
      clearInterval(this.retry);
      if (this.migrating && !this.done && !this.retired) onFail();
    }, ms);
  }
  // Ce joueur devient l'hôte : on garde son Peer (les autres s'y connectent)
  retire() {
    this.retired = true; this.migrating = false;
    clearTimeout(this.timer); clearInterval(this.retry);
    if (this.conn) { const c = this.conn; this.conn = null; setTimeout(() => { try { c.close(); } catch (e) { /* */ } }, 300); }
    return this.peer;
  }
  fail(reason, info = {}) {
    if (this.done) return;
    this.done = true;
    clearTimeout(this.timer); clearInterval(this.retry);
    this.h.onClose(reason, info);
    this.close();
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() {
    this.done = true; clearTimeout(this.timer); clearInterval(this.retry);
    try { if (this.conn && this.conn.open) this.conn.send({ t: 'leave' }); } catch (e) { /* */ }
    setTimeout(() => { try { this.peer.destroy(); } catch (e) { /* */ } }, 100);
  }
}
