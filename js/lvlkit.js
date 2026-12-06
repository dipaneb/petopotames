// Outils pour dessiner les niveaux de plateformes.
import { T } from './level.js?v=11';

export function builder(W, H) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill('.'));
  const vents = [], movers = [], zones = [];
  const B = {
    g, vents, movers, zones,
    // Zone spéciale (en cases) : 'moon' gravité faible, 'flip' gravité inversée, 'water' eau (on nage, attention à l'air)
    zone(kind, tx0, ty0, tx1, ty1) { zones.push({ kind, x0: tx0 * T, y0: ty0 * T, x1: (tx1 + 1) * T, y1: (ty1 + 1) * T }); },
    fill(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; },
    set(x, y, c) { g[y][x] = c; },
    // Ventilo posé en (x0..x1, y) qui souffle sur h cases au-dessus
    vent(x0, x1, y, h) { B.fill(x0, y, x1, y, 'W'); vents.push({ x0: x0 * T, x1: (x1 + 1) * T, top: (y - h) * T, bot: y * T }); },
    // Plateforme mobile de w cases, dont le dessus va de la case (tx0, ty0) à (tx1, ty1)
    mover(tx0, ty0, tx1, ty1, w, period, phase = 0) {
      movers.push({ x0: (tx0 + w / 2) * T, y0: ty0 * T + 10, x1: (tx1 + w / 2) * T, y1: ty1 * T + 10, hw: w * T / 2, hh: 10, period, phase });
    },
    done() { return g.map(r => r.join('')); },
  };
  B.fill(0, 0, 0, H - 1, '#'); B.fill(W - 1, 0, W - 1, H - 1, '#');
  return B;
}
export const c = (cx, cy) => ({ x: cx * T + T / 2, y: cy * T + T / 2 });
export const torches = tiles => {
  const out = [];
  tiles.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'F') out.push(c(x, y)); }));
  return out;
};

// Ennemis
// Bousier qui patrouille sur le sol de la rangée `row`, entre les cases x0 et x1
export const beetle = (x0, x1, row, speed = 70) => ({ kind: 'beetle', x: x0 * T + T / 2, y: row * T - 16, x0: x0 * T + T / 2, x1: x1 * T + T / 2, speed });
// Guêpe qui vole autour de la case (x, y) : ax / ay = amplitude en cases
export const wasp = (x, y, ax = 0, ay = 2, period = 4, ph = 0) => ({ kind: 'wasp', ...c(x, y), ax: ax * T, ay: ay * T, period, ph });
// Canon posé dans la case (x, y) qui tire dans la direction (dx, dy)
export const cannon = (x, y, dx, dy, period = 2.5, phase = 0, speed = 260) => ({ ...c(x, y), dx, dy, period, phase, speed });
