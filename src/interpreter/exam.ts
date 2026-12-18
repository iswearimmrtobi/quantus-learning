import { examPart, type Carry, type Exam, type ExamPart } from '@sdk/exam';
import type { Random } from '@sdk/random';
import type { Worksheet } from '@sdk/model';
import type { PackJson } from '../format/build';
import { readStation, scenariosOf, stationsOf, variantsOf, type Data } from '../format/lesson';
import './forms';
import { drawValues, type Bound, type Drawn } from './draw-values';
import { evaluate, holds } from './expression';
import { formulaNames, parseFormula } from './formula';
import { lessonLocales } from './lesson';
import { partEntries } from './layout';
import { localized, type Locales } from './locales';
import { namedKeys, sheetOf, symbolsOf, withSymbols } from './sheet';
import { valueName } from './stations';
import { textFor, type TextScope } from './texts';
import type { RecordValue, Value } from './values';

/**
 * An exam of the format 2 drawn (spec/exam.md § Drawing an exam): its values and scenario, then
 * each part as its lesson in a variant and a scenario of the exam's own, the values `with` binds
 * taken from earlier parts or the exam, those `carry` binds from the value an earlier station
 * asks (the learner's own answer replaces it while shown, `Carry`), only the stations it keeps.
 */

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/** A part as drawn: its letter, its lesson's drawing and sheet, for the parts after it. */
interface DrawnPart {
  letter: string;
  lesson: string;
  drawn: Drawn;
  sheet: Worksheet;
}

/** The values an exam's expressions read: the exam's own bare and as `exam.…`, each earlier part's as `<letter>.…`. */
function examScope(exam: Drawn, parts: DrawnPart[]): Record<string, Value> {
  const record = (values: Record<string, Value>): RecordValue => ({ kind: 'record', fields: values });
  return { ...exam.values, exam: record(exam.values), ...Object.fromEntries(parts.map((p) => [p.letter, record(p.drawn.values)])) };
}

/** What a binding's expression gives: a value named (with its unit and symbol), else the expression worked out. */
function boundBy(expression: unknown, values: Record<string, Value>): Value {
  if (typeof expression === 'string' && /^[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_-]*)*$/.test(expression)) {
    const [first, ...rest] = expression.split('.');
    let at: Value | undefined = values[first];
    for (const step of rest) at = at?.kind === 'record' ? at.fields[step] : undefined;
    if (at) return at;
  }
  return evaluate(expression as string | number, values);
}

/** The value a lesson's value station asks, by its id: its `of`. */
function askedBy(lesson: Data, station: string, drawn: Drawn): string {
  const ref = stationsOf(lesson).find((s) => s.id === station);
  if (!ref) throw new Error(`no station ${station}`);
  const of = readStation({ [ref.kind]: ref.fields }).fields.of ?? ref.fields.of;
  if (typeof of !== 'string') throw new Error(`the station ${station} asks no value (of)`);
  return valueName(of, drawn);
}

/** The parts of a circuit whose field reads `name`, as the carries that set them. */
function carriesOf(written: unknown, name: string, from: number, station: string): Carry[] {
  const circuit = isMap(written) ? written : {};
  // A circuit by variant: the parts of each of its circuits.
  const circuits = typeof circuit.by === 'string' ? Object.entries(circuit).flatMap(([key, c]) => (key !== 'by' && isMap(c) ? [c] : [])) : [circuit];
  const carries = circuits.flatMap((c) => partEntries(c)).flatMap((entry) =>
    Object.entries(entry).flatMap(([field, expression]) => {
      if (typeof expression !== 'string' || ['id', 'kind', 'frame', 'label', 'card'].includes(field)) return [];
      try {
        return formulaNames(parseFormula(expression)).includes(name) ? [{ from, station, element: entry.id as string, field }] : [];
      } catch {
        return [];
      }
    }),
  );
  return carries.filter((c, k) => carries.findIndex((d) => d.element === c.element && d.field === c.field) === k);
}

/** The lesson with its Given station (or stations) listing `values` only. */
function withGiven(lesson: Data, values: unknown[]): Data {
  const restated = (station: unknown) => (isMap(station) && isMap(station.given) ? { given: { ...station.given, values } } : isMap(station) && Array.isArray(station.given) ? { given: values } : station);
  const parts = Array.isArray(lesson.parts) ? lesson.parts.map((part) => (isMap(part) && Array.isArray(part.stations) ? { ...part, stations: part.stations.map(restated) } : part)) : lesson.parts;
  return { ...lesson, parts };
}

/** Draws the exam `id` for the seed's `random`. */
export function drawExam(pack: PackJson, id: string, data: Data, random: Random): Exam {
  const file = `exams/${id}.yaml`;
  const locales: Locales = lessonLocales(pack, data);
  // 1. and 2.: the exam's values and its scenario.
  const exam = drawValues({ ...data, parts: undefined }, id, file, 'default', random, pack.tables as Record<string, Data>);
  const examTexts: TextScope = { locales, namespace: id, lookup: (name) => exam.values[name], ...(exam.scenario ? { scenario: `${id}.scenario.${exam.scenario.id}` } : {}) };

  const drawnParts: DrawnPart[] = [];
  const parts: ExamPart[] = [];
  for (const [letter, written] of Object.entries((data.parts ?? {}) as Record<string, Data>)) {
    const values = examScope(exam, drawnParts);
    if (written.when !== undefined && !holds(written.when as string, values)) continue;
    const where = `${file}, part ${letter}`;
    const task = textFor(examTexts, `task.${letter}`);
    const keep = (written.stations ?? []) as string[];
    const asked = Array.isArray(written.asked) ? (written.asked as string[]) : undefined;
    const indexOf = (other: unknown) => {
      const k = drawnParts.findIndex((p) => p.letter === other);
      if (k < 0) throw new Error(`${where}: no part ${String(other)} before it`);
      return k;
    };

    /** The part with only its stations kept: a symbol no kept station names written as the value's. */
    const kept = (part: ExamPart, drawn: Drawn): ExamPart => {
      const stations = [...part.worksheet.parts.flatMap((p) => p.stations), ...part.worksheet.further];
      return { ...part, worksheet: withSymbols(part.worksheet, symbolsOf(drawn), namedKeys(stations)) };
    };

    if (typeof written.same === 'string') {
      const same = drawnParts[indexOf(written.same)];
      parts.push(kept(examPart(letter, task, same.sheet, keep, { ...(asked ? { asked } : {}) }), same.drawn));
      drawnParts.push({ ...same, letter });
      continue;
    }

    const lessonId = String(written.lesson);
    const lesson = pack.lessons[lessonId];
    if (!lesson) throw new Error(`${where}: no lesson ${lessonId}`);
    const variants = Object.keys(variantsOf(lesson));
    const variant = Array.isArray(written.variant) ? random.pick(written.variant as string[]) : typeof written.variant === 'string' ? written.variant : random.pick(variants);

    // The part's scenario: its own (texts under the exam's scenario.<letter>), or the exam's drawn one.
    let scenarios: Record<string, Data> | undefined;
    let scenarioTexts: string | undefined;
    if (written.scenario === 'exam') {
      if (!exam.scenario) throw new Error(`${where}: the exam draws no scenario`);
      scenarios = { [exam.scenario.id]: exam.scenario.data };
      scenarioTexts = `${id}.scenario.${exam.scenario.id}`;
    } else if (isMap(written.scenario)) {
      scenarios = { [letter]: written.scenario };
      scenarioTexts = `${id}.scenario.${letter}`;
    } else if (typeof written.scenario === 'string') {
      // A scenario of the lesson, by its id (the motorhome's): its texts the lesson's.
      const own = scenariosOf(lesson)[written.scenario];
      if (!own) throw new Error(`${where}: the lesson ${lessonId} has no scenario ${written.scenario}`);
      // The flags the lesson's other scenarios set, false here as in a draw of the lesson.
      const flags = Object.values(scenariosOf(lesson)).flatMap((other) => Object.entries(other ?? {}).filter(([, v]) => typeof v === 'boolean').map(([k]) => k));
      scenarios = { [written.scenario]: { ...Object.fromEntries(flags.map((flag) => [flag, false])), ...own } };
    }

    // `with`: values and scenario fields of earlier parts or the exam; `carry`: the value an earlier station asks.
    const bound: Bound = { values: {}, scenario: {} };
    for (const [name, expression] of Object.entries((written.with ?? {}) as Data)) {
      const value = boundBy(expression, values);
      if (name.startsWith('scenario.')) bound.scenario![name.slice('scenario.'.length)] = value;
      else bound.values![name] = value;
    }
    const carries: Carry[] = [];
    const pendingCarries: { name: string; from: number; station: string }[] = [];
    for (const [name, source] of Object.entries((written.carry ?? {}) as Data)) {
      const [other, station] = String(source).split('.');
      const from = drawnParts[indexOf(other)];
      const asks = askedBy(pack.lessons[from.lesson], station, from.drawn);
      const value = from.drawn.values[asks];
      if (!value) throw new Error(`${where}: carry ${name}: part ${other} has no value ${asks}`);
      bound.values![name] = value.kind === 'number' ? { ...value, from: other } : value;
      pendingCarries.push({ name, from: indexOf(other), station });
    }

    // The part's own `values` and `circuit`, added to its scenario as a lesson scenario's own: a value
    // of a name the lesson has takes its place, the circuit the lesson's (the Wohnmobil's e): the
    // fridge of b) on its cable). `given`: what its Given lists, in place of the lesson's.
    if (isMap(written.values) || isMap(written.circuit)) {
      if (!scenarios) throw new Error(`${where}: values or a circuit of its own need a scenario`);
      const [[key, own]] = Object.entries(scenarios);
      scenarios = { [key]: { ...own, ...(isMap(written.values) ? { values: { ...(isMap(own.values) ? own.values : {}), ...written.values } } : {}), ...(isMap(written.circuit) ? { circuit: written.circuit } : {}) } };
    }
    const scenarioData = scenarios ? Object.values(scenarios)[0] : undefined;
    const circuit = isMap(scenarioData?.circuit) ? scenarioData.circuit : lesson.circuit;
    for (const carry of pendingCarries) carries.push(...carriesOf(circuit, carry.name, carry.from, carry.station));
    const givenOnly = Array.isArray(written.given) ? withGiven(lesson, written.given) : lesson;
    const data2 = scenarios ? { ...givenOnly, scenarios } : givenOnly;
    const drawn = drawValues(data2, lessonId, `${where} (lessons/${lessonId}.yaml)`, variant, random, pack.tables as Record<string, Data>, bound, scenarioTexts);
    const lessonLocales2 = lessonLocales(pack, lesson);
    let sheet = sheetOf(drawn, lessonLocales2, data2);
    if (typeof written.text === 'string') {
      // The scenario's texts: the exam's for its own, the lesson's for one named by id.
      const texts = scenarioTexts ?? (drawn.scenario ? `${lessonId}.scenario.${drawn.scenario.id}` : undefined);
      const scope: TextScope = { locales, namespace: id, lookup: (name) => drawn.values[name], ...(texts ? { scenario: texts } : {}) };
      sheet = { ...sheet, scenario: textFor(scope, written.text) };
    }
    const startsFrom = typeof written.continues === 'string' ? indexOf(written.continues) : undefined;
    parts.push(kept(examPart(letter, task, sheet, keep, { ...(carries.length ? { carries } : {}), ...(startsFrom !== undefined ? { startsFrom } : {}), ...(asked ? { asked } : {}) }), drawn));
    drawnParts.push({ letter, lesson: lessonId, drawn, sheet });
  }

  return {
    id,
    title: localized(locales, `${id}.title`) ?? { en: id },
    scenario: textFor(examTexts, 'story'),
    parts,
  };
}
