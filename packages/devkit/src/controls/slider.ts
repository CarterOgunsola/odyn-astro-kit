import { attachTooltip } from "../tooltip";
import {
  clamp,
  DEFAULT_FPS,
  formatNumber,
  settle,
  stepCount,
  type ControlContext,
  type FramesControl,
  type RangeControl,
} from "./context";

const DEAD_ZONE = 24;
const MAX_CURSOR_RANGE = 180;
const MAX_STRETCH = 6;
const HANDLE_BUFFER = 8;

export function buildSliderControl(row: RangeControl | FramesControl, ctx: ControlContext): HTMLElement {
  const isFrames = row.kind === "frames";
  const step = isFrames ? (row.step ?? 1) : row.step;
  const fps = isFrames ? (row.fps ?? DEFAULT_FPS) : 0;
  const unitText = isFrames ? "f" : (row.unit ?? "");
  const origin = row.kind === "range" ? (row.origin ?? row.min) : row.min;

  const wrap = document.createElement("div");
  wrap.className = "odyn-slider-wrap";

  const track = document.createElement("div");
  track.className = "odyn-slider";
  track.tabIndex = 0;
  track.setAttribute("role", "slider");
  track.setAttribute("aria-label", row.name);
  track.setAttribute("aria-valuemin", String(row.min));
  track.setAttribute("aria-valuemax", String(row.max));
  if (row.hint) {
    track.setAttribute("aria-description", row.hint);
    ctx.onCleanup(attachTooltip(track, row.hint, "", "left"));
  }

  const marks = document.createElement("div");
  marks.className = "odyn-slider-marks";
  marks.setAttribute("aria-hidden", "true");
  const totalSteps = stepCount(row.min, row.max, step);
  const discrete = totalSteps > 1 && totalSteps <= 10;
  const tickCount = discrete ? Math.round(totalSteps) : 10;
  for (let i = 1; i < tickCount; i++) {
    const tick = document.createElement("span");
    tick.className = "odyn-slider-mark";
    tick.style.left = `${(i / tickCount) * 100}%`;
    marks.append(tick);
  }

  const fill = document.createElement("div");
  fill.className = "odyn-slider-fill";
  fill.setAttribute("aria-hidden", "true");

  let originTick: HTMLSpanElement | null = null;
  if (origin > row.min && origin < row.max) {
    originTick = document.createElement("span");
    originTick.className = "odyn-slider-origin";
    originTick.setAttribute("aria-hidden", "true");
    originTick.style.left = `${((origin - row.min) / (row.max - row.min)) * 100}%`;
  }

  const handle = document.createElement("div");
  handle.className = "odyn-slider-handle";
  handle.setAttribute("aria-hidden", "true");

  const lab = document.createElement("span");
  lab.className = "odyn-slider-lab";
  lab.textContent = row.name;

  const valWrap = document.createElement("span");
  valWrap.className = "odyn-slider-val";

  const numEl = document.createElement("span");
  numEl.className = "odyn-slider-num";
  valWrap.append(numEl);

  if (unitText) {
    const unitEl = document.createElement("span");
    unitEl.className = "odyn-slider-unit";
    unitEl.textContent = unitText;
    valWrap.append(unitEl);
  }

  let msEl: HTMLSpanElement | null = null;
  if (isFrames) {
    msEl = document.createElement("span");
    msEl.className = "odyn-ms";
    valWrap.append(msEl);
  }

  const inputWrap = document.createElement("span");
  inputWrap.className = "odyn-slider-edit";
  inputWrap.hidden = true;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "odyn-slider-input";
  input.inputMode = row.min < 0 ? "text" : "decimal";
  input.enterKeyHint = "done";
  input.spellcheck = false;
  input.autocomplete = "off";
  input.setAttribute("autocapitalize", "none");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("data-1p-ignore", "");
  input.setAttribute("data-lpignore", "true");
  input.setAttribute("aria-label", `${row.name} value`);
  inputWrap.append(input);

  track.append(marks, fill);
  if (originTick) track.append(originTick);
  track.append(handle, lab, valWrap, inputWrap);
  wrap.append(track);

  const at = (x: number) => (row.max === row.min ? 0 : clamp((x - row.min) / (row.max - row.min), 0, 1));

  const applyValue = (next: number, snapStep = step, batched = false) => {
    const prev = row.get();
    const settled = settle(row.min, row.max, snapStep, next);
    if (settled === prev) return;
    row.set(settled);
    if (isFrames) ctx.applyScaledFrames(row, prev, settled);
    if (batched) ctx.scheduleRefresh();
    else ctx.refresh();
  };

  let editing = false;
  let trackWidth = 0;
  let labelWidth = 0;
  let valWidth = 0;

  const updateDodge = (p: number) => {
    if (!trackWidth) return;
    const leftEdge = (10 + labelWidth + HANDLE_BUFFER) / trackWidth;
    const rightEdge = (trackWidth - 10 - valWidth - HANDLE_BUFFER) / trackWidth;
    handle.toggleAttribute("data-dodge", p < leftEdge || p > rightEdge);
  };

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (track.clientWidth === 0) return;
      trackWidth = track.clientWidth;
      labelWidth = lab.offsetWidth;
      valWidth = valWrap.offsetWidth;
      updateDodge(at(row.get()));
    });
    ro.observe(track);
    ro.observe(valWrap);
    ctx.onCleanup(() => ro.disconnect());
  }

  const startEdit = () => {
    if (editing) return;
    editing = true;
    input.value = formatNumber(step, row.get());
    valWrap.hidden = true;
    inputWrap.hidden = false;
    track.setAttribute("data-editing", "");
    track.tabIndex = -1;
    input.focus();
    input.select();
  };

  const endEdit = (commit: boolean) => {
    if (!editing) return;
    editing = false;
    if (commit) {
      const parsed = Number.parseFloat(input.value.replaceAll(/[^\d.+-]/g, ""));
      if (Number.isFinite(parsed)) applyValue(parsed, step, false);
      row.commit?.();
    }
    inputWrap.hidden = true;
    valWrap.hidden = false;
    track.removeAttribute("data-editing");
    track.tabIndex = 0;
    ctx.refresh();
  };

  input.addEventListener("blur", () => endEdit(true));
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      endEdit(true);
      track.focus({ preventScroll: true });
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      endEdit(false);
      track.focus({ preventScroll: true });
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const deltaStep = !isFrames && e.altKey ? step * 0.1 : step;
      const mult = e.shiftKey ? 10 : 1;
      applyValue(row.get() + (e.key === "ArrowUp" ? 1 : -1) * deltaStep * mult, deltaStep, false);
      input.value = formatNumber(step, row.get());
      input.select();
    }
  });

  const rubberStretch = (rect: DOMRect, clientX: number) => {
    const sign = clientX < rect.left ? -1 : clientX > rect.right ? 1 : 0;
    if (!sign) return 0;
    const past = sign < 0 ? rect.left - clientX : clientX - rect.right;
    if (past <= DEAD_ZONE) return 0;
    return sign * MAX_STRETCH * Math.sqrt(Math.min((past - DEAD_ZONE) / MAX_CURSOR_RANGE, 1));
  };

  const clearStretch = () => {
    track.style.removeProperty("transform");
  };

  let gesture: {
    id: number;
    startX: number;
    startY: number;
    anchorX: number;
    anchorVal: number;
    shiftActive: boolean;
    rect: DOMRect;
    moved: boolean;
    onVal: boolean;
    pointerType: string;
    captured: boolean;
  } | null = null;

  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || editing) return;
    if (e.altKey) {
      e.preventDefault();
      ctx.resetRow(row);
      return;
    }
    const target = e.target as Node | null;
    const onVal = !!(target && valWrap.contains(target));
    const isTouch = e.pointerType === "touch";
    if (!isTouch) e.preventDefault();
    const rect = wrap.getBoundingClientRect();
    gesture = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      anchorX: e.clientX,
      anchorVal: row.get(),
      shiftActive: e.shiftKey,
      rect,
      moved: false,
      onVal,
      pointerType: e.pointerType,
      captured: false,
    };
    if (!isTouch) {
      track.setPointerCapture(e.pointerId);
      gesture.captured = true;
    }
  });

  track.addEventListener("pointermove", (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    if (e.pointerType === "mouse" && !(e.buttons & 1)) {
      gesture = null;
      track.removeAttribute("data-dragging");
      clearStretch();
      return;
    }
    const dx = e.clientX - gesture.startX;
    const dy = e.clientY - gesture.startY;
    const isTouch = gesture.pointerType === "touch";
    const threshold = isTouch ? 6 : 3;
    if (!gesture.moved) {
      if (isTouch && Math.abs(dy) > threshold && Math.abs(dy) >= Math.abs(dx)) {
        gesture = null;
        return;
      }
      if (Math.abs(dx) < threshold) return;
      if (isTouch && Math.abs(dx) <= Math.abs(dy)) return;
      gesture.moved = true;
      if (!gesture.captured) {
        try {
          track.setPointerCapture(e.pointerId);
          gesture.captured = true;
        } catch {}
      }
      track.setAttribute("data-dragging", "");
      gesture.anchorX = e.clientX;
      gesture.anchorVal = row.get();
      gesture.shiftActive = e.shiftKey;
    }
    const rect = gesture.rect;
    if (e.shiftKey !== gesture.shiftActive) {
      gesture.shiftActive = e.shiftKey;
      gesture.anchorX = e.clientX;
      gesture.anchorVal = row.get();
    }
    if (e.shiftKey) {
      const fine = ((e.clientX - gesture.anchorX) / Math.max(rect.width, 1)) * (row.max - row.min) * 0.15;
      applyValue(gesture.anchorVal + fine, step, true);
      clearStretch();
      return;
    }
    const ratio = clamp((e.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
    applyValue(row.min + ratio * (row.max - row.min), step, true);
    const px = rubberStretch(rect, e.clientX);
    if (px) {
      track.style.transform = `translateX(${px.toFixed(2)}px)`;
    } else {
      clearStretch();
    }
  });

  const endGesture = (committed: boolean, clientX: number) => {
    if (!gesture) return;
    const g = gesture;
    gesture = null;
    track.removeAttribute("data-dragging");
    clearStretch();
    if (g.moved) {
      if (committed) {
        row.commit?.();
        ctx.refresh();
      }
      return;
    }
    if (!committed) return;
    if (g.onVal) {
      startEdit();
      return;
    }
    if (g.pointerType === "touch") return;
    track.setAttribute("data-jump", "");
    const ratio = clamp((clientX - g.rect.left) / Math.max(g.rect.width, 1), 0, 1);
    applyValue(row.min + ratio * (row.max - row.min), step, false);
    row.commit?.();
    window.setTimeout(() => track.removeAttribute("data-jump"), 180);
  };

  track.addEventListener("pointerup", (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    endGesture(true, e.clientX);
  });

  track.addEventListener("pointercancel", (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    endGesture(false, e.clientX);
  });

  track.addEventListener("dblclick", (e) => {
    if (editing) return;
    const target = e.target as Node | null;
    if (target && valWrap.contains(target)) return;
    e.preventDefault();
    ctx.resetRow(row);
  });

  track.addEventListener("keydown", (e) => {
    if (editing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      startEdit();
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      e.stopPropagation();
      applyValue(row.min, step, false);
      row.commit?.();
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      e.stopPropagation();
      applyValue(row.max, step, false);
      row.commit?.();
      return;
    }
    const dir =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -1
          : 0;
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const deltaStep = !isFrames && e.altKey ? step * 0.1 : step;
    const mult = e.shiftKey ? 10 : 1;
    applyValue(row.get() + dir * deltaStep * mult, deltaStep, false);
    row.commit?.();
  });

  let lastVal = Number.NaN;
  let lastDirty: boolean | null = null;

  ctx.watch(() => {
    const v = row.get();
    const dirty = ctx.isDirty(row);
    if (v !== lastVal) {
      lastVal = v;
      const formatted = formatNumber(step, v);
      if (numEl.textContent !== formatted) numEl.textContent = formatted;
      if (msEl) {
        const ms = `${Math.round((v / fps) * 1000)}ms`;
        if (msEl.textContent !== ms) msEl.textContent = ms;
      }
      const o = at(origin);
      const p = at(v);
      track.style.setProperty("--lo", Math.min(o, p).toFixed(4));
      track.style.setProperty("--hi", Math.max(o, p).toFixed(4));
      track.style.setProperty("--p", p.toFixed(4));
      track.setAttribute("aria-valuenow", String(v));
      track.setAttribute("aria-valuetext", `${formatted}${unitText}`);
      updateDodge(p);
    }
    if (dirty !== lastDirty) {
      lastDirty = dirty;
      wrap.toggleAttribute("data-changed", dirty);
    }
  }, wrap);

  return wrap;
}
