import { clamp } from "./controls/context";

export type TipSide = "above" | "below" | "left" | "right";

const OPEN_DELAY_MS = 500;
const WARM_WINDOW_MS = 300;
const GAP = 8;

let tipEl: HTMLDivElement | null = null;
let openTimer = 0;
let closedAt = 0;
let activeTarget: HTMLElement | null = null;
let pendingTarget: HTMLElement | null = null;

function ensureTip(): HTMLDivElement {
  if (!tipEl) {
    tipEl = document.createElement("div");
    tipEl.className = "odyn-tip";
    tipEl.setAttribute("role", "tooltip");
    tipEl.hidden = true;
  }
  if (!tipEl.isConnected) document.body.append(tipEl);
  return tipEl;
}

export function hideTooltip() {
  clearTimeout(openTimer);
  openTimer = 0;
  pendingTarget = null;
  if (tipEl && !tipEl.hidden) {
    tipEl.hidden = true;
    closedAt = performance.now();
  }
  activeTarget = null;
}

export function attachTooltip(
  el: HTMLElement,
  text: string | (() => string),
  key = "",
  side: TipSide | (() => TipSide) = "below",
): () => void {
  const show = () => {
    pendingTarget = null;
    if (!el.isConnected) return;
    const label = typeof text === "function" ? text() : text;
    if (!label) return;
    const tip = ensureTip();
    tip.replaceChildren();
    const span = document.createElement("span");
    span.textContent = label;
    tip.append(span);
    if (key) {
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      tip.append(kbd);
    }
    tip.hidden = false;
    const rect = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const pos = typeof side === "function" ? side() : side;
    let x = rect.left + (rect.width - w) / 2;
    let y = rect.bottom + GAP;
    if (pos === "above") y = rect.top - h - GAP;
    else if (pos === "left") {
      x = rect.left - w - GAP;
      y = rect.top + (rect.height - h) / 2;
    } else if (pos === "right") {
      x = rect.right + GAP;
      y = rect.top + (rect.height - h) / 2;
    }
    x = clamp(x, 8, Math.max(8, window.innerWidth - w - 8));
    y = clamp(y, 8, Math.max(8, window.innerHeight - h - 8));
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
    activeTarget = el;
  };

  const enter = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    clearTimeout(openTimer);
    openTimer = 0;
    const warm = performance.now() - closedAt < WARM_WINDOW_MS || activeTarget !== null;
    if (warm) show();
    else {
      pendingTarget = el;
      openTimer = window.setTimeout(show, OPEN_DELAY_MS);
    }
  };

  const focus = () => {
    if (!el.matches(":focus-visible")) return;
    clearTimeout(openTimer);
    openTimer = 0;
    show();
  };

  const leave = () => {
    if (activeTarget === el || pendingTarget === el) hideTooltip();
  };

  el.addEventListener("pointerenter", enter);
  el.addEventListener("pointerleave", leave);
  el.addEventListener("pointerdown", leave);
  el.addEventListener("focus", focus);
  el.addEventListener("blur", leave);

  return () => {
    if (activeTarget === el || pendingTarget === el) hideTooltip();
    el.removeEventListener("pointerenter", enter);
    el.removeEventListener("pointerleave", leave);
    el.removeEventListener("pointerdown", leave);
    el.removeEventListener("focus", focus);
    el.removeEventListener("blur", leave);
  };
}
