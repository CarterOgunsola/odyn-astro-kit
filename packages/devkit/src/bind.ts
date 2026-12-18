import type { ChoiceOption, ControlSpec, TuneMode } from "./controls/context";

export type RangeTuple =
  | readonly [min: number, max: number]
  | readonly [min: number, max: number, step: number]
  | readonly [min: number, max: number, step: number, unit: string];

export type FieldDef =
  | RangeTuple
  | {
      kind: "range";
      label?: string;
      min: number;
      max: number;
      step?: number;
      origin?: number;
      unit?: string;
      hint?: string;
      modes?: TuneMode[];
    }
  | {
      kind: "frames";
      label?: string;
      min: number;
      max: number;
      step?: number;
      fps?: number;
      scales?: string[];
      hint?: string;
      modes?: TuneMode[];
    }
  | {
      kind: "choice";
      label?: string;
      options: ChoiceOption[] | (() => ChoiceOption[]);
      menu?: boolean;
      hint?: string;
      modes?: TuneMode[];
    }
  | {
      kind: "color";
      label?: string;
      presets: [string, string][];
      hint?: string;
      modes?: TuneMode[];
    }
  | {
      kind: "toggle";
      label?: string;
      hint?: string;
      modes?: TuneMode[];
    }
  | {
      kind: "curve";
      label?: string;
      curves?: readonly string[];
      hint?: string;
      modes?: TuneMode[];
    };

export type BindSchema<T extends Record<string, number | string | boolean>> = Partial<
  Record<keyof T, FieldDef>
>;

function labelFromKey(key: string): string {
  const spaced = key
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]+/g, " ")
    .trim();
  return spaced ? spaced[0].toUpperCase() + spaced.slice(1) : key;
}

function isRangeTuple(def: FieldDef): def is RangeTuple {
  return Array.isArray(def);
}

function inferStep(min: number, max: number): number {
  const span = max - min;
  return span <= 2 ? 0.01 : span <= 20 ? 0.1 : 1;
}

export function bind<T extends Record<string, number | string | boolean>>(
  target: T,
  schema: BindSchema<T>,
  opts: {
    defaults?: Partial<T>;
    onChange?: (key: keyof T, value: T[keyof T]) => void;
    onCommit?: (key: keyof T) => void;
  } = {},
): ControlSpec[] {
  const defaults = { ...target, ...opts.defaults } as T;
  const rows: ControlSpec[] = [];

  for (const [rawKey, def] of Object.entries(schema) as [string, FieldDef | undefined][]) {
    if (!def) continue;
    const key = rawKey as keyof T;
    const base = defaults[key];
    const emit = (val: T[keyof T]) => {
      target[key] = val;
      opts.onChange?.(key, val);
    };
    const onCommit = opts.onCommit;
    const commit = onCommit ? () => onCommit(key) : undefined;

    if (isRangeTuple(def)) {
      const [min, max, step, unit] = def;
      const inferredStep = step ?? inferStep(min, max);
      rows.push({
        kind: "range",
        key: rawKey,
        name: labelFromKey(rawKey),
        min,
        max,
        step: inferredStep,
        unit,
        defaultValue: typeof base === "number" ? base : min,
        get: () => Number(target[key]),
        set: (v) => emit(v as T[keyof T]),
        commit,
      });
      continue;
    }

    const name = def.label ?? labelFromKey(rawKey);
    if (def.kind === "range") {
      const step = def.step ?? inferStep(def.min, def.max);
      rows.push({
        kind: "range",
        key: rawKey,
        name,
        min: def.min,
        max: def.max,
        step,
        origin: def.origin,
        unit: def.unit,
        hint: def.hint,
        modes: def.modes,
        defaultValue: typeof base === "number" ? base : def.min,
        get: () => Number(target[key]),
        set: (v) => emit(v as T[keyof T]),
        commit,
      });
    } else if (def.kind === "frames") {
      rows.push({
        kind: "frames",
        key: rawKey,
        name,
        min: def.min,
        max: def.max,
        step: def.step ?? 1,
        fps: def.fps,
        scales: def.scales,
        hint: def.hint,
        modes: def.modes,
        defaultValue: typeof base === "number" ? base : def.min,
        get: () => Number(target[key]),
        set: (v) => emit(v as T[keyof T]),
        commit,
      });
    } else if (def.kind === "choice") {
      const optsSrc = def.options;
      rows.push({
        kind: "choice",
        key: rawKey,
        name,
        menu: def.menu,
        hint: def.hint,
        modes: def.modes,
        defaultValue: typeof base === "string" ? base : "",
        options: typeof optsSrc === "function" ? optsSrc : () => optsSrc,
        get: () => String(target[key]),
        set: (v) => emit(v as T[keyof T]),
      });
    } else if (def.kind === "color") {
      rows.push({
        kind: "color",
        key: rawKey,
        name,
        presets: def.presets,
        hint: def.hint,
        modes: def.modes,
        defaultValue: typeof base === "string" ? base : (def.presets[0]?.[0] ?? "ffffff"),
        get: () => String(target[key]),
        set: (v) => emit(v as T[keyof T]),
        commit,
      });
    } else if (def.kind === "toggle") {
      rows.push({
        kind: "toggle",
        key: rawKey,
        name,
        hint: def.hint,
        modes: def.modes,
        defaultValue: Boolean(base),
        get: () => Boolean(target[key]),
        set: (v) => emit(v as T[keyof T]),
      });
    } else if (def.kind === "curve") {
      rows.push({
        kind: "curve",
        key: rawKey,
        name,
        curves: def.curves,
        hint: def.hint,
        modes: def.modes,
        defaultValue: typeof base === "string" ? base : "arrive",
        get: () => String(target[key]),
        set: (v) => emit(v as T[keyof T]),
      });
    }
  }

  return rows;
}
