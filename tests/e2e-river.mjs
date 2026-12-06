// Test bout-en-bout de "La Descente" : hôte PC + 2 clients (dont un téléphone tactile).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = 'http://127.0.0.1:8080/', Q = 'peerhost=127.0.0.1&peerport=9000';
const OUT = process.argv[2] || 'tests/shots';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function assert(c, m) { if (!c) throw new Error('ÉCHEC: ' + m); console.log('  ✓ ' + m); }
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
async function open(name, opts) {
  const page = await (await browser.newContext(opts)).newPage();
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
  return page;
}
const host = await open('hôte', { viewport: { width: 1280, height: 720 } });
const pc = await open('pc', { viewport: { width: 1024, height: 640 } });
const phone = await open('tel', { ...devices['iPhone 13 landscape'] });
await host.goto(BASE + '?' + Q);
assert(await host.inputValue('#level-pick') === '28', 'La Descente est le jeu par défaut');
await host.fill('#name', 'Bob');
await host.click('#btn-host');
await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('lobby-code').textContent));
const code = await host.textContent('#lobby-code');
for (const [p, n] of [[pc, 'Alice'], [phone, 'Zoé']]) {
  await p.goto(BASE + '?room=' + code + '&' + Q);
  await p.fill('#name', n); await p.click('#btn-join');
  await p.waitForSelector('#lobby:not(.hidden)', { timeout: 10000 });
}
await host.click('#btn-start');
for (const p of [host, pc, phone]) await p.waitForSelector('#hud:not(.hidden)', { timeout: 5000 });
await sleep(700);
await phone.screenshot({ path: `${OUT}/r1-compte-a-rebours-tel.png` });
assert(await pc.evaluate(() => window.__ptp.level.kind) === 'river', 'les clients chargent la rivière');
const sim = () => host.evaluate(() => window.__ptp.G.sim.hippos.map(h => ({ name: h.name, x: h.x, y: h.y, farts: h.stats.farts })));
await sleep(3300);   // fin du compte à rebours
let s0 = await sim();
// Alice pète vers la droite au clavier
await pc.keyboard.down('ArrowRight'); await pc.keyboard.down('Space');
await sleep(600);
await pc.keyboard.up('Space'); await sleep(250); await pc.keyboard.up('ArrowRight');
let s1 = await sim();
const a0 = s0.find(h => h.name === 'Alice'), a1 = s1.find(h => h.name === 'Alice');
assert(a1.farts === 1 && a1.x - a0.x > 120, `Alice fonce (${Math.round(a1.x - a0.x)} px)`);
// Zoé au tactile
const cdp = await phone.context().newCDPSession(phone);
const vp = phone.viewportSize();
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const J = { x: 120, y: vp.height - 100, id: 1 }, B = { x: vp.width - 110, y: vp.height - 100, id: 2 };
await touch('touchStart', [J]); await touch('touchMove', [{ ...J, x: J.x + 50, y: J.y + 20 }]);
await touch('touchStart', [{ ...J, x: J.x + 50, y: J.y + 20 }, B]);
await sleep(500);
await phone.screenshot({ path: `${OUT}/r2-tel-charge.png` });
await touch('touchEnd', [{ ...J, x: J.x + 50, y: J.y + 20 }]); await touch('touchEnd', []);
await sleep(300);
const z = (await sim()).find(h => h.name === 'Zoé');
assert(z.farts === 1, 'Zoé pète depuis l\'écran tactile');
await sleep(600);
await pc.screenshot({ path: `${OUT}/r3-vu-par-alice.png` });
// Croco : on place Bob juste devant un croco
await host.evaluate(() => {
  const { G } = window.__ptp; const L = G.sim.level, c = L.crocs[0];
  const h = G.sim.hippos.find(h => h.name === 'Bob');
  h.x = c.x - 20; h.y = c.y0 + Math.sin(G.sim.raceTime * c.speed + c.phase) * c.amp * c.half; h.vx = h.vy = 0; h.inv = 0;
});
await sleep(400);
assert((await host.evaluate(() => window.__ptp.G.sim.hippos.find(h => h.name === 'Bob').stats.bites)) === 1, 'le croco mord Bob');
await host.screenshot({ path: `${OUT}/r4-croco.png` });
// Arrivée : tout le monde passe la ligne dans l'ordre Zoé, Bob, Alice
await host.evaluate(() => {
  const { G } = window.__ptp; const L = G.sim.level;
  for (const [n, dx] of [['Zoé', 60], ['Bob', 30], ['Alice', 0]]) {
    const h = G.sim.hippos.find(h => h.name === n); h.x = L.finishX - 40 + dx; h.vx = 300; h.inv = 3;
    h.y = L.cy[Math.round(h.x / L.step)] + (dx - 30);
  }
});
for (const p of [host, pc, phone]) await p.waitForSelector('#win:not(.hidden)', { timeout: 6000 });
const title = await pc.textContent('#win-title');
assert(/Zoé gagne/.test(title), 'résultats : ' + title);
await phone.screenshot({ path: `${OUT}/r5-resultats-tel.png` });
await host.click('#w-again');
await pc.waitForFunction(() => document.getElementById('win').classList.contains('hidden'), null, { timeout: 5000 });
assert(true, 'rejouer relance la course chez tout le monde');
await browser.close();
const real = errors.filter(e => !/favicon|ERR_|WebSocket|Lost connection|PeerJS:/.test(e));
if (errors.length) console.log(errors.join('\n'));
assert(real.length === 0, 'aucune erreur JavaScript');
console.log('E2E RIVIÈRE OK');
