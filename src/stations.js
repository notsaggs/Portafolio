import * as THREE from "three";
import { group, mesh, mat, rbox, canvasTexture, image, screen, voxels, cube, slab, smooth, pop, clamp, lerp } from "./kit.js";
import { keyboard, laptop, monitor, bowl, paperNote } from "./gear.js";
import { GLYPHS } from "./glyphs.js";

// Each station returns { g, update(near, time, dt, side) }
// near: 0 to 1. side: -1 arriving, 1 leaving

export function createName() {
  const g = new THREE.Group(), skin = mat("#fffaf0", 0.55);
  const letters = [..."NOTSAG"].map((ch) => {
    const l = group(g);
    mesh(slab(ch, 2.3, 0.07), skin, 0, 0, 0, l);
    l.userData = { w: GLYPHS[ch].w, ch, home: new THREE.Vector3(), tilt: 0, speed: 0 };
    return l;
  });
  let pads = [];
  function arrange(stacked) {
    const rows = stacked ? [letters.slice(3), letters.slice(0, 3)] : [letters];
    rows.forEach((row, r) => {
      let x = -row.reduce((s, l) => s + l.userData.w + 0.22, -0.22) / 2;
      for (const l of row) { l.userData.home.set(x + l.userData.w / 2, r * 5.22, 0); x += l.userData.w + 0.22; }
    });
    pads = [];
    for (const l of stacked ? letters.slice(0, 3) : letters) {
      const poly = GLYPHS[l.userData.ch].out[0], { w, home } = l.userData;
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length];
        if (p[1] !== 5 || q[1] !== 5) return;
        const [a, b] = p[0] < q[0] ? [p, q] : [q, p], from = a[0] + Math.max(0, (a[2] || 0) - 0.35), to = b[0] - Math.max(0, (b[2] || 0) - 0.35);
        pads.push({ from: home.x - w / 2 + Math.min(from, to), to: home.x - w / 2 + Math.max(from, to), y: home.y + 5 });
      });
    }
    pads.sort((a, b) => a.from - b.from);
  }
  function update(time, dt, sinceStart, calm) {
    letters.forEach((l, i) => {
      const u = l.userData, t = calm ? 1 : clamp((sinceStart - 0.1 - i * 0.09) / 0.7, 0, 1);
      const fall = t < 0.62 ? 1 - (t / 0.62) ** 2 : Math.sin(((t - 0.62) / 0.38) * Math.PI) * 0.03;
      l.position.set(u.home.x, u.home.y + fall * 26, 0);
      u.speed += (-u.tilt * 110 - u.speed * 5) * dt;
      u.tilt += u.speed * dt;
      l.rotation.x = u.tilt;
    });
  }
  return { g, letters, arrange, update, get pads() { return pads; } };
}

const GOBLIN_COLORS = { g: "#6fbf44", d: "#3f7f2c", k: "#17261b", w: "#fff7d6", o: "#ff6b35", b: "#8a5630", s: "#c3ced3", h: "#8d9ba2" };
const GOBLIN = ["...oo........oo...", "....d........d....", ".....d......d.....", "....gggggggggg....", "....gggggggggg....", "g...gggggggggg...g", "gg..ggkggggkgg..gg", "dgggggkggggkgggggd", ".dggggggggggggggd.", "....ggkkkkkkgg....", "....gggwggwggg....", "....gggggggggg....", "....bbbbbbbbbb....", "....bbbbbbbbbb....", ".....gg....gg.....", ".....dd....dd....."];
const HAMMER = ["sssss", "sssss", "hhhhh", "..b..", "..b..", "..b..", "..b..", "..b.."];

export function createBugoblin() {
  const g = new THREE.Group();
  const { lid } = laptop(g, image("media/shop.webp"));
  const d = new THREE.Object3D();

  const goblin = group(g, 1.5, 0.44, 1.0);
  const S = 0.17;
  const body = voxels(GOBLIN, GOBLIN_COLORS, S, 4, (x) => x > 3 && x < 14);
  const thin = voxels(GOBLIN, GOBLIN_COLORS, S, 2, (x) => x <= 3 || x >= 14);
  goblin.add(body, thin);
  const arm = group(goblin, -5.4 * S, 5 * S, 0.1);
  const hammer = voxels(HAMMER, GOBLIN_COLORS, S * 1.1, 3);
  hammer.position.y = -0.1;
  arm.add(hammer);

  const N = 70, bits = [];
  const chips = new THREE.InstancedMesh(cube, new THREE.MeshStandardMaterial({ roughness: 0.5 }), N);
  const tones = ["#3a4fe0", "#3a4fe0", "#ff6b35", "#f6a6c1"];
  for (let i = 0; i < N; i++) {
    chips.setColorAt(i, new THREE.Color(tones[i % 4]));
    bits.push({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: Math.random() * 6, life: 0 });
  }
  chips.castShadow = true;
  chips.frustumCulled = false;
  g.add(chips);
  let next = 0, last = 0;

  function update(near, time, dt) {
    lid.rotation.x = lerp(1.5, -0.24, smooth(near, 0.05, 0.6));
    goblin.scale.setScalar(Math.max(0.001, pop(clamp((near - 0.55) / 0.45, 0, 1))));
    const beat = (time % 1.15) / 1.15;
    const swing = beat < 0.55 ? smooth(beat, 0, 0.55) * -0.7 : beat < 0.66 ? lerp(-0.7, 1.55, (beat - 0.55) / 0.11) : lerp(1.55, 0, smooth(beat, 0.72, 1));
    arm.rotation.z = swing;
    goblin.position.y = 0.44 + Math.max(0, Math.sin(clamp((beat - 0.35) / 0.3, 0, 1) * Math.PI)) * 0.35;
    goblin.rotation.y = -0.22;
    if (near > 0.9 && last < 0.66 && beat >= 0.66) {
      for (let i = 0; i < 12; i++) {
        const b = bits[next++ % N];
        b.p.set(-0.7 + Math.random() * 0.4, 0.6, 1.2);
        b.v.set((Math.random() - 0.65) * 7, 4 + Math.random() * 6, (Math.random() - 0.2) * 5);
        b.life = 2.4;
      }
    }
    last = beat;
    bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt;
        b.v.y -= 20 * dt;
        b.p.addScaledVector(b.v, dt);
        const floor = Math.abs(b.p.x) < 4.2 && b.p.z > -2 && b.p.z < 3.3 ? 0.5 : 0.12;
        if (b.p.y < floor && b.p.y > floor - 0.6) { b.p.y = floor; b.v.y *= -0.4; b.v.x *= 0.6; b.v.z *= 0.6; }
      }
      d.position.copy(b.p);
      d.rotation.set(b.r + b.life * 4, b.r, b.life * 3);
      d.scale.setScalar(b.life > 0 ? 0.24 * Math.min(1, b.life * 3) : 0.0001);
      d.updateMatrix();
      chips.setMatrixAt(i, d.matrix);
    });
    chips.instanceMatrix.needsUpdate = true;
  }
  return { g, update };
}

export function createCastaway() {
  const g = new THREE.Group();
  const video = document.createElement("video");
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "none", src: "media/castaway.mp4" });
  const film = new THREE.VideoTexture(video);
  film.colorSpace = THREE.SRGBColorSpace;
  const pc = monitor(g, 8, 4.5, film, { body: "#dedbe4", light: "#7f9cff" });
  pc.g.position.set(0, 0, -2.4);

  const disc = group(g, 0.2, 0, 2.2);
  mesh(new THREE.CylinderGeometry(3, 3, 0.1, 64), mat("#e8ecf5", 0.12, { metalness: 0.85 }), 0, 0.06, 0, disc);
  const sea = mesh(new THREE.CylinderGeometry(2.72, 2.72, 0.3, 64), mat("#1f9fb5", 0.12, { transparent: true, opacity: 0.88 }), 0, 0.2, 0, disc);
  const foam = [1.72, 2.2].map((r) => {
    const m = mesh(new THREE.TorusGeometry(r, 0.03, 6, 60), mat("#e9fbff", 0.5), 0, 0.36, 0, disc);
    m.rotation.x = Math.PI / 2;
    return m;
  });
  const land = group(disc, 0, 0.2, 0);
  const sand = mesh(new THREE.SphereGeometry(1.6, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), "#f3d38c", 0, 0, 0, land);
  sand.scale.y = 0.38;
  const grass = mesh(new THREE.SphereGeometry(0.95, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), "#4f9d4a", -0.25, 0.3, -0.25, land);
  grass.scale.y = 0.5;
  for (const [x, z, s] of [[1.05, -0.6, 0.34], [1.35, -0.25, 0.2], [-1.2, 0.5, 0.24]]) mesh(new THREE.DodecahedronGeometry(s, 0), mat("#8b8794", 0.9, { flatShading: true }), x, 0.22, z, land);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.7, 0.36, 1.45, 0); leafShape.quadraticCurveTo(0.7, -0.36, 0, 0);
  const leaf = new THREE.ShapeGeometry(leafShape, 10);
  const pos = leaf.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setXYZ(i, x, -0.42 * x * x + 0.35 * x - Math.abs(y) * 0.4, y); }
  leaf.computeVertexNormals();
  const green = mat("#2f8f4e", 0.7, { side: THREE.DoubleSide });
  const palms = [[-0.35, -0.3, 1.25, 0.25], [0.35, -0.5, 0.95, -0.4], [-0.85, 0.05, 0.7, 0.55]].map(([x, z, s, lean]) => {
    const p = group(land, x, 0.55, z);
    let top = p;
    for (let i = 0; i < 6; i++) {
      const seg = group(top, 0, i ? 0.36 : 0, 0);
      seg.rotation.z = lean * 0.16;
      mesh(new THREE.CylinderGeometry(0.1 - i * 0.008, 0.13 - i * 0.008, 0.4, 10), i % 2 ? "#9a6b43" : "#84583a", 0, 0.18, 0, seg);
      top = seg;
    }
    const crown = group(top, 0, 0.36, 0);
    for (let i = 0; i < 7; i++) {
      const l = mesh(leaf, green, 0, 0, 0, crown);
      l.rotation.y = (i / 7) * Math.PI * 2;
    }
    for (const a of [0, 2, 4]) mesh(new THREE.SphereGeometry(0.1, 12, 10), "#5d3b26", Math.cos(a) * 0.14, -0.08, Math.sin(a) * 0.14, crown);
    return { p, crown, s };
  });
  const raft = group(disc, 1.7, 0.4, 1.35);
  for (let i = 0; i < 4; i++) { const log = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.8, 10), "#a8764a", 0, 0, -0.27 + i * 0.18, raft); log.rotation.z = Math.PI / 2; }
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), "#84583a", 0, 0.45, 0, raft);
  const sail = new THREE.Shape(); sail.moveTo(0.04, 0); sail.lineTo(0.5, 0.08); sail.lineTo(0.04, 0.62);
  mesh(new THREE.ShapeGeometry(sail), mat("#fff6e4", 0.8, { side: THREE.DoubleSide }), 0, 0.22, 0, raft);

  let playing = false;
  function update(near, time) {
    const want = near > 0.02;
    if (want !== playing) { playing = want; want ? video.play().catch(() => {}) : video.pause(); }
    disc.rotation.y = (1 - near) * -2.4 + Math.sin(time * 0.25) * 0.08;
    land.scale.setScalar(Math.max(0.001, pop(clamp((near - 0.25) / 0.5, 0, 1))));
    palms.forEach(({ p, crown, s }, i) => {
      p.scale.setScalar(Math.max(0.001, s * pop(clamp((near - 0.45 - i * 0.12) / 0.3, 0, 1))));
      crown.rotation.z = Math.sin(time * 1.1 + i) * 0.08;
    });
    sea.scale.y = 1 + Math.sin(time * 1.3) * 0.06;
    foam.forEach((f, i) => f.scale.setScalar(1 + Math.sin(time * 0.9 + i * 2) * 0.035));
    raft.position.y = 0.4 + Math.sin(time * 1.5) * 0.035;
    raft.rotation.set(Math.sin(time * 1.2) * 0.07, 0.5, Math.sin(time * 1.5) * 0.06);
  }
  return { g, update };
}

export function createLittleBig() {
  const g = new THREE.Group();
  const W = 9, H = 4.5, phone = group(g, -0.5, 0.5, -1.3);
  mesh(rbox(W + 0.5, H + 0.5, 0.46, 0.22), mat("#2a2838", 0.35, { metalness: 0.3 }), 0, H / 2 + 0.25, -0.24, phone);
  mesh(rbox(W + 0.3, H + 0.3, 0.1, 0.05), mat("#0d0c14", 0.25), 0, H / 2 + 0.25, -0.02, phone);
  for (const [x, w] of [[-2.7, 1.5], [-1.2, 0.7]]) mesh(rbox(w, 0.12, 0.2, 0.05), "#4a475e", x, H + 0.53, -0.24, phone);
  const face = mesh(new THREE.PlaneGeometry(W, H), screen(image("media/littlebig-screen.webp")), 0, H / 2 + 0.25, 0.04, phone);
  face.castShadow = face.receiveShadow = false;
  mesh(rbox(5, 0.5, 1.9, 0.14), "#c98a55", -0.5, 0.25, -1.3, g);
  mesh(rbox(5, 0.3, 0.22, 0.09), "#c98a55", -0.5, 0.6, -0.75, g);

  const stitch = new THREE.CapsuleGeometry(0.022, 0.12, 3, 8);
  const thread = mat("#dff5e0", 0.8);
  const hills = [["#4aa564", 1.0, 2.4, 0.5], ["#2f7548", 0.62, 4.4, 1.5]].map(([color, h, seed, z]) => {
    const top = (x) => h + Math.sin(x * 0.75 + seed) * 0.26 + Math.sin(x * 1.7 + seed * 2) * 0.08;
    const s = new THREE.Shape();
    s.moveTo(-4.4, 0);
    for (let i = 0; i <= 44; i++) s.lineTo(-4.4 + i * 0.2, top(-4.4 + i * 0.2));
    s.lineTo(4.4, 0);
    const hinge = group(g, 0, 0.02, z);
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), mat(color, 0.95), 0, 0, 0, hinge);
    const line = new THREE.InstancedMesh(stitch, thread, 30);
    const d = new THREE.Object3D();
    for (let i = 0; i < 30; i++) {
      const x = -4.2 + i * 0.29;
      d.position.set(x, top(x) - 0.16, 0.18);
      d.rotation.z = Math.atan(top(x + 0.05) * 10 - top(x - 0.05) * 10) - Math.PI / 2;
      d.updateMatrix();
      line.setMatrixAt(i, d.matrix);
    }
    hinge.add(line);
    return hinge;
  });
  const flowers = [[-3.4, 1.62], [2.6, 1.62]].map(([x, z], i) => {
    const f = group(g, x, 0, z + 0.35);
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1 + i * 0.2, 8).translate(0, 0.55 + i * 0.1, 0), "#f2e2b8", 0, 0, 0, f);
    const head = group(f, 0, 1.15 + i * 0.2, 0.05);
    for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 18).rotateX(Math.PI / 2), ["#e8553d", "#f2b84b", "#2f7fc1"][i], Math.cos(k * 1.047) * 0.23, Math.sin(k * 1.047) * 0.23, 0, head);
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18).rotateX(Math.PI / 2), "#fff4d6", 0, 0, 0.03, head);
    return f;
  });
  function update(near, time) {
    phone.rotation.x = lerp(-1.5, -0.13, pop(clamp((near - 0.1) / 0.5, 0, 1)));
    hills.forEach((h, i) => { h.rotation.x = lerp(-1.54, 0, pop(clamp((near - 0.3 - (1 - i) * 0.16) / 0.42, 0, 1))); });
    flowers.forEach((f, i) => {
      f.scale.setScalar(Math.max(0.001, pop(clamp((near - 0.55 - i * 0.1) / 0.25, 0, 1))));
      f.rotation.z = Math.sin(time * 1.2 + i * 2) * 0.06;
    });
  }
  return { g, update };
}

export function createUnlocked() {
  const g = new THREE.Group();
  const pc = monitor(g, 8.2, 4.1, image("media/unlocked.webp"), { light: "#c9a37a" });
  pc.g.position.set(-0.6, 0, -1.4);
  const gold = mat("#ffc93d", 0.22, { metalness: 0.65, emissive: "#ff9a1f", emissiveIntensity: 0.18 });
  const gem = group(g, -1.9, 0, 3.2);
  const cup = group(gem);
  mesh(new THREE.LatheGeometry([[0, 0.55], [0.35, 0.58], [0.72, 0.9], [0.86, 1.5], [0.9, 1.62], [0.8, 1.62], [0.7, 1.2], [0, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)), 40), gold, 0, 0, 0, cup);
  mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.5, 20), gold, 0, 0.35, 0, cup);
  mesh(rbox(1.0, 0.3, 1.0, 0.08), "#3b2a5c", 0, 0, 0, cup);
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.32, 0.075, 10, 26), gold, s * 0.95, 1.2, 0, cup);
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) star[i ? "lineTo" : "moveTo"](Math.sin(i * 0.6283) * (i % 2 ? 0.14 : 0.32), Math.cos(i * 0.6283) * (i % 2 ? 0.14 : 0.32));
  mesh(new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02 }), "#fff6e4", 0, 1.2, 0.76, cup);

  const toasts = ["toast-1", "toast-3"].map((name, i) => {
    const t = group(g, 3.3 + i * 0.35, 0, 0.4 + i * 1.1);
    mesh(rbox(5.4, 1.42, 0.16, 0.05), "#171d28", 0, 0, -0.085, t);
    const f = mesh(new THREE.PlaneGeometry(5.34, 1.33), screen(image(`media/${name}.webp`)), 0, 0, 0.012, t);
    f.castShadow = f.receiveShadow = false;
    t.rotation.y = -0.12;
    return t;
  });
  const glow = new THREE.PointLight("#ffb84e", 0, 9);
  glow.position.set(-1.9, 2.4, 5.2);
  g.add(glow);

  function update(near, time) {
    const up = pop(clamp((near - 0.45) / 0.4, 0, 1));
    gem.scale.setScalar(Math.max(0.001, up * 1.15));
    gem.position.y = 0.17 + (1 - Math.min(1, up)) * 3;
    gem.rotation.y = Math.sin(time * 0.9) * 0.5;
    toasts.forEach((t, i) => {
      const k = smooth(near, 0.5 + i * 0.2, 0.75 + i * 0.2);
      t.scale.setScalar(Math.max(0.001, k));
      t.position.y = lerp(3.2, 2.75 - i * 1.6, k) + Math.sin(time * 1.3 + i * 1.4) * 0.05;
    });
    glow.intensity = 22 * smooth(near, 0.75, 1);
  }
  return { g, update };
}

const SPEECH = ["Good morning, everyone.", "Smile. Look at the camera.", "Today I want to talk", "about cats and keyboards.", "Pause here. Sip of water.", "You are doing great.", "Next slide, please.", ""];

export function createStealth() {
  const g = new THREE.Group();
  const slide = canvasTexture(1024, 600, () => {});
  const bars = [0.35, 0.5, 0.44, 0.72, 0.95];
  const paintSlide = (grow) => slide.repaint((c, w, h) => {
    c.fillStyle = "#f4f1ff"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#2a2450"; c.font = '800 68px "Archivo"'; c.fillText("Cats per keyboard", 60, 108);
    bars.forEach((b, i) => {
      const bh = b * 350 * grow;
      c.fillStyle = i === 4 ? "#f2933a" : "#7c6cff";
      c.beginPath(); c.roundRect(70 + i * 182, 540 - bh, 132, bh, [16, 16, 0, 0]); c.fill();
    });
    c.fillStyle = "#2a2450"; c.fillRect(60, 540, 904, 6);
  });
  paintSlide(1);
  const pc = monitor(g, 7.6, 4.45, slide, { light: "#b9b0ff" });
  pc.g.position.set(-1.2, 0, -1.6);
  mesh(new THREE.SphereGeometry(0.2, 20, 14), "#15141f", 0, 2.62, 0, pc.head);
  mesh(new THREE.SphereGeometry(0.07, 12, 10), mat("#7c6cff", 0.1, { emissive: "#7c6cff", emissiveIntensity: 2 }), 0, 2.62, 0.17, pc.head);

  const tablet = group(g, 4.6, 0, 1.3);
  tablet.rotation.set(-0.24, -0.32, 0);
  mesh(rbox(3.7, 2.4, 0.18, 0.09), "#ece6dc", 0, 1.2, -0.1, tablet);
  const small = mesh(new THREE.PlaneGeometry(3.4, 2.0), screen(slide), 0, 1.2, 0.012, tablet);
  small.castShadow = small.receiveShadow = false;

  const note = (parent, text, x, y, z, tilt) => {
    const t = canvasTexture(256, 256, (c) => {
      c.fillStyle = "#ffd84d"; c.fillRect(0, 0, 256, 256);
      c.fillStyle = "#2a1a2e"; c.font = '800 84px "Archivo"'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 128, 134);
    });
    const m = mesh(new THREE.PlaneGeometry(1.05, 1.05), screen(t), x, y, z, parent);
    m.rotation.z = tilt;
    m.castShadow = false;
  };
  note(pc.head, "you", -3.75, 2.0, 0.06, 0.1);
  note(tablet, "them", 1.5, 2.25, 0.06, -0.1);

  const prompter = group(pc.head, 0, 0.1, 1.0);
  mesh(rbox(6.0, 2.6, 0.12, 0.06), mat("#1c1c26", 0.35), 0, 0, -0.07, prompter).castShadow = false;
  const words = canvasTexture(1024, 432, () => {});
  const wf = mesh(new THREE.PlaneGeometry(5.9, 2.48), screen(words), 0, 0, 0.012, prompter);
  wf.castShadow = wf.receiveShadow = false;
  const paintWords = (y) => words.repaint((c, w, h) => {
    c.fillStyle = "#1c1c26"; c.fillRect(0, 0, w, h);
    c.font = '600 68px "Archivo"'; c.textAlign = "center"; c.textBaseline = "middle";
    const step = 112, total = SPEECH.length * step;
    SPEECH.forEach((line, i) => {
      let ly = ((i * step - y) % total + total) % total;
      if (ly > total - step) ly -= total;
      if (ly > h + step) return;
      const k = 1 - clamp(Math.abs(ly - h / 2) / 190, 0, 0.8);
      c.fillStyle = `rgba(255,255,255,${k})`;
      c.fillText(line, w / 2, ly);
    });
    c.fillStyle = "#7c6cff"; c.beginPath(); c.roundRect(26, h / 2 - 30, 9, 60, 5); c.fill();
  });
  paintWords(0);

  let frame = 0;
  function update(near, time) {
    prompter.scale.setScalar(Math.max(0.001, pop(clamp((near - 0.5) / 0.35, 0, 1))));
    prompter.position.y = 0.05 + Math.sin(time * 1.1) * 0.05;
    if (near > 0.05 && frame++ % 2 === 0) paintWords(time * 46);
    if (near > 0.05 && near < 1) paintSlide(smooth(near, 0.3, 0.9));
  }
  return { g, update, fontsReady() { paintSlide(1); paintWords(0); } };
}

export function createEnd() {
  const g = new THREE.Group();
  const keys = keyboard(g);
  keys.g.position.set(0.2, 0, 1.35);
  bowl(g, -4.7, 4.3);
  paperNote(g, -1.9, 5.15, "good\nnight", "#cdbdff", 0.14);

  const metal = mat("#e85a8c", 0.35);
  const lamp = group(g, -4.6, 0, -2.4);
  mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.3, 40), metal, 0, 0.15, 0, lamp);
  const bar = (len) => new THREE.CapsuleGeometry(0.1, len, 6, 12).translate(0, len / 2, 0);
  const lower = group(lamp, 0, 0.3, 0); lower.rotation.z = 0.3;
  mesh(bar(3.8), metal, 0, 0, 0, lower);
  const upper = group(lower, 0, 3.8, 0); upper.rotation.z = -1.25;
  mesh(new THREE.SphereGeometry(0.2, 16, 12), metal, 0, 0, 0, upper);
  mesh(bar(3.6), metal, 0, 0, 0, upper);
  const tip = new THREE.Vector3(-2.75, 6.0, -2.4), aim = new THREE.Vector3(0.1, 0.4, 1.7), beam = aim.clone().sub(tip).normalize();
  const shade = group(g, tip.x, tip.y, tip.z);
  shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), beam);
  mesh(new THREE.SphereGeometry(0.45, 24, 16), metal, 0, 0, 0, shade);
  mesh(new THREE.CylinderGeometry(0.42, 1.3, 1.4, 40, 1, true), mat("#e85a8c", 0.35, { side: THREE.DoubleSide }), 0, -0.6, 0, shade);
  const bulb = mesh(new THREE.SphereGeometry(0.5, 20, 14), mat("#fff3cf", 0.4, { emissive: "#ffcf7a", emissiveIntensity: 0 }), 0, -0.85, 0, shade);
  bulb.castShadow = false;
  const light = new THREE.SpotLight("#ffd9a0", 0, 34, 0.86, 0.9, 1.2);
  light.position.copy(tip).addScaledVector(beam, 1.4);
  light.target.position.copy(aim);
  g.add(light, light.target);

  const mug = group(g, -8.5, 0, 6.6);
  const blue = mat("#3f7fd0", 0.4, { side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.75, 0.68, 1.5, 36, 1, true).translate(0, 0.75, 0), blue, 0, 0, 0, mug);
  mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 36), blue, 0, 0.05, 0, mug);
  mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 36), "#4a2a1c", 0, 1.2, 0, mug);
  mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 28), blue, 0.85, 0.78, 0, mug);

  function update(near, time, dt, push) {
    const on = smooth(near, 0.55, 0.8);
    light.intensity = 150 * on;
    keys.light(0.75 * on);
    bulb.material.emissiveIntensity = 3 * on;
    const slip = smooth(push, 0, 0.35), tip = clamp((push - 0.3) / 0.7, 0, 1);
    mug.position.z = 6.6 + slip * 1.35 + tip * 2.2;
    mug.position.y = -20 * tip * tip;
    mug.rotation.x = tip * 3.6;
    mug.visible = tip < 1;
  }
  return { g, update };
}
