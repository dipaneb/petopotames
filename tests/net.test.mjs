// Réseau : messages de version et cohérence des numéros de version
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION, versionMsg } from '../js/net.js';

test('le message de version dit qui doit recharger', () => {
  assert.match(versionMsg(8, 9), /Ta version du jeu est ancienne/);
  assert.match(versionMsg(9, 8), /L'hôte a une ancienne version.*LUI qui doit recharger/);
});

test('version.json et les ?v= des imports suivent VERSION', () => {
  assert.equal(JSON.parse(readFileSync(new URL('../version.json', import.meta.url))).v, VERSION);
  const files = ['index.html', ...readdirSync(new URL('../js', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'js/' + f),
    ...readdirSync(new URL('../js/river', import.meta.url)).map(f => 'js/river/' + f)];
  for (const f of files) {
    for (const m of readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/\?v=(\d+)/g)) assert.equal(+m[1], VERSION, f);
  }
});
