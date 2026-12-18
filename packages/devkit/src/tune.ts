import { buildColorControl } from "./controls/color";
import {
  clamp,
  copyText,
  DEFAULT_CURVES,
  DEFAULT_FPS,
  formatNumber,
  isTypingTarget,
  nextId,
  settle,
  textWidth,
  type ActionItem,
  type ActionsControl,
  type BoardRef,
  type CardSpec,
  type ChoiceControl,
  type ChoiceOption,
  type ClockBridge,
  type ColorControl,
  type ControlContext,
  type ControlSpec,
  type CreateTuneOptions,
  type CurveControl,
  type FramesControl,
  type NoteControl,
  type PopupRef,
  type RangeControl,
  type TileItem,
  type TilesControl,
  type ToggleControl,
  type TogglesControl,
  type TuneHandle,
  type TuneMode,
  type TuneTheme,
} from "./controls/context";
import { buildFolder, type FolderHandle } from "./controls/folder";
import { buildMultiToggleControl, buildSegmentedControl } from "./controls/segmented";
import { buildSelectControl } from "./controls/select";
import { buildSliderControl } from "./controls/slider";
import { buildToggleControl } from "./controls/toggle";
import { icon } from "./icons";
import { drafts, postBoard, serializeBoardQuery, tuneDraft, type BoardValues } from "./shape";
import { injectDevkitStyle } from "./styles";
import { attachTooltip, hideTooltip } from "./tooltip";

export {
  copyText,
  DEFAULT_CURVES,
  DEFAULT_FPS,
  type ActionItem,
  type ActionsControl,
  type BoardRef,
  type CardSpec,
  type ChoiceControl,
  type ChoiceOption,
  type ClockBridge,
  type ColorControl,
  type ControlSpec,
  type CreateTuneOptions,
  type CurveControl,
  type FramesControl,
  type NoteControl,
  type RangeControl,
  type TileItem,
  type TilesControl,
  type ToggleControl,
  type TogglesControl,
  type TuneHandle,
  type TuneMode,
  type TuneTheme,
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function createTune(opts: CreateTuneOptions): TuneHandle {
  injectDevkitStyle();
  const mode: TuneMode = opts.mode ?? "studio";
  const storageKey = opts.storageKey ?? `odyn:panel:${opts.id}:closed`;
  const focusKey = `odyn:panel:${opts.id}:focus`;
  const root = document.createElement("aside");
  root.className = "odyn-panel";
  root.setAttribute("aria-label", opts.title);
  root.setAttribute("data-lenis-prevent", "");
  let themeMode: TuneTheme = opts.theme ?? "dark";
  let themeObserver: MutationObserver | null = null;
  const resolveTheme = (t: TuneTheme): "dark" | "light" | "system" => {
    if (t !== "inherit") return t;
    const host = document.documentElement.dataset.theme;
    return host === "light" ? "light" : "dark";
  };
  const setResolvedTheme = (next: "dark" | "light" | "system") => {
    const changed = root.dataset.theme && root.dataset.theme !== next;
    if (changed) root.classList.add("odyn-no-trans");
    root.dataset.theme = next;
    if (activePopup) activePopup.el.dataset.theme = next;
    if (changed) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => root.classList.remove("odyn-no-trans"));
      });
    }
  };
  const applyTheme = (t: TuneTheme) => {
    themeMode = t;
    setResolvedTheme(resolveTheme(t));
    themeObserver?.disconnect();
    themeObserver = null;
    if (t === "inherit" && typeof MutationObserver !== "undefined") {
      themeObserver = new MutationObserver(() => {
        const next = resolveTheme("inherit");
        if (root.dataset.theme !== next) setResolvedTheme(next);
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
  };
  if (opts.side === "start") root.dataset.side = "start";
  if (opts.dock === "bottom") root.dataset.dock = "bottom";
  const draggable = opts.draggable ?? mode === "dev";
  if (draggable) root.dataset.draggable = "";

  const cleanups: (() => void)[] = [() => themeObserver?.disconnect()];
  const watchers: { fn: () => void; owner: Node; live: boolean }[] = [];
  const watch = (fn: () => void, owner: Node) => {
    watchers.push({ fn, owner, live: false });
  };

  let activePopup: PopupRef | null = null;
  const closeOpen = (refocus = false) => {
    if (!activePopup) return;
    const { el, trigger } = activePopup;
    activePopup = null;
    el.remove();
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-controls");
    if (refocus) trigger.focus({ preventScroll: true });
  };

  const onDocPointerDown = (e: PointerEvent) => {
    if (!activePopup) return;
    const target = e.target as Node | null;
    if (target && (activePopup.el.contains(target) || activePopup.trigger.contains(target))) return;
    closeOpen(false);
  };
  document.addEventListener("pointerdown", onDocPointerDown, true);
  cleanups.push(() => document.removeEventListener("pointerdown", onDocPointerDown, true));

  const placePopup = (popup: HTMLElement, trigger: HTMLElement) => {
    const vv = window.visualViewport;
    const vpLeft = vv?.offsetLeft ?? 0;
    const vpTop = vv?.offsetTop ?? 0;
    const vpW = vv?.width ?? window.innerWidth;
    const vpH = vv?.height ?? window.innerHeight;
    const r = trigger.getBoundingClientRect();
    const w = popup.offsetWidth;
    const h = popup.offsetHeight;
    let x = r.right - w;
    if (x < vpLeft + 8) x = r.left;
    x = clamp(x, vpLeft + 8, Math.max(vpLeft + 8, vpLeft + vpW - w - 8));
    let y = r.bottom + 6;
    if (y + h > vpTop + vpH - 8 && r.top - h - 6 >= vpTop + 8) y = r.top - h - 6;
    y = clamp(y, vpTop + 8, Math.max(vpTop + 8, vpTop + vpH - h - 8));
    popup.style.left = `${Math.round(x)}px`;
    popup.style.top = `${Math.round(y)}px`;
  };

  const openPopup = (popup: HTMLElement, trigger: HTMLElement) => {
    popup.dataset.theme = resolveTheme(themeMode);
    document.body.append(popup);
    placePopup(popup, trigger);
    trigger.setAttribute("aria-expanded", "true");
    activePopup = { el: popup, trigger };
  };

  if (window.visualViewport) {
    const vv = window.visualViewport;
    const onVv = () => {
      if (activePopup) placePopup(activePopup.el, activePopup.trigger);
    };
    vv.addEventListener("resize", onVv);
    vv.addEventListener("scroll", onVv);
    cleanups.push(() => {
      vv.removeEventListener("resize", onVv);
      vv.removeEventListener("scroll", onVv);
    });
  }

  let cachedDefaults: BoardValues | null = null;
  let rafPending = 0;

  const refresh = () => {
    if (rafPending) {
      cancelAnimationFrame(rafPending);
      rafPending = 0;
    }
    cachedDefaults = opts.readDefaults ? opts.readDefaults() : null;
    for (let i = watchers.length - 1; i >= 0; i--) {
      const w = watchers[i];
      if (w.owner.isConnected) w.live = true;
      else if (w.live) watchers.splice(i, 1);
    }
    for (const w of watchers) w.fn();
    cachedDefaults = null;
  };

  const scheduleRefresh = () => {
    if (rafPending) return;
    rafPending = requestAnimationFrame(() => {
      rafPending = 0;
      refresh();
    });
  };
  cleanups.push(() => {
    if (rafPending) {
      cancelAnimationFrame(rafPending);
      rafPending = 0;
    }
  });

  const rowsByName = new Map<string, ControlSpec>();
  const rowsByKey = new Map<string, ControlSpec>();
  const rowDom: { el: HTMLElement; searchText: string; cardTitle: string; spec: ControlSpec }[] = [];
  const adaptiveSlots: { slot: HTMLDivElement; row: ChoiceControl; dispose: (() => void)[] }[] = [];

  const getDefaultFor = (key?: string) => {
    if (!key) return;
    if (cachedDefaults) return cachedDefaults[key];
    return opts.readDefaults?.()[key];
  };

  const isDirty = (spec: ControlSpec): boolean => {
    const dynamicDefault = getDefaultFor(spec.key);
    if (spec.kind === "range" || spec.kind === "frames") {
      const base = typeof dynamicDefault === "number" ? dynamicDefault : spec.defaultValue;
      return base !== undefined && spec.get() !== base;
    }
    if (spec.kind === "choice" || spec.kind === "curve" || spec.kind === "color") {
      const base = typeof dynamicDefault === "string" ? dynamicDefault : spec.defaultValue;
      return base !== undefined && spec.get() !== base;
    }
    if (spec.kind === "toggle") {
      const base =
        typeof dynamicDefault === "boolean"
          ? dynamicDefault
          : typeof dynamicDefault === "number"
            ? !!dynamicDefault
            : spec.defaultValue;
      return base !== undefined && spec.get() !== base;
    }
    return false;
  };

  const resetRow = (spec: ControlSpec) => {
    const dynamicDefault = getDefaultFor(spec.key);
    if (spec.kind === "range" || spec.kind === "frames") {
      const base = typeof dynamicDefault === "number" ? dynamicDefault : spec.defaultValue;
      if (base !== undefined) {
        spec.set(base);
        spec.commit?.();
        refresh();
      }
    } else if (spec.kind === "choice" || spec.kind === "curve") {
      const base = typeof dynamicDefault === "string" ? dynamicDefault : spec.defaultValue;
      if (base !== undefined) {
        spec.set(base);
        refresh();
      }
    } else if (spec.kind === "color") {
      const base = typeof dynamicDefault === "string" ? dynamicDefault : spec.defaultValue;
      if (base !== undefined) {
        spec.set(base);
        spec.commit?.();
        refresh();
      }
    } else if (spec.kind === "toggle") {
      const base =
        typeof dynamicDefault === "boolean"
          ? dynamicDefault
          : typeof dynamicDefault === "number"
            ? !!dynamicDefault
            : spec.defaultValue;
      if (base !== undefined) {
        spec.set(base);
        refresh();
      }
    }
  };

  const applyScaledFrames = (row: FramesControl, prev: number, next: number) => {
    if (!row.scales?.length || prev <= 0 || next <= 0) return;
    const ratio = next / prev;
    for (const targetKey of row.scales) {
      const linked = rowsByKey.get(targetKey);
      if (linked && (linked.kind === "frames" || linked.kind === "range")) {
        const step = linked.kind === "frames" ? (linked.step ?? 1) : linked.step;
        linked.set(settle(linked.min, linked.max, step, linked.get() * ratio));
      }
    }
  };

  const live = document.createElement("span");
  live.className = "odyn-sr";
  live.setAttribute("role", "status");

  const statusEl = document.createElement("p");
  statusEl.className = "odyn-status";
  statusEl.setAttribute("role", "status");

  const ctx: ControlContext = {
    nextId,
    watch,
    refresh,
    scheduleRefresh,
    onCleanup: (fn) => cleanups.push(fn),
    isDirty,
    resetRow,
    applyScaledFrames,
    getOpenPopup: () => activePopup,
    openPopup,
    closeOpen,
  };

  const buildTiles = (row: TilesControl) => {
    const grid = document.createElement("div");
    grid.className = "odyn-tiles";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", row.name);
    type TileRef = {
      btn: HTMLButtonElement;
      pics: [HTMLImageElement, HTMLImageElement];
      front: number;
      src: string;
      name: HTMLSpanElement;
    };
    const made = new Map<string, TileRef>();
    let order = "";

    const swapPic = (ref: TileRef, url: string) => {
      const [a, b] = ref.pics;
      if (!url) {
        a.removeAttribute("data-on");
        b.removeAttribute("data-on");
        return;
      }
      const back = 1 - ref.front;
      const incoming = ref.pics[back];
      const outgoing = ref.pics[ref.front];
      const first = !outgoing.hasAttribute("data-on");
      const show = () => {
        if (ref.src !== url) return;
        incoming.setAttribute("data-on", "");
        if (first) {
          incoming.removeAttribute("data-fade");
        } else {
          outgoing.setAttribute("data-under", "");
          incoming.setAttribute("data-fade", "");
          window.setTimeout(() => {
            outgoing.removeAttribute("data-on");
            outgoing.removeAttribute("data-under");
          }, 220);
        }
        ref.front = back;
      };
      incoming.onload = show;
      incoming.src = url;
      if (incoming.complete && incoming.naturalWidth > 0) show();
    };

    watch(() => {
      const items = row.items();
      const nextOrder = items.map((x) => x.value).join("\0");
      if (nextOrder !== order) {
        order = nextOrder;
        const nodes: HTMLButtonElement[] = [];
        for (const item of items) {
          let ref = made.get(item.value);
          if (!ref) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "odyn-tile";
            const shot = document.createElement("span");
            shot.className = "odyn-tile-shot";
            if (item.clear) shot.dataset.clear = "";
            const p0 = document.createElement("img");
            const p1 = document.createElement("img");
            p0.alt = "";
            p1.alt = "";
            shot.append(p0, p1);
            const check = document.createElement("span");
            check.className = "odyn-tile-check";
            check.setAttribute("aria-hidden", "true");
            check.innerHTML = icon("tick");
            shot.append(check);
            const name = document.createElement("span");
            name.className = "odyn-tile-name";
            btn.append(shot, name);
            btn.addEventListener("click", () => {
              row.set(item.value);
              refresh();
            });
            ref = { btn, pics: [p0, p1], front: 0, src: "", name };
            made.set(item.value, ref);
          }
          nodes.push(ref.btn);
        }
        grid.replaceChildren(...nodes);
      }
      const aspect = typeof row.aspect === "function" ? row.aspect() : row.aspect;
      if (aspect) grid.style.setProperty("--odyn-tile-aspect", String(aspect));
      const off = !!row.disabled?.();
      for (const item of items) {
        const ref = made.get(item.value)!;
        ref.btn.setAttribute("aria-pressed", String(row.get(item.value)));
        ref.btn.disabled = off;
        if (ref.name.textContent !== item.text) ref.name.textContent = item.text;
        const src = row.src?.(item.value) ?? "";
        if (ref.src !== src) {
          ref.src = src;
          swapPic(ref, src);
        }
      }
    }, grid);
    return grid;
  };

  const buildActions = (items: ActionItem[]) => {
    const wrap = document.createElement("div");
    wrap.className = "odyn-actions";
    for (const item of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "odyn-btn";
      if (item.tone) b.dataset.tone = item.tone;
      if (item.keys) b.setAttribute("aria-keyshortcuts", item.keys);
      b.innerHTML = `${item.icon ? icon(item.icon, "odyn-btn-icon") : ""}<span class="odyn-spin" aria-hidden="true"></span>${icon("tick", "odyn-btn-done")}<span class="odyn-btn-text"></span>`;
      if (item.key) {
        const kbd = document.createElement("kbd");
        kbd.textContent = item.key;
        b.append(kbd);
      }
      const text = b.querySelector<HTMLSpanElement>(".odyn-btn-text")!;
      const label = () => (typeof item.text === "function" ? item.text() : item.text);
      watch(() => {
        if (b.dataset.state) return;
        const t = label();
        if (text.textContent !== t) text.textContent = t;
        b.disabled = !!item.disabled?.();
      }, b);
      b.addEventListener("click", async () => {
        if (b.dataset.state || b.disabled) return;
        const was = label();
        b.dataset.state = "wait";
        let shownAt = 0;
        const timer = window.setTimeout(() => {
          shownAt = performance.now();
          b.dataset.state = "busy";
        }, 150);
        let err: unknown = null;
        try {
          await item.run((msg) => {
            text.textContent = msg;
          });
        } catch (e) {
          err = e;
        }
        clearTimeout(timer);
        if (shownAt) {
          const wait = Math.max(0, 300 - (performance.now() - shownAt));
          if (wait > 0) await new Promise<void>((r) => setTimeout(r, wait));
        }
        b.dataset.state = err ? "fail" : "done";
        text.textContent = err ? "Failed" : item.done;
        live.textContent = err ? `${was} failed` : item.done;
        if (err) {
          statusEl.textContent =
            err instanceof Error ? err.message : typeof err === "string" ? err : "Save failed";
          statusEl.dataset.tone = "warn";
        }
        window.setTimeout(() => {
          delete b.dataset.state;
          live.textContent = "";
          refresh();
        }, 1400);
      });
      wrap.append(b);
    }
    return wrap;
  };

  const buildNote = (row: NoteControl) => {
    const p = document.createElement("p");
    p.className = "odyn-note";
    const text = document.createElement("span");
    const warn = document.createElement("span");
    warn.className = "odyn-note-warn";
    p.append(text, warn);
    watch(() => {
      const t = row.text();
      const w = row.warn?.() ?? "";
      if (text.textContent !== t) text.textContent = t;
      if (warn.textContent !== w) warn.textContent = w;
    }, p);
    return p;
  };

  const buildLabeledSegRow = (
    row: ChoiceControl | TogglesControl,
    registerCleanup: (fn: () => void) => void = (fn) => cleanups.push(fn),
  ) => {
    const labId = nextId("l");
    const lab = document.createElement("span");
    lab.className = "odyn-lab";
    lab.id = labId;
    lab.textContent = row.name;
    if (row.hint) registerCleanup(attachTooltip(lab, row.hint, "", "left"));
    lab.addEventListener("dblclick", () => resetRow(row));
    const ctrl =
      row.kind === "choice"
        ? buildSegmentedControl(row, labId, ctx, registerCleanup)
        : buildMultiToggleControl(row, labId, ctx);
    const wrap = document.createElement("div");
    wrap.className = "odyn-row";
    wrap.append(lab, ctrl);
    watch(() => {
      wrap.toggleAttribute("data-changed", isDirty(row));
    }, wrap);
    return wrap;
  };

  const buildRow = (row: ControlSpec, cardTitle: string) => {
    rowsByName.set(row.name, row);
    if (row.key) rowsByKey.set(row.key, row);

    let el: HTMLElement;
    if (row.kind === "tiles") {
      el = buildTiles(row);
    } else if (row.kind === "actions") {
      el = buildActions(row.items);
    } else if (row.kind === "note") {
      el = buildNote(row);
    } else if (row.kind === "range" || row.kind === "frames") {
      el = buildSliderControl(row, ctx);
    } else if (row.kind === "toggle") {
      el = buildToggleControl(row, ctx);
    } else if (row.kind === "color") {
      el = buildColorControl(row, ctx);
    } else if (row.kind === "toggles") {
      el = buildLabeledSegRow(row);
    } else if (row.kind === "curve") {
      const curves = row.curves ?? DEFAULT_CURVES;
      const choice: ChoiceControl = {
        kind: "choice",
        key: row.key,
        name: row.name,
        hint: row.hint,
        menu: true,
        defaultValue: row.defaultValue,
        options: () => curves.map((c) => ({ value: c, text: c })),
        get: row.get,
        set: row.set,
      };
      el = buildSelectControl(choice, ctx);
    } else if (row.menu) {
      el = buildSelectControl(row, ctx);
    } else {
      const slot = document.createElement("div");
      slot.className = "odyn-slot";
      adaptiveSlots.push({ slot, row, dispose: [] });
      el = slot;
    }

    rowDom.push({
      el,
      searchText: `${cardTitle} ${row.name} ${row.key ?? ""}`.toLowerCase(),
      cardTitle,
      spec: row,
    });
    return el;
  };

  const valueSummary = (name: string): string => {
    const row = rowsByName.get(name) ?? rowsByKey.get(name);
    if (!row) return "";
    if (row.kind === "range") return `${formatNumber(row.step, row.get())}${row.unit ?? ""}`;
    if (row.kind === "frames") return `${row.get()}f`;
    if (row.kind === "curve") return row.get();
    if (row.kind === "toggle") return row.get() ? "On" : "Off";
    if (row.kind === "color") {
      const v = row.get().replace("#", "").toLowerCase();
      const found = row.presets.find(([h]) => h.replace("#", "").toLowerCase() === v);
      return found ? found[1] : `#${v.toUpperCase()}`;
    }
    if (row.kind === "choice") {
      const opt = row.options().find((o) => o.value === row.get());
      return opt ? opt.short || opt.text : (row.fallback ?? row.get());
    }
    return "";
  };

  const shut = new Set<string>(readJSON<string[]>(storageKey, opts.closed ?? []));
  let focusOne = readJSON<boolean>(focusKey, false);

  const grab = document.createElement("button");
  grab.type = "button";
  grab.className = "odyn-grab";
  grab.setAttribute("aria-label", "Toggle panel");
  root.append(grab);

  const top = document.createElement("div");
  top.className = "odyn-top";
  if (opts.boards && opts.boards.length > 1) {
    const sel = document.createElement("select");
    sel.className = "odyn-board-select";
    sel.setAttribute("aria-label", "Switch tuning board");
    for (const b of opts.boards) {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.title;
      if (b.id === opts.id) opt.selected = true;
      sel.append(opt);
    }
    sel.addEventListener("change", () => {
      const hit = opts.boards?.find((b) => b.id === sel.value);
      hit?.onSelect();
    });
    top.append(sel);
  } else {
    const heading = document.createElement("h2");
    heading.className = "odyn-title";
    heading.textContent = opts.title;
    top.append(heading);
  }

  const movedCount = () => rowDom.filter((r) => isDirty(r.spec)).length;
  const tracksDirty = () =>
    !!opts.readDefaults || rowDom.some((r) => "defaultValue" in r.spec && r.spec.defaultValue !== undefined);

  const { onSave, readBoard, onReset, link } = opts;

  if (mode === "dev") {
    if (onSave && readBoard) {
      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "odyn-btn odyn-save";
      saveBtn.textContent = "Save";
      let saving = false;
      saveBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (saving || saveBtn.disabled) return;
        saving = true;
        saveBtn.disabled = true;
        saveBtn.textContent = "…";
        try {
          await onSave(readBoard());
          saveBtn.textContent = "Saved";
          statusEl.textContent = "";
          delete statusEl.dataset.tone;
          refresh();
        } catch (err) {
          saveBtn.textContent = "Failed";
          statusEl.textContent = err instanceof Error ? err.message : "Save failed";
          statusEl.dataset.tone = "warn";
        }
        window.setTimeout(() => {
          saving = false;
          saveBtn.textContent = "Save";
          refresh();
        }, 1000);
      });
      watch(() => {
        if (!saving) saveBtn.disabled = tracksDirty() && movedCount() === 0;
      }, saveBtn);
      top.append(saveBtn);
    }
    if (readBoard) {
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "odyn-btn odyn-copy";
      copyBtn.textContent = "Copy";
      let copyTimer = 0;
      copyBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const current = readBoard();
        const base = opts.readDefaults?.() ?? {};
        const diff: BoardValues = {};
        for (const [k, v] of Object.entries(current)) {
          if (v !== base[k]) diff[k] = v;
        }
        const payload = Object.keys(diff).length ? diff : current;
        const ok = await copyText(JSON.stringify(payload, null, 2));
        copyBtn.textContent = ok
          ? Object.keys(diff).length
            ? `Copied ${Object.keys(diff).length}`
            : "Copied"
          : "Failed";
        if (!ok) {
          statusEl.textContent = "Clipboard unavailable";
          statusEl.dataset.tone = "warn";
        }
        clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 1000);
      });
      top.append(copyBtn);
    }
  } else if (link || readBoard) {
    const copyLinkBtn = document.createElement("button");
    copyLinkBtn.type = "button";
    copyLinkBtn.className = "odyn-iconbtn";
    copyLinkBtn.setAttribute("aria-label", "Copy link");
    copyLinkBtn.innerHTML = icon("link");
    let timer = 0;
    copyLinkBtn.addEventListener("click", async () => {
      const href = link
        ? link()
        : serializeBoardQuery(readBoard ? readBoard() : {}, opts.readDefaults?.() ?? {});
      const ok = await copyText(href);
      if (ok) {
        copyLinkBtn.innerHTML = icon("tick");
        live.textContent = "Link copied";
      } else {
        live.textContent = "Could not copy link";
        statusEl.textContent = "Clipboard unavailable";
        statusEl.dataset.tone = "warn";
      }
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        copyLinkBtn.innerHTML = icon("link");
        live.textContent = "";
      }, 1400);
    });
    cleanups.push(attachTooltip(copyLinkBtn, "Copy link", "", "below"));
    top.append(copyLinkBtn);
  }

  if (onReset) {
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "odyn-iconbtn odyn-reset";
    resetBtn.setAttribute("aria-label", "Reset to defaults");
    resetBtn.innerHTML = icon("reset");
    let turns = 0;
    resetBtn.addEventListener("click", () => {
      turns -= 360;
      const svg = resetBtn.querySelector("svg");
      if (svg) svg.style.transform = `rotate(${turns}deg)`;
      onReset();
      refresh();
    });
    cleanups.push(attachTooltip(resetBtn, "Reset", "", "below"));
    top.append(resetBtn);
  }

  const foldBtn = document.createElement("button");
  foldBtn.type = "button";
  foldBtn.className = "odyn-iconbtn odyn-fold";
  foldBtn.setAttribute("aria-expanded", "true");
  foldBtn.setAttribute("aria-label", "Collapse panel");
  foldBtn.innerHTML = icon("chev");

  const panelBody = document.createElement("div");
  panelBody.className = "odyn-panel-collapse";
  const panelClip = document.createElement("div");
  panelClip.className = "odyn-panel-clip";
  panelBody.append(panelClip);

  const fold = (on: boolean) => {
    closeOpen();
    hideTooltip();
    root.toggleAttribute("data-folded", on);
    foldBtn.setAttribute("aria-expanded", String(!on));
    foldBtn.setAttribute("aria-label", on ? "Expand panel" : "Collapse panel");
    panelBody.inert = on;
  };
  foldBtn.addEventListener("click", () => fold(!root.hasAttribute("data-folded")));

  const currentTranslateY = () => {
    const raw = getComputedStyle(root).transform;
    if (!raw || raw === "none") return 0;
    const m = raw.match(/matrix\([^,]+,[^,]+,[^,]+,[^,]+,[^,]+,\s*([^)]+)\)/);
    return m ? Number.parseFloat(m[1]) || 0 : 0;
  };

  let sheetDrag: {
    id: number;
    startY: number;
    baseY: number;
    closedY: number;
    wasFolded: boolean;
    moved: boolean;
    lastY: number;
    samples: { y: number; t: number }[];
    target: HTMLElement;
  } | null = null;

  const beginSheetDrag = (e: PointerEvent, target: HTMLElement) => {
    if (e.button !== 0 || window.innerWidth > 560) return;
    if (target === top && (e.target as HTMLElement).closest("button, select, input")) return;
    e.preventDefault();
    const baseY = currentTranslateY();
    const padBottom = Number.parseFloat(getComputedStyle(root).paddingBottom) || 32;
    const headH = grab.offsetHeight + top.offsetHeight;
    const closedY = Math.max(80, root.offsetHeight - headH - padBottom);
    root.setAttribute("data-sheet-drag", "");
    root.style.transform = `translateY(${baseY.toFixed(1)}px)`;
    sheetDrag = {
      id: e.pointerId,
      startY: e.clientY,
      baseY,
      closedY,
      wasFolded: root.hasAttribute("data-folded"),
      moved: false,
      lastY: baseY,
      samples: [{ y: e.clientY, t: e.timeStamp }],
      target,
    };
    target.setPointerCapture(e.pointerId);
  };

  const moveSheetDrag = (e: PointerEvent) => {
    if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
    const rawDy = e.clientY - sheetDrag.startY;
    if (!sheetDrag.moved && Math.abs(rawDy) < 4) return;
    sheetDrag.moved = true;
    const now = e.timeStamp;
    sheetDrag.samples.push({ y: e.clientY, t: now });
    while (sheetDrag.samples.length > 2 && now - sheetDrag.samples[0].t > 90) {
      sheetDrag.samples.shift();
    }
    const raw = sheetDrag.baseY + rawDy;
    let mapped = raw;
    if (raw < 0) {
      mapped = -Math.min(28, Math.abs(raw) * 0.18);
    } else if (raw > sheetDrag.closedY) {
      mapped = sheetDrag.closedY + Math.min(20, (raw - sheetDrag.closedY) * 0.16);
    }
    sheetDrag.lastY = mapped;
    root.style.transform = `translateY(${mapped.toFixed(1)}px)`;
  };

  const finishSheetDrag = (e: PointerEvent, committed: boolean) => {
    if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
    const g = sheetDrag;
    sheetDrag = null;
    root.removeAttribute("data-sheet-drag");
    const oldest = g.samples[0];
    const newest = g.samples[g.samples.length - 1];
    const dt = Math.max(1, newest.t - oldest.t);
    const vy = ((newest.y - oldest.y) / dt) * 1000;

    if (!g.moved) {
      root.style.removeProperty("transform");
      if (committed && g.target === grab) fold(!g.wasFolded);
      return;
    }

    let nextFolded = g.wasFolded;
    if (committed) {
      if (vy > 420) nextFolded = true;
      else if (vy < -420) nextFolded = false;
      else nextFolded = g.lastY > g.closedY * 0.42;
    }
    fold(nextFolded);
    root.style.removeProperty("transform");
  };

  const dragHandles: HTMLElement[] = [grab, top];
  for (const handleTarget of dragHandles) {
    handleTarget.addEventListener("pointerdown", (e) => beginSheetDrag(e, handleTarget));
    handleTarget.addEventListener("pointermove", moveSheetDrag);
    handleTarget.addEventListener("pointerup", (e) => finishSheetDrag(e, true));
    handleTarget.addEventListener("pointercancel", (e) => finishSheetDrag(e, false));
  }
  cleanups.push(
    attachTooltip(
      foldBtn,
      () => (root.hasAttribute("data-folded") ? "Expand" : "Collapse"),
      opts.foldKey ?? "",
      "below",
    ),
  );
  top.append(foldBtn);

  if (draggable) {
    let drag: { x: number; y: number; left: number; top: number; id: number } | null = null;
    top.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("button, select, input")) return;
      if (window.innerWidth <= 560) return;
      const rect = root.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top, id: e.pointerId };
      top.setPointerCapture(e.pointerId);
    });
    top.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const nx = clamp(
        drag.left + (e.clientX - drag.x),
        8,
        Math.max(8, window.innerWidth - root.offsetWidth - 8),
      );
      const ny = clamp(drag.top + (e.clientY - drag.y), 8, Math.max(8, window.innerHeight - 48));
      root.style.insetInlineEnd = "auto";
      root.style.insetBlockEnd = "auto";
      root.style.insetInlineStart = `${Math.round(nx)}px`;
      root.style.insetBlockStart = `${Math.round(ny)}px`;
    });
    const endDrag = () => {
      drag = null;
    };
    top.addEventListener("pointerup", endDrag);
    top.addEventListener("pointercancel", endDrag);
  }

  root.append(top, live, panelBody);

  const cardHandles: FolderHandle[] = [];

  const scroll = document.createElement("div");
  scroll.className = "odyn-scroll";

  let emptyEl: HTMLDivElement | null = null;
  const showSearch = opts.search ?? mode === "dev";
  if (showSearch) {
    const empty = document.createElement("div");
    empty.className = "odyn-empty";
    empty.hidden = true;
    const emptyText = document.createElement("p");
    const emptyClear = document.createElement("button");
    emptyClear.type = "button";
    emptyClear.className = "odyn-btn";
    emptyClear.textContent = "Clear search";
    empty.append(emptyText, emptyClear);
    emptyEl = empty;
    const tools = document.createElement("div");
    tools.className = "odyn-tools";
    const find = document.createElement("input");
    find.type = "search";
    find.className = "odyn-find";
    find.placeholder = "Find control…";
    find.enterKeyHint = "search";
    find.spellcheck = false;
    find.autocomplete = "off";
    find.setAttribute("autocapitalize", "none");
    find.setAttribute("autocorrect", "off");
    find.setAttribute("data-1p-ignore", "");
    find.setAttribute("data-lpignore", "true");
    find.setAttribute("aria-label", "Find control");
    const movedEl = document.createElement("span");
    movedEl.className = "odyn-moved";

    const mini = document.createElement("div");
    mini.className = "odyn-segmini";
    const toggleAllBtn = document.createElement("button");
    toggleAllBtn.type = "button";
    toggleAllBtn.innerHTML = icon("foldAll");
    toggleAllBtn.setAttribute("aria-label", "Fold or expand all groups");
    toggleAllBtn.addEventListener("click", () => {
      const anyOpen = cardHandles.some((c) => !c.el.hasAttribute("data-collapsed"));
      for (const c of cardHandles) {
        c.setClosed(anyOpen);
        if (anyOpen) shut.add(c.title);
        else shut.delete(c.title);
      }
      writeJSON(storageKey, [...shut]);
    });
    cleanups.push(attachTooltip(toggleAllBtn, "Fold / expand all", "", "below"));

    const focusBtn = document.createElement("button");
    focusBtn.type = "button";
    focusBtn.innerHTML = icon("target");
    focusBtn.setAttribute("aria-label", "Solo one group at a time");
    focusBtn.setAttribute("aria-pressed", String(focusOne));
    focusBtn.addEventListener("click", () => {
      focusOne = !focusOne;
      writeJSON(focusKey, focusOne);
      focusBtn.setAttribute("aria-pressed", String(focusOne));
      if (focusOne) {
        const firstOpen = cardHandles.find((c) => !c.el.hasAttribute("data-collapsed")) ?? cardHandles[0];
        for (const c of cardHandles) {
          const close = c !== firstOpen;
          c.setClosed(close);
          if (close) shut.add(c.title);
          else shut.delete(c.title);
        }
        writeJSON(storageKey, [...shut]);
      }
    });
    cleanups.push(attachTooltip(focusBtn, "Solo one group", "", "below"));
    mini.append(toggleAllBtn, focusBtn);
    tools.append(find, movedEl, mini);

    const applySearch = () => {
      const raw = find.value.trim();
      const q = raw.toLowerCase();
      let visibleTotal = 0;
      for (const item of rowDom) {
        const hidden = !!q && !item.searchText.includes(q);
        item.el.toggleAttribute("data-hidden", hidden);
        if (!hidden) visibleTotal++;
      }
      for (const card of cardHandles) {
        const visible = rowDom.some((r) => r.cardTitle === card.title && !r.el.hasAttribute("data-hidden"));
        card.el.toggleAttribute("data-empty", !!q && !visible);
        if (q && visible) card.setClosed(false);
        else if (!q) card.setClosed(shut.has(card.title));
      }
      const noHits = !!q && visibleTotal === 0;
      empty.hidden = !noHits;
      if (noHits) emptyText.textContent = `No controls match “${raw}”`;
    };

    find.addEventListener("input", applySearch);
    find.addEventListener("keydown", (e) => e.stopPropagation());
    emptyClear.addEventListener("click", () => {
      find.value = "";
      applySearch();
      find.focus();
    });

    watch(() => {
      const n = movedCount();
      const txt = n ? `${n} moved` : "";
      if (movedEl.textContent !== txt) movedEl.textContent = txt;
    }, movedEl);

    panelClip.append(tools);
  }

  if (opts.clock) {
    const clock = opts.clock;
    const speeds = clock.speeds ?? [1, 0.25, 0.1];
    const bar = document.createElement("div");
    bar.className = "odyn-clock";
    const label = document.createElement("span");
    label.className = "odyn-clock-label";
    label.textContent = "Motion clock";
    const speedBtn = document.createElement("button");
    speedBtn.type = "button";
    speedBtn.className = "odyn-btn";
    speedBtn.addEventListener("click", () => {
      const cur = clock.getSpeed();
      const idx = speeds.findIndex((s) => Math.abs(s - cur) < 0.001);
      clock.setSpeed(speeds[(idx + 1) % speeds.length]);
      refresh();
    });

    const pauseBtn = document.createElement("button");
    pauseBtn.type = "button";
    pauseBtn.className = "odyn-btn";
    const playGlyph = document.createElement("span");
    playGlyph.className = "odyn-glyph";
    playGlyph.innerHTML = icon("play");
    const pauseGlyph = document.createElement("span");
    pauseGlyph.className = "odyn-glyph";
    pauseGlyph.innerHTML = icon("pause");
    const pauseLabel = document.createElement("span");
    pauseBtn.append(playGlyph, pauseGlyph, pauseLabel);
    pauseBtn.addEventListener("click", () => {
      clock.setPaused(!clock.getPaused());
      refresh();
    });

    let lastSpeed = "";
    let lastPaused: boolean | null = null;
    watch(() => {
      const sp = `${clock.getSpeed()}×`;
      if (sp !== lastSpeed) {
        lastSpeed = sp;
        speedBtn.textContent = sp;
      }
      const paused = clock.getPaused();
      if (paused !== lastPaused) {
        lastPaused = paused;
        playGlyph.hidden = !paused;
        pauseGlyph.hidden = paused;
        pauseLabel.textContent = paused ? "Resume" : "Pause";
      }
    }, bar);

    bar.append(label, speedBtn, pauseBtn);
    panelClip.append(bar);
  }

  const updateScrollCue = () => {
    const more = scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 4;
    scroll.toggleAttribute("data-more", more);
  };
  scroll.addEventListener(
    "scroll",
    () => {
      closeOpen(false);
      updateScrollCue();
    },
    { passive: true },
  );
  const onWinResize = () => {
    closeOpen(false);
    updateScrollCue();
    if (window.innerWidth <= 560) {
      root.style.removeProperty("inset-inline-start");
      root.style.removeProperty("inset-inline-end");
      root.style.removeProperty("inset-block-start");
      root.style.removeProperty("inset-block-end");
    }
  };
  window.addEventListener("resize", onWinResize, { passive: true });
  cleanups.push(() => window.removeEventListener("resize", onWinResize));

  const visibleCards: CardSpec[] = [];
  for (const c of opts.cards) {
    if (c.modes && !c.modes.includes(mode)) continue;
    const rows = c.rows.filter((r) => !r.modes || r.modes.includes(mode));
    if (rows.length > 0) visibleCards.push({ ...c, rows });
  }

  for (const spec of visibleCards) {
    const builtRows = spec.rows.map((r) => buildRow(r, spec.title));
    const folder = buildFolder(
      spec,
      builtRows,
      () => {
        if (spec.summary?.length) {
          return spec.summary.map(valueSummary).filter(Boolean).join(" · ");
        }
        const n = spec.rows.filter(isDirty).length;
        return n ? `${n}` : "";
      },
      (closing, altKey) => {
        if (altKey) {
          for (const h of cardHandles) {
            h.setClosed(closing);
            if (closing) shut.add(h.title);
            else shut.delete(h.title);
          }
        } else {
          folder.setClosed(closing);
          if (closing) shut.add(spec.title);
          else {
            shut.delete(spec.title);
            if (focusOne) {
              for (const h of cardHandles) {
                if (h.title !== spec.title) {
                  h.setClosed(true);
                  shut.add(h.title);
                }
              }
            }
          }
        }
        writeJSON(storageKey, [...shut]);
        window.setTimeout(updateScrollCue, 220);
      },
      shut.has(spec.title),
      ctx,
    );
    scroll.append(folder.el);
    cardHandles.push(folder);
  }

  if (emptyEl) scroll.append(emptyEl);
  panelClip.append(scroll, statusEl);

  if (opts.stickyActions?.length) {
    const sticky = document.createElement("div");
    sticky.className = "odyn-sticky-foot";
    sticky.append(buildActions(opts.stickyActions));
    panelClip.append(sticky);
  }

  if (opts.foot) {
    const footEl = document.createElement("div");
    footEl.className = "odyn-foot";
    if (opts.foot.link) {
      const a = document.createElement("a");
      a.href = opts.foot.link[1];
      a.textContent = opts.foot.link[0];
      footEl.append(a);
    }
    const footNote = opts.foot.note;
    if (footNote) {
      const note = document.createElement("span");
      watch(() => {
        const t = footNote();
        if (note.textContent !== t) note.textContent = t;
      }, note);
      footEl.append(note);
    }
    panelClip.append(footEl);
  }

  const decideAdaptive = (
    entry: { slot: HTMLDivElement; row: ChoiceControl; dispose: (() => void)[] },
    fromObserver = false,
  ) => {
    const { slot, row } = entry;
    const width = slot.clientWidth;
    if (width === 0 && slot.dataset.kind) return;
    const avail = Math.max(width || 292, 120);
    const options = row.options();
    const sig = options.map((o) => o.value).join("|");
    if (slot.dataset.kind && slot.dataset.sig === sig && !fromObserver) return;
    const segBudget = Math.max(120, avail - Math.max(66, Math.ceil(textWidth(row.name)) + 16));
    const widest = Math.max(0, ...options.map((o) => Math.ceil(textWidth(o.short || o.text))));
    const fits =
      options.length >= 2 &&
      options.length <= 4 &&
      options.length * (widest + 12) + (options.length - 1) * 2 + 4 <= segBudget;
    const kind = fits ? "seg" : "menu";
    if (slot.dataset.kind === kind && slot.dataset.sig === sig) return;
    if (
      slot.dataset.kind &&
      (slot.contains(document.activeElement) || (activePopup && slot.contains(activePopup.trigger)))
    ) {
      return;
    }
    for (const fn of entry.dispose.splice(0)) fn();
    const reg = (fn: () => void) => entry.dispose.push(fn);
    slot.dataset.kind = kind;
    slot.dataset.sig = sig;
    slot.replaceChildren(kind === "seg" ? buildLabeledSegRow(row, reg) : buildSelectControl(row, ctx, reg));
    if (fromObserver) refresh();
  };

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined" && adaptiveSlots.length) {
    resizeObserver = new ResizeObserver((entries) => {
      for (const e of entries) {
        if (e.contentRect.width === 0) continue;
        const hit = adaptiveSlots.find((c) => c.slot === e.target);
        if (hit) decideAdaptive(hit, true);
      }
      updateScrollCue();
    });
    for (const entry of adaptiveSlots) {
      resizeObserver.observe(entry.slot);
      watch(() => decideAdaptive(entry, false), entry.slot);
    }
  } else {
    for (const entry of adaptiveSlots) {
      watch(() => decideAdaptive(entry, false), entry.slot);
    }
  }

  if (opts.foldKey) {
    const key = opts.foldKey.toLowerCase();
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || isTypingTarget(e.target)) return;
      if (e.key.toLowerCase() === key) {
        e.preventDefault();
        fold(!root.hasAttribute("data-folded"));
      }
    };
    document.addEventListener("keydown", onKey);
    cleanups.push(() => document.removeEventListener("keydown", onKey));
  }

  applyTheme(themeMode);
  if (opts.mount !== null) (opts.mount ?? document.body).append(root);
  for (const entry of adaptiveSlots) decideAdaptive(entry);
  refresh();
  requestAnimationFrame(updateScrollCue);

  return {
    el: root,
    refresh,
    status(text, tone = "warn") {
      statusEl.textContent = text;
      if (tone === "warn") statusEl.dataset.tone = "warn";
      else delete statusEl.dataset.tone;
    },
    fold,
    setTheme: applyTheme,
    get folded() {
      return root.hasAttribute("data-folded");
    },
    destroy() {
      closeOpen(false);
      hideTooltip();
      resizeObserver?.disconnect();
      for (const entry of adaptiveSlots) {
        for (const fn of entry.dispose.splice(0)) fn();
      }
      for (const fn of cleanups) fn();
      root.remove();
    },
  };
}

export type TuneRow = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
  hint?: string;
  kind?: "dial" | "toggle" | "action" | "frames" | "curve";
  fps?: number;
  scales?: string[];
  curve?: string;
  curves?: readonly string[];
};

export type TuneGroup = { group: string; rows: TuneRow[] };

export type TuneOpts = {
  onAction?: (key: string) => void;
  onCurve?: (curves: Record<string, string>) => void;
  side?: "start" | "end";
  theme?: TuneTheme;
  persist?: boolean;
  force?: boolean;
  endpoint?: string;
  clock?: ClockBridge;
};

export const tuneToggle = (key: string, label: string, value: boolean, hint?: string): TuneRow => ({
  key,
  label,
  min: 0,
  max: 1,
  step: 1,
  value: value ? 1 : 0,
  hint,
  kind: "toggle",
});

export const tuneAction = (key: string, label: string, hint?: string): TuneRow => ({
  key,
  label,
  min: 0,
  max: 0,
  step: 1,
  value: 0,
  hint,
  kind: "action",
});

export const tuneFrames = (
  key: string,
  label: string,
  value: number,
  min = 0,
  max = 96,
  scales?: string[],
  hint?: string,
): TuneRow => ({
  key,
  label,
  min,
  max,
  step: 1,
  value,
  scales,
  hint,
  kind: "frames",
});

export const tuneCurve = (
  key: string,
  label: string,
  curve: string,
  curves?: readonly string[],
  hint?: string,
): TuneRow => ({
  key,
  label,
  min: 0,
  max: 0,
  step: 1,
  value: 0,
  curve,
  curves,
  hint,
  kind: "curve",
});

const isGrouped = (rows: TuneRow[] | TuneGroup[]): rows is TuneGroup[] =>
  rows.length > 0 && "rows" in rows[0];

export function tunePanel(
  name: string,
  rows: TuneRow[] | TuneGroup[],
  onChange: (board: Record<string, number>) => void,
  opts: TuneOpts = {},
): (() => void) | null {
  if (!opts.force && new URLSearchParams(location.search).get("tune") !== name) return null;
  const groups: TuneGroup[] = isGrouped(rows) ? rows : [{ group: name, rows }];
  const all = groups.flatMap((g) => g.rows);
  const board: Record<string, number> = {};
  const defaults: Record<string, number> = {};
  const curves: Record<string, string> = {};
  const defaultCurves: Record<string, string> = {};

  for (const r of all) {
    if (r.kind === "action") continue;
    if (r.kind === "curve") {
      curves[r.key] = r.curve ?? "arrive";
      defaultCurves[r.key] = curves[r.key];
      continue;
    }
    board[r.key] = r.value;
    defaults[r.key] = r.value;
  }
  const hydrated = tuneDraft(name, { ...board, ...curves });
  for (const k of Object.keys(board)) {
    const v = hydrated[k];
    if (typeof v === "number") board[k] = v;
  }
  for (const k of Object.keys(curves)) {
    const v = hydrated[k];
    if (typeof v === "string") curves[k] = v;
  }

  const notify = () => {
    drafts.set(name, { ...board, ...curves });
    onChange({ ...board });
  };

  const notifyCurve = () => {
    drafts.set(name, { ...board, ...curves });
    opts.onCurve?.({ ...curves });
  };

  const cards: CardSpec[] = groups.map((g) => ({
    title: g.group || name,
    rows: g.rows.map((r): ControlSpec => {
      if (r.kind === "toggle") {
        return {
          kind: "toggle",
          key: r.key,
          name: r.label,
          hint: r.hint,
          defaultValue: !!defaults[r.key],
          get: () => !!board[r.key],
          set: (v) => {
            board[r.key] = v ? 1 : 0;
            notify();
          },
        };
      }
      if (r.kind === "action") {
        return {
          kind: "actions",
          key: r.key,
          name: r.label,
          items: [
            {
              text: r.label,
              done: "Done",
              run: () => {
                opts.onAction?.(r.key);
              },
            },
          ],
        };
      }
      if (r.kind === "frames") {
        return {
          kind: "frames",
          key: r.key,
          name: r.label,
          min: r.min,
          max: r.max,
          step: r.step || 1,
          fps: r.fps ?? DEFAULT_FPS,
          scales: r.scales,
          hint: r.hint,
          defaultValue: defaults[r.key],
          get: () => board[r.key],
          set: (v) => {
            board[r.key] = v;
            notify();
          },
        };
      }
      if (r.kind === "curve") {
        return {
          kind: "curve",
          key: r.key,
          name: r.label,
          curves: r.curves,
          hint: r.hint,
          defaultValue: defaultCurves[r.key],
          get: () => curves[r.key],
          set: (v) => {
            curves[r.key] = v;
            notifyCurve();
          },
        };
      }
      return {
        kind: "range",
        key: r.key,
        name: r.label,
        min: r.min,
        max: r.max,
        step: r.step,
        unit: r.unit,
        hint: r.hint,
        defaultValue: defaults[r.key],
        get: () => board[r.key],
        set: (v) => {
          board[r.key] = v;
          notify();
        },
      };
    }),
  }));

  const handle = createTune({
    id: name,
    title: name,
    mode: "dev",
    theme: opts.theme ?? "inherit",
    side: opts.side ?? "end",
    dock: "bottom",
    cards,
    clock: opts.clock,
    readBoard: () => ({ ...board, ...curves }),
    readDefaults: () => ({ ...defaults, ...defaultCurves }),
    onSave: async (values) => {
      await postBoard(name, values, opts.endpoint);
      Object.assign(defaults, board);
      Object.assign(defaultCurves, curves);
      drafts.clear(name);
    },
    onReset: () => {
      Object.assign(board, defaults);
      Object.assign(curves, defaultCurves);
      drafts.clear(name);
      onChange({ ...board });
      opts.onCurve?.({ ...curves });
    },
  });

  const onPageLoad = () => {
    if (opts.persist && !handle.el.isConnected) document.body.append(handle.el);
  };
  if (opts.persist) document.addEventListener("astro:page-load", onPageLoad);

  return () => {
    if (opts.persist) document.removeEventListener("astro:page-load", onPageLoad);
    handle.destroy();
  };
}
