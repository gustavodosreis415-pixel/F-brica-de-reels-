// Base: renderer con contorno, utilidades de tiempo y de escena.
import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { toon, add } from './modelos.js';

export const W = 1080, H = 1920, FPS = 30, DUR = 65.05;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, w) => a + (b - a) * w;
export const sstep = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const ease = x => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
export const effect = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0, 0, 0] });
effect.autoClear = true;

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// cielo degradado
export function sky(scene, top = 0x3f97e0, hor = 0xd4ecf8, r = 900) {
  const g = new THREE.SphereGeometry(r, 32, 16); const c = [];
  const T = new THREE.Color(top), Hc = new THREE.Color(hor); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = clamp(p.getY(i) / (r * 0.45), 0, 1); const col = Hc.clone().lerp(T, Math.pow(k, 0.6)); c.push(col.r, col.g, col.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  m.userData.outlineParameters = { visible: false };
  const s = new THREE.Mesh(g, m); scene.add(s); return s;
}
export function lights(scene, o = {}) {
  const sun = new THREE.DirectionalLight(o.sun ?? 0xfff1d6, o.int ?? 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const e = o.ext ?? 20;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: o.far ?? 120 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  sun.position.set(...(o.pos ?? [20, 30, 15])); sun.target.position.set(...(o.target ?? [0, 0, 0]));
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(o.skyC ?? 0xcfe8ff, o.ground ?? 0x8a8f6a, o.hemi ?? 1.25); scene.add(hemi);
  return { sun, hemi };
}
export { THREE, toon, add };
