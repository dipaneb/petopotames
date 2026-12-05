// Réseau pair-à-pair via PeerJS (WebRTC). L'hôte fait tourner la partie,
// les autres lui envoient leurs commandes et reçoivent l'état du jeu.
// Si l'hôte s'en va, un autre joueur reprend la partie (migration d'hôte) :
// il garde son propre identifiant PeerJS et les autres s'y reconnectent.
const PREFIX = 'petopotames-v1-';
export const VERSION = 8;   // à incrémenter à chaque mise à jour (avec les ?v= des imports)
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export function randomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += LETTERS[(Math.random() * LETTERS.length) | 0];
  return s;
}

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const o = { debug: +(q.get('peerdebug') || 1) };
  if (q.get('peerhost')) {
    o.host = q.get('peerhost');
    o.port = +(q.get('peerport') || 9000);
    o.path = q.get('peerpath') || '/';
    o.secure = q.get('peersecure') === '1';
    o.config = { iceServers: [] };
  }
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
    peer.on('open', () => this.h.onOpen(this.code));
    peer.on('error', err => {
      if (err.type === 'unavailable-id' && this.tries++ < 5) { peer.destroy(); this.peers = this.peers.filter(p => p !== peer); this.start(); return; }
      this.h.onError(err);
    });
    this.attach(peer);
  }
  // Après une migration : récupère le code de la salle dès que l'ancien hôte l'a libéré
  claim(code, n) {
    if (this.closed || n > 40) return;
    const peer = new Peer(PREFIX + code, { ...peerOptions(), debug: 0 });   // « ID pris » est normal ici
    peer.on('open', () => { if (this.closed) peer.destroy(); else this.attach(peer); });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') {
        try { peer.destroy(); } catch (e) { /* */ }
        this.claimT = setTimeout(() => this.claim(code, n + 1), 3000);
      }
    });
  }
  attach(peer) {
    this.peers.push(peer);
    peer.on('disconnected', () => { if (!this.closed && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* */ } });
    peer.on('connection', conn => {
      conn.on('data', msg => {
        if (!msg || typeof msg !== 'object' || this.closed) return;
        if (msg.t === 'hello' && this.conns.get(conn.peer) !== conn) {
          if (msg.v !== VERSION) { conn.send({ t: 'old', v: VERSION }); setTimeout(() => conn.close(), 500); return; }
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
      conn.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') gone(); });
    });
  }
  send(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (c.open && id !== except) c.send(msg); }
  kick(id) { const c = this.conns.get(id); if (c) c.close(); }
  close() {
    this.closed = true;
    clearTimeout(this.claimT);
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
    this.timer = setTimeout(() => this.fail(code ? 'Impossible de rejoindre la partie ' + code + '. Vérifie le code.' : 'Impossible de rejoindre la partie.'), 15000);
    this.peer.on('open', () => this.connect(opts.direct ? target : PREFIX + code));
    this.peer.on('error', err => {
      if (this.retired || this.done || this.migrating) return;   // pendant une migration, c'est le délai qui tranche
      if (err.type === 'peer-unavailable') {
        if (this.joined) this.lost('gone');
        else this.fail(code ? 'Partie ' + code + ' introuvable. Vérifie le code.' : 'Partie introuvable.');
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        if (!this.joined) this.fail('Problème de réseau : ' + err.type);
      }
    });
    this.peer.on('disconnected', () => { if (!this.done && !this.retired && !this.peer.destroyed) try { this.peer.reconnect(); } catch (e) { /* */ } });
  }
  connect(target) {
    const conn = this.peer.connect(target, { reliable: true });
    if (!conn) return;
    this.conn = conn;
    conn.on('open', () => { if (conn === this.conn) conn.send({ t: 'hello', v: VERSION, ...this.h.hello() }); });
    conn.on('data', msg => {
      if (conn !== this.conn || !msg || this.done || this.retired) return;
      if (msg.t === 'welcome') {
        if (msg.v !== VERSION) return this.fail("L'hôte a une ancienne version du jeu : il doit recharger la page (tirer vers le bas) puis recréer la partie.");
        clearTimeout(this.timer); clearInterval(this.retry);
        this.joined = true; this.migrating = false;
        this.h.onOpen(msg);
      }
      else if (msg.t === 'old') this.fail('Ta version du jeu est ancienne : recharge la page (tirer vers le bas ou fermer/rouvrir l\'onglet) puis rejoins à nouveau.');
      else if (msg.t === 'full') this.fail(msg.why && msg.why !== 'full' ? msg.why : 'La partie est pleine (4 hippos max).');
      else if (msg.t === 'bye') this.lost('bye');
      else this.h.onMsg(msg);
    });
    const closed = () => { if (conn === this.conn && !this.migrating) this.lost('close'); };
    conn.on('close', closed);
    conn.on('error', closed);
    conn.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') closed(); });
  }
  lost(why) {
    if (this.done || this.retired || this.migrating) return;
    if (this.joined && this.h.onHostLost) { this.joined = false; this.h.onHostLost(why); }
    else this.fail(why === 'bye' ? "L'hôte a quitté la partie." : "Connexion perdue avec l'hôte.");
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
  fail(reason) {
    if (this.done) return;
    this.done = true;
    clearTimeout(this.timer); clearInterval(this.retry);
    this.h.onClose(reason);
    this.close();
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() {
    this.done = true; clearTimeout(this.timer); clearInterval(this.retry);
    try { if (this.conn && this.conn.open) this.conn.send({ t: 'leave' }); } catch (e) { /* */ }
    setTimeout(() => { try { this.peer.destroy(); } catch (e) { /* */ } }, 100);
  }
}
