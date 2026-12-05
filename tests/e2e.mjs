// Test bout-en-bout : 1 hôte (PC) + 1 client PC + 1 client téléphone (tactile).
// Nécessite `node tests/serve.mjs` lancé à côté.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:8080/';
const Q = 'peerhost=127.0.0.1&peerport=9000';
const OUT = process.argv[2] || 'shots';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function assert(c, m) { if (!c) throw new Error('ÉCHEC: ' + m); console.log('  ✓ ' + m); }

const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
async function open(name, opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  return page;
}
const host = await open('hôte', { viewport: { width: 1280, height: 720 } });
const pc = await open('pc', { viewport: { width: 1024, height: 640 } });
const phone = await open('tel', { ...devices['iPhone 13 landscape'] });

console.log('Accueil');
await host.goto(BASE + '?' + Q);
await host.screenshot({ path: `${OUT}/0-accueil.png` });
await host.fill('#name', 'Bob');
await host.selectOption('#level-pick', '0');
await host.click('#btn-host');
await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('lobby-code').textContent), null, { timeout: 10000 });
const code = await host.textContent('#lobby-code');
assert(code.length === 4, 'code de salle créé : ' + code);

for (const [p, n] of [[pc, 'Alice'], [phone, 'Zoé']]) {
  await p.goto(BASE + '?room=' + code + '&' + Q);
  assert(await p.inputValue('#code') === code, `${n} : code prérempli via le lien`);
  await p.fill('#name', n);
  await p.click('#btn-join');
  await p.waitForSelector('#lobby:not(.hidden)', { timeout: 10000 });
}
await host.waitForFunction(() => document.querySelectorAll('#lobby-players li').length === 3);
assert(true, 'salon : 3 joueurs');
await phone.screenshot({ path: `${OUT}/1-salon-tel.png` });
await host.screenshot({ path: `${OUT}/1-salon-hote.png` });

console.log('Lancement');
await host.click('#btn-start');
for (const p of [host, pc, phone]) await p.waitForSelector('#hud:not(.hidden)', { timeout: 5000 });
await sleep(1500);
const sim = () => host.evaluate(() => window.__ptp.G.sim.hippos.map(h => ({ id: h.id, name: h.name, x: h.x, y: h.y, farts: h.stats.farts, gas: h.gas })));
let s0 = await sim();
assert(s0.length === 3, '3 hippos dans la simulation');

// Le client PC marche à droite au clavier (on écarte Zoé du chemin)
await host.evaluate(() => { const h = window.__ptp.G.sim.hippos.find(h => h.name === 'Zoé'); h.x = 8 * 40; });
await sleep(300);
s0 = await sim();
await pc.keyboard.down('ArrowRight');
await sleep(800);
await pc.keyboard.up('ArrowRight');
await sleep(300);
let s1 = await sim();
const alice0 = s0.find(h => h.name === 'Alice'), alice1 = s1.find(h => h.name === 'Alice');
assert(alice1.x - alice0.x > 80, `Alice a marché (${Math.round(alice1.x - alice0.x)} px)`);

// L'hôte charge un gros prout vers le haut
await host.keyboard.down('ArrowUp');
await host.keyboard.down('Space');
await sleep(700);
await host.screenshot({ path: `${OUT}/2-charge-hote.png` });
await host.keyboard.up('Space');
await host.keyboard.up('ArrowUp');
await sleep(250);
let s2 = await sim();
const bob = s2.find(h => h.name === 'Bob');
assert(bob.farts === 1 && bob.y < s1.find(h => h.name === 'Bob').y - 60, `Bob s'envole (y=${Math.round(bob.y)})`);
await sleep(100);
await pc.screenshot({ path: `${OUT}/3-vu-par-alice.png` });

// Le téléphone : joystick à gauche + bouton PROUT à droite (multi-touch via CDP)
const cdp = await phone.context().newCDPSession(phone);
const vp = phone.viewportSize();
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const J = { x: 120, y: vp.height - 100, id: 1 }, B = { x: vp.width - 110, y: vp.height - 100, id: 2 };
await touch('touchStart', [J]);
await touch('touchMove', [{ ...J, x: J.x + 50, y: J.y - 30 }]);
await sleep(600);   // marche
await touch('touchStart', [{ ...J, x: J.x + 50, y: J.y - 30 }, B]);
await sleep(500);   // charge
await phone.screenshot({ path: `${OUT}/4-tel-charge.png` });
await touch('touchEnd', [{ ...J, x: J.x + 50, y: J.y - 30 }]);  // relâche le bouton (reste le joystick)
await touch('touchEnd', []);
await sleep(400);
let s3 = await sim();
const zoe = s3.find(h => h.name === 'Zoé');
assert(zoe.farts === 1, 'Zoé a pété depuis l\'écran tactile');
assert(zoe.x > s2.find(h => h.name === 'Zoé').x + 30, 'Zoé a avancé avec le joystick');
await phone.screenshot({ path: `${OUT}/5-tel-vol.png` });

// Synchronisation : la position affichée côté client ≈ celle de l'hôte
await sleep(800);
const hostView = await host.evaluate(() => window.__ptp.G.sim.hippos.find(h => h.name === 'Zoé').x);
const phoneView = await phone.evaluate(() => { const G = window.__ptp.G; return G.current.h.find(h => h[0] === G.myId)[1]; });
assert(Math.abs(hostView - phoneView) < 15, `synchro position (hôte ${Math.round(hostView)} / tel ${Math.round(phoneView)})`);

// Arrivée tardive d'un 4e joueur pendant la partie
const late = await open('tard', { viewport: { width: 900, height: 500 } });
await late.goto(BASE + '?room=' + code + '&' + Q);
await late.fill('#name', 'Max');
await late.click('#btn-join');
await late.waitForSelector('#hud:not(.hidden)', { timeout: 10000 });
await sleep(800);
assert((await sim()).length === 4, '4e joueur rejoint en cours de partie');

// Un 5e est refusé
const fifth = await open('5e', { viewport: { width: 800, height: 500 } });
await fifth.goto(BASE + '?room=' + code + '&' + Q);
await fifth.click('#btn-join');
await fifth.waitForFunction(() => /pleine/.test(document.getElementById('home-err').textContent), null, { timeout: 10000 });
assert(true, '5e joueur refusé (partie pleine)');

// Départ d'un joueur
await late.click('#btn-menu');
await late.click('#m-quit');
await sleep(1500);
assert((await sim()).length === 3, 'le hippo de Max disparaît quand il quitte');

// Victoire : on téléporte tout le monde dans la boue
await host.evaluate(() => {
  const { G, T } = window.__ptp;
  G.sim.hippos.forEach((h, i) => { h.x = (118 + i * 1.5) * T; h.y = 20 * T; h.vx = h.vy = 0; });
  G.sim.melons[0].taken = true;
});
for (const p of [host, pc, phone]) await p.waitForSelector('#win:not(.hidden)', { timeout: 5000 });
assert(true, 'écran de victoire sur les 3 appareils');
await phone.screenshot({ path: `${OUT}/6-victoire-tel.png` });
await host.screenshot({ path: `${OUT}/6-victoire-hote.png` });
await host.click('#w-next');
await pc.waitForSelector('#win.hidden', { state: 'attached', timeout: 5000 });
await pc.waitForFunction(() => window.__ptp.level.index === 1, null, { timeout: 5000 });
await phone.waitForFunction(() => window.__ptp.level.index === 1, null, { timeout: 5000 });
assert(true, 'niveau suivant : les clients passent au niveau 2');
await sleep(1500);
await phone.screenshot({ path: `${OUT}/7-niveau2-tel.png` });
// Une torche du niveau 3 côté hôte → les clients voient bien le niveau 3
await host.evaluate(() => window.__ptp.loadLevel(2));
await pc.waitForFunction(() => window.__ptp.level.index === 2, null, { timeout: 5000 });
assert(true, 'changement de niveau synchronisé (niveau 3)');

// L'hôte quitte → les clients reviennent à l'accueil
await host.click('#btn-menu');
await host.click('#m-quit');
await pc.waitForSelector('#home:not(.hidden)', { timeout: 8000 });
assert(/quitté|perdue/.test(await pc.textContent('#home-err')), 'client prévenu du départ de l\'hôte');

await browser.close();
const real = errors.filter(e => !/favicon|ERR_|WebSocket|Lost connection|PeerJS:/.test(e));
if (errors.length) console.log('Logs console :\n' + errors.join('\n'));
assert(real.length === 0, 'aucune erreur JavaScript');
console.log('E2E OK');
