const C = window.__core;
const { THREE, scene, camera, effect, sun, hemi, clamp, lerp, ease, eout, eback, ramp, rng, V3, flagSwitch } = C;
const W = 1080, H = 1920, FPS = 30, D2R = Math.PI / 180;
const ln = Math.log;

// ---------------- overlay ----------------
const capEl = document.getElementById('cap'), hookEl = document.getElementById('hook'), bigEl = document.getElementById('big'), endEl = document.getElementById('end'), labsEl = document.getElementById('labs'), svgEl = document.getElementById('svg'), vigEl = document.getElementById('vig');
const WORDS = window.WORDS;
const cards = [];
{
  let cur = []; const flush = () => { if (cur.length) cards.push(cur); cur = []; };
  WORDS.forEach((w, i) => {
    cur.push(i); const txt = w[0], next = WORDS[i + 1];
    const len = cur.map(k => WORDS[k][0]).join(' ').length;
    if (/[.?!:…]$/.test(txt) || (/,$/.test(txt) && cur.length >= 2)) flush();
    else if (cur.length >= 3 || len > 15) flush();
    else if (next && next[1] - w[2] > 0.3) flush();
  });
  flush();
  for (let i = cards.length - 1; i > 0; i--) if (cards[i].length === 1 && cards[i - 1].length <= 2 && !/[.?!,:…]$/.test(WORDS[cards[i - 1].slice(-1)[0]][0]) && WORDS[cards[i - 1].slice(-1)[0]][0].length + WORDS[cards[i][0]][0].length < 14) { cards[i - 1] = cards[i - 1].concat(cards[i]); cards.splice(i, 1); }
}
const cardTimes = cards.map((c, i) => [WORDS[c[0]][1] - 1 / 30, i + 1 < cards.length ? WORDS[cards[i + 1][0]][1] - 1 / 30 : 99]);
const clean = s => s.replace(/[,.:…]$/, '').replace(/…/, '');
function captions(t) {
  let ci = -1; for (let i = 0; i < cards.length; i++) if (t >= cardTimes[i][0] && t < cardTimes[i][1]) ci = i;
  if (ci < 0) { capEl.innerHTML = ''; return; }
  capEl.innerHTML = cards[ci].map(k => {
    const st = WORDS[k][1], on = t >= st - 1 / 30; const cur = on && (t < WORDS[k][2] || k === cards[ci].slice(-1)[0] || t < (WORDS[k + 1] ? WORDS[k + 1][1] : 99) - 1 / 30);
    const kf = (t - st) * 30; const s = !on ? 1 : kf < 3 ? lerp(0.7, 1.12, kf / 3) : kf < 6 ? lerp(1.12, 1.0, (kf - 3) / 3) : 1;
    return `<span class="w" style="visibility:${on ? 'visible' : 'hidden'};transform:scale(${s.toFixed(3)})">${clean(WORDS[k][0])}</span>`;
  }).join(' ');
}
function popScale(k) { return k < 4 ? lerp(0.5, 1.12, k / 4) : k < 8 ? lerp(1.12, 1, (k - 4) / 4) : 1; }
function hook(t) {
  if (t < 2.55) {
    const s = 1 + Math.sin(t * 5) * 0.012; hookEl.innerHTML = `<div class="l1 stroke">¿CAMBIA DE PAÍS<br><b>CADA 6 MESES?</b></div>`;
    hookEl.style.transform = `scale(${s})`; hookEl.style.opacity = t > 2.35 ? (2.55 - t) / 0.2 : 1;
  } else hookEl.innerHTML = '';
}
const BIGS = [
  { t0: 8.72, t1: 9.78, html: '224 m' },
  { t0: 23.12, t1: 24.62, html: '1659' },
  { t0: 28.56, t1: 29.62, html: '24 AÑOS<small>DE GUERRA</small>', cls: 's2' },
  { t0: 48.16, t1: 49.3, html: '6.800 m²', cls: 's2' },
];
function big(t) {
  const b = BIGS.find(b => t >= b.t0 && t < b.t1);
  if (!b) { bigEl.innerHTML = ''; return; }
  bigEl.className = 'stroke ' + (b.cls || ''); bigEl.innerHTML = b.html;
  const k = (t - b.t0) * 30, out = (b.t1 - t) * 30;
  bigEl.style.transform = `scale(${popScale(k) * (out < 4 ? lerp(0.85, 1, out / 4) : 1)})`; bigEl.style.opacity = out < 4 ? out / 4 : 1;
}
function endText(t) {
  if (t < 58.4) { endEl.innerHTML = ''; return; }
  endEl.innerHTML = `<div class="stroke">¿CONOCES OTRO<br><b>LUGAR ASÍ?</b></div>`; endEl.style.transform = `scale(${popScale((t - 58.4) * 30) * (1 + Math.sin(t * 4) * 0.01)})`;
}
const _v = V3();
function scr(p) { _v.copy(p).project(camera); if (_v.z > 1) return null; return [(_v.x * 0.5 + 0.5) * W, (-_v.y * 0.5 + 0.5) * H]; }
function labels(list, t) {
  let html = '', svg = '';
  list.forEach(L => {
    if (t < L.t || t > (L.t1 ?? 999)) return;
    const p = scr(L.at); if (!p) return;
    const k = L.t <= 0 ? 99 : (t - L.t) * 30, a = clamp(k / 4) * (L.t1 ? clamp((L.t1 - t) * 30 / 4) : 1);
    const s = popScale(k);
    const tw0 = L.text.length * (L.cls && L.cls.includes('l') ? 15 : 12) + 14; const lx = clamp(p[0] + L.dx, tw0 + 10, W - tw0 - 10), ly = clamp(p[1] + L.dy, 60, H - 60);
    if (L.dx || L.dy) {
      const tw = L.text.length * (L.cls && L.cls.includes('l') ? 15 : 12) + 10;
      let sx, sy; const dx = -L.dx, dy = -L.dy;
      if (Math.abs(dy) > Math.abs(dx) * 0.35) { sx = lx; sy = ly + Math.sign(dy) * 30; } else { sx = lx + Math.sign(dx) * tw; sy = ly; }
      const ex = p[0], ey = p[1]; const len = Math.hypot(ex - sx, ey - sy); const ux = (ex - sx) / len, uy = (ey - sy) / len;
      const kk = clamp((k - 2) / 5); const tx = sx + (ex - 10 * ux - sx) * kk, ty = sy + (ey - 10 * uy - sy) * kk;
      if (len > 25 && kk > 0) {
        const hx = tx + ux * 10, hy = ty + uy * 10;
        const ah = `${(hx).toFixed(1)},${(hy).toFixed(1)} ${(tx - uy * 10 - ux * 6).toFixed(1)},${(ty + ux * 10 - uy * 6).toFixed(1)} ${(tx + uy * 10 - ux * 6).toFixed(1)},${(ty - ux * 10 - uy * 6).toFixed(1)}`;
        svg += `<g opacity="${a}"><line x1="${sx}" y1="${sy}" x2="${tx}" y2="${ty}" stroke="#000" stroke-width="10" stroke-linecap="round"/><line x1="${sx}" y1="${sy}" x2="${tx}" y2="${ty}" stroke="#fff" stroke-width="5" stroke-linecap="round"/><polygon points="${ah}" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"/></g>`;
      }
    }
    html += `<div class="lab ${L.cls || ''}" style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;scale:${s};opacity:${a}">${L.text}</div>`;
  });
  labsEl.innerHTML = html; svgEl.innerHTML = svg;
}

// ---------------- camera ----------------
function camAt(look, dist, yaw, pitch) {
  const p = pitch * D2R, y = yaw * D2R;
  return { look: look.clone(), pos: look.clone().add(V3(Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)).multiplyScalar(dist)), dist };
}
const km = (x, y, z) => V3(x / 1000, y / 1000, z / 1000); // meters -> km (island frame ~ world)
function islP(x, y, z) { C.ISL.updateMatrixWorld(true); return C.ISL.localToWorld(V3(x, y, z)); }
const LL = (lon, lat, h = 0) => V3((lon - C.HG.K.LON0) * C.HG.K.KX, h, -(lat - C.HG.K.LAT0) * C.HG.K.KZ);
function exFor(d) { if (d > 1500) return 10; if (d > 150) return lerp(4, 10, ln(d / 150) / ln(10)); if (d > 30) return lerp(1.5, 4, ln(d / 30) / ln(5)); return 1.5; }
// log zoom between two camera specs
function zoomCam(a, b, k) {
  const d = Math.exp(lerp(ln(a.dist), ln(b.dist), k));
  const f = a.dist === b.dist ? k : clamp((a.dist - d) / (a.dist - b.dist));
  const look = a.look.clone().lerp(b.look, f);
  return camAt(look, d, lerp(a.yaw, b.yaw, k), lerp(a.pitch, b.pitch, k));
}

// ---------------- state helpers ----------------
const T_TOP = C.ISL_TOP;
const tint = { sky: new THREE.Color(0x9fd3f5), warm: new THREE.Color(0xf6d9a6) };
function resetState() {
  Object.values(C.DYN).forEach(o => o.visible = false);
  C.CAL1.g.visible = false;
  C.ISL.visible = true; C.islTrees.visible = true; C.MONO.visible = true; C.BANK.visible = true;
  C.ISL_FLAG.g.visible = true; C.ISL_FLAG.g.scale.setScalar(1); C.ISL_FLAG.fg.rotation.y = 0;
  C.HOUSES.visible = true; C.HOUSES.scale.y = 1; C.FOREST.visible = true; C.NEAR.visible = true;
  C.WATER.visible = true; C.U.wipe.value = -1;
  C.T_EUR.visible = C.T_PYR.visible = C.T_LOC.visible = true;
  scene.background.copy(tint.sky); scene.fog.color.copy(tint.sky);
  hemi.color.set(0xeaf6ff); hemi.intensity = 1.45; sun.color.set(0xfff1d6); sun.intensity = 1.9;
  vigEl.style.opacity = 0;
}

// ---------------- shots ----------------
const SH = []; const shot = (t0, t1, o) => SH.push({ t0, t1, ...o });
const EU = { look: LL(6, 47.5), dist: 4300, yaw: 0, pitch: 78 };
const lab = (text, at, t, dx = 0, dy = -90, cls = '', t1) => ({ text, at, t, dx, dy, cls, t1 });

// S1 cover 0 - 2.4
shot(0, 2.4, {
  cam: (p, t) => camAt(km(-14, 4, -34), lerp(0.4, 0.37, p), lerp(56, 64, p), lerp(36, 38, p)),
  up(p, t) {
    C.CAL1.g.visible = true; { const D = camera.position.distanceTo(V3(0, 0.006, 0)) * 0.3; C.CAL1.g.position.set(0.12 * D, -0.12 * D, -1.0 * D); C.CAL1.g.scale.setScalar(0.12 * D); } C.CAL1.g.rotation.set(0.05, -0.35, 0.04);
    calFlip(C.CAL1, t, [6, 7], [1.15], 0.45);
    C.FLAG_ES.g.scale.setScalar(2.6); C.FLAG_FR.g.scale.setScalar(2.6);
    C.ISL_FLAG.g.scale.setScalar(3.2);
    flagSwitch(C.ISL_FLAG, t, 1.5, 'ESP', 'FRA', 0.5);
    C.confetti(t, 1.45, V3(38, T_TOP + 30, 6), 'FRA', 1.6);
  },
  labels: t => [lab('ESPAÑA', km(40, 40, 76), 0, -150, 40, 'l r'), lab('FRANCIA', km(-40, 40, -76), 0, 150, 40, 'l b')],
});
function calFlip(Cal, t, months, times, dur) { return C.calFlip(Cal, t, months, times, dur); }
// S2 empty island orbit 2.4 - 4.24
shot(2.4, 4.24, {
  cam: (p, t) => camAt(km(-5, 7, 0), lerp(0.125, 0.105, p), lerp(150, 215, ease(p)), lerp(16, 12, p)),
  up(p, t) { C.ISL_FLAG.g.visible = false; C.BANK.visible = false; C.HOUSES.visible = false; },
  labels: t => [],
});
// S3 zoom Europe -> Bidasoa 4.24 - 10.72
const Z1 = { look: km(0, 0, 0), dist: 0.75, yaw: 75, pitch: 52 };
shot(4.24, 10.72, {
  cam(p, t) {
    if (t < 7.0) { const k = ease(ramp(t, 4.24, 7.0)); return zoomCam(EU, Z1, k); }
    if (t < 8.6) { const k = ease(ramp(t, 7.0, 8.6)); return camAt(km(0, 0, 0), lerp(0.75, 0.5, k), lerp(75, 88, k), lerp(52, 62, k)); }
    const k = ease(ramp(t, 8.6, 10.72)); return camAt(km(0, 0, 0), lerp(0.5, 0.44, k), lerp(88, 92, k), lerp(62, 68, k));
  },
  up(p, t) {
    C.ISL_FLAG.g.visible = false;
    const show = t > 7.0; C.BANK.visible = show;
    // measurement bar 224 m
    const mb = C.DYN.measure; mb.visible = t > 8.6; if (mb.visible) { const k = eout(ramp(t, 8.62, 9.1)); mb.scale.x = Math.max(0.001, k); }
    C.DYN.beacon.visible = t < 6.1; if (C.DYN.beacon.visible) beacon(t, 1);
  },
  labels: t => [
    lab('ESPAÑA', LL(-3.7, 40.2), 4.4, 0, 0, 'l', 5.9), lab('FRANCIA', LL(2.4, 46.8), 4.5, 0, 0, 'l', 5.9),
    lab('RÍO BIDASOA', LL(-1.7661, 43.3422), 5.0, 170, -150, 'y', 6.5),
    lab('ESPAÑA', km(-60, 10, 140), 6.9, -70, 120, 'l r', 10.72), lab('FRANCIA', km(-60, 10, -150), 7.4, 60, -110, 'l b', 10.72),
    lab('RÍO BIDASOA', km(-190, 2, 10), 6.6, 150, -40, 's y', 8.6),
    lab('ISLA', km(-20, 8, 0), 7.9, -170, -40, 'y', 8.6),
  ],
});
// measurement bar
{
  const g = new THREE.Group(); const m = C.M(0xffd23f, { emissive: 0xffa000, ei: 0.6 });
  C.box(224, 1.6, 2.2, m, 0, 0, 0, g); C.box(1.6, 9, 2.2, m, -112, 0, 0, g); C.box(1.6, 9, 2.2, m, 112, 0, 0, g);
  const gg = new THREE.Group(); gg.add(g); gg.position.set(0, T_TOP + 18, 0); C.DYN.measure = gg; C.ISL.add(gg); gg.visible = false;
}
function beacon(t, s) {
  const B = C.BEACON; const d = camera.position.distanceTo(B.position) || 1;
  B.position.copy(LL(-1.7661, 43.3422, 0)); const sz = d * 0.05 * s * (1 + Math.sin(t * 8) * 0.15);
  B.userData.sp.scale.setScalar(sz); B.userData.ring.scale.setScalar(sz * (0.6 + ((t * 1.2) % 1) * 1.2)); B.userData.ring.material.opacity = 1 - ((t * 1.2) % 1);
}
// S4 month ring 10.72 - 14.72
shot(10.72, 14.72, {
  cam: (p, t) => camAt(km(0, 88, 0), lerp(0.56, 0.5, ease(p)), lerp(-8, 8, p), lerp(12, 15, p)),
  up(p, t) {
    C.DYN.ring.visible = true; C.ISL_FLAG.g.scale.setScalar(3.4);
    const ring = C.RING; ring.position.set(0, 120, 0); ring.lookAt(camera.position);
    const R = 72;
    C.RING_T.forEach((T, m) => {
      const a = -(m / 12) * Math.PI * 2 + Math.PI / 2; T.g.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      const es = m >= 1 && m <= 6; const order = es ? m - 1 : (m + 5) % 12; // FEB..JUL -> 0..5, AGO..ENE -> 0..5
      const tOn = es ? lerp(10.9, 11.78, order / 5) : lerp(12.82, 13.62, order / 5);
      const on = t >= tOn; const k = (t - tOn) * 30;
      T.mat.color.set(on ? 0xffffff : 0xa9a9a9); T.mat.emissiveIntensity = on ? 0.5 : 0.12; T.mat.opacity = 1;
      T.g.scale.setScalar(on ? (k < 6 ? lerp(1.35, 1, k / 6) : 1) : 0.85);
    });
    flagSwitch(C.ISL_FLAG, t, 13.95, 'ESP', 'FRA', 0.5);
    C.confetti(t, 13.9, V3(38, T_TOP + 50, 6), 'FRA', 2.4);
  },
  labels: t => [lab('ESPAÑOLA', islP(38, T_TOP + 30, 6), 12.0, -230, 60, 'l r', 12.7), lab('FRANCESA', islP(38, T_TOP + 30, 6), 14.0, 230, 60, 'l b')],
});
// S5 old map -> satellite 14.72 - 18.16
shot(14.72, 18.16, {
  cam: (p, t) => camAt(km(lerp(-350, 0, ease(p)), 0, lerp(-250, 0, ease(p))), lerp(5.6, 2.6, ease(p)), lerp(-6, 6, p), lerp(76, 66, p)),
  up(p, t) {
    const w = lerp(1.1, -0.15, ease(ramp(t, 16.35, 17.7))); C.U.wipe.value = w;
    C.WATER.visible = t > 17.7; C.FOREST.visible = w < 0.55; C.NEAR.visible = w < 0.4;
    C.HOUSES.scale.y = Math.max(0.0001, eout(ramp(t, 16.8, 17.9)));
    C.BANK.visible = false; C.ISL_FLAG.g.visible = false;
    C.DYN.islglow.visible = true; const blink = Math.floor(t * 4) % 2;
    C.ISL_GLOW.material.color.set(blink ? 0xff3b30 : 0x2f6bff); C.ISL_GLOW.scale.setScalar(1 + 0.25 * Math.sin(t * 12) * 0);
    if (t < 17.0) { scene.background.set(0xe9dcc0); scene.fog.color.set(0xe9dcc0); }
  },
  labels: t => [lab('SIGLOS', islP(0, 0, 0), 17.3, 0, -190, 'l y')],
});
// S6 flag close-up -> monolith 18.16 - 22.88
shot(18.16, 22.88, {
  cam(p, t) {
    if (t < 21.5) { const k = ease(ramp(t, 18.16, 21.5)); return camAt(islP(38 + 3.5, T_TOP + 13.5, 6), lerp(0.016, 0.021, k), lerp(12, 28, k), lerp(4, 8, k)); }
    const k = ease(ramp(t, 21.5, 22.6));
    const a = islP(38 + 3.5, T_TOP + 13.5, 6), b = islP(0, T_TOP + 3.4, 0);
    return camAt(a.lerp(b, k), lerp(0.021, 0.0135, k) - 0.0015 * ramp(t, 22.6, 22.88), lerp(28, 6, k), lerp(8, 9, k));
  },
  up(p, t) {
    C.BANK.visible = false;
    flagSwitch(C.ISL_FLAG, t, 20.75, 'FRA', 'ESP', 0.55);
    vigEl.style.opacity = 0.25 + 0.75 * ease(ramp(t, 21.4, 22.6));
    const dim = ease(ramp(t, 21.5, 22.8)); sun.color.setRGB(1, lerp(0.94, 0.78, dim), lerp(0.84, 0.55, dim)); hemi.intensity = lerp(1.45, 1.05, dim);
  },
  labels: t => [lab('¿CÓMO EMPEZÓ?', islP(0, T_TOP + 6.5, 0), 22.0, 0, -300, 'l y')],
});
// S7a 1659 wide 22.88 - 25.36
function set1659(t) {
  C.DYN.p1659.visible = true; C.MONO.visible = false; C.ISL_FLAG.g.visible = false; C.BANK.visible = false; C.HOUSES.visible = false;
  scene.background.set(0xf3d9a8); scene.fog.color.set(0xf3d9a8); hemi.color.set(0xfff0d0); sun.color.set(0xffe0b0);
  C.GUARDS.forEach((G, i) => C.pose(G, { armR: [0.3, 0.15, 1.1], armL: [0, 0.1, 0.2] }, t + i));
}
shot(22.88, 25.36, {
  cam: (p, t) => camAt(islP(0, T_TOP + 3, 0), lerp(0.16, 0.085, ease(p)), lerp(140, 165, p), lerp(34, 22, p)),
  up(p, t) {
    set1659(t);
    // kings stand at pavilion ends
    C.KING_ES.g.position.set(-8, T_TOP + 0.3, 4); C.KING_ES.g.rotation.y = Math.PI / 2 - 0.3; C.KING_FR.g.position.set(8, T_TOP + 0.3, 4); C.KING_FR.g.rotation.y = -Math.PI / 2 + 0.3;
    C.pose(C.KING_ES, {}, t); C.pose(C.KING_FR, {}, t);
  },
  labels: t => [lab('ESPAÑA', islP(-17, T_TOP + 13, 9), 23.4, -120, -60, 'r', 25.36), lab('FRANCIA', islP(17, T_TOP + 13, 9), 23.6, 120, -60, 'b', 25.36)],
});
// S7b kings meet & handshake 25.36 - 27.36
shot(25.36, 27.36, {
  cam: (p, t) => camAt(islP(0, T_TOP + 1.55, 0), lerp(0.0062, 0.0048, ease(p)), lerp(12, -4, p), lerp(6, 3, p)),
  up(p, t) {
    set1659(t);
    const k = ease(ramp(t, 25.36, 26.4));
    const xs = lerp(2.4, 0.38, k);
    C.KING_ES.g.position.set(-xs, T_TOP + 0.3, -0.26); C.KING_ES.g.rotation.y = Math.PI / 2;
    C.KING_FR.g.position.set(xs, T_TOP + 0.3, 0.26); C.KING_FR.g.rotation.y = -Math.PI / 2;
    const walking = t < 26.4; const shake = ramp(t, 26.3, 26.7);
    const wp = walking ? C.walkPose(t, 8, 0.4) : {};
    const sh = Math.sin(t * 14) * 0.08 * ramp(t, 26.6, 26.8) * (1 - ramp(t, 27.1, 27.3));
    const armShake = [lerp(0.2, 1.05, shake) + sh, lerp(0.12, -0.18, shake), lerp(0.25, 0.25, shake)];
    C.pose(C.KING_ES, { ...wp, armR: shake > 0 ? armShake : wp.armR, brow: 'neutral', headY: 0, smile: true }, t);
    C.pose(C.KING_FR, { ...wp, armR: shake > 0 ? armShake : wp.armR, brow: 'neutral', headY: 0, smile: true }, t);
  },
  labels: t => [],
});
// S7c signing 27.36 - 30.16
shot(27.36, 30.16, {
  cam: (p, t) => camAt(islP(0, T_TOP + 1.5, -3.6), lerp(0.0085, 0.0072, ease(p)), lerp(-12, 8, p), lerp(24, 18, p)),
  up(p, t) {
    set1659(t);
    C.KING_ES.g.position.set(-0.75, T_TOP + 0.3, -4.1); C.KING_ES.g.rotation.y = 0.15;
    C.KING_FR.g.position.set(0.85, T_TOP + 0.3, -4.2); C.KING_FR.g.rotation.y = -0.15;
    const wr = Math.sin(t * 9) * 0.06;
    C.pose(C.KING_ES, { lean: 0.32, armR: [0.75 + wr, -0.15, 0.9], armL: [0.5, 0.1, 0.9], headX: 0.35, headY: 0 }, t);
    C.pose(C.KING_FR, { lean: 0.2, armR: [0.6, -0.1, 0.8], armL: [0.2, 0.1, 0.4], headX: 0.3, headY: -0.2, smile: true }, t);
  },
  labels: t => [lab('PAZ', islP(0, T_TOP + 1.5, -2.6), 27.9, 0, -330, 'l y', 28.5)],
});
// S8 border line 30.16 - 33.6
shot(30.16, 33.6, {
  cam: (p, t) => { const k = ease(p); return camAt(lerp3(LL(1.2, 42.75), LL(0.4, 42.95), k), lerp(560, 520, k), lerp(98, 92, k), lerp(50, 55, k)); },
  up(p, t) {
    C.DYN.border.visible = true; const k = ease(ramp(t, 30.25, 32.9)); C.borderDraw(Math.max(0.002, k));
    C.BORDER.scale.y = exFor(camera.position.distanceTo(LL(0.8, 42.8))) / 3;
    C.DYN.beacon.visible = t > 32.6; if (C.DYN.beacon.visible) beacon(t, 0.8);
  },
  labels: t => [
    lab('FRANCIA', LL(1.4, 44.0), 30.3, 0, 0, 'l b'), lab('ESPAÑA', LL(0.5, 41.85), 30.4, 0, 0, 'l r'),
    lab('PIRINEOS', LL(1.0, 42.75), 30.6, 120, 110, 's'),
    lab('MAR MEDITERRÁNEO', LL(3.45, 42.45), 30.3, -60, 120, 's b'), lab('MAR CANTÁBRICO', LL(-2.6, 43.65), 32.6, -20, -110, 's b'),
  ],
});
const lerp3 = (a, b, k) => a.clone().lerp(b, k);
// S9a no owner 33.6 - 36.08
shot(33.6, 36.08, {
  cam: (p, t) => camAt(islP(34, T_TOP + 14, 5), lerp(0.06, 0.048, ease(p)), lerp(330, 345, p), lerp(8, 10, p)),
  up(p, t) {
    C.ISL_FLAG.fm.visible = false; C.BANK.visible = true; C.FLAG_ES.g.scale.setScalar(1); C.FLAG_FR.g.scale.setScalar(1);
    C.DYN.qmark.visible = true; const q = C.DYN.qmark; q.position.set(38, T_TOP + 21 + Math.sin(t * 3) * 0.6, 6); const k = (t - 34.2) * 30; q.scale.setScalar(t < 34.2 ? 0.001 : 8 * popScale(k)); q.material.rotation = Math.sin(t * 4) * 0.12;
  },
  labels: t => [lab('SIN DUEÑO', islP(38, T_TOP + 10, 6), 35.2, 170, 160, 'l y')],
});
// question mark sprite
{
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  g.font = '230px Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22; g.strokeStyle = '#000'; g.strokeText('?', 128, 136); g.fillStyle = '#FFD23F'; g.fillText('?', 128, 136);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); C.ISL.add(sp); C.DYN.qmark = sp; sp.visible = false;
  window.__qcv = () => { const g2 = cv.getContext('2d'); g2.clearRect(0, 0, 256, 256); g2.font = '230px Anton, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineWidth = 22; g2.strokeStyle = '#000'; g2.strokeText('?', 128, 136); g2.fillStyle = '#FFD23F'; g2.fillText('?', 128, 136); t.needsUpdate = true; };
}
// S9b fishermen 36.08 - 38.4
shot(36.08, 38.4, {
  cam: (p, t) => camAt(islP(130, 2, 1), lerp(0.058, 0.05, ease(p)), lerp(-14, 4, p), lerp(30, 26, p)),
  up(p, t) {
    C.DYN.boats.visible = true; C.ISL_FLAG.fm.visible = false;
    C.fishers.forEach((F, i) => {
      const b = F.b; b.position.y = 0.4 + Math.sin(t * 2.2 + i) * 0.12; b.rotation.z = Math.sin(t * 1.7 + i) * 0.04;
      const ph = Math.sin(t * 6 + i * 1.3); const shout = (Math.floor(t * 3 + i) % 2) === 0;
      const point = [1.3 + ph * 0.1, -0.1, 0.1];
      C.pose(F.C, F.second ? { armR: [0.4, 0.3, 1.2], armL: [0.4, 0.3, 1.2], brow: 'angry', mouth: shout ? 0.6 : 0.1, twist: 0.3 } : { armR: point, armL: [2.4 + ph * 0.25, 0.3, 0.3], brow: 'angry', mouth: shout ? 0.8 : 0.15, headY: 0.4 }, t);
    });
    C.fishJump(t);
  },
  labels: t => [lab('PESCADORES ESPAÑOLES', islP(131, 4, 14), 36.3, -40, 230, 's r'), lab('PESCADORES FRANCESES', islP(133, 4, -12), 36.6, 40, -240, 's b')],
});
// S10a split + clock 38.4 - 43.36
shot(38.4, 43.36, {
  cam: (p, t) => camAt(islP(0, 45, 0), lerp(0.4, 0.33, ease(p)), lerp(102, 84, p), lerp(30, 36, p)),
  up(p, t) {
    C.DYN.split.visible = true; C.ISL_FLAG.g.visible = false; C.BANK.visible = true;
    C.CLOCK.position.set(0, 95, 0); C.ISL.updateMatrixWorld(true);
    const cw = C.CLOCK.parent.localToWorld(C.CLOCK.position.clone()); C.CLOCK.lookAt(camera.position.clone()); // world lookAt
    C.CLOCK.scale.setScalar(eback(ramp(t, 38.5, 39.0)) * 1.0 + 0.001);
    const turn = ease(ramp(t, 39.4, 43.2)) * 2; // two full years
    const ang = turn * Math.PI * 2 + (1 / 12) * Math.PI * 2; // start at FEB
    C.HAND.rotation.z = -ang;
    const mf = ((ang / (Math.PI * 2)) * 12) % 12; const own = (mf >= 1 && mf < 7) ? 'ESP' : 'FRA';
    C.halfES.material.opacity = own === 'ESP' ? 0.95 : 0.25; C.halfFR.material.opacity = own === 'FRA' ? 0.95 : 0.25;
    const k = ramp(t, 39.36, 39.9); C.halfES.position.y = C.halfFR.position.y = T_TOP + 0.25;
    C.halfES.position.x = -lerp(0, 8, eback(k)); C.halfFR.position.x = lerp(0, 8, eback(k)); C.DIVIDER.scale.y = Math.max(0.01, eback(k));
  },
  labels: t => [lab('6 MESES', islP(-60, 6, 0), 42.1, -170, 40, 'l r'), lab('6 MESES', islP(60, 6, 0), 42.4, 170, 40, 'l b')],
});
// S10b ceremony 43.36 - 45.84
shot(43.36, 45.84, {
  cam: (p, t) => camAt(islP(38, T_TOP + 1.45, -2.2), lerp(0.0145, 0.0095, ease(p)), lerp(-22, 6, p), lerp(9, 5, p)),
  up(p, t) {
    C.DYN.cere.visible = true; C.ISL_FLAG.g.visible = false; C.MONO.visible = true;
    const sal = ramp(t, 43.6, 43.9) * (1 - ramp(t, 44.5, 44.75));
    const give = ease(ramp(t, 44.6, 45.3));
    C.SOLD.forEach((S, i) => {
      if (S.off) {
        const arm = S.isES ? [lerp(lerp(0.1, 1.9, sal), 1.1, give), lerp(0.1, 0.9, sal) * (1 - give), lerp(lerp(0.2, 2.3, sal), 0.3, give)] : [lerp(lerp(0.1, 1.9, sal), 1.1, give), lerp(0.1, 0.9, sal) * (1 - give), lerp(lerp(0.2, 2.3, sal), 0.3, give)];
        C.pose(S.C, { armR: arm, armL: [0, 0.05, 0.1], headY: 0, brow: 'neutral', smile: false }, t);
      } else C.pose(S.C, { armR: [0.35, 0.05, 1.3], armL: [0, 0.05, 0.1], headY: 0, smile: false }, t + i);
    });
    // key travels from FR officer hand to ES officer hand
    const fr = C.SOLD.find(s => s.off && !s.isES).C, es = C.SOLD.find(s => s.off && s.isES).C;
    fr.armR.hold.updateMatrixWorld(true); es.armR.hold.updateMatrixWorld(true);
    const a = C.CERE.worldToLocal(fr.armR.hold.getWorldPosition(V3())), b = C.CERE.worldToLocal(es.armR.hold.getWorldPosition(V3()));
    const kk = ease(ramp(t, 44.95, 45.35)); C.CERE.userData.key.position.copy(a.lerp(b, kk)); C.CERE.userData.key.rotation.set(0, t * 2, 0.3);
  },
  labels: t => [lab('ESPAÑA', islP(36.6, T_TOP + 2.1, -3), 43.5, -90, -250, 'r'), lab('FRANCIA', islP(39.4, T_TOP + 2.1, -3), 43.7, 90, -250, 'b'), lab('LLAVE', C.CERE.localToWorld(C.CERE.userData.key.position.clone()), 44.9, 0, 260, 'y')],
});
// S11 aerial 45.84 - 53.6
shot(45.84, 53.6, {
  cam(p, t) {
    if (t < 50.9) { const k = ease(ramp(t, 45.84, 50.9)); return camAt(islP(lerp(10, 0, k), 2, 0), lerp(0.47, 0.36, k), lerp(70, 104, k), lerp(56, 48, k)); }
    const k = ease(ramp(t, 50.9, 53.6)); const a = islP(0, 2, 0), b = islP(-100, T_TOP + 3.2, 0);
    return camAt(a.lerp(b, k), Math.exp(lerp(ln(0.36), ln(0.022), k)), lerp(104, 255, k), lerp(48, 12, k));
  },
  up(p, t) {
    C.ISL_FLAG.g.visible = false; C.BANK.visible = false; C.DYN.sign.visible = true; C.SIGN.scale.setScalar(1.6);
    C.DYN.perim.visible = t > 47.95 && t < 50.4;
  },
  labels: t => [
    lab('EL CONDOMINIO MÁS PEQUEÑO DEL MUNDO', islP(0, 10, -30), 46.2, 0, -360, 's y', 48.1),
    lab('MONOLITO', islP(0, T_TOP + 7, 0), 50.4, -170, -190, '', 51.9),
    lab('ÁRBOLES', islP(45, T_TOP + 12, 8), 51.28, 180, -120, '', 52.2),
    lab('PROHIBIDO PISARLA', islP(-100, T_TOP + 4.2, 0), 52.16, 0, -330, 'l r'),
  ],
});
// S12 calendar DIC -> FEB 53.6 - 58.4
shot(53.6, 58.4, {
  cam: (p, t) => camAt(km(31, 30, 16), lerp(0.08, 0.072, ease(p)), lerp(-16, -8, p), lerp(7, 10, p)),
  up(p, t) {
    C.DYN.cal2.visible = true; C.ISL_FLAG.g.scale.setScalar(2.2);
    C.CAL2.g.position.set(21.5, 41, 36); C.CAL2.g.rotation.set(0, 0.15, 0);
    const r = calFlip(C.CAL2, t, [11, 0, 1], [56.55, 56.95], 0.32);
    // flying pages
    [56.55, 56.95].forEach((tf, i) => {
      const P = C.FLY[i]; const k = t - tf - 0.2; P.visible = k > 0 && k < 1.4;
      if (P.visible) { const m = [11, 0][i]; P.material.map = C.monthPage(m); P.material.emissiveMap = C.monthPage(m); P.material.needsUpdate = true;
        P.position.set(21.5 + k * 10 + (i ? -4 : 4) * k, 41 + 4.5 + k * 15 - k * k * 3, 36 + k * 8); P.rotation.set(k * 3, k * 4 * (i ? -1 : 1), k * 2); }
    });
    C.CAL2.top.visible = C.CAL2.top.visible && true;
    flagSwitch(C.ISL_FLAG, t, 57.85, 'FRA', 'ESP', 0.5);
    C.confetti(t, 57.8, V3(38, T_TOP + 30, 6), 'ESP', 1.6);
  },
  labels: t => [lab("HOY", km(21.5, 42, 36), 53.7, -150, -60, 'l y', 56.4), lab('FRANCESA', islP(38, T_TOP + 30, 6), 55.9, 150, -90, 'b', 57.6), lab('ESPAÑOLA', islP(38, T_TOP + 30, 6), 57.9, 150, -90, 'r')],
});
// S13 pull back to Europe 58.4 - 62
const Z_END = { look: LL(3.0, 45.5), dist: 3600, yaw: 0, pitch: 74 };
shot(58.4, 62.5, {
  cam: (p, t) => { const k = ease(ramp(t, 58.4, 61.2)); const z0 = { look: km(0, 0, 0), dist: 0.5, yaw: 30, pitch: 55 }; const c = zoomCam(z0, Z_END, k); return c; },
  up(p, t) {
    C.DYN.beacon.visible = true; beacon(t, 1.1);
    C.DYN.border.visible = camera.position.distanceTo(C.BEACON.position) > 250; C.borderDraw(1); C.BORDER.scale.y = exFor(camera.position.length()) / 3;
  },
  labels: t => [lab('ESPAÑA', LL(-3.7, 40.2), 60.2, 0, 0, 'l r'), lab('FRANCIA', LL(2.4, 46.8), 60.3, 0, 0, 'l b')],
});

// ---------------- frame driver ----------------
window.setFrame = function (f) {
  const t = f / FPS;
  let si = 0; for (let i = 0; i < SH.length; i++) if (t >= SH[i].t0) si = i;
  const S = SH[si]; const p = clamp((t - S.t0) / (S.t1 - S.t0));
  resetState();
  [C.FLAG_ES, C.FLAG_FR].forEach(F => F.g.scale.setScalar(1)); C.ISL_FLAG.fm.visible = true; C.ISL_FLAG.set(t < 14 ? 'ESP' : 'FRA');
  C.CONF.im.visible = false;
  const c = S.cam(p, t);
  const kf = (t - S.t0) * FPS; const punch = (si > 0 && kf < 6) ? (1 - kf / 6) : 0;
  camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look);
  const dist = c.pos.distanceTo(c.look);
  camera.near = Math.max(0.00003, dist * 0.015); camera.far = dist * 25 + 20;
  camera.fov = 40 * (1 - 0.08 * punch * punch); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const ex = exFor(dist); C.T_EUR.scale.y = ex; C.T_PYR.scale.y = ex;
  scene.fog.near = dist * 2.2; scene.fog.far = dist * 7;
  const near = dist < 25; C.HOUSES.visible = C.HOUSES.visible && near; C.FOREST.visible = C.FOREST.visible && near; C.NEAR.visible = C.NEAR.visible && dist < 4;
  const ol = dist < 2.5; [C.HOUSES.children[0].material, C.HOUSES.children[1].material, C.FOREST.children[0].material].forEach(m => m.userData.outlineParameters = { visible: ol });
  C.LOCAL.visible = dist < 60;
  S.up && S.up(p, t, f);
  C.waveFlags(t);
  C.wTex.offset.x = -t * 0.04;
  // lights
  const right = V3().setFromMatrixColumn(camera.matrixWorld, 0), upv = V3().setFromMatrixColumn(camera.matrixWorld, 1), back = V3().setFromMatrixColumn(camera.matrixWorld, 2);
  sun.target.position.copy(c.look); sun.position.copy(c.look).add(V3(-0.5, 0.8, 0.35).normalize().multiplyScalar(dist * 1.2)).add(right.multiplyScalar(-0.2 * dist));
  const sc = sun.shadow.camera, sz = Math.max(0.002, dist * 0.8); sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.near = dist * 0.05; sc.far = dist * 4; sc.updateProjectionMatrix();
  sun.shadow.normalBias = dist * 0.0015; sun.castShadow = dist < 5;
  // overlay
  hook(t); captions(t); big(t); endText(t);
  labels(S.labels ? S.labels(t) : [], t);
  effect.render(scene, camera);
  const img = document.getElementById('shot');
  img.src = renderer().domElement.toDataURL('image/jpeg', 0.95);
  return img.decode().then(() => si);
};
function renderer() { return C.renderer; }
window.ready = true;
