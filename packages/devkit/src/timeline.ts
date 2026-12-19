import { clamp, copyText, isTypingTarget } from "./controls/context";
import { sample } from "./sampler";
import { drafts, postBoard } from "./shape";

export type TimelineSegment =
  | {
      type: "move";
      from: number;
      to: number;
      start: number;
      end: number;
      factor?: number;
    }
  | { type: "hold"; frame: number; start: number; end: number };
export type TimelineCue = {
  name: string;
  in: number;
  out: number | null;
  scrub: boolean;
};
export type TimelineReel = {
  key: string;
  name: string;
  count: number;
  board: string;
  pos: () => number;
  frame: () => number;
  hold: () => boolean;
  epoch: () => number;
  segments: () => TimelineSegment[];
  place: (frame: number) => number;
  at: (u: number) => { frame: number; hold: boolean };
  scrub: (u: number) => void;
  thumb: (i: number) => string;
  decls: { name: string; scrub: boolean }[];
  cues: () => TimelineCue[];
  flat: () => Record<string, number>;
  baked: () => Record<string, number>;
  setCues: (flat: Record<string, number>) => void;
  inView: () => boolean;
};
export type TimelineOpts = {
  snap?: number;
  force?: boolean;
  onSave?: (board: string, flat: Record<string, number>) => Promise<void> | void;
};

const STYLE_ID = "odyn-timeline-style";
const THUMB_H = 40;
const TICK = 12;
const CSS = `
:root{--devkit-dock:0px}
.tl{position:fixed;inset-inline:0;inset-block-end:0;z-index:2950;display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom);background:var(--odyn-surface,var(--surface,#141414));box-shadow:0 0 0 1px var(--odyn-line,var(--line,rgba(255,255,255,.11))),var(--odyn-shadow,0 16px 40px rgba(0,0,0,.45));color:var(--odyn-ink,var(--ink,#f2f2f2));font:400 12px/1.3 var(--odyn-sans,system-ui);--odyn-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;--ease-out:cubic-bezier(.23,1,.32,1);--gutter:124px}
.tl__head{display:flex;align-items:center;gap:6px;min-height:36px;padding:4px 10px 4px 14px;border-bottom:1px solid var(--odyn-line,var(--line,rgba(255,255,255,.11)));overflow-x:auto}
.tl__title{text-transform:uppercase;white-space:nowrap;font-size:11px}
.tl__tabs{display:flex;gap:4px;margin-inline-start:6px}
.tl__tab,.tl__btn{position:relative;border:0;background:var(--odyn-fill,rgba(255,255,255,.06));color:var(--odyn-ink-muted,rgba(255,255,255,.64));border-radius:6px;padding:0 9px;height:24px;font:500 11.5px/1 var(--odyn-sans,system-ui);cursor:pointer;white-space:nowrap;transition:transform 150ms var(--ease-out),background-color 150ms ease,color 150ms ease;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.tl__tab:active,.tl__btn:active{transform:scale(.97)}
.tl__btn:disabled{opacity:.42;cursor:default;pointer-events:none}
.tl__tab:focus-visible,.tl__btn:focus-visible,.tl__shift input:focus-visible,.tl__mute:focus-visible{outline:1.5px solid var(--odyn-ink,#f3f3f3);outline-offset:-1.5px}
.tl__tab[aria-pressed="true"]{background:var(--odyn-fill-strong,rgba(255,255,255,.14));color:var(--odyn-ink,#f2f2f2)}
.tl__btn{color:var(--odyn-ink,#f2f2f2)}
.tl__save{background:var(--odyn-ink,#f2f2f2);color:var(--odyn-paper,#0e0e0e);min-width:50px}
.tl__copy{min-width:56px}
.tl__moved{font:400 11px/1 var(--odyn-mono);font-variant-numeric:tabular-nums;color:var(--odyn-ink-muted,#8e8e8e);white-space:nowrap}
.tl__moved:empty{display:none}
.tl__tools{display:flex;align-items:center;gap:6px;margin-inline-start:auto}
.tl__shift{display:none;align-items:center;gap:6px;color:var(--odyn-ink-muted,#8e8e8e)}
.tl__shift[data-open]{display:flex}
.tl__shift input{width:52px;height:26px;border:1px solid transparent;background:var(--odyn-fill,rgba(255,255,255,.06));color:var(--odyn-ink,#f2f2f2);border-radius:6px;padding:0 6px;font:400 11px/1 var(--odyn-mono);outline:none}
.tl__read{font:400 11px/1 var(--odyn-mono);font-variant-numeric:tabular-nums;color:var(--odyn-ink,#f2f2f2);white-space:nowrap;min-width:17ch;text-align:right}
.tl__read[data-hold]{color:var(--odyn-spot,#e06d53)}
.tl__body{display:grid;grid-template-columns:var(--gutter) minmax(0,1fr);padding:6px 14px 10px 0}
.tl[data-folded] .tl__body{display:none}
.tl__labels{display:flex;flex-direction:column}
.tl__label{display:flex;align-items:center;gap:4px;height:22px;padding-inline:14px 8px;color:var(--odyn-ink-muted,#8e8e8e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tl__label-name{overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
.tl__mute{position:relative;display:none;border:0;background:transparent;color:var(--odyn-ink-muted,#8e8e8e);border-radius:4px;width:16px;height:16px;padding:0;font:600 9px/1 var(--odyn-mono);cursor:pointer;transition:background-color 120ms ease,color 120ms ease;flex:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.tl__label:focus-within .tl__mute,.tl__label[data-selected] .tl__mute,.tl__mute[aria-pressed="true"]{display:inline-flex;align-items:center;justify-content:center}
@media (hover:hover) and (pointer:fine){.tl__label:hover .tl__mute{display:inline-flex;align-items:center;justify-content:center}}
.tl__mute[aria-pressed="true"]{background:var(--odyn-fill-strong,rgba(255,255,255,.14));color:var(--odyn-spot,#e06d53)}
.tl[data-folded] .tl__tool-open,.tl[data-folded] .tl__tabs{display:none}
.tl__label[data-muted] .tl__label-name{opacity:.42;text-decoration:line-through}
.tl__label[data-ruler]{height:18px;font-size:10px;text-transform:uppercase;letter-spacing:.02em}
.tl__label[data-film]{height:${THUMB_H}px}
.tl__label[data-scrub]::after{content:"scrub";margin-inline-start:4px;font-size:10px;opacity:.65}
.tl__label[data-orphan]{opacity:.5}
.tl__label[data-selected]{color:var(--odyn-ink,#f2f2f2)}
.tl__lane{position:relative;overflow:hidden;cursor:crosshair;touch-action:none}
.tl__track{position:relative;will-change:transform}
.tl__peek{position:absolute;bottom:calc(100% + 8px);height:120px;aspect-ratio:16/9;border-radius:6px;background:var(--odyn-fill,rgba(255,255,255,.06));box-shadow:0 0 0 1px var(--odyn-line,rgba(255,255,255,.11)),var(--odyn-shadow,0 16px 40px rgba(0,0,0,.45));overflow:hidden;pointer-events:none;transform:translateX(-50%)}
.tl__peek[hidden]{display:none}
.tl__peek img{display:block;width:100%;height:100%;object-fit:cover}
.tl__peek span{position:absolute;left:6px;bottom:4px;font:400 10px/1 var(--odyn-mono);color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.tl__ruler{position:relative;height:18px;border-bottom:1px solid var(--odyn-line,rgba(255,255,255,.11))}
.tl__tick{position:absolute;bottom:0;width:1px;height:4px;background:var(--odyn-ink-muted,#8e8e8e);opacity:.5}
.tl__tick[data-major]{height:8px;opacity:.9}
.tl__num{position:absolute;bottom:9px;transform:translateX(-50%);font:400 9px/1 var(--odyn-mono);font-variant-numeric:tabular-nums;color:var(--odyn-ink-muted,#8e8e8e)}
.tl__film{display:block;width:100%;height:${THUMB_H}px;background:var(--odyn-fill,rgba(255,255,255,.06))}
.tl__hold{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(-45deg,transparent 0 3px,var(--odyn-fill-strong,rgba(255,255,255,.14)) 3px 4px);border-inline:1px solid var(--odyn-line,rgba(255,255,255,.11));pointer-events:none}
.tl__hold span{position:absolute;top:2px;left:4px;font:400 9px/1 var(--odyn-mono);color:var(--odyn-ink-muted,#8e8e8e);white-space:nowrap}
.tl__pace{position:absolute;top:0;bottom:0;background:var(--odyn-fill,rgba(255,255,255,.06));opacity:.35;border-inline:1px dashed var(--odyn-line,rgba(255,255,255,.11));pointer-events:none}
.tl__pace span{position:absolute;bottom:2px;left:4px;font:400 9px/1 var(--odyn-mono);color:var(--odyn-ink-muted,#8e8e8e);white-space:nowrap}
.tl__rows{position:relative}
.tl__row{position:relative;height:22px}
.tl__row+.tl__row{box-shadow:0 -1px 0 var(--odyn-line,rgba(255,255,255,.11))}
.tl__bar{position:absolute;top:4px;height:14px;border-radius:4px;background:var(--odyn-fill-strong,rgba(255,255,255,.14));box-shadow:inset 0 0 0 1px var(--odyn-line,rgba(255,255,255,.11));min-width:6px;cursor:grab;outline:none}
.tl__bar:active{cursor:grabbing}
.tl__bar:focus-visible,.tl__bar[data-selected]{box-shadow:inset 0 0 0 1.5px var(--odyn-spot,#e06d53)}
.tl__bar[data-stay]{background:linear-gradient(90deg,var(--odyn-fill-strong,rgba(255,255,255,.14)) 0,var(--odyn-fill-strong,rgba(255,255,255,.14)) 60%,transparent)}
.tl__bar[data-scrub]{background-image:repeating-linear-gradient(-45deg,transparent 0 4px,var(--odyn-fill,rgba(255,255,255,.06)) 4px 6px)}
.tl__bar[data-ghost]{background:none;border:1px dotted var(--odyn-ink-muted,#8e8e8e);box-shadow:none;width:8px;cursor:copy}
.tl__bar[data-orphan]{opacity:.4}
.tl__bar[data-muted]{opacity:.28}
.tl__bar[data-late]{box-shadow:inset 0 0 0 1px var(--odyn-spot,#e06d53)}
.tl__end{position:absolute;top:0;bottom:0;width:8px;cursor:ew-resize}
.tl__end[data-end="in"]{left:-2px}
.tl__end[data-end="out"]{right:-2px}
.tl__end::after{content:"";position:absolute;top:4px;bottom:4px;left:3px;width:1.5px;border-radius:1px;background:var(--odyn-ink,#f2f2f2);opacity:.35}
.tl__bar[data-selected] .tl__end::after{opacity:.9}
.tl__head-play{position:absolute;top:0;bottom:0;width:1px;background:var(--odyn-spot,#e06d53);pointer-events:none;will-change:transform}
.tl__head-play::before{content:"";position:absolute;top:0;left:-4px;border:4.5px solid transparent;border-top:6px solid var(--odyn-spot,#e06d53);border-bottom:0}
@media (max-width:560px){.tl{z-index:3050}}
@media (pointer:coarse){.tl__tab::before,.tl__btn::before{content:"";position:absolute;inset:-10px -4px}.tl__mute::before{content:"";position:absolute;inset:-14px}.tl__shift input{width:64px;height:34px;font-size:16px}}
@media (prefers-reduced-motion:reduce){.tl__tab,.tl__btn,.tl__mute{transition:none}.tl__tab:active,.tl__btn:active{transform:none}}
`;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement("style");
  el.id = STYLE_ID;
  el.textContent = CSS;
  document.head.append(el);
}

const div = (cls: string, attrs: Record<string, string> = {}) => {
  const d = document.createElement("div");
  d.className = cls;
  for (const [k, v] of Object.entries(attrs)) d.setAttribute(k, v);
  return d;
};
const button = (cls: string, text: string, tip: string, fn: () => void) => {
  const b = document.createElement("button");
  b.className = cls;
  b.type = "button";
  b.textContent = text;
  b.title = tip;
  b.onclick = (e) => {
    e.stopPropagation();
    fn();
  };
  return b;
};
const flashTimers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>();
const flash = (b: HTMLButtonElement, text: string, base: string) => {
  const prev = flashTimers.get(b);
  if (prev !== undefined) clearTimeout(prev);
  b.textContent = text;
  flashTimers.set(
    b,
    setTimeout(() => {
      flashTimers.delete(b);
      b.textContent = base;
    }, 900),
  );
};
const store = {
  get(k: string, fallback: string): string {
    try {
      return localStorage.getItem(k) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

type End = "in" | "out";
const keyOf = (name: string, end: End) => `${name}-${end}`;

export function timeline(reels: TimelineReel[], opts: TimelineOpts = {}): (() => void) | null {
  if (!opts.force && new URLSearchParams(location.search).get("timeline") === null) return null;
  if (!reels.length) return null;
  const snapWithin = opts.snap ?? 3;
  injectStyle();

  const el = div("tl", { "data-dev-timeline": "", "data-lenis-prevent": "" });
  const head = div("tl__head");
  const title = document.createElement("span");
  title.className = "tl__title";
  const tabs = div("tl__tabs");
  const movedEl = document.createElement("span");
  movedEl.className = "tl__moved";
  const tools = div("tl__tools");
  const read = document.createElement("span");
  read.className = "tl__read";
  head.append(title, tabs, movedEl, tools, read);
  const body = div("tl__body");
  const labels = div("tl__labels");
  const lane = div("tl__lane");
  const ruler = div("tl__ruler");
  const film = document.createElement("canvas");
  film.className = "tl__film";
  const rows = div("tl__rows");
  const holds = div("tl__holds");
  const playhead = div("tl__head-play");
  const track = div("tl__track");
  const peek = div("tl__peek", { hidden: "" });
  const peekImg = document.createElement("img");
  const peekNum = document.createElement("span");
  peek.append(peekImg, peekNum);
  track.append(ruler, film, rows, holds, playhead);
  lane.append(track);
  body.append(labels, lane);
  el.append(head, body, peek);

  let active: TimelineReel = reels.find((r) => r.inView()) ?? reels[0];
  let pinned: TimelineReel | null = null;
  let board: Record<string, number> = {};
  let baked: Record<string, number> = {};
  let epoch = -1;
  let laneW = 0;
  let zoom = 1;
  let slide = 0;
  let lastU = -1;
  let goal: number | null = null;
  let pendingU: number | null = null;
  let thumbs: HTMLImageElement[] = [];
  let selected: string | null = null;
  let touched: End | null = null;
  let undoStack: Record<string, number>[] = [];
  let redoStack: Record<string, number>[] = [];
  let clampedCue: string | null = null;
  const muted = new Set<string>();
  let solo: string | null = null;
  const isMuted = (name: string) => (solo === null ? muted.has(name) : solo !== name);
  const sameBoard = (a: Record<string, number>, b: Record<string, number>) => {
    const ak = Object.keys(a);
    const bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    for (const k of ak) if (a[k] !== b[k]) return false;
    return true;
  };
  const recordUndo = (before: Record<string, number>) => {
    if (sameBoard(before, board)) return;
    undoStack.push({ ...before });
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
  };
  const effectiveBoard = (): Record<string, number> => {
    if (!muted.size && solo === null) return { ...board };
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(board)) {
      const m = k.match(/^(.*)-(in|out)$/);
      if (m && isMuted(m[1])) continue;
      out[k] = v;
    }
    return out;
  };
  type Row = {
    name: string;
    label: HTMLElement;
    bar: HTMLElement;
    ends: HTMLElement[];
    muteBtn: HTMLButtonElement;
    soloBtn: HTMLButtonElement;
  };
  const rowEls = new Map<string, Row>();
  const short = (r: TimelineReel) => r.name.replace(/^[a-z]+-v\d+-/, "");
  const last = () => active.count - 1;
  const holdFrames = () => active.segments().flatMap((s) => (s.type === "hold" ? [s.frame] : []));
  const playFrame = () => clamp(Math.round(active.frame()), 0, last());
  const moved = () =>
    [...new Set([...Object.keys(board), ...Object.keys(baked)])].filter((k) => board[k] !== baked[k]);

  const tabEls = reels.map((r) => {
    const b = button("tl__tab", short(r), `${r.name} (${r.count} frames)`, () => {
      pinned = pinned === r ? null : r;
      if (pinned) show(pinned);
      paintTabs();
    });
    tabs.append(b);
    return b;
  });
  const paintTabs = () =>
    tabEls.forEach((b, i) => b.setAttribute("aria-pressed", String(pinned === reels[i])));

  let saving = false;
  const saveBtn = button("tl__btn tl__save", "Save", "", () => {
    if (saving) return;
    saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "…";
    const name = active.board;
    const out = { ...board };
    const persist = opts.onSave ? Promise.resolve(opts.onSave(name, out)) : postBoard(name, out);
    persist
      .then(() => {
        if (active.board === name) {
          baked = { ...out };
          drafts.clear(name);
          paintCues();
        }
        saveBtn.textContent = "Saved";
      })
      .catch(() => {
        saveBtn.textContent = "Failed";
      })
      .finally(() => {
        setTimeout(() => {
          saving = false;
          saveBtn.disabled = false;
          saveBtn.textContent = "Save";
        }, 900);
      });
  });
  const copyBtn = button("tl__btn tl__copy", "Copy", "Copy changed cues", async () => {
    const keys = moved();
    const out: Record<string, number> = {};
    for (const k of keys.length ? keys : Object.keys(board)) if (k in board) out[k] = board[k];
    const ok = await copyText(JSON.stringify(out, null, 2));
    flash(copyBtn, ok ? (keys.length ? `Copied ${keys.length}` : "Copied") : "Failed", "Copy");
  });
  const resetBtn = button("tl__btn", "Reset", "Reset cues to saved values", () => {
    const before = { ...board };
    board = { ...baked };
    recordUndo(before);
    drafts.clear(active.board);
    push(false);
  });
  const shiftBox = div("tl__shift tl__tool-open");
  const shiftFrom = document.createElement("input");
  shiftFrom.type = "number";
  shiftFrom.setAttribute("aria-label", "Shift from frame");
  const shiftBy = document.createElement("input");
  shiftBy.type = "number";
  shiftBy.setAttribute("aria-label", "Shift by frames");
  const shiftApply = button("tl__btn", "Apply", "Shift cues from frame", () => {
    const from = Number(shiftFrom.value);
    const by = Number(shiftBy.value);
    if (!Number.isFinite(from) || !Number.isFinite(by) || !by) return;
    const before = { ...board };
    for (const [k, v] of Object.entries(board))
      if (v >= from) board[k] = clamp(Math.round(v + by), 0, last());
    recordUndo(before);
    shiftBox.removeAttribute("data-open");
    shiftBtn.setAttribute("aria-expanded", "false");
    push(true);
  });
  shiftBox.append("from", shiftFrom, "by", shiftBy, shiftApply);
  const shiftBtn = button("tl__btn", "Shift", "Shift cues from a frame", () => {
    const open = shiftBox.hasAttribute("data-open");
    shiftBox.toggleAttribute("data-open", !open);
    shiftBtn.setAttribute("aria-expanded", String(!open));
    if (!open) {
      shiftFrom.value = String(playFrame());
      shiftBy.value = "";
      shiftBy.focus();
    }
  });
  shiftBtn.setAttribute("aria-expanded", "false");
  const clampToSelected = () => {
    if (clampedCue && (!selected || clampedCue === selected)) {
      clampedCue = null;
      zoom = 1;
      zoomBtn.textContent = "1x";
      clampBtn.setAttribute("aria-pressed", "false");
      lastU = -1;
      layout();
      pan(0);
      return;
    }
    if (!selected) return;
    const at = board[keyOf(selected, "in")];
    if (!Number.isFinite(at)) return;
    const outVal = board[keyOf(selected, "out")];
    const endFrame = Number.isFinite(outVal) && outVal > at ? outVal : last();
    const u0 = active.place(Math.max(0, at - 6));
    const u1 = active.place(Math.min(last(), endFrame + 6));
    const span = Math.max(0.08, u1 - u0);
    clampedCue = selected;
    zoom = clamp(Number((1 / span).toFixed(2)), 1.5, 10);
    zoomBtn.textContent = `${zoom}x`;
    clampBtn.setAttribute("aria-pressed", "true");
    lastU = -1;
    layout();
    pan(u0 * trackW());
  };
  const clampBtn = button("tl__btn", "Fit", "Zoom lane to selected cue (Shift+C)", clampToSelected);
  clampBtn.setAttribute("aria-pressed", "false");
  const zoomBtn = button("tl__btn", "1x", "toggle zoom", () => {
    clampedCue = null;
    clampBtn.setAttribute("aria-pressed", "false");
    zoom = zoom === 1 ? 3 : 1;
    zoomBtn.textContent = `${zoom}x`;
    lastU = -1;
    layout();
  });
  const foldBtn = button("tl__btn", "Fold", "Fold strip (Shift+T)", () =>
    setFolded(!el.hasAttribute("data-folded")),
  );
  foldBtn.setAttribute("aria-expanded", "true");
  for (const b of [shiftBtn, clampBtn, zoomBtn, copyBtn, resetBtn, saveBtn]) {
    b.classList.add("tl__tool-open");
  }
  tools.append(shiftBox, shiftBtn, clampBtn, zoomBtn, copyBtn, resetBtn, saveBtn, foldBtn);

  const trackW = () => laneW * zoom;
  const x = (frame: number) => active.place(frame) * trackW();
  const pan = (px: number) => {
    slide = zoom === 1 ? 0 : clamp(px, 0, trackW() - laneW);
    track.style.transform = `translateX(${(-slide).toFixed(2)}px)`;
  };
  const follow = (u: number) => {
    const px = u * trackW();
    const lo = slide + laneW / 3;
    const hi = slide + (laneW * 2) / 3;
    pan(px < lo || px > hi ? px - laneW / 2 : slide);
  };

  const paintRuler = () => {
    ruler.replaceChildren();
    const n = active.count;
    const narrowest = Math.min(
      ...active.segments().map((s) => (s.type === "move" ? (s.end - s.start) * trackW() : Infinity)),
    );
    let step = TICK;
    while (step * narrowest < 6 && step < n) step *= 2;
    const major = step * 5;
    for (let f = 0; f < n; f += step) {
      const t = div("tl__tick");
      const px = x(f);
      t.style.left = `${px.toFixed(1)}px`;
      if (f % major === 0) {
        t.setAttribute("data-major", "");
        const num = document.createElement("span");
        num.className = "tl__num";
        num.textContent = String(f);
        num.style.left = `${px.toFixed(1)}px`;
        if (f === 0) num.style.transform = "none";
        ruler.append(num);
      }
      ruler.append(t);
    }
    const end = div("tl__tick", { "data-major": "" });
    end.style.left = `${(x(n - 1) - 1).toFixed(1)}px`;
    ruler.append(end);
  };

  const paintHolds = () => {
    holds.replaceChildren();
    const segs = active.segments();
    let run: { start: number; end: number; factor: number } | null = null;
    const bands: { start: number; end: number; factor: number }[] = [];
    for (const s of segs) {
      if (s.type !== "move") continue;
      const f = s.factor ?? 1;
      if (run) {
        if (run.factor === f) {
          run.end = s.end;
          continue;
        }
        if (run.factor !== 1) bands.push(run);
      }
      run = { start: s.start, end: s.end, factor: f };
    }
    if (run && run.factor !== 1) bands.push(run);
    for (const b of bands) {
      const band = div("tl__pace");
      band.style.left = `${(b.start * trackW()).toFixed(1)}px`;
      band.style.width = `${((b.end - b.start) * trackW()).toFixed(1)}px`;
      const tag = document.createElement("span");
      tag.textContent = `${Number(b.factor.toFixed(2))}x`;
      band.append(tag);
      holds.append(band);
    }
    for (const s of segs) {
      if (s.type !== "hold") continue;
      const h = div("tl__hold");
      h.style.left = `${(s.start * trackW()).toFixed(1)}px`;
      h.style.width = `${((s.end - s.start) * trackW()).toFixed(1)}px`;
      const tag = document.createElement("span");
      tag.textContent = `hold ${s.frame}`;
      h.append(tag);
      holds.append(h);
    }
  };

  const paintFilm = () => {
    thumbs.forEach((i) => {
      i.src = "";
    });
    thumbs = [];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = trackW();
    film.width = Math.round(W * dpr);
    film.height = THUMB_H * dpr;
    const ctx = film.getContext("2d");
    if (!ctx || !W) return;
    ctx.scale(dpr, dpr);
    film.style.width = `${W}px`;
    track.style.width = `${W}px`;
    const tileW = Math.round((THUMB_H * 16) / 9);
    const at: number[] = [];
    for (let f = 0; f < active.count; f += 1) {
      if (!at.length || x(f) - x(at[at.length - 1]) >= tileW) at.push(f);
    }
    at.forEach((f, i) => {
      const img = new Image();
      img.decoding = "async";
      const left = x(f);
      const next = i + 1 < at.length ? x(at[i + 1]) : W;
      img.onload = () => {
        if (!thumbs.includes(img)) return;
        const w = Math.max(1, Math.min(tileW, next - left));
        const scale = THUMB_H / img.naturalHeight;
        const sw = Math.min(img.naturalWidth, w / scale);
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, 0, w, THUMB_H);
        ctx.clip();
        ctx.drawImage(img, 0, 0, sw, img.naturalHeight, left, 0, sw * scale, THUMB_H);
        ctx.restore();
      };
      img.src = active.thumb(f);
      thumbs.push(img);
    });
  };

  const push = (persist = true) => {
    if (persist) drafts.set(active.board, board);
    active.setCues(effectiveBoard());
    if (rowNames().join(",") === [...rowEls.keys()].join(",")) paintBars();
    else paintCues();
  };
  const toggleMute = (name: string) => {
    if (solo === name) solo = null;
    if (muted.has(name)) muted.delete(name);
    else muted.add(name);
    push(false);
  };
  const toggleSolo = (name: string) => {
    solo = solo === name ? null : name;
    push(false);
  };
  const undo = () => {
    const prev = undoStack.pop();
    if (!prev) return;
    redoStack.push({ ...board });
    board = prev;
    touched = null;
    push(true);
  };
  const redo = () => {
    const next = redoStack.pop();
    if (!next) return;
    undoStack.push({ ...board });
    board = next;
    touched = null;
    push(true);
  };
  const setEnd = (name: string, end: End, frame: number, persist = true) => {
    const f = clamp(Math.round(frame), 0, last());
    const inK = keyOf(name, "in");
    const outK = keyOf(name, "out");
    if (end === "in") {
      board[inK] = f;
      if (outK in board && board[outK] <= f) board[outK] = Math.min(f + 1, last());
    } else {
      board[outK] = Math.max(f, (board[inK] ?? 0) + 1);
    }
    touched = end;
    push(persist);
  };
  const snap = (frame: number, skip: boolean) => {
    let best = Math.round(frame);
    if (skip) return best;
    let dist = snapWithin;
    for (const h of holdFrames()) {
      const d = Math.abs(h - frame);
      if (d <= dist) {
        dist = d;
        best = h;
      }
    }
    return best;
  };
  const uAt = (e: PointerEvent) =>
    clamp((e.clientX - lane.getBoundingClientRect().left + slide) / Math.max(1, trackW()), 0, 1);
  const frameAtPointer = (e: PointerEvent) => active.at(uAt(e)).frame;
  const select = (name: string | null) => {
    selected = name;
    if (!name) touched = null;
    paintBars();
    if (name) rowEls.get(name)?.bar.focus({ preventScroll: true });
  };
  const drag = (
    target: HTMLElement,
    e: PointerEvent,
    move: (ev: PointerEvent) => void,
    onEnd?: () => void,
  ) => {
    target.setPointerCapture(e.pointerId);
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      onEnd?.();
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const orphanNames = () => {
    const names = new Set(active.decls.map((d) => d.name));
    return [
      ...new Set(
        Object.keys(board)
          .filter((k) => {
            const m = k.match(/^(.*)-(in|out)$/);
            return !m || !names.has(m[1]);
          })
          .map((k) => k.replace(/-(in|out)$/, "")),
      ),
    ];
  };
  const rowNames = () => [...active.decls.map((d) => d.name), ...orphanNames()];

  const syncDock = () => {
    const folded = el.hasAttribute("data-folded");
    document.documentElement.style.setProperty("--devkit-dock", `${el.offsetHeight}px`);
    document.documentElement.dataset.devkitDock = folded ? "folded" : "open";
  };

  const paintBars = () => {
    const n = moved().length;
    movedEl.textContent = n ? `${n} moved` : "";
    clampBtn.disabled = !selected && !clampedCue;
    for (const row of rowEls.values()) {
      const { name, bar, label, muteBtn, soloBtn } = row;
      const at = board[keyOf(name, "in")];
      const out = board[keyOf(name, "out")];
      const placed = Number.isFinite(at);
      const stays = !Number.isFinite(out) || out <= at;
      const on = selected === name;
      const isCueMuted = isMuted(name);
      label.toggleAttribute("data-selected", on);
      label.toggleAttribute("data-muted", isCueMuted);
      bar.toggleAttribute("data-selected", on);
      bar.toggleAttribute("data-muted", isCueMuted);
      bar.toggleAttribute("data-ghost", !placed);
      bar.toggleAttribute("data-stay", placed && stays);
      bar.toggleAttribute("data-late", placed && (at > last() || (!stays && out > last())));
      muteBtn.setAttribute("aria-pressed", String(muted.has(name)));
      soloBtn.setAttribute("aria-pressed", String(solo === name));
      if (placed) {
        const from = x(at);
        const to = stays ? trackW() : x(out);
        bar.style.left = `${from.toFixed(1)}px`;
        bar.style.width = `${Math.max(6, to - from).toFixed(1)}px`;
        bar.title = `${name} :: ${at}${stays ? " stays" : ` to ${out}`}`;
        bar.setAttribute("aria-valuenow", String(at));
        bar.setAttribute("aria-valuetext", bar.title);
        row.ends[0].hidden = false;
        row.ends[1].hidden = stays;
      } else {
        bar.style.left = `${lastU >= 0 ? (lastU * trackW()).toFixed(1) : "0"}px`;
        bar.style.width = "";
        bar.title = `${name} :: unplaced`;
        bar.removeAttribute("aria-valuenow");
        bar.setAttribute("aria-valuetext", "unplaced");
        row.ends[0].hidden = true;
        row.ends[1].hidden = true;
      }
    }
  };

  const paintCues = () => {
    rows.replaceChildren();
    labels.replaceChildren();
    rowEls.clear();
    const lr = div("tl__label", { "data-ruler": "" });
    lr.textContent = "frames";
    const lf = div("tl__label", { "data-film": "" });
    lf.textContent = short(active);
    labels.append(lr, lf);
    const scrubs = new Set(active.decls.filter((d) => d.scrub).map((d) => d.name));
    const orphans = new Set(orphanNames());
    for (const name of rowNames()) {
      const orphan = orphans.has(name);
      const label = div("tl__label");
      const nameSpan = document.createElement("span");
      nameSpan.className = "tl__label-name";
      nameSpan.textContent = name;
      const muteBtn = button("tl__mute", "M", `Mute ${name} (M)`, () => toggleMute(name));
      muteBtn.setAttribute("aria-label", `Mute ${name}`);
      muteBtn.setAttribute("aria-pressed", String(muted.has(name)));
      const soloBtn = button("tl__mute", "S", `Solo ${name} (S)`, () => toggleSolo(name));
      soloBtn.setAttribute("aria-label", `Solo ${name}`);
      soloBtn.setAttribute("aria-pressed", String(solo === name));
      label.append(nameSpan, muteBtn, soloBtn);
      if (scrubs.has(name)) label.setAttribute("data-scrub", "");
      if (orphan) label.setAttribute("data-orphan", "");
      labels.append(label);
      const r = div("tl__row");
      const bar = div("tl__bar", {
        role: "slider",
        "aria-label": name,
        "aria-valuemin": "0",
        "aria-valuemax": String(last()),
      });
      bar.tabIndex = 0;
      if (scrubs.has(name)) bar.setAttribute("data-scrub", "");
      if (orphan) bar.setAttribute("data-orphan", "");
      const ends = (["in", "out"] as End[]).map((end) => {
        const h = div("tl__end", { "data-end": end });
        h.title = `Drag ${end}`;
        h.onpointerdown = (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.preventDefault();
          select(name);
          const before = { ...board };
          drag(
            h,
            e,
            (ev) => setEnd(name, end, snap(frameAtPointer(ev), ev.altKey), false),
            () => {
              recordUndo(before);
              drafts.set(active.board, board);
            },
          );
        };
        bar.append(h);
        return h;
      });
      bar.onpointerdown = (e) => {
        if (e.button !== 0 || (e.target instanceof HTMLElement && e.target.classList.contains("tl__end")))
          return;
        e.stopPropagation();
        e.preventDefault();
        select(name);
        const before = { ...board };
        const at = board[keyOf(name, "in")];
        if (!Number.isFinite(at)) {
          setEnd(name, "in", playFrame(), true);
          recordUndo(before);
          return;
        }
        const out = board[keyOf(name, "out")];
        const len = Number.isFinite(out) && out > at ? out - at : null;
        const start = frameAtPointer(e);
        drag(
          bar,
          e,
          (ev) => {
            const d = Math.round(frameAtPointer(ev) - start);
            const nin = clamp(at + d, 0, len === null ? last() : last() - len);
            board[keyOf(name, "in")] = nin;
            if (len !== null) board[keyOf(name, "out")] = nin + len;
            touched = null;
            push(false);
          },
          () => {
            recordUndo(before);
            drafts.set(active.board, board);
          },
        );
      };
      bar.onfocus = () => {
        if (selected !== name) select(name);
      };
      r.append(bar);
      rows.append(r);
      rowEls.set(name, { name, label, bar, ends, muteBtn, soloBtn });
    }
    paintBars();
  };

  const restoreMuted = () => {
    if (muted.size > 0 || solo !== null) active.setCues({ ...board });
  };

  let booted = false;
  const layout = () => {
    if (el.hasAttribute("data-folded")) {
      syncDock();
      return;
    }
    laneW = lane.clientWidth;
    epoch = active.epoch();
    paintRuler();
    paintHolds();
    paintFilm();
    paintCues();
    lastU = -1;
    const u = active.pos();
    playhead.style.transform = `translateX(${(u * trackW()).toFixed(2)}px)`;
    syncDock();
  };

  const show = (r: TimelineReel) => {
    if (booted) restoreMuted();
    booted = true;
    active = r;
    board = { ...r.flat() };
    baked = { ...r.baked() };
    undoStack = [];
    redoStack = [];
    muted.clear();
    solo = null;
    clampedCue = null;
    clampBtn.setAttribute("aria-pressed", "false");
    selected = null;
    touched = null;
    title.textContent = `Film · ${short(r)}`;
    saveBtn.title = `Save ${r.board}.json`;
    lastU = -1;
    layout();
  };

  lane.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    if (e.altKey && zoom > 1) {
      const from = slide + e.clientX;
      return drag(lane, e, (ev) => pan(from - ev.clientX));
    }
    pendingU = uAt(e);
    drag(lane, e, (ev) => {
      pendingU = uAt(ev);
    });
  };
  lane.addEventListener(
    "wheel",
    (e) => {
      if (zoom === 1) return;
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!dx) return;
      e.preventDefault();
      pan(slide + dx);
    },
    { passive: false },
  );
  const scrubTo = (frame: number) => {
    goal = clamp(Math.round(frame), 0, last());
    pendingU = active.place(goal);
  };

  el.addEventListener("keydown", (e) => {
    if (isTypingTarget(e.target)) return;
    if (e.shiftKey && (e.key === "T" || e.key === "t") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      setFolded(!el.hasAttribute("data-folded"));
      return;
    }
    e.stopPropagation();
    if ((e.metaKey || e.ctrlKey) && !e.altKey) {
      const lk = e.key.toLowerCase();
      if (lk === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (lk === "y") {
        e.preventDefault();
        redo();
        return;
      }
    }
    const by = e.shiftKey ? 10 : 1;
    if (e.key === "Escape") return select(null);
    if (e.shiftKey && (e.key === "C" || e.key === "c") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      clampToSelected();
      return;
    }
    if (e.code === "Comma" || e.code === "Period") {
      e.preventDefault();
      return scrubTo((goal ?? playFrame()) + (e.code === "Comma" ? -by : by));
    }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      return scrubTo(e.key === "Home" ? 0 : last());
    }
    if (selected === null) return;
    const name = selected;
    if ((e.key === "m" || e.key === "M") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      toggleMute(name);
      return;
    }
    if ((e.key === "s" || e.key === "S") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      toggleSolo(name);
      return;
    }
    const inK = keyOf(name, "in");
    const outK = keyOf(name, "out");
    if (e.key === "i" || e.key === "I") {
      const before = { ...board };
      setEnd(name, "in", playFrame());
      recordUndo(before);
      return;
    }
    if (e.key === "o" || e.key === "O") {
      const before = { ...board };
      setEnd(name, "out", playFrame());
      recordUndo(before);
      return;
    }
    if (!Number.isFinite(board[inK])) return;
    if (e.key === "Enter") return scrubTo(board[inK]);
    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      const before = { ...board };
      if (!active.decls.some((d) => d.name === name)) {
        delete board[inK];
        delete board[outK];
        selected = null;
        touched = null;
      } else if (outK in board) {
        delete board[outK];
        if (touched === "out") touched = null;
      }
      recordUndo(before);
      return push();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const before = { ...board };
      const d = e.key === "ArrowLeft" ? -by : by;
      if (touched) {
        const cur = board[keyOf(name, touched)];
        if (Number.isFinite(cur)) {
          setEnd(name, touched, cur + d);
          recordUndo(before);
          return;
        }
        touched = null;
      }
      const len = outK in board ? board[outK] - board[inK] : null;
      const nin = clamp(board[inK] + d, 0, len === null ? last() : last() - len);
      board[inK] = nin;
      if (len !== null) board[outK] = nin + len;
      recordUndo(before);
      return push();
    }
  });

  film.onpointermove = (e) => {
    const f = clamp(Math.round(active.at(uAt(e)).frame), 0, last());
    const src = active.thumb(f);
    if (peekImg.getAttribute("src") !== src) peekImg.src = src;
    peekNum.textContent = String(f);
    peek.style.left = `${(e.clientX - el.getBoundingClientRect().left).toFixed(1)}px`;
    peek.hidden = false;
  };
  film.onpointerleave = () => {
    peek.hidden = true;
  };

  const foldKey = "odyn:timeline";
  const setFolded = (f: boolean, persist = true) => {
    el.toggleAttribute("data-folded", f);
    foldBtn.textContent = f ? "Open" : "Fold";
    foldBtn.setAttribute("aria-expanded", String(!f));
    if (f) {
      shiftBox.removeAttribute("data-open");
      shiftBtn.setAttribute("aria-expanded", "false");
    }
    if (persist) store.set(foldKey, f ? "folded" : "open");
    if (f) syncDock();
    else layout();
  };
  const onKey = (e: KeyboardEvent) => {
    if (
      !e.shiftKey ||
      (e.key !== "T" && e.key !== "t") ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      isTypingTarget(e.target)
    )
      return;
    setFolded(!el.hasAttribute("data-folded"));
  };
  document.addEventListener("keydown", onKey);

  let ticks = 0;
  const offSample = sample(() => {
    if (!pinned) {
      const seen = reels.find((r) => r.inView());
      if (seen && seen !== active) show(seen);
    }
    const folded = el.hasAttribute("data-folded");
    if (
      active.epoch() !== epoch ||
      (!folded && ++ticks % 30 === 0 && lane.clientWidth > 0 && lane.clientWidth !== laneW)
    )
      layout();
    if (pendingU !== null) {
      active.scrub(pendingU);
      pendingU = null;
    }
    const u = active.pos();
    if (u !== lastU) {
      lastU = u;
      if (goal !== null && Math.abs(active.frame() - goal) < 0.5) goal = null;
      playhead.style.transform = `translateX(${(u * trackW()).toFixed(2)}px)`;
      follow(u);
      const f = Math.round(active.frame());
      read.textContent = `f ${f} / ${last()}${active.hold() ? " :: HOLD" : ""}`;
      read.toggleAttribute("data-hold", active.hold());
    }
  });

  document.body.append(el);
  paintTabs();
  const initialFolded = store.get(foldKey, window.innerWidth <= 560 ? "folded" : "open") === "folded";
  if (initialFolded) {
    el.setAttribute("data-folded", "");
    foldBtn.textContent = "Open";
    foldBtn.setAttribute("aria-expanded", "false");
  }
  show(active);

  return () => {
    restoreMuted();
    offSample();
    document.removeEventListener("keydown", onKey);
    thumbs.forEach((i) => {
      i.src = "";
    });
    thumbs = [];
    el.remove();
    document.documentElement.style.removeProperty("--devkit-dock");
    delete document.documentElement.dataset.devkitDock;
  };
}
