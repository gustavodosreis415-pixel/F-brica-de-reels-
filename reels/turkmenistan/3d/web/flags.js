// Simple procedural national flags drawn on a canvas (3:2)
function star(g, cx, cy, r, n = 5, rot = -Math.PI / 2, inner = 0.4) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * inner : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function hstripes(g, W, H, cols) { cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * H / cols.length, W, H / cols.length + 1); }); }
function vstripes(g, W, H, cols) { cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / cols.length, 0, W / cols.length + 1, H); }); }
function unionJack(g, w, h) {
  g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.strokeStyle = '#fff'; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.strokeStyle = '#C8102E'; g.lineWidth = h * 0.07; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(w * 0.42, 0, w * 0.16, h); g.fillRect(0, h * 0.37, w, h * 0.26);
  g.fillStyle = '#C8102E'; g.fillRect(w * 0.455, 0, w * 0.09, h); g.fillRect(0, h * 0.42, w, h * 0.16);
  g.restore();
}
function mapleLeaf(g, cx, cy, s) {
  const P = [[0, -1], [0.12, -0.72], [0.3, -0.78], [0.24, -0.38], [0.55, -0.62], [0.5, -0.45], [0.82, -0.5], [0.7, -0.22], [0.86, -0.12], [0.45, 0.18], [0.5, 0.36], [0.06, 0.3], [0.06, 0.72], [-0.06, 0.72], [-0.06, 0.3], [-0.5, 0.36], [-0.45, 0.18], [-0.86, -0.12], [-0.7, -0.22], [-0.82, -0.5], [-0.5, -0.45], [-0.55, -0.62], [-0.24, -0.38], [-0.3, -0.78], [-0.12, -0.72]];
  g.beginPath(); P.forEach(p => g.lineTo(cx + p[0] * s, cy + p[1] * s)); g.closePath(); g.fill();
}
export function drawFlag(code, W = 300, H = 200) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  switch (code) {
    case 'BRA':
      g.fillStyle = '#009C3B'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#FFDF00'; g.beginPath(); g.moveTo(W * 0.08, H / 2); g.lineTo(W / 2, H * 0.1); g.lineTo(W * 0.92, H / 2); g.lineTo(W / 2, H * 0.9); g.closePath(); g.fill();
      g.fillStyle = '#002776'; g.beginPath(); g.arc(W / 2, H / 2, H * 0.24, 0, 7); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = H * 0.035; g.beginPath(); g.arc(W / 2 - H * 0.05, H * 0.95, H * 0.5, -1.95, -0.95); g.stroke();
      g.fillStyle = '#fff'; [[0.45, 0.6], [0.55, 0.62], [0.5, 0.68], [0.42, 0.66], [0.58, 0.55]].forEach(p => star(g, W * p[0], H * p[1], 4));
      break;
    case 'USA': {
      for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#B22234'; g.fillRect(0, i * H / 13, W, H / 13 + 1); }
      g.fillStyle = '#3C3B6E'; g.fillRect(0, 0, W * 0.4, H * 7 / 13);
      g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) star(g, W * 0.4 * ((c + (r % 2 ? 1 : 0.5)) / 6), H * 7 / 13 * ((r + 0.6) / 9.4), 4.5);
      break; }
    case 'AUS':
      g.fillStyle = '#012169'; g.fillRect(0, 0, W, H); unionJack(g, W / 2, H / 2);
      g.fillStyle = '#fff'; star(g, W * 0.25, H * 0.75, H * 0.12, 7, -Math.PI / 2, 0.45);
      [[0.75, 0.82, 10], [0.62, 0.45, 9], [0.75, 0.2, 9], [0.87, 0.4, 9], [0.8, 0.53, 5]].forEach(p => star(g, W * p[0], H * p[1], p[2], 7, -Math.PI / 2, 0.45));
      break;
    case 'CAN':
      g.fillStyle = '#D52B1E'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(W * 0.25, 0, W * 0.5, H);
      g.fillStyle = '#D52B1E'; mapleLeaf(g, W / 2, H * 0.5, H * 0.38);
      break;
    case 'DNK':
      g.fillStyle = '#C8102E'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(W * 0.3, 0, W * 0.12, H); g.fillRect(0, H * 0.42, W, H * 0.16);
      break;
    case 'GRL':
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H / 2); g.fillStyle = '#C8102E'; g.fillRect(0, H / 2, W, H / 2);
      g.beginPath(); g.arc(W * 0.37, H / 2, H * 0.3, Math.PI, 0); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.37, H / 2, H * 0.3, 0, Math.PI); g.fill();
      break;
    case 'RUS': hstripes(g, W, H, ['#fff', '#0039A6', '#D52B1E']); break;
    case 'COL':
      g.fillStyle = '#FCD116'; g.fillRect(0, 0, W, H / 2); g.fillStyle = '#003893'; g.fillRect(0, H / 2, W, H / 4); g.fillStyle = '#CE1126'; g.fillRect(0, H * 0.75, W, H / 4);
      break;
    case 'VEN':
      hstripes(g, W, H, ['#FFCC00', '#00247D', '#CF142B']); g.fillStyle = '#fff';
      for (let i = 0; i < 8; i++) { const a = Math.PI * (1.15 + i * 0.7 / 7); star(g, W / 2 + Math.cos(a) * H * 0.26, H * 0.62 + Math.sin(a) * H * 0.26, 6); }
      break;
    case 'MEX':
      vstripes(g, W, H, ['#006847', '#fff', '#CE1126']);
      g.fillStyle = '#8c5a2b'; g.beginPath(); g.ellipse(W / 2, H / 2, H * 0.14, H * 0.12, 0, 0, 7); g.fill();
      g.fillStyle = '#2e7d32'; g.beginPath(); g.ellipse(W / 2, H * 0.64, H * 0.16, H * 0.04, 0, 0, Math.PI); g.fill();
      break;
    case 'CHN':
      g.fillStyle = '#DE2910'; g.fillRect(0, 0, W, H); g.fillStyle = '#FFDE00'; star(g, W * 0.17, H * 0.27, H * 0.15);
      [[0.33, 0.1], [0.4, 0.2], [0.4, 0.35], [0.33, 0.45]].forEach(p => star(g, W * p[0], H * p[1], H * 0.05));
      break;
    case 'IND':
      hstripes(g, W, H, ['#FF9933', '#fff', '#138808']); g.strokeStyle = '#000080'; g.lineWidth = 3;
      g.beginPath(); g.arc(W / 2, H / 2, H * 0.13, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + Math.cos(a) * H * 0.13, H / 2 + Math.sin(a) * H * 0.13); g.stroke(); }
      break;
    case 'ARG':
      hstripes(g, W, H, ['#74ACDF', '#fff', '#74ACDF']); g.fillStyle = '#F6B40E'; star(g, W / 2, H / 2, H * 0.11, 16, 0, 0.6);
      break;
    case 'TKM': {
      g.fillStyle = '#00843D'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#c8102e'; g.fillRect(W * .12, 0, W * .2, H);
      for (let i = 0; i < 5; i++) { const cy = H * (.1 + i * .2), cx = W * .22;
        g.fillStyle = '#f2e6c8'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; g.lineTo(cx + Math.cos(a) * W * .08, cy + Math.sin(a) * H * .085); } g.fill();
        g.fillStyle = '#c8102e'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; g.lineTo(cx + Math.cos(a) * W * .055, cy + Math.sin(a) * H * .055); } g.fill();
        g.fillStyle = '#e89a2a'; g.fillRect(cx - W * .03, cy - H * .022, W * .06, H * .044); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(W * .43, H * .2, H * .12, 0, 7); g.fill();
      g.fillStyle = '#00843D'; g.beginPath(); g.arc(W * .46, H * .175, H * .112, 0, 7); g.fill();
      g.fillStyle = '#fff'; [[.51, .12], [.555, .19], [.55, .28], [.5, .33], [.44, .35]].forEach(p => star(g, W * p[0], H * p[1], H * .035));
      break; }
    case 'TKMX': break;
    case 'SAKHA':
      g.fillStyle = '#4f9fd8'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.fillRect(0, H * 0.7, W, H * 0.08); g.fillStyle = '#d7262e'; g.fillRect(0, H * 0.78, W, H * 0.07); g.fillStyle = '#2b9a3e'; g.fillRect(0, H * 0.85, W, H * 0.15);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H * 0.36, H * 0.17, 0, 7); g.fill();
      break;
    default: g.fillStyle = '#ccc'; g.fillRect(0, 0, W, H);
  }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);
  return cv;
}
