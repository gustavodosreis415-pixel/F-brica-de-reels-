// Línea de tiempo: parámetros de cámara/escena y textos para cada instante t (segundos).
const PALABRAS = window.PALABRAS; // [{text,start,end}]
const DUR = 24.0;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const lv = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));
const sm = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const eio = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eout = (u) => 1 - Math.pow(1 - clamp(u), 3);
const ein = (u) => Math.pow(clamp(u), 2.2);
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map((x) => x * s);
const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
const n1 = (x) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 3.1 + 1.3) * 0.3 + Math.sin(x * 5.3 + 2.1) * 0.2;

// Cortes (inicio de palabra)
const CUTS = [0, 2.7, 5.1, 8.0, 10.9, 14.6, 17.3, 19.1, 20.6, DUR];

function base() {
  return {
    camPos: [0, 0, 10], camTgt: [0, 0, 0], fov: 48, roll: 0,
    bh: 0, disk: 0, wave: 0, waveAmp: 0,
    sun: [0, 0, 0, 1], sunStretch: [1, 0, 0, 0], sunGlass: 0, sunVis: 0,
    earth: [0, 0, 0, 0], fill: 0, cell: 0.075,
    gal: 0, galSun: [0, 0, 0], galSunR: 0.0002,
    stars: 1, expo: 0.8, stream: 0, seed: 0,
    labels: [], shake: 0,
  };
}

// galaxia
const GAL_SUN = [0.55 * Math.cos(2.2), 0, 0.55 * Math.sin(2.2)];

function shot(t) {
  const P = base();
  if (t < CUTS[1]) { // 1 PORTADA: el Sol arrastrado hacia el agujero negro
    const u = t / CUTS[1];
    P.bh = 1; P.disk = 1; P.sunVis = 1; P.stream = 1;
    const sp = lv([3.0, 3.6, 9.0], [2.4, 3.0, 8.2], eio(u));
    P.sun = [...sp, 1.25];
    P.sunStretch = [...norm(mul(sp, -1)), lerp(0.25, 0.6, u)];
    P.camPos = lv([-1.6, 2.6, 24], [-0.9, 2.0, 20.5], eio(u));
    P.camTgt = lv([0.6, 1.9, 1.5], [0.6, 1.6, 1.8], u);
    P.fov = 50; P.roll = lerp(-0.08, 0.03, u); P.shake = 0.03;
  } else if (t < CUTS[2]) { // 2 Tierra junto al Sol
    const u = (t - CUTS[1]) / (CUTS[2] - CUTS[1]);
    P.sunVis = 1; P.sun = [0, 0, 0, 1];
    const E = [0.05, -2.0, 0.3];
    P.earth = [...E, 0.00917];
    const D = norm([1.0, 0.1, 0.2]);
    const d = 0.04 * Math.exp(Math.log(95) * eio(u * 1.05));
    P.camPos = add(E, mul(D, d));
    { // mantener la Tierra fija en pantalla, un poco abajo del centro
      const fe = norm(sub(E, P.camPos)); const rt = norm([-fe[2], 0, fe[0]]);
      const al = lerp(0, 8, sm(u / 0.5)) * Math.PI / 180;
      const up = [rt[1] * fe[2] - rt[2] * fe[1], rt[2] * fe[0] - rt[0] * fe[2], rt[0] * fe[1] - rt[1] * fe[0]];
      P.camTgt = add(P.camPos, add(mul(fe, Math.cos(al)), mul(up, Math.sin(al))));
    }
    P.fov = 44; P.roll = lerp(0.05, -0.04, u);
    if (u > 0.45) P.labels.push({ txt: 'TERRA', pos: E, a: sm((u - 0.45) / 0.12), ring: true, side: true });
  } else if (t < CUTS[3]) { // 3 Tierras multiplicándose dentro del Sol
    const u = (t - CUTS[2]) / (CUTS[3] - CUTS[2]);
    P.sunVis = 1; P.sun = [0, 0, 0, 1];
    P.sunGlass = sm(u / 0.15) * 0.92;
    P.fill = eio(clamp((t - 5.25) / 2.35));
    P.cell = 0.105;
    const ang = lerp(0.35, -0.25, u);
    const dist = lerp(3.9, 3.0, eio(u));
    P.camPos = [Math.sin(ang) * dist, lerp(0.9, 0.5, u), Math.cos(ang) * dist];
    P.camTgt = [0, -0.05, 0];
    P.fov = 46; P.roll = lerp(-0.03, 0.04, u);
  } else if (t < CUTS[4]) { // 4 Zoom out hasta la Vía Láctea y viaje al centro
    const u = (t - CUTS[3]) / (CUTS[4] - CUTS[3]);
    P.gal = 1; P.galSun = GAL_SUN; P.galSunR = 0.00025;
    const Dv = norm([0.2, 1.0, 0.5]);
    const ua = clamp(u / 0.5);
    const dist = 0.005 * Math.exp(Math.log(380) * ein(ua));
    const camA = add(GAL_SUN, mul(Dv, dist));
    const camEnd = [0.22, 0.32, 0.62];
    const ub = clamp((u - 0.5) / 0.5);
    P.camPos = lv(camA, camEnd, eio(ub));
    P.camTgt = lv(GAL_SUN, [0, 0, 0], sm((u - 0.3) / 0.45));
    P.fov = 52; P.roll = lerp(0.0, 0.5, sm((u - 0.2) / 0.8));
    P.stars = 1; P.expo = lerp(0.8, 0.5, sm((u - 0.55) / 0.45));
    if (u > 0.12 && u < 0.62) P.labels.push({ txt: 'SOL', pos: GAL_SUN, a: sm((u - 0.12) / 0.08) * sm((0.62 - u) / 0.08), ring: true, small: true });
    if (u > 0.68) P.labels.push({ txt: 'CENTRO DA GALÁXIA', pos: [0, 0, 0], a: sm((u - 0.68) / 0.1), ring: true, small: true });
  } else if (t < CUTS[5]) { // 5 Sagitário A*
    const u = (t - CUTS[4]) / (CUTS[5] - CUTS[4]);
    P.bh = 1; P.disk = 1;
    const az = lerp(0.55, -0.15, eio(u));
    const R = lerp(28, 19, eout(u));
    P.camPos = [Math.sin(az) * R, lerp(3.2, 1.6, u), Math.cos(az) * R];
    P.camTgt = [0, lerp(0.6, 0.2, u), 0];
    P.fov = 50; P.roll = lerp(0.1, -0.05, u); P.shake = 0.02;
    if (t > 11.3 && t < 12.85) P.labels.push({ txt: 'SAGITÁRIO A*', pos: [0, 1.25, 0], a: sm((t - 11.3) / 0.2) * sm((12.85 - t) / 0.15), small: true, above: true });
  } else if (t < CUTS[6]) { // 6 El Sol cerca del agujero negro: diminuto
    const u = (t - CUTS[5]) / (CUTS[6] - CUTS[5]);
    P.bh = 1; P.disk = 1; P.sunVis = 1;
    const a0 = 0.95 - u * 0.25;
    const S = [Math.cos(a0) * 6.2, lerp(1.6, 1.4, u), Math.sin(a0) * 6.2];
    P.sun = [...S, 0.06];
    const D = norm([0.25, 0.35, 1.0]);
    const d = 0.22 * Math.exp(Math.log(70) * eio(u));
    P.camPos = add(S, mul(D, d));
    P.camTgt = lv(S, lv(S, [0, 0, 0], 0.55), eio(u));
    P.fov = 48; P.roll = lerp(0.04, -0.06, u);
    if (u > 0.55) P.labels.push({ txt: 'SOL', pos: S, a: sm((u - 0.55) / 0.12), ring: true, small: true });
  } else if (t < CUTS[7]) { // 7 cae como una gota en el océano
    const u = (t - CUTS[6]) / (CUTS[7] - CUTS[6]);
    P.bh = 1; P.disk = 1;
    const tf = clamp((t - 17.3) / 1.25); // llega al horizonte en 18.55
    const a0 = 0.7 + ein(tf) * 2.4;
    const r = lerp(6.0, 0.9, ein(tf));
    const S = [Math.cos(a0) * r, lerp(1.4, 0.0, ein(tf)), Math.sin(a0) * r];
    P.sunVis = t < 18.6 ? 1 : 0;
    P.sun = [...S, 0.06];
    P.sunStretch = [...norm(mul(S, -1)), ein(tf) * 6];
    const tw = t - 18.55;
    if (tw > 0) { P.wave = 2.6 + tw * 7.5; P.waveAmp = 1.6 * Math.exp(-tw * 0.9); }
    P.camPos = lv([1.5, 4.2, 22.5], [1.0, 3.4, 19.5], eio(u));
    P.camTgt = [0, 0.1, 0];
    P.fov = 52; P.roll = lerp(-0.05, 0.02, u);
    P.shake = tw > 0 ? 0.12 * Math.exp(-tw * 3) : 0.01;
    if (u < 0.55) P.labels.push({ txt: 'SOL', pos: S, a: sm(u / 0.06) * sm((0.55 - u) / 0.08), ring: true, small: true });
  } else if (t < CUTS[8]) { // 8 Cabe. E sobra espaço.
    const u = (t - CUTS[7]) / (CUTS[8] - CUTS[7]);
    P.bh = 1; P.disk = 1;
    const tw = t - 18.55; P.wave = 2.6 + tw * 7.5; P.waveAmp = 1.6 * Math.exp(-tw * 0.9);
    P.camPos = lv([0.5, 21, 9], [0.2, 18.5, 7], eio(u));
    P.camTgt = [0, 0, 0];
    P.fov = 52; P.roll = lerp(0.2, 0.32, u);
  } else { // 9 Solo el agujero negro: ¿lo imaginabas?
    const u = (t - CUTS[8]) / (CUTS[9] - CUTS[8]);
    P.bh = 1; P.disk = 1;
    P.camPos = lv([-1.9, 2.8, 25.0], [-0.8, 2.0, 19.5], eio(u));
    P.camTgt = lv([0.3, 1.6, 0.6], [0.4, 1.3, 0.7], u);
    P.fov = 50; P.roll = lerp(-0.08, 0.03, u);
  }
  if (P.shake) {
    P.camPos = add(P.camPos, [n1(t * 7) * P.shake, n1(t * 6 + 9) * P.shake, 0]);
  }
  return P;
}

// Textos grandes
function bigText(t) {
  if (t < 2.7) return { key: 'c', html: 'O SOL CABE<br><span class=y>AQUI DENTRO?</span>', t0: 0.05 };
  if (t >= 5.1 && t < 8.0) return { key: 'm', html: '<span class=y big2>1,3 MILHÃO</span><br>DE TERRAS', t0: 5.1 };
  if (t >= 12.9 && t < 14.6) return { key: 's', html: '<span class=y big2>4 MILHÕES</span><br>DE SÓIS', t0: 12.9 };
  if (t >= 19.1 && t < 20.6) return { key: 'e', html: '<span class=y big2>CABE.</span>' + (t >= 19.5 ? '<br><span class=pop2>E SOBRA ESPAÇO.</span>' : ''), t0: 19.1 };
  if (t >= 20.6) return { key: 'v', html: 'VOCÊ<br><span class=y>IMAGINAVA?</span>', t0: 20.6 };
  return null;
}

// Subtítulos: grupos de hasta 3 palabras, cortando en puntuación
const GRUPOS = (() => {
  const g = []; let cur = [];
  PALABRAS.forEach((w, i) => {
    cur.push(w);
    const punct = /[.,?!]$/.test(w.text);
    if (punct || cur.length >= 3) { g.push(cur); cur = []; }
  });
  if (cur.length) g.push(cur);
  return g;
})();
function subtitle(t) {
  for (let i = 0; i < GRUPOS.length; i++) {
    const g = GRUPOS[i];
    const st = g[0].start, en = i + 1 < GRUPOS.length ? GRUPOS[i + 1][0].start : DUR + 1;
    if (t >= st && t < en) {
      return g.map((w) => t >= w.start ? `<span class="w${t - w.start < 0.12 ? ' nw' : ''}">${w.text}</span>` : `<span class="w hid">${w.text}</span>`).join(' ');
    }
  }
  return '';
}

window.TL = { shot, bigText, subtitle, CUTS, DUR };
