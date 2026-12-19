import gsap from "gsap";
import { onResize } from "@odyn/lifecycle";

const WS = /[ \t\n\r\f]+/;
const WS_G = /[ \t\n\r\f]+/g;
const SR_STYLE =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";

export type SplitPlace = "before" | "on" | "after";

export class LineSplit {
  private original: string;
  private place: SplitPlace = "before";
  private destroyed = false;
  private offResize: () => void;
  private measuredW = 0;
  private splitW = 0;

  constructor(private el: HTMLElement) {
    this.original = el.innerHTML;
    this.split();
    this.offResize = onResize({
      read: () => {
        this.measuredW = this.el.isConnected ? this.contentWidth() : 0;
      },
      write: () => {
        if (this.measuredW > 0 && this.measuredW !== this.splitW) this.split();
      },
    });
    if (document.fonts && document.fonts.status !== "loaded") {
      void document.fonts.ready.then(() => this.resplitWhenSettled());
    }
  }

  lines(): HTMLElement[] {
    return [...this.el.querySelectorAll<HTMLElement>(".y")];
  }

  setPlace(place: SplitPlace) {
    this.place = place;
  }

  reveal() {
    this.place = "on";
  }

  conceal(place: Exclude<SplitPlace, "on"> = "before") {
    this.place = place;
  }

  destroy() {
    this.destroyed = true;
    this.offResize();
    this.el.innerHTML = this.original;
  }

  private resplitWhenSettled() {
    if (this.destroyed || !this.el.isConnected) return;
    const active = gsap.getTweensOf(this.lines()).filter((t) => t.isActive());
    if (!active.length) {
      this.split();
      return;
    }
    void Promise.all(active.map((t) => t.then(() => {}))).then(() => {
      if (!this.destroyed && this.el.isConnected) this.split();
    });
  }

  private contentWidth(): number {
    const cs = getComputedStyle(this.el);
    const inner =
      parseFloat(cs.paddingLeft) +
      parseFloat(cs.paddingRight) +
      parseFloat(cs.borderLeftWidth) +
      parseFloat(cs.borderRightWidth);
    const pad = Number.isFinite(inner) ? inner : 0;
    const used = parseFloat(cs.width);
    if (!Number.isFinite(used)) return this.el.getBoundingClientRect().width - pad;
    return cs.boxSizing === "border-box" ? used - pad : used;
  }

  private split() {
    const el = this.el;
    this.splitW = this.contentWidth();
    const src = document.createElement("div");
    src.innerHTML = this.original;
    const esc = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const EL = "\uE000";
    const BR = "\uE001";
    const els: Element[] = [];
    let flat = "";
    const plainParts: string[] = [];
    src.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const text = n.textContent ?? "";
        flat += esc(text);
        plainParts.push(text);
      } else if (n instanceof Element) {
        if (n.tagName === "BR") {
          flat += ` ${BR} `;
          plainParts.push(" ");
          return;
        }
        flat += `${EL}${els.length}${EL}`;
        els.push(n);
        plainParts.push(n.textContent ?? "");
      }
    });
    const tokens = flat.trim().split(WS).filter(Boolean);
    if (!tokens.length) return;

    const parts = (t: string) => t.match(/^([^\uE000]*)\uE000(\d+)\uE000([^\uE000]*)$/);
    const whole = (t: string) => t.replaceAll(/\uE000(\d+)\uE000/g, (mm, i) => els[+i]?.outerHTML ?? mm);
    const perWord = (t: string): string[] => {
      const m = parts(t);
      const node = m ? els[+(m[2] ?? -1)] : undefined;
      if (!m || !node) return [whole(t)];
      const inner = (node.textContent ?? "").split(WS).filter(Boolean);
      return inner.map((part, i) => {
        const clone = node.cloneNode(false) as HTMLElement;
        clone.textContent = part;
        return (i === 0 ? (m[1] ?? "") : "") + clone.outerHTML + (i === inner.length - 1 ? (m[3] ?? "") : "");
      });
    };

    const layout = (words: string[]) => {
      el.innerHTML = words.map((w, i) => (w === BR ? "<br>" : `<span data-w="${i}">${w}</span>`)).join(" ");
      return [...el.children]
        .filter((s): s is HTMLElement => s instanceof HTMLElement && "w" in s.dataset)
        .map((s) => {
          const only = s.childNodes.length === 1 ? s.firstElementChild : null;
          const box =
            only instanceof HTMLElement && getComputedStyle(only).display !== "inline" ? only : null;
          return {
            i: Number(s.dataset.w),
            top: (box ?? s).offsetTop,
            wraps: !box && s.getClientRects().length > 1,
          };
        });
    };

    let words = tokens.map((t) => (t === BR ? BR : whole(t)));
    let placed = layout(words);
    if (placed.some((p) => p.wraps)) {
      words = tokens.flatMap((t, i) =>
        t === BR ? [BR] : placed.find((p) => p.i === i)?.wraps ? perWord(t) : [whole(t)],
      );
      placed = layout(words);
    }

    const lines: string[] = [];
    let top = Number.NaN;
    for (const p of placed) {
      const w = words[p.i] ?? "";
      if (lines.length && Math.abs(p.top - top) < 2) lines[lines.length - 1] += ` ${w}`;
      else lines.push(w);
      top = p.top;
    }

    const y = this.place === "on" ? 0 : this.place === "after" ? -110 : 110;
    const plain = esc(plainParts.join("").replaceAll(WS_G, " ").trim());
    const sr = plain ? `<span data-split-sr style="${SR_STYLE}">${plain}</span>` : "";
    el.innerHTML =
      sr +
      lines
        .map(
          (l) =>
            `<span class="y_" aria-hidden="true"><span class="y" style="transform:translate3d(0,${y}%,0)">${l}</span></span>`,
        )
        .join("");
  }
}
