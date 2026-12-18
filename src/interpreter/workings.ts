import type { Quantity } from '@sdk/checks';
import type { WorkingStep } from '@sdk/model';
import type { Localized } from '@sdk/text';
import type { Data } from '../format/lesson';
import { circuitSpec, expanded } from './circuit';
import { chosen, valueAt, type Drawn } from './draw-values';
import { evaluate } from './expression';
import { engineTex } from './format';
import type { Entry } from './layout';
import type { NumberValue, RecordValue } from './values';

/**
 * The workings an app derives (spec/lesson.md § Workings): a network's reduction, merge by merge
 * up its tree, then U, I and P down it to what the station asks (B7); a number's division steps
 * (D8); the star resistors of a delta (B23).
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);
const isPart = (e: Entry) => typeof e.id === 'string' && typeof e.kind === 'string';

const LETTER: Record<Quantity, string> = { voltage: 'U', current: 'I', resistance: 'R', power: 'P' };

/** A part's index as written under its letter: `R2` → `2`. */
const indexOf = (id: string) => (id.length > 1 ? id.replace(/^[A-Za-z]/, '') : '');

/** A quantity of a part, by key and name: `U_R2`, `U_{2}`. */
const ofPart = (id: string, quantity: Quantity) => ({ key: `${LETTER[quantity]}_${id}`, name: indexOf(id) ? `${LETTER[quantity]}_{${indexOf(id)}}` : LETTER[quantity] });

/** A resistance in a working: the engine's LaTeX with its unit. */
const ohms = (expression: unknown, drawn: Drawn) => engineTex({ ...(evaluate(chosen(expression, drawn) as string | number, drawn.values) as NumberValue), unit: 'Ω' });

interface Node {
  key: string;
  name: string | Localized;
  /** The parts under it, for the names of merged ones. */
  ids: string[];
  part?: string;
  series?: Node[];
  parallel?: Node[];
}

/** What a reduction asks to end at: a part's quantity, or the resistance between a source's terminals; and the circuit's changes first. */
export interface Asked {
  part?: string;
  quantity?: Quantity;
  between?: string;
  /** The parts taken out (a broken one): a branch in parallel is gone, a path in series open. */
  removed?: string[];
}

/** `entry` without the parts `removed`: a group in series with one gone is open, one in parallel loses that branch. */
export function without(entry: Entry, removed: string[]): Entry | null {
  if (isPart(entry)) return removed.includes(String(entry.id)) ? null : entry;
  if (Array.isArray(entry.series)) {
    const kept = (entry.series as Entry[]).map((e) => without(e, removed));
    return kept.some((e) => e === null) ? null : { series: kept as Entry[] };
  }
  const kept: Entry[] = ((entry.parallel ?? []) as Entry[]).flatMap((e) => without(e, removed) ?? []) as Entry[];
  return kept.length === 0 ? null : kept.length === 1 ? kept[0] : { parallel: kept };
}

/** The reduction of the sheet's loop: the source on the left, the network on the right. */
function reduction(drawn: Drawn, asked?: Asked): WorkingStep[] {
  const written = circuitSpec(drawn);
  // Written out as laid: a network of drawn values, item lists, counts worked out.
  const spec = written ? expanded(written, drawn) : undefined;
  const entries = spec?.loop as Entry[] | undefined;
  if (!entries || entries.length < 2) throw new Error('working reduce: the circuit is no loop of a source and a network');
  const [source, ...written_] = entries;
  const network = without(written_.length === 1 ? written_[0] : { series: written_ }, asked?.removed ?? []);
  if (!network) return [];
  const rest = [network];
  const values: Record<string, string> = {};
  const names: Record<string, string | Localized> = {};
  const steps: WorkingStep[] = [];
  const merged = (ids: string[]) => `R_{${ids.map(indexOf).join('')}}`;

  // Up the tree: each series or parallel group merged into one resistance.
  const up = (entry: Entry): Node => {
    if (isPart(entry)) {
      const { key, name } = ofPart(String(entry.id), 'resistance');
      values[key] = ohms(entry.r, drawn);
      names[key] = name;
      return { key, name, ids: [String(entry.id)], part: String(entry.id) };
    }
    const group = Array.isArray(entry.series) ? 'series' : 'parallel';
    const inner = ((entry[group] ?? []) as Entry[]).map(up);
    if (inner.length === 1) return inner[0];
    const ids = inner.flatMap((n) => n.ids);
    const key = `R_${ids.join('_')}`;
    const name = merged(ids);
    names[key] = name;
    const sym = (n: Node) => `\\sym{${n.key}}`;
    const formula =
      group === 'series'
        ? inner.map(sym).join(' + ')
        : inner.length === 2
          ? `\\frac{${sym(inner[0])} \\cdot ${sym(inner[1])}}{${sym(inner[0])} + ${sym(inner[1])}}`
          : `\\frac{1}{${inner.map((n) => `\\frac{1}{${sym(n)}}`).join(' + ')}}`;
    steps.push({ quantity: key, formula, values: {}, names: { [key]: name } });
    return { key, name, ids, [group]: inner };
  };
  const top = up(rest.length === 1 ? rest[0] : { series: rest });
  // The total resistance named so, the whole network's.
  if (!top.part) names[top.key] = { en: 'R_{total}', de: 'R_{ges}' };
  if (steps.length) steps[steps.length - 1] = { ...steps[steps.length - 1], names: { [top.key]: names[top.key] } };

  // The source's voltage, or a current source's current, given.
  const fed = source.kind === 'currentSource' ? 'current' : 'voltage';
  const sourceKey = `${LETTER[fed]}_${String(source.id)}`;
  values[sourceKey] = engineTex({ ...(evaluate(chosen(fed === 'current' ? source.i : source.u, drawn) as string | number, drawn.values) as NumberValue), unit: fed === 'current' ? 'A' : 'V' });
  names[sourceKey] = LETTER[fed];

  // Down the tree: the current and voltage of each group, then each part's U, I and P.
  const key = (n: Node, q: Quantity) => (n.part ? ofPart(n.part, q).key : `${LETTER[q]}_${n.ids.join('_')}`);
  const nameOf = (n: Node, q: Quantity) => (n.part ? ofPart(n.part, q).name : `${LETTER[q]}_{${n.ids.map(indexOf).join('')}}`);
  const line = (n: Node, q: Quantity, formula: string) => {
    const k = key(n, q);
    names[k] = n === top && q !== 'power' ? LETTER[q] : nameOf(n, q);
    steps.push({ quantity: k, formula, names: { [k]: names[k] } });
  };
  const down = (n: Node, known: { current?: string; voltage?: string }) => {
    let { current, voltage } = known;
    if (current && !voltage) {
      line(n, 'voltage', `\\sym{${current}} \\cdot \\sym{${n.key}}`);
      voltage = key(n, 'voltage');
    } else if (voltage && !current) {
      line(n, 'current', `\\frac{\\sym{${voltage}}}{\\sym{${n.key}}}`);
      current = key(n, 'current');
    }
    if (n.part) {
      line(n, 'power', `\\sym{${voltage}} \\cdot \\sym{${current}}`);
      return;
    }
    for (const child of n.series ?? []) down(child, { current });
    for (const child of n.parallel ?? []) down(child, { voltage });
  };
  // What the source gives, written down first where the network's parts take it as it is: the
  // voltage across a network in parallel, the current through one in series.
  if ((fed === 'voltage' && top.parallel) || (fed === 'current' && top.series)) {
    line(top, fed, `\\sym{${sourceKey}}`);
    down(top, { [fed]: key(top, fed) });
  } else down(top, { [fed]: sourceKey });

  // Each line with the values it uses (only results carry over); to what the station asks, no further.
  const filled = steps.map((step) => {
    if (!('formula' in step) || !step.formula) return step;
    const own: Record<string, string> = {};
    for (const [, k] of step.formula.matchAll(/\\sym\{(\w+)\}/g)) if (values[k]) own[k] = values[k];
    const stepNames = Object.fromEntries([...step.formula.matchAll(/\\sym\{(\w+)\}/g)].map(([, k]) => [k, names[k]]));
    return { ...step, values: own, names: { ...stepNames, ...step.names } };
  });
  // The resistance between the source's terminals: the merges, no further.
  if (asked?.between !== undefined) {
    // A network left one resistor (another broken): it is the resistance between the terminals.
    if (top.part) return [{ quantity: 'R_net', formula: `\\sym{${top.key}}`, values: { [top.key]: values[top.key] }, names: { R_net: { en: 'R_{total}', de: 'R_{ges}' }, [top.key]: names[top.key] } }];
    return filled.slice(0, filled.findIndex((s) => s.quantity === top.key) + 1);
  }
  if (!asked?.part || !asked.quantity) return filled;
  const end = filled.findIndex((s) => s.quantity === (asked.part === String(source.id) ? key(top, asked.quantity!) : ofPart(asked.part!, asked.quantity!).key));
  if (end < 0) return filled;
  // Only the lines the asked one rests on, from it backwards.
  const needed = new Set([filled[end].quantity]);
  const kept: WorkingStep[] = [];
  for (const step of filled.slice(0, end + 1).reverse()) {
    if (!step.quantity || !needed.has(step.quantity)) continue;
    kept.unshift(step);
    for (const [, k] of (step.formula ?? '').matchAll(/\\sym\{(\w+)\}/g)) needed.add(k);
  }
  return kept;
}

/** The repeated division of a number by its base, a line each: `13 = 6 · 2 + 1`. */
function division(spec: Data, drawn: Drawn): WorkingStep[] {
  const base = Number(spec.base ?? 2);
  const steps: WorkingStep[] = [];
  for (let n = (evaluate(chosen(spec.division, drawn) as string | number, drawn.values) as NumberValue).value; n > 0; n = Math.floor(n / base))
    steps.push({ line: `${n} = ${Math.floor(n / base)} \\cdot ${base} + ${n % base}` });
  return steps;
}

/** The star resistors of a delta: at each corner the product of the two members there over the sum of all three. */
function star(spec: Data, drawn: Drawn): WorkingStep[] {
  const delta = valueAt(drawn, String(spec.star)) as RecordValue | undefined;
  if (delta?.kind !== 'record') throw new Error(`working star: ${String(spec.star)} is no delta`);
  const members = (delta.fields.members as { items: RecordValue[] }).items;
  const corners = (delta.fields.corners as { items: { word: string }[] }).items.map((c) => c.word);
  const keys = members.map((m) => ofPart(String(m.id), 'resistance'));
  const values = Object.fromEntries(members.map((m, k) => [keys[k].key, engineTex(m.fields.r as NumberValue)]));
  // Member 0 joins corners 0 and 1, member 1 corners 0 and 2, member 2 corners 1 and 2.
  const at: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  const sym = (k: number) => `\\sym{${keys[k].key}}`;
  const sum = `${sym(0)} + ${sym(1)} + ${sym(2)}`;
  return at.map(([a, b], k) => {
    const corner = corners[k];
    const key = `R_${corner}`;
    return {
      quantity: key,
      formula: `\\frac{${sym(a)} \\cdot ${sym(b)}}{${sum}}`,
      values,
      names: { [key]: `R_{${corner}}`, ...Object.fromEntries(keys.map((x) => [x.key, x.name])) },
    };
  });
}

/** A working as `working:` writes one of the app's: reduce, division, star. */
export function derivedWorking(spec: unknown, drawn: Drawn, asked?: Asked): WorkingStep[] {
  if (!isMap(spec)) return [];
  if (spec.reduce !== undefined) return reduction(drawn, asked);
  if (spec.division !== undefined) return division(spec, drawn);
  if (spec.star !== undefined) return star(spec, drawn);
  throw new Error(`working: no derived working ${Object.keys(spec).join(', ')}`);
}
