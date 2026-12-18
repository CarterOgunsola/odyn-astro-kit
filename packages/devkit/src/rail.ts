import { icon } from "./icons";
import { injectDevkitStyle } from "./styles";
import { attachTooltip } from "./tooltip";

export type RailItem = {
  value: string;
  text: string;
  icon: string;
  key?: string;
};

export type RailAction = {
  text: string;
  icon: string;
  key?: string;
  pressed?: () => boolean;
  run: () => void;
};

export type RailSpec = {
  label: string;
  items: RailItem[];
  get: () => string;
  set: (value: string) => void;
  actions?: RailAction[];
  anchor?: HTMLElement | null;
  mount?: HTMLElement | null;
};

export type RailHandle = {
  el: HTMLDivElement;
  refresh: () => void;
  destroy: () => void;
};

export function createRail(spec: RailSpec): RailHandle {
  injectDevkitStyle();
  const wrap = document.createElement("div");
  wrap.className = "odyn-rail-wrap";
  wrap.setAttribute("data-lenis-prevent", "");

  const group = document.createElement("div");
  group.className = "odyn-rail";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", spec.label);

  const narrow = matchMedia("(max-width: 560px)");
  const side = () => (narrow.matches ? "above" : "left");
  const cleanups: (() => void)[] = [];

  const btns = spec.items.map((item) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset.value = item.value;
    b.setAttribute("aria-label", item.text);
    if (item.key) b.setAttribute("aria-keyshortcuts", item.key);
    b.innerHTML = icon(item.icon);
    b.addEventListener("click", () => {
      spec.set(item.value);
      refresh();
    });
    cleanups.push(attachTooltip(b, item.text, item.key ?? "", side));
    return b;
  });
  group.append(...btns);
  wrap.append(group);

  const actions = spec.actions ?? [];
  const actPairs: { action: RailAction; btn: HTMLButtonElement }[] = [];
  if (actions.length) {
    const more = document.createElement("div");
    more.className = "odyn-rail";
    for (const action of actions) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", action.text);
      if (action.key) b.setAttribute("aria-keyshortcuts", action.key);
      b.setAttribute("aria-pressed", "false");
      b.innerHTML = icon(action.icon);
      b.addEventListener("click", () => {
        action.run();
        refresh();
      });
      cleanups.push(attachTooltip(b, action.text, action.key ?? "", side));
      more.append(b);
      actPairs.push({ action, btn: b });
    }
    wrap.append(more);
  }

  group.addEventListener("keydown", (e) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    const delta = step[e.key];
    if (!delta) return;
    e.preventDefault();
    e.stopPropagation();
    const index = btns.findIndex((b) => b.dataset.value === spec.get());
    const next = btns[(index + delta + btns.length) % btns.length];
    next?.focus();
    next?.click();
  });

  const syncAnchor = () => {
    if (spec.anchor) {
      const theme = spec.anchor.dataset.theme;
      if (theme) wrap.dataset.theme = theme;
      else delete wrap.dataset.theme;
    }
    if (!spec.anchor || narrow.matches) {
      wrap.style.removeProperty("inset-inline-start");
      wrap.style.removeProperty("inset-inline-end");
      wrap.style.removeProperty("inset-block-start");
      return;
    }
    const r = spec.anchor.getBoundingClientRect();
    if (r.width === 0) return;
    const gap = 8;
    const railW = wrap.offsetWidth || 38;
    const leftSide = r.left - gap - railW >= 8;
    wrap.style.insetBlockStart = `${Math.max(8, Math.round(r.top))}px`;
    if (leftSide) {
      wrap.style.insetInlineStart = `${Math.round(r.left - gap - railW)}px`;
      wrap.style.insetInlineEnd = "auto";
    } else {
      wrap.style.insetInlineStart = `${Math.min(window.innerWidth - railW - 8, Math.round(r.right + gap))}px`;
      wrap.style.insetInlineEnd = "auto";
    }
  };

  if (spec.anchor) {
    window.addEventListener("resize", syncAnchor, { passive: true });
    cleanups.push(() => window.removeEventListener("resize", syncAnchor));
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncAnchor);
      ro.observe(spec.anchor);
      cleanups.push(() => ro.disconnect());
    }
    if (typeof MutationObserver !== "undefined") {
      const mo = new MutationObserver(syncAnchor);
      mo.observe(spec.anchor, { attributes: true, attributeFilter: ["style", "data-side", "data-dock", "data-theme"] });
      cleanups.push(() => mo.disconnect());
    }
  }

  const refresh = () => {
    const current = spec.get();
    for (const b of btns) {
      const on = b.dataset.value === current;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    }
    for (const { action, btn } of actPairs) {
      btn.setAttribute("aria-pressed", String(!!action.pressed?.()));
    }
    syncAnchor();
  };

  if (spec.mount !== null) (spec.mount ?? document.body).append(wrap);
  refresh();

  return {
    el: wrap,
    refresh,
    destroy() {
      for (const fn of cleanups) fn();
      wrap.remove();
    },
  };
}
