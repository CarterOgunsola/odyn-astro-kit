import type { BoardValues } from "../shape";

export const DEFAULT_FPS = 24;

export const DEFAULT_CURVES = [
  "arrive",
  "move",
  "letters",
  "power1.out",
  "power2.out",
  "power3.out",
  "power4.out",
  "expo.out",
  "circ.out",
  "sine.out",
  "power2.inOut",
  "power3.inOut",
  "power4.inOut",
  "expo.inOut",
  "power2.in",
  "power3.in",
  "expo.in",
  "none",
] as const;

export type TuneMode = "dev" | "studio";
export type TuneTheme = "dark" | "light" | "system" | "inherit";

export type ChoiceOption = {
  value: string;
  text: string;
  short?: string;
  note?: string;
  disabled?: boolean;
};

type ModeScoped = {
  modes?: TuneMode[];
};

export type RangeControl = ModeScoped & {
  kind: "range";
  key?: string;
  name: string;
  min: number;
  max: number;
  step: number;
  origin?: number;
  unit?: string;
  hint?: string;
  defaultValue?: number;
  get: () => number;
  set: (value: number) => void;
  commit?: () => void;
};

export type FramesControl = ModeScoped & {
  kind: "frames";
  key?: string;
  name: string;
  min: number;
  max: number;
  step?: number;
  fps?: number;
  hint?: string;
  defaultValue?: number;
  scales?: string[];
  get: () => number;
  set: (value: number) => void;
  commit?: () => void;
};

export type ChoiceControl = ModeScoped & {
  kind: "choice";
  key?: string;
  name: string;
  hint?: string;
  menu?: boolean;
  fallback?: string;
  defaultValue?: string;
  options: () => ChoiceOption[];
  get: () => string;
  set: (value: string) => void;
  disabled?: () => boolean;
  upload?: () => void;
};

export type CurveControl = ModeScoped & {
  kind: "curve";
  key?: string;
  name: string;
  hint?: string;
  curves?: readonly string[];
  defaultValue?: string;
  get: () => string;
  set: (value: string) => void;
};

export type ToggleControl = ModeScoped & {
  kind: "toggle";
  key?: string;
  name: string;
  hint?: string;
  defaultValue?: boolean;
  get: () => boolean;
  set: (value: boolean) => void;
};

export type TogglesControl = ModeScoped & {
  kind: "toggles";
  key?: string;
  name: string;
  hint?: string;
  items: { value: string; text: string }[];
  get: (value: string) => boolean | "mixed";
  set: (value: string) => void;
  disabled?: () => boolean;
};

export type ColorControl = ModeScoped & {
  kind: "color";
  key?: string;
  name: string;
  hint?: string;
  presets: [string, string][];
  defaultValue?: string;
  get: () => string;
  set: (hex: string) => void;
  commit?: () => void;
  disabled?: () => boolean;
};

export type TileItem = {
  value: string;
  text: string;
  clear?: boolean;
};

export type TilesControl = ModeScoped & {
  kind: "tiles";
  key?: string;
  name: string;
  items: () => TileItem[];
  get: (value: string) => boolean;
  set: (value: string) => void;
  src?: (value: string) => string;
  aspect?: string | number | (() => string | number);
  disabled?: () => boolean;
};

export type ActionItem = {
  text: string | (() => string);
  done: string;
  icon?: string;
  key?: string;
  keys?: string;
  tone?: "primary";
  disabled?: () => boolean;
  run: (progress: (text: string) => void) => Promise<void> | void;
};

export type ActionsControl = ModeScoped & {
  kind: "actions";
  key?: string;
  name: string;
  items: ActionItem[];
};

export type NoteControl = ModeScoped & {
  kind: "note";
  key?: string;
  name: string;
  text: () => string;
  warn?: () => string;
};

export type ControlSpec =
  | RangeControl
  | FramesControl
  | ChoiceControl
  | CurveControl
  | ToggleControl
  | TogglesControl
  | ColorControl
  | TilesControl
  | ActionsControl
  | NoteControl;

export type CardSpec = {
  title: string;
  icon?: string;
  summary?: string[];
  modes?: TuneMode[];
  rows: ControlSpec[];
};

export type ClockBridge = {
  speeds?: number[];
  getSpeed: () => number;
  setSpeed: (speed: number) => void;
  getPaused: () => boolean;
  setPaused: (paused: boolean) => void;
};

export type BoardRef = {
  id: string;
  title: string;
  onSelect: () => void;
};

export type CreateTuneOptions = {
  id: string;
  title: string;
  mode?: TuneMode;
  theme?: TuneTheme;
  cards: CardSpec[];
  closed?: string[];
  side?: "start" | "end";
  dock?: "top" | "bottom";
  draggable?: boolean;
  search?: boolean;
  foldKey?: string;
  storageKey?: string;
  link?: () => string;
  readBoard?: () => BoardValues;
  readDefaults?: () => BoardValues;
  onReset?: () => void;
  onSave?: (board: BoardValues) => Promise<void>;
  clock?: ClockBridge;
  boards?: BoardRef[];
  stickyActions?: ActionItem[];
  foot?: { link?: [string, string]; note?: () => string };
  mount?: HTMLElement | null;
};

export type TuneHandle = {
  el: HTMLElement;
  refresh: () => void;
  status: (text: string, tone?: "info" | "warn") => void;
  fold: (folded: boolean) => void;
  setTheme: (theme: TuneTheme) => void;
  readonly folded: boolean;
  destroy: () => void;
};

export type PopupRef = { el: HTMLElement; trigger: HTMLElement };

export type ControlContext = {
  nextId: (prefix: string) => string;
  watch: (fn: () => void, owner: Node) => void;
  refresh: () => void;
  scheduleRefresh: () => void;
  onCleanup: (fn: () => void) => void;
  isDirty: (spec: ControlSpec) => boolean;
  resetRow: (spec: ControlSpec) => void;
  applyScaledFrames: (row: FramesControl, prev: number, next: number) => void;
  getOpenPopup: () => PopupRef | null;
  openPopup: (popup: HTMLElement, trigger: HTMLElement) => void;
  closeOpen: (refocus?: boolean) => void;
};

let uid = 0;

export const nextId = (prefix: string) => `odyn-${prefix}-${++uid}`;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!(
    el &&
    (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)
  );
}

export const placesOf = (step: number) => {
  const s = Number(step.toFixed(6)).toString();
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
};

export function settle(min: number, max: number, step: number, value: number): number {
  const snapped = Math.round((value - min) / step) * step + min;
  const bounded = clamp(snapped, min, max);
  return Number(bounded.toFixed(placesOf(step)));
}

export function formatNumber(step: number, value: number): string {
  const basePlaces = placesOf(step);
  const roundedBase = Number(value.toFixed(basePlaces));
  if (Math.abs(value - roundedBase) > 1e-6) {
    const finePlaces = Math.min(6, basePlaces + 1);
    return String(Number(value.toFixed(finePlaces)));
  }
  return value.toFixed(basePlaces);
}

export function stepCount(min: number, max: number, step: number): number {
  if (step <= 0 || max <= min) return 0;
  return Math.round(((max - min) / step) * 1e6) / 1e6;
}

export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-9999px";
  area.style.left = "-9999px";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    const exec = Reflect.get(document, "execCommand") as ((cmd: string) => boolean) | undefined;
    if (typeof exec === "function") ok = exec.call(document, "copy");
  } catch {}
  area.remove();
  return ok;
}

let measureCtx: CanvasRenderingContext2D | null = null;

export function textWidth(text: string): number {
  if (typeof document === "undefined") return text.length * 7;
  if (!measureCtx) {
    const c = document.createElement("canvas");
    measureCtx = c.getContext("2d");
  }
  if (!measureCtx) return text.length * 7;
  measureCtx.font = '500 11.5px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';
  return measureCtx.measureText(text).width;
}
