// Réseau en vrai navigateur : versions différentes, adresse de la page qui suit la partie,
// hôte qui perd le serveur de mise en relation, connexion directe impossible.
// Lancer d'abord : npm run serve
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:8080/';
const Q = 'peerhost=127.0.0.1&peerport=9000';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
function check(c, m) { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; }
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });

// version : simule une page d'une autre version du jeu
async function open(name, { extra = '', version } = {}) {
  const ctx = await browser.newContext();
  if (version) await ctx.route(/\/js\/net\.js/, async r => {
    const res = await r.fetch();
    r.fulfill({ response: res, body: (await res.text()).replace(/export const VERSION = \d+/, 'export const VERSION = ' + version) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`[${name}] ${e.message}`));
  await page.goto(BASE + '?' + Q + extra);
  await page.evaluate(() => localStorage.setItem('ptp-tips', JSON.stringify(['start', 'river'])));
  await page.fill('#name', name);
  return page;
}
async function host(name, opts) {
  const p = await open(name, opts);
  await p.selectOption('#level-pick', '0');
  await p.click('#btn-host');
  await p.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('lobby-code').textContent));
  return [p, await p.textContent('#lobby-code')];
}
// Rejoint ; renvoie 'ok' ou le message d'erreur
async function join(p, code, ms = 25000) {
  if (code) await p.fill('#code', code);
  await p.click('#btn-join');
  await p.waitForFunction(() => window.__ptp.G.phase !== 'home' || !/^(Connexion…)?$/.test(document.getElementById('home-err').textContent), null, { timeout: ms }).catch(() => {});
  return p.evaluate(() => window.__ptp.G.phase !== 'home' ? 'ok' : document.getElementById('home-err').textContent);
}
const room = p => new URL(p.url()).searchParams.get('room');
const toast = p => p.textContent('#toast');

console.log('Versions différentes');
{
  const [h, code] = await host('Hôte');
  const newer = await open('Récent', { version: 99 });
  const r = await join(newer, code);
  check(/L'hôte a une ancienne version.*LUI qui doit recharger/.test(r), `client plus récent : « ${r} »`);
  check(/version plus récente/.test(await toast(h)), 'l\'hôte est prévenu qu\'il doit recharger');
  const older = await open('Ancien', { version: 1 });
  await older.fill('#code', code);
  await older.click('#btn-join');
  await older.waitForURL(/maj=/, { timeout: 8000 }).catch(() => {});
  await older.waitForLoadState('load');
  await sleep(500);
  check(/mis à jour/.test(await older.textContent('#home-err')), 'client trop ancien : la page se recharge toute seule');
  check(await older.inputValue('#code') === code && room(older) === code && !/maj=/.test(older.url()), 'après la mise à jour, le code est prêt et l\'adresse est propre');
  await h.context().close(); await newer.context().close(); await older.context().close();
}

console.log('Adresse de la page');
{
  const [h, code] = await host('Hôte', { extra: '&room=WXYZ' });
  check(room(h) === code, `vieux lien ?room=WXYZ puis je crée : l'adresse devient ${room(h)} (code ${code})`);
  const p = await open('Moi', { extra: '&room=' + code });
  check(await join(p) === 'ok', 'rejoindre via le lien');
  check(room(p) === code, 'adresse = code de la partie rejointe');
  await p.click('#btn-leave');
  await p.waitForSelector('#home:not(.hidden)');
  check(room(p) === null, 'après avoir quitté, l\'adresse n\'a plus de code');
  await p.click('#btn-host');
  await p.waitForFunction(() => /^[A-Z]{4}$/.test(document.getElementById('lobby-code').textContent));
  const mine = await p.textContent('#lobby-code');
  check(room(p) === mine && mine !== code, `je crée ma partie : adresse ${room(p)} = code ${mine}`);
  await h.context().close(); await p.context().close();
}

console.log('L\'hôte perd le serveur de mise en relation');
{
  const [h, code] = await host('Hôte');
  const a = await open('Ami1');
  check(await join(a, code) === 'ok', 'Ami1 rejoint');
  await h.click('#btn-start'); await sleep(1500);
  // Coupure, puis le serveur refuse la réinscription (« code déjà pris ») : un intrus garde le code un moment
  await h.evaluate(() => window.__ptp.G.net.room.disconnect());
  const squat = await open('Intrus');
  await squat.evaluate(c => { window.sq = new Peer('petopotames-v1-' + c, { host: '127.0.0.1', port: 9000, path: '/', secure: false }); }, code);
  await h.waitForFunction(() => /Connexion au serveur perdue/.test(document.getElementById('toast').textContent), null, { timeout: 15000 }).catch(() => {});
  check(await h.evaluate(() => window.__ptp.G.code) === code && (await h.textContent('#hud-code')).endsWith(code), 'le code de la partie ne change pas');
  check(/Connexion au serveur perdue/.test(await toast(h)), 'l\'hôte est prévenu que personne ne peut rejoindre');
  check(await a.evaluate(() => window.__ptp.G.role === 'client' && window.__ptp.G.phase === 'game'), 'Ami1 joue toujours avec l\'hôte');
  check(await h.evaluate(() => window.__ptp.G.roster.length) === 2, 'l\'hôte voit toujours Ami1');
  await squat.evaluate(() => window.sq.destroy());
  await h.waitForFunction(() => /Connexion au serveur retrouvée/.test(document.getElementById('toast').textContent), null, { timeout: 20000 }).catch(() => {});
  check(/retrouvée/.test(await toast(h)), 'le code est récupéré dès qu\'il est libre');
  const b = await open('Moi');
  check(await join(b, code) === 'ok', 'un nouveau joueur peut rejoindre avec le même code');
  check(await h.evaluate(() => window.__ptp.G.roster.length) === 3, 'les 3 joueurs sont dans la même partie');
  // Coupure simple (veille du téléphone)
  await h.evaluate(() => window.__ptp.G.net.room.socket._socket.close());
  await sleep(4000);
  const c = await open('Quatre');
  check(await join(c, code) === 'ok', 'après une coupure simple, on peut toujours rejoindre');
  for (const p of [h, a, squat, b, c]) await p.context().close();
}

console.log('Connexion directe impossible');
{
  const [h, code] = await host('Hôte');
  const p = await open('Bloqué', { extra: '&peerrelay=1' });
  const t0 = Date.now();
  const r = await join(p, code);
  check(/n'arrive pas à se connecter à celui de l'hôte/.test(r), `message clair en ${((Date.now() - t0) / 1000).toFixed(0)} s : « ${r} »`);
  const q = await open('Rien');
  const r2 = await join(q, 'ZZZZ');
  check(/introuvable/.test(r2), `code inexistant : « ${r2} »`);
  await h.context().close(); await p.context().close(); await q.context().close();
}

if (errors.length) { console.log('Erreurs de page :'); for (const e of errors) console.log('  ' + e); }
await browser.close();
console.log(fails || errors.length ? `\n${fails} échec(s), ${errors.length} erreur(s)` : '\nTout est bon.');
process.exit(fails || errors.length ? 1 : 0);
