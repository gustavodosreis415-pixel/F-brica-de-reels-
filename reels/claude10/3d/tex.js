// Texturas procedurales (canvas): tela con trama, nombres bordados, piel, césped, pelota, carteles.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function texFrom(c, srgb = true, repeat) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// Ruido de trama de tejido (punto piqué) sobre el contexto.
function weave(g, w, h, alpha = 0.10, step = 3) {
  for (let y = 0; y < h; y += step) {
    for (let x = (y / step) % 2 ? 0 : step / 2; x < w; x += step) {
      g.fillStyle = `rgba(0,0,0,${alpha})`;
      g.fillRect(x, y, step / 2, 1);
      g.fillStyle = `rgba(255,255,255,${alpha * 0.8})`;
      g.fillRect(x, y + 1, step / 2, 1);
    }
  }
}

function weaveBump(g, w, h, step = 3) {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += step)
    for (let x = (y / step) % 2 ? 0 : step / 2; x < w; x += step) {
      g.fillStyle = '#9a9a9a'; g.fillRect(x, y, step / 2 + 1, 2);
      g.fillStyle = '#5c5c5c'; g.fillRect(x, y + 2, step / 2, 1);
    }
}

// Texto bordado: sombra, relleno con puntadas, borde y brillo.
function embroider(g, text, x, y, size, fill, edge, font = '900') {
  g.save();
  g.font = `${font} ${size}px "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillText(text, x + size * 0.04, y + size * 0.05);
  g.strokeStyle = edge; g.lineWidth = size * 0.09; g.strokeText(text, x, y);
  g.fillStyle = fill; g.fillText(text, x, y);
  // puntadas diagonales del bordado
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2;
  for (let i = -size * 6; i < size * 6; i += 4) {
    g.beginPath(); g.moveTo(x + i, y - size); g.lineTo(x + i + size * 0.6, y + size); g.stroke();
  }
  g.restore();
  g.save();
  g.font = `${font} ${size}px "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
  g.strokeText(text, x - 1, y - 1);
  g.restore();
}

function embroiderBump(g, text, x, y, size) {
  g.save();
  g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.filter = 'blur(2px)';
  g.strokeStyle = '#e0e0e0'; g.lineWidth = size * 0.12; g.strokeText(text, x, y);
  g.fillStyle = '#ffffff'; g.fillText(text, x, y);
  g.restore();
}

// Camiseta: u=0 frente, u=0.5 espalda (LatheGeometry), v=1 cuello.
export function jerseyTextures(cfg) {
  const W = 2048, H = 1024;
  const [c, g] = canvas(W, H);
  const [b, gb] = canvas(W, H);
  weaveBump(gb, W, H);
  if (cfg.kit === 'arg') {
    const n = 10;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#74b9e8';
      g.fillRect((i / n) * W, 0, W / n + 1, H);
    }
    // costuras con puntadas en los bordes de las rayas
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W;
      g.strokeStyle = 'rgba(30,60,90,0.35)'; g.lineWidth = 2;
      g.setLineDash([6, 5]);
      g.beginPath(); g.moveTo(x + 4, 0); g.lineTo(x + 4, H); g.stroke();
      g.setLineDash([]);
      gb.fillStyle = '#505050'; gb.fillRect(x - 1, 0, 3, H);
    }
  } else {
    const base = cfg.kit === 'gk' ? '#ffd400' : '#d01c2c';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    // paneles laterales más oscuros
    const side = cfg.kit === 'gk' ? 'rgba(160,110,0,0.25)' : 'rgba(80,0,10,0.28)';
    g.fillStyle = side;
    g.fillRect(W * 0.2, 0, W * 0.08, H); g.fillRect(W * 0.72, 0, W * 0.08, H);
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.setLineDash([6, 5]); g.lineWidth = 2;
    for (const x of [0.2, 0.28, 0.72, 0.8]) { g.beginPath(); g.moveTo(W * x, 0); g.lineTo(W * x, H); g.stroke(); }
    g.setLineDash([]);
  }
  weave(g, W, H, 0.07, 3);
  // cuello y ruedo
  g.fillStyle = cfg.kit === 'arg' ? '#1f2a44' : cfg.kit === 'gk' ? '#1a1a1a' : '#ffffff';
  g.fillRect(0, 0, W, 26);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, H - 18, W, 18);
  // sudor: manchas más oscuras en pecho alto y centro de la espalda
  const sweat = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,10,30,${a})`); gr.addColorStop(1, 'rgba(0,10,30,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  sweat(W * 0.5, H * 0.25, 260, 0.16); sweat(W * 0.02, H * 0.12, 160, 0.12); sweat(W * 0.98, H * 0.12, 160, 0.12);
  // pliegues de tela (horizontales suaves en la cintura)
  for (let i = 0; i < 5; i++) {
    const y = H * (0.78 + i * 0.04);
    const gr = g.createLinearGradient(0, y - 8, 0, y + 8);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.05)');
    g.fillStyle = gr; g.fillRect(0, y - 8, W, 16);
  }
  const txt = cfg.kit === 'arg' ? '#111318' : cfg.kit === 'gk' ? '#111111' : '#ffffff';
  const edge = cfg.kit === 'arg' ? '#e8c75a' : cfg.kit === 'gk' ? '#ffffff' : '#111111';
  // espalda
  const ns = cfg.name.length > 6 ? 92 : 108;
  embroider(g, cfg.name, W * 0.5, H * 0.31, ns, txt, edge);
  embroider(g, String(cfg.number), W * 0.5, H * 0.58, 380, txt, edge);
  embroiderBump(gb, cfg.name, W * 0.5, H * 0.31, ns);
  embroiderBump(gb, String(cfg.number), W * 0.5, H * 0.58, 380);
  // frente: número chico en el pecho
  embroider(g, String(cfg.number), W * 0.92, H * 0.36, 150, txt, edge);
  embroiderBump(gb, String(cfg.number), W * 0.92, H * 0.36, 150);
  return { map: texFrom(c), bump: texFrom(b, false) };
}

export function sleeveTexture(cfg) {
  const [c, g] = canvas(512, 256);
  if (cfg.kit === 'arg') {
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#74b9e8'; g.fillRect(i * 512 / 6, 0, 512 / 6 + 1, 256); }
  } else { g.fillStyle = cfg.kit === 'gk' ? '#ffd400' : '#d01c2c'; g.fillRect(0, 0, 512, 256); }
  weave(g, 512, 256, 0.08, 3);
  g.fillStyle = cfg.kit === 'arg' ? '#1f2a44' : cfg.kit === 'gk' ? '#1a1a1a' : '#ffffff';
  g.fillRect(0, 236, 512, 20);
  return texFrom(c);
}

export function shortsTexture(color, stripe, number) {
  const [c, g] = canvas(1024, 512);
  g.fillStyle = color; g.fillRect(0, 0, 1024, 512);
  weave(g, 1024, 512, 0.09, 3);
  g.fillStyle = stripe; g.fillRect(250, 0, 14, 512); g.fillRect(760, 0, 14, 512);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 470, 1024, 42);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 1024, 30);
  if (number) embroider(g, String(number), 90, 380, 70, stripe, 'rgba(0,0,0,0.6)');
  return texFrom(c);
}

export function sockTexture(color, band) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) { g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x, 0, 2, 256); }
  if (band) { g.fillStyle = band; g.fillRect(0, 10, 256, 16); }
  // manchas de pasto
  const r = rng(color.length * 77);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(60,110,30,${0.15 + r() * 0.2})`; g.fillRect(r() * 256, 180 + r() * 76, 3 + r() * 6, 2 + r() * 4); }
  return texFrom(c);
}

// Piel: poros, pecas y variación de tono.
export function skinTextures(hex, seed) {
  const [c, g] = canvas(512, 512);
  const [b, gb] = canvas(512, 512);
  g.fillStyle = hex; g.fillRect(0, 0, 512, 512);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, 512, 512);
  const r = rng(seed);
  for (let i = 0; i < 9000; i++) {
    const x = r() * 512, y = r() * 512;
    g.fillStyle = `rgba(${r() > 0.5 ? '120,50,40' : '255,230,220'},${0.04 + r() * 0.05})`;
    g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
    gb.fillStyle = r() > 0.5 ? '#6a6a6a' : '#949494';
    gb.fillRect(x, y, 1.5, 1.5);
  }
  return { map: texFrom(c), bump: texFrom(b, false) };
}

// Textura tipo arcilla / vinilo para las cabezas-logo.
export function clayBump(seed, scale = 1) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const r = rng(seed);
  for (let i = 0; i < 2600 * scale; i++) {
    const x = r() * 512, y = r() * 512, s = 1 + r() * 3;
    g.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.08)`;
    g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  }
  return texFrom(c, false);
}

// Pelota clásica: 12 pentágonos negros + costuras (proyección equirectangular).
export function ballTextures() {
  const W = 1024, H = 512;
  const [c, g] = canvas(W, H);
  const [b, gb] = canvas(W, H);
  const img = g.createImageData(W, H), bim = gb.createImageData(W, H);
  const phi = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]]
    .map(v => { const l = Math.hypot(...v); return v.map(x => x / l); });
  // centros de hexágonos: puntos medios de caras del icosaedro (aprox. con 20 normales)
  const F = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    const d = (a, bb) => Math.acos(Math.min(1, a[0] * bb[0] + a[1] * bb[1] + a[2] * bb[2]));
    if (d(V[i], V[j]) < 1.2 && d(V[j], V[k]) < 1.2 && d(V[i], V[k]) < 1.2) {
      const m = [0, 1, 2].map(q => V[i][q] + V[j][q] + V[k][q]); const l = Math.hypot(...m); F.push(m.map(x => x / l));
    }
  }
  const C = V.map(v => ({ v, pent: true })).concat(F.map(v => ({ v, pent: false })));
  const r = rng(5);
  for (let y = 0; y < H; y++) {
    const th = (y / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const ph = (x / W) * Math.PI * 2;
      const p = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      let best = -2, second = -2, bi = 0;
      for (let i = 0; i < C.length; i++) {
        const d = p[0] * C[i].v[0] + p[1] * C[i].v[1] + p[2] * C[i].v[2];
        const w = C[i].pent ? d * 1.035 : d; // pentágonos algo más chicos
        if (w > best) { second = best; best = w; bi = i; } else if (w > second) second = w;
      }
      const edge = best - second;
      let col = C[bi].pent ? 22 : 238;
      let bump = 150;
      if (edge < 0.012) { col = C[bi].pent ? 10 : 120; bump = 40; } // costura hundida
      else if (edge < 0.03) { bump = 110; col -= C[bi].pent ? 0 : 18; }
      const n = (r() - 0.5) * 14;
      const o = (y * W + x) * 4;
      // mancha de pasto en un costado
      const grass = Math.max(0, p[1] * -1 - 0.55) * 0.9 * (0.6 + 0.4 * Math.sin(x * 0.3 + y * 0.2));
      img.data[o] = (col + n) * (1 - grass) + 70 * grass;
      img.data[o + 1] = (col + n) * (1 - grass) + 120 * grass;
      img.data[o + 2] = (col + n) * (1 - grass) + 40 * grass;
      img.data[o + 3] = 255;
      const bv = bump + (r() - 0.5) * 30;
      bim.data[o] = bim.data[o + 1] = bim.data[o + 2] = bv; bim.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); gb.putImageData(bim, 0, 0);
  return { map: texFrom(c), bump: texFrom(b, false) };
}

// Cancha 120 x 80 m: franjas de corte, líneas, desgaste.
export function pitchTexture(goalZ) {
  const W = 4096, H = 2732; // z: -60..60 (W), x: -40..40 (H) — se dibuja traspuesto
  const [c, g] = canvas(H, W);
  g.setTransform(0, 1, 1, 0, 0, 0);
  const sx = W / 120, sy = H / 80;
  const Z = z => (z + 60) * sx, X = x => (x + 40) * sy;
  for (let i = 0; i < 24; i++) {
    g.fillStyle = i % 2 ? '#3f9a2e' : '#4caf37';
    g.fillRect(i * W / 24, 0, W / 24 + 1, H);
  }
  const r = rng(11);
  for (let i = 0; i < 160000; i++) {
    g.fillStyle = `rgba(${r() > 0.6 ? '20,60,10' : '170,220,90'},${0.05 + r() * 0.08})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 3, 1);
  }
  // líneas (12 cm)
  g.strokeStyle = 'rgba(250,252,245,0.95)'; g.lineWidth = 0.12 * sx;
  const L = Math.abs(goalZ), Wd = 34;
  g.strokeRect(Z(-L), X(-Wd), Z(L) - Z(-L), X(Wd) - X(-Wd));
  g.beginPath(); g.moveTo(Z(0), X(-Wd)); g.lineTo(Z(0), X(Wd)); g.stroke();
  g.beginPath(); g.ellipse(Z(0), X(0), 9.15 * sx, 9.15 * sy, 0, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(Z(0), X(0), 0.2 * sx, 0.2 * sy, 0, 0, 7); g.fill();
  for (const s of [-1, 1]) {
    const gz = s * L;
    g.strokeRect(Math.min(Z(gz), Z(gz - s * 16.5)), X(-20.16), Math.abs(Z(gz - s * 16.5) - Z(gz)), X(20.16) - X(-20.16));
    g.strokeRect(Math.min(Z(gz), Z(gz - s * 5.5)), X(-9.16), Math.abs(Z(gz - s * 5.5) - Z(gz)), X(9.16) - X(-9.16));
    g.beginPath(); g.ellipse(Z(gz - s * 11), X(0), 0.2 * sx, 0.2 * sy, 0, 0, 7); g.fill();
    g.beginPath();
    const a0 = s < 0 ? -0.93 : Math.PI - 0.93, a1 = s < 0 ? 0.93 : Math.PI + 0.93;
    g.ellipse(Z(gz - s * 11), X(0), 9.15 * sx, 9.15 * sy, 0, a0, a1); g.stroke();
  }
  // desgaste del área chica
  const gz = -L;
  const gr = g.createRadialGradient(Z(gz + 3), X(0), 10, Z(gz + 3), X(0), 4 * sx);
  gr.addColorStop(0, 'rgba(120,90,50,0.35)'); gr.addColorStop(1, 'rgba(120,90,50,0)');
  g.fillStyle = gr; g.fillRect(Z(gz), X(-6), 8 * sx, 12 * sy);
  return texFrom(c);
}

const ADS = ['FÚTBOL TOTAL', '¡GOOOL!', 'NOCHE DE CAMPEONES', 'VAMOS', 'LA DIEZ', 'PASIÓN CELESTE', 'GRAN FINAL', 'AGUANTE'];
export function adTexture(i) {
  const [c, g] = canvas(1024, 128);
  const pal = [['#0a1f4d', '#7cc4ff'], ['#ffffff', '#0b3d91'], ['#111111', '#ffd400'], ['#74b9e8', '#ffffff'], ['#c8102e', '#ffffff']][i % 5];
  g.fillStyle = pal[0]; g.fillRect(0, 0, 1024, 128);
  for (let x = 0; x < 1024; x += 4) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 1, 128); }
  g.fillStyle = pal[1]; g.font = '900 78px "Arial Black", Impact, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ADS[i % ADS.length], 512, 68);
  return texFrom(c);
}

export function flagTexture() {
  const [c, g] = canvas(256, 160);
  g.fillStyle = '#74b9e8'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#ffffff'; g.fillRect(0, 53, 256, 54);
  g.fillStyle = '#f2b51b'; g.beginPath(); g.arc(128, 80, 15, 0, 7); g.fill();
  g.strokeStyle = '#c98a10'; g.lineWidth = 2;
  for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(t) * 15, 80 + Math.sin(t) * 15); g.lineTo(128 + Math.cos(t) * 23, 80 + Math.sin(t) * 23); g.stroke(); }
  weave(g, 256, 160, 0.06, 2);
  return texFrom(c);
}

export function radialSprite(inner = 'rgba(255,255,240,1)', mid = 'rgba(255,240,200,0.35)') {
  const [c, g] = canvas(256, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner); gr.addColorStop(0.2, mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return texFrom(c);
}

export function cubeTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  weave(g, 128, 128, 0.12, 3);
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.strokeRect(9, 9, 110, 110);
  return texFrom(c);
}
