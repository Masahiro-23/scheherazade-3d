// Façades dessinées à la main (canvas) posées sur les vrais volumes des bâtiments, et sols de rue.
// Rien n'est une primitive : ce sont des textures peintes, plaquées en coordonnées du monde sur les
// murs réels (1 travée = 3,5 m de large, rez-de-chaussée 3,6 m puis étages de 3,2 m).
// Le canal alpha dit « détail peint » (alpha 1) ou « enduit du mur » (alpha 0) : l'enduit prend la
// couleur de la palette de la ville, différente d'un bâtiment à l'autre.
import * as THREE from 'three';

export const BAY = 3.5, GROUND_H = 3.6, FLOOR_H = 3.2, VARIANTS = 4;
const T = 256; // pixels par travée

export const STYLE_OF = { ma: 'medina', dz: 'medina', tn: 'sidibou', shibuya: 'tokyo', daimon: 'tokyo', eiffel: 'paris', sn: 'dakar', de: 'munich', gb: 'london' };

// --- petits outils de dessin (trait encré, comme une illustration) ---
const INK = 'rgba(52,34,40,0.9)';
function R(g, x, y, w, h, fill, line = INK, lw = 2) { g.fillStyle = fill; g.fillRect(x, y, w, h); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); } }
function arch(g, x, y, w, h, fill, line = INK, lw = 3, pointed = false) {
  g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2);
  if (pointed) { g.quadraticCurveTo(x, y, x + w / 2, y - w * 0.08); g.quadraticCurveTo(x + w, y, x + w, y + w / 2); } else g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w, y + h); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); }
}
function win(g, x, y, w, h, { frame = '#f4efe6', glass = '#5d7a96', cols = 2, rows = 2, lit = false, shutters = null, sill = true } = {}) {
  if (shutters) { R(g, x - w * 0.42, y, w * 0.4, h, shutters); R(g, x + w * 1.02, y, w * 0.4, h, shutters); for (let i = 1; i < 6; i++) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(x - w * 0.4, y + (h * i) / 6); g.lineTo(x - w * 0.04, y + (h * i) / 6); g.moveTo(x + w * 1.04, y + (h * i) / 6); g.lineTo(x + w * 1.4, y + (h * i) / 6); g.stroke(); } }
  R(g, x, y, w, h, frame);
  const gx = x + 5, gy = y + 5, gw = w - 10, gh = h - 10;
  const grd = g.createLinearGradient(gx, gy, gx + gw, gy + gh);
  if (lit) { grd.addColorStop(0, '#ffe6a8'); grd.addColorStop(1, '#ffb866'); } else { grd.addColorStop(0, glass); grd.addColorStop(0.55, shade(glass, 1.25)); grd.addColorStop(1, shade(glass, 0.8)); }
  g.fillStyle = grd; g.fillRect(gx, gy, gw, gh);
  g.strokeStyle = frame; g.lineWidth = 4;
  for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(gx + (gw * i) / cols, gy); g.lineTo(gx + (gw * i) / cols, gy + gh); g.stroke(); }
  for (let i = 1; i < rows; i++) { g.beginPath(); g.moveTo(gx, gy + (gh * i) / rows); g.lineTo(gx + gw, gy + (gh * i) / rows); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(gx, gy, gw, gh);
  if (sill) R(g, x - 6, y + h, w + 12, 7, shade(frame, 0.85));
}
function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }
function stripes(g, x, y, w, h, a, b, n = 6) { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(x + (w * i) / n, y, w / n + 1, h); } }
function awning(g, x, y, w, h, a, b) {
  g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + 8, y + h); g.lineTo(x - 8, y + h); g.closePath(); g.clip();
  stripes(g, x - 8, y, w + 16, h, a, b, 7); g.restore();
  for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x - 8 + ((w + 16) * (i + 0.5)) / 7, y + h, (w + 16) / 14, 0, Math.PI); g.fillStyle = i % 2 ? b : a; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
}
function zellige(g, x, y, w, h) {
  const s = 16, cols = ['#1f6fa8', '#f2eee2', '#2f8a5a', '#f2eee2', '#c8902c'];
  R(g, x, y, w, h, '#f2eee2', null);
  for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) {
    g.fillStyle = cols[(i + j * 2) % cols.length];
    g.beginPath(); const cx = x + i * s + s / 2, cy = y + j * s + s / 2; g.moveTo(cx, cy - s / 2); g.lineTo(cx + s / 2, cy); g.lineTo(cx, cy + s / 2); g.lineTo(cx - s / 2, cy); g.closePath(); g.fill();
  }
  g.fillStyle = '#7a3a22'; g.fillRect(x, y, w, 5); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
}
function lattice(g, x, y, w, h, wood = '#6a3e22') {
  R(g, x, y, w, h, shade(wood, 0.55));
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.strokeStyle = wood; g.lineWidth = 3;
  for (let i = -h; i < w + h; i += 10) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + h, y + h); g.moveTo(x + i, y); g.lineTo(x + i - h, y + h); g.stroke(); }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(x, y, w, h);
}
function rug(g, x, y, w, h, a, b, c) {
  R(g, x, y, w, h, a);
  g.fillStyle = b; for (let k = 0; k < 3; k++) { const cy = y + (h * (k + 0.5)) / 3; g.beginPath(); g.moveTo(x + w / 2, cy - h / 8); g.lineTo(x + w * 0.85, cy); g.lineTo(x + w / 2, cy + h / 8); g.lineTo(x + w * 0.15, cy); g.closePath(); g.fill(); }
  g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
  g.fillStyle = '#efe2c2'; for (let i = 0; i < w; i += 5) g.fillRect(x + i, y + h, 2, 6);
}
function pots(g, x, y, n, cols) { for (let i = 0; i < n; i++) { const c = cols[i % cols.length], px = x + i * 22, ph = 20 + ((i * 7) % 10); g.fillStyle = c; g.beginPath(); g.ellipse(px + 9, y - ph / 2, 10, ph / 2, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); g.fillRect(px + 5, y - ph - 4, 8, 5); } }
function lantern(g, x, y, s = 1, glow = true) {
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 20 * s); g.lineTo(x, y); g.stroke();
  if (glow) { const r = g.createRadialGradient(x, y + 14 * s, 2, x, y + 14 * s, 30 * s); r.addColorStop(0, 'rgba(255,214,120,0.85)'); r.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = r; g.fillRect(x - 30 * s, y - 16 * s, 60 * s, 60 * s); }
  g.fillStyle = '#c8962c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9 * s, y + 8 * s); g.lineTo(x + 7 * s, y + 24 * s); g.lineTo(x, y + 30 * s); g.lineTo(x - 7 * s, y + 24 * s); g.lineTo(x - 9 * s, y + 8 * s); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffe9a6'; g.fillRect(x - 4 * s, y + 10 * s, 8 * s, 11 * s);
}
function signV(g, x, y, w, h, bg, fg) { R(g, x, y, w, h, bg); g.fillStyle = fg; for (let i = 0; i < 4; i++) { const cy = y + 10 + (i * (h - 20)) / 4; g.fillRect(x + w * 0.25, cy, w * 0.5, 4); g.fillRect(x + w * 0.45, cy - 4, 4, (h - 20) / 4 - 6); g.fillRect(x + w * 0.28, cy + 10, w * 0.44, 3); } }
function bricks(g, x, y, w, h, a = '#9a4e36', b = '#b5654a') { R(g, x, y, w, h, a, null); g.fillStyle = b; for (let j = 0; j * 10 < h; j++) for (let i = -1; i * 24 < w; i++) g.fillRect(x + i * 24 + (j % 2) * 12 + 1, y + j * 10 + 1, 21, 7); g.globalAlpha = 1; }
function stoneJoints(g, x, y, w, h) { g.strokeStyle = 'rgba(120,100,80,0.35)'; g.lineWidth = 1.5; for (let j = 0; j < h; j += 26) { g.beginPath(); g.moveTo(x, y + j); g.lineTo(x + w, y + j); g.stroke(); } }
function cracks(g, seed) { g.strokeStyle = 'rgba(90,60,40,0.28)'; g.lineWidth = 1.5; let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let k = 0; k < 3; k++) { let x = rnd() * T, y = rnd() * T; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (rnd() - 0.5) * 30; y += rnd() * 18; g.lineTo(x, y); } g.stroke(); } }
function plaster() {} // enduit uni : le grain faisait des points d'encre avec le contour du rendu anime

// --- façades par style : ground[v](g) et upper[v](g), chacune dans un carré T×T ---
const P = {
  medina: {
    ground: [
      (g) => { plaster(g); zellige(g, 0, T - 52, T, 52); arch(g, 70, 70, 116, T - 122, '#5a3220', INK, 3, true); R(g, 82, 120, 92, T - 172, '#7a4a2a'); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { g.fillStyle = '#d8b25a'; g.beginPath(); g.arc(94 + i * 23, 130 + j * 18, 2.5, 0, 7); g.fill(); } lantern(g, 40, 60); },
      (g) => { plaster(g); R(g, 18, 60, T - 36, T - 70, '#3a2418'); awning(g, 10, 40, T - 20, 30, '#c8572a', '#f0d79a'); rug(g, 30, 80, 60, 90, '#a8322a', '#1f4f8a', '#e8c25a'); rug(g, 166, 80, 60, 90, '#1f4f8a', '#c8572a', '#e8c25a'); pots(g, 96, T - 14, 3, ['#b8643a', '#2f6fa8', '#d8a03a']); },
      (g) => { plaster(g); cracks(g, 7); lattice(g, 92, 60, 72, 60); R(g, 84, 120, 88, 8, '#7a4a2a'); zellige(g, 0, T - 40, T, 40); lantern(g, 200, 70); },
      (g) => { plaster(g); R(g, 24, 54, T - 48, T - 62, '#2e1c14'); g.fillStyle = '#6a3e22'; g.fillRect(24, 54, T - 48, 10); for (let i = 0; i < 5; i++) lantern(g, 50 + i * 40, 66, 0.8); for (let i = 0; i < 4; i++) { g.fillStyle = ['#d8642a', '#e8b83a', '#a8322a', '#5a8a3a'][i]; g.beginPath(); g.moveTo(50 + i * 48, T - 10); g.quadraticCurveTo(68 + i * 48, T - 60, 86 + i * 48, T - 10); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); } },
    ],
    upper: [
      (g) => { plaster(g); cracks(g, 3); lattice(g, 96, 70, 64, 90); },
      (g) => { plaster(g); arch(g, 104, 80, 48, 70, '#3a2a24'); R(g, 98, 150, 60, 6, '#7a4a2a'); },
      (g) => { plaster(g); R(g, 60, 150, 136, 10, '#6a3e22'); for (let i = 0; i < 9; i++) R(g, 64 + i * 15, 110, 4, 40, '#6a3e22', null); g.fillStyle = '#6a3e22'; g.fillRect(60, 106, 136, 6); rug(g, 140, 110, 44, 70, '#c8572a', '#1f4f8a', '#e8c25a'); arch(g, 80, 60, 52, 80, '#3a2a24'); },
      (g) => { plaster(g); cracks(g, 11); },
    ],
  },
  sidibou: {
    ground: [
      (g) => { plaster(g, 0.08); arch(g, 74, 70, 108, T - 70, '#2f6fc0', INK, 3); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { g.fillStyle = '#1a1a2a'; g.beginPath(); g.arc(92 + i * 24, 120 + j * 20, 3, 0, 7); g.fill(); } arch(g, 60, 56, 136, 20, 'rgba(0,0,0,0)', '#e8e2d2', 6); },
      (g) => { plaster(g, 0.08); lattice(g, 84, 70, 88, 100, '#2f6fc0'); g.fillStyle = '#d8327a'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(20 + Math.random() * 60, 20 + Math.random() * 90, 6, 0, 7); g.fill(); } g.fillStyle = '#3a8a3a'; for (let i = 0; i < 20; i++) g.fillRect(20 + Math.random() * 60, 20 + Math.random() * 100, 6, 3); },
      (g) => { plaster(g, 0.08); R(g, 30, 70, T - 60, T - 70, '#2f6fc0'); R(g, 50, 90, 70, 90, '#e9eef4'); R(g, 136, 90, 70, 90, '#e9eef4'); pots(g, 60, T - 10, 6, ['#2f6fc0', '#f2f0ea', '#e8b83a']); },
      (g) => { plaster(g, 0.08); },
    ],
    upper: [
      (g) => { plaster(g, 0.08); lattice(g, 96, 60, 64, 90, '#2f6fc0'); arch(g, 90, 46, 76, 20, '#2f6fc0'); },
      (g) => { plaster(g, 0.08); win(g, 100, 70, 56, 76, { frame: '#2f6fc0', glass: '#2a3a5a' }); },
      (g) => { plaster(g, 0.08); g.fillStyle = '#d8327a'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(150 + Math.random() * 90, Math.random() * T, 7, 0, 7); g.fill(); } g.fillStyle = '#3a8a3a'; for (let i = 0; i < 40; i++) g.fillRect(150 + Math.random() * 90, Math.random() * T, 7, 3); },
      (g) => { plaster(g, 0.08); },
    ],
  },
  tokyo: {
    ground: [
      (g) => { R(g, 0, 0, T, T, '#c9c2b8', null); R(g, 10, 60, T - 20, T - 60, '#ffd9a0'); g.fillStyle = 'rgba(255,240,200,0.9)'; g.fillRect(16, 70, T - 32, T - 80); for (let i = 0; i < 4; i++) { R(g, 24 + i * 54, 60, 50, 70, ['#1d2f6a', '#1d2f6a', '#a8222a', '#1d2f6a'][i]); g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(49 + i * 54, 92, 10, 0, 7); g.fill(); } R(g, 0, 26, T, 30, '#a8222a'); g.fillStyle = '#ffe6b0'; for (let i = 0; i < 5; i++) g.fillRect(30 + i * 44, 34, 24, 14); lantern(g, 20, 64, 0.9); },
      (g) => { R(g, 0, 0, T, T, '#b8b4ae', null); R(g, 10, 40, T - 20, T - 40, '#e9f2f4'); stripes(g, 10, 40, T - 20, 26, '#2a9a5a', '#f4f4f0', 2); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) R(g, 24 + i * 56, 90 + j * 50, 46, 40, ['#f4d24a', '#e86a4a', '#4aa8e8', '#9ad84a'][(i + j) % 4], INK, 1.5); },
      (g) => { R(g, 0, 0, T, T, '#a8a6a4', null); R(g, 20, 80, 70, T - 80, '#c8202a'); R(g, 28, 96, 54, 70, '#f4f4f4'); for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) R(g, 32 + i * 12, 100 + k * 22, 9, 16, ['#e84a3a', '#3a8ae8', '#f4c43a', '#4ac87a'][i]); R(g, 100, 80, 70, T - 80, '#2a5ab8'); R(g, 108, 96, 54, 70, '#f4f4f4'); R(g, 186, 60, 60, T - 60, '#5a5650'); g.fillStyle = 'rgba(255,230,180,0.85)'; g.fillRect(192, 70, 48, 90); },
      (g) => { R(g, 0, 0, T, T, '#8e8a86', null); g.fillStyle = '#6e6a66'; for (let i = 0; i < T; i += 8) g.fillRect(14, 50 + i * 0.7, T - 28, 3); R(g, 14, 50, T - 28, T - 50, 'rgba(0,0,0,0)'); signV(g, T - 50, 4, 36, 120, '#f4d24a', '#2a1a1a'); },
    ],
    upper: [
      (g) => { R(g, 0, 0, T, T, '#cfc8c0', null); win(g, 30, 40, 90, 110, { frame: '#e8e4de', glass: '#5a6e86', lit: true, cols: 2, rows: 1, sill: false }); win(g, 140, 40, 90, 110, { frame: '#e8e4de', glass: '#5a6e86', cols: 2, rows: 1, sill: false }); R(g, 150, 160, 50, 34, '#e4e2de'); g.strokeStyle = INK; g.beginPath(); g.arc(175, 177, 12, 0, 7); g.stroke(); },
      (g) => { R(g, 0, 0, T, T, '#bdb4aa', null); for (let j = 0; j < T; j += 32) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, j, T, 2); } win(g, 20, 50, T - 110, 100, { frame: '#d8d4ce', glass: '#6a7e96', cols: 3, rows: 1, lit: true }); signV(g, T - 70, 0, 54, T, '#e8322a', '#fff4e0'); },
      (g) => { R(g, 0, 0, T, T, '#d6cfc4', null); win(g, 40, 50, 176, 100, { frame: '#5a5650', glass: '#4a5e78', cols: 4, rows: 1 }); R(g, 30, 160, 196, 10, '#8e8a86'); for (let i = 0; i < 12; i++) R(g, 32 + i * 16, 150, 3, 12, '#8e8a86', null); },
      (g) => { R(g, 0, 0, T, T, '#9aa4b2', null); for (let i = 0; i < 3; i++) win(g, 18 + i * 80, 40, 60, 120, { frame: '#d8dce4', glass: '#3a4e6a', cols: 1, rows: 2, lit: i === 1, sill: false }); signV(g, 4, 10, 30, 160, '#2a9ae8', '#ffffff'); },
    ],
  },
  paris: {
    ground: [
      (g) => { plaster(g, 0.1); stoneJoints(g, 0, 0, T, T); R(g, 14, 70, T - 28, T - 70, '#3a2a24'); g.fillStyle = 'rgba(255,226,170,0.9)'; g.fillRect(24, 90, T - 48, T - 100); for (let i = 1; i < 4; i++) R(g, 14 + (i * (T - 28)) / 4, 90, 5, T - 90, '#3a2a24', null); awning(g, 8, 50, T - 16, 36, '#a8222a', '#a8222a'); g.fillStyle = '#f4e8c8'; g.font = 'bold 18px serif'; g.fillText('CAFÉ', T / 2 - 26, 74); },
      (g) => { plaster(g, 0.1); stoneJoints(g, 0, 0, T, T); R(g, 14, 50, T - 28, T - 50, '#22406a'); R(g, 30, 90, 90, T - 100, '#f4ead0'); R(g, 136, 90, 90, T - 100, '#f4ead0'); g.fillStyle = '#e8c86a'; g.font = 'bold 16px serif'; g.fillText('BOULANGERIE', 44, 76); for (let i = 0; i < 5; i++) { g.fillStyle = '#c8823a'; g.beginPath(); g.ellipse(50 + i * 16, 200, 7, 20, 0.3, 0, 7); g.fill(); } },
      (g) => { plaster(g, 0.1); stoneJoints(g, 0, 0, T, T); arch(g, 70, 50, 116, T - 50, '#2a3a2a'); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(80 + i * 19, 110); g.lineTo(80 + i * 19, T); g.stroke(); } },
      (g) => { plaster(g, 0.1); stoneJoints(g, 0, 0, T, T); win(g, 70, 60, 116, 150, { frame: '#f2eee4', glass: '#6a86a6', cols: 2, rows: 3 }); },
    ],
    upper: [
      (g) => { plaster(g, 0.08); stoneJoints(g, 0, 0, T, T); win(g, 78, 30, 100, 170, { frame: '#f2eee4', glass: '#6a86a6', cols: 2, rows: 3, sill: false }); R(g, 64, 196, 128, 8, '#1a1a1a', null); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; for (let i = 0; i < 11; i++) { g.beginPath(); g.moveTo(66 + i * 12, 160); g.lineTo(66 + i * 12, 198); g.stroke(); } g.beginPath(); g.moveTo(64, 160); g.lineTo(192, 160); g.stroke(); },
      (g) => { plaster(g, 0.08); stoneJoints(g, 0, 0, T, T); win(g, 78, 40, 100, 150, { frame: '#f2eee4', glass: '#6a86a6', cols: 2, rows: 3, lit: true }); R(g, 70, 26, 116, 10, '#e8e0cc'); },
      (g) => { plaster(g, 0.08); stoneJoints(g, 0, 0, T, T); win(g, 78, 30, 100, 170, { frame: '#f2eee4', glass: '#6a86a6', cols: 2, rows: 3, sill: false }); for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#d8322a' : '#3a8a3a'; g.beginPath(); g.arc(80 + i * 10, 196, 6, 0, 7); g.fill(); } R(g, 74, 200, 108, 14, '#8a5a3a'); },
      (g) => { plaster(g, 0.08); stoneJoints(g, 0, 0, T, T); win(g, 78, 40, 100, 150, { frame: '#f2eee4', glass: '#6a86a6', cols: 2, rows: 3 }); },
    ],
  },
  dakar: {
    ground: [
      (g) => { plaster(g); R(g, 30, 70, T - 60, T - 70, '#3a7ab8'); for (let i = 0; i < 8; i++) R(g, 30, 70 + i * 23, T - 60, 3, '#2a5a8a', null); R(g, 20, 30, T - 40, 32, '#f4d23a'); g.fillStyle = '#c8322a'; g.font = 'bold 20px sans-serif'; g.fillText('BOUTIQUE', 64, 54); },
      (g) => { plaster(g); R(g, 20, 60, T - 40, T - 60, '#2a1c14'); for (let i = 0; i < 5; i++) { g.fillStyle = ['#e8642a', '#2a8a4a', '#f4c43a', '#a8222a', '#2a5ab8'][i]; g.fillRect(30 + i * 40, 80, 30, 120); } awning(g, 14, 40, T - 28, 26, '#2a8a4a', '#f4c43a'); },
      (g) => { plaster(g); cracks(g, 5); R(g, 90, 70, 76, T - 70, '#5a8a4a'); win(g, 20, 80, 50, 60, { frame: '#f4f0e6', glass: '#3a4a5a', shutters: null }); },
      (g) => { plaster(g); cracks(g, 9); },
    ],
    upper: [
      (g) => { plaster(g); win(g, 100, 60, 56, 80, { frame: '#f4f0e6', glass: '#3a4a5a', shutters: '#2a8a6a' }); },
      (g) => { plaster(g); R(g, 50, 150, 156, 8, '#5a5650'); for (let i = 0; i < 13; i++) R(g, 52 + i * 12, 110, 3, 42, '#5a5650', null); win(g, 90, 50, 76, 96, { frame: '#f4f0e6', glass: '#3a4a5a' }); },
      (g) => { plaster(g); cracks(g, 13); win(g, 100, 70, 56, 70, { frame: '#e8e4da', glass: '#2a3a4a', shutters: '#3a6ab8' }); },
      (g) => { plaster(g); },
    ],
  },
  munich: {
    ground: [
      (g) => { plaster(g, 0.1); arch(g, 30, 70, 196, T - 70, '#3a3028'); g.fillStyle = 'rgba(255,226,170,0.9)'; g.fillRect(44, 130, 168, T - 140); },
      (g) => { plaster(g, 0.1); R(g, 20, 60, T - 40, T - 60, '#2a4a3a'); g.fillStyle = 'rgba(255,230,180,0.9)'; g.fillRect(34, 90, T - 68, T - 110); g.fillStyle = '#e8c86a'; g.font = 'bold 16px serif'; g.fillText('BÄCKEREI', 80, 82); },
      (g) => { plaster(g, 0.1); win(g, 80, 70, 96, 120, { frame: '#f4f0e6', glass: '#4a6a86', shutters: '#2a6a3a' }); },
      (g) => { plaster(g, 0.1); R(g, 90, 80, 76, T - 80, '#6a4a2a'); },
    ],
    upper: [
      (g) => { plaster(g, 0.08); win(g, 88, 50, 80, 110, { frame: '#f4f0e6', glass: '#4a6a86', shutters: '#2a6a3a' }); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d8322a' : '#e8642a'; g.beginPath(); g.arc(92 + i * 10, 166, 6, 0, 7); g.fill(); } R(g, 86, 170, 84, 12, '#7a4a2a'); },
      (g) => { plaster(g, 0.08); win(g, 88, 50, 80, 110, { frame: '#f4f0e6', glass: '#4a6a86', lit: true }); },
      (g) => { plaster(g, 0.08); win(g, 88, 50, 80, 110, { frame: '#f4f0e6', glass: '#4a6a86', shutters: '#8a3a2a' }); },
      (g) => { plaster(g, 0.08); win(g, 88, 50, 80, 110, { frame: '#f4f0e6', glass: '#4a6a86' }); },
    ],
  },
  london: {
    ground: [
      (g) => { bricks(g, 0, 0, T, T); R(g, 14, 50, T - 28, T - 50, '#1f3a2a'); g.fillStyle = 'rgba(255,226,170,0.9)'; g.fillRect(28, 90, T - 56, T - 100); R(g, 14, 50, T - 28, 30, '#1a2a1e'); g.fillStyle = '#d8b25a'; g.font = 'bold 15px serif'; g.fillText('TEA ROOM', 84, 71); },
      (g) => { bricks(g, 0, 0, T, T); R(g, 14, 50, T - 28, T - 50, '#5a1a1e'); g.fillStyle = 'rgba(255,226,170,0.9)'; g.fillRect(28, 90, 90, T - 100); R(g, 140, 90, 80, T - 90, '#3a1012'); g.fillStyle = '#d8b25a'; g.font = 'bold 15px serif'; g.fillText('THE CROWN', 80, 71); lantern(g, 236, 60, 0.8); },
      (g) => { bricks(g, 0, 0, T, T); R(g, 80, 60, 96, T - 60, '#1a1a1a'); arch(g, 80, 40, 96, 30, '#f2eee4'); },
      (g) => { bricks(g, 0, 0, T, T); win(g, 80, 60, 96, 130, { frame: '#f4f4f0', glass: '#4a5a6e', cols: 2, rows: 4 }); },
    ],
    upper: [
      (g) => { bricks(g, 0, 0, T, T); win(g, 88, 40, 80, 140, { frame: '#f4f4f0', glass: '#4a5a6e', cols: 2, rows: 4 }); R(g, 82, 30, 92, 12, '#e8e2d4'); },
      (g) => { bricks(g, 0, 0, T, T, '#6a3a2a', '#8a4e3a'); win(g, 88, 40, 80, 140, { frame: '#f4f4f0', glass: '#4a5a6e', cols: 2, rows: 4, lit: true }); },
      (g) => { R(g, 0, 0, T, T, '#e8e2d4', null); stoneJoints(g, 0, 0, T, T); win(g, 88, 40, 80, 140, { frame: '#f4f4f0', glass: '#4a5a6e', cols: 2, rows: 4 }); },
      (g) => { bricks(g, 0, 0, T, T); win(g, 88, 40, 80, 140, { frame: '#f4f4f0', glass: '#4a5a6e', cols: 2, rows: 4 }); },
    ],
  },
};
// styles « enduit » : le mur garde la couleur de la palette ; brique/béton : la peinture couvre tout
const OPAQUE = { tokyo: true, london: true };

const atlasCache = new Map();
export function facadeAtlas(style) {
  if (atlasCache.has(style)) return atlasCache.get(style);
  const S = P[style] || P.medina;
  const c = document.createElement('canvas'); c.width = T * VARIANTS; c.height = T * 2;
  const g = c.getContext('2d');
  for (let row = 0; row < 2; row++) for (let v = 0; v < VARIANTS; v++) {
    g.save(); g.translate(v * T, row * T); g.beginPath(); g.rect(0, 0, T, T); g.clip();
    g.clearRect(0, 0, T, T);
    (row === 0 ? S.ground : S.upper)[v](g);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const out = { tex, opaque: !!OPAQUE[style] };
  atlasCache.set(style, out);
  return out;
}

// Ajoute à un MeshToonMaterial (vertexColors) le placage de façade : attributs fuv (u le long du mur,
// hauteur en m) et fac (variante 0..3, ou -1 = toit / sol de bâtiment : couleur seule).
const GLOW = { tokyo: 1.3, london: 0.6, paris: 0.5, medina: 0.6, munich: 0.4, dakar: 0.3, sidibou: 0.3 };
export function facadeMaterial(style, ramp) {
  const { tex } = facadeAtlas(style);
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.facadeMap = { value: tex };
    sh.uniforms.facadeGlow = { value: GLOW[style] ?? 0.4 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fuv;\nattribute float fac;\nvarying vec2 vFuv;\nvarying float vFac;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFuv = fuv; vFac = fac;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D facadeMap;\nuniform float facadeGlow;\nvarying vec2 vFuv;\nvarying float vFac;\nvec4 facTex = vec4(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vFac > -0.5) {
        float gh = ${GROUND_H.toFixed(2)}, fh = ${FLOOR_H.toFixed(2)};
        float row = vFuv.y < gh ? 0.0 : 1.0;
        float ty = vFuv.y < gh ? vFuv.y / gh : (vFuv.y - gh) / fh;
        vec2 cu = vec2(vFuv.x / ${BAY.toFixed(2)}, ty);
        vec2 f = fract(cu);
        float var = mod(floor(vFac + 0.5) + (row > 0.5 ? floor(cu.y) : 0.0) + floor(cu.x), ${VARIANTS.toFixed(1)});
        vec2 uv = vec2((var + 0.02 + f.x * 0.96) / ${VARIANTS.toFixed(1)}, 1.0 - (row + 0.02 + (1.0 - f.y) * 0.96) / 2.0);
        vec2 dx = dFdx(cu) * vec2(0.96 / ${VARIANTS.toFixed(1)}, -0.48), dy = dFdy(cu) * vec2(0.96 / ${VARIANTS.toFixed(1)}, -0.48);
        vec4 t = textureGrad(facadeMap, uv, dx, dy);
        diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a);
        facTex = t;
      }`)
      // vitrines éclairées, lanternes, enseignes : elles brillent (et le bloom les fait rayonner le soir)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += facTex.rgb * smoothstep(0.72, 0.92, min(facTex.r, facTex.g * 1.12)) * facTex.a * facadeGlow;`);
  };
  m.customProgramCacheKey = () => 'facade-' + style;
  return m;
}

// --- sols : pavés, dalles, asphalte (textures répétées en coordonnées du monde) ---
const groundCache = new Map();
function canvasTex(key, w, h, draw, rep = true) {
  if (groundCache.has(key)) return groundCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  groundCache.set(key, t);
  return t;
}
export const GROUND_OF = { medina: 'cobble', sidibou: 'cobbleWhite', tokyo: 'tiles', paris: 'cobble', dakar: 'earth', munich: 'tiles', london: 'flags' };
// sol (1 répétition = 4 m) : couleur de base = palette.ground, détails par-dessus
export function groundTex(kind, base) {
  return canvasTex('g' + kind + base, 512, 512, (g, w, h) => {
    const b = new THREE.Color(base), hex = (k) => '#' + b.clone().multiplyScalar(k).getHexString();
    g.fillStyle = hex(1); g.fillRect(0, 0, w, h);
    let s = 17; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    if (kind === 'cobble' || kind === 'cobbleWhite') {
      const n = 20, cs = w / n;
      g.fillStyle = hex(0.86); g.fillRect(0, 0, w, h);
      for (let j = 0; j < n; j++) for (let i = 0; i < n + 1; i++) {
        const x = i * cs - (j % 2) * cs / 2, y = j * cs;
        g.fillStyle = hex(0.95 + rnd() * 0.08);
        g.beginPath(); g.roundRect ? g.roundRect(x + 2, y + 2, cs - 4, cs - 4, 7) : g.rect(x + 2, y + 2, cs - 4, cs - 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 5, y + 4, cs - 14, 3);
      }
    } else if (kind === 'tiles' || kind === 'flags') {
      const n = kind === 'tiles' ? 8 : 6, cs = w / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = hex(0.92 + rnd() * 0.14); g.fillRect(i * cs + 1, j * cs + 1, cs - 2, cs - 2); }
      g.strokeStyle = hex(0.7); g.lineWidth = 2;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * cs, 0); g.lineTo(i * cs, h); g.moveTo(0, i * cs); g.lineTo(w, i * cs); g.stroke(); }
    } else {
      for (let i = 0; i < 1500; i++) { g.fillStyle = hex(0.8 + rnd() * 0.35); g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 4); }
    }
  });
}
// route : u = travers (0..1), v = mètres / 8 le long. kind 'car' (asphalte + lignes) ou 'foot' (dalles)
export function roadTex(kind, base) {
  return canvasTex('r' + kind + base, 256, 512, (g, w, h) => {
    const b = new THREE.Color(base), hex = (k) => '#' + b.clone().multiplyScalar(k).getHexString();
    let s = 5; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    if (kind === 'car') {
      g.fillStyle = '#4a4a52'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      g.fillStyle = '#e8e4da'; g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h);
      g.fillStyle = '#f4d24a'; g.fillRect(w / 2 - 3, 40, 6, h / 2 - 80); g.fillRect(w / 2 - 3, h / 2 + 40, 6, h / 2 - 80);
      g.fillStyle = 'rgba(30,30,40,0.35)'; g.beginPath(); g.ellipse(w * 0.3, h * 0.7, 30, 14, 0.2, 0, 7); g.fill(); // flaque
    } else {
      g.fillStyle = hex(0.95); g.fillRect(0, 0, w, h);
      const cs = w / 4;
      for (let j = 0; j < h / cs; j++) for (let i = 0; i < 4; i++) { g.fillStyle = hex(0.86 + rnd() * 0.16); g.fillRect(i * cs + 2 - (j % 2) * cs / 2, j * cs + 2, cs - 4, cs - 4); }
    }
  });
}
export function zebraTex() {
  return canvasTex('zebra', 256, 64, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.fillStyle = '#f2f0ea'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 6, 4, 20, h - 8); }, false);
}
