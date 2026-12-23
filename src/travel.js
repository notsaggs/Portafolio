import { clamp } from "./kit.js";

const TIME = 0.32, SPEED = 1.15;
const KEYS = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1, Home: -99, End: 99 };

// One gesture moves one stop. Positions are in stops, 0 to last
export function createTravel({ last, where, scrollToStop, calm, held }) {
  let target = null, at = 0, speed = 0, top = SPEED, arrived = 0, lastWheel = 0, idle = 0, touch = null;

  function go(k) {
    k = clamp(k, 0, last);
    if (calm.matches) { scrollToStop(k); return; }
    if (target === null) { at = where(); speed = 0; }
    if (Math.abs(at - k) < 0.002) { target = null; return; }
    top = SPEED * Math.max(1, Math.abs(k - at) * 0.9);
    target = k;
  }
  function step(dir) {
    if (Math.abs(dir) > 1) { go(dir); return; }
    if (target !== null && Math.abs(target - at) < 0.12) { go(target + dir); return; }
    if (target === null) {
      const now = where();
      go(dir > 0 ? Math.floor(now + 0.02) + dir : Math.ceil(now - 0.02) + dir);
    } else if (Math.sign(target - at) !== Math.sign(dir)) go(dir > 0 ? Math.ceil(at) : Math.floor(at));
    else if (Math.abs(target - at) < 0.45) go(target + dir);
  }

  function update(dt) {
    if (target === null) return null;
    const w = 2 / TIME, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const d = clamp(at - target, -top * TIME, top * TIME), t = (speed + w * d) * dt;
    speed = (speed - w * t) * e;
    at = at - d + (d + t) * e;
    if (Math.abs(at - target) < 0.0015) { at = target; target = null; speed = 0; arrived = performance.now(); }
    scrollToStop(at);
    return at;
  }

  function settle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (target !== null || touch) return;
      if (held()) { settle(); return; }
      const now = where();
      if (Math.abs(now - Math.round(now)) > 0.004) go(Math.round(now));
    }, 160);
  }

  addEventListener("wheel", (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now(), fresh = now - lastWheel > 160;
    lastWheel = now;
    if (fresh || (target === null && now - arrived > 260 && Math.abs(e.deltaY) > 30)) step(Math.sign(e.deltaY));
  }, { passive: false });

  addEventListener("keydown", (e) => {
    const dir = e.key === " " && e.shiftKey ? -1 : KEYS[e.key];
    if (!dir || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat || target === null) step(dir);
  });

  addEventListener("touchstart", (e) => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, done: false } : null; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!touch || e.touches.length > 1) return;
    const dy = touch.y - e.touches[0].clientY;
    if (dy < 0 && target === null && where() < 0.02) return;
    if (e.cancelable) e.preventDefault();
    if (!touch.done && Math.abs(dy) > 24) { touch.done = true; step(Math.sign(dy)); }
  }, { passive: false });
  const lift = () => { touch = null; settle(); };
  addEventListener("touchend", lift);
  addEventListener("touchcancel", lift);
  addEventListener("scroll", settle, { passive: true });

  return { update, settle, stop() { target = null; } };
}
