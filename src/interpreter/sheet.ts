import { Random } from '@sdk/random';
import type { Level, Moment, Place, Spotlight } from '@sdk/subject';
import type { CircuitFigure, LogicFigure, Part, Station, Worksheet, WorkingStep } from '@sdk/model';
import { latex } from '@sdk/logic';
import type { Localized } from '@sdk/text';
import type { PackJson } from '../format/build';
import { stationsOf, type Data, type StationRef } from '../format/lesson';
import './forms';
import { circuitFigure } from './circuit';
import { chosen, drawValues, listItems, numbered, withItem, type Drawn } from './draw-values';
import type { Value } from './values';
import { holds } from './expression';
import { lessonLocales } from './lesson';
import { localized, type Locales } from './locales';
import { scopeOf } from './scope';
import './blocks';
import './logicblocks';
import { setUpParts } from './maths';
import { buildStation, workingOf, type StationContext } from './stations';
import { hasKey, listOf, perLanguage, textFor, type TextScope } from './texts';

/**
 * A lesson of the format 2 drawn as a worksheet (spec/lesson.md): its values for the seed and the
 * variant, its circuit, its text, its parts a), b), c) with their stations and Weiterdenken. A
 * station waits for the stations of the parts before it that count, unless its `after` says
 * otherwise; a value's `\sym{…}` that no Given or Asked names is written as its symbol.
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** The letters of the parts, in order. */
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** The line under the title: the lesson's `intro`, else the pack's shared one, else the app's. */
function introOf(scope: TextScope, data: Data): Localized {
  if (typeof data.intro === 'string') return textFor(scope, data.intro);
  return textFor(scope, hasKey(scope, 'common.intro') ? 'common.intro' : 'app.intro');
}

/** The task's text: `text` as written, else `text.<variant>` where it exists, else `text`. */
function taskText(scope: TextScope, data: Data, drawn: Drawn): Localized {
  if (typeof data.text === 'string') return textFor(scope, data.text);
  return textFor(scope, hasKey(scope, `text.${drawn.variant}`) ? `text.${drawn.variant}` : 'text');
}

/** Whether a station counts: one that is optional (A11) never locks another. */
const counts = (station: Station) => station.check.type !== 'own';

/** The names Given and Asked give quantities, by key. */
export const namedKeys = (stations: Station[]) =>
  new Set(stations.flatMap(({ check }) => (check.type === 'assign' ? check.symbols.map((s) => s.id) : check.type === 'asked' ? check.quantities.map((q) => q.id) : [])));

/** Every text of a sheet with `\sym{key}` of a value no station names written as the value's symbol; workings and checks keep theirs. */
export function withSymbols<T>(node: T, symbols: Record<string, string>, named: Set<string>): T {
  const fix = (x: unknown, key?: string): unknown => {
    if (typeof x === 'string') return x.replace(/\\sym\{(\w+)\}/g, (whole, k: string) => (!named.has(k) && symbols[k] ? `{${symbols[k]}}` : whole));
    if (Array.isArray(x)) return x.map((item) => fix(item));
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'working' || k === 'check' || key === 'check' ? v : fix(v, k)]));
    return x;
  };
  return fix(node) as T;
}

/** How each logic figure is shown, by its key in `figure:`. */
const LOGIC_FIGURES = { 'truth-table': 'table', 'kv-map': 'kmap', 'gate-circuit': 'circuit' } as const;

/**
 * A logic figure (spec/lesson.md § The figure): a function as its truth table, its KV map, or the
 * gates of an expression as it is written (`expression:` a value made from one, else the function's own).
 */
function logicFigure(drawn: Drawn, scope: TextScope): LogicFigure | undefined {
  const figure = isMap(drawn.lesson.figure) ? drawn.lesson.figure : undefined;
  const key = figure && (Object.keys(LOGIC_FIGURES) as (keyof typeof LOGIC_FIGURES)[]).find((k) => k in figure);
  if (!figure || !key) return undefined;
  const value = drawn.values[String(figure[key])];
  if (value?.kind !== 'logic') throw new Error(`figure ${key}: ${String(figure[key])} is no logic function`);
  const show = LOGIC_FIGURES[key];
  const drawnFrom = typeof figure.expression === 'string' ? drawn.values[figure.expression] : value;
  const expr = drawnFrom?.kind === 'logic' ? drawnFrom.expr : undefined;
  if (show === 'circuit' && !expr) throw new Error('figure gate-circuit: no expression to draw');
  return {
    kind: 'logic',
    show,
    function: value.function,
    ...(show === 'circuit' && expr ? { expression: latex(expr, 'logic') } : {}),
    caption: textFor(scope, typeof figure.caption === 'string' ? figure.caption : `app.caption.${show}`),
  };
}

/** The symbols of the sheet's values by the key `\sym{…}` names them with. */
export const symbolsOf = (drawn: Drawn): Record<string, string> =>
  Object.fromEntries(Object.entries(drawn.values).flatMap(([name, value]) => (value.kind === 'number' && value.symbol ? [[name, value.symbol]] : [])));

/** An item's word in an id or a key: its id, the word it is, or its number. */
const itemWord = (item: Value, index: number) => (item.kind === 'record' && item.id !== undefined ? item.id : item.kind === 'word' ? item.word : String(index));

/**
 * Generated stations (spec/lesson.md § Generated stations): one per item of the list `each`
 * names, `item` (or `as`) and `index` its values, `{item}` and `{index}` in its id and keys; an
 * `of` naming a list value asks the item's own; each after the one before.
 */
function generated(ref: StationRef, ctx: StationContext): Station[] {
  const { each, as, ...fields } = ref.fields;
  const name = typeof as === 'string' ? as : 'item';
  const stations: Station[] = [];
  const items = listItems(ctx.drawn, each, `${ref.kind} ${ref.id}`);
  const count = items.length;
  items.forEach((item, k) => {
    const index = k + 1;
    const drawn = withItem(ctx.drawn, item, index, name);
    const own = { ...fields };
    // A list value as long as the list stands for the item's own in `of` and `formula`: `p` is P_k.
    const lists = Object.entries(ctx.drawn.values).filter(([, v]) => v.kind === 'list' && v.items.length === count && v.items.every((x) => x.kind === 'number'));
    for (const [list, value] of lists) {
      if (value.kind !== 'list') continue;
      const one = value.items[k];
      drawn.values[`${list}_${index}`] = one.kind === 'number' ? { ...one, symbol: one.symbol ?? (value.symbol ?? list).replace(/#/g, String(index)) } : one;
    }
    const mine = (name: string) => (lists.some(([list]) => list === name) ? `${name}_${index}` : name);
    if (typeof fields.of === 'string') own.of = mine(fields.of);
    if (typeof fields.formula === 'string') own.formula = fields.formula.replace(/(?<![.\w])([a-z_][a-z0-9_]*)(?![\w.(])/g, (name) => mine(name));
    const word = itemWord(item, index);
    const fill = (text: string) => text.replace(/\{item\}/g, word).replace(/\{index\}/g, String(index));
    // A part or another word field names the item's: `R{index}`, `R#`.
    for (const key of ['part', 'between', 'frame', 'source']) if (typeof own[key] === 'string') own[key] = numbered(fill(own[key] as string), index);
    const id = /\{(item|index)\}/.test(ref.id) ? fill(ref.id) : `${ref.id}-${index}`;
    const station = buildStation({ kind: ref.kind, fields: own, id }, { ...ctx, drawn, scope: scopeOf(drawn, ctx.locales) });
    if (!station) return;
    const before = stations[stations.length - 1];
    stations.push(before && !station.after ? { ...station, after: [before.id] } : station);
  });
  return stations;
}

/** Draws the lesson `id` for the seed's `random` in `variant`: its worksheet. */
export function drawLesson(pack: PackJson, id: string, data: Data, random: Random, variant: string, einfuehrung: boolean): Worksheet {
  const file = `${einfuehrung ? 'einfuehrung' : 'lessons'}/${id}.yaml`;
  // An Einführung is the same every time: what the app shuffles is shuffled from its id.
  const drawn = drawValues(data, id, file, variant, einfuehrung ? new Random(id) : random, pack.tables as Record<string, Data>);
  const locales: Locales = lessonLocales(pack, data);
  const sheet = sheetOf(drawn, locales, data);
  return einfuehrung ? withIntroduction(sheet, data, scopeOf(drawn, locales)) : sheet;
}

/** Places of the page as a lesson writes them, where the app names them otherwise. */
const PLACES: Record<string, Place> = { 'frame-label': 'frameLabel', 'new-task': 'newTask' };

/**
 * An Einführung's own keys (spec/einfuehrung.md): its level, the learner's own tools, what it
 * teaches and its welcome in the dialog it opens with, and the spotlights of its stations, those of
 * `every` after each station's own.
 */
function withIntroduction(sheet: Worksheet, data: Data, scope: TextScope): Worksheet {
  const spot = (written: Data): Spotlight => ({
    place: PLACES[String(written.place)] ?? (written.place as Place),
    text: textFor(scope, String(written.text)),
    ...(written.from ? { from: written.from as Moment } : {}),
    ...(written.until ? { until: written.until as Moment } : {}),
    ...(typeof written.marks === 'number' ? { marks: written.marks } : {}),
  });
  const spec = isMap(data.spotlights) ? data.spotlights : {};
  const every = ((spec.every ?? []) as Data[]).map(spot);
  const own = (isMap(spec.stations) ? spec.stations : {}) as Record<string, Data[]>;
  const ids = [...new Set([...Object.keys(own), ...(every.length ? [...sheet.parts.flatMap((p) => p.stations), ...sheet.further].map((s) => s.id) : [])])];
  const spotlights = Object.fromEntries(ids.map((id) => [id, [...(own[id] ?? []).map(spot), ...every]]));
  const learn = typeof data.learn === 'string' ? listOf(scope, data.learn) : [];
  return {
    ...sheet,
    ...(typeof data.level === 'number' ? { level: data.level as Level } : {}),
    ...(data['own-tools'] === true ? { ownTools: true } : {}),
    ...(ids.length ? { spotlights } : {}),
    ...(learn.length ? { learn } : {}),
    ...(typeof data.welcome === 'string' ? { welcome: textFor(scope, data.welcome) } : {}),
  };
}

/**
 * The figure with the frame of each model station (A1) a placeholder: closed, its parts and wires
 * taken out, to be filled by the model chosen (the right one brings them back).
 */
function withPlaceholders(figure: CircuitFigure, stations: Station[]): CircuitFigure {
  const frames = new Set(stations.flatMap((s) => [s, ...(s.instead ? [s.instead] : [])]).flatMap((s) => (s.check.type === 'model' ? [s.check.frame] : [])));
  if (!frames.size) return figure;
  const inside = new Set(figure.frames.filter((f) => frames.has(f.id)).flatMap((f) => f.members));
  return {
    ...figure,
    circuit: figure.circuit.filter((e) => !inside.has(e.id)),
    frames: figure.frames.map((f) => (frames.has(f.id) ? { ...f, members: [], closed: true } : f)),
  };
}

/**
 * `working:` naming stations: their lines first, in the order named (power, then energy, then
 * cost); in the sheet's order, so that a chain on a chain brings all of it. The list may be a
 * switch (by variant: a variant without the station chains none). An entry `{ of, formula }` is a
 * line of its own, a value worked out.
 */
function chainWorkings(refs: StationRef[], stations: Station[], drawn: Drawn) {
  const byId = new Map(stations.map((s) => [s.id, s]));
  for (const ref of refs) {
    const chain = chosen(ref.fields.working, drawn);
    if (!Array.isArray(chain)) continue;
    // A station `when:` leaves out chains nothing, even onto another of its id.
    const when = chosen(ref.fields.when, drawn);
    if (when !== undefined && !holds(String(when), drawn.values)) continue;
    const station = byId.get(ref.id);
    if (!station) continue;
    const before = chain.flatMap((id) => {
      // A line of its own: a value worked out by its formula (U_AB before the currents it gives).
      if (id && typeof id === 'object' && !Array.isArray(id)) {
        const line = id as Data;
        return [workingOf(String(line.of), String(line.formula), drawn)];
      }
      const other = byId.get(String(id));
      if (!other) throw new Error(`the station ${ref.id}: its working names no station ${String(id)}`);
      return other.working ?? [];
    });
    station.working = [...before, ...(station.working ?? [])];
  }
}

/**
 * A working whose lines take what an earlier line works out from that line, carried exactly, not
 * put in again as the value drawn: $U_{\mathrm{AB}}$ worked out, then the currents from it.
 * A line in a unit of its own (money, a share in percent) keeps its values: they are plain numbers.
 */
function carried(working: WorkingStep[]): WorkingStep[] {
  const known = new Set<string>();
  return working.map((step) => {
    // A line worked out in a unit of its own (money, as plain numbers) keeps the values it puts in.
    const values = step.values && Object.fromEntries(Object.entries(step.values).filter(([key]) => !known.has(key)));
    if (step.quantity) known.add(step.quantity);
    if (!step.values || step.unit) return step;
    const { values: _, ...rest } = step;
    return Object.keys(values!).length ? { ...rest, values: values! } : rest;
  });
}

/** The worksheet of what has been drawn. */
export function sheetOf(drawn: Drawn, locales: Locales, data: Data): Worksheet {
  const scope = scopeOf(drawn, locales);
  const figure = circuitFigure(drawn, locales);
  const logic = logicFigure(drawn, scope);
  const ctx: StationContext = { drawn, locales, scope, elements: figure?.circuit ?? [] };
  const refs = stationsOf(data).filter((ref) => !ref.instead);
  const build = (ref: StationRef): Station[] => {
    if (ref.fields.each !== undefined) return generated(ref, ctx);
    // A set-up is two stations: the equation chosen on levels 1–2, typed on 3–4.
    if (ref.kind === 'set-up') return setUpParts(ref.fields, ref.id).flatMap((part) => (buildStation({ ...ref, ...part }, ctx) ?? []) as Station[]);
    return (buildStation(ref, ctx) ?? []) as Station[];
  };

  const parts: Part[] = [];
  const before: Station[] = [];
  const written = (Array.isArray(data.parts) ? data.parts : []) as Data[];
  written.forEach((part, p) => {
    if (part.when !== undefined && !holds(part.when as string, drawn.values)) return;
    const earlier = before.filter(counts).map((s) => s.id);
    const stations = refs
      .filter((ref) => !ref.further && ref.path[1] === p)
      .flatMap(build)
      .map((station) => (station.after || !earlier.length ? station : { ...station, after: earlier }));
    before.push(...stations);
    const letter = LETTERS[parts.length];
    const title = typeof part.title === 'string' ? textFor(scope, part.title) : undefined;
    parts.push({
      title: perLanguage(scope, (language) => `${letter})${title ? ` ${title[language] ?? Object.values(title)[0]}` : ''}`),
      ...(typeof part.task === 'string' ? { task: textFor(scope, part.task) } : {}),
      stations,
    });
  });
  const all = before.filter(counts).map((s) => s.id);
  const further = refs
    .filter((ref) => ref.further)
    .flatMap(build)
    // Weiterdenken: a station further on is A22, whatever it asks (its own working and A27 stay).
    .map((station) => (station.kind === 'A11' || station.kind === 'A27' ? station : { ...station, kind: 'A22' as const }))
    .map((station) => (station.after || !all.length ? station : { ...station, after: all }));

  const stations = [...parts.flatMap((p) => p.stations), ...further];
  chainWorkings(refs, stations, drawn);
  for (const station of stations) if (station.working) station.working = carried(station.working);
  const ids = stations.map((s) => s.id);
  const twice = ids.find((sid, k) => ids.indexOf(sid) !== k);
  if (twice) throw new Error(`two stations ${twice} on one sheet`);

  const shown = figure ? withPlaceholders(figure, stations) : undefined;
  const sheet: Worksheet = {
    id: drawn.id,
    family: data.family as string,
    title: localized(locales, `${drawn.id}.title`) ?? { en: drawn.id },
    intro: introOf(scope, data),
    scenario: taskText(scope, data, drawn),
    ...(shown ? { figure: shown } : {}),
    ...(logic ? { logic } : {}),
    parts,
    further,
    cards: [],
    // A sheet of the format 2 links topics of the book, never info cards.
    topics: Array.isArray(data.cards) ? (data.cards as string[]) : [],
  };
  return withSymbols(sheet, symbolsOf(drawn), namedKeys(stations));
}

export { isMap };
