import * as THREE from 'three';
import { makePlayer, applyPose, runPose } from './player.js';
import { CAST } from './cast.js';
export function lineup(renderer, W, H) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8a96a8);
  scene.add(new THREE.HemisphereLight(0xdde8ff, 0x445533, 1.2));
  const d = new THREE.DirectionalLight(0xffffff, 3); d.position.set(3, 6, 5); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.add(d);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x4caf37 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const keys = Object.keys(CAST);
  const ps = keys.map((k, i) => { const p = makePlayer(CAST[k]); p.root.position.set((i - 2) * 1.0, 0, 0); scene.add(p.root); return p; });
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
  return (t, view) => {
    ps.forEach((p, i) => {
      p.root.rotation.y = view === 'back' ? Math.PI : 0;
      applyPose(p, i === 0 && view === 'run' ? runPose(t * 9) : {});
    });
    if (view === 'face') { cam.fov = 22; cam.position.set(0, 1.95, 3.2); cam.lookAt(0, 1.85, 0); }
    else { cam.fov = 30; cam.position.set(0, 1.4, 9.5); cam.lookAt(0, 1.0, 0); }
    cam.aspect = W / H; cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  };
}
