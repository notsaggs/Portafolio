import { clamp } from "./kit.js";

const MIN = 56;

export function createScrollbar(onGrab) {
  const root = document.documentElement;
  const bar = document.createElement("div"), thumb = document.createElement("div");
  bar.className = "scrollbar";
  bar.setAttribute("aria-hidden", "true");
  bar.append(thumb);
  document.body.append(bar);

  let track = 0, size = 0, max = 0, grab = null;
  const place = () => { thumb.style.transform = `translateY(${max > 0 ? (clamp(scrollY / max, 0, 1) * (track - size)).toFixed(1) : 0}px)`; };
  function measure() {
    track = bar.clientHeight;
    max = root.scrollHeight - innerHeight;
    size = Math.max(MIN, (track * innerHeight) / root.scrollHeight);
    thumb.style.height = size + "px";
    place();
  }
  const go = (y) => scrollTo({ top: ((y - bar.getBoundingClientRect().top - grab) / (track - size)) * max, behavior: "instant" });

  bar.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    e.preventDefault();
    const box = thumb.getBoundingClientRect();
    onGrab();
    grab = e.clientY >= box.top && e.clientY <= box.bottom ? e.clientY - box.top : size / 2;
    bar.setPointerCapture(e.pointerId);
    bar.classList.add("held");
    go(e.clientY);
  });
  bar.addEventListener("pointermove", (e) => { if (grab !== null) go(e.clientY); });
  const drop = () => { grab = null; bar.classList.remove("held"); };
  bar.addEventListener("pointerup", drop);
  bar.addEventListener("pointercancel", drop);
  addEventListener("scroll", place, { passive: true });

  return { measure, held: () => grab !== null, color(c) { bar.style.color = c; } };
}
