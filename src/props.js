import * as THREE from "three";
import { group, mesh, mat, rbox, canvasTexture, clamp, lerp, smooth, cube } from "./kit.js";

const rand = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const pickOne = (list) => list[Math.floor(rand() * list.length)];
const d = new THREE.Object3D();
const DISPLAY = '"Archivo"';
const SHADES = ["#e2604f", "#f2a541", "#3f7fd0", "#e85a8c", "#5d6fd6", "#6fbf44", "#ffcf5c", "#fdf3dc"];

function books(parent, x, z, n, turn = 0) {
  const g = group(parent, x, 0, z);
  g.rotation.y = turn;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.42 + rand() * 0.3, w = 3 + rand() * 0.8, dp = 2.2 + rand() * 0.4;
    const b = group(g, (rand() - 0.5) * 0.3, y, 0);
    b.rotation.y = (rand() - 0.5) * 0.35;
    const color = pickOne(SHADES);
    mesh(rbox(w, h * 0.2, dp, 0.04), color, 0, h * 0.1, 0, b);
    mesh(rbox(w, h * 0.2, dp, 0.04), color, 0, h * 0.9, 0, b);
    mesh(rbox(0.14, h, dp, 0.05), color, -w / 2 + 0.05, h / 2, 0, b);
    mesh(new THREE.BoxGeometry(w - 0.25, h * 0.7, dp - 0.2), "#fff6e4", 0.04, h / 2, 0, b);
    y += h;
  }
}

function plant(parent, x, z, size = 1) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(size);
  mesh(new THREE.CylinderGeometry(0.95, 0.7, 1.4, 32), "#e2604f", 0, 0.7, 0, g);
  mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 32), "#e2604f", 0, 1.35, 0, g);
  mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.06, 32), "#4a2a1c", 0, 1.5, 0, g);
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(0.55, 0.9, 0, 2.4); s.quadraticCurveTo(-0.55, 0.9, 0, 0);
  const leaf = new THREE.ShapeGeometry(s, 12), p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) ** 2 * 0.17 + Math.abs(p.getX(i)) * 0.35);
  leaf.computeVertexNormals();
  const leaves = [];
  for (let i = 0; i < 13; i++) {
    const m = mesh(leaf, mat(i % 3 ? "#3f9b58" : "#6fc36a", 0.6, { side: THREE.DoubleSide }), 0, 1.45, 0, g);
    m.rotation.order = "YXZ";
    m.rotation.set(0.15 + (i % 3) * 0.26, i * 2.4, 0);
    m.scale.setScalar(0.75 + rand() * 0.45);
    leaves.push(m);
  }
  return leaves;
}

function pencil(g, color, len) {
  mesh(new THREE.CylinderGeometry(0.12, 0.12, len, 6), color, 0, len / 2, 0, g);
  mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.32, 6), "#f7d7a8", 0, len + 0.16, 0, g);
  mesh(new THREE.ConeGeometry(0.045, 0.12, 6), color, 0, len + 0.33, 0, g);
}

function pencils(parent, x, z) {
  const g = group(parent, x, 0, z);
  mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.7, 32, 1, true), mat("#3f7fd0", 0.4, { side: THREE.DoubleSide }), 0, 0.85, 0, g);
  mesh(new THREE.TorusGeometry(0.7, 0.07, 8, 32), "#ffcf5c", 0, 1.45, 0, g).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const p = group(g, Math.cos(i) * 0.3, 0.1, Math.sin(i) * 0.3);
    p.rotation.set(Math.sin(i) * 0.2, 0, -Math.cos(i) * 0.2);
    pencil(p, SHADES[i], 2.4 + rand() * 0.6);
  }
}

export function createDesk(scene, from, to, anisotropy) {
  const length = to - from, middle = (from + to) / 2;
  const wood = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = "#c4774a"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = rand() * h, a = 3 + rand() * 7;
      c.strokeStyle = rand() > 0.5 ? "#a95d35" : "#d68d5e"; c.globalAlpha = 0.25 + rand() * 0.35; c.lineWidth = 1 + rand() * 3;
      c.beginPath(); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 + i) * a); c.stroke();
    }
    c.globalAlpha = 1;
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(length / 14, 1);
  const top = mesh(rbox(length, 1.1, 17, 0.2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }), middle, -0.6, 0.6, scene);
  top.castShadow = false;

  const body = mesh(new THREE.BoxGeometry(length, 16, 14), mat("#7d3f3a", 0.8), middle, -9.1, 0.9, scene);
  body.castShadow = false;
  const n = Math.floor(length / 8);
  const fronts = new THREE.InstancedMesh(rbox(7.4, 3.5, 0.5, 0.25), new THREE.MeshStandardMaterial({ roughness: 0.65 }), n * 2);
  const knobs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 20, 14), mat("#ffcf5c", 0.3), n * 2);
  const tones = ["#b9654a", "#c4774a", "#b05c45"], tone = new THREE.Color();
  for (let i = 0; i < n * 2; i++) {
    const x = from + 4 + Math.floor(i / 2) * 8, y = i % 2 ? -7.5 : -3.6;
    d.rotation.set(0, 0, 0); d.scale.setScalar(1);
    d.position.set(x, y, 7.95); d.updateMatrix(); fronts.setMatrixAt(i, d.matrix);
    fronts.setColorAt(i, tone.set(tones[(Math.floor(i / 2) * 2 + (i % 2) * 3) % 3]));
    d.position.z = 8.45; d.updateMatrix(); knobs.setMatrixAt(i, d.matrix);
  }
  fronts.receiveShadow = true;
  scene.add(fronts, knobs);

  const grid = canvasTexture(2048, 1740, (c, w, h) => {
    const u = w / 16;
    c.fillStyle = "#17807a"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#ffffff12"; c.lineWidth = 2;
    for (let i = 0.5; i < 16; i++) { c.beginPath(); c.moveTo(i * u, 0); c.lineTo(i * u, h); c.moveTo(0, i * u); c.lineTo(w, i * u); c.stroke(); }
    c.strokeStyle = "#ffffff33"; c.lineWidth = 3;
    for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * u, 0); c.lineTo(i * u, h); c.moveTo(0, i * u); c.lineTo(w, i * u); c.stroke(); }
    c.fillStyle = "#ffffffaa"; c.font = `700 34px ${DISPLAY}`; c.textAlign = "center";
    for (let i = 0; i < 16; i++) { c.fillText(String(i), i * u + 26, h - 18); c.fillRect(i * u - 2, h - 60, 4, 60); }
    for (let i = 0; i < 160; i++) c.fillRect((i / 160) * w, h - (i % 5 ? 14 : 28), 2, 28);
  });
  grid.wrapS = THREE.RepeatWrapping;
  grid.repeat.set((length - 4) / 16, 1);
  grid.anisotropy = anisotropy;
  const pad = mesh(new THREE.PlaneGeometry(length - 4, 13.6), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.85 }), middle, 0.002, 0, scene);
  pad.rotation.x = -Math.PI / 2;
  pad.castShadow = false;
}

export function createCity(scene, from, to) {
  const step = 6.4, count = Math.ceil((to - from) / step), tone = new THREE.Color();
  const skin = new THREE.MeshBasicMaterial(), light = new THREE.MeshBasicMaterial({ transparent: true, fog: false });
  const g = group(scene);
  const haze = { value: new THREE.Color() };
  skin.onBeforeCompile = (s) => {
    s.uniforms.haze = haze;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <project_vertex>", "#include <project_vertex>\nvUp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp;\nuniform vec3 haze;").replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(haze, 1.0)).rgb, 1.0 - smoothstep(-5.0, 14.0, vUp));");
  };
  const far = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), skin, count * 2);
  const tints = ["#f7b9a8", "#f9cd8f", "#f3b6c4", "#f2c49a"], near = ["#f08d74", "#f4ad62", "#ea7f98", "#66b8b4"];
  const blocks = [], spots = [];
  for (let i = 0; i < count * 2; i++) {
    const back = i < count, k = i % count, w = step * (back ? 1.5 : 0.92) * (0.75 + rand() * 0.35), h = back ? 17 + rand() * 11 : 11 + rand() * 9;
    const b = { x: from + k * step + rand() * 1.5, z: (back ? -44 : -32) + (k % 2) * 0.6, w, h, first: spots.length, down: -1 };
    far.setColorAt(i, tone.set((back ? tints : near)[Math.floor(rand() * 4)]));
    if (!back) for (let y = 3; y < h - 10; y += 2.1) for (let c = -1; c <= 1; c++) if (rand() > 0.35) spots.push([b.x + c * w * 0.28, y, b.z + 1.05]);
    b.last = spots.length;
    blocks.push(b);
  }
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 1), light, spots.length);
  far.frustumCulled = windows.frustumCulled = false;
  g.add(far, windows);
  const day = new THREE.Color(), lamp = new THREE.Color("#ffd58a"), edge = new THREE.Vector3();
  return (night, rise, camera, duck, air) => {
    haze.value.copy(air);
    g.visible = rise > 0;
    if (!g.visible) return;
    g.position.y = (rise - 1) * 34;
    skin.color.set("#ffffff").lerp(day.set("#686dbd"), night);
    light.color.set("#fff3dc").lerp(lamp, night);
    light.opacity = lerp(0.3, 0.85, night);
    blocks.forEach((b, i) => {
      const at = edge.set(b.x - b.w / 2, 0, b.z).project(camera).x;
      const down = duck < 0 ? Math.max(0, b.h - 12) : (b.h + 5) * duck * (1 - smooth(at, -0.12, 0.3));
      if (Math.abs(down - b.down) < 0.001) return;
      b.down = down;
      d.rotation.set(0, 0, 0);
      d.position.set(b.x, -9 - down, b.z); d.scale.set(b.w, b.h, 2); d.updateMatrix(); far.setMatrixAt(i, d.matrix);
      d.scale.setScalar(1);
      for (let j = b.first; j < b.last; j++) { const [x, y, z] = spots[j]; d.position.set(x, y - down, z); d.updateMatrix(); windows.setMatrixAt(j, d.matrix); }
      far.instanceMatrix.needsUpdate = windows.instanceMatrix.needsUpdate = true;
    });
  };
}

export function createProps(scene, GAP) {
  const at = (stop) => group(scene, stop * GAP, 0, 0);
  const leaves = plant(at(5), 10.6, -3.9, 0.85);
  const pot = at(1);
  pot.scale.setScalar(0.78);
  pencils(pot, 8.6, -2.6);

  const DOM = 16, row = group(scene, GAP * 1.36, 0, 1.6);
  const tiles = Array.from({ length: DOM }, (_, i) => {
    const t = group(row, i * 0.82, 0, Math.sin(i * 0.42) * 1.1);
    const b = mesh(rbox(0.24, 1.7, 0.95, 0.07).translate(0.12, 0.85, 0), SHADES[i % 7], -0.12, 0, 0, t);
    for (let k = 0; k <= i % 3; k++) mesh(new THREE.SphereGeometry(0.09, 10, 8), "#fff6e4", 0, 0.5 + k * 0.36, 0, t).scale.x = 1.55;
    b.castShadow = true;
    return t;
  });
  books(at(6), 6.5, -3.7, 6, -0.2);

  function update(s, time, catX) {
    leaves.forEach((l, i) => { l.rotation.z = Math.sin(time * 0.9 + i) * 0.04; });
    row.visible = s > 0.4 && s < 2.4;
    tiles.forEach((t, i) => {
      const past = clamp((catX - row.position.x - i * 0.82 + 0.6) / 1.5, 0, 1);
      t.rotation.z = -(i === DOM - 1 ? 1.5 : 1.12) * past * past;
    });
  }
  return { update };
}
