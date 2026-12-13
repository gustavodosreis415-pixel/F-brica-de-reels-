// Tomas de mapa 3D (estilo "globo de Alaska", en pergamino para 1956): la capital pasa de Río al interior.
import { THREE, W, H, clamp, lerp, sstep, ease, easeOut, toon, add } from './base.js';
import { basic } from './modelos.js';
import { lerpCam } from './mapa.js';

export const BSB = [-47.93, -15.78], RIO = [-43.2, -22.9];

export function mapShots(ctx, map) {
  const { camera, g, project, labelAt } = ctx;
  const U = map.U, M = map;
  const camAt = (a, b, w) => M.setCam(camera, lerpCam(a, b, w));
  const P = (lon, lat, up = 0.03) => M.world(lon, lat, up);
  const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
  const eback = x => { x = clamp(x, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  function polyline(sp, color, width, dash) {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    for (const [c, w] of [['#000', width + 8], [color, width]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); sp.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    g.restore();
  }
  // estrella de la capital (3D) sobre un pin
  const cap = new THREE.Group(); M.scene.add(cap);
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.17 : 0.42; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starG = new THREE.ExtrudeGeometry(st, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); starG.translate(0, 0, -0.06);
  const star = add(cap, starG, toon(0xffd60a), [0, 1.0, 0]);
  const stick = add(cap, new THREE.CylinderGeometry(0.04, 0.015, 0.8, 8), toon(0x7a1414), [0, 0.4, 0]);
  const rings = [0, 1, 2].map(() => { const m = basic(0xffd60a, { transparent: true, opacity: 0.8 }); const r = add(M.scene, new THREE.TorusGeometry(1, 0.08, 6, 64), m, [0, 0, 0], [Math.PI / 2, 0, 0]); r.castShadow = false; return r; });
  // punto gris donde estaba la capital
  const oldDot = add(M.scene, new THREE.CylinderGeometry(0.22, 0.22, 0.06, 24), toon(0x555555), [0, 0, 0]);

  M.scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6)); { const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(-5, 10, 6); M.scene.add(d); }
  function base(t) { M.reset(); U.uTime.value = t; U.uParch.value = 1; U.uBol.value = 0.6; U.uBorder.value = 0.7; cap.visible = false; rings.forEach(r => r.visible = false); oldDot.visible = false; }
  // trayectoria de la estrella: arco de Río a Brasília
  const path = (k) => { const a = P(RIO[0], RIO[1], 0), b = P(BSB[0], BSB[1], 0); const p = a.clone().lerp(b, k); p.y += Math.sin(Math.PI * k) * 3.2; return p; };
  const FLY0 = 20.1, FLY1 = 21.3;
  const flyK = (t) => ease((t - FLY0) / (FLY1 - FLY0));
  const S = [];

  // ---- "Em 1956, Juscelino Kubitschek colocou em prática um plano antigo,"
  S.push({
    t0: 13.68,
    render(t, lt) {
      base(t);
      camAt({ lon: -53, lat: -13, dist: 58, pitch: 1.2, yaw: -0.25 }, { lon: -50, lat: -16, dist: 44, pitch: 1.05, yaw: 0.15 }, ease(lt / 3.84));
      cap.visible = true; cap.position.copy(P(RIO[0], RIO[1], 0)); cap.scale.setScalar(2.2 * easeOut((t - 14.5) / 0.4)); star.rotation.y = t * 2;
      return M.scene;
    },
    overlay(t) {
      labelAt('BRASIL', P(-53, -9), 0, -60, fadeIn(t, 15.3) * 0.95, { size: 44 });
      labelAt('CAPITAL: RIO DE JANEIRO', P(RIO[0], RIO[1], 2.4), -170, 200, fadeIn(t, 14.8), { color: '#FFD60A' });
    },
  });
  // ---- "transferir a capital do Rio de Janeiro" (la estrella se levanta)
  S.push({
    t0: 17.52,
    render(t, lt) {
      base(t);
      camAt({ lon: -44.5, lat: -21, dist: 22, pitch: 0.95, yaw: 0.35 }, { lon: -45.2, lat: -20, dist: 17, pitch: 0.85, yaw: 0.1 }, ease(lt / 2.4));
      cap.visible = true; const up = easeOut((t - 18.5) / 0.7);
      cap.position.copy(P(RIO[0], RIO[1], 0)); cap.position.y += up * 1.6; cap.scale.setScalar(1.8 + 0.3 * up); star.rotation.y = t * 2 + up * 4;
      stick.visible = up < 0.05; oldDot.visible = up > 0.05; oldDot.position.copy(P(RIO[0], RIO[1], 0.04)); oldDot.scale.setScalar(1.8 * up);
      return M.scene;
    },
    overlay(t) {
      labelAt('RIO DE JANEIRO', P(RIO[0], RIO[1], 0.3), 90, 230, fadeIn(t, 17.6));
      if (t > 18.6) { const [x, y] = project(P(RIO[0], RIO[1], 2.6)); ctx.arrow(x, y + 30, x - 160 * fadeIn(t, 18.8, 0.5) - 20, y - 220 * fadeIn(t, 18.8, 0.5) - 30, '#FFD60A', fadeIn(t, 18.8)); }
    },
  });
  // ---- "para o interior do Brasil" (vuela y aterriza en el cerrado)
  S.push({
    t0: 19.92,
    render(t, lt) {
      base(t);
      camAt({ lon: -46, lat: -19.5, dist: 30, pitch: 1.0, yaw: 0.45 }, { lon: -47.6, lat: -16.8, dist: 24, pitch: 0.92, yaw: 0.25 }, ease(lt / 2.1));
      const k = flyK(t);
      U.uLG.value = 0.9 * eback((t - 21.3) / 0.6); U.uLit.value = 1; U.uLitMix.value = 1;
      cap.visible = true; stick.visible = k >= 1; cap.scale.setScalar(1.8);
      if (k < 1) { cap.position.copy(path(k)); cap.position.y += 0.2; } else { cap.position.copy(P(BSB[0], BSB[1], U.uLG.value * 0.98)); }
      star.rotation.y = t * 2 + k * 6;
      oldDot.visible = true; oldDot.position.copy(P(RIO[0], RIO[1], 0.04)); oldDot.scale.setScalar(1.8);
      if (t > FLY1) rings.forEach((r, i) => { const u = ((t - FLY1) * 0.9 + i / 3) % 1; r.visible = true; r.position.copy(P(BSB[0], BSB[1], U.uLG.value * 0.98 + 0.05)); r.scale.setScalar(0.4 + u * 4); r.material.opacity = 0.85 * (1 - u); });
      return M.scene;
    },
    overlay(t) {
      const k = flyK(t);
      if (k > 0) { const sp = []; for (let i = 0; i <= 40 * k; i++) sp.push(project(path(i / 40))); if (sp.length > 1) polyline(sp, '#FFD60A', 9, [22, 16]); }
      labelAt('RIO', P(RIO[0], RIO[1], 0.1), 60, 120, fadeIn(t, 20.0) * 0.9, { size: 32 });
      labelAt('BRASÍLIA (NOVA CAPITAL)', P(BSB[0], BSB[1], U.uLG.value + 2.4), 40, -190, fadeIn(t, 21.45), { color: '#FFD60A' });
    },
  });
  return S;
}
