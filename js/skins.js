// Personnalisation des hippos : couleurs et accessoires (vue de côté et vue de dessus).
export const COLORS = ['#ff8fb1', '#6ec6ff', '#8be07a', '#ffc857', '#b18cff', '#ff9f5a', '#5fe0d0', '#c9c9d4', '#a47b5c', '#ff5d5d'];
export const COLOR_NAMES = ['Rose', 'Bleu', 'Vert', 'Jaune', 'Violet', 'Orange', 'Turquoise', 'Gris', 'Marron', 'Rouge'];
export const HATS = [
  { id: 'none', name: 'Rien' },
  { id: 'cap', name: 'Casquette' },
  { id: 'tophat', name: 'Haut-de-forme' },
  { id: 'crown', name: 'Couronne' },
  { id: 'bow', name: 'Nœud' },
  { id: 'flower', name: 'Fleur' },
  { id: 'viking', name: 'Viking' },
  { id: 'pirate', name: 'Pirate' },
  { id: 'party', name: 'Fête' },
  { id: 'glasses', name: 'Lunettes' },
];

export function colorOf(roster, id) {
  const p = roster.find(p => p.id === id);
  return COLORS[p && COLORS[p.color] ? p.color : 0];
}
export function hatOf(roster, id) {
  const p = roster.find(p => p.id === id);
  return p && p.hat || 'none';
}

// Vue de côté : repère local du hippo (regarde vers +x), tête centrée en (14, -5), rayon ~11
export function drawHatSide(ctx, hat) {
  if (!hat || hat === 'none') return;
  ctx.save();
  switch (hat) {
    case 'cap':
      ctx.fillStyle = '#e53935';
      ctx.beginPath(); ctx.arc(14, -12, 10, Math.PI, 0); ctx.fill();
      ctx.fillRect(14, -13, 16, 3.5);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14, -22, 2, 0, 7); ctx.fill();
      break;
    case 'tophat':
      ctx.fillStyle = '#222';
      ctx.fillRect(2, -16, 24, 4);
      ctx.fillRect(6, -36, 16, 21);
      ctx.fillStyle = '#e53935'; ctx.fillRect(6, -21, 16, 4);
      break;
    case 'crown':
      ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#c99a00'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -13); ctx.lineTo(4, -25); ctx.lineTo(9, -19); ctx.lineTo(14, -28); ctx.lineTo(19, -19); ctx.lineTo(24, -25); ctx.lineTo(24, -13);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(14, -17, 2, 0, 7); ctx.fill();
      break;
    case 'bow':
      ctx.fillStyle = '#ff4f9a';
      ctx.beginPath(); ctx.moveTo(10, -17); ctx.lineTo(1, -24); ctx.lineTo(2, -11); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -17); ctx.lineTo(19, -24); ctx.lineTo(18, -11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c2185b'; ctx.beginPath(); ctx.arc(10, -17, 3, 0, 7); ctx.fill();
      break;
    case 'flower':
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(7 + Math.cos(a) * 5, -18 + Math.sin(a) * 5, 3.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.arc(7, -18, 3.2, 0, 7); ctx.fill();
      break;
    case 'viking':
      ctx.fillStyle = '#f4ecd8';
      ctx.beginPath(); ctx.moveTo(4, -15); ctx.quadraticCurveTo(-6, -20, -4, -32); ctx.quadraticCurveTo(0, -22, 8, -19); ctx.fill();
      ctx.beginPath(); ctx.moveTo(24, -15); ctx.quadraticCurveTo(34, -20, 32, -32); ctx.quadraticCurveTo(28, -22, 20, -19); ctx.fill();
      ctx.fillStyle = '#9aa4ad';
      ctx.beginPath(); ctx.arc(14, -12, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#6f7880'; ctx.fillRect(3, -14, 22, 3);
      break;
    case 'pirate':
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.moveTo(-2, -13); ctx.quadraticCurveTo(14, -36, 30, -13); ctx.quadraticCurveTo(14, -19, -2, -13); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14, -22, 2.6, 0, 7); ctx.fill();
      ctx.fillRect(12.5, -19.5, 3, 1.5);
      break;
    case 'party': {
      ctx.fillStyle = '#7c4dff';
      ctx.beginPath(); ctx.moveTo(6, -14); ctx.lineTo(13, -38); ctx.lineTo(21, -14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(8.5, -22); ctx.lineTo(18.5, -22); ctx.moveTo(10.5, -30); ctx.lineTo(16, -30); ctx.stroke();
      ctx.fillStyle = '#ff4f9a'; ctx.beginPath(); ctx.arc(13, -39, 3.5, 0, 7); ctx.fill();
      break;
    }
    case 'glasses':
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.ellipse(17, -8, 5.5, 4.2, 0, 0, 7); ctx.fill();
      ctx.fillRect(3, -9.5, 12, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(15, -10.5, 3, 1.5);
      break;
  }
  ctx.restore();
}

// Vue de dessus (La Descente) : hippo orienté vers +x, tête centrée en (14, 0)
export function drawHatTop(ctx, hat) {
  if (!hat || hat === 'none') return;
  ctx.save();
  switch (hat) {
    case 'cap':
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(12, 0, 9, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(21, 0, 6, 8, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(12, 0, 2, 0, 7); ctx.fill();
      break;
    case 'tophat':
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(12, 0, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(12, 0, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(12, 0, 6.5, 0, 7); ctx.fill();
      break;
    case 'crown':
      ctx.fillStyle = '#ffd23c'; ctx.strokeStyle = '#c99a00'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 6 : 11; ctx.lineTo(12 + Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'bow':
      ctx.fillStyle = '#ff4f9a';
      ctx.beginPath(); ctx.moveTo(10, -9); ctx.lineTo(4, -16); ctx.lineTo(16, -16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -9); ctx.lineTo(4, -2); ctx.lineTo(16, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c2185b'; ctx.beginPath(); ctx.arc(10, -9, 2.5, 0, 7); ctx.fill();
      break;
    case 'flower':
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(9 + Math.cos(a) * 4.5, -8 + Math.sin(a) * 4.5, 3, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.arc(9, -8, 2.8, 0, 7); ctx.fill();
      break;
    case 'viking':
      ctx.fillStyle = '#f4ecd8';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(10, s * 7); ctx.quadraticCurveTo(8, s * 20, 0, s * 22); ctx.quadraticCurveTo(6, s * 14, 14, s * 6); ctx.fill(); }
      ctx.fillStyle = '#9aa4ad'; ctx.beginPath(); ctx.arc(12, 0, 9.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#6f7880'; ctx.fillRect(11, -9, 2.5, 18);
      break;
    case 'pirate':
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(4, -15); ctx.lineTo(6, 15); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(10, 0, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(11, 0, 2.5, 0, 7); ctx.fill();
      break;
    case 'party':
      ctx.fillStyle = '#7c4dff'; ctx.beginPath(); ctx.arc(12, 0, 8.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(12, 0, 5, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ff4f9a'; ctx.beginPath(); ctx.arc(12, 0, 2.6, 0, 7); ctx.fill();
      break;
    case 'glasses':
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.ellipse(17, -5, 3.5, 4.5, 0, 0, 7); ctx.ellipse(17, 5, 3.5, 4.5, 0, 0, 7); ctx.fill();
      ctx.fillRect(16, -1, 2, 2);
      break;
  }
  ctx.restore();
}
