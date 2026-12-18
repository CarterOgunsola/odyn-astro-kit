import { icon } from "../icons";
import type { CardSpec, ControlContext } from "./context";

export type FolderHandle = {
  el: HTMLDivElement;
  title: string;
  setClosed: (closed: boolean) => void;
};

export function buildFolder(
  spec: CardSpec,
  rows: HTMLElement[],
  summaryReader: () => string,
  onToggle: (closing: boolean, altKey: boolean) => void,
  initialClosed: boolean,
  ctx: ControlContext,
): FolderHandle {
  const base = ctx.nextId("c");
  const card = document.createElement("div");
  card.className = "odyn-card";
  card.setAttribute("role", "group");
  card.setAttribute("aria-labelledby", `${base}h`);

  const sum = document.createElement("span");
  sum.className = "odyn-sum";

  const head = document.createElement("button");
  head.type = "button";
  head.className = "odyn-head";
  head.id = `${base}h`;
  head.setAttribute("aria-expanded", String(!initialClosed));
  head.setAttribute("aria-controls", `${base}b`);
  if (spec.icon) head.insertAdjacentHTML("beforeend", icon(spec.icon));
  const titleSpan = document.createElement("span");
  titleSpan.className = "odyn-head-title";
  titleSpan.textContent = spec.title;
  head.append(titleSpan, sum);
  head.insertAdjacentHTML("beforeend", icon("chev", "odyn-chev"));

  const collapse = document.createElement("div");
  collapse.className = "odyn-collapse";
  collapse.id = `${base}b`;

  const clip = document.createElement("div");
  clip.className = "odyn-collapse-clip";

  const body = document.createElement("div");
  body.className = "odyn-body";
  for (const r of rows) body.append(r);

  clip.append(body);
  collapse.append(clip);

  const setClosed = (closedNow: boolean) => {
    card.toggleAttribute("data-collapsed", closedNow);
    head.setAttribute("aria-expanded", String(!closedNow));
    collapse.inert = closedNow;
  };

  head.addEventListener("click", (e) => {
    onToggle(!card.hasAttribute("data-collapsed"), e.altKey);
  });

  setClosed(initialClosed);
  card.append(head, collapse);

  ctx.watch(() => {
    const txt = summaryReader();
    if (sum.textContent !== txt) sum.textContent = txt;
  }, sum);

  return { el: card, title: spec.title, setClosed };
}
