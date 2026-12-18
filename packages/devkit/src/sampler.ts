type Sub = (dt: number, now: number) => void;
const subs = new Set<Sub>();
let running = false;
let rafId = 0;
let last = 0;
let boundVisibility = false;

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  running = false;
  last = 0;
}

function tick(now: number) {
  rafId = 0;
  if (!subs.size || (typeof document !== "undefined" && document.hidden)) {
    running = false;
    last = 0;
    return;
  }
  const dt = last ? Math.min(100, now - last) : 16.7;
  last = now;
  const snapshot = [...subs];
  for (const fn of snapshot) {
    if (!subs.has(fn)) continue;
    try {
      fn(dt, now);
    } catch (err) {
      console.error("[devkit:sample]", err);
    }
  }
  if (subs.size && (typeof document === "undefined" || !document.hidden)) {
    rafId = requestAnimationFrame(tick);
  } else {
    running = false;
  }
}

function ensureLoop() {
  if (running || !subs.size) return;
  if (typeof document !== "undefined" && document.hidden) return;
  running = true;
  last = 0;
  rafId = requestAnimationFrame(tick);
}

function bindVisibility() {
  if (boundVisibility || typeof document === "undefined") return;
  boundVisibility = true;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else ensureLoop();
  });
}

export function sample(fn: Sub): () => void {
  bindVisibility();
  subs.add(fn);
  ensureLoop();
  return () => {
    subs.delete(fn);
    if (!subs.size) stopLoop();
  };
}
