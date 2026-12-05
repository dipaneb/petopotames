// Serveur de dev : fichiers statiques (port 8080) + serveur PeerJS local (port 9000)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { PeerServer } from 'peer';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(8080, '127.0.0.1', () => console.log('http://localhost:8080'));
PeerServer({ port: 9000, host: '127.0.0.1', path: '/' }, () => console.log('peer server :9000'));
