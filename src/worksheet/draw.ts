import { GRID, isIdealWire, terminals, type EditorElement, type EditorKind } from '@quantus/circuit/model';
import type { Point } from '@quantus/schematic/geometry';
import type { Frame } from '@quantus/schematic/frames';
import { withRightModels } from './answers';
import type { Change, Check, Station, Verdict, Warning, Worksheet, WorksheetFrame } from './model';

/**
 * A27 "Draw the circuit from the text" (levels 3 and 4): the learner draws the worksheet's circuit
 * in an empty editor, names its parts and frames the real components, before anything else. The
 * reference is the circuit with the right model in every placeholder frame, so the drawing answers
 * the model choices (A1) too.
 */

/** What the learner drew: the parts and wires, and the frames around them. */
export interface DrawnCircuit {
  elements: EditorElement[];
  frames: Frame[];
}

export const DRAW_ID = 'draw';

/** The frames of the worksheet with the right model's parts as the members of a placeholder. */
export function referenceFrames(worksheet: Worksheet): WorksheetFrame[] {
  const models = new Map(
    [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) =>
      s.check.type === 'model' ? [[s.check.frame, s.check.options.find((o) => o.right)!] as const] : [],
    ),
  );
  return worksheet.frames.map((frame) => {
    const model = models.get(frame.id);
    return model ? { ...frame, members: model.elements.map((e) => e.id), terminals: model.terminals ?? frame.terminals, closed: false, box: undefined } : frame;
  });
}

/** The points the checks name on the figure (an equivalent source between A and B), each once. */
function pointsOf(worksheet: Worksheet): Point[] {
  const all = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) => [s, ...(s.instead ? [s.instead] : [])]);
  const points = all.flatMap((s) => (s.check.type === 'value' && s.check.source !== undefined ? s.check.at : []));
  return points.filter((p, k) => points.findIndex((q) => q.x === p.x && q.y === p.y) === k);
}

/** A point as a key of `points` in A27's verdict. */
export const pointKey = (p: Point) => `${p.x},${p.y}`;

/** The station, first on the sheet: the palette has the kinds of parts the circuit has, and wires. */
export function drawStation(worksheet: Worksheet): Station {
  const circuit = withRightModels(worksheet);
  const palette: EditorKind[] = [...new Set<EditorKind>([...circuit.map((e) => e.kind).filter((k) => k !== 'ground'), 'wire'])];
  return {
    id: DRAW_ID,
    kind: 'A27',
    title: { en: 'Draw the circuit', de: 'Zeichne die Schaltung' },
    question: {
      en: `Draw the circuit the text describes, with the values it gives. Name the parts, and frame the parts of each real component, labelled with its name.${worksheet.drawNote ? ` ${worksheet.drawNote.en}` : ''}`,
      de: `Zeichne die Schaltung, die der Text beschreibt, mit den Werten, die er gibt. Benenne die Bauteile, und rahme die Bauteile jedes echten Geräts ein, beschriftet mit seinem Namen.${worksheet.drawNote ? ` ${worksheet.drawNote.de}` : ''}`,
    },
    check: {
      type: 'draw',
      circuit,
      frames: referenceFrames(worksheet),
      palette,
      points: pointsOf(worksheet),
      ...(worksheet.open?.length ? { open: worksheet.open } : {}),
      ...(worksheet.drawNote ? { note: worksheet.drawNote } : {}),
    },
    devices: ['desktop'],
    hints: [
      { text: { en: 'Which real things does the text name? Each becomes a frame.', de: 'Welche echten Dinge nennt der Text? Jedes wird ein Rahmen.' } },
      circuit.some((e) => e.ratedP)
        ? {
            text: {
              en: 'Which parts model each of them? A device known by its rating plate is a resistor with its rated voltage and power.',
              de: 'Welche Bauteile bilden jedes davon nach? Ein Gerät, das man von seinem Typenschild kennt, ist ein Widerstand mit Nennspannung und Nennleistung.',
            },
          }
        : circuit.some((e) => e.kind === 'wire' && isPart(e))
          ? {
              text: {
                en: 'Which parts model each of them? Each core of a cable is a resistor of its own: draw it as one.',
                de: 'Welche Bauteile bilden jedes davon nach? Jede Ader eines Kabels ist ein Widerstand für sich: Zeichne sie als einen.',
              },
            }
          : { text: { en: 'Which parts model each of them: a source, a resistor, both?', de: 'Welche Bauteile bilden jedes davon nach: eine Quelle, ein Widerstand, beides?' } },
      { text: { en: 'Join them with wires as the text says: one after the other is in series, side by side in parallel.', de: 'Verbinde sie mit Leitungen, wie der Text es sagt: nacheinander ist in Reihe, nebeneinander parallel.' } },
    ],
    solution: { en: 'The circuit as the figure shows it.', de: 'Die Schaltung, wie das Schaltbild sie zeigt.' },
  };
}

/** What Quantus's `compare_circuits` answers. */
export interface Comparison {
  mapping: Record<string, string> | null;
  /** For each point asked, in grid steps, one of the drawing on the same node. */
  points?: ({ x: number; y: number } | null)[];
  difference: { kind: 'missing' | 'extra' | 'connection'; part: string } | { kind: 'value'; part: string; reference: string } | null;
}

/** What is wrong with a drawing: the circuit (with the part, the reference's for one missing) or a frame. */
export type DrawProblem =
  | { kind: 'missing'; part: string; partKind: string }
  | { kind: 'extra' | 'value' | 'connection'; part: string }
  | { kind: 'frameMissing' | 'frameMembers'; label: WorksheetFrame['label'] };

/** A part of the circuit, not a connection: anything but an ideal wire (a cable's core is one). */
export const isPart = (e: EditorElement) => !isIdealWire(e);

/** A part's kind as the learner draws it: a cable's core as a resistor. */
const kindOf = (e: EditorElement | undefined) => (!e ? '' : e.kind === 'wire' ? 'resistor' : e.kind);

/** The letters a part's name may start with, by its kind. */
const LETTERS: Partial<Record<EditorKind, string[]>> = { resistor: ['R'], voltageSource: ['U', 'V', 'E'], currentSource: ['I'] };

/** A part's name as a symbol: `Ri` as `R_{i}`, `R1` as `R_{1}`, `R` as it is. */
export const partSymbol = (id: string) => (id.length > 1 ? `${id[0]}_{${id.slice(1)}}` : id);

const label = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * A27: the drawing judged, once Quantus has compared its circuit with the reference. Then each
 * frame of the reference must be drawn around the same parts (wires aside), its label one of the
 * frame's labels in any language. A part's name with a letter unusual for its kind is a warning.
 * Right, the verdict carries the pairing (`parts`, reference part → learner's) and the learner's
 * names for the parts they renamed.
 */
export function judgeDrawing(check: { circuit: EditorElement[]; frames: WorksheetFrame[]; points?: Point[] }, drawn: DrawnCircuit, comparison: Comparison): Verdict {
  const { mapping, difference } = comparison;
  if (difference || !mapping) {
    const found = difference ?? { kind: 'connection' as const, part: '' };
    const problem: DrawProblem =
      found.kind === 'missing' ? { kind: 'missing', part: found.part, partKind: kindOf(check.circuit.find((e) => e.id === found.part)) } : { kind: found.kind, part: found.part };
    return { kind: 'drawing', problem };
  }
  const parts = (members: string[], map: (id: string) => string | undefined) =>
    new Set(members.flatMap((id) => {
      const mapped = map(id);
      return mapped ? [mapped] : [];
    }));
  for (const frame of check.frames) {
    const wanted = parts(frame.members, (id) => (check.circuit.find((e) => e.id === id && isPart(e)) ? id : undefined));
    if (!wanted.size) continue;
    const names = Object.values(frame.label).map(label);
    const drawnFrame = drawn.frames.find((f) => names.includes(label(f.label)));
    if (!drawnFrame) return { kind: 'drawing', problem: { kind: 'frameMissing', label: frame.label } };
    const got = parts(drawnFrame.members, (id) => mapping[id]);
    if (got.size !== wanted.size || [...wanted].some((id) => !got.has(id))) return { kind: 'drawing', problem: { kind: 'frameMembers', label: frame.label } };
  }
  const warnings: Warning[] = [];
  const names: Record<string, string> = {};
  const pairs: Record<string, string> = {};
  for (const [mine, theirs] of Object.entries(mapping)) {
    pairs[theirs] = mine;
    if (mine !== theirs) names[theirs] = partSymbol(mine);
    const kind = kindOf(check.circuit.find((e) => e.id === theirs)) as EditorKind;
    const letters = kind && LETTERS[kind];
    if (letters && !letters.includes(mine[0])) warnings.push({ kind: 'partName', name: partSymbol(mine) });
  }
  // The points the checks name, where they are in the drawing (drawing units).
  const points: Record<string, Point> = {};
  (check.points ?? []).forEach((p, k) => {
    const found = comparison.points?.[k];
    if (found) points[pointKey(p)] = { x: found.x * GRID, y: found.y * GRID };
  });
  return { kind: 'right', ...(warnings.length ? { warnings } : {}), names, parts: pairs, points };
}

/** The fields of a resistor, source or core that `framedCircuits` replaces by a tag. */
const TAGGED = ['r', 'ratedU', 'ratedP', 'u', 'i', 'internalResistance', 'internalConductance', 'rOverride', 'material', 'length', 'area', 'temp'] as const;
const UNIT: Partial<Record<EditorKind, [field: 'r' | 'u' | 'i' | 'rOverride', unit: string]>> = {
  resistor: ['r', '\\Omega'],
  voltageSource: ['u', 'V'],
  currentSource: ['i', 'A'],
  wire: ['rOverride', '\\Omega'],
};

/**
 * Parts alike may pair either way: two resistors without a value in one loop. For a pairing that
 * keeps the frames too, the circuits to compare again, once `mapping` (learner's → reference part)
 * has shown them the same: every resistor and source valued by a tag for its kind, its value (open
 * as one) and its frame, the learner's by the reference part it was paired with and the frame
 * drawn around it, matched by label. No part is open in them.
 */
export function framedCircuits(check: { circuit: EditorElement[]; frames: WorksheetFrame[]; open?: string[] }, drawn: DrawnCircuit, mapping: Record<string, string>) {
  const classOf = (id: string) => {
    const e = check.circuit.find((x) => x.id === id);
    if (!e) return '';
    // A core is a resistor of the circuit, drawn as one.
    const kind = e.kind === 'wire' ? 'resistor' : e.kind;
    return `${kind}|${check.open?.includes(id) ? 'open' : JSON.stringify(TAGGED.map((key) => e[key]?.trim() ?? ''))}`;
  };
  const tags = new Map<string, number>();
  const tagged = (e: EditorElement, key: string): EditorElement => {
    const unit = UNIT[e.kind];
    if (!unit || !isPart(e)) return e;
    if (!tags.has(key)) tags.set(key, tags.size + 1);
    return { ...e, ...Object.fromEntries(TAGGED.map((field) => [field, undefined])), [unit[0]]: `${tags.get(key)}${unit[1]}` };
  };
  const referenceFrame = (id: string) => `${check.frames.findIndex((f) => f.members.includes(id))}`;
  const learnerFrame = (id: string) => {
    const mine = drawn.frames.find((f) => f.members.includes(id));
    if (!mine) return '-1';
    const k = check.frames.findIndex((f) => Object.values(f.label).map(label).includes(label(mine.label)));
    return k < 0 ? `drawn:${label(mine.label)}` : `${k}`;
  };
  return {
    reference: check.circuit.map((e) => tagged(e, `${classOf(e.id)}|${referenceFrame(e.id)}`)),
    learner: drawn.elements.map((e) => (mapping[e.id] === undefined ? e : tagged(e, `${classOf(mapping[e.id])}|${learnerFrame(e.id)}`))),
  };
}

/** The fields that give a part its value. */
const VALUES = ['r', 'ratedU', 'ratedP', 'u', 'i'] as const;
/** The fields that give a core its resistance. */
const CORE = ['material', 'length', 'area', 'temp', 'rOverride'] as const;

/**
 * The drawing, right, as the figure: an open part drawn without a value takes the sheet's, so the
 * stations after it can be worked out; a cable's core drawn as a resistor becomes the sheet's core
 * between its pins, so that its material, length and temperature can change. `parts` pairs the
 * sheet's parts with the learner's.
 */
export function filledDrawing(drawn: EditorElement[], check: { circuit: EditorElement[]; open?: string[] }, parts: Record<string, string>): EditorElement[] {
  const blank = (e: EditorElement) => VALUES.every((key) => !e[key]?.trim());
  const theirs = new Map(Object.entries(parts).map(([reference, learner]) => [learner, reference]));
  return drawn.map((element) => {
    const reference = check.circuit.find((e) => e.id === theirs.get(element.id));
    if (!reference) return element;
    if (reference.kind === 'wire' && element.kind !== 'wire') {
      const { a, b } = terminals(element);
      return {
        id: element.id,
        kind: 'wire',
        x: a!.x,
        y: a!.y,
        x2: b!.x,
        y2: b!.y,
        rotation: 0,
        ...Object.fromEntries(CORE.flatMap((key) => (reference[key] ? [[key, reference[key]]] : []))),
      };
    }
    if (!check.open?.includes(reference.id) || !blank(element)) return element;
    return { ...element, ...Object.fromEntries(VALUES.flatMap((key) => (reference[key] ? [[key, reference[key]]] : []))) };
  });
}

/** `station` with every part its check, slider and replacement refer to named by `to`. */
export function renamedStation(station: Station, to: (id: string) => string, at: (p: Point) => Point = (p) => p): Station {
  const changes = (list: Change[] | undefined) => list?.map((c) => ({ ...c, part: to(c.part) }));
  const elements = (list: EditorElement[]) => list.map((e) => ({ ...e, id: to(e.id) }));
  const check = ((): Check => {
    const c = station.check;
    switch (c.type) {
      case 'value':
        return {
          ...c,
          ...(c.part !== undefined ? { part: to(c.part) } : {}),
          ...(c.between !== undefined ? { between: to(c.between) } : {}),
          ...(c.source !== undefined ? { network: c.network.map(to), at: [at(c.at[0]), at(c.at[1])] } : {}),
          ...(c.changes ? { changes: changes(c.changes) } : {}),
        } as Check;
      case 'tendency':
        return { ...c, changes: changes(c.changes)!, quantities: c.quantities.map((q) => ({ ...q, part: to(q.part) })) };
      case 'table':
        return { ...c, rows: c.rows.map((r) => ({ ...r, part: to(r.part) })) };
      case 'reduce':
        return { ...c, source: to(c.source) };
      case 'fault':
        return { ...c, part: to(c.part), readings: c.readings.map((r) => ({ ...r, part: to(r.part) })) };
      case 'build':
        return { ...c, start: elements(c.start), example: elements(c.example), requirements: c.requirements.map((r) => ({ ...r, part: to(r.part) })) };
      case 'arrows':
        return c.given ? { ...c, given: c.given.map((g) => ({ ...g, id: to(g.id) })) } : c;
      default:
        return c;
    }
  })();
  return {
    ...station,
    check,
    ...(station.slider ? { slider: { ...station.slider, part: to(station.slider.part), ...(station.slider.also ? { also: station.slider.also.map(to) } : {}) } } : {}),
    ...(station.instead ? { instead: renamedStation(station.instead, to, at) } : {}),
  };
}

/**
 * The worksheet with its parts renamed as `parts` says (its id → the learner's, from A27's verdict)
 * and the points its checks name moved as `points` says (by `pointKey`): every check refers to the
 * learner's parts, so the sheet goes on in their drawing.
 */
export function renameParts(worksheet: Worksheet, parts: Record<string, string>, points: Record<string, Point> = {}): Worksheet {
  const to = (id: string) => parts[id] ?? id;
  const at = (p: Point) => points[pointKey(p)] ?? p;
  return {
    ...worksheet,
    parts: worksheet.parts.map((part) => ({ ...part, stations: part.stations.map((s) => renamedStation(s, to, at)) })),
    further: worksheet.further.map((s) => renamedStation(s, to, at)),
  };
}

/**
 * The sheet's frames as the learner drew them: each frame drawn under a label of the sheet's frame
 * (in any language) takes its place, with the learner's members and terminals.
 */
export function drawnFrames(frames: WorksheetFrame[], drawn: Frame[]): WorksheetFrame[] {
  return frames.map((frame) => {
    const names = Object.values(frame.label).map(label);
    const mine = drawn.find((f) => names.includes(label(f.label)));
    return mine ? { ...frame, members: mine.members, terminals: mine.terminals, closed: false, box: undefined } : frame;
  });
}
