// Plein écran : automatique en cliquant Solo / Créer / Rejoindre (Android, PC, iPad),
// et sur iPhone (Safari ne le permet pas) le conseil d'installer le jeu sur l'écran d'accueil.
// Lancer d'abord : npm run serve
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const URL = 'http://127.0.0.1:8080/?peerhost=127.0.0.1&peerport=9000';
const errors = [];
let fails = 0;
function check(c, m) { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; }
const browser = await chromium.launch();
async function open(opts, init) {
  const ctx = await browser.newContext(opts);
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(URL);
  await p.evaluate(() => localStorage.setItem('ptp-tips', JSON.stringify(['start', 'river'])));
  return p;
}
const full = p => p.evaluate(() => !!document.fullscreenElement);

console.log('Android / PC');
{
  const p = await open({ ...devices['Pixel 7'] });
  check(await p.isHidden('#install'), 'pas de conseil d\'installation');
  await p.click('#btn-solo'); await p.waitForTimeout(500);
  check(await full(p), 'Solo met en plein écran');
  await p.close();
  const pc = await open({ viewport: { width: 1280, height: 720 } });
  await pc.click('#btn-settings'); await pc.uncheck('#set-full'); await pc.click('#set-ok');
  await pc.click('#btn-solo'); await pc.waitForTimeout(500);
  check(!(await full(pc)), 'désactivable dans 🎨 Personnaliser');
  await pc.close();
}

console.log('iPhone (Safari : pas de plein écran possible)');
{
  const noFs = () => { Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false }); Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false }); };
  const p = await open({ ...devices['iPhone 13 landscape'] }, noFs);
  check(await p.isVisible('#install'), 'conseil d\'installation affiché');
  check(/écran d'accueil/.test(await p.textContent('#install')), 'il explique « Sur l\'écran d\'accueil »');
  await p.click('#install-x');
  await p.reload();
  check(await p.isHidden('#install'), 'une fois fermé, il ne revient plus');
  await p.click('#btn-solo'); await p.waitForTimeout(400);
  await p.click('#btn-menu');
  check(/installer/.test(await p.textContent('#m-full')), 'menu : « Plein écran : installer le jeu »');
  check(await p.evaluate(() => document.getElementById('set-full-row').classList.contains('hidden')), 'option « plein écran automatique » cachée (inutile ici)');
  await p.close();
}

console.log('Installation');
{
  const p = await open({ viewport: { width: 800, height: 600 } });
  const m = await p.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); return r.json(); });
  check(m.display === 'fullscreen' && m.icons.length >= 2, 'manifeste : plein écran + icônes');
  const ok = await p.evaluate(async () => (await Promise.all(['icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'].map(u => fetch(u)))).every(r => r.ok));
  check(ok, 'icônes en ligne');
  await p.close();
}

if (errors.length) { console.log('Erreurs de page :'); for (const e of errors) console.log('  ' + e); }
await browser.close();
console.log(fails || errors.length ? `\n${fails} échec(s), ${errors.length} erreur(s)` : '\nTout est bon.');
process.exit(fails || errors.length ? 1 : 0);
