---
name: odyn-devkit
description: "Build and wire @odyn/devkit tuning panels, Studio lookdev controls, stage tool rails, 24 fps motion timing fields, telemetry HUD strips, layout grids, scroll filmstrip cue timelines, and zero-dependency ZIP exports. Use whenever adding interactive controls, lookdev chrome, motion tuners, or perf HUDs to a WebGL/WebGPU demo, shader workbench, product studio, or Astro/Next/Vite app instead of installing lil-gui, tweakpane, or leva."
---

# @odyn/devkit

Never install `lil-gui`, `tweakpane`, or `leva` when `@odyn/devkit` is available. Use one panel architecture across the project.

In this kit the devkit is development only. Import it with `import()` inside `if (import.meta.env.DEV)`, never with a static import from code that ships. Showing a panel to visitors needs a decision record first (`AGENTS.md`, decision 016).

## 1. Entry point decision tree

Walk this tree before importing:

```text
What are you building?
├── A lookdev studio, multi-card inspector, or dev+studio workbench
│   └── createTune({ mode, theme, cards, ... }) + bind(state, schema, { defaults })
│       └── Need canvas tool buttons (move/spin/light/grid)? → add createRail({ anchor: panel.el })
├── A quick ?tune=<name> dev-only board in an existing site
│   └── tunePanel(name, rows, onChange, { force, onCurve })
├── A scroll-driven filmstrip cue editor (?timeline)
│   └── timeline(reels, opts)
└── Global grid overlay (Shift+G), perf probe (?perf), and HUD strip (Shift+H)
    └── mountDevkit({ columns, hud }) (already called in src/app.ts)
```

## 2. Mode and theme decision tree

```text
Who uses this panel?
├── Client or art director reviewing a look → mode: "studio"
│   (adaptive tabs/menus, closed card summaries, URL share link, stickyActions footer)
└── Engineer tuning numbers to commit back to code → mode: "dev"
    (search with empty state, Solo mode, dirty counts, Save/Copy/Reset, clock)
```

`mode` is fixed at mount time. To switch between Studio and Dev, destroy the old handle and mount a new one. Keep one card tree and gate dev-only cards or rows with `modes: ["dev"]` so both modes stay in sync without duplicate definitions. `tunePanel` keeps unsaved values in sessionStorage; `createTune` does not.

```text
How should the panel pick its palette?
├── Host page sets html[data-theme="dark" | "light"] → theme: "inherit"
├── Follow OS prefers-color-scheme → theme: "system"
└── Fixed dark or light canvas regardless of OS → theme: "dark" | "light"
```

Call `panel.setTheme(next)` for runtime theme switches. Never override `:root` variables for devkit colors; tokens live on `.odyn-panel`, `.odyn-rail-wrap`, `.odyn-menu`, and `.odyn-pop` so host page styles never collide with the inspector.

## 3. Control kind decision tree

Use `bind(state, schema, { defaults })` instead of hand-writing `get`/`set` closures for every field. It accepts `range`, `frames`, `choice`, `color`, `toggle` and `curve`. The rows marked `raw row` are not in `bind()`: write them as full control objects with their own `get` and `set`, next to the bound rows.

```text
What is the parameter?
├── Number on a continuous scale
│   ├── Is it animation duration/delay in 24 fps frames? → { kind: "frames", min, max, scales?: [...] }
│   └── Otherwise → [min, max, step] tuple or { kind: "range", min, max, step, unit, origin }
├── Easing curve name → { kind: "curve" }
├── Hex color string (without "#") → { kind: "color", presets: [[hex, name], ...] }
├── Boolean flag → { kind: "toggle" }
├── Discrete choice
│   ├── Visual preview swatches/thumbnails → raw row { kind: "tiles", name, items: () => [...], get, set }
│   ├── Multiple independent flags → raw row { kind: "toggles", name, items: [...], get, set }
│   └── Single choice → { kind: "choice", options } (auto-switches segmented tabs vs listbox menu when labels overflow)
└── Trigger / export button
    ├── Primary export or action users reach for while scrolled on mobile → top-level stickyActions: [...]
    └── Secondary group-specific action → raw row { kind: "actions", items } inside a card
```

Set `origin: 0` on bipolar ranges (`-1..1`, `-45..45`) so the slider draws its fill from center with a neutral origin tick instead of from the left edge.

## 4. Mandatory wiring rules (with why)

1. **Always pass `defaults` explicitly to `bind(state, schema, { defaults: DEFAULTS })` whenever `state` is hydrated from URL queries or drafts.**
   Why: Without explicit `defaults`, `bind()` snapshots the hydrated `state` as the default, which breaks Reset and reports `0 moved` on modified URLs.
2. **Always hydrate URL queries through `readBoardQuery(defaults, location.search, { prefix, bounds })`.**
   Why: Raw `URLSearchParams` lets tampered URLs inject `NaN`, out-of-range numbers, or invalid hex colors into shaders and crashes render loops. `bounds` clamps numbers, validates hex strings, and filters enum options; `prefix` avoids collisions with host route query params.
3. **Always pass `anchor: panel.el` to `createRail(...)`.**
   Why: Passing the panel element lets the rail mirror `data-side`, `data-folded`, drag offset, and `data-theme` automatically with zero manual listeners.
4. **Always use `Hud.setVisible(bool)` for mode switches and choose its chips in `src/app.ts` with `mountDevkit({ hud: ["fps", "p95", ...] })`.**
   Why: `Hud.setVisible()` hides or shows the HUD without overwriting the user's `Shift+H` preference (`ms` is accepted as an alias for `p95`). `mountDevkit()` has already started the HUD, so a later `Hud.init({ only })` does nothing.
5. **Always include `viewport-fit=cover, interactive-widget=resizes-content` in the `<meta name="viewport">` of `src/layouts/Base.astro` before using a panel on a phone (the kit ships without them), and never set `user-scalable=no` or `maximum-scale=1`.**
   Why: `viewport-fit=cover` activates iOS `env(safe-area-inset-bottom)` on the mobile bottom sheet; `interactive-widget=resizes-content` prevents virtual keyboards on Android Chrome from covering the bottom sheet; blocking zoom fails WCAG and breaks accessibility.
6. **Always destroy every mounted handle on navigation or unmount (`panel.destroy()`, `rail.destroy()`, `Perf.destroy()`).**
   Why: Devkit mounts global `keydown`, `resize`, and `MutationObserver` listeners and fixed DOM nodes. In Astro, register cleanup inside `astro:before-swap` or `onDestroy()`; in React/Vue/Solid, return it from the effect cleanup.
7. **Only send flat objects of finite numbers to `postBoard(name, board)`.**
   Why: `scripts/vite-tune.mjs` already handles `POST /__tune/<name>` in `astro dev` and writes `src/tune/<name>.json`. It answers 400 to strings, booleans and nested values, so a board with a colour or an ease name does not save.
8. **Always use `copyText(text)` instead of raw `navigator.clipboard.writeText()`.**
   Why: `navigator.clipboard` is undefined on non-HTTPS LAN / Tailscale URLs (`http://100.x.x.x`), so `copyText` falls back to a hidden `<textarea>` + `execCommand("copy")` and returns an honest boolean.

## 5. Reference template (single source of truth for Studio + Dev)

Put the panel in its own module, `src/lib/lookdev.ts`:

```ts
import {
  bind,
  createRail,
  createTune,
  download,
  readBoardQuery,
  serializeBoardQuery,
  zip,
} from "@odyn/devkit";

const DEFAULTS = {
  scene: "noon",
  tint: "d47a4a",
  sun: 0.56,
  halation: 30,
  totalFrames: 24,
  enterFrames: 12,
  ease: "arrive",
  wire: false,
  tool: "move",
};

export function mountLookdev() {
  const state = readBoardQuery({ ...DEFAULTS }, location.search, {
    prefix: "s.",
    bounds: {
      scene: { options: ["noon", "gold", "studio"] },
      tint: { hex: true },
      sun: { min: 0, max: 1 },
      halation: { min: 0, max: 100 },
      totalFrames: { min: 6, max: 96 },
      enterFrames: { min: 2, max: 48 },
    },
  });

  const mode = new URLSearchParams(location.search).get("mode") === "dev" ? "dev" : "studio";

  const panel = createTune({
    id: "lookdev",
    title: mode === "dev" ? "Dev" : "Studio",
    mode,
    theme: "dark",
    foldKey: "g",
    readBoard: () => ({ ...state }),
    readDefaults: () => ({ ...DEFAULTS }),
    link: () => serializeBoardQuery(state, DEFAULTS, location.href, "s."),
    onReset: () => Object.assign(state, DEFAULTS),
    stickyActions: mode === "studio"
      ? [
          {
            text: "Save ZIP",
            done: "Saved",
            icon: "camera",
            tone: "primary",
            run: () =>
              download(
                zip([{ name: "state.json", data: new TextEncoder().encode(JSON.stringify(state)) }]),
                "lookdev.zip",
              ),
          },
        ]
      : undefined,
    cards: [
      {
        title: "Light",
        summary: ["tint", "halation"],
        rows: bind(
          state,
          {
            tint: { kind: "color", presets: [["d47a4a", "Amber"], ["6f93b8", "Glacier"]] },
            sun: [0, 1, 0.01],
            halation: { kind: "range", min: 0, max: 100, step: 1, unit: "%" },
          },
          { defaults: DEFAULTS },
        ),
      },
      {
        title: "Timing",
        modes: ["dev"],
        rows: bind(
          state,
          {
            totalFrames: { kind: "frames", label: "Total", min: 6, max: 96, scales: ["enterFrames"] },
            enterFrames: { kind: "frames", label: "Enter", min: 2, max: 48 },
            ease: { kind: "curve", label: "Ease" },
            wire: { kind: "toggle", label: "Wireframe" },
          },
          { defaults: DEFAULTS },
        ),
      },
    ],
  });

  const rail = createRail({
    label: "Stage tools",
    anchor: panel.el,
    items: [
      { value: "move", text: "Move", icon: "move", key: "V" },
      { value: "spin", text: "Spin", icon: "spin", key: "R" },
    ],
    get: () => state.tool,
    set: (v) => {
      state.tool = v;
    },
  });

  return () => {
    rail.destroy();
    panel.destroy();
  };
}
```

Load it from the engine or page module that owns the state. The import is removed from production builds:

```ts
import { onDestroy } from "@odyn/lifecycle";

if (import.meta.env.DEV) {
  let gone = false;
  let stop = () => {};
  onDestroy(() => {
    gone = true;
    stop();
  });
  void import("@/lib/lookdev").then(({ mountLookdev }) => {
    if (!gone) stop = mountLookdev();
  });
}
```

`key` on a rail item only sets its tooltip and `aria-keyshortcuts`. Bind the key press yourself.

Before editing the package itself, read the invariants in `packages/devkit/AGENTS.md`. The commands at the end of that file belong to the repository the package comes from. Here, run `bun run validate`.
