import * as THREE from "three";
import { group, mesh, mat, damp, lerp, clamp } from "./kit.js";

const FUR = "#f2933a", STRIPE = "#d96f1e", CREAM = "#ffe9cf", INK = "#2a1a2e", PINK = "#f08aa8";

export function createCat() {
  const root = new THREE.Group();
  const fur = mat(FUR, 0.75), cream = mat(CREAM, 0.8), stripe = mat(STRIPE, 0.75), ink = mat(INK, 0.15), pink = mat(PINK, 0.6);
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const blob = (parent, material, x, y, z, sx, sy = sx, sz = sx) => {
    const m = mesh(ball, material, x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };

  const hips = group(root, -0.6, 1.15, 0);
  const torso = mesh(new THREE.CapsuleGeometry(0.52, 1.0, 8, 24), fur, 0.55, 0, 0, hips);
  torso.rotation.z = Math.PI / 2;
  blob(hips, fur, -0.05, 0.02, 0, 0.6, 0.57, 0.56);
  blob(hips, cream, 1.12, -0.12, 0, 0.42, 0.42, 0.4);
  for (const x of [0.12, 0.45, 0.78]) {
    const s = mesh(new THREE.TorusGeometry(0.515, 0.045, 8, 24, Math.PI * 0.9), stripe, x, 0, 0, hips);
    s.rotation.set(0, Math.PI / 2, 0);
    s.rotation.z = 0;
    s.rotation.order = "YXZ";
    s.rotation.z = Math.PI * 0.05;
  }

  const legGeometry = new THREE.CapsuleGeometry(0.17, 0.62, 6, 16).translate(0, -0.42, 0);
  const leg = (parent, x, y, z) => {
    const j = group(parent, x, y, z);
    mesh(legGeometry, fur, 0, 0, 0, j);
    j.userData.paw = blob(j, cream, 0.07, -0.84, 0, 0.23, 0.16, 0.2);
    return j;
  };
  const frontL = leg(hips, 1.02, -0.15, 0.27), frontR = leg(hips, 1.02, -0.15, -0.27);
  const backL = leg(root, -0.62, 1.0, 0.3), backR = leg(root, -0.62, 1.0, -0.3);
  const haunches = [0.36, -0.36].map((z) => blob(root, fur, -0.5, 0.5, z, 0.46, 0.5, 0.3));

  const neck = group(hips, 1.42, 0.5, 0);
  const head = group(neck);
  blob(head, fur, 0, 0.12, 0, 0.66, 0.6, 0.7);
  blob(head, cream, 0.47, -0.08, 0.13, 0.22, 0.17, 0.19);
  blob(head, cream, 0.47, -0.08, -0.13, 0.22, 0.17, 0.19);
  blob(head, pink, 0.67, 0.04, 0, 0.07, 0.055, 0.085);
  const ear = new THREE.ConeGeometry(0.27, 0.5, 20);
  const earIn = new THREE.ConeGeometry(0.17, 0.34, 16);
  const ears = [1, -1].map((s) => {
    const e = group(head, -0.02, 0.58, s * 0.4);
    e.rotation.x = s * 0.32;
    mesh(ear, fur, 0, 0.12, 0, e).scale.x = 0.6;
    mesh(earIn, pink, 0.075, 0.1, 0, e).scale.x = 0.6;
    return e;
  });
  for (const z of [-0.17, 0, 0.17]) blob(head, stripe, 0.36, 0.56 - Math.abs(z) * 0.25, z, 0.16, 0.05, 0.045).rotation.z = -0.7;
  const eyes = [0.29, -0.29].map((z) => {
    const e = group(head, 0.57, 0.2, z);
    blob(e, ink, 0, 0, 0, 0.07, 0.125, 0.1);
    blob(e, mat("#ffffff", 0.3), 0.06, 0.05, 0.03, 0.025, 0.035, 0.03).castShadow = false;
    return e;
  });
  const whisker = new THREE.CylinderGeometry(0.009, 0.004, 0.62, 5).translate(0, 0.31, 0);
  for (const s of [1, -1]) for (const a of [-0.16, 0.12]) {
    const w = mesh(whisker, cream, 0.5, -0.06, s * 0.26, head);
    w.rotation.set(s * (Math.PI / 2 - a), 0, 0.25);
    w.castShadow = false;
  }

  const tail = [];
  let joint = group(hips, -0.5, 0.18, 0);
  const segment = new THREE.CapsuleGeometry(0.125, 0.2, 5, 12).translate(0, 0.12, 0);
  for (let i = 0; i < 9; i++) {
    const m = mesh(segment, i > 6 ? cream : i % 3 === 2 ? stripe : fur, 0, 0, 0, joint);
    m.scale.setScalar(1 - i * 0.035);
    tail.push(joint);
    joint = group(joint, 0, 0.22, 0);
  }

  const now = { sit: 1, sleep: 0, walk: 0, air: 0, rise: 0, lookX: 0, lookY: 0, phase: 0, yaw: 0 };
  let blink = 2, hop = 0, lastY = 0;

  function update(dt, time, want) {
    now.sit = damp(now.sit, want.sit, 7, dt);
    now.sleep = damp(now.sleep, want.sleep, 4, dt);
    now.walk = damp(now.walk, want.walk, 9, dt);
    now.phase += want.travel * 2.5;
    now.air = damp(now.air, want.air, 12, dt);
    now.rise = damp(now.rise, dt > 0 ? clamp((root.position.y - lastY) / dt * 0.035, -0.5, 0.5) : 0, 10, dt);
    lastY = root.position.y;
    now.lookX = damp(now.lookX, want.lookX, 5, dt);
    now.lookY = damp(now.lookY, want.lookY, 5, dt);
    let turn = (want.yaw - now.yaw) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    now.yaw += turn * (1 - Math.exp(-8 * dt));
    root.rotation.y = now.yaw;

    const { sit, sleep, walk, phase, air } = now;
    const up = sit * (1 - sleep);
    const breath = Math.sin(time * (sleep > 0.5 ? 1.3 : 2.2)) * 0.02;
    const rear = up * 0.9;
    hips.rotation.z = rear + Math.sin(phase * 2) * 0.03 * walk + now.rise * air;
    hips.position.y = lerp(lerp(1.15, 0.6, up), 0.56, sleep) + Math.abs(Math.sin(phase)) * 0.08 * walk + breath * sleep;
    hips.position.x = -0.6;
    torso.scale.set(1 + breath, 1, 1 + breath);

    const swing = [0, Math.PI, Math.PI, 0].map((o) => Math.sin(phase + o) * 0.62 * walk);
    const lying = 1.45 * sleep;
    frontL.rotation.z = -rear + swing[0] + lying + air * 0.95;
    frontR.rotation.z = -rear + swing[1] + lying + air * 0.7;
    const stretch = lerp(1, 1.27, up) * lerp(1, 0.75, sleep);
    frontL.scale.y = frontR.scale.y = stretch;
    const fold = Math.max(up * 1.42, lying);
    backL.rotation.z = swing[2] + fold - air * 0.75;
    backR.rotation.z = swing[3] + fold - air * 0.95;
    backL.position.y = backR.position.y = lerp(1.0, 0.2, Math.max(up, sleep));
    backL.position.x = backR.position.x = lerp(-0.62, -0.45, Math.max(up, sleep));
    haunches.forEach((h) => { h.position.y = lerp(1.0, 0.48, Math.max(up, sleep)); });

    neck.position.set(lerp(1.42, 1.4, sleep), lerp(lerp(0.5, 0.42, up), 0.12, sleep), 0);
    neck.rotation.z = -rear + lerp(0, -0.16, sleep);
    head.rotation.y = now.lookX * (1 - sleep);
    head.rotation.z = now.lookY * (1 - sleep) + Math.sin(phase * 2 + 1) * 0.04 * walk;
    head.rotation.x = Math.sin(time * 0.7) * 0.04 * (1 - walk);

    blink -= dt;
    if (blink < -0.13) blink = 1.6 + Math.random() * 3.5;
    const open = Math.min(1 - sleep, blink < 0 || hop > 0.02 ? 0.1 : 1);
    eyes.forEach((e) => { e.scale.y = damp(e.scale.y, clamp(open, 0.08, 1), 32, dt); });
    ears.forEach((e, i) => { e.rotation.z = Math.max(0, Math.sin(time * 0.9 + i * 1.7) - 0.93) * 4; });

    tail.forEach((j, i) => {
      const sway = Math.sin(time * 1.7 - i * 0.45) * (0.05 + i * 0.012) * (1 - sleep * 0.8);
      const curl = lerp(lerp(i === 0 ? 0.75 : -0.1, i === 0 ? 0.62 : -0.05, up), i === 0 ? 1.75 : 0.03, sleep);
      j.rotation.z = curl;
      j.rotation.x = sway + sleep * (i ? 0.42 : 0.5) + up * 0.1;
    });

    hop = Math.max(0, hop - dt * 1.9);
    root.position.y += Math.sin(hop * Math.PI) * 1.1;
  }

  const paws = [frontL, frontR, backL, backR].map((l) => l.userData.paw);
  const belly = [-0.05, 0.4, 0.8, 1.12].map((x) => [hips, x]), under = Array.from({ length: 8 }, () => [new THREE.Vector3(), 0]);
  // what he is leaning on: the four paws, and the belly when he lies down
  function contacts() {
    root.updateMatrixWorld();
    paws.forEach((p, i) => { p.getWorldPosition(under[i][0]).y -= 0.16; under[i][1] = 0.13; });
    belly.forEach(([o, x], i) => { o.localToWorld(under[i + 4][0].set(x, 0, 0)).y -= 0.56; under[i + 4][1] = 0.36 * now.sleep; });
    return under;
  }

  return { root, update, contacts, pet() { if (hop === 0) hop = 1; } };
}
