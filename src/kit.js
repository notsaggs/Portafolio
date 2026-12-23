import * as THREE from "three";
import { GLYPHS, trace } from "./glyphs.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const { clamp, lerp } = THREE.MathUtils;
export const smooth = (t, a = 0, b = 1) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const pop = (t) => { t = clamp(t, 0, 1); const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
export const damp = (from, to, speed, dt) => lerp(from, to, 1 - Math.exp(-speed * dt));

const cache = new Map();
export function mat(color, roughness = 0.6, extra) {
  if (extra) return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const key = color + roughness;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return cache.get(key);
}

export function mesh(geometry, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, typeof material === "string" ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent?.add(m);
  return m;
}

export const rbox = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
};

export function canvasTexture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext("2d");
  paint(g, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repaint = (fn) => { fn(g, w, h); t.needsUpdate = true; };
  return t;
}

const loader = new THREE.TextureLoader();
export function image(url) {
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const screen = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });

const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
const dummy = new THREE.Object3D();
export function voxels(rows, colors, size, depth = 1, only) {
  const list = [];
  rows.forEach((row, y) => [...row].forEach((k, x) => {
    if (colors[k] && (!only || only(x, y))) for (let z = 0; z < depth; z++) list.push([x, y, z, colors[k]]);
  }));
  const m = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ roughness: 0.55 }), list.length);
  const w = Math.max(...rows.map((r) => r.length));
  list.forEach(([x, y, z, color], i) => {
    dummy.position.set((x - w / 2 + 0.5) * size, (rows.length - y - 0.5) * size, (z - (depth - 1) / 2) * size);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.setColorAt(i, new THREE.Color(color));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}
export { cube };

export function slab(letter, depth = 2, bevel = 0.09) {
  const { out, holes = [], w } = GLYPHS[letter];
  const list = out.map((p) => { const s = new THREE.Shape(); trace(p, s); return s; });
  holes.forEach((p) => { const h = new THREE.Path(); trace(p, h); list[0].holes.push(h); });
  return toCreasedNormals(new THREE.ExtrudeGeometry(list, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 18 }).translate(-w / 2, 0, -depth / 2 + bevel), 0.6);
}
