import gsap from "gsap";
import { onDestroy } from "@odyn/lifecycle";
import { Conductor, type RevealDetail } from "@odyn/conductor";
import { LineSplit } from "./split";

export { LineSplit };

export type RevealTiming = {
  duration: number;
  ease: string;
  fade: number;
  lift: number;
  line: number;
  item: number;
  cap: number;
  beat: number;
  anchor: number;
  fast: number;
  hurry: number;
  hideDuration: number;
  hideEase: string;
};

const timing: RevealTiming = {
  duration: 1.3,
  ease: "expo.out",
  fade: 1.0,
  lift: 16,
  line: 0.06,
  item: 0.04,
  cap: 5,
  beat: 0.1,
  anchor: 0.5,
  fast: 30,
  hurry: 3,
  hideDuration: 0.6,
  hideEase: "power2.in",
};

export function configureReveal(t: Partial<RevealTiming>) {
  Object.assign(timing, t);
}

export type RevealPlace = "before" | "on" | "after";
type Kind = "y" | "s" | "o" | "x" | "c";
type Item = {
  el: HTMLElement;
  kind: Kind;
  stepsBelow: number;
  stepsAbove: number;
  split: LineSplit | null;
  targets: HTMLElement[];
  played: boolean;
  place: RevealPlace;
};

const RX = /^z-(y|s|o|x|c)(?:-(\d+))?(?:-(\d+))?$/;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const spread = (n: number, step: number) => (n > 1 ? Math.min(step, (step * timing.cap) / (n - 1)) : 0);

function prepare(el: HTMLElement): Item | null {
  let m: RegExpMatchArray | null = null;
  for (const c of el.classList) if ((m = c.match(RX))) break;
  if (!m) return null;
  const kind = m[1] as Kind;
  const a = m[2] ? parseInt(m[2], 10) : 0;
  const item: Item = {
    el,
    kind,
    stepsBelow: a,
    stepsAbove: m[3] ? parseInt(m[3], 10) : a,
    split: null,
    targets: [el],
    played: false,
    place: "before",
  };
  if (kind === "o") gsap.set(el, { opacity: 0, y: timing.lift });
  else if (kind === "c") {
    item.targets = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
    gsap.set(item.targets, { opacity: 0, y: timing.lift });
  } else if (kind === "x") gsap.set(el, { scaleX: 0, transformOrigin: "0% 50%" });
  else if (kind === "s") {
    item.split = new LineSplit(el);
    item.targets = item.split.lines();
  } else {
    const inner = document.createElement("span");
    inner.className = "y";
    inner.innerHTML = el.innerHTML;
    el.innerHTML = "";
    el.classList.add("y_");
    el.append(inner);
    gsap.set(inner, { yPercent: 110 });
    item.targets = [inner];
  }
  return item;
}

function play(item: Item, above: boolean, base = 0, tl?: gsap.core.Timeline, speed = 1) {
  if (item.played) return;
  item.played = true;
  item.place = "on";
  const at = base + (above ? item.stepsAbove : item.stepsBelow) * timing.beat;
  const run = (targets: gsap.TweenTarget, from: gsap.TweenVars, to: gsap.TweenVars) => {
    if (speed === 0) gsap.set(targets, { ...to, duration: 0, stagger: 0 });
    else if (tl) tl.fromTo(targets, from, to, at);
    else gsap.fromTo(targets, from, { ...to, delay: at / speed }).timeScale(speed);
  };
  const { duration, ease } = timing;
  if (item.kind === "o" || item.kind === "c") {
    run(
      item.targets,
      { opacity: 0, y: timing.lift },
      {
        opacity: 1,
        y: 0,
        duration: timing.fade,
        ease,
        stagger: spread(item.targets.length, timing.item),
        clearProps: "opacity,transform",
      },
    );
    return;
  }
  if (item.kind === "x") {
    run(item.el, { scaleX: 0 }, { scaleX: 1, duration, ease, clearProps: "transform" });
    return;
  }
  item.split?.reveal();
  const targets = item.split ? item.split.lines() : item.targets;
  run(
    targets,
    { yPercent: 110, y: 0 },
    { yPercent: 0, duration, ease, stagger: spread(targets.length, timing.line), clearProps: "transform" },
  );
}

const killItem = (i: Item) => {
  gsap.killTweensOf(i.split ? i.split.lines() : i.targets);
  i.split?.destroy();
};

export type RevealOptions = {
  velocity?: () => number;
};

class _Reveal {
  private items = new Map<HTMLElement, Item>();

  init(root: ParentNode = document, opts: RevealOptions = {}) {
    this.items = new Map();
    if (reduced()) return;
    const items: Item[] = [];
    root.querySelectorAll<HTMLElement>('main [class*="z-"]').forEach((el) => {
      const item = prepare(el);
      if (item) {
        items.push(item);
        this.items.set(el, item);
      }
    });
    if (!items.length) return;

    const auto = items.filter((i) => i.el.dataset.reveal !== "manual");
    const above = auto.filter((i) => i.el.getBoundingClientRect().top < innerHeight);
    const below = auto.filter((i) => !above.includes(i));

    const playAbove = (e?: Event) => {
      const d = (e as CustomEvent<RevealDetail> | undefined)?.detail;
      const base = (d?.wipeDur ?? 0) * timing.anchor;
      above.forEach((i) => play(i, true, base, d?.tl));
    };
    if (Conductor.active) {
      document.addEventListener("conductor:reveal", playAbove, { once: true });
      onDestroy(() => document.removeEventListener("conductor:reveal", playAbove));
    } else {
      playAbove();
    }

    if (below.length) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            const item = below.find((i) => i.el === e.target);
            if (!item) return;
            if (e.isIntersecting) {
              const flick = Math.abs(opts.velocity?.() ?? 0) > timing.fast;
              play(item, false, 0, undefined, flick ? timing.hurry : 1);
              io.unobserve(e.target);
            } else if (e.boundingClientRect.bottom <= 0) {
              play(item, false, 0, undefined, 0);
              io.unobserve(e.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px" },
      );
      below.forEach((i) => io.observe(i.el));
      onDestroy(() => io.disconnect());
    }

    onDestroy(() => {
      items.forEach(killItem);
      this.items.clear();
    });
  }

  chrome(roots: (Element | null)[]) {
    if (reduced()) return;
    const items = roots
      .flatMap((r) => (r ? [...r.querySelectorAll<HTMLElement>('[class*="z-"]')] : []))
      .map(prepare)
      .filter((i): i is Item => i !== null);
    if (!items.length) return;
    const playAll = (d?: RevealDetail) =>
      items.forEach((i) =>
        play(i, true, (d?.wipeDur ?? 0) * timing.anchor, d?.tl, d && d.mode !== "boot" ? 0 : 1),
      );
    if (!Conductor.active) return playAll();
    document.addEventListener("conductor:reveal", (e) => playAll((e as CustomEvent<RevealDetail>).detail), {
      once: true,
    });
  }

  to(el: HTMLElement, place: RevealPlace) {
    const item = this.items.get(el);
    if (!item) {
      gsap.set(el, { opacity: place === "on" ? 1 : 0 });
      return;
    }
    if (item.place === place) return;
    const was = item.place;
    item.place = place;
    item.played = true;
    const on = place === "on";
    const hide = { duration: timing.hideDuration, ease: timing.hideEase };
    if (item.kind === "o" || item.kind === "c") {
      gsap.to(item.targets, {
        opacity: on ? 1 : 0,
        y: on ? 0 : place === "after" ? -timing.lift : timing.lift,
        ...(on ? { duration: timing.fade, ease: timing.ease } : hide),
        stagger: spread(item.targets.length, timing.item),
        overwrite: true,
      });
      return;
    }
    if (item.kind === "x") {
      gsap.set(item.el, { transformOrigin: place === "after" ? "100% 50%" : "0% 50%" });
      gsap.to(item.el, {
        scaleX: on ? 1 : 0,
        ...(on ? { duration: timing.duration, ease: timing.ease } : hide),
        overwrite: true,
      });
      return;
    }
    if (on) item.split?.reveal();
    else item.split?.conceal();
    const targets = item.split ? item.split.lines() : item.targets;
    const stagger = spread(targets.length, timing.line);
    if (!on && was !== "on") {
      gsap.set(targets, { yPercent: place === "after" ? -110 : 110, y: 0, overwrite: true });
      return;
    }
    targets.forEach((t) => {
      if (!(t as { _gsap?: unknown })._gsap) gsap.set(t, { yPercent: was === "on" ? 0 : 110, y: 0 });
    });
    gsap.to(targets, {
      yPercent: on ? 0 : place === "after" ? -110 : 110,
      ...(on ? { duration: timing.duration, ease: timing.ease } : hide),
      stagger: on ? stagger : stagger / 2,
      overwrite: true,
      ...(on ? { clearProps: "transform" } : {}),
    });
  }
}

export function arrive(target: object, vars: gsap.TweenVars): () => void {
  const play = (d?: RevealDetail) => {
    const v = { duration: timing.duration, ease: timing.ease, ...vars };
    if (d?.tl) d.tl.to(target, v, (d.wipeDur ?? 0) * timing.anchor);
    else gsap.to(target, v);
  };
  if (!Conductor.active) {
    play();
    return () => gsap.killTweensOf(target);
  }
  const on = (e: Event) => play((e as CustomEvent<RevealDetail>).detail);
  document.addEventListener("conductor:reveal", on, { once: true });
  return () => {
    document.removeEventListener("conductor:reveal", on);
    gsap.killTweensOf(target);
  };
}

export const Reveal = new _Reveal();
