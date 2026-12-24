---
name: odyn-core
description: "Use the four Odyn runtime packages (@odyn/lifecycle, @odyn/conductor, @odyn/engines, @odyn/reveal) for Astro app boot, unified GSAP Frame ticks, batched resizes, page-transition choreography, lazy route engines, media decode holds, and markup-driven reveals. Use whenever adding or editing a page module, engine, page transition or entrance in this site."
---

# Odyn Core Runtime

Four zero-build TypeScript-source packages exported directly from `src/index.ts`.

## 1. Package routing decision tree

```text
What runtime job are you wiring?
├── App boot, per-page mount/cleanup, rAF loop, or resize handler → @odyn/lifecycle
│   (createApp, safe, onDestroy, runDestroy, Frame.add, onResize)
├── Page transition lifecycle (cover -> swap -> reveal), scroll lock, or transition holds → @odyn/conductor
│   (Conductor.init, Conductor.hold, Conductor.rehearse, wipeLeg)
├── Heavy per-route module (WebGL, Three.js, shader) or critical image decode gating → @odyn/engines
│   (createEngines, mediaHold, Preloader)
└── Scroll / entrance animations, text line splits, or conductor-synced reveals → @odyn/reveal
    (Reveal.init, Reveal.chrome, Reveal.to, configureReveal, arrive, LineSplit)
```

## 2. Reveal class decision tree (`@odyn/reveal`)

Place classes on elements inside `<main>` (or pass header/footer elements to `Reveal.chrome(roots)`):

```text
What is revealing?
├── Single-line heading or masked block rising out of overflow clip → z-y
├── Multi-line paragraph/headline that wraps responsively → z-s (uses LineSplit, resplits on font load)
├── Card, image, or UI block with fade + lift → z-o
├── Grid or list whose direct children should stagger in → z-c
└── Horizontal hairline / divider rule drawing left-to-right → z-x
```

Append `-<below>` or `-<below>-<above>` for beat offsets (e.g. `z-y-2` waits 2 beats wherever it sits; `z-o-0-3` plays immediately below the fold and waits 3 beats above it).

Add `data-reveal="manual"` whenever scroll progress or a state machine drives the element, then call `Reveal.to(el, "before" | "on" | "after")` instead of writing bespoke GSAP show/hide tweens.

## 3. Mandatory runtime rules (with why)

1. **Always register every per-page listener, observer, `Frame.add()` unsub, `onResize()` unsub, and GSAP tween inside `onDestroy()`.**
   Why: Astro View Transitions reuse the same `window` and `document` across navigations. Uncleaned handlers stack on every route change, leak memory, and double-fire callbacks.
2. **Always run per-frame animations on `Frame.add(fn, priority)` instead of standalone `requestAnimationFrame` loops.**
   Why: `Frame` runs on a single GSAP ticker with `lagSmoothing(0)` and clamps `dt <= 100 ms`, keeping scroll, WebGL, and DOM motion synchronized in priority order with no post-backgrounding jump.
3. **Always split resize work into `onResize({ read, write })`.**
   Why: `onResize` debounces 40 ms and executes every subscriber's `read()` before any `write()` inside one rAF, eliminating forced synchronous layout thrash.
4. **Always call `engines.bumpSwap()` inside `beforeSwap` and pass `hold: (p, cap) => Conductor.hold(p, cap)` to `createEngines`.**
   Why: `bumpSwap()` cancels stale async imports if the user clicks a second link mid-transition, and `Conductor.hold` keeps the transition cover up until heavy route chunks and `mediaHold(root)` images finish decoding. Keep the arrow function: `hold` reads `this`, so `hold: Conductor.hold` throws.
5. **Never skip `Conductor` sync when animating above-the-fold hero elements; use `arrive(target, vars)` or `Reveal.init()`.**
   Why: Above-the-fold animations that start before `conductor:reveal` finish behind the transition cover before the user ever sees them.
