import type { CircuitValue, Kirchhoff } from '@quantus/api';
import { GRID, terminals, toKirchhoffRequest, type EditorElement, type EditorKind } from '@quantus/circuit/model';
import type { Point } from '@quantus/schematic/geometry';
import { modelChoice, type ModelSpec } from '@sdk/builders';
import { pictureOf } from './pictures';
import type { ComponentOption, Quantity, Requirement, SourceQuantity } from '@sdk/checks';
import { wireFor } from '@sdk/circuit';
import type { Plot, Slider } from '@sdk/model';
import type { Localized } from '@sdk/text';
import { PLACEHOLDER } from '@sdk/values';
import { invoke } from '../engine/pkg/quantus_learning_engine.js';
import type { Data } from '../format/lesson';
import { parseRange, rangeValues } from '../format/ranges';
import { circuitSpec, drawCircuit } from './circuit';
import { chosen, valueAt } from './draw-values';
import { evaluate, holds } from './expression';
import { symKey } from './formula';
import { engineTex, plainString, unitTex, valueTex } from './format';
import { FIELD_UNITS } from './layout';
import { localized } from './locales';
import { changesOf, formulaParts, KINDS, LETTER, SI, type KindBuilder, type StationContext } from './stations';
import { hasKey, perLanguage, textFor } from './texts';
import type { NumberValue } from './values';

/**
 * The station blocks that work with the circuit (spec/lesson.md § Station blocks): a model chosen
 * for a box frame, a fault found from readings, a circuit built to requirements, a component from
 * a catalogue, a slider explored, the equivalent source between two terminals. Each works out what
 * its check needs by solving the sheet's circuit while the sheet is drawn.
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

// ---------------------------------------------------------------------------------------------
// The engine, while drawing

/** The circuit solved by the engine, now; null without a solution. */
export function solveNow(elements: EditorElement[], terminalsAt?: [Point, Point]): Kirchhoff | null {
  const grid = (p: Point) => ({ x: p.x / GRID, y: p.y / GRID });
  const request = { ...toKirchhoffRequest(elements), ...(terminalsAt ? { terminals: terminalsAt.map(grid) } : {}) };
  try {
    const solved = JSON.parse(invoke('solve_kirchhoff', JSON.stringify({ request }))) as Kirchhoff;
    return solved.error ? null : solved;
  } catch {
    return null;
  }
}

/** A quantity (LaTeX with its unit) as a plain number in `unit` (LaTeX), by the engine. */
export function inUnit(latex: string, unit: string): number {
  const answer = JSON.parse(invoke('evaluate', JSON.stringify({ request: { latex: `\\frac{${latex}}{1\\,${unit}}`, sessionId: null, precision: null, at: null } }))) as { value: string };
  return Number(answer.value);
}

/** The base unit of each quantity, as Quantus writes it. */
const QUANTITY_UNIT: Record<Quantity, string> = { voltage: 'V', current: 'A', resistance: 'Ω', power: 'W' };

/** A unit as Quantus reads it after a number: `k\Omega`, `V`. */
const engineUnit = (unit: string) => unitTex(unit).replace(/^\\mathrm\{(.*)\}$/, '$1');

/** A part's quantity in a solution. */
const quantityIn = (solution: Kirchhoff | null, part: string, quantity: Quantity): CircuitValue | null => solution?.elements.find((e) => e.id === part)?.[quantity] ?? null;

/** A list field as words. */
const words = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : x === undefined ? [] : [String(x)]);

/** The id of a part a field names: the id itself, or a value (a pick) holding it. */
function partNamed(field: unknown, ctx: StationContext): string {
  const written = String(chosen(field, ctx.drawn));
  if (ctx.elements.some((e) => e.id === written)) return written;
  const value = valueAt(ctx.drawn, written) ?? evaluate(written, ctx.drawn.values);
  const id = value.kind === 'word' ? value.word : value.kind === 'record' ? value.id : undefined;
  if (!id || !ctx.elements.some((e) => e.id === id)) throw new Error(`${written}: no part of the circuit`);
  return id;
}

/** The sheet's circuit laid out again: its frames with their members and terminals. */
function laidFrames(ctx: StationContext) {
  const spec = circuitSpec(ctx.drawn);
  if (!spec) throw new Error('the lesson has no circuit');
  return drawCircuit(spec, ctx.drawn).frames;
}

/** A key's text where the locales have it, else the app's. */
const textOr = (ctx: StationContext, key: string, app: string): Localized => textFor(ctx.scope, hasKey(ctx.scope, key) ? key : app);

// ---------------------------------------------------------------------------------------------
// The blocks

export const BLOCK_KINDS: Record<string, KindBuilder> = {
  /** A1: the frame's contents and the options made of them by swaps; right the one marked so; their pictures turned by `turn` quarter turns. */
  model: (fields, ctx, id) => {
    const frameId = String(fields.frame);
    const frame = laidFrames(ctx).find((f) => f.id === frameId);
    if (!frame) throw new Error(`model ${id}: no frame ${frameId}`);
    const inside = ctx.elements.filter((e) => frame.members.includes(e.id));
    const specs: ModelSpec[] = ((fields.options ?? []) as Data[]).map((option) => {
      const oid = String(option.id);
      const right = option.right === true;
      const whyKey = typeof option.why === 'string' ? option.why : `${id}.why.${oid}`;
      const swaps = Object.entries(isMap(option.swap) ? option.swap : {}).map(([part, to]): [EditorElement, EditorElement] => {
        const from = inside.find((e) => e.id === part);
        if (!from) throw new Error(`model ${id}: ${part} is not in the frame ${frameId}`);
        return [from, to === 'wire' ? wireFor(from, `${part}w`) : { ...from, kind: String(to) as EditorKind }];
      });
      return {
        id: oid,
        label: textFor(ctx.scope, typeof option.text === 'string' ? option.text : `${id}.option.${oid}`),
        ...(right ? { right: true } : {}),
        ...(!right && hasKey(ctx.scope, whyKey) ? { why: textFor(ctx.scope, whyKey) } : {}),
        swaps,
      };
    });
    if (specs.filter((s) => s.right).length !== 1) throw new Error(`model ${id}: one option is right`);
    return { kind: 'A1', check: { type: 'model', frame: frameId, options: modelChoice(ctx.drawn.random, inside, frame.terminals, specs, Number(fields.turn ?? 0)) } };
  },

  /** A17: the part broken, and what the meters then read, by solving the circuit without it. */
  fault: (fields, ctx) => {
    const part = partNamed(fields.part, ctx);
    const solved = solveNow(ctx.elements.filter((e) => e.id !== part));
    const readings = words(fields.readings).map((reading) => {
      const [at, quantity] = reading.split('.') as [string, Quantity];
      const value = quantityIn(solved, at, quantity)?.result;
      return { part: at, quantity, value: value ?? `0\\,\\mathrm{${engineUnit(QUANTITY_UNIT[quantity])}}` };
    });
    return { kind: 'A17', check: { type: 'fault', readings, part } };
  },

  /** A15: the circuit less `remove` without its wires to start from, the requirements, the circuit itself as the example. */
  build: (fields, ctx, id) => {
    const remove = words(fields.remove);
    // Into the lesson's circuit, or into a picture of its own.
    const elements = typeof fields.circuit === 'string' ? pictureOf(fields.circuit, ctx.drawn) : ctx.elements;
    const start = elements.filter((e) => e.kind !== 'wire' && !remove.includes(e.id));
    const bound = (x: unknown, quantity: Quantity) => {
      if (x === undefined) return undefined;
      const value = evaluate(chosen(x, ctx.drawn) as string | number, ctx.drawn.values) as NumberValue;
      return engineTex({ ...value, unit: value.unit ?? QUANTITY_UNIT[quantity] });
    };
    const requirements: Requirement[] = ((fields.requirements ?? []) as Data[]).map((r, k) => {
      const quantity = r.quantity as Quantity;
      const [min, max] = [bound(r.min, quantity), bound(r.max, quantity)];
      const key = typeof r.text === 'string' ? r.text : `${id}.requirement.${k + 1}`;
      const text = hasKey(ctx.scope, key)
        ? textFor(ctx.scope, key)
        : perLanguage(ctx.scope, (language) => `${textFor(ctx.scope, `app.quantity.${quantity}`)[language] ?? ''} ${String(r.part)}: ${[min && `≥ $${min}$`, max && `≤ $${max}$`].filter(Boolean).join(', ')}`);
      return { part: String(r.part), quantity, ...(min ? { min } : {}), ...(max ? { max } : {}), text };
    });
    const palette = words(fields.palette) as EditorKind[];
    return {
      kind: 'A15',
      check: { type: 'build', start, palette, requirements, example: elements },
      // The editor is not on a phone: the choice offered instead there.
      ...(fields.instead !== undefined ? { more: { devices: ['desktop', 'tablet'] } } : {}),
    };
  },

  /** A21: up to five ratings of the catalogue around the least that does; the smallest (largest) of those that do is right. */
  component: (fields, ctx, id) => {
    const { drawn } = ctx;
    const catalogues = Array.isArray(fields.catalogue) ? (fields.catalogue as Data[]) : [{ table: fields.catalogue }];
    const found = catalogues.find((c) => c.when === undefined || holds(String(c.when), drawn.values));
    if (!found) throw new Error(`component ${id}: no catalogue holds`);
    const tableId = String(found.table).replace(/^table\./, '');
    const table = drawn.tables[tableId];
    if (!table) throw new Error(`component ${id}: no table ${tableId}`);
    const unit = String(((table.units ?? {}) as Data).value ?? '');
    const rows = Object.entries((table.rows ?? {}) as Record<string, Data>)
      .map(([row, data]) => ({ row, value: Number(data.value) }))
      .sort((p, q) => p.value - q.value);
    // A bound in the catalogue's unit.
    const inTableUnit = (x: unknown) => {
      if (x === undefined) return undefined;
      const value = evaluate(chosen(x, drawn) as string | number, drawn.values) as NumberValue;
      const factor = (u?: string) => (u && SI[u]) || 1;
      return value.unit && value.unit !== unit ? (value.value * factor(value.unit)) / factor(unit) : value.value;
    };
    const need = inTableUnit(fields.need);
    const most = inTableUnit(fields.most);
    const best = fields.best === 'largest' ? 'largest' : fields.best === 'smallest' || need !== undefined ? 'smallest' : undefined;
    const fits = (v: number) => (need === undefined || v >= need * (1 - 1e-9)) && (most === undefined || v <= most * (1 + 1e-9));
    const right = best === 'largest' ? rows.map((r) => r.value).filter(fits).pop() : rows.map((r) => r.value).find(fits);
    if (right === undefined) throw new Error(`component ${id}: no rating of ${tableId} does`);
    const at = rows.findIndex((r) => r.value === right);
    const from = Math.max(0, Math.min(at - 2, rows.length - 5));
    const options: ComponentOption[] = rows.slice(from, from + 5).map(({ row, value }) => ({
      id: row,
      label: localized(ctx.locales, `table.${tableId}.${row}`) ?? perLanguage(ctx.scope, (language) => valueTex({ kind: 'number', value, ...(unit ? { unit } : {}) }, language)),
      value,
    }));
    return {
      kind: 'A21',
      check: {
        type: 'component',
        options,
        ...(need !== undefined ? { min: need } : {}),
        ...(most !== undefined ? { max: most } : {}),
        ...(best ? { best } : {}),
        why: { low: textOr(ctx, `${id}.why.low`, 'app.component.why.low'), high: textOr(ctx, `${id}.why.high`, 'app.component.why.high'), ...(best ? { best: textOr(ctx, `${id}.why.best`, 'app.component.why.best') } : {}) },
      },
    };
  },

  /** A19: the slider over a part's field, the plot of the quantity asked over it, the answer at `at`. */
  explore: (fields, ctx, id) => {
    const { slider: written, at, minus, ...rest } = fields;
    if (!isMap(written)) throw new Error(`explore ${id}: no slider`);
    const base = KINDS.value(rest, ctx, id);
    const check = base.check;
    if (check.type !== 'value' || !check.part || !check.quantity) throw new Error(`explore ${id}: a part and its quantity are explored`);
    const { part, quantity } = check;
    const field = String(written.field) as Slider['field'];
    const numberOf = (x: unknown) => (evaluate(chosen(x, ctx.drawn) as string | number, ctx.drawn.values) as NumberValue).value;
    // The slider's values: a range, or `min`, `max` and `step` worked out from the sheet's values.
    const values = written.range !== undefined ? rangeValues(parseRange(String(written.range))) : [];
    const [min, max] = values.length ? [values[0], values[values.length - 1]] : [numberOf(written.min), numberOf(written.max)];
    const stepOf = () => (values.length > 1 ? Number((values[1] - values[0]).toPrecision(6)) : written.step !== undefined ? numberOf(written.step) : Number(((max - min) / 100).toPrecision(1)));
    const xUnit = engineUnit(typeof written.unit === 'string' ? written.unit : FIELD_UNITS[field] ?? '');
    const yUnitName = check.unit ?? QUANTITY_UNIT[quantity];
    const yUnit = engineUnit(yUnitName);
    // `{x}` in the template is the slider's value; `{name}` a value of the sheet, with its unit.
    const template =
      typeof written.template === 'string'
        ? written.template.replace(/\{([a-z][a-z0-9_]*)\}/g, (whole, name: string) => {
            const value = name === 'x' ? undefined : valueAt(ctx.drawn, name);
            return value?.kind === 'number' ? engineTex(value) : whole;
          })
        : undefined;
    const also = words(written.also);
    const setAt = (x: number) => (template ? template.replace(/\{x\}/g, String(x)) : `${x}${xUnit}`);
    /** The quantity explored, with the slider at `x`, in the plot's unit. */
    const y = (x: number) => {
      const elements = ctx.elements.map((e) => (e.id === written.part || also.includes(e.id) ? { ...e, [field]: setAt(x) } : e));
      const solved = solveNow(elements);
      const value = quantityIn(solved, part, quantity)?.result;
      if (!value) throw new Error(`explore ${id}: no ${quantity} at ${part} with ${String(written.part)} at ${x}`);
      // `minus`: another part's quantity taken off (B11's bridge voltage, U_3 − U_4).
      const less = typeof minus === 'string' ? quantityIn(solved, minus, quantity)?.result : undefined;
      if (typeof minus === 'string' && !less) throw new Error(`explore ${id}: no ${quantity} at ${minus}`);
      return inUnit(value, yUnit) - (less ? inUnit(less, yUnit) : 0);
    };
    // The quantity is a Möbius function of the slider's value: (a + b x) / (c + d x), from three points.
    const xs = [min || values[1] || stepOf() || 1, (min + max) / 2, max];
    const ys = xs.map(y);
    const rows = xs.map((x, k) => [1, x, -ys[k], -ys[k] * x]);
    const minor = (skip: number) => {
      const m = rows.map((r) => r.filter((_, j) => j !== skip));
      return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    };
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => (k % 2 ? -1 : 1) * minor(k));
    const f = (x: number) => (a + b * x) / (c + d * x);
    const probe = (min + 2 * max) / 3;
    if (Math.abs(f(probe) - y(probe)) > 1e-6 * Math.max(1, Math.abs(y(probe)))) throw new Error(`explore ${id}: the ${quantity} at ${part} is no plain function of the slider`);
    // Terms numerically zero left out; numbers written plainly (an exponent's e is Euler's number to the engine).
    const largest = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
    const zero = (v: number) => Math.abs(v) < 1e-9 * largest;
    const n = (v: number) => plainString(Number(v.toPrecision(10)));
    const sum = (constant: number, slope: number) => {
      const terms = [...(zero(constant) ? [] : [n(constant)]), ...(zero(slope) ? [] : [`${n(slope)} \\cdot x`])];
      return terms.join(' + ').replace(/\+ -/g, '- ') || '0';
    };
    const latex = zero(d) ? sum(a / c, b / c) : `\\frac{${sum(a, b)}}{${sum(c, d)}}`;
    const samples = Array.from({ length: 41 }, (_, k) => f(min + ((max - min) * k) / 40));
    const nice = (v: number) => {
      if (v === 0) return 0;
      const p = 10 ** Math.floor(Math.log10(Math.abs(v)));
      const step = [1, 2, 2.5, 5, 10].find((s) => s * p >= Math.abs(v))! * p;
      return Math.sign(v) * step;
    };
    const symbolOf = (x: unknown, fallback: string) => (typeof x === 'string' ? x : fallback);
    const plot: Plot = {
      latex,
      x: { symbol: symbolOf(written.symbol, field), unit: xUnit, min: Math.min(0, min), max },
      y: { symbol: symbolOf(fields.symbol, (typeof fields.of === 'string' && (valueAt(ctx.drawn, fields.of) as NumberValue | undefined)?.symbol) || LETTER[quantity]), unit: yUnit, min: Math.min(0, nice(Math.min(...samples))), max: nice(Math.max(...samples)) },
    };
    const startAt = written.start !== undefined ? (evaluate(chosen(written.start, ctx.drawn) as string | number, ctx.drawn.values) as NumberValue).value : undefined;
    const current = ctx.elements.find((e) => e.id === written.part)?.[field as keyof EditorElement];
    const start = startAt ?? (typeof current === 'string' ? inUnit(current, xUnit) : min);
    const slider: Slider = {
      part: String(written.part),
      ...(also.length ? { also } : {}),
      field,
      ...(template ? { template } : {}),
      symbol: plot.x.symbol,
      unit: xUnit,
      min,
      max,
      step: stepOf(),
      start: Math.min(max, Math.max(min, start)),
    };
    // Another value asked (`asks`, a slider value read off the plot): the station is that value's,
    // its working and solution too; `of` and `part` say only what is plotted.
    if (typeof fields.asks === 'string') {
      const { part: _part, asks, ...own } = rest;
      const station = KINDS.value({ ...own, of: asks }, ctx, id);
      if (station.check.type !== 'value') throw new Error(`explore ${id}: asks ${String(asks)}, no value`);
      return { ...station, kind: 'A19', check: { ...station.check, tolerance: typeof fields.tolerance === 'number' ? fields.tolerance : 0.04 }, more: { slider, plot } };
    }
    // Asked at a slider value: the quantity there, read off the plot.
    const asked =
      at !== undefined
        ? { type: 'value' as const, expected: `${Number(y((evaluate(chosen(at, ctx.drawn) as string | number, ctx.drawn.values) as NumberValue).value).toPrecision(12))}${yUnit}`, tolerance: typeof fields.tolerance === 'number' ? fields.tolerance : 0.04 }
        : check;
    return { ...base, kind: 'A19', check: asked, more: { slider, plot } };
  },

  /** The equivalent source between two named terminals: of every part but the load between them. */
  'equivalent-source': (fields, ctx) => {
    const quantity = String(fields.quantity ?? 'voltage') as SourceQuantity;
    const [a, b] = words(fields.between ?? ['A', 'B']);
    const frames = laidFrames(ctx);
    const pointOf = (name: string): { at: Point; frame: string[] } => {
      for (const frame of frames)
        for (const t of frame.terminals) {
          if (t.name !== name) continue;
          const element = ctx.elements.find((e) => e.id === t.part)!;
          const ends = terminals(element);
          return { at: (t.pin === 0 ? ends.a : ends.b)!, frame: frame.members };
        }
      throw new Error(`equivalent-source: no terminal ${name}`);
    };
    const [pa, pb] = [pointOf(a), pointOf(b)];
    const load = new Set([...pa.frame, ...pb.frame]);
    // Every part and wire but the load's: the engine solves just these between A and B.
    const network = ctx.elements.filter((e) => !load.has(e.id)).map((e) => e.id);
    // The circuit changed so first: B12's share of one supply, the other bridged.
    const changes = changesOf(chosen(fields.change, ctx.drawn, true), ctx.drawn);
    // `of` a value and its `formula`: the working, the solution and the hint `formula` from it, as a value station's.
    const of = typeof fields.of === 'string' ? fields.of : undefined;
    const formula = typeof fields.formula === 'string' ? fields.formula : undefined;
    const symbol = typeof fields.symbol === 'string' ? fields.symbol : { voltage: 'U_0', resistance: 'R_i', current: 'I_k' }[quantity];
    const key = symbol.replace(/[^A-Za-z0-9]/g, '_');
    const shown = of ? `\\sym{${symKey(of)}}` : symbol;
    const title = perLanguage(ctx.scope, (language) => `${textFor(ctx.scope, `app.quantity.${quantity}`)[language] ?? ''} $${shown}$`);
    // Its working: the engine's value for it, until the reduction is written out step by step.
    const result = solveNow(ctx.elements.filter((e) => !load.has(e.id)), [pa.at, pb.at])?.source?.[quantity]?.result;
    if (!result) throw new Error(`equivalent-source: no ${quantity} between ${a} and ${b}`);
    return {
      kind: 'A10',
      check: { type: 'value', source: quantity, at: [pa.at, pb.at], network, ...(changes.length ? { changes } : {}) },
      title,
      placeholder: PLACEHOLDER[quantity],
      ...(of && formula ? formulaParts(of, formula, ctx) : { working: [{ quantity: key, formula: result, names: { [key]: symbol } }] }),
    };
  },
};

Object.assign(KINDS, BLOCK_KINDS);
