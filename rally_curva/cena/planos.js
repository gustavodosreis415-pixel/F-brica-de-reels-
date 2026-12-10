// Planos (tempos em s do áudio de 13,66 s) copiados do storyboard:
// A 0–6,3  câmera parada na beira da curva; o carro aparece lá no fundo e vem serpenteando (img 1–9)
// B 6,3–7,4 câmera baixa, três-quartos de frente, carro derrapando na curva (img 10)
// C 7,4–9,2 travelling lateral com desfoque de movimento: passagem de lado (img 11–12)
// D 9,2–fim câmera atrás: o carro se afasta e some na curva; estouro do escapamento (img 13–16)
export function setup({ SHOTS, pose, THREE }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const at = (s, off, y) => { const { p, head } = pose(s); return V(p.x + Math.sin(head) * off, y, p.z + Math.cos(head) * off); };
  const set = (c, pos, look, fov) => { c.position.copy(pos); c.up.set(0, 1, 0); c.lookAt(look); c.fov = fov; c.updateProjectionMatrix(); };
  const SA = +(new URLSearchParams(location.search).get('sa') || 1);
  const QA = new URLSearchParams(location.search); const camA = at(+(QA.get('as') || 372), SA * +(QA.get('ao') || 12), +(QA.get('ay') || 10)), lookA = at(+(QA.get('al') || 330), 0, 0);
  SHOTS.push({ t1: 6.3, keys: [[0, 150], [1.4, 195], [6.3, 352]],
    cam: (t, c) => set(c, camA.clone().add(V(0.05 * Math.sin(t * 0.9), 0.04 * Math.sin(t * 1.3), 0)), lookA, +(QA.get('af') || 50) - 0.5 * t) });
  const camB = at(396, SA * 7, 1.4);
  SHOTS.push({ t1: 7.4, keys: [[6.3, 352], [7.4, 384]],
    cam: (t, c) => { const car = at(352 + (t - 6.3) * 29, 0, 0.9); set(c, camB, car, 30); } });
  SHOTS.push({ t1: 9.2, keys: [[7.4, 384], [9.2, 438]], blur: 7,
    cam: (t, c, st) => { const s = 384 + (t - 7.4) * 30, p = st.pos.clone(); p.y = 0.55; p.y = 0.2; const q = at(s - 1.5, -SA * 12, 2.6); set(c, q, p, 50); } });
  const camD = at(434, SA * 3.5, 4.5);
  SHOTS.push({ t1: 99, keys: [[9.2, 444], [13.66, 590]],
    flame: t => (t > 12.32 && t < 12.5) || (t > 12.56 && t < 12.64),
    cam: (t, c, st) => { const p = st.pos.clone(); p.y = 0.6; set(c, camD, p.clone().lerp(at(530, 0, 0), 0.12 + 0.6 * Math.min(1, (t - 9.2) / 2.2)), 40); } });
}
