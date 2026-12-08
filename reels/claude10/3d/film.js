// "Claude 10 contra as IAs": estadio, coreografía de 8 escenas, cámara, cubos, confeti.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePlayer, applyPose, runPose, mix } from './player.js';
import { CAST } from './cast.js';
import { rng, pitchTexture, ballTextures, adTexture, flagTexture, radialSprite, cubeTexture, texFrom } from './tex.js';

const GOAL_Z = -50;
const sm = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// trayectoria por claves [t, x, z] con Catmull-Rom en el tiempo
function track(keys) {
  return (t) => {
    if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
    const n = keys.length;
    if (t >= keys[n - 1][0]) return [keys[n - 1][1], keys[n - 1][2]];
    let i = 0; while (keys[i + 1][0] < t) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const u = (t - k1[0]) / (k2[0] - k1[0]);
    const cr = (p0, p1, p2, p3) => {
      // Catmull-Rom no uniforme aproximado con tangentes escaladas por tiempo
      const m1 = (p2 - p0) / ((k2[0] - k0[0]) || 1) * (k2[0] - k1[0]);
      const m2 = (p3 - p1) / ((k3[0] - k1[0]) || 1) * (k2[0] - k1[0]);
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
    };
    return [cr(k0[1], k1[1], k2[1], k3[1]), cr(k0[2], k1[2], k2[2], k3[2])];
  };
}

function distTable(path, t1 = 30.5, dt = 1 / 120) {
  const d = [0]; let [px, pz] = path(0);
  for (let t = dt; t <= t1; t += dt) { const [x, z] = path(t); d.push(d[d.length - 1] + Math.hypot(x - px, z - pz)); px = x; pz = z; }
  return (t) => { const f = clamp01(t / t1) * (d.length - 1); const i = Math.floor(f); return d[i] + ((d[Math.min(d.length - 1, i + 1)] - d[i]) * (f - i)); };
}

function velocity(path, t, h = 0.08) {
  const [a, b] = path(t - h), [c, d] = path(t + h);
  return [(c - a) / (2 * h), (d - b) / (2 * h)];
}

// segmentos de pose con fundido
function poseTimeline(segs, fade = 0.14) {
  return (t, ctx) => {
    let i = segs.findIndex(s => t >= s[0] && t < s[1]);
    if (i < 0) i = t < segs[0][0] ? 0 : segs.length - 1;
    const s = segs[i];
    let q = s[2](t, ctx);
    if (i > 0 && t - s[0] < fade) q = mix(segs[i - 1][2](t, ctx), q, sm((t - s[0]) / fade));
    return q;
  };
}

export async function film(renderer, W, H) {
  const R = rng(2026);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1430, 0.0035);

  // ---------- cielo ----------
  {
    const g = new THREE.SphereGeometry(400, 32, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {},
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
        void main(){ float y = clamp(vP.y,0.,1.); vec3 c = mix(vec3(0.11,0.16,0.33), vec3(0.015,0.025,0.07), pow(y,0.6));
        vec3 q = floor(vP*300.); float s = step(0.9975, h(q)) * smoothstep(0.15,0.5,y); c += s*0.6; gl_FragColor = vec4(c,1.); }`,
    });
    scene.add(new THREE.Mesh(g, m));
  }

  // ---------- luces ----------
  scene.add(new THREE.HemisphereLight(0xa9c2ff, 0x2a4a1c, 0.85));
  scene.add(new THREE.AmbientLight(0x404a66, 0.35));
  const key = new THREE.DirectionalLight(0xfff3e0, 3.2);
  const key2 = new THREE.DirectionalLight(0xdfe8ff, 1.6);
  for (const L of [key, key2]) {
    L.castShadow = true; L.shadow.mapSize.set(4096, 4096); L.shadow.bias = -0.0004; L.shadow.normalBias = 0.02;
    Object.assign(L.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 120 });
    scene.add(L, L.target);
  }
  key2.shadow.mapSize.set(2048, 2048);
  const KEY_DIR = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
  const KEY2_DIR = new THREE.Vector3(0.6, 0.7, -0.4).normalize();

  // ---------- cancha ----------
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(80, 120), new THREE.MeshStandardMaterial({ map: pitchTexture(GOAL_Z), roughness: 0.92 }));
  pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
  // pasto fuera de la cancha
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x2f6e22, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; scene.add(outer);

  // hojas de césped una por una (instanciadas) a lo largo de la jugada
  {
    const blade = new THREE.BufferGeometry();
    const w = 0.006, h = 1;
    blade.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.5, 0.004, w * 0.6, h * 0.5, 0.004, 0, h, 0.012], 3));
    blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    blade.computeVertexNormals();
    const areas = [
      [-6, 6, 4, -56, 180], // franja de toda la jugada
      [-3.5, 3.5, 1.5, -14, 900], // escena 1-2: primer plano de los pies
      [-5.8, 4.5, -19, -28, 800], // escena 4: plano a ras del césped
      [-5, 4.5, -40, -53, 420], // arco
      [4, 24, -33, -44, 200], // festejo
    ];
    let total = 0; for (const a of areas) total += Math.round((a[1] - a[0]) * (a[2] - a[3]) * a[4]);
    const im = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), total);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    let n = 0;
    for (const a of areas) {
      const cnt = Math.round((a[1] - a[0]) * (a[2] - a[3]) * a[4]);
      for (let i = 0; i < cnt; i++) {
        const x = lerp(a[0], a[1], R()), z = lerp(a[3], a[2], R());
        const hh = 0.022 + R() * 0.03;
        e.set((R() - 0.5) * 0.7, R() * Math.PI * 2, (R() - 0.5) * 0.7);
        q.setFromEuler(e);
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1 + R() * 0.6, hh, 1));
        im.setMatrixAt(n, m4);
        const stripe = Math.floor((z + 60) / 5) % 2;
        col.setHSL(0.27 + R() * 0.05, 0.55 + R() * 0.2, (stripe ? 0.3 : 0.36) + R() * 0.1);
        im.setColorAt(n, col); n++;
      }
    }
    im.receiveShadow = true;
    scene.add(im);
  }

  // ---------- arco y red ----------
  const goal = new THREE.Group(); goal.position.z = GOAL_Z; scene.add(goal);
  const postM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 1 });
  const GW = 3.66, GH = 2.44, GD = 2.0;
  for (const x of [-GW, GW]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, GH, 20), postM); p.position.set(x, GH / 2, 0); p.castShadow = true; goal.add(p); }
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, GW * 2 + 0.12, 20), postM); b.rotation.z = Math.PI / 2; b.position.y = GH; b.castShadow = true; goal.add(b); }
  const supM = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.5 });
  for (const x of [-GW, GW]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(GD, GH), 8), supM);
    s.position.set(x, GH / 2, -GD / 2); s.rotation.x = Math.atan2(GD, GH); goal.add(s);
    const g2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, GD, 8), supM); g2.rotation.x = Math.PI / 2; g2.position.set(x, 0.02, -GD / 2); goal.add(g2);
  }
  // red: malla hilo por hilo. Paneles: fondo (x,y) en z=-GD, techo, laterales.
  const net = (() => {
    const step = 0.12;
    const verts = [], base = [], idx = [];
    const add = (x, y, z) => { base.push(x, y, z); verts.push(x, y, z); return base.length / 3 - 1; };
    const grid = (nu, nv, f) => {
      const id = [];
      for (let i = 0; i <= nu; i++) { id[i] = []; for (let j = 0; j <= nv; j++) id[i][j] = add(...f(i / nu, j / nv)); }
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        if (i < nu) idx.push(id[i][j], id[i + 1][j]);
        if (j < nv) idx.push(id[i][j], id[i][j + 1]);
      }
    };
    const NU = Math.round(GW * 2 / step), NV = Math.round(GH / step), ND = Math.round(GD / step);
    grid(NU, NV, (u, v) => [lerp(-GW, GW, u), v * GH * 0.98, -GD]); // fondo
    grid(NU, ND, (u, v) => [lerp(-GW, GW, u), GH - v * 0.05, -v * GD]); // techo
    for (const sx of [-GW, GW]) grid(ND, NV, (u, v) => [sx, v * GH * (1 - u * 0.02), -u * GD]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    const ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.85 }));
    goal.add(ls);
    return { g, base };
  })();
  const updateNet = (t, hit) => {
    const p = net.g.attributes.position.array, b = net.base;
    for (let i = 0; i < b.length; i += 3) {
      const x = b[i], y = b[i + 1], z = b[i + 2];
      let dz = Math.sin(t * 1.7 + x * 0.8) * 0.015 * (y / GH), dy = 0;
      if (hit && t > hit.t) {
        const tt = t - hit.t;
        const env = Math.exp(-tt * 2.6) * Math.cos(tt * 11) * 0.62 + Math.exp(-tt * 8) * 0.15;
        const r2 = (x - hit.x) ** 2 + (y - hit.y) ** 2;
        const w = Math.exp(-r2 / 0.75) * (z < -GD * 0.5 ? 1 : 0.35 * (-z / GD));
        dz -= env * w; dy -= Math.abs(env) * w * 0.15;
      }
      p[i] = x; p[i + 1] = y + dy; p[i + 2] = z + dz;
    }
    net.g.attributes.position.needsUpdate = true;
  };

  // ---------- carteles LED ----------
  const ads = [];
  {
    const addBoard = (x, z, ry, len, i) => {
      const t = adTexture(i); t.repeat.set(1, 1);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.12), [0, 0, 0, 0, 1, 1].map(k => k ? new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.4 }) : new THREE.MeshStandardMaterial({ color: 0x15171c })));
      m.position.set(x, 0.45, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; scene.add(m); ads.push(m);
    };
    let i = 0;
    for (let z = -46; z <= 46; z += 8.4) { addBoard(-38, z, Math.PI / 2, 8.2, i++); addBoard(38, z, -Math.PI / 2, 8.2, i++); }
    for (let x = -30; x <= 30; x += 8.4) { addBoard(x, -56.5, 0, 8.2, i++); addBoard(x, 54.5, Math.PI, 8.2, i++); }
  }

  // ---------- tribunas y público ----------
  const crowd = (() => {
    const rows = 26, rowD = 0.85, rise = 0.48, sp = 0.62;
    const stands = [ // [origen, dirección a lo largo, dirección hacia atrás, largo]
      { o: [-42, -56], along: [0, 1], back: [-1, 0], len: 112 },
      { o: [42, -56], along: [0, 1], back: [1, 0], len: 112 },
      { o: [-40, -62], along: [1, 0], back: [0, -1], len: 80 },
      { o: [-40, 58], along: [1, 0], back: [0, 1], len: 80 },
    ];
    const concrete = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.9 });
    for (const s of stands) {
      for (let r = 0; r < rows; r++) {
        const g = new THREE.BoxGeometry(s.along[0] ? s.len : rowD, 0.4, s.along[0] ? rowD : s.len);
        const m = new THREE.Mesh(g, concrete);
        const cx = s.o[0] + s.along[0] * s.len / 2 + s.back[0] * (r * rowD + rowD / 2);
        const cz = s.o[1] + s.along[1] * s.len / 2 + s.back[1] * (r * rowD + rowD / 2);
        m.position.set(cx, 1.2 + r * rise - 0.2, cz); m.receiveShadow = true; scene.add(m);
      }
      // muro frontal y techo
      const wall = new THREE.Mesh(new THREE.BoxGeometry(s.along[0] ? s.len : 0.3, 1.3, s.along[0] ? 0.3 : s.len), new THREE.MeshStandardMaterial({ color: 0x1b2a55, roughness: 0.7 }));
      wall.position.set(s.o[0] + s.along[0] * s.len / 2 - s.back[0] * 0.2, 0.65, s.o[1] + s.along[1] * s.len / 2 - s.back[1] * 0.2); scene.add(wall);
      const roofD = rows * rowD + 4;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(s.along[0] ? s.len + 8 : roofD, 0.8, s.along[0] ? roofD : s.len + 8), new THREE.MeshStandardMaterial({ color: 0x5a6170, roughness: 0.7, emissive: 0x1a1d26 }));
      roof.position.set(s.o[0] + s.along[0] * s.len / 2 + s.back[0] * (roofD / 2 - 2), 1.2 + rows * rise + 6, s.o[1] + s.along[1] * s.len / 2 + s.back[1] * (roofD / 2 - 2)); scene.add(roof);
      // franja de luces bajo el techo
      const strip = new THREE.Mesh(new THREE.BoxGeometry(s.along[0] ? s.len : 0.3, 0.25, s.along[0] ? 0.3 : s.len), new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
      strip.position.set(roof.position.x - s.back[0] * (roofD / 2 - 0.3), roof.position.y - 0.5, roof.position.z - s.back[1] * (roofD / 2 - 0.3)); scene.add(strip);
    }
    // gente
    const people = [];
    for (const s of stands) {
      for (let r = 0; r < rows; r++) {
        const n = Math.floor(s.len / sp);
        for (let k = 0; k < n; k++) {
          const a = k * sp + (r % 2) * sp * 0.5 + (R() - 0.5) * 0.12;
          const x = s.o[0] + s.along[0] * a + s.back[0] * (r * rowD + rowD * 0.55);
          const z = s.o[1] + s.along[1] * a + s.back[1] * (r * rowD + rowD * 0.55);
          people.push({ x, y: 1.2 + r * rise, z, face: Math.atan2(-s.back[0], -s.back[1]), ph: R() * 6.28, sp: 0.8 + R() * 0.6, arms: R(), hs: 0.9 + R() * 0.22, endGoal: s.o[1] === -62 });
        }
      }
    }
    const N = people.length;
    const torsoG = new THREE.CapsuleGeometry(0.19, 0.32, 3, 8); torsoG.translate(0, 0.42, 0); torsoG.scale(1, 1, 0.7);
    const headG = new THREE.SphereGeometry(0.115, 10, 8); headG.translate(0, 0.86, 0);
    const armsG = (() => { // brazos en V hacia arriba
      const a = new THREE.CapsuleGeometry(0.05, 0.42, 2, 6); a.translate(0, 0.25, 0);
      const l = a.clone(); l.rotateZ(0.45); l.translate(-0.2, 0.62, 0);
      const r = a.clone(); r.rotateZ(-0.45); r.translate(0.2, 0.62, 0);
      const g = new THREE.BufferGeometry();
      const merge = (gs) => { const pos = [], nor = [], ind = []; let off = 0; for (const x of gs) { const xi = x.index.array; pos.push(...x.attributes.position.array); nor.push(...x.attributes.normal.array); ind.push(...Array.from(xi, v => v + off)); off += x.attributes.position.count; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ind); return g; };
      return merge([l, r]);
    })();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const torso = new THREE.InstancedMesh(torsoG, mat, N), head = new THREE.InstancedMesh(headG, mat, N), arms = new THREE.InstancedMesh(armsG, mat, N);
    const shirts = ['#74b9e8', '#74b9e8', '#8fc8f0', '#ffffff', '#f2f2f2', '#74b9e8', '#5aa7e0', '#ffffff', '#1d2b5c', '#111111', '#d01c2c', '#ffd400', '#2e7d32', '#ff7a00', '#7b3fa0', '#9e9e9e'];
    const skins = ['#f1c8a8', '#e0ac8a', '#c99a6e', '#a8744f', '#7a4a2e', '#f3cdb6'];
    const c = new THREE.Color();
    people.forEach((p, i) => {
      const sh = shirts[Math.floor(R() * shirts.length)];
      c.set(sh).offsetHSL(0, 0, (R() - 0.5) * 0.08); torso.setColorAt(i, c);
      c.set(skins[Math.floor(R() * skins.length)]); head.setColorAt(i, c);
      c.set(sh).offsetHSL(0, 0, -0.05); arms.setColorAt(i, c);
    });
    for (const m of [torso, head, arms]) scene.add(m);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const update = (t, excite) => {
      for (let i = 0; i < N; i++) {
        const p = people[i];
        const ex = excite(p);
        const jump = Math.max(0, Math.sin(t * (5 + p.sp * 3) + p.ph)) * (0.06 + 0.3 * ex);
        pos.set(p.x, p.y + jump, p.z);
        q.setFromAxisAngle(up, p.face + Math.sin(t * 0.7 + p.ph) * 0.15);
        scl.setScalar(p.hs);
        m4.compose(pos, q, scl);
        torso.setMatrixAt(i, m4); head.setMatrixAt(i, m4);
        const armOn = p.arms < 0.25 + 0.7 * ex;
        if (!armOn) scl.setScalar(0.0001);
        else { const wv = Math.sin(t * 6 + p.ph) * 0.12; q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), wv)); }
        m4.compose(pos, q, scl); arms.setMatrixAt(i, m4);
      }
      torso.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    };
    // banderas (tela que ondea en el shader)
    const flagT = flagTexture();
    const flagG = new THREE.PlaneGeometry(1.6, 1.0, 16, 8); flagG.translate(0.8, 0, 0);
    const flagM = new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.75 });
    const uT = { value: 0 };
    flagM.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uT;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
        float w = transformed.x / 1.6;
        transformed.z += sin(transformed.x * 3.5 - uT * 7.0 + ph) * 0.22 * w + sin(transformed.y*4.0 + uT*5.0+ph)*0.05*w;
        transformed.y += sin(transformed.x * 2.0 - uT * 6.0 + ph) * 0.06 * w - 0.12 * w * w;`);
    };
    const flagPos = people.filter(() => R() < 0.035);
    const flags = new THREE.InstancedMesh(flagG, flagM, flagPos.length);
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 6).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: 0xdddddd }), flagPos.length);
    flagPos.forEach((p, i) => {
      m4.compose(new THREE.Vector3(p.x, p.y + 0.4, p.z), new THREE.Quaternion().setFromAxisAngle(up, p.face + Math.PI / 2 + (R() - 0.5)), new THREE.Vector3(1, 1, 1)); poles.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(p.x, p.y + 2.2, p.z), new THREE.Quaternion().setFromAxisAngle(up, p.face + Math.PI / 2 + (R() - 0.5) * 1.5), new THREE.Vector3(1, 1, 1)); flags.setMatrixAt(i, m4);
    });
    scene.add(flags, poles);
    // trapos largos colgados del muro (celeste y blanco)
    for (let i = 0; i < 10; i++) {
      const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 64; const g2 = c2.getContext('2d');
      for (let k = 0; k < 16; k++) { g2.fillStyle = k % 2 ? '#ffffff' : '#74b9e8'; g2.fillRect(k * 32, 0, 32, 64); }
      const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.4, 24, 2), new THREE.MeshStandardMaterial({ map: texFrom(c2), side: THREE.DoubleSide, roughness: 0.8 }));
      const side = i % 4;
      if (side < 2) { b.position.set(side ? 41.6 : -41.6, 1.6, -48 + i * 10); b.rotation.y = side ? -Math.PI / 2 : Math.PI / 2; }
      else { b.position.set(-32 + i * 6.5, 1.6, side === 2 ? -61.6 : 57.6); if (side === 3) b.rotation.y = Math.PI; }
      scene.add(b);
    }
    return { update, uT };
  })();

  // ---------- torres de luz ----------
  const haloT = radialSprite();
  for (const [x, z] of [[-48, -64], [48, -64], [-48, 64], [48, 64], [-50, 0], [50, 0]]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 44, 10), new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.5, roughness: 0.5 }));
    tower.position.set(x, 22, z); scene.add(tower);
    const panel = new THREE.Group(); panel.position.set(x, 45, z); panel.lookAt(0, 0, 0); scene.add(panel);
    const back = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 0.4), new THREE.MeshStandardMaterial({ color: 0x1c1f26 })); back.position.z = -0.3; panel.add(back);
    const lampG = new THREE.CircleGeometry(0.34, 16), lampM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const l = new THREE.Mesh(lampG, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 3.4, 3.1) })); l.position.set(-3.85 + i * 1.1, -1.65 + j * 1.1, 0); panel.add(l); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: 0xfff4dc, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    halo.scale.set(34, 34, 1); halo.position.set(x, 45, z); scene.add(halo);
    // cono de luz volumétrico
    const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const mid = new THREE.Vector3(x * 0.45, 22, z * 0.45);

  }

  // ---------- pelota ----------
  const bt = ballTextures();
  const BR = 0.11;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 64, 48), new THREE.MeshPhysicalMaterial({ map: bt.map, bumpMap: bt.bump, bumpScale: 2, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }));
  ball.castShadow = true; scene.add(ball);

  // ---------- jugadores ----------
  const P = {};
  for (const k of Object.keys(CAST)) { P[k] = makePlayer(CAST[k]); scene.add(P[k].root); }

  // ---------- coreografía ----------
  const claudePath = track([[0, 0, 0], [1.8, 0, 0], [2.3, 0, -0.45], [3.0, 0.05, -1.8], [4.5, 0.3, -6.3], [6.0, 0.4, -10.6], [6.9, 0.3, -12.9], [7.35, -0.35, -13.6], [7.7, 0.5, -14.4], [8.3, 1.5, -15.9], [9.2, 1.6, -18.2], [10.0, 1.4, -20.2], [11.0, 1.2, -22.6], [11.4, 1.15, -23.4], [12.15, 1.0, -25.4], [13.0, 0.9, -27.2], [14.0, 0.6, -29.0], [14.9, 0.5, -30.0], [15.3, 1.4, -30.6], [15.7, 1.65, -31.6], [16.1, 1.1, -32.6], [16.5, 0.7, -33.4], [17.2, 0.4, -35.4], [18.0, 0.3, -37.6], [19.0, 0.2, -40.3], [19.4, 0.35, -41.2], [19.8, -0.4, -42.1], [20.4, -1.0, -43.4], [21.2, -1.2, -44.5], [22.0, -1.3, -45.3], [22.35, -1.3, -45.5], [23.0, -0.6, -45.9], [24.0, 1.8, -44.8], [25.0, 4.6, -42.6], [26.0, 7.5, -40.6], [30.0, 21.5, -36.0]]);
  const gptPath = track([[0, 0.8, -28], [3, 0.7, -25], [5.5, 0.4, -18.5], [6.8, 0.3, -15.7], [7.25, 0.25, -15.3], [7.75, -1.0, -15.05], [8.3, -1.4, -14.95]]);
  const gemPath = track([[0, 7, -30], [10, 6.5, -26.8], [11.05, 3.4, -24.3], [11.75, 1.0, -24.35], [12.1, 0.25, -24.4], [12.5, 0.1, -24.4]]);
  const grokPath = track([[0, 0.5, -31.2], [30, 0.5, -31.2]]);
  const gkPath = track([[0, 0, -48.6], [18, 0, -48.6], [19.3, 0.25, -48.5], [19.55, 0.3, -48.5], [20.3, 0.9, -48.4], [30, 0.9, -48.4]]);
  const cDist = distTable(claudePath), gDist = distTable(gptPath), gmDist = distTable(gemPath);

  const yawOf = (path, t, fallback) => { const [vx, vz] = velocity(path, t); return Math.hypot(vx, vz) > 0.4 ? Math.atan2(vx, vz) : fallback; };
  let cYawPrev = Math.PI;
  const claudeYaw = (t) => {
    if (t < 2.25) return Math.PI;
    // promedio de dirección para que no tiemble
    let sx = 0, sz = 0;
    for (let k = -3; k <= 3; k++) { const [vx, vz] = velocity(claudePath, t + k * 0.04); const l = Math.hypot(vx, vz) || 1; sx += vx / l; sz += vz / l; }
    return Math.atan2(sx, sz);
  };

  const idle = (t) => ({ py: -0.035 + 0.015 * Math.sin(t * 4), lk: 0.18, rk: 0.18, lh: [-0.08, 0.1], rh: [-0.08, 0.1], prx: 0.05, sx: 0.08, ls: [0.1, 0.25], rs: [0.1, 0.25], le: -0.5, re: -0.5, fist: 0.5 });
  const run = (dist, stride, I = 1, lean = 0.2) => (t) => runPose(dist(t) / stride * Math.PI * 2, I, lean);
  const cRun = run(cDist, 2.2, 1, 0.22);
  const claudePose = poseTimeline([
    [0, 1.75, idle],
    [1.75, 2.35, () => ({ py: -0.03, rh: [-0.55, 0.02], rk: 0.55, ra: 0.35, lk: 0.22, lh: [0.05, 0.06], sx: 0.1, ls: [0.3, 0.38], rs: [-0.25, 0.38], le: -0.6, re: -0.6, fist: 0.4 })],
    [2.35, 7.15, cRun],
    [7.15, 7.62, () => ({ px: 0.13, prz: -0.12, py: -0.1, sz: -0.38, sx: 0.25, lh: [-0.25, 0.5], lk: 0.6, rh: [0.15, 0.08], rk: 0.35, ls: [0.1, 1.0], rs: [-0.1, 0.55], le: -0.7, re: -0.7, fist: 0.6, ny: 0.2 })],
    [7.62, 11.35, cRun],
    [11.35, 12.15, () => ({ lh: [-1.25, 0.12], lk: 1.9, rh: [-0.55, 0.12], rk: 1.65, la: 0.4, ra: 0.3, ls: [-0.4, 1.25], rs: [-0.6, 1.1], le: -0.4, re: -0.4, sx: 0.35, nx: -0.2, fist: 0.4 })],
    [12.15, 14.85, cRun],
    [14.85, 15.12, () => ({ rh: [-0.95, 0.0], rk: 0.3, ra: 0.2, lk: 0.42, lh: [0.15, 0.05], sx: 0.28, py: -0.05, ls: [0.4, 0.5], rs: [-0.3, 0.45], le: -0.8, re: -0.8, fist: 0.6 })],
    [15.12, 19.25, cRun],
    [19.25, 19.7, () => ({ px: -0.13, prz: 0.12, py: -0.1, sz: 0.38, sx: 0.25, rh: [-0.25, 0.5], rk: 0.6, lh: [0.15, 0.08], lk: 0.35, rs: [0.1, 1.0], ls: [-0.1, 0.55], le: -0.7, re: -0.7, fist: 0.6, ny: -0.2 })],
    [19.7, 22.0, cRun],
    [22.0, 22.18, () => ({ rh: [0.95, 0.05], rk: 1.5, ra: 0.5, lk: 0.35, lh: [-0.2, 0.05], sx: 0.1, sz: 0.12, ls: [-0.3, 0.9], rs: [0.3, 0.7], le: -0.4, re: -0.4, py: -0.06, fist: 0.5 })],
    [22.18, 22.5, () => ({ rh: [-1.45, 0.05], rk: 0.1, ra: -0.3, lk: 0.3, lh: [0.15, 0.05], sx: -0.15, sz: -0.12, ls: [0.3, 0.9], rs: [-0.4, 0.8], le: -0.3, re: -0.3, py: -0.04, fist: 0.5 })],
    [22.5, 30.5, (t) => ({ ...runPose(cDist(t) / 2.3 * Math.PI * 2, 0.9, 0.05), ls: [-2.75, 0.55], rs: [-2.75, 0.55], le: -0.25, re: -0.25, fist: 1, nx: -0.28, sx: -0.12 })],
  ]);
  const crouchDef = (t, ph = 0) => ({ py: -0.14 + 0.02 * Math.sin(t * 6 + ph), prx: 0.15, sx: 0.32, lh: [-0.45, 0.32], rh: [-0.45, 0.32], lk: 0.85, rk: 0.85, la: -0.35, ra: -0.35, ls: [-0.3, 0.75], rs: [-0.3, 0.75], le: -0.9, re: -0.9, fist: 0.2, nx: -0.3 });
  const gptPose = poseTimeline([
    [0, 6.85, run(gDist, 2.0, 0.85, 0.25)],
    [6.85, 7.3, (t) => crouchDef(t)],
    [7.3, 8.4, (t) => { const u = sm((t - 7.3) / 0.45); return mix(crouchDef(t), { px: -0.15 * 0, prz: 0.25, sz: 0.5, sx: 0.3, py: -0.25, lh: [-0.1, 0.1], lk: 0.6, rh: [-0.5, 0.75], rk: 0.15, ra: -0.2, ls: [-0.2, 1.4], rs: [-0.6, 1.2], le: -0.4, re: -0.5, fist: 0.1, nz: -0.2, ny: 0.5 }, u); }],
  ]);
  const gemPose = poseTimeline([
    [0, 11.0, run(gmDist, 2.1, 0.95, 0.25)],
    [11.0, 13, () => ({ py: -0.78, prx: -0.55, sx: -0.35, lh: [-1.45, 0.08], lk: 0.05, la: 0.3, rh: [-0.25, 0.25], rk: 1.75, ra: 0.3, ls: [0.6, 0.6], rs: [1.1, 0.25], le: -0.3, re: -0.2, nx: 0.45, fist: 0.2 })],
  ]);
  const grokPose = poseTimeline([
    [0, 30, (t) => ({ ...crouchDef(t, 1), lh: [-0.3, 0.42], rh: [-0.3, 0.42], lk: 0.65, rk: 0.65, py: -0.1, sy: t > 15 ? -0.9 * sm((t - 15) / 0.9) : 0, ny: t > 15 ? -0.7 * sm((t - 15.1) / 0.8) : 0 })],
  ]);
  const gkReady = (t) => ({ py: -0.16 + 0.03 * Math.sin(t * 7), prx: 0.12, sx: 0.25, lh: [-0.4, 0.3], rh: [-0.4, 0.3], lk: 0.85, rk: 0.85, la: -0.3, ra: -0.3, ls: [-0.6, 0.9], rs: [-0.6, 0.9], le: -0.7, re: -0.7, fist: 0.05, nx: -0.2 });
  const gkPose = poseTimeline([
    [0, 19.5, gkReady],
    [19.5, 30.5, () => ({ ls: [-2.9, 0.15], rs: [-2.9, 0.15], le: -0.1, re: -0.1, lh: [-0.15, 0.15], rh: [0.1, 0.12], lk: 0.35, rk: 0.15, sx: 0.05, sz: 0.08, fist: 0.05, nx: -0.15, ny: 0.4 })],
  ], 0.12);

  // pelota
  const dribble = (t) => {
    const [x, z] = claudePath(t); const yaw = claudeYaw(t);
    const d = cDist(t); const k = (d / 1.9) % 1;
    const off = 0.42 + 0.38 * Math.sin(k * Math.PI);
    return [x + Math.sin(yaw) * off, BR, z + Math.cos(yaw) * off];
  };
  const freeSegs = [
    [0, 2.05, (t) => { const u = 1 - (1 - clamp01(t / 2.0)) ** 2.2; const e = dribble(2.05); return [lerp(-11, e[0], u), BR, lerp(-9, e[2], u)]; }],
    [11.32, 12.2, (t) => { const u = (t - 11.32) / 0.88; const a = dribble(11.32), b = dribble(12.2); return [lerp(a[0], b[0], u), BR + Math.sin(u * Math.PI) * 0.95, lerp(a[2], b[2], u)]; }],
    [14.98, 16.2, (t) => { const a = dribble(14.98), b = dribble(16.2); const u = 1 - (1 - clamp01((t - 14.98) / 1.22)) ** 1.6; const mx = 0.5; return [lerp(a[0], b[0], u * u) * 0 + (u < 0.6 ? lerp(a[0], mx, u / 0.6) : lerp(mx, b[0], (u - 0.6) / 0.4)), BR, lerp(a[2], b[2], u)]; }],
    [22.2, 40, (t) => {
      const a = dribble(22.2), hit = [-0.85, 0.72, GOAL_Z - 1.55];
      const t1 = 22.68;
      if (t < t1) { const u = (t - 22.2) / (t1 - 22.2); return [lerp(a[0], hit[0], u), lerp(BR, hit[1], u) + Math.sin(u * Math.PI) * 0.25, lerp(a[2], hit[2], u)]; }
      const tt = t - t1;
      const push = Math.min(0.45, tt * 3) - Math.max(0, tt - 0.15) * 0.8;
      const z = hit[2] - Math.max(0, Math.min(0.45, push));
      const fall = Math.max(BR, hit[1] - 4.9 * Math.max(0, tt - 0.08) ** 2);
      const bounce = fall <= BR ? Math.abs(Math.sin((tt - 0.42) * 9)) * 0.12 * Math.exp(-(tt - 0.42) * 4) : 0;
      return [hit[0] + tt * 0.1, fall + bounce, Math.max(GOAL_Z - GD + BR, z) + Math.min(0.6, tt * 0.2)];
    }],
  ];
  const ballAt = (t) => {
    for (const [a, b, f] of freeSegs) if (t >= a && t < b) {
      const p = f(t);
      if (b < 40 && t > b - 0.1) { const d = dribble(t), u = sm((t - (b - 0.1)) / 0.1); return p.map((v, i) => lerp(v, d[i], u)); }
      return p;
    }
    if (t >= 22.2) return freeSegs[3][2](t);
    return dribble(t);
  };
  const NET_HIT = { t: 22.68, x: -0.85, y: 0.72 };
  // rotación de la pelota por rodadura (integrada)
  const ballQ = new THREE.Quaternion(); let ballT = -1, ballPrev = null;
  const spinBall = (t) => {
    if (t < ballT) { ballQ.identity(); ballT = -1; ballPrev = null; }
    const dt = 1 / 120;
    let tt = ballT < 0 ? 0 : ballT;
    if (!ballPrev) ballPrev = ballAt(0);
    while (tt + dt <= t) {
      tt += dt; const p = ballAt(tt);
      const dx = p[0] - ballPrev[0], dz = p[2] - ballPrev[2], d = Math.hypot(dx, dz);
      if (d > 1e-5) { const axis = new THREE.Vector3(dz, 0, -dx).normalize(); ballQ.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, d / BR)); }
      ballPrev = p;
    }
    ballT = tt;
  };

  // ---------- cubos ----------
  const cubeGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
  const cubeMat = new THREE.MeshStandardMaterial({ map: cubeTexture(), roughness: 0.5, metalness: 0.05 });
  const SHATTER = { gpt: 8.3, gemini: 12.4, grok: 16.5 };
  const shards = {};
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xcff3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const k of Object.keys(SHATTER)) {
    const N = 820;
    const im = new THREE.InstancedMesh(cubeGeo, cubeMat, N); im.castShadow = true; im.receiveShadow = true; im.visible = false; im.frustumCulled = false; scene.add(im);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 64), ringMat.clone()); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
    const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: 0xe8fbff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); burst.visible = false; scene.add(burst);
    shards[k] = { im, ring, burst, sim: null };
  }
  const setPlayerAt = {};
  const buildShatter = (k) => {
    const t0 = SHATTER[k];
    setPlayerAt[k](t0);
    P[k].root.updateMatrixWorld(true);
    const samples = [];
    const meshes = []; P[k].root.traverse(o => { if (o.isMesh && o.userData.cubeColor) meshes.push(o); });
    const r = rng(k.length * 101);
    const v = new THREE.Vector3();
    const wOf = (m) => Math.pow(m.geometry.attributes.position.count, 0.8) * (m.userData.cubeColor.equals(new THREE.Color(CAST[k].skin)) ? 0.6 : 1.4);
    const totalW = meshes.reduce((s, m) => s + wOf(m), 0);
    for (const m of meshes) {
      const cnt = Math.max(3, Math.round(820 * wOf(m) / totalW));
      const pa = m.geometry.attributes.position;
      for (let i = 0; i < cnt && samples.length < 820; i++) {
        v.fromBufferAttribute(pa, Math.floor(r() * pa.count)).applyMatrix4(m.matrixWorld);
        samples.push({ p: v.clone(), c: m.userData.cubeColor });
      }
    }
    while (samples.length < 820) samples.push(samples[Math.floor(r() * samples.length)]);
    const ctr = new THREE.Vector3(); samples.forEach(s => ctr.add(s.p)); ctr.multiplyScalar(1 / samples.length);
    const [cvx, cvz] = velocity(claudePath, t0); const cl = Math.hypot(cvx, cvz) || 1;
    // simulación determinista (paso fijo) guardada por fotograma
    const dt = 1 / 240, steps = Math.round(7 / dt);
    const state = samples.map((s, i) => {
      const size = 0.045 + r() * 0.065;
      const out = new THREE.Vector3(s.p.x - ctr.x, 0, s.p.z - ctr.z); if (out.lengthSq() < 1e-4) out.set(r() - 0.5, 0, r() - 0.5); out.normalize();
      const sp = 1.3 + r() * 2.6;
      return {
        p: s.p.clone(), size, c: s.c,
        v: new THREE.Vector3(out.x * sp + cvx / cl * (0.3 + r() * 1.0) + (r() - 0.5), 1.6 + r() * 4.2 + (s.p.y - ctr.y) * 1.5, out.z * sp + cvz / cl * (0.3 + r() * 1.0) + (r() - 0.5)),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.3, r() * 6, r() * 0.3)),
        w: new THREE.Vector3((r() - 0.5) * 18, (r() - 0.5) * 18, (r() - 0.5) * 18),
        rest: false,
      };
    });
    state.forEach((s, i) => shards[k].im.setColorAt(i, new THREE.Color(s.c).offsetHSL(0, 0, (r() - 0.5) * 0.12)));
    shards[k].im.instanceColor.needsUpdate = true;
    const frames = [];
    const HOLD = 0.1; // quadro de impacto: o boneco vira cubos parado
    const snap = () => frames.push(state.map(s => [s.p.x, s.p.y, s.p.z, s.q.x, s.q.y, s.q.z, s.q.w]));
    const dq = new THREE.Quaternion();
    for (let n = 0; n <= steps; n++) {
      const tt = n * dt;
      if (n % 8 === 0) snap(); // 30 fps
      if (tt < HOLD) continue;
      for (const s of state) {
        if (s.rest) continue;
        s.v.y -= 9.8 * dt;
        s.p.addScaledVector(s.v, dt);
        const floor = s.size * 0.5;
        if (s.p.y < floor) {
          s.p.y = floor;
          if (Math.abs(s.v.y) < 0.6) { s.v.y = 0; s.v.x *= 0.9; s.v.z *= 0.9; s.w.multiplyScalar(0.85); }
          else { s.v.y = -s.v.y * 0.32; s.v.x *= 0.7; s.v.z *= 0.7; s.w.multiplyScalar(0.6); }
          if (s.v.lengthSq() < 0.004 && s.w.lengthSq() < 0.2) {
            s.rest = true;
            // apoyar en una cara: alinear al eje más cercano
            const e = new THREE.Euler().setFromQuaternion(s.q, 'YXZ'); e.x = 0; e.z = 0; s.q.setFromEuler(e);
          }
        }
        const wl = s.w.length();
        if (wl > 0.001) { dq.setFromAxisAngle(s.w.clone().multiplyScalar(1 / wl), wl * dt); s.q.premultiply(dq).normalize(); }
      }
    }
    shards[k].sim = { frames, t0, ctr, size: state.map(s => s.size) };
  };
  const m4 = new THREE.Matrix4(), tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  const updateShards = (t) => {
    let flash = 0, shake = 0;
    for (const k of Object.keys(SHATTER)) {
      const S = shards[k], t0 = SHATTER[k];
      if (t < t0) { S.im.visible = false; S.ring.visible = false; S.burst.visible = false; P[k].root.visible = true; continue; }
      if (!S.sim) buildShatter(k);
      P[k].root.visible = false; S.im.visible = true;
      const f = Math.min(S.sim.frames.length - 1, Math.round((t - t0) * 30));
      const fr = S.sim.frames[f];
      for (let i = 0; i < fr.length; i++) {
        const a = fr[i]; tp.set(a[0], a[1], a[2]); tq.set(a[3], a[4], a[5], a[6]); ts.setScalar(S.sim.size[i]);
        m4.compose(tp, tq, ts); S.im.setMatrixAt(i, m4);
      }
      S.im.instanceMatrix.needsUpdate = true;
      const tt = t - t0;
      S.ring.visible = tt < 0.7; S.ring.position.set(S.sim.ctr.x, 0.03, S.sim.ctr.z);
      S.ring.scale.setScalar(0.4 + tt * 7); S.ring.material.opacity = Math.max(0, 0.9 - tt * 1.3);
      S.burst.visible = tt < 0.35; S.burst.position.copy(S.sim.ctr); S.burst.scale.setScalar(1.2 + tt * 9); S.burst.material.opacity = Math.max(0, 1 - tt / 0.35);
      if (tt < 0.12) flash = Math.max(flash, 0.55 * (1 - tt / 0.12));
      if (tt < 0.35) shake = Math.max(shake, 1 - tt / 0.35);
    }
    return { flash, shake };
  };

  // ---------- pasto y tierra del carrinho ----------
  const debris = (() => {
    const N = 520, r = rng(77);
    const g = new THREE.BoxGeometry(1, 1, 1);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }), N); im.castShadow = true; im.frustumCulled = false; scene.add(im);
    const parts = [];
    for (let i = 0; i < N; i++) {
      const te = 11.08 + r() * 0.8, dirt = r() < 0.3;
      parts.push({ te, dirt, sx: dirt ? 0.02 + r() * 0.03 : 0.006, sy: dirt ? 0.015 + r() * 0.02 : 0.03 + r() * 0.04, vx: -1.5 - r() * 2.5, vy: 1.2 + r() * 2.6, vz: (r() - 0.5) * 2.2, ox: (r() - 0.5) * 0.3, oz: (r() - 0.5) * 0.5, rot: r() * 6, spin: (r() - 0.5) * 20 });
      im.setColorAt(i, new THREE.Color(dirt ? 0x6b4a2b : 0x4f9a33).offsetHSL(0, 0, (r() - 0.5) * 0.1));
    }
    // marca de tierra en el césped
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g2 = c.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(90,60,30,0)'); gr.addColorStop(0.5, 'rgba(90,60,30,0.85)'); gr.addColorStop(1, 'rgba(90,60,30,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 400; i++) { g2.fillStyle = `rgba(${r() > 0.5 ? '60,120,40' : '50,35,20'},0.6)`; g2.fillRect(r() * 256, 16 + r() * 32, 2 + r() * 5, 1 + r() * 3); }
    const scar = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.55), new THREE.MeshStandardMaterial({ map: texFrom(c), transparent: true, depthWrite: false, roughness: 1 }));
    scar.rotation.x = -Math.PI / 2; scar.receiveShadow = true; scene.add(scar);
    const update = (t) => {
      const start = gemPath(11.08), now = gemPath(Math.min(t, 12.1));
      if (t < 11.1) { scar.visible = false; } else {
        scar.visible = true; const len = Math.max(0.05, Math.hypot(now[0] - start[0], now[1] - start[1]));
        scar.scale.x = len; scar.position.set((start[0] + now[0]) / 2, 0.012, (start[1] + now[1]) / 2);
        scar.rotation.z = Math.atan2(now[1] - start[1], now[0] - start[0]) * -1;
      }
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (t < p.te) { m4.compose(tp.set(0, -5, 0), tq.identity(), ts.setScalar(0.0001)); im.setMatrixAt(i, m4); continue; }
        const [ex, ez] = gemPath(p.te);
        const tt = t - p.te;
        const tland = 2 * p.vy / 9.8;
        const ta = Math.min(tt, tland);
        const x = ex + p.ox + p.vx * ta * 0.6, z = ez + p.oz + p.vz * ta * 0.6, y = Math.max(0.01, 0.05 + p.vy * ta - 4.9 * ta * ta);
        tq.setFromEuler(new THREE.Euler(p.rot + p.spin * ta, p.rot * 2, p.spin * ta * 0.5));
        m4.compose(tp.set(x, y, z), tq, ts.set(p.sx, p.sy, p.sx)); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    };
    return { update };
  })();

  // ---------- confeti ----------
  const confetti = (() => {
    const N = 2600, r = rng(9);
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.035), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, metalness: 0.3 }), N);
    im.frustumCulled = false; scene.add(im);
    const cols = ['#74b9e8', '#ffffff', '#f2c94c', '#74b9e8', '#ffffff', '#5aa7e0'];
    const ps = [];
    for (let i = 0; i < N; i++) { ps.push({ x: r() * 30 - 2, z: -48 + r() * 18, y0: 4 + r() * 12, fall: 0.7 + r() * 0.8, ph: r() * 6, sw: 0.2 + r() * 0.5, rot: r() * 6 }); im.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
    const update = (t) => {
      const tt = t - 24.6;
      for (let i = 0; i < N; i++) {
        const p = ps[i];
        if (tt < 0) { m4.compose(tp.set(0, -5, 0), tq.identity(), ts.setScalar(0.0001)); im.setMatrixAt(i, m4); continue; }
        const y = p.y0 - p.fall * tt * 1.4;
        tq.setFromEuler(new THREE.Euler(t * 5 + p.ph, t * 3 + p.rot, t * 4));
        m4.compose(tp.set(p.x + Math.sin(t * 2 + p.ph) * p.sw, Math.max(0.02, y), p.z + Math.cos(t * 1.7 + p.ph) * p.sw), tq, ts.setScalar(1)); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    };
    return { update };
  })();

  // ---------- poner cada jugador en el tiempo t ----------
  const blinkAt = (t, seed) => { const ph = (t + seed) % 3.7; return ph < 0.12 ? Math.sin(ph / 0.12 * Math.PI) : 0; };
  const place = (k, x, z, yaw, pose, t, rootY = 0, roll = 0) => {
    const p = P[k];
    p.root.position.set(x, rootY, z); p.root.rotation.set(0, yaw, roll, 'YXZ');
    applyPose(p, pose, blinkAt(t, k.length * 0.7));
  };
  setPlayerAt.claude = (t) => {
    const [x, z] = claudePath(t);
    const jump = t > 11.35 && t < 12.15 ? Math.sin((t - 11.35) / 0.8 * Math.PI) * 0.85 : 0;
    P.claude.setExpression(t > 22.4 ? { mouth: 'shout', brow: 'up', lid: -0.75 } : t > 14.8 && t < 15.2 ? { mouth: 'grit', brow: 'neutral', lid: -0.5 } : { mouth: 'smile', brow: 'neutral', lid: -0.55 });
    place('claude', x, z, claudeYaw(t), claudePose(t), t, jump);
  };
  setPlayerAt.gpt = (t) => {
    const [x, z] = gptPath(t);
    P.gpt.setExpression(t > 7.5 ? { mouth: 'shout', brow: 'up', lid: -0.75 } : { mouth: 'grit', brow: 'angry', lid: -0.3 });
    place('gpt', x, z, t < 6.85 ? yawOf(gptPath, t, 0) : 0.1 - (t > 7.3 ? 0.5 * sm((t - 7.3) / 0.5) : 0), gptPose(t), t);
  };
  setPlayerAt.gemini = (t) => {
    const [x, z] = gemPath(t);
    P.gemini.setExpression(t > 11.7 ? { mouth: 'shout', brow: 'up', lid: -0.7 } : { mouth: 'grit', brow: 'angry', lid: -0.3 });
    const yaw = t < 11.0 ? yawOf(gemPath, t, -Math.PI / 2) : -Math.PI / 2 - 0.15;
    place('gemini', x, z, yaw, gemPose(t), t);
  };
  setPlayerAt.grok = (t) => {
    const [x, z] = grokPath(t);
    P.grok.setExpression(t > 15.1 ? { mouth: 'shout', brow: 'up', lid: -0.7 } : { mouth: 'grit', brow: 'angry', lid: -0.3 });
    place('grok', x, z, 0, grokPose(t), t);
  };
  setPlayerAt.copilot = (t) => {
    const [x, z] = gkPath(t);
    const u = clamp01((t - 19.55) / 0.75);
    const lift = t > 19.55 ? Math.sin(Math.min(1, u) * Math.PI) * 0.55 * (1 - u * 0.4) + 0.17 * sm(u) : 0;
    const roll = -Math.PI / 2 * sm(u * 1.1);
    P.copilot.setExpression(t > 19.6 ? { mouth: 'shout', brow: 'up', lid: -0.7 } : { mouth: 'grit', brow: 'angry', lid: -0.35 });
    // ao cair, olha a bola entrar (cabeça vira)
    const pose = gkPose(t);
    if (t > 21.5) pose.ny = 0.4 + 0.6 * sm((t - 21.5) / 1.2);
    place('copilot', x - 0.5 * sm(u), z, 0, pose, t, lift, roll);
  };

  // ---------- cámaras por escena ----------
  const focus = new THREE.Vector3();
  const cl = (t) => { const [x, z] = claudePath(t); return new THREE.Vector3(x, 0, z); };
  const SHOTS = [
    [0, 3, (u, t) => { const c = cl(t); return { pos: [lerp(0.6, 0.3, u), lerp(10.5, 4.2, sm(u)), lerp(17, 7.2, sm(u))], look: [c.x, lerp(0.8, 1.2, u), c.z - lerp(9, 4, u)], fov: 42 }; }],
    [3, 6, (u, t) => { const c = cl(t); return { pos: [c.x + lerp(-1.35, -0.95, u), 0.36, c.z + 2.3], look: [c.x + 0.25, 0.45, c.z - 3], fov: 50 }; }],
    [6, 10, (u, t) => ({ pos: [lerp(7.4, 6.6, u), lerp(1.4, 1.3, u), lerp(-12.0, -14.8, u)], look: [lerp(-0.8, 0.6, u), 0.9, lerp(-14.0, -16.2, u)], fov: lerp(44, 39, u) })],
    [10, 14, (u, t) => ({ pos: [lerp(-5.6, -4.9, u), 0.18, lerp(-21.6, -24.4, u)], look: [lerp(1.4, 0.9, u), 1.15, lerp(-23.2, -25.0, u)], fov: 54 })],
    [14, 18, (u, t) => ({ pos: [lerp(-5.2, -4.3, u), lerp(1.55, 1.4, u), lerp(-28.2, -31.4, u)], look: [lerp(0.6, 0.8, u), 0.85, lerp(-30.4, -32.6, u)], fov: 38 })],
    [18, 22, (u, t) => ({ pos: [lerp(-1.6, -1.9, u), lerp(1.6, 1.45, u), lerp(-33.4, -36.6, u)], look: [lerp(0.4, 0.1, u), 0.95, lerp(-46.0, -47.0, u)], fov: lerp(37, 33, u) })],
    [22, 26, (u, t) => ({ pos: [lerp(-4.6, -3.6, u), lerp(0.85, 0.8, u), lerp(-47.6, -48.6, u)], look: [lerp(-0.9, -0.8, u), lerp(0.75, 0.6, u), -51.3], fov: lerp(40, 34, u) })],
    [26, 30.1, (u, t) => { const c = cl(t); return { pos: [c.x + lerp(2.6, 4.0, u), lerp(1.55, 1.75, u), c.z + lerp(0.9, 1.6, u)], look: [c.x, 1.55, c.z], fov: 42 }; }],
  ];
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 900);

  // ---------- postproceso ----------
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.55, 0.5, 0.92);
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); bool bad = any(isnan(c)) || any(isinf(c)) || !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b); gl_FragColor = bad ? vec4(0.05,0.07,0.12,1.) : clamp(c, 0., 50.); }',
  }));
  if (!location.search.includes('nobloom')) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const flashEl = document.getElementById('flash');

  const excite = (t) => (p) => {
    let e = 0.15;
    if (t > 8.3 && t < 9.5) e = 0.35;
    if (t > 22.7) e = Math.min(1, 0.3 + (t - 22.7) * 1.2) * (p.endGoal ? 1 : 0.9);
    if (t > 26) e = 1;
    return e;
  };

  return (t) => {
    for (const k of Object.keys(P)) setPlayerAt[k](t);
    const b = ballAt(t); ball.position.set(b[0], b[1], b[2]); spinBall(t); ball.quaternion.copy(ballQ);
    updateNet(t, t > NET_HIT.t ? NET_HIT : null);
    const fx = updateShards(t);
    debris.update(t); confetti.update(t);
    crowd.uT.value = t; crowd.update(t, excite(t));

    const sh = SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS[SHOTS.length - 1];
    const u = clamp01((t - sh[0]) / (sh[1] - sh[0]));
    const c = sh[2](u, t);
    const shake = fx.shake * 0.05;
    cam.position.set(c.pos[0] + Math.sin(t * 90) * shake, c.pos[1] + Math.cos(t * 77) * shake, c.pos[2]);
    cam.fov = c.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.lookAt(c.look[0], c.look[1], c.look[2]);

    focus.set(c.look[0], 0, c.look[2]);
    key.position.copy(focus).addScaledVector(KEY_DIR, 60); key.target.position.copy(focus);
    key2.position.copy(focus).addScaledVector(KEY2_DIR, 60); key2.target.position.copy(focus);
    key.target.updateMatrixWorld(); key2.target.updateMatrixWorld();

    flashEl.style.opacity = fx.flash.toFixed(3);
    composer.render();
  };
}
