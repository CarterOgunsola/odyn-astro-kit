export type BoardValue = number | string | boolean;
export type BoardValues = Record<string, BoardValue>;

export type QueryBound =
  | { min: number; max: number }
  | { options: readonly string[] }
  | { hex: true };

export type QueryBounds = Record<string, QueryBound>;

export function sameShape(base: unknown, candidate: unknown): boolean {
  if (typeof base !== typeof candidate) return false;
  if (base === null || candidate === null) return base === candidate;
  if (Array.isArray(base) || Array.isArray(candidate)) {
    if (!Array.isArray(base) || !Array.isArray(candidate)) return false;
    if (base.length !== candidate.length) return false;
    return base.every((item, index) => sameShape(item, candidate[index]));
  }
  if (typeof base === "object") {
    const baseObj = base as Record<string, unknown>;
    const candObj = candidate as Record<string, unknown>;
    const baseKeys = Object.keys(baseObj).sort();
    const candKeys = Object.keys(candObj).sort();
    if (baseKeys.length !== candKeys.length) return false;
    return baseKeys.every((key, i) => key === candKeys[i] && sameShape(baseObj[key], candObj[key]));
  }
  if (typeof base === "number") return Number.isFinite(candidate as number);
  return true;
}

const draftKey = (name: string) => `odyn:tune:${name}:draft`;

export function tuneDraft<T extends Record<string, BoardValue>>(name: string, defaults: T): T {
  const out: BoardValues = { ...defaults };
  try {
    const raw = sessionStorage.getItem(draftKey(name));
    if (!raw) return out as T;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const key of Object.keys(out)) {
      const value = parsed[key];
      const base = out[key];
      if (typeof base === "number" && typeof value === "number" && Number.isFinite(value)) {
        out[key] = value;
      } else if (typeof base === "string" && typeof value === "string") {
        out[key] = value;
      } else if (typeof base === "boolean" && typeof value === "boolean") {
        out[key] = value;
      }
    }
  } catch {}
  return out as T;
}

export const drafts = {
  set(name: string, board: Record<string, BoardValue>) {
    try {
      sessionStorage.setItem(draftKey(name), JSON.stringify(board));
    } catch {}
  },
  clear(name: string) {
    try {
      sessionStorage.removeItem(draftKey(name));
    } catch {}
  },
};

export function postBoard(
  name: string,
  board: Record<string, BoardValue>,
  endpoint = `/__tune/${encodeURIComponent(name)}`,
): Promise<void> {
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(board),
  }).then((res) => {
    if (!res.ok) throw new Error(String(res.status));
  });
}

export function serializeBoardQuery(
  values: BoardValues,
  defaults: BoardValues,
  baseHref = typeof location !== "undefined" ? location.href : "http://localhost/",
  prefix = "",
): string {
  const url = new URL(baseHref);
  for (const [key, value] of Object.entries(values)) {
    const param = `${prefix}${key}`;
    if (value === defaults[key]) url.searchParams.delete(param);
    else url.searchParams.set(param, String(value));
  }
  return url.toString();
}

export function readBoardQuery<T extends BoardValues>(
  defaults: T,
  search = typeof location !== "undefined" ? location.search : "",
  opts: { prefix?: string; bounds?: QueryBounds } = {},
): T {
  const out: BoardValues = { ...defaults };
  const params = new URLSearchParams(search);
  const prefix = opts.prefix ?? "";
  const bounds = opts.bounds ?? {};
  for (const [key, base] of Object.entries(defaults)) {
    const raw = params.get(`${prefix}${key}`);
    if (raw === null) continue;
    const rule = bounds[key];
    if (typeof base === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n)) continue;
      out[key] = rule && "min" in rule ? Math.min(rule.max, Math.max(rule.min, n)) : n;
    } else if (typeof base === "boolean") {
      if (raw === "true" || raw === "1") out[key] = true;
      else if (raw === "false" || raw === "0") out[key] = false;
    } else if (rule && "options" in rule) {
      if (rule.options.includes(raw)) out[key] = raw;
    } else if (rule && "hex" in rule) {
      const clean = raw.replace(/^#/, "").trim().toLowerCase();
      if (/^[0-9a-f]{6}$/.test(clean)) out[key] = clean;
    } else {
      out[key] = raw;
    }
  }
  return out as T;
}
