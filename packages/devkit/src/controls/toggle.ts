import { attachTooltip } from "../tooltip";
import type { ControlContext, ToggleControl } from "./context";

export function buildToggleControl(row: ToggleControl, ctx: ControlContext): HTMLElement {
  const labId = ctx.nextId("l");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "odyn-toggle-row odyn-bar-row";
  btn.setAttribute("role", "switch");
  btn.setAttribute("aria-labelledby", labId);
  if (row.hint) {
    btn.setAttribute("aria-description", row.hint);
    ctx.onCleanup(attachTooltip(btn, row.hint, "", "left"));
  }

  const lab = document.createElement("span");
  lab.className = "odyn-bar-lab";
  lab.id = labId;
  lab.textContent = row.name;

  const track = document.createElement("span");
  track.className = "odyn-switch-track";
  track.setAttribute("aria-hidden", "true");
  const thumb = document.createElement("span");
  thumb.className = "odyn-switch-thumb";
  track.append(thumb);

  btn.append(lab, track);
  btn.addEventListener("click", () => {
    row.set(!row.get());
    ctx.refresh();
  });

  let lastChecked: boolean | null = null;
  let lastDirty: boolean | null = null;

  ctx.watch(() => {
    const checked = row.get();
    const dirty = ctx.isDirty(row);
    if (checked !== lastChecked) {
      lastChecked = checked;
      btn.setAttribute("aria-checked", String(checked));
    }
    if (dirty !== lastDirty) {
      lastDirty = dirty;
      btn.toggleAttribute("data-changed", dirty);
    }
  }, btn);

  return btn;
}
