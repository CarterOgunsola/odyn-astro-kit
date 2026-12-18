import type { ChoiceControl, ControlContext, TogglesControl } from "./context";

export function buildSegmentedControl(
  row: ChoiceControl,
  labId: string,
  ctx: ControlContext,
  registerCleanup: (fn: () => void) => void = ctx.onCleanup,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "odyn-seg";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", labId);

  const pill = document.createElement("span");
  pill.className = "odyn-seg-pill";
  pill.setAttribute("aria-hidden", "true");
  group.append(pill);

  const btns = row.options().map((o) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset.value = o.value;
    b.textContent = o.short || o.text;
    b.addEventListener("click", () => {
      if (row.get() !== o.value) {
        row.set(o.value);
        ctx.refresh();
      }
    });
    return b;
  });
  group.append(...btns);

  let primed = false;
  const syncPill = (instant = false) => {
    const active = btns.find((b) => b.getAttribute("aria-checked") === "true");
    if (!active || active.offsetWidth === 0) {
      pill.style.opacity = "0";
      return;
    }
    const left = active.offsetLeft - 2;
    const width = active.offsetWidth;
    if (instant || !primed) pill.setAttribute("data-instant", "");
    pill.style.opacity = "1";
    pill.style.width = `${width}px`;
    pill.style.transform = `translateX(${left}px)`;
    if (instant || !primed) {
      primed = true;
      requestAnimationFrame(() => pill.removeAttribute("data-instant"));
    }
  };

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (group.clientWidth > 0) syncPill(true);
    });
    ro.observe(group);
    registerCleanup(() => ro.disconnect());
  }

  group.addEventListener("keydown", (e) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    const delta = step[e.key];
    if (!delta && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    e.stopPropagation();
    const live = btns.filter((b) => !b.disabled);
    const idx = live.findIndex((b) => b.dataset.value === row.get());
    const next =
      e.key === "Home"
        ? live[0]
        : e.key === "End"
          ? live[live.length - 1]
          : live[(idx + delta + live.length) % live.length];
    next?.focus();
    next?.click();
  });

  let lastVal: string | null = null;
  let lastDisabledSig = "";

  ctx.watch(() => {
    const v = row.get();
    const optsList = row.options();
    const rowOff = !!row.disabled?.();
    const disSig = `${rowOff ? 1 : 0}:${optsList.map((o) => (o.disabled ? 1 : 0)).join("")}`;
    if (v === lastVal && disSig === lastDisabledSig) return;
    lastVal = v;
    lastDisabledSig = disSig;
    btns.forEach((b, i) => {
      const on = b.dataset.value === v;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      b.disabled = !!optsList[i]?.disabled || rowOff;
    });
    if (!btns.some((b) => b.tabIndex === 0)) {
      const first = btns.find((b) => !b.disabled) ?? btns[0];
      if (first) first.tabIndex = 0;
    }
    syncPill(false);
  }, group);

  return group;
}

export function buildMultiToggleControl(
  row: TogglesControl,
  labId: string,
  ctx: ControlContext,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "odyn-seg";
  group.setAttribute("role", "group");
  group.setAttribute("aria-labelledby", labId);
  const btns = row.items.map((item) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.value = item.value;
    b.textContent = item.text;
    b.addEventListener("click", () => {
      row.set(item.value);
      ctx.refresh();
    });
    return b;
  });
  group.append(...btns);
  ctx.watch(() => {
    const off = !!row.disabled?.();
    for (const b of btns) {
      const state = row.get(b.dataset.value ?? "");
      b.setAttribute("aria-pressed", state === "mixed" ? "mixed" : String(state));
      b.disabled = off;
    }
  }, group);
  return group;
}
