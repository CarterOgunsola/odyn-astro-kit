import { isTypingTarget } from "./controls/context";

class _DevGrid {
  private el: HTMLElement | null = null;
  private track: HTMLElement | null = null;
  private power: HTMLElement | null = null;
  private rhythm: HTMLElement | null = null;
  private mode = 0;
  private columns = 12;
  private bound = false;

  init(opts: { columns?: number } = {}) {
    const fromCss = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--columns"), 10);
    this.columns = opts.columns ?? (Number.isFinite(fromCss) && fromCss > 0 ? fromCss : 12);
    if (this.bound) return;
    this.bound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.mode) return this.set(0);
      if (!e.shiftKey || (e.key !== "G" && e.key !== "g")) return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      this.set((this.mode + 1) % 4);
    });
    document.addEventListener("astro:page-load", () => {
      if (this.mode && this.el && !this.el.isConnected) document.body.append(this.el);
    });
  }

  private build(): HTMLElement {
    const el = document.createElement("div");
    el.setAttribute("data-dev-grid", "");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;inset:0;z-index:2900;pointer-events:none;";
    const track = document.createElement("div");
    track.style.cssText =
      "position:absolute;inset:0;display:grid;" +
      "grid-template-columns:minmax(var(--margin,24px),1fr) min(100% - var(--margin,24px)*2,var(--container-max,1440px)) minmax(var(--margin,24px),1fr)";
    const cols = document.createElement("div");
    cols.style.cssText = `grid-column:2;display:grid;grid-template-columns:repeat(${this.columns},minmax(0,1fr));gap:var(--gutter,16px)`;
    for (let i = 0; i < this.columns; i++) {
      const col = document.createElement("div");
      col.style.background = "var(--ink,#ffffff)";
      cols.append(col);
    }
    track.append(cols);
    const power = document.createElement("div");
    power.style.cssText = "position:absolute;inset:0;display:none";
    const meas = document.createElement("div");
    meas.style.cssText =
      "position:absolute;inset-block:0;left:50%;translate:-50% 0;width:min(100% - var(--margin,24px)*2,var(--measure,68ch));border-inline:1px dashed var(--ink,#ffffff)";
    power.append(meas);
    for (const pct of [33.333, 66.667]) {
      const line = document.createElement("div");
      line.style.cssText = `position:absolute;left:0;right:0;top:${pct}%;border-top:1px dashed var(--ink,#ffffff)`;
      power.append(line);
    }
    const rhythm = document.createElement("div");
    rhythm.style.cssText =
      "position:absolute;inset:0;display:none;background:repeating-linear-gradient(to bottom,var(--ink,#ffffff) 0,var(--ink,#ffffff) 1px,transparent 1px,transparent calc(var(--fs-body,16px) * var(--lh-body,1.5)))";
    el.append(track, power, rhythm);
    this.track = track;
    this.power = power;
    this.rhythm = rhythm;
    return el;
  }

  private set(mode: number) {
    this.mode = mode;
    if (!mode) {
      this.el?.remove();
      return;
    }
    if (!this.el) this.el = this.build();
    if (!this.el.isConnected) document.body.append(this.el);
    this.track!.style.display = mode === 3 ? "none" : "grid";
    this.power!.style.display = mode === 2 ? "block" : "none";
    this.rhythm!.style.display = mode === 3 ? "block" : "none";
    this.el.style.opacity = mode === 1 ? "0.05" : mode === 2 ? "0.11" : "0.09";
  }
}

export const DevGrid = new _DevGrid();
