import type { LearnerResult } from '@quantus/api';
import type { ExtraLabel } from '@quantus/circuit/CircuitEditor';
import type { EditorElement, Point } from '@quantus/circuit/model';
import { Katex } from '@quantus/components/Katex';
import { ARROW_HALF, ARROW_OFFSET, beside, head, LOOP_R, openHead, VOLTAGE_HALF, VOLTAGE_OFFSET } from '@quantus/components/KirchhoffOverlay';
import type { Rect } from '@quantus/schematic/labels';
import { markKey, type Drawing } from './worksheet/drawing';

/** The marks the learner drew, laid out: arrows beside their parts, a loop arrow in each mesh. */
interface Laid {
  currents: { key: string; from: Point; to: Point; side: 'above' | 'left'; name?: string }[];
  voltages: { key: string; from: Point; to: Point }[];
  spans: { key: string; from: Point; to: Point; name: string }[];
  junctions: { key: string; point: Point; name: string }[];
  loops: { key: string; at: Point; clockwise: boolean; name: string }[];
}

/** A voltage arrow between two points stops short of them, so their dots stay visible. */
const SPAN_GAP = 10;

/**
 * Where each mark goes. Names: the learner's currents as the engine numbers their branches
 * (`I_{1}`, `-I_{2}` for an arrow against its branch's first one), junctions and loops in the order
 * drawn, `K`/`M` in German and `N`/`L` in English as the engine names them.
 */
export function layMarks(drawing: Drawing, elements: EditorElement[], learner: LearnerResult | null | undefined, language: string): Laid {
  const byId = new Map(elements.map((e) => [e.id, e]));
  const currents: Laid['currents'] = [];
  drawing.currents.forEach((arrow, k) => {
    const element = byId.get(arrow.id);
    if (!element) return;
    const { from, to, horizontal } = beside(element, arrow.forward, true, ARROW_OFFSET, ARROW_HALF);
    const name = learner?.currents[k]?.name || undefined;
    currents.push({ key: markKey.current(arrow.id), from, to, side: horizontal ? 'above' : 'left', name });
  });
  const voltages: Laid['voltages'] = [];
  for (const arrow of drawing.voltages) {
    const element = byId.get(arrow.id);
    if (!element) continue;
    const offset = element.kind === 'resistor' ? VOLTAGE_OFFSET : ARROW_OFFSET;
    const { from, to } = beside(element, arrow.forward, false, offset, VOLTAGE_HALF);
    voltages.push({ key: markKey.voltage(arrow.id), from, to });
  }
  const spans = drawing.spans.map((span) => {
    const length = Math.hypot(span.to.x - span.from.x, span.to.y - span.from.y) || 1;
    const u = { x: (span.to.x - span.from.x) / length, y: (span.to.y - span.from.y) / length };
    return {
      key: markKey.span(span),
      from: { x: span.from.x + u.x * SPAN_GAP, y: span.from.y + u.y * SPAN_GAP },
      to: { x: span.to.x - u.x * SPAN_GAP, y: span.to.y - u.y * SPAN_GAP },
      name: span.name,
    };
  });
  const [node, mesh] = language === 'de' ? ['K', 'M'] : ['N', 'L'];
  return {
    currents,
    voltages,
    spans,
    junctions: drawing.junctions.map((point, k) => ({ key: markKey.junction(point), point, name: `${node}_{${k + 1}}` })),
    loops: drawing.loops.map((loop, k) => ({ key: markKey.loop(loop), at: loop.at, clockwise: loop.clockwise, name: `${mesh}_{${k + 1}}` })),
  };
}

const middle = (from: Point, to: Point) => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });

/** The names of the marks, laid out by the editor with the part labels. */
export function marksLabels(laid: Laid): ExtraLabel[] {
  const labels: ExtraLabel[] = [];
  for (const arrow of laid.currents) {
    if (!arrow.name) continue;
    labels.push({
      id: `learn-${arrow.key}`,
      className: 'kirchhoff-label learn-current-name',
      anchor: middle(arrow.from, arrow.to),
      gap: 4,
      sides: arrow.side === 'above' ? ['above', 'right', 'left', 'below'] : ['left', 'above', 'below', 'right'],
      content: <Katex latex={arrow.name} />,
    });
  }
  for (const span of laid.spans) {
    labels.push({
      id: `learn-${span.key}`,
      className: 'kirchhoff-label learn-voltage-name',
      anchor: middle(span.from, span.to),
      gap: 6,
      sides: ['right', 'left', 'above', 'below'],
      content: <Katex latex={span.name} />,
    });
  }
  for (const junction of laid.junctions) {
    labels.push({
      id: `learn-${junction.key}`,
      className: 'kirchhoff-label kirchhoff-junction-name',
      anchor: junction.point,
      gap: 6,
      corner: true,
      sides: ['above', 'below', 'right', 'left'],
      content: <Katex latex={junction.name} />,
    });
  }
  return labels;
}

/** What the marks cover, so the labels keep clear of it. */
export function marksReserved(laid: Laid): Rect[] {
  const box = (from: Point, to: Point): Rect => ({
    x: Math.min(from.x, to.x) - 5,
    y: Math.min(from.y, to.y) - 5,
    w: Math.abs(to.x - from.x) + 10,
    h: Math.abs(to.y - from.y) + 10,
  });
  const r = LOOP_R + 4;
  return [
    ...[...laid.currents, ...laid.voltages, ...laid.spans].map(({ from, to }) => box(from, to)),
    ...laid.loops.map(({ at }) => ({ x: at.x - r, y: at.y - r, w: 2 * r, h: 2 * r })),
  ];
}

const unit = (from: Point, to: Point) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};

/** `M_{1}` as SVG text with a subscript, as Quantus draws its loop names. */
function LoopName({ latex, at }: { latex: string; at: Point }) {
  const match = /^(.+?)_\{(.+)\}$/.exec(latex);
  return (
    <text className="kirchhoff-loop-name" x={at.x} y={at.y} textAnchor="middle" dominantBaseline="central">
      {match ? match[1] : latex}
      {match && (
        <tspan dy="3" fontSize="8">
          {match[2]}
        </tspan>
      )}
    </text>
  );
}

interface Props {
  laid: Laid;
  /** Marks a check found wrong, by `markKey`: drawn red. */
  wrong: ReadonlySet<string>;
}

/**
 * The learner's marks in the Quantus look, in the worksheet's colours: current arrows copper,
 * voltage arrows blue, junction dots, loop arrows turning the way drawn; a wrong one red.
 */
export function LearnerMarks({ laid, wrong }: Props) {
  const cls = (base: string, key: string) => (wrong.has(key) ? `${base} wrong` : base);
  return (
    <g className="learn-marks">
      {laid.loops.map(({ key, at, clockwise, name }) => {
        // From just right of the top round to just left of it, mirrored for the other turn.
        const angle = (degrees: number) => (degrees * Math.PI) / 180;
        const [start, end] = clockwise ? [angle(-60), angle(240)] : [angle(240), angle(-60)];
        const p = { x: at.x + LOOP_R * Math.cos(start), y: at.y + LOOP_R * Math.sin(start) };
        const q = { x: at.x + LOOP_R * Math.cos(end), y: at.y + LOOP_R * Math.sin(end) };
        const turn = clockwise ? 1 : -1;
        const tangent = { x: -Math.sin(end) * turn, y: Math.cos(end) * turn };
        return (
          <g key={key} className={cls('kirchhoff-loop learn-loop', key)}>
            <path d={`M${p.x} ${p.y}A${LOOP_R} ${LOOP_R} 0 1 ${clockwise ? 1 : 0} ${q.x} ${q.y}`} />
            <polygon points={head({ x: q.x + tangent.x * 3, y: q.y + tangent.y * 3 }, tangent, 6)} />
            <LoopName latex={name} at={at} />
          </g>
        );
      })}
      {[...laid.voltages, ...laid.spans].map(({ key, from, to }) => (
        <g key={key} className={cls('learn-voltage', key)}>
          <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
          <polyline points={openHead(to, unit(from, to))} />
        </g>
      ))}
      {laid.currents.map(({ key, from, to }) => {
        const u = unit(from, to);
        return (
          <g key={key} className={cls('learn-current', key)}>
            <line x1={from.x} y1={from.y} x2={to.x - u.x * 5} y2={to.y - u.y * 5} />
            <polygon points={head(to, u)} />
          </g>
        );
      })}
      {laid.junctions.map(({ key, point }) => (
        <circle key={key} className={cls('learn-junction', key)} cx={point.x} cy={point.y} r={4} />
      ))}
    </g>
  );
}
