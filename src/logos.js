import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { GLYPHS } from "./glyphs.js";
import { group, mesh, mat, rbox, image, voxels, slab, pop, clamp, lerp } from "./kit.js";
import CUT from "./logos.json";

// logos.json: logo outlines, 1 unit high

const BUGOBLIN = [
  "XXXXXX..........................XX......XX.XX........",
  "XXXXXXX.........................XX......XX.XX........",
  "XX...XX.XX...XX..XXXXXX..XXXXX..XX.XXX..XX....XX.XXX.",
  "XX...XX.XX...XX.XXXXXXX.XXXXXXX.XXXXXXX.XX.XX.XXXXXXX",
  "XXXXXX..XX...XX.XX...XX.XX...XX.XX...XX.XX.XX.XX...XX",
  "XXXXXXX.XX...XX.XX...XX.XX...XX.XX...XX.XX.XX.XX...XX",
  "XX...XX.XX...XX.XX...XX.XX...XX.XX...XX.XX.XX.XX...XX",
  "XX...XX.XX...XX.XXXXXXX.XX...XX.XX...XX.XX.XX.XX...XX",
  "XXXXXXX.XXXXXXX..XXX.XX.XXXXXXX.XXXXXXX.XX.XX.XX...XX",
  "XXXXXX...XXX.XX......XX..XXXXX..XXXXXX..XX.XX.XX...XX",
  "................XXXXXXX..............................",
  ".................XXXXX..............................."
];

const shape = ({ out, holes = [] }) => {
  const points = (l) => Array.from({ length: l.length / 2 }, (_, i) => new THREE.Vector2(l[i * 2], l[i * 2 + 1]));
  const s = new THREE.Shape(points(out));
  s.holes = holes.map((h) => new THREE.Path(points(h)));
  return s;
};
const cut = (shapes, depth, bevel) => toCreasedNormals(new THREE.ExtrudeGeometry(shapes, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).translate(0, 0, -depth / 2 + bevel), 0.7);

function stand() {
  const g = new THREE.Group(), letters = [], bases = [];
  const piece = (x, y = 0) => {
    const l = group(g, x, y, 0);
    l.userData = { tilt: 0, speed: 0, order: letters.length };
    letters.push(l);
    return l;
  };
  function update(near, dt, grow) {
    for (const b of bases) b.scale.setScalar(grow ? Math.max(0.001, pop(clamp((near - 0.34) / 0.3, 0, 1))) : 1);
    for (const l of letters) {
      const u = l.userData, up = clamp((near - (grow ? 0.38 : 0.08) - (u.order / letters.length) * (grow ? 0.22 : 0.4)) / 0.4, 0, 1);
      u.speed += (-u.tilt * 110 - u.speed * 5) * dt; u.tilt += u.speed * dt;
      l.rotation.x = (grow ? 0 : lerp(-1.57, 0, pop(up))) + u.tilt;
      l.scale.setScalar(grow ? Math.max(0.001, pop(up)) : 1);
    }
  }
  return { g, letters, bases, piece, update };
}

export function bugoblinLogo(wide) {
  const o = stand(), S = wide / 53, base = 2 * S;
  for (const [a, b] of [[0, 7], [8, 15], [16, 23], [24, 31], [32, 39], [40, 42], [43, 45], [46, 53]]) {
    const l = o.piece(((a + b) / 2) * S, base), rows = BUGOBLIN.map((r) => r.slice(a, b));
    const v = voxels(rows, { X: "#54267a" }, S, 3);
    v.position.y = -base;
    l.add(v);
  }
  for (const [a, b] of [[0, 15], [24, 53]]) {
    const v = voxels(Array(2).fill("p".repeat(b - a)), { p: "#f6a6c1" }, S, 6);
    v.position.x = ((a + b) / 2) * S;
    o.g.add(v);
    o.bases.push(v);
  }
  return o;
}

function board(key, url, wide, side, depth) {
  const o = stand(), { w, parts } = CUT[key], l = o.piece(wide / 2);
  const map = image(url);
  map.repeat.set(1 / w, 1);
  const m = mesh(cut(parts.map((p) => shape({ out: p.out })), depth, 0.008), [new THREE.MeshStandardMaterial({ map, roughness: 0.62 }), mat(side, 0.75)], -wide / 2, 0, 0, l);
  m.scale.setScalar(wide / w);
  return o;
}
export const castawayLogo = (wide) => board("castaway", "media/logo-castaway.webp", wide, "#c79a55", 0.13);
export const littlebigLogo = (wide) => board("littlebig", "media/logo-littlebig.webp", wide, "#d9ab70", 0.12);

function solid(o, key, k, from, front, side) {
  const { parts } = CUT[key], groups = [];
  for (const p of parts) {
    const xs = p.out.filter((_, i) => i % 2 === 0), a = Math.min(...xs), b = Math.max(...xs), last = groups[groups.length - 1];
    if (last && a < last.b - 0.1) { last.parts.push(p); last.b = Math.max(last.b, b); } else groups.push({ a, b, parts: [p] });
  }
  for (const q of groups) {
    const l = o.piece(from + ((q.a + q.b) / 2) * k);
    mesh(cut(q.parts.map(shape), 0.34, 0.018), [front, side], (-(q.a + q.b) / 2) * k, 0, 0, l).scale.setScalar(k);
  }
}

export function unlockedLogo(wide) {
  const o = stand();
  solid(o, "unlocked", wide / CUT.unlocked.w, 0, mat("#ffffff", 0.45), mat("#ffb52e", 0.35, { metalness: 0.35, emissive: "#ff8a00", emissiveIntensity: 0.28 }));
  return o;
}

export function stealthLogo(wide) {
  const o = stand(), k = wide / (CUT.stealth.w + 1.75), size = 1.4 * k;
  const tile = o.piece(size / 2);
  mesh(rbox(size, size, 0.34 * k, 0.24 * k), "#15141f", 0, size / 2, 0, tile);
  const face = mesh(new THREE.PlaneGeometry(size * 0.92, size * 0.92), new THREE.MeshStandardMaterial({ map: image("media/logo-stealth.webp"), roughness: 0.4 }), 0, size / 2, 0.17 * k + 0.006, tile);
  face.castShadow = false;
  solid(o, "stealth", k, 1.75 * k, mat("#ffffff", 0.45), mat("#7c6cff", 0.45));
  return o;
}

export function chauLogo(wide) {
  const o = stand(), row = [..."CHAU"], long = row.reduce((s, c) => s + GLYPHS[c].w + 0.22, -0.22), k = wide / long;
  let x = 0;
  for (const c of row) {
    const l = o.piece((x + GLYPHS[c].w / 2) * k);
    mesh(slab(c, 2.1, 0.07), mat("#fffaf0", 0.55, { emissive: "#c9c4ff", emissiveIntensity: 0.16 }), 0, 0, 0, l).scale.setScalar(k);
    x += GLYPHS[c].w + 0.22;
  }
  return o;
}
