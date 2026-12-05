// Vérifie qu'aucun panneau ne masque un élément de jeu (danger, bouton, objet…).
// Les panneaux sont purement décoratifs (la simulation les ignore) : le seul risque est de CACHER quelque chose.
import { T } from '../js/level.js';
const SEE = '^v~XYGabcABCEFWMI=';   // tuiles qu'il faut voir
export function signProblems(L) {
  const out = [];
  const items = [
    ...(L.beans || []).map(p => ['haricot', p]), ...(L.goldBeans || []).map(p => ['haricot doré', p]),
    ...(L.chilis || []).map(p => ['piment', p]), ...(L.potions || []).map(p => ['potion', p]),
    ...(L.melons || []).map(p => ['melon', p]), ...(L.crates || []).map(p => ['caisse', p]),
    ...(L.bears || []).map(p => ['ours', p]), ...(L.checkpoints || []).slice(1).map(p => ['drapeau', { x: p.x, y: p.y - 10 }]),
    ['arrivée', L.exit],
  ];
  for (const s of L.signs) {
    const hw = (s.text.length * 8.2 + 16) / 2, x0 = s.x - hw, x1 = s.x + hw, y0 = s.y - 13, y1 = s.y + 13;
    for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++) for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) {
      const ch = (L.tiles[ty] || '')[tx];
      if (ch && SEE.includes(ch)) out.push(`« ${s.text} » cache la tuile '${ch}' (${tx},${ty})`);
    }
    for (const [n, p] of items) if (p && p.x > x0 - 14 && p.x < x1 + 14 && p.y > y0 - 14 && p.y < y1 + 14) out.push(`« ${s.text} » cache ${n} (${(p.x / T) | 0},${(p.y / T) | 0})`);
  }
  // Deux panneaux qui se chevauchent sont illisibles
  const box = s => { const hw = (s.text.length * 8.2 + 16) / 2; return [s.x - hw, s.x + hw, s.y - 13, s.y + 13]; };
  L.signs.forEach((a, i) => L.signs.slice(i + 1).forEach(b => {
    const A = box(a), B = box(b);
    if (A[0] < B[1] && B[0] < A[1] && A[2] < B[3] && B[2] < A[3]) out.push(`« ${a.text} » chevauche « ${b.text} »`);
  }));
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { LEVELS, RIVER_START } = await import('../js/levels.js');
  let n = 0;
  for (let i = 0; i < RIVER_START; i++) { const L = LEVELS[i](); for (const p of signProblems(L)) { console.log(i + 1, L.name, ':', p); n++; } }
  console.log(n ? `${n} problème(s)` : 'Aucun panneau ne cache rien');
}
