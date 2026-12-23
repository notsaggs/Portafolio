import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mesh, clamp, lerp, damp, smooth } from "./kit.js";
import { createCat } from "./cat.js";
import { createDesk, createCity, createProps } from "./props.js";
import { createShade } from "./shade.js";
import { createScrollbar } from "./scrollbar.js";
import { createTravel } from "./travel.js";
import { bugoblinLogo, castawayLogo, littlebigLogo, unlockedLogo, stealthLogo, chauLogo } from "./logos.js";
import { createName, createBugoblin, createCastaway, createLittleBig, createUnlocked, createStealth, createEnd } from "./stations.js";

const GAP = 24;
const FACE = -Math.PI / 2;

// One stop per <section>
// cat: resting position. width: desk units that fit on screen
const STOPS = [
  { sky: "#2340e0", sun: "#fff8ee", power: 2.6, env: 0.62, from: [-9, 19, 15], width: 29.5, look: 3.3, tilt: 0.1, yaw: -0.24, turn: 0.3 },
  { sky: "#ffdc94", sun: "#fff1d0", power: 2.8, env: 0.62, from: [-6, 18, 11], width: 13.4, look: 2.5, tilt: 0.24, yaw: 0.1, turn: 0.4, cat: [4.4, 0, 4.4], face: FACE - 0.45 },
  { sky: "#ffab86", sun: "#ffc08a", power: 2.8, env: 0.55, from: [12, 11, 9], width: 13.4, look: 2.6, tilt: 0.25, yaw: -0.08, turn: 0.4, cat: [4.7, 0, 3.8], face: FACE - 0.7 },
  { sky: "#7c5bb6", sun: "#ffc3d8", power: 2.1, env: 0.5, from: [10, 12, 11], width: 13.4, look: 3.1, tilt: 0.17, yaw: 0.08, turn: 0.4, cat: [5.1, 0, 3.2], face: FACE - 0.7 },
  { sky: "#4a58a8", sun: "#b9c6ff", power: 1.7, env: 0.42, from: [-8, 14, 11], width: 14, look: 2.8, tilt: 0.18, yaw: 0.05, turn: 0.45, cat: [-4.9, 0, 3.6], face: FACE + 0.5 },
  { sky: "#2c2d63", sun: "#aeb4ff", power: 1.2, env: 0.34, from: [-9, 13, 12], width: 14, look: 2.7, tilt: 0.14, yaw: -0.15, turn: 0.8, cat: [-3.9, 0, 4.4], face: FACE + 0.4 },
  { sky: "#1b1a44", sun: "#8f97e8", power: 0.55, env: 0.2, from: [-7, 14, 12], width: 14, look: 2.3, tilt: 0.34, yaw: 0.12, turn: 0.3, cat: [0.9, 0.78, 1.45], face: FACE - 1.0 }
].map((s) => ({ ...s, sky: new THREE.Color(s.sky), sun: new THREE.Color(s.sun), from: new THREE.Vector3(...s.from) }));

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const sections = [...document.querySelectorAll("main > section")];

function start() {
  const canvas = document.querySelector("#desk");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog("#fff", 70, 150);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 260);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(Math.min(screen.width, screen.height) > 600 ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -14, near: 1, far: 70 });
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  const HERO = -30, X = (i) => (i ? i * GAP : HERO), FROM = 5, TO = GAP * 6 + 30;
  const floor = mesh(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28, fog: false, depthWrite: false }), HERO - 10.5, -0.02, 0, scene);
  floor.castShadow = false;
  createDesk(scene, FROM, TO, renderer.capabilities.getMaxAnisotropy());
  const props = createProps(scene, GAP);
  const city = createCity(scene, FROM + 4, TO + 60);

  const heaven = new THREE.Group();
  const flat = (color) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, transparent: true });
  const moon = mesh(new THREE.CircleGeometry(5.5, 64), flat("#f6efd2"), 0, 0, 0, heaven);
  moon.castShadow = moon.receiveShadow = false;
  const points = new Float32Array(180 * 3);
  for (let i = 0; i < 180; i++) points.set([(Math.random() - 0.5) * 210, Math.random() * 62 - 4, -2], i * 3);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(points, 3)), new THREE.PointsMaterial({ color: "#fff", size: 2.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  heaven.add(stars);
  scene.add(heaven);
  const dawn = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color() }, much: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; uniform vec3 tint; uniform float much; void main() { gl_FragColor = vec4(tint, much * pow(min(1.0, 2.0 - vUv.y * 2.0), 1.6));\n#include <colorspace_fragment>\n}" });
  const glow = mesh(new THREE.PlaneGeometry(260, 104), dawn, 0, -12, -3, heaven);
  glow.castShadow = glow.receiveShadow = false;
  const WARM = new THREE.Color("#ffd9b0"), LATE = new THREE.Color("#a06bff"), tint = new THREE.Color(), air = new THREE.Color();

  const name = createName();
  const end = createEnd();
  const stealth = createStealth();
  const stations = [name, createBugoblin(), createCastaway(), createLittleBig(), createUnlocked(), stealth, end];
  stations.forEach((s, i) => { s.g.position.x = X(i); scene.add(s.g); });

  // [logo, width, x, z, portrait x, y, z, scale]
  const LOGOS = [null, [bugoblinLogo, 9.4, -15.6, 1.2, -3.9, 6, -2.4, 0.83], [castawayLogo, 8.6, -15.4, -1.4, -3.9, 5.5, -1.6, 0.9], [littlebigLogo, 7.2, -15.4, -0.4, -3.6, 5.5, -1.6, 0.87], [unlockedLogo, 8.6, -16.1, 1, -4.4, 5.5, -1.5, 0.88], [stealthLogo, 8.6, -14.9, 1, -3.9, 6.05, -1.7, 0.76], [chauLogo, 8.6, -15.4, 1.6, -2.3, 0, -4.4, 0.64]];
  const titles = LOGOS.map((t) => { if (!t) return null; const o = t[0](t[1]); scene.add(o.g); return o; });
  const arrange = () => titles.forEach((o, k) => {
    if (!o) return;
    const [, , x, z, nx, ny, nz, size] = LOGOS[k];
    narrow ? o.g.position.set(X(k) + nx, ny, nz) : o.g.position.set(X(k) + x, 0, z);
    o.g.rotation.y = narrow ? 0 : 0.08;
    o.g.scale.setScalar(narrow ? size : 1);
  });
  const touchable = [...name.letters, ...titles.flatMap((t) => (t ? t.letters : []))];

  const cat = createCat();
  scene.add(cat.root);

  const shade = Math.min(screen.width, screen.height) > 600 ? createShade(renderer, scene, camera) : null;

  let W = 0, H = 0, narrow = false, anchors = [];
  const bar = createScrollbar(() => travel.stop());
  let inked = -1;
  function measure() {
    const w = innerWidth, h = canvas.clientHeight || innerHeight;
    if (w !== W || h !== H) {
      W = w; H = h;
      narrow = W / H < 1;
      renderer.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.75 : 2));
      renderer.setSize(W, H, false);
      name.arrange(narrow);
      arrange();
      shade?.resize();
    }
    const top = scrollY, max = root.scrollHeight - innerHeight;
    bar.measure();
    anchors = sections.map((el) => clamp(el.getBoundingClientRect().top + top, 0, max));
  }
  const where = () => {
    const y = scrollY;
    let i = 0;
    while (i < anchors.length - 2 && y > anchors[i + 1]) i++;
    return i + clamp((y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]), 0, 1);
  };

  const copies = [...document.querySelectorAll(".copy")];
  document.querySelector("main").addEventListener("focusin", (e) => {
    const k = copies.indexOf(e.target.closest(".copy")) + 1;
    if (k && Math.abs(where() - k) > 0.15) scrollTo({ top: anchors[k], behavior: calm.matches ? "instant" : "smooth" });
  });

  const travel = createTravel({
    last: STOPS.length - 1, where, calm, held: bar.held,
    scrollToStop(at) { const i = Math.min(Math.floor(at), anchors.length - 2); scrollTo({ top: lerp(anchors[i], anchors[i + 1], at - i), behavior: "instant" }); }
  });

  const pointer = new THREE.Vector2(0, 0), ease = new THREE.Vector2();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null;
  addEventListener("pointermove", (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    if (e.pointerType !== "mouse") return;
    ray.setFromCamera(pointer, camera);
    const overCat = !e.target.closest?.("a, .copy") && ray.intersectObject(cat.root, true).length > 0;
    const letter = overCat ? null : ray.intersectObjects(touchable)[0]?.object.parent;
    if (letter && letter !== hovered) letter.userData.speed -= 1.7;
    hovered = letter;
    document.body.style.cursor = overCat || letter ? "pointer" : "";
  });
  addEventListener("click", (e) => {
    if (e.target.closest?.("a, .copy")) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(cat.root, true).length) { cat.pet(); return; }
    const hit = ray.intersectObjects(touchable)[0]?.object.parent;
    if (hit) { hit.userData.speed -= 4.2; return; }
    const key = s > 5.6 && ray.intersectObject(end.keys.keys)[0];
    if (key) end.keys.tap(key.face);
  });

  const rest = (i, out) => {
    const at = STOPS[i].cat;
    if (!at) { const p = name.pads[0]; return out.set(HERO + (p.from + p.to) / 2, p.y, 0.1); }
    return out.set(X(i) + at[0] * (narrow ? 0.72 : 1), at[1], at[2]);
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), spot = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();

  function overLetters(x) {
    const pads = name.pads, last = pads[pads.length - 1], land = FROM + 5, lx = x - HERO;
    if (lx > last.to) {
      const k = clamp((x - HERO - last.to) / (land - HERO - last.to), 0, 1);
      spot.set(x, last.y * (1 - k) + 4 * k * (1 - k) * 3.2, 0.1 + k * 2.5);
      return k > 0 && k < 1;
    }
    let p = pads[0];
    for (const q of pads) {
      if (lx >= q.from && lx <= q.to) { spot.set(x, q.y, 0.1); return false; }
      if (q.from > lx) { const gap = Math.max(0.01, q.from - p.to), k = (lx - p.to) / gap; spot.set(x, p.y + 4 * k * (1 - k) * (gap < 1 ? 0.12 : 0.35 + gap * 0.22), 0.1); return gap >= 1; }
      p = q;
    }
    spot.set(x, p.y, 0.1);
    return false;
  }

  function placeCat(s) {
    const i = Math.min(Math.floor(s), STOPS.length - 2), f = s - i;
    rest(i, a); rest(i + 1, b);
    if (i === 0) {
      const x = lerp(a.x, b.x, smooth(f, 0.06, 0.88)), land = FROM + 5;
      const air = overLetters(x);
      if (x > land) spot.z = lerp(2.6, b.z, smooth(x, land, b.x));
      return air;
    }
    const e = smooth(f, 0.24, 0.74), x = lerp(a.x, b.x, e), lane = Math.sin(e * Math.PI) * 0.9;
    const last = i === STOPS.length - 2, climb = last ? smooth(e, 0.8, 0.86) : 0;
    spot.set(x, climb * (b.y - 0.14) + Math.sin(climb * Math.PI) * 0.7, lerp(a.z, b.z, last ? smooth(e, 0.6, 0.95) : e) + lane);
    return climb > 0 && climb < 1;
  }

  const mix = new THREE.Color(), DAWN = new THREE.Color("#ff7f9d");
  const first = document.querySelector(".first");
  let s = 0, lastX = null, shownAt = 0, time = 0, pace = 0;
  const clock = new THREE.Timer();

  // objects open as they arrive and stay open until they are off screen
  const presence = (d) => 1 - (d > 0 ? smooth(d, 0.66, 0.86) : smooth(-d, 0.2, 0.46));
  function act(dt, still) {
    const jumping = placeCat(s);
    const dx = lastX === null ? 0 : spot.x - lastX;
    lastX = spot.x;
    pace = damp(pace, dt > 0 ? dx / dt : 0, 12, dt);
    const moving = Math.abs(pace) > 0.7;
    const stop = Math.round(s), near = STOPS[stop];
    cat.root.position.copy(spot);
    if (s < 0.1 && !still) cat.root.position.y += 26 * (1 - smooth(shownAt, 1.15, 1.7)) ** 2;
    if (!still) ease.lerp(pointer, 1 - Math.exp(-4 * dt));
    cat.update(dt, time, {
      travel: Math.min(Math.abs(dx), 0.35),
      walk: moving && !jumping ? 1 : 0,
      air: jumping ? 1 : 0,
      sit: moving || jumping || stop === 6 ? 0 : 1,
      sleep: s > 5.86 && !moving ? 1 : 0,
      yaw: moving ? (pace > 0 ? 0 : Math.PI) : near.face ?? FACE + 0.35,
      lookX: moving ? 0 : clamp(-ease.x * 0.7, -0.6, 0.6),
      lookY: moving ? 0 : clamp(ease.y * 0.35, -0.2, 0.3)
    });

    stations.forEach((st, k) => {
      const d = s - k, n = presence(d);
      if (Math.abs(d) > 1 && st.rested && k !== 2) return;
      st.rested = n === 0;
      if (k === 0) st.update(time, dt, shownAt, still);
      else if (k === 6) st.update(n, time, dt, clamp((spot.x - (6 * GAP - 9.6)) / 5, 0, 1));
      else st.update(n, time, dt, d);
    });
    if (s > 5.1) end.keys.press(cat.contacts(), dt);
    props.update(s, time, spot.x);
    titles.forEach((t, k) => { if (!t) return; const d = s - k; t.update(d > 0 && !narrow ? 1 : presence(d), Math.min(dt, 0.04), narrow); });
  }

  function frame(now) {
    clock.update(now);
    const dt = Math.min(clock.getDelta(), 0.05);
    const still = calm.matches;
    if (!still) time += dt;
    shownAt += dt;
    const trip = travel.update(dt), goal = trip ?? where();
    s = trip !== null ? damp(s, goal, 16, dt) : still || Math.abs(goal - s) < 0.0004 ? goal : damp(s, goal, 5.5, dt);

    const i = Math.min(Math.floor(s), STOPS.length - 2), f = s - i;
    const A = STOPS[i], B = STOPS[i + 1];
    const go = smooth(f, 0.2, 0.8), tone = i === 0 ? smooth(f, 0.3, 0.58) : smooth(f, 0.32, 0.68);

    if (i === 0) tone < 0.5 ? mix.lerpColors(A.sky, DAWN, tone * 2) : mix.lerpColors(DAWN, B.sky, tone * 2 - 1);
    else mix.lerpColors(A.sky, B.sky, tone);
    scene.background.copy(mix);
    scene.fog.color.copy(mix);
    sun.color.lerpColors(A.sun, B.sun, tone);
    sun.intensity = lerp(A.power, B.power, tone);
    scene.environmentIntensity = lerp(A.env, B.env, tone);

    act(dt, still);

    if (s < 1) first.style.opacity = 1 - smooth(s, 0.03, 0.13);
    copies.forEach((el, k) => {
      const d = s - k - 1, seen = 1 - smooth(Math.abs(d), 0.2, 0.36);
      if (seen === 0 && el.dataset.off) return;
      el.dataset.off = seen === 0 ? "1" : "";
      el.style.opacity = seen;
      el.style.pointerEvents = seen > 0.6 ? "auto" : "none";
      el.style.transform = still ? "" : `translate3d(${(-Math.sign(d) * (1 - seen) * 0.22 * W).toFixed(1)}px, 0, 0)`;
    });

    const width = lerp(A.width, B.width, go), out = Math.sin(go * Math.PI);
    const tan = Math.tan((camera.fov * Math.PI) / 360) * 2;
    const hero = 1 - smooth(s, 0.2, 0.8);
    const room = narrow ? 1 : lerp(0.57, 1, hero);
    const need = narrow ? lerp(width * 0.87, 15.2, hero) : width;
    const dist = Math.max(need / (tan * camera.aspect * room), 21) * (1 + out * 0.12);
    const turn = lerp(A.yaw + f * A.turn, B.yaw + (f - 1) * B.turn, go) - (still ? 0 : ease.x * 0.05);
    const tilt = lerp(A.tilt, B.tilt, go) + (still ? 0 : ease.y * -0.02);
    target.set(lerp(X(i), X(i + 1), go), lerp(A.look, B.look, go) + (narrow ? hero * 1.6 : 0), 0.6);
    camera.position.set(target.x + Math.sin(turn) * Math.cos(tilt) * dist, target.y + Math.sin(tilt) * dist, target.z + Math.cos(turn) * Math.cos(tilt) * dist);
    scene.fog.near = dist + 9; scene.fog.far = dist + 50;
    camera.lookAt(target);
    camera.aspect = W / H;
    const right = narrow ? 0 : 0.2 * (1 - hero), up = narrow ? lerp(-0.21, 0.13, hero) : lerp(-0.06, 0.075, hero);
    camera.setViewOffset(W, H, -right * W, up * H, W, H);

    camera.updateMatrixWorld();
    const late = smooth(s, 2.4, 4), much = smooth(s, 0.5, 0.95) * lerp(0.75, 0.5, late);
    dawn.uniforms.tint.value.copy(mix).lerp(tint.lerpColors(WARM, LATE, late), 0.55);
    dawn.uniforms.much.value = much;
    air.copy(mix).lerp(dawn.uniforms.tint.value, much * 0.8);
    const here = Math.round(s);
    if (here !== inked) { inked = here; bar.color(sections[here].style.getPropertyValue("--ink") || "#fff"); }
    city(smooth(s, 2.6, 4.4), smooth(s, 0.28, 0.8), camera, narrow ? -1 : smooth(s, 0.45, 0.9), air);

    heaven.position.set(camera.position.x, 0, -72);
    heaven.position.x -= (camera.position.x - target.x) * 0.4;
    moon.position.set(lerp(10, 26, smooth(s, 3, 5)), -50 + smooth(s, 3.2, 4.8) * 73.5, 0);
    moon.visible = s > 4 && !narrow;
    stars.material.opacity = smooth(s, 3.5, 5) * 0.8;

    lerpSun();
    renderer.render(scene, camera);
    if (!narrow) shade?.render(dist);
    requestAnimationFrame(frame);

    function lerpSun() {
      from.lerpVectors(A.from, B.from, tone);
      sun.position.copy(target).add(from.multiplyScalar(1.7));
      sun.target.position.copy(target);
    }
  }

  measure();
  history.scrollRestoration = "manual";
  if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    scrollTo({ top: 0, behavior: "instant" });
  }
  const linked = sections.findIndex((el) => location.hash === "#" + el.id);
  if (linked > 0) {
    const land = () => scrollTo({ top: anchors[linked], behavior: "instant" });
    land();
    addEventListener("load", () => requestAnimationFrame(land), { once: true });
  }
  s = where();
  if (s > 0.1) shownAt = 9;
  addEventListener("resize", measure);
  new ResizeObserver(measure).observe(document.querySelector("main"));
  camera.aspect = W / H;
  renderer.compileAsync(scene, camera).catch(() => {});
  root.classList.add("ready");
  requestAnimationFrame(frame);
}

const font = document.fonts.load('800 60px "Archivo"');
Promise.race([font, new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(() => { start(); }).catch((error) => {
  // no WebGL: show the page as plain text
  root.classList.remove("three");
  console.warn("3D desk not available", error);
});
