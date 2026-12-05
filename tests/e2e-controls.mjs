// Contrôles en vrai navigateur : clavier (8 directions, ZQSD/WASD), relâchement presque simultané
// (en solo et en ligne), focus des boutons, tactile (joystick analogique, multi-touch, gaucher), manette.
// Lancer d'abord : npm run serve
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = 'http://127.0.0.1:8080/';
const Q = 'peerhost=127.0.0.1&peerport=9000';
const OUT = process.argv[2] || 'shots';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(c, m) { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; }
const deg = (x, y) => (Math.round(Math.atan2(-y, x) * 180 / Math.PI) + 360) % 360;   // 90 = vers le haut, 180 = gauche

const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
async function open(name, opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  await page.goto(BASE + '?' + Q);
  await page.evaluate(() => localStorage.setItem('ptp-tips', JSON.stringify(Object.keys({ start: 1 }))));
  return page;
}
// Remet mon hippo au sol, au milieu d'une grande zone libre du niveau 1, jauge pleine
const park = p => p.evaluate(() => {
  const P = window.__ptp, h = P.G.sim.hippos.find(h => h.id === P.G.myId) || P.G.sim.hippos[0];
  h.x = 8 * 40 + 20; h.y = 20 * 40 + 20; h.vx = h.vy = 0; h.gas = 100; h.charging = false;
});
// Vitesse de mon hippo (lue sur la simulation de l'hôte)
const vel = (p, name) => p.evaluate(n => {
  const h = window.__ptp.G.sim.hippos.find(h => n ? h.name === n : true);
  return { vx: h.vx, vy: h.vy, farts: h.stats.farts };
}, name);

// ================================================================ Clavier (solo)
console.log('Clavier');
const pc = await open('pc', { viewport: { width: 1280, height: 720 } });
await pc.selectOption('#level-pick', '0');
await pc.click('#btn-solo');
await pc.waitForSelector('#hud:not(.hidden)');
await sleep(600);
// Chaque direction : on maintient les flèches, on charge, on relâche PROUT, puis les flèches
const DIRS = [
  [['ArrowUp'], 90], [['ArrowUp', 'ArrowRight'], 45], [['ArrowUp', 'ArrowLeft'], 135],
  [['ArrowRight'], 0], [['ArrowLeft'], 180], [[], 90],
  [['KeyW', 'KeyD'], 45], [['KeyW', 'KeyA'], 135], [['KeyZ', 'KeyQ'], 135],   // WASD et ZQSD (AZERTY)
];
for (const [keys, want] of DIRS) {
  await park(pc); await sleep(150);
  for (const k of keys) await pc.keyboard.down(k);
  await pc.keyboard.down('Space'); await sleep(300); await pc.keyboard.up('Space');
  await sleep(40);
  const v = await vel(pc);
  for (const k of keys) await pc.keyboard.up(k);
  const a = deg(v.vx, v.vy);
  check(Math.abs(a - want) <= 12, `${keys.join('+') || 'aucune flèche'} → prout à ${a}° (attendu ${want}°)`);
}
// Pendant la charge, le hippo ne marche pas (on peut viser sans bouger)
await park(pc); await sleep(150);
await pc.keyboard.down('Space'); await sleep(100);
const x0 = await pc.evaluate(() => window.__ptp.G.sim.hippos[0].x);
await pc.keyboard.down('ArrowRight'); await sleep(400);
const x1 = await pc.evaluate(() => window.__ptp.G.sim.hippos[0].x);
await pc.keyboard.up('Space'); await pc.keyboard.up('ArrowRight');
check(Math.abs(x1 - x0) < 6, `viser pendant la charge ne fait pas marcher (${Math.round(x1 - x0)} px)`);

// Relâcher la flèche juste AVANT la barre d'espace (geste naturel) : la diagonale doit être gardée
for (const gap of [15, 60]) {
  await park(pc); await sleep(150);
  await pc.keyboard.down('ArrowUp'); await pc.keyboard.down('ArrowRight');
  await pc.keyboard.down('Space'); await sleep(300);
  await pc.keyboard.up('ArrowRight'); await pc.keyboard.up('ArrowUp');
  await sleep(gap);
  await pc.keyboard.up('Space'); await sleep(40);
  const v = await vel(pc);
  const a = deg(v.vx, v.vy);
  check(Math.abs(a - 45) <= 12, `flèches lâchées ${gap} ms avant PROUT → ${a}° (attendu 45°)`);
}

// Après un clic sur un bouton du menu, Espace/Entrée ne doivent pas re-cliquer ce bouton
await pc.keyboard.press('Escape');
await pc.waitForSelector('#menu:not(.hidden)');
await pc.click('#m-restart');
await sleep(300);
const t0 = await pc.evaluate(() => window.__ptp.G.sim.time);
await park(pc);
for (const k of ['Space', 'Enter']) { await pc.keyboard.down(k); await sleep(250); await pc.keyboard.up(k); await sleep(250); }
const t1 = await pc.evaluate(() => window.__ptp.G.sim.time);
const st = await vel(pc);
check(t1 > t0 && st.farts === 2, `après « Recommencer », Espace et Entrée font péter (prouts : ${st.farts}) sans relancer le niveau`);
check(await pc.evaluate(() => document.getElementById('menu').classList.contains('hidden')), 'le menu reste fermé');

// ================================================================ Manette (simulée)
console.log('Manette');
await pc.evaluate(() => {
  window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  navigator.getGamepads = () => [window.__pad];
});
const pad = (o) => pc.evaluate(o => {
  const P = window.__pad; P.axes = o.axes || [0, 0, 0, 0];
  P.buttons.forEach((b, i) => { b.pressed = (o.btn || []).includes(i); b.value = b.pressed ? 1 : 0; });
}, o);
for (const [o, want, name] of [
  [{ axes: [0.5, -0.87] }, 60, 'stick à 60°'],
  [{ btn: [12, 15] }, 45, 'croix ↑+→'],
  [{ btn: [12, 14] }, 135, 'croix ↑+←'],
]) {
  await park(pc); await sleep(150);
  await pad(o); await sleep(80);
  await pad({ ...o, btn: [...(o.btn || []), 0] }); await sleep(300);
  await pad(o); await sleep(40);
  const v = await vel(pc);
  await pad({}); await sleep(80);
  const a = deg(v.vx, v.vy);
  check(Math.abs(a - want) <= 12, `manette, ${name} + A → ${a}° (attendu ${want}°)`);
}
await pad({ btn: [9] }); await sleep(120); await pad({}); await sleep(200);
check(await pc.evaluate(() => !document.getElementById('menu').classList.contains('hidden')), 'manette : Start ouvre le menu');
await pad({ btn: [9] }); await sleep(120); await pad({}); await sleep(200);
check(await pc.evaluate(() => document.getElementById('menu').classList.contains('hidden')), 'manette : Start referme le menu');

// ================================================================ En ligne : relâchement presque simultané côté client
console.log('En ligne (client clavier)');
const host = await open('hôte', { viewport: { width: 900, height: 500 } });
await host.fill('#name', 'Hôte');
await host.selectOption('#level-pick', '0');
await host.click('#btn-host');
await host.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('lobby-code').textContent), null, { timeout: 10000 });
const code = await host.textContent('#lobby-code');
const cl = await open('client', { viewport: { width: 1000, height: 600 } });
await cl.fill('#name', 'Cli');
await cl.fill('#code', code);
await cl.click('#btn-join');
await cl.waitForSelector('#lobby:not(.hidden)', { timeout: 10000 });
await host.click('#btn-start');
await cl.waitForSelector('#hud:not(.hidden)');
await sleep(1200);
const parkCli = () => host.evaluate(() => { const h = window.__ptp.G.sim.hippos.find(h => h.name === 'Cli'); h.x = 8 * 40 + 20; h.y = 20 * 40 + 20; h.vx = h.vy = 0; h.gas = 100; });
for (const gap of [0, 10, 25]) {
  await parkCli(); await sleep(250);
  await cl.keyboard.down('ArrowUp'); await cl.keyboard.down('ArrowRight'); await sleep(60);
  await cl.keyboard.down('Space'); await sleep(350);
  await cl.keyboard.up('ArrowRight'); await cl.keyboard.up('ArrowUp');
  if (gap) await sleep(gap);
  await cl.keyboard.up('Space');
  await sleep(150);
  const v = await vel(host, 'Cli');
  const a = deg(v.vx, v.vy);
  check(Math.abs(a - 45) <= 15, `client : flèches lâchées ${gap} ms avant PROUT → ${a}° chez l'hôte (attendu 45°)`);
}

// ================================================================ Tactile (téléphone)
console.log('Tactile');
const phone = await open('tel', { ...devices['iPhone 13 landscape'] });
await phone.selectOption('#level-pick', '0');
await phone.click('#btn-solo');
await phone.waitForSelector('#hud:not(.hidden)');
await sleep(600);
const cdp = await phone.context().newCDPSession(phone);
const vp = phone.viewportSize();
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
async function joyFart(jx, ang, R = 50, btnX = vp.width - 110) {
  await park(phone); await sleep(150);
  const J = { x: jx, y: vp.height - 100, id: 1 };
  const B = { x: btnX, y: vp.height - 100, id: 2 };
  const rad = ang * Math.PI / 180;
  const Jm = { ...J, x: J.x + Math.cos(rad) * R, y: J.y - Math.sin(rad) * R };
  await touch('touchStart', [J]); await sleep(30);
  await touch('touchMove', [Jm]); await sleep(30);
  await touch('touchStart', [Jm, B]); await sleep(300);
  await touch('touchEnd', [B]); await sleep(40);       // PROUT relâché (on liste le doigt qui part), joystick encore tenu
  const v = await vel(phone);
  await touch('touchEnd', [Jm]); await sleep(60);
  return deg(v.vx, v.vy);
}
for (const ang of [90, 70, 45, 20, 160]) {
  const a = await joyFart(120, ang);
  check(Math.abs(a - ang) <= 10, `joystick à ${ang}° → prout à ${a}°`);
}
// Le doigt quitte le joystick juste avant le bouton : la visée est gardée
{
  await park(phone); await sleep(150);
  const J = { x: 120, y: vp.height - 100, id: 1 }, B = { x: vp.width - 110, y: vp.height - 100, id: 2 };
  const Jm = { ...J, x: J.x + 35, y: J.y - 35 };
  await touch('touchStart', [J]); await sleep(30); await touch('touchMove', [Jm]); await sleep(30);
  await touch('touchStart', [Jm, B]); await sleep(300);
  await touch('touchEnd', [Jm]); await sleep(30);      // joystick lâché d'abord
  await touch('touchEnd', [B]); await sleep(40);
  const v = await vel(phone);
  check(Math.abs(deg(v.vx, v.vy) - 45) <= 12, `joystick lâché 30 ms avant PROUT → ${deg(v.vx, v.vy)}° (attendu 45°)`);
}
// Le joystick « suit » le doigt : on peut glisser loin, la direction reste juste
{
  const a = await joyFart(120, 60, 160);
  check(Math.abs(a - 60) <= 10, `joystick tiré très loin (160 px) à 60° → ${a}°`);
}
// Les boutons du HUD restent cliquables, et le bouton PROUT marche n'importe où à droite
{
  await park(phone); await sleep(150);
  const B = { x: vp.width * 0.62, y: vp.height * 0.45, id: 3 };
  await touch('touchStart', [B]); await sleep(250); await touch('touchEnd', [B]); await sleep(60);
  const v = await vel(phone);
  check(v.vy < -200, 'PROUT en touchant n\'importe où sur la moitié droite');
}
await phone.tap('#btn-menu');
await phone.waitForSelector('#menu:not(.hidden)');
check(true, 'le bouton ☰ s\'ouvre au doigt');
await phone.tap('#m-resume');
// Gaucher : joystick à droite, PROUT à gauche
await phone.evaluate(() => { window.__ptp.prefs.lefty = true; window.__ptp.applyPrefs(); });
{
  const a = await joyFart(vp.width - 120, 45, 50, 110);
  check(Math.abs(a - 45) <= 10, `mode gaucher : joystick à droite, PROUT à gauche → ${a}°`);
}
await phone.evaluate(() => { window.__ptp.prefs.lefty = false; window.__ptp.applyPrefs(); });
await phone.screenshot({ path: `${OUT}/controles-tel.png` });

const real = errors.filter(e => !/favicon|ERR_|WebSocket|Lost connection|PeerJS:/.test(e));
if (real.length) console.log('Erreurs :\n' + real.join('\n'));
check(!real.length, 'aucune erreur JavaScript');
await browser.close();
console.log(fails ? `CONTRÔLES : ${fails} échec(s)` : 'CONTRÔLES OK');
process.exit(fails ? 1 : 0);
