// Réseau pair-à-pair via PeerJS (WebRTC). L'hôte fait tourner la partie,
// les autres lui envoient leurs commandes et reçoivent l'état du jeu.
const PREFIX = 'petopotames-v1-';
export const VERSION = 5;   // à incrémenter à chaque mise à jour (avec les ?v= des imports)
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
  constructor(handlers) {
    this.h = handlers;           // {onOpen(code), onJoin(id,name), onLeave(id), onMsg(id,msg), onError(err)}
    this.conns = new Map();      // id -> conn
    this.tries = 0;
    this.start();
  }
  start() {
    this.code = randomCode();
    this.peer = new Peer(PREFIX + this.code, peerOptions());
    this.peer.on('open', () => this.h.onOpen(this.code));
    this.peer.on('error', err => {
      if (err.type === 'unavailable-id' && this.tries++ < 5) { this.peer.destroy(); this.start(); return; }
      this.h.onError(err);
    });
    this.peer.on('disconnected', () => { if (!this.closed) try { this.peer.reconnect(); } catch (e) { /* */ } });
    this.peer.on('connection', conn => {
      conn.on('data', msg => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'hello' && !this.conns.has(conn.peer)) {
          if (msg.v !== VERSION) { conn.send({ t: 'old', v: VERSION }); setTimeout(() => conn.close(), 500); return; }
          this.conns.set(conn.peer, conn);
          const ok = this.h.onJoin(conn.peer, String(msg.name || 'Hippo').slice(0, 14));
          if (!ok) { this.conns.delete(conn.peer); conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); }
          return;
        }
        if (this.conns.has(conn.peer)) this.h.onMsg(conn.peer, msg);
      });
      const gone = () => {
        if (this.conns.delete(conn.peer)) this.h.onLeave(conn.peer);
      };
      conn.on('close', gone);
      conn.on('error', gone);
      conn.peerConnection && (conn.peerConnection.oniceconnectionstatechange = () => {
        const s = conn.peerConnection.iceConnectionState;
        if (s === 'failed' || s === 'closed') gone();
      });
    });
  }
  send(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) c.send(msg); }
  kick(id) { const c = this.conns.get(id); if (c) c.close(); }
  close() {
    this.closed = true;
    this.broadcast({ t: 'bye' });
    setTimeout(() => this.peer && this.peer.destroy(), 200);
  }
}

export class Client {
  constructor(code, name, handlers) {
    this.h = handlers;            // {onOpen(), onMsg(msg), onClose(reason), onError(err)}
    this.peer = new Peer(undefined, peerOptions());
    this.timer = setTimeout(() => this.fail('Impossible de rejoindre la partie ' + code + '. Vérifie le code.'), 15000);
    this.peer.on('open', () => {
      this.conn = this.peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
      this.conn.on('open', () => {
        this.conn.send({ t: 'hello', name, v: VERSION });
      });
      this.conn.on('data', msg => {
        if (msg && msg.t === 'welcome') {
          if (msg.v !== VERSION) return this.fail("L'hôte a une ancienne version du jeu : il doit recharger la page (tirer vers le bas) puis recréer la partie.");
          clearTimeout(this.timer); this.h.onOpen(msg);
        }
        else if (msg && msg.t === 'old') this.fail('Ta version du jeu est ancienne : recharge la page (tirer vers le bas ou fermer/rouvrir l\'onglet) puis rejoins à nouveau.');
        else if (msg && msg.t === 'full') this.fail('La partie est pleine (4 hippos max).');
        else if (msg && msg.t === 'bye') this.fail("L'hôte a quitté la partie.");
        else this.h.onMsg(msg);
      });
      this.conn.on('close', () => this.fail("Connexion perdue avec l'hôte."));
    });
    this.peer.on('error', err => {
      if (err.type === 'peer-unavailable') this.fail('Partie ' + code + ' introuvable. Vérifie le code.');
      else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') this.fail('Problème de réseau : ' + err.type);
      else this.h.onError && this.h.onError(err);
    });
  }
  fail(reason) {
    if (this.done) return;
    this.done = true;
    clearTimeout(this.timer);
    this.h.onClose(reason);
    this.close();
  }
  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() { this.done = true; clearTimeout(this.timer); try { this.peer.destroy(); } catch (e) { /* */ } }
}
