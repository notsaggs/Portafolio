import * as THREE from "three";
import { group, mesh, mat, canvasTexture, screen, smooth, clamp, damp } from "./kit.js";

function outline(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
const plate = (w, h, t, r, bevel = 0.03) => new THREE.ExtrudeGeometry(outline(w - bevel * 2, h - bevel * 2, Math.max(0.01, r - bevel)), { depth: t - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, bevel);
const slab = (...a) => plate(...a).rotateX(-Math.PI / 2);
function glass(w, h, r) {
  const g = new THREE.ShapeGeometry(outline(w, h, r), 10), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
const quiet = (m) => { m.castShadow = m.receiveShadow = false; return m; };
const metal = (color, roughness = 0.38) => mat(color, roughness, { metalness: 0.55 });

// "label:width" in keyboard units. "_" is a gap
const FULL = [
  "esc _:.25 F1 F2 F3 F4 _:.25 F5 F6 F7 F8 _:.25 F9 F10 F11 F12 _:.25 del",
  "` 1 2 3 4 5 6 7 8 9 0 - = back:2 home",
  "tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 pgup",
  "caps:1.75 A S D F G H J K L ; ' enter:2.25 pgdn",
  "shift:2.25 Z X C V B N M , . / shift:1.75 ▲ end",
  "ctrl:1.25 win:1.25 alt:1.25 space:6.25 alt fn ctrl ◀ ▼ ▶"
];
function layout(rows) {
  const keys = [];
  rows.forEach((row, r) => {
    let x = 0;
    for (const k of row.split(" ")) {
      const cut = k.lastIndexOf(":"), w = cut > 0 ? +k.slice(cut + 1) : 1, name = cut > 0 ? k.slice(0, cut) : k;
      if (name[0] !== "_") keys.push({ name, x: x + w / 2, r, w });
      x += w;
    }
  });
  return { keys, cols: 16, rows: rows.length };
}

function cap(w, d, h, taper, dish) {
  const N = 5, pos = [], index = [];
  const ring = (hw, hd, r, y) => {
    const at = [];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => {
      for (let i = 0; i < N; i++) { const a = (q + i / (N - 1)) * Math.PI / 2; at.push([sx * (hw - r) + Math.cos(a) * r, sz * (hd - r) + Math.sin(a) * r]); }
    });
    at.forEach(([x, z]) => pos.push(x, y(x), z));
  };
  const tw = w / 2 - taper, td = d / 2 - taper, dip = (x) => -dish * (1 - Math.min(1, (Math.abs(x) / tw) ** 2));
  ring(w / 2, d / 2, 0.05, () => 0);
  ring(w / 2 - taper * 0.25, d / 2 - taper * 0.25, 0.06, () => h * 0.4);
  ring(tw + 0.03, td + 0.03, 0.09, () => h - 0.045);
  ring(tw + 0.01, td + 0.01, 0.09, () => h - 0.012);
  for (const k of [1, 0.94, 0.7, 0.4, 0.05]) ring(tw * k - (1 - k) * 0.02 + 0.001, td * k, Math.max(0.004, 0.085 * k), (x) => h + dip(x) * (k === 1 ? 0.15 : 1));
  const M = N * 4, rings = pos.length / 3 / M;
  for (let j = 0; j < rings - 1; j++) for (let i = 0; i < M; i++) {
    const a = j * M + i, b = j * M + (i + 1) % M;
    index.push(a, a + M, b, b, a + M, b + M);
  }
  for (let i = 1; i < M - 1; i++) index.push((rings - 1) * M, (rings - 1) * M + i + 1, (rings - 1) * M + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function keyset(plan, u, { h, taper, dish, gap, sculpt, paint, font }) {
  const W = plan.cols * u, D = plan.rows * u, pos = [], nor = [], uv = [], index = [], spans = [];
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), made = new Map();
  for (const k of plan.keys) {
    if (!made.has(k.w)) made.set(k.w, cap(k.w * u - gap, u - gap, h, taper, dish));
    const g = made.get(k.w), p = g.attributes.position, q = g.attributes.normal, base = pos.length / 3;
    const [lift, lean] = sculpt[k.r], cx = k.x * u - W / 2, cz = (k.r + 0.5) * u - D / 2;
    m.makeRotationX(lean).setPosition(cx, lift, cz);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      uv.push((cx + v.x + W / 2) / W, 1 - (cz + v.z + D / 2) / D);
      v.applyMatrix4(m); n.fromBufferAttribute(q, i).transformDirection(m);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
    }
    for (const i of g.index.array) index.push(i + base);
    spans.push({ x: cx, z: cz, w: k.w * u, d: u, top: lift + h, from: base, to: base + p.count, down: 0 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const px = 2048 / plan.cols;
  const sheet = canvasTexture(2048, Math.round(px * plan.rows), (c, w, hh) => {
    c.fillStyle = "#888"; c.fillRect(0, 0, w, hh);
    c.textBaseline = "middle";
    for (const k of plan.keys) {
      const [bg, ink] = paint(k), x = (k.x - k.w / 2) * px, y = k.r * px;
      c.fillStyle = bg; c.fillRect(x, y, k.w * px, px);
      if (k.name === "space") continue;
      c.fillStyle = ink;
      const word = k.name.length > 1, size = px * (word ? 0.23 : 0.36);
      c.font = `${word ? 650 : 700} ${size}px "Archivo"`;
      c.textAlign = word && k.w > 1.2 ? "left" : "center";
      c.fillText(k.name, c.textAlign === "left" ? x + px * 0.26 : x + (k.w * px) / 2, y + px * font);
    }
  });
  const keys = mesh(geo, new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.62 }));
  keys.userData.spans = spans;
  return keys;
}

export function keyboard(parent) {
  const g = group(parent), u = 0.57, W = 16 * u, D = 6 * u;
  const body = group(g, 0, 0.1, 0);
  body.rotation.x = 0.075;
  const frame = outline(W + 0.5, D + 0.5, 0.26);
  frame.holes.push(outline(W + 0.06, D + 0.06, 0.06));
  const alu = metal("#a79fe6", 0.42);
  mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.4, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 4, curveSegments: 12 }).rotateX(-Math.PI / 2), alu, 0, 0.1, 0, body);
  mesh(slab(W + 0.46, D + 0.46, 0.14, 0.25), "#ffcf5c", 0, 0, 0, body);
  const under = mat("#2b2549", 0.5, { emissive: "#ff9d4a", emissiveIntensity: 0 });
  mesh(slab(W + 0.1, D + 0.1, 0.06, 0.05, 0.01), under, 0, 0.14, 0, body);
  const warm = new Set(["esc"]), soft = (k) => k.name.length > 1 && k.name[0] !== "F" && k.name !== "space" || "▲◀▼▶".includes(k.name);
  const keys = keyset(layout(FULL), u, {
    h: 0.36, taper: 0.075, dish: 0.03, gap: 0.035, font: 0.47,
    sculpt: [[0.39, 0.1], [0.36, 0.07], [0.32, 0.03], [0.3, 0], [0.31, -0.05], [0.33, -0.08]],
    paint: (k) => warm.has(k.name) ? ["#e85a8c", "#fff"] : k.name === "enter" ? ["#6fbf44", "#17330c"] : soft(k) ? ["#9a92d8", "#2a2355"] : ["#f4efe2", "#3a3350"]
  });
  body.add(keys);
  const stem = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.2, 0.36), under, layout(FULL).keys.length), d = new THREE.Object3D();
  layout(FULL).keys.forEach((k, i) => { d.position.set(k.x * u - W / 2, 0.27, (k.r + 0.5) * u - D / 2); d.updateMatrix(); stem.setMatrixAt(i, d.matrix); });
  body.add(stem);
  for (const x of [-W * 0.4, W * 0.4]) mesh(slab(1.2, 0.3, 0.2, 0.12), "#1d1936", x, 0, -D * 0.42, g);
  const turns = 15, path = [new THREE.Vector3(2.6, 0.3, -D / 2 - 0.2), new THREE.Vector3(2.6, 0.22, -D / 2 - 0.55)];
  for (let i = 0; i <= turns * 10; i++) { const a = (i / 10) * Math.PI * 2; path.push(new THREE.Vector3(2.7 + (i / (turns * 10)) * 2.4, 0.24 + Math.cos(a) * 0.17, -D / 2 - 0.75 + Math.sin(a) * 0.17)); }
  path.push(new THREE.Vector3(5.6, 0.1, -D / 2 - 1.0), new THREE.Vector3(7, 0.06, -D / 2 - 2.4), new THREE.Vector3(8, 0.06, -D / 2 - 5));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 520, 0.05, 7), "#e85a8c", 0, 0, 0, g);
  const spans = keys.userData.spans, travel = 0.16, spot = new THREE.Vector3(), taps = new Map();
  // contacts: [world position of the underside, radius]
  function press(contacts, dt) {
    const pos = keys.geometry.attributes.position, goal = new Float32Array(spans.length);
    for (const [at, r] of contacts) {
      body.worldToLocal(spot.copy(at));
      spans.forEach((k, i) => {
        const dx = Math.max(0, Math.abs(spot.x - k.x) - k.w / 2), dz = Math.max(0, Math.abs(spot.z - k.z) - k.d / 2);
        if (dx * dx + dz * dz < r * r) goal[i] = Math.max(goal[i], clamp(k.top + 0.05 - spot.y, 0, travel));
      });
    }
    for (const [i, left] of taps) { goal[i] = travel; left > dt ? taps.set(i, left - dt) : taps.delete(i); }
    let moved = false;
    spans.forEach((k, i) => {
      if (Math.abs(goal[i] - k.down) < 0.0015) return;
      const next = damp(k.down, goal[i], goal[i] > k.down ? 38 : 16, dt);
      for (let v = k.from; v < k.to; v++) pos.setY(v, pos.getY(v) + k.down - next);
      k.down = next;
      moved = true;
    });
    if (moved) pos.needsUpdate = true;
  }
  function tap(face) { taps.set(spans.findIndex((k) => face.a >= k.from && face.a < k.to), 0.12); }
  return { g, keys, press, tap, light(k) { under.emissiveIntensity = k; } };
}

function spill(parent, w, color, z) {
  const t = canvasTexture(128, 128, (c) => { const f = c.createRadialGradient(64, 64, 0, 64, 64, 63); f.addColorStop(0, "#fff"); f.addColorStop(0.45, "#666"); f.addColorStop(1, "#000"); c.fillStyle = f; c.fillRect(0, 0, 128, 128); });
  const m = quiet(mesh(new THREE.PlaneGeometry(w * 1.5, w * 0.85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.012, z + w * 0.2, parent));
  return m;
}
const sheen = canvasTexture(256, 256, (c) => {
  c.clearRect(0, 0, 256, 256);
  const f = c.createLinearGradient(60, 0, 256, 190);
  f.addColorStop(0, "#fff0"); f.addColorStop(0.5, "#fff0"); f.addColorStop(0.505, "#ffffff16"); f.addColorStop(0.72, "#ffffff0c"); f.addColorStop(0.725, "#fff0");
  c.fillStyle = f; c.fillRect(0, 0, 256, 256);
});
function panel(parent, w, h, r, map, y, z) {
  const face = quiet(mesh(glass(w, h, r), screen(map), 0, y, z, parent));
  quiet(mesh(glass(w, h, r), new THREE.MeshBasicMaterial({ map: sheen, transparent: true, depthWrite: false, toneMapped: false }), 0, y, z + 0.006, parent));
  return face;
}

export function monitor(parent, w, h, map, { body = "#34323f", light = "#8f8bff" } = {}) {
  const g = group(parent), shell = metal(body), dark = mat("#0e0d14", 0.18);
  mesh(slab(w * 0.36, 2.0, 0.12, 0.3, 0.04), shell, 0, 0, -0.3, g);
  const neck = outline(0.95, 3.1, 0.16), hole = new THREE.Path();
  hole.absarc(0, -0.72, 0.2, 0, Math.PI * 2); neck.holes.push(hole);
  const post = mesh(new THREE.ExtrudeGeometry(neck, { depth: 0.12, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 16 }), shell, 0, 1.6, -0.88, g);
  post.rotation.x = 0.1;
  mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 24).rotateZ(Math.PI / 2), dark, 0, 1 + h * 0.42, -0.5, g);

  const head = group(g, 0, 1 + h / 2, 0), chin = 0.34, m = 0.13;
  mesh(plate(w + m * 2, h + m + chin, 0.2, 0.17, 0.04), shell, 0, (m - chin) / 2, -0.2, head);
  mesh(plate(w * 0.62, h * 0.62, 0.3, 0.4, 0.12), shell, 0, 0, -0.46, head);
  quiet(mesh(glass(w + m * 1.3, h + m * 1.3, 0.12), dark, 0, 0, 0.004, head));
  const face = panel(head, w, h, 0.06, map, 0, 0.012);
  quiet(mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: "#9dffb0", toneMapped: false }), w / 2 - 0.2, -h / 2 - chin / 2 - 0.03, 0.006, head));
  const ears = new THREE.Shape([[-0.17, -0.09], [-0.17, 0.12], [-0.06, 0.03], [0.06, 0.03], [0.17, 0.12], [0.17, -0.09]].map((p) => new THREE.Vector2(...p)));
  quiet(mesh(new THREE.ShapeGeometry(ears), mat("#ffffff", 0.5, { transparent: true, opacity: 0.55 }), 0, -h / 2 - chin / 2 - 0.03, 0.006, head)).scale.setScalar(0.8);
  spill(g, w, light, 0.2);
  return { g, head, face };
}

export function laptop(parent, map) {
  const g = group(parent), W = 8.5, D = 5.7, alu = metal("#cfcdd9", 0.36), dark = mat("#0e0d14", 0.18);
  const base = group(g, 0, 0.07, 0.75);
  mesh(slab(W, D, 0.27, 0.36, 0.07), alu, 0, 0, 0, base);
  for (const x of [-1, 1]) for (const z of [-1, 1]) mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 18), dark, x * 3.7, -0.03, z * 2.4, base);
  const u = 0.44, KW = 16 * u, KD = 6 * u, top = 0.271;
  const flat = (geo, material, x, z, y = top) => { const q = quiet(mesh(geo.rotateX(-Math.PI / 2), material, x, y, z, base)); q.receiveShadow = true; return q; };
  flat(glass(KW + 0.14, KD + 0.14, 0.1), mat("#24212f", 0.7), 0, -1.0);
  const keys = keyset(layout(FULL), u, {
    h: 0.07, taper: 0.012, dish: 0.004, gap: 0.05, font: 0.5, sculpt: Array(6).fill([top + 0.002, 0]),
    paint: () => ["#302c40", "#e9e6f5"]
  });
  keys.position.z = -1.0;
  base.add(keys);
  const dots = canvasTexture(64, 512, (c) => { c.clearRect(0, 0, 64, 512); c.fillStyle = "#4a475a"; for (let y = 0; y < 32; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(8 + x * 16, 8 + y * 16, 4, 0, 7); c.fill(); } });
  for (const x of [-1, 1]) flat(new THREE.PlaneGeometry(0.28, 2.4), new THREE.MeshStandardMaterial({ map: dots, transparent: true, roughness: 0.6 }), x * 3.9, -1.0);
  flat(glass(2.94, 1.74, 0.13), mat("#8b889a", 0.5), 0, 1.55);
  flat(glass(2.9, 1.7, 0.12), metal("#c3c1cf", 0.3), 0, 1.55, top + 0.002);
  mesh(plate(1.2, 0.1, 0.05, 0.05, 0.01), "#8b889a", 0, 0.2, D / 2 - 0.045, base);
  for (const [z, w] of [[-1.6, 0.42], [-1.0, 0.42], [-0.45, 0.2]]) for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.02, 0.09, w), dark, s * W / 2, 0.14, z, base);
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.6, 20).rotateZ(Math.PI / 2), dark, 0, 0.33, -2.05, g);

  const lid = group(g, 0, 0.33, -2.05);
  mesh(plate(W, 5.45, 0.13, 0.36, 0.04), alu, 0, 2.78, -0.13, lid);
  quiet(mesh(glass(W - 0.12, 5.33, 0.31), mat("#100f17", 0.55), 0, 2.78, 0.004, lid));
  const face = panel(lid, 8.0, 4.86, 0.1, map, 2.86, 0.012);
  quiet(mesh(new THREE.CircleGeometry(0.045, 18), mat("#2c3a66", 0.1), 0, 5.37, 0.01, lid));
  const light = spill(base, W, "#fff1dc", -2.6);
  light.position.y = top + 0.006; light.scale.set(0.76, 1, 0.9); light.material.opacity = 0.1;
  return { g, lid, face };
}

export function bowl(parent, x, z) {
  const g = group(parent, x, 0, z);
  const wall = [[0, 0.02], [1.0, 0.02], [1.08, 0.06], [0.98, 0.5], [0.93, 0.62], [0.87, 0.64], [0.82, 0.58], [0.78, 0.4], [0, 0.4]].map((p) => new THREE.Vector2(...p));
  mesh(new THREE.LatheGeometry(wall, 56), mat("#3f7fd0", 0.32), 0, 0, 0, g);
  const N = 130, food = new THREE.InstancedMesh(new THREE.TorusGeometry(0.065, 0.042, 7, 12), new THREE.MeshStandardMaterial({ roughness: 0.85 }), N), d = new THREE.Object3D(), tone = new THREE.Color();
  const tones = ["#9a5a30", "#b06a38", "#7f4726", "#c07d45"];
  for (let i = 0; i < N; i++) {
    const r = Math.sqrt((i + 0.5) / N) * 0.76, a = i * 2.39996;
    d.position.set(Math.cos(a) * r, 0.44 + (1 - r * r) * 0.2 + ((i * 7) % 5) * 0.012, Math.sin(a) * r);
    d.rotation.set(1.57 + Math.sin(i * 5.1) * 0.8, Math.cos(i * 3.7) * 0.8, i);
    d.updateMatrix(); food.setMatrixAt(i, d.matrix); food.setColorAt(i, tone.set(tones[i % 4]));
  }
  food.castShadow = food.receiveShadow = true;
  g.add(food);
  for (const [a, b, r] of [[1.35, 0.3, 0.4], [1.2, 0.85, 1.4]]) { const k = mesh(new THREE.TorusGeometry(0.065, 0.042, 7, 12), "#b06a38", a, 0.045, b, g); k.rotation.set(1.57, 0, r); }
  return g;
}

export function paperNote(parent, x, z, text, color, turn) {
  const t = canvasTexture(384, 384, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    c.fillStyle = "#00000012"; c.fillRect(0, 0, w, 40);
    c.fillStyle = "#2a1a4e"; c.textAlign = "center"; c.textBaseline = "middle";
    text.split("\n").forEach((l, i, all) => { c.font = '800 96px "Archivo"'; c.fillText(l, w / 2, h / 2 + 18 + (i - (all.length - 1) / 2) * 104); });
  });
  const geo = new THREE.PlaneGeometry(2.2, 2.2, 1, 14).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.02 + smooth(p.getZ(i), 0.1, 1.1) * 0.12);
  geo.computeVertexNormals();
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }), x, 0, z, parent);
  m.rotation.y = turn;
  return m;
}
