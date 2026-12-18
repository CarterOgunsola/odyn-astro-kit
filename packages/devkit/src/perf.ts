import { sample } from "./sampler";

const LONG_FRAME = 34;

class _Perf {
  private frames = 0;
  private worst = 0;
  private winT0 = 0;
  private observer: PerformanceObserver | null = null;
  private offSample: (() => void) | null = null;
  armed = false;

  init() {
    if (this.armed) return;
    if (new URLSearchParams(location.search).get("perf") === null) return;
    this.armed = true;
    (window as Window & { __perf?: _Perf }).__perf = this;
    try {
      this.observer = new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => console.log(`[perf] longtask ${Math.round(e.duration)}ms`)),
      );
      this.observer.observe({ entryTypes: ["longtask"] });
    } catch {}
    this.winT0 = performance.now();
    this.offSample = sample((dt, now) => {
      this.frames++;
      if (dt > this.worst) this.worst = dt;
      if (dt > LONG_FRAME) console.log(`[perf] long frame ${dt.toFixed(1)}ms`);
      if (now - this.winT0 > 2000) {
        const fps = (this.frames / (now - this.winT0)) * 1000;
        console.log(`[perf] ${fps.toFixed(0)}fps worst ${this.worst.toFixed(1)}ms`);
        this.frames = 0;
        this.worst = 0;
        this.winT0 = now;
      }
    });
    console.log("[perf] armed");
  }

  destroy() {
    this.observer?.disconnect();
    this.observer = null;
    this.offSample?.();
    this.offSample = null;
    this.armed = false;
  }
}

export const Perf = new _Perf();
