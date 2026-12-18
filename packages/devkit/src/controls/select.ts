import { icon } from "../icons";
import { attachTooltip } from "../tooltip";
import type { ChoiceControl, ControlContext } from "./context";

export function buildSelectControl(
  row: ChoiceControl,
  ctx: ControlContext,
  registerCleanup: (fn: () => void) => void = ctx.onCleanup,
): HTMLElement {
  const labId = ctx.nextId("l");
  const textId = ctx.nextId("v");
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "odyn-pick odyn-bar-row";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-labelledby", `${labId} ${textId}`);
  if (row.hint) {
    trigger.setAttribute("aria-description", row.hint);
    registerCleanup(attachTooltip(trigger, row.hint, "", "left"));
  }

  const lab = document.createElement("span");
  lab.className = "odyn-bar-lab";
  lab.id = labId;
  lab.textContent = row.name;
  trigger.append(lab);

  const right = document.createElement("span");
  right.className = "odyn-pick-val";
  const text = document.createElement("span");
  text.id = textId;
  right.append(text);
  right.insertAdjacentHTML("beforeend", icon("chev"));
  trigger.append(right);

  const show = () => {
    if (ctx.getOpenPopup()?.trigger === trigger) {
      ctx.closeOpen(true);
      return;
    }
    ctx.closeOpen();
    const listId = ctx.nextId("m");
    const options = row.options();
    const list = document.createElement("div");
    list.className = "odyn-menu";
    list.setAttribute("role", "listbox");
    list.id = listId;
    list.tabIndex = -1;
    list.setAttribute("aria-label", row.name);

    const nodes: HTMLDivElement[] = options.map((o, i) => {
      const node = document.createElement("div");
      node.setAttribute("role", "option");
      node.id = `${listId}-${i}`;
      node.setAttribute("aria-selected", String(o.value === row.get()));
      if (o.disabled) node.setAttribute("aria-disabled", "true");
      const label = document.createElement("span");
      label.textContent = o.text;
      node.append(label);
      if (o.note) {
        const note = document.createElement("span");
        note.className = "odyn-opt-note";
        note.textContent = o.note;
        node.append(note);
      }
      node.insertAdjacentHTML("beforeend", icon("tick", "odyn-tick"));
      node.addEventListener("pointermove", () => {
        if (!o.disabled && active !== i) mark(i, false);
      });
      node.addEventListener("click", () => pickAt(i));
      return node;
    });
    list.append(...nodes);

    if (row.upload) {
      const sep = document.createElement("hr");
      sep.setAttribute("role", "separator");
      const act = document.createElement("div");
      act.setAttribute("role", "option");
      act.id = `${listId}-up`;
      act.className = "odyn-act";
      act.setAttribute("aria-selected", "false");
      act.innerHTML = `${icon("upload")}<span>Upload file…</span>`;
      const idx = nodes.length;
      act.addEventListener("pointermove", () => {
        if (active !== idx) mark(idx, false);
      });
      act.addEventListener("click", () => pickAt(idx));
      nodes.push(act);
      list.append(sep, act);
    }

    let active = Math.max(
      0,
      options.findIndex((o) => o.value === row.get()),
    );
    let typed = "";
    let typedAt = 0;

    const pickAt = (i: number) => {
      if (i >= options.length) {
        ctx.closeOpen(true);
        row.upload?.();
        return;
      }
      if (options[i]?.disabled) return;
      if (row.get() !== options[i].value) row.set(options[i].value);
      ctx.refresh();
      ctx.closeOpen(true);
    };

    const mark = (i: number, scrollInto = true) => {
      active = i;
      nodes.forEach((n, j) => n.toggleAttribute("data-active", j === i));
      if (nodes[i]) {
        list.setAttribute("aria-activedescendant", nodes[i].id);
        if (scrollInto) nodes[i].scrollIntoView({ block: "nearest" });
      }
    };

    const usable = (i: number) => i >= options.length || !options[i]?.disabled;

    list.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        ctx.closeOpen(true);
        return;
      }
      if (e.key === "Tab") {
        ctx.closeOpen(true);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pickAt(active);
        return;
      }
      const delta = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (delta) {
        e.preventDefault();
        let i = active;
        do i = (i + delta + nodes.length) % nodes.length;
        while (!usable(i) && i !== active);
        mark(i);
        return;
      }
      if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        mark(e.key === "Home" ? 0 : nodes.length - 1);
        return;
      }
      if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const now = performance.now();
        typed = now - typedAt > 1000 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
        typedAt = now;
        const from = typed.length === 1 ? active + 1 : active;
        for (let k = 0; k < options.length; k++) {
          const i = (from + k) % options.length;
          if (!options[i].disabled && options[i].text.toLowerCase().startsWith(typed)) {
            mark(i);
            break;
          }
        }
      }
    });

    list.style.minWidth = `${Math.max(trigger.offsetWidth, 168)}px`;
    ctx.openPopup(list, trigger);
    trigger.setAttribute("aria-controls", listId);
    mark(active);
    if (typeof matchMedia === "undefined" || matchMedia("(pointer: fine)").matches) {
      list.focus({ preventScroll: true });
    }
  };

  trigger.addEventListener("click", show);
  trigger.addEventListener("dblclick", (e) => {
    e.preventDefault();
    ctx.resetRow(row);
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    show();
  });

  ctx.watch(() => {
    const opt = row.options().find((x) => x.value === row.get());
    const t = opt ? opt.text : (row.fallback ?? row.get());
    if (text.textContent !== t) text.textContent = t;
    trigger.disabled = !!row.disabled?.();
    trigger.toggleAttribute("data-changed", ctx.isDirty(row));
  }, trigger);

  return trigger;
}
