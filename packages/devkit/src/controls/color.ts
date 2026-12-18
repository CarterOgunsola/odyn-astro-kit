import { attachTooltip } from "../tooltip";
import { clamp, type ColorControl, type ControlContext } from "./context";

export function buildColorControl(row: ColorControl, ctx: ControlContext): HTMLElement {
  const normalize = (hex: string) => hex.replace("#", "").trim().toLowerCase();
  const nameOf = (hex: string) =>
    (row.presets.find(([v]) => normalize(v) === normalize(hex)) ?? [null, "Custom"])[1];
  const labId = ctx.nextId("l");
  const txtId = ctx.nextId("t");

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "odyn-color odyn-bar-row";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-labelledby", `${labId} ${txtId}`);
  if (row.hint) {
    trigger.setAttribute("aria-description", row.hint);
    ctx.onCleanup(attachTooltip(trigger, row.hint, "", "left"));
  }

  const lab = document.createElement("span");
  lab.className = "odyn-bar-lab";
  lab.id = labId;
  lab.textContent = row.name;

  const right = document.createElement("span");
  right.className = "odyn-color-right";
  right.id = txtId;
  const chip = document.createElement("span");
  chip.className = "odyn-chip";
  const nameEl = document.createElement("span");
  nameEl.className = "odyn-color-name";
  const codeEl = document.createElement("span");
  codeEl.className = "odyn-color-code";
  right.append(chip, nameEl, codeEl);
  trigger.append(lab, right);

  trigger.addEventListener("click", () => {
    if (ctx.getOpenPopup()?.trigger === trigger) {
      ctx.closeOpen(true);
      return;
    }
    ctx.closeOpen();
    const pop = document.createElement("div");
    pop.className = "odyn-pop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-labelledby", labId);
    const hoverName = document.createElement("div");
    hoverName.className = "odyn-pop-name";
    hoverName.setAttribute("aria-hidden", "true");

    const btns = row.presets.map(([rawHex, label]) => {
      const hex = normalize(rawHex);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "odyn-swatch";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", label);
      b.style.setProperty("--c", `#${hex}`);
      b.addEventListener("click", () => {
        if (normalize(row.get()) !== hex) {
          row.set(hex);
          row.commit?.();
          ctx.refresh();
        }
        sync(true);
      });
      b.addEventListener("pointerenter", () => {
        hoverName.textContent = label;
      });
      b.addEventListener("focus", () => {
        hoverName.textContent = label;
      });
      return b;
    });

    const grid = document.createElement("div");
    grid.className = "odyn-swatches";
    grid.setAttribute("role", "radiogroup");
    grid.setAttribute("aria-label", `${row.name} presets`);
    grid.append(...btns);
    grid.addEventListener("pointerleave", () => {
      hoverName.textContent = nameOf(row.get());
    });
    grid.addEventListener("keydown", (ev) => {
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 };
      const delta = steps[ev.key];
      if (!delta) return;
      ev.preventDefault();
      ev.stopPropagation();
      const cur = Math.max(0, btns.indexOf(document.activeElement as HTMLButtonElement));
      const next = btns[clamp(cur + delta, 0, btns.length - 1)];
      next?.focus();
      next?.click();
    });

    const hexInput = document.createElement("input");
    hexInput.type = "text";
    hexInput.enterKeyHint = "done";
    hexInput.spellcheck = false;
    hexInput.autocomplete = "off";
    hexInput.setAttribute("autocapitalize", "none");
    hexInput.setAttribute("autocorrect", "off");
    hexInput.setAttribute("data-1p-ignore", "");
    hexInput.setAttribute("data-lpignore", "true");
    hexInput.maxLength = 7;
    hexInput.setAttribute("aria-label", `${row.name} hex`);
    const wheel = document.createElement("input");
    wheel.type = "color";
    wheel.setAttribute("aria-label", `${row.name} color picker`);

    const takeHex = () => {
      const v = normalize(hexInput.value);
      if (/^[0-9a-f]{6}$/.test(v) && normalize(row.get()) !== v) {
        row.set(v);
        row.commit?.();
        ctx.refresh();
      }
      sync(true);
    };
    hexInput.addEventListener("change", takeHex);
    hexInput.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        ev.preventDefault();
        takeHex();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ctx.closeOpen(true);
      }
    });
    wheel.addEventListener("input", () => {
      row.set(normalize(wheel.value));
      ctx.scheduleRefresh();
      sync(false);
    });
    wheel.addEventListener("change", () => {
      row.commit?.();
      ctx.refresh();
    });

    const hashLabel = document.createElement("label");
    const hashMark = document.createElement("span");
    hashMark.setAttribute("aria-hidden", "true");
    hashMark.textContent = "#";
    hashLabel.append(hashMark, hexInput);
    const wheelWrap = document.createElement("span");
    wheelWrap.className = "odyn-wheel";
    wheelWrap.append(wheel);
    const hexRow = document.createElement("div");
    hexRow.className = "odyn-hexrow";
    hexRow.append(hashLabel, wheelWrap);

    pop.append(grid, hoverName, hexRow);
    pop.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        ctx.closeOpen(true);
      } else if (ev.key === "Tab") {
        const focusables = [btns.find((b) => b.tabIndex === 0) ?? btns[0], hexInput, wheel].filter(
          Boolean,
        ) as HTMLElement[];
        const idx = focusables.indexOf(document.activeElement as HTMLElement);
        if ((ev.shiftKey && idx <= 0) || (!ev.shiftKey && idx === focusables.length - 1)) {
          ctx.closeOpen(false);
        }
      }
    });

    const sync = (force: boolean) => {
      const v = normalize(row.get());
      btns.forEach((b, i) => {
        const on = normalize(row.presets[i][0]) === v;
        b.setAttribute("aria-checked", String(on));
        b.tabIndex = on ? 0 : -1;
      });
      if (!btns.some((b) => b.tabIndex === 0) && btns[0]) btns[0].tabIndex = 0;
      if (force || document.activeElement !== hexInput) hexInput.value = v.toUpperCase();
      wheel.value = `#${v}`;
      hoverName.textContent = nameOf(v);
    };
    sync(true);
    ctx.openPopup(pop, trigger);
    if (typeof matchMedia === "undefined" || matchMedia("(pointer: fine)").matches) {
      (btns.find((b) => b.tabIndex === 0) ?? hexInput).focus({ preventScroll: true });
    }
  });

  let lastVal = "";
  let lastDirty: boolean | null = null;
  let lastDisabled: boolean | null = null;

  ctx.watch(() => {
    const v = normalize(row.get());
    const dirty = ctx.isDirty(row);
    const disabled = !!row.disabled?.();
    if (v !== lastVal) {
      lastVal = v;
      const label = nameOf(v);
      chip.style.setProperty("--c", `#${v}`);
      if (nameEl.textContent !== label) nameEl.textContent = label;
      codeEl.textContent = `#${v.toUpperCase()}`;
    }
    if (disabled !== lastDisabled) {
      lastDisabled = disabled;
      trigger.disabled = disabled;
    }
    if (dirty !== lastDirty) {
      lastDirty = dirty;
      trigger.toggleAttribute("data-changed", dirty);
    }
  }, trigger);

  return trigger;
}
