import { useMemo } from 'react';
import type { LogicFigure } from '@sdk/model';
import { LearnCircuit } from '../figures/circuit/LearnCircuit';
import { LogicFigureView } from '../figures/logic/LogicFigureView';
import type { Data } from '../format/lesson';
import { logic, outputName } from '../engine/logic';
import type { Aids } from '../settings';
import { EMPTY_DRAWING, toLearnerRequest, type Drawing } from '../worksheet/drawing';
import { bookCircuit } from './circuit';
import type { Params } from './evaluate';
import { WithSliders } from './interactive';
import { useWorkedOut } from './plots';
import { blockText, type BookScope } from './scope';

/**
 * The book's circuits and logic figures (spec/book.md § Blocks): a circuit in the read-only
 * Quantus editor with the author's arrows and labels, its values solved by the engine where
 * `solved`; a KV map, truth table or gate circuit as the lessons' logic figure draws them.
 */

const NO_AIDS: Aids = { junctions: false, currentArrows: false, voltageArrows: false, loops: false, working: false };
const NOTHING = () => {};

interface Marks {
  arrows?: { part: string; kind: 'current' | 'voltage'; forward?: boolean }[];
  labels?: { part: string; text: string }[];
}

/** A label as LaTeX the figure writes under a part: the text's `$…$`, else the text. */
const labelTex = (text: string) => (/^\$[^$]+\$$/.test(text.trim()) ? text.trim().slice(1, -1) : `\\text{${text.replace(/[\\{}$%#&_^~]/g, (c) => `\\${c}`)}}`);

/** A circuit block at the params' `values`. */
export function CircuitFigure({ spec, values, scope }: { spec: Data; values: Record<string, number>; scope: BookScope }) {
  const circuit = useWorkedOut(() => bookCircuit(spec, values), JSON.stringify([spec, values]));
  const marks = (spec.marks ?? {}) as Marks;
  const drawing: Drawing = useMemo(
    () => ({
      ...EMPTY_DRAWING,
      currents: (marks.arrows ?? []).filter((a) => a.kind === 'current').map((a) => ({ id: a.part, forward: a.forward ?? true })),
      voltages: (marks.arrows ?? []).filter((a) => a.kind === 'voltage').map((a) => ({ id: a.part, forward: a.forward ?? true })),
    }),
    [marks.arrows],
  );
  const learner = useMemo(() => (circuit ? toLearnerRequest(drawing, circuit.elements) : undefined), [drawing, circuit]);
  const partNames = useMemo(() => Object.fromEntries((marks.labels ?? []).map((l) => [l.part, labelTex(blockText(scope, l.text))])), [marks.labels, scope]);
  const frames = useMemo(() => (circuit?.frames ?? []).map((f) => ({ ...f, label: f.labelKey ? blockText(scope, f.labelKey) : '' })), [circuit, scope]);
  if (!circuit) return <div className="learn-book-circuit pending" />;
  return (
    <div className="learn-circuit learn-book-circuit">
      <LearnCircuit
        elements={circuit.elements}
        onChange={NOTHING}
        aids={NO_AIDS}
        language={scope.language}
        onSolved={NOTHING}
        frames={frames}
        onTapFrame={(frame) => {
          const card = circuit.frames.find((f) => f.id === frame.id)?.card;
          const target = card && scope.env.topic(card);
          if (target) location.hash = target.href;
        }}
        values={spec.solved === true}
        drawing={drawing}
        learner={learner}
        partNames={partNames}
        noWorking
      />
    </div>
  );
}

type LogicSpec = { inputs: string[]; ones: number[]; 'dont-cares'?: number[] } | { inputs: string[]; expression: string };

/** The logic figure of a block: its function's values, from its ones or worked out from its expression. */
export async function logicFigure(show: LogicFigure['show'], spec: LogicSpec): Promise<LogicFigure> {
  const rows = 2 ** spec.inputs.length;
  if ('expression' in spec) {
    const scene = { inputs: spec.inputs, outputs: [{ name: 'f', source: { kind: 'expression' as const, latex: spec.expression } }], circuit: null };
    const response = await logic(scene as Parameters<typeof logic>[0]);
    const values = response.outputs[0]?.table ?? [];
    return { kind: 'logic', show, function: { inputs: spec.inputs, values: values.length === rows ? values : Array(rows).fill('0') }, expression: spec.expression, caption: { en: '' } };
  }
  const values = Array.from({ length: rows }, (_, k) => (spec.ones.includes(k) ? '1' : spec['dont-cares']?.includes(k) ? '-' : '0') as '0' | '1' | '-');
  const f = { inputs: spec.inputs, values };
  let expression: string | undefined;
  if (show === 'circuit') {
    const scene = { inputs: f.inputs, outputs: [{ name: outputName(f), source: { kind: 'table' as const, values } }], circuit: null };
    const minimal = (await logic(scene as Parameters<typeof logic>[0])).outputs[0]?.minimal;
    expression = minimal?.dnf[minimal.chosen]?.latex;
  }
  return { kind: 'logic', show, function: f, ...(expression ? { expression } : {}), caption: { en: '' } };
}

const SHOW: Record<string, LogicFigure['show']> = { 'kv-map': 'kmap', 'truth-table': 'table', 'gate-circuit': 'circuit' };

/** A logic block: a KV map, a truth table or a gate circuit with switches to try. */
export function LogicBlock({ spec }: { spec: Data }) {
  const [kind] = Object.keys(spec);
  const figure = useWorkedOut(() => logicFigure(SHOW[kind], spec[kind] as unknown as LogicSpec), JSON.stringify(spec));
  return figure ? <LogicFigureView figure={figure} caption={null} /> : <div className="learn-logic-figure pending" />;
}

/** A circuit or logic block, loaded with the editor only when a topic has one. */
export default function FigureBlock({ kind, fields, scope }: { kind: 'circuit' | 'logic'; fields: Data; scope: BookScope }) {
  return kind === 'circuit' ? (
    <WithSliders params={fields.params as Params} scope={scope}>
      {(values) => <CircuitFigure spec={fields} values={values} scope={scope} />}
    </WithSliders>
  ) : (
    <LogicBlock spec={fields} />
  );
}
