function fleur(g, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.beginPath();
  g.moveTo(0, -1);
  g.bezierCurveTo(0.28, -0.7, 0.28, -0.25, 0.08, 0.05);
  g.lineTo(-0.08, 0.05);
  g.bezierCurveTo(-0.28, -0.25, -0.28, -0.7, 0, -1);
  g.moveTo(0.1, 0.0); g.bezierCurveTo(0.35, -0.5, 0.95, -0.35, 0.7, 0.1); g.bezierCurveTo(0.62, -0.12, 0.4, -0.1, 0.25, 0.15); g.closePath();
  g.moveTo(-0.1, 0.0); g.bezierCurveTo(-0.35, -0.5, -0.95, -0.35, -0.7, 0.1); g.bezierCurveTo(-0.62, -0.12, -0.4, -0.1, -0.25, 0.15); g.closePath();
  g.rect(-0.42, 0.12, 0.84, 0.13);
  g.moveTo(-0.08, 0.25); g.lineTo(0.08, 0.25); g.lineTo(0.18, 0.75); g.lineTo(0, 0.6); g.lineTo(-0.18, 0.75); g.closePath();
  g.fill(); g.restore();
}
export function drawFlag(code, W = 300, H = 200) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  if (code === 'ESP') {
    g.fillStyle = '#AA151B'; g.fillRect(0, 0, W, H); g.fillStyle = '#F1BF00'; g.fillRect(0, H / 4, W, H / 2);
    // simplified coat of arms
    const x = W * 0.3, y = H * 0.52, s = H * 0.16;
    g.fillStyle = '#AA151B'; g.fillRect(x - s * 0.62, y - s * 0.75, s * 1.24, s * 1.5);
    g.fillStyle = '#c8a24a'; g.fillRect(x - s * 0.62, y - s * 0.75, s * 0.62, s * 0.75); g.fillRect(x, y, s * 0.62, s * 0.75);
    g.fillStyle = '#AA151B'; g.beginPath(); g.arc(x, y + s * 0.75, s * 0.62, 0, Math.PI); g.fill();
    g.strokeStyle = '#5a3d10'; g.lineWidth = 2; g.strokeRect(x - s * 0.62, y - s * 0.75, s * 1.24, s * 1.5);
    g.fillStyle = '#d9a400'; g.beginPath(); g.moveTo(x - s * 0.6, y - s * 0.8); g.lineTo(x - s * 0.5, y - s * 1.15); g.lineTo(x - s * 0.2, y - s * 0.95); g.lineTo(x, y - s * 1.25); g.lineTo(x + s * 0.2, y - s * 0.95); g.lineTo(x + s * 0.5, y - s * 1.15); g.lineTo(x + s * 0.6, y - s * 0.8); g.closePath(); g.fill();
    g.fillStyle = '#e8e2d0'; g.fillRect(x - s * 1.05, y - s * 0.7, s * 0.2, s * 1.5); g.fillRect(x + s * 0.85, y - s * 0.7, s * 0.2, s * 1.5);
  } else if (code === 'FRA') {
    ['#002654', '#FFFFFF', '#ED2939'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 3, 0, W / 3 + 1, H); });
  } else if (code === 'BURG') { // Spanish Habsburg-era Cross of Burgundy
    g.fillStyle = '#f4efe2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#b3141c'; g.lineWidth = H * 0.13; g.lineCap = 'round';
    for (const [a, b] of [[[0.08, 0.1], [0.92, 0.9]], [[0.92, 0.1], [0.08, 0.9]]]) {
      g.beginPath(); g.moveTo(a[0] * W, a[1] * H); g.lineTo(b[0] * W, b[1] * H); g.stroke();
      for (let k = 1; k < 6; k++) { const t = k / 6, px = (a[0] + (b[0] - a[0]) * t) * W, py = (a[1] + (b[1] - a[1]) * t) * H; g.fillStyle = '#b3141c'; g.beginPath(); g.arc(px + (k % 2 ? 1 : -1) * H * 0.06, py, H * 0.045, 0, 7); g.fill(); }
    }
  } else if (code === 'FROY') { // French royal: gold fleurs-de-lis on blue
    g.fillStyle = '#1d3f9a'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2c230';
    [[0.3, 0.3], [0.7, 0.3], [0.5, 0.72]].forEach(p => fleur(g, p[0] * W, p[1] * H, H * 0.2));
  } else if (code === 'NONE') { g.fillStyle = '#eee'; g.fillRect(0, 0, W, H); }
  return cv;
}
export { fleur };
