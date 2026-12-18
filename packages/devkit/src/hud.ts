import { isTypingTarget } from "./controls/context";
import { sample } from "./sampler";

type Reader = () => string | null;
type Chip = { label: string; read: Reader; el: HTMLElement; val: HTMLElement };

const STYLE_ID = "odyn-hud-style";
const CSS = `
.odyn-hud{position:fixed;inset-block-start:var(--odyn-hud-top,12px);inset-inline-start:var(--odyn-hud-start,12px);z-index:1350;display:flex;flex-wrap:wrap;gap:4px;max-inline-size:var(--odyn-hud-max,calc(100vw - 24px));pointer-events:none;font:400 11px/1 var(--odyn-sans,system-ui,-apple-system,sans-serif);-webkit-font-smoothing:antialiased;user-select:none}
.odyn-hud[hidden]{display:none}
.odyn-hud__chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding-inline:8px;border-radius:6px;background:var(--odyn-surface,#151516);box-shadow:0 0 0 1px var(--odyn-line,rgba(255,255,255,.1));color:var(--odyn-ink-muted,rgba(255,255,255,.62));white-space:nowrap;font-weight:500;letter-spacing:.03em;text-transform:uppercase}
.odyn-hud__chip[hidden]{display:none}
.odyn-hud__val{font:400 11px/1 var(--odyn-mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;color:var(--odyn-ink,#f3f3f3);text-transform:none}
.odyn-hud__chip[data-warn] .odyn-hud__val{color:var(--odyn-spot,#e06d53)}
`;

const perfWithMemory = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;

class _Hud {
  private el: HTMLElement | null = null;
  private chips: Chip[] = [];
  private frames = 0;
  private fps = 0;
  private p95 = 0;
  private dts: number[] = [];
  private windowT0 = 0;
  private lcp: number | null = null;
  private lcpObserver: PerformanceObserver | null = null;
  private offSample: (() => void) | null = null;
  private timer = 0;
  private bound = false;
  private only: Set<string> | null = null;
  private allowed = true;

  private startSampling() {
    if (this.offSample) return;
    this.windowT0 = performance.now();
    this.frames = 0;
    this.dts.length = 0;
    this.offSample = sample((dt, now) => {
      this.frames++;
      this.dts.push(dt);
      if (this.dts.length > 48) this.dts.shift();
      if (now - this.windowT0 >= 500) {
        this.fps = (this.frames / (now - this.windowT0)) * 1000;
        const sorted = [...this.dts].sort((a, b) => a - b);
        this.p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
        this.frames = 0;
        this.windowT0 = now;
      }
    });
  }

  private stopSampling() {
    this.offSample?.();
    this.offSample = null;
  }

  init(opts: { only?: string[] } = {}) {
    if (this.el) return;
    const q = new URLSearchParams(location.search).get("hud");
    if (q === "off") return;
    this.only = opts.only && q !== "all" ? new Set(opts.only.map((k) => (k === "ms" ? "p95" : k))) : null;
    const early = this.chips.splice(0);
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.append(style);
    }
    const el = document.createElement("div");
    el.className = "odyn-hud";
    el.setAttribute("data-dev-hud", "");
    el.setAttribute("aria-hidden", "true");
    this.el = el;
    let shown = true;
    try {
      shown = localStorage.getItem("odyn:hud") !== "off";
    } catch {}
    el.hidden = !shown;
    document.body.append(el);

    this.watch("ut", () => {
      const s = new Date().toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZoneName: "short",
      });
      return s.replaceAll(/\s+/g, "");
    });
    this.watch(
      "fps",
      () => (this.fps ? String(Math.round(this.fps)) : null),
      (v) => Number(v) < 50,
    );
    this.watch(
      "p95",
      () => (this.p95 ? `${this.p95.toFixed(1)}ms` : null),
      (v) => parseFloat(v) > 20,
    );
    this.watch("mem", () => {
      const m = perfWithMemory();
      return m ? `${Math.round(m.usedJSHeapSize / 1048576)}MB` : null;
    });
    this.watch(
      "lcp",
      () => (this.lcp === null ? null : `${(this.lcp / 1000).toFixed(1)}s`),
      (v) => parseFloat(v) > 2.5,
    );
    this.watch("vp", () => `${innerWidth}×${innerHeight}@${(devicePixelRatio || 1).toFixed(1)}`);
    this.watch("gl", () => document.documentElement.dataset.gl ?? null);

    for (const c of early) {
      this.chips.push(c);
      el.append(c.el);
      this.paintChip(c);
    }

    try {
      this.lcpObserver = new PerformanceObserver((l) => {
        const last = l.getEntries().at(-1);
        if (last) this.lcp = last.startTime;
      });
      this.lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}

    if (shown) this.startSampling();
    this.timer = window.setInterval(() => this.paint(), 250);
    this.paint();

    if (!this.bound) {
      this.bound = true;
      document.addEventListener("keydown", (e) => {
        if (
          !e.shiftKey ||
          (e.key !== "H" && e.key !== "h") ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          isTypingTarget(e.target)
        )
          return;
        this.toggle();
      });
      document.addEventListener("astro:page-load", () => {
        if (this.el && !this.el.isConnected) document.body.append(this.el);
      });
    }
  }

  watch(label: string, read: Reader, warn?: (value: string) => boolean): () => void {
    const el = document.createElement("span");
    el.className = "odyn-hud__chip";
    const lab = document.createElement("span");
    lab.textContent = label;
    const val = document.createElement("span");
    val.className = "odyn-hud__val";
    el.append(lab, val);
    const chip: Chip = {
      label,
      el,
      val,
      read: () => {
        const v = read();
        if (v !== null && warn) el.toggleAttribute("data-warn", warn(v));
        return v;
      },
    };
    this.chips.push(chip);
    this.el?.append(el);
    this.paintChip(chip);
    return () => {
      this.chips = this.chips.filter((c) => c !== chip);
      el.remove();
    };
  }

  setVisible(show: boolean) {
    this.allowed = show;
    if (!this.el) return;
    let pref = true;
    try {
      pref = localStorage.getItem("odyn:hud") !== "off";
    } catch {}
    const visible = this.allowed && pref;
    this.el.hidden = !visible;
    if (visible) {
      this.startSampling();
      this.paint();
    } else {
      this.stopSampling();
    }
  }

  toggle(show = this.el?.hidden ?? false) {
    if (!this.el) return;
    try {
      localStorage.setItem("odyn:hud", show ? "on" : "off");
    } catch {}
    const visible = this.allowed && show;
    this.el.hidden = !visible;
    if (visible) {
      this.startSampling();
      this.paint();
    } else {
      this.stopSampling();
    }
  }

  private paintChip(c: Chip) {
    if (this.only && !this.only.has(c.label)) {
      c.el.hidden = true;
      return;
    }
    let v: string | null;
    try {
      v = c.read();
    } catch (err) {
      console.error(`[devkit:hud:${c.label}]`, err);
      v = null;
    }
    c.el.hidden = v === null;
    if (v !== null && c.val.textContent !== v) c.val.textContent = v;
  }

  private paint() {
    if (!this.el || this.el.hidden) return;
    for (const c of this.chips) this.paintChip(c);
  }

  destroy() {
    this.lcpObserver?.disconnect();
    this.lcpObserver = null;
    this.stopSampling();
    clearInterval(this.timer);
    this.el?.remove();
    this.el = null;
    this.chips = [];
  }
}

export const Hud = new _Hud();
