const TIME = 0.32, SPEED = 1.15;
const DOWN = ["ArrowDown", "PageDown", " "], UP = ["ArrowUp", "PageUp"];

// Stops 0 to 1 play as a single jump, the rest is normal scroll
export function createTravel({ where, scrollToStop, calm, held }) {
  let target = null, at = 0, speed = 0, arrived = 0, lastWheel = 0, mine = false, idle = 0, touch = null;

  function go(k) {
    if (calm.matches) { scrollToStop(k); return; }
    if (target === null) { at = where(); speed = 0; }
    target = k;
  }
  function jump(dir) {
    if (target !== null) return dir > 0 ? 1 : 0;
    const now = where();
    if (dir > 0) return now < 0.997 ? 1 : null;
    return now > 0.003 && now < 1.003 ? 0 : null;
  }

  function update(dt) {
    if (target === null) return null;
    const w = 2 / TIME, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), most = SPEED * TIME;
    const d = Math.max(-most, Math.min(most, at - target)), t = (speed + w * d) * dt;
    speed = (speed - w * t) * e;
    at = at - d + (d + t) * e;
    if (Math.abs(at - target) < 0.0015) { at = target; target = null; arrived = performance.now(); }
    scrollToStop(at);
    return at;
  }

  function settle() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (target !== null || touch) return;
      if (held()) { settle(); return; }
      const now = where();
      if (now > 0.003 && now < 0.997) go(Math.round(now));
    }, 160);
  }

  addEventListener("wheel", (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const now = performance.now(), fresh = now - lastWheel > 160;
    lastWheel = now;
    if (fresh || (target === null && now - arrived > 260 && Math.abs(e.deltaY) > 30)) mine = false;
    if (mine) { e.preventDefault(); return; }
    const k = jump(e.deltaY);
    if (k === null) return;
    e.preventDefault();
    mine = true;
    go(k);
  }, { passive: false });

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const down = DOWN.includes(e.key) && !e.shiftKey, up = UP.includes(e.key) || (e.key === " " && e.shiftKey);
    const k = down || up ? jump(down ? 1 : -1) : null;
    if (k === null) return;
    e.preventDefault();
    if (!e.repeat) go(k);
  });

  addEventListener("touchstart", (e) => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, to: undefined } : null; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!touch || e.touches.length > 1) return;
    const dy = touch.y - e.touches[0].clientY;
    if (touch.to === undefined && dy) touch.to = jump(dy);
    if (touch.to == null) return;
    if (e.cancelable) e.preventDefault();
    if (!touch.gone && Math.abs(dy) > 20) { touch.gone = true; go(touch.to); }
  }, { passive: false });
  const lift = () => { touch = null; settle(); };
  addEventListener("touchend", lift);
  addEventListener("touchcancel", lift);
  addEventListener("scroll", settle, { passive: true });

  return { update, stop() { target = null; } };
}
