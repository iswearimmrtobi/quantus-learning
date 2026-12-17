import type { DataPath } from './yaml';

/**
 * Reading a lesson (or an Einführung) as loaded: its stations with their ids, and the words its
 * values can hold. Shared by the build's checks and, later, the interpreter, so both give a
 * station the same id.
 */

export type Data = Record<string, unknown>;

/** Kinds written as a bare word, without fields. */
export const BARE_KINDS = ['own', 'junctions', 'loops', 'balance'] as const;

export interface StationRef {
  kind: string;
  /** Its fields; a kind whose body is a list (`given: [u, i]`) has it as `values`. */
  fields: Data;
  /** Where it stands in the file. */
  path: DataPath;
  /** Its id on the sheet; a generated station's holds `{item}` or `{index}`. */
  id: string;
  /** In `further`, not in a part. */
  further: boolean;
  /** Offered in place of another (`instead`), not a station of its own. */
  instead: boolean;
}

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A kind and its fields, from a station as written. */
export function readStation(station: unknown): { kind: string; fields: Data } {
  if (typeof station === 'string') return { kind: station, fields: {} };
  const [[kind, body]] = Object.entries(station as Data);
  if (Array.isArray(body)) return { kind, fields: { values: body } };
  if (!isMap(body)) return { kind, fields: {} };
  // given and asked take a switch of lists as their body, too: a map without station fields.
  if ((kind === 'given' || kind === 'asked') && !('values' in body) && !('hints' in body) && !('id' in body)) return { kind, fields: { values: body } };
  return { kind, fields: body };
}

/**
 * Every station of a lesson in sheet order (parts, then `further`), with those offered `instead`
 * after the one they stand in for. A station's id is its `id`; else the value it asks (`of`); else
 * `given`, `asked` and `own` their kind; else its kind where it is the only station of that kind,
 * and the kind and its place among them otherwise (`choice-2`).
 */
export function stationsOf(lesson: Data): StationRef[] {
  const found: Omit<StationRef, 'id'>[] = [];
  const add = (station: unknown, path: DataPath, further: boolean, instead: boolean) => {
    const { kind, fields } = readStation(station);
    found.push({ kind, fields, path, further, instead });
    if (fields.instead !== undefined) add(fields.instead, [...path, kind, 'instead'], further, true);
  };
  const parts = Array.isArray(lesson.parts) ? lesson.parts : [];
  parts.forEach((part, p) => {
    const stations = isMap(part) && Array.isArray(part.stations) ? part.stations : [];
    stations.forEach((station, s) => add(station, ['parts', p, 'stations', s], false, false));
  });
  if (Array.isArray(lesson.further)) lesson.further.forEach((station, s) => add(station, ['further', s], true, false));

  const ofKind = new Map<string, number>();
  for (const { kind, instead } of found) if (!instead) ofKind.set(kind, (ofKind.get(kind) ?? 0) + 1);
  const placed = new Map<string, number>();
  return found.map((station) => {
    const place = station.instead ? 0 : (placed.set(station.kind, (placed.get(station.kind) ?? 0) + 1), placed.get(station.kind)!);
    const { fields, kind } = station;
    const id =
      typeof fields.id === 'string'
        ? fields.id
        : typeof fields.of === 'string'
          ? fields.of
          : ['given', 'asked', 'own'].includes(kind) || (ofKind.get(kind) ?? 0) <= 1
            ? kind
            : `${kind}-${place}`;
    return { ...station, id };
  });
}

/** The variants of a lesson by id: `default` with no fields where it declares none. */
export const variantsOf = (lesson: Data): Record<string, Data> =>
  isMap(lesson.variants) ? (lesson.variants as Record<string, Data>) : { default: {} };

/** The scenarios of a lesson by id; none where it declares none. */
export const scenariosOf = (lesson: Data): Record<string, Data> => (isMap(lesson.scenarios) ? (lesson.scenarios as Record<string, Data>) : {});

const words = (x: unknown): string[] => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.filter((w): w is string => typeof w === 'string') : []);

/**
 * The words each word value of a lesson can hold, by name, as `{name}` in a key writes them: the
 * variant, the scenario, the variants' word fields, and values picked from a list of words.
 */
export function wordValues(lesson: Data): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  const add = (name: string, more: string[]) => {
    if (!more.length) return;
    const set = result.get(name) ?? new Set<string>();
    more.forEach((w) => set.add(w));
    result.set(name, set);
  };
  const variants = variantsOf(lesson);
  add('variant', Object.keys(variants));
  const scenarios = scenariosOf(lesson);
  add('scenario', Object.keys(scenarios));
  for (const variant of Object.values(variants))
    for (const [field, value] of Object.entries(variant ?? {})) if (typeof value === 'string') add(field, [value]);
  const values = isMap(lesson.values) ? lesson.values : {};
  const pickedFrom = (source: unknown): string[] => {
    if (Array.isArray(source)) return words(source);
    if (typeof source !== 'string') return [];
    const field = /^scenario\.([a-z][a-z0-9_-]*)$/.exec(source)?.[1];
    if (field) return Object.values(scenarios).flatMap((s) => words(s?.[field]));
    return Object.values(variants).flatMap((v) => words(v?.[source]));
  };
  for (const [name, value] of Object.entries(values)) if (isMap(value) && 'pick' in value) add(name, pickedFrom(value.pick));
  return result;
}
