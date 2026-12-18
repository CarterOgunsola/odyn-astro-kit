# `@odyn/devkit` Contributor & Agent Guide

Rules for editing or extending `packages/devkit` inside `odyn-kit`. If you are only consuming `@odyn/devkit` in an app, use `skills/odyn-devkit/SKILL.md` instead.

## Architecture map

- `src/index.ts`: public barrel + `mountDevkit()`
- `src/bind.ts`: config-inferred `bind(state, schema, { defaults })`
- `src/tune.ts`: `createTune()` panel shell, mobile bottom-sheet drag physics, search + empty state, theme observer, and backwards-compatible `tunePanel()` wrapper
- `src/styles.ts`: single injected `<style id="odyn-devkit-css">` sheet with `--odyn-*` scoped tokens
- `src/controls/slider.ts`: full-width fill-bar slider (`role="slider"`, origin tick, touch scroll-intent lock, inline value edit, GPU rubber-band)
- `src/controls/segmented.ts`: sliding-pill segmented radio group + multi-toggle group
- `src/controls/select.ts`: full-width select row + keyboard typeahead listbox popup
- `src/controls/color.ts`: full-width color row + swatch/hex/wheel dialog popover
- `src/controls/toggle.ts`: full-width clickable switch row
- `src/controls/folder.ts`: `grid-template-rows` accordion with `inert` collapsed body
- `src/controls/context.ts`: shared builder context + `copyText()` LAN-safe clipboard helper
- `src/rail.ts`: panel-anchored floating stage tool rail
- `src/hud.ts`: perf HUD (`fps`, `p95` with `ms` alias, `vp`, `lcp`, `mem`, `gl`)
- `src/sampler.ts`: shared rAF sampler (pauses on `document.hidden`, clamps `dt <= 100 ms`)
- `src/perf.ts`: `?perf` longtask/frame probe with `Perf.destroy()`
- `src/timeline.ts`: 24 fps scroll-reel cue timeline
- `src/save.ts`: zero-dep PKZIP (`zip()`) + `download()`
- `src/shape.ts`: `readBoardQuery` (`prefix`, `bounds`), `serializeBoardQuery`, `tuneDraft`, `drafts`, `postBoard`
- `src/icons.ts`: inlined licensed Central Icons SVGs (24x24, `fill="currentColor"` or `stroke="currentColor"`)

## Non-negotiable invariants (with why)

1. **Zero code comments anywhere in `.ts`, `.js`, `.mjs`, or `.css`.**
   Why: `pnpm check:comments` fails the build on any `//` or `/* */` comment. Express intent through names and structure.
2. **Never break mobile touch scrolling on sliders.**
   Keep `touch-action: pan-y` on `.odyn-slider` at rest, lock horizontal intent (`|dx| > |dy|` and `> 6px`) before calling `setPointerCapture`, and never jump slider values on a raw touch tap.
   Why: Without horizontal intent locking, vertical scrolling inside the mobile bottom sheet accidentally scrubs slider values.
3. **Never trigger iOS Safari auto-zoom on touch inputs.**
   Keep `font-size: 16px` unscaled (no `transform: scale(...)`) on `.odyn-find`, `.odyn-board-select`, `.odyn-hexrow input[type="text"]`, and `.odyn-slider-input` under `@media (hover: none), (pointer: coarse)`, and gate programmatic `.focus()` on popovers to `matchMedia("(pointer: fine)")`.
   Why: WebKit checks rendered visual font size after transforms; anything under 16 px zooms the viewport and breaks the bottom sheet framing.
4. **Keep mobile bottom-sheet open, close, and drag strictly GPU-only (`transform: translateY`).**
   Never combine `translateY` drag with `grid-template-rows` collapse or `opacity` swaps on mobile (`<= 560px`). Keep the `margin-bottom: -32px` + `padding-bottom: calc(env(safe-area-inset-bottom) + 32px)` skirt.
   Why: Mixing layout-driven collapse with drag triggers `ResizeObserver` churn and flashes child rows; the negative-margin skirt hides the bottom edge during upward rubber-band overscroll.
5. **Never animate layout properties (`width`, `height`, `top`, `left`) during continuous gestures.**
   Use `transform` (`translateX`, `translateY`, `scale`) and `opacity` only.
   Why: Animating layout properties at 60–120 fps drops frames on mid-range phones.
6. **Never rewrite button `innerHTML` inside `watch()` ticks.**
   Diff state and toggle stable child elements or attributes.
   Why: Replacing `innerHTML` at 60 fps causes icon flicker, loses focus, and breaks hover/active states.
7. **Always scope CSS custom properties to `.odyn-*` and derive alphas with `color-mix(in oklab, var(--odyn-ink) N%, transparent)`.**
   Never write tokens to `:root` and never hardcode `rgba(255,255,255,...)` for ink/surfaces.
   Why: Scoped `color-mix` tokens keep `dark`, `light`, `system`, and `inherit` themes consistent without leaking into host sites.
8. **Always suppress transitions during theme switches using `.odyn-no-trans` for two rAFs.**
   Why: Without suppression, switching themes ripples mismatched transition durations across sliders, cards, and borders.
9. **Always provide a visible `:focus-visible` or `:focus-within` replacement whenever `outline: none` is set.**
   Why: Removing native focus outlines without a ring breaks keyboard navigation (WCAG 2.4.7).
10. **Always honor `prefers-reduced-motion: reduce`.**
    Every new animated selector in `styles.ts` must appear in the `@media (prefers-reduced-motion: reduce)` rule, and any JS-driven continuous motion must check `matchMedia("(prefers-reduced-motion: reduce)").matches`.

## Required verification after every edit

Run all three before committing:

```powershell
pnpm check
npx vite build
node scripts/capture-workbench.mjs
```

If you changed public APIs, defaults, or host requirements, update `skills/odyn-devkit/SKILL.md` in the same commit and sync it to `~/.claude/skills/odyn-devkit` and `~/.agents/skills/odyn-devkit`, then verify `pnpm fleet:skills` reports `synced`.
