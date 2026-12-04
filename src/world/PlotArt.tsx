import type { Point } from './geometry';
import type { Junction } from './junctions';
import type { PlotScene, Prop } from './scene';
import { MAJOR, MINOR } from './styles/plot';

const at = (p: Point, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;
const deg = (angle = 0) => (angle * 180) / Math.PI;

/** The sheet: graph paper (its lines through the origin), a margin, the axes, the sets, the formulas. */
export function PlotGround({ scene, label }: { scene: PlotScene; label(group: string): string }) {
  const { paper, axes } = scene;
  // The squares line up with the origin, so the axes run along bold lines.
  const offset = axes ? axes.origin : { x: paper.x, y: paper.y };
  const margin = paper.x + 44;
  return (
    <>
      <defs>
        <pattern id="learn-w-squares" width={MINOR} height={MINOR} x={offset.x} y={offset.y} patternUnits="userSpaceOnUse">
          <path className="learn-w-square-line" d={`M${MINOR},0H0V${MINOR}`} />
        </pattern>
        <pattern id="learn-w-squares-major" width={MAJOR} height={MAJOR} x={offset.x} y={offset.y} patternUnits="userSpaceOnUse">
          <path className="learn-w-square-major" d={`M${MAJOR},0H0V${MAJOR}`} />
        </pattern>
        <marker id="learn-w-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto">
          <path className="learn-w-arrowhead" d="M0,0 L12,6 L0,12 Z" />
        </marker>
      </defs>
      <rect className="learn-w-sheet-shadow" x={paper.x + 8} y={paper.y + 10} width={paper.width} height={paper.height} rx="4" />
      <rect className="learn-w-sheet" x={paper.x} y={paper.y} width={paper.width} height={paper.height} rx="4" />
      <rect fill="url(#learn-w-squares)" x={paper.x} y={paper.y} width={paper.width} height={paper.height} />
      <rect fill="url(#learn-w-squares-major)" x={paper.x} y={paper.y} width={paper.width} height={paper.height} />
      <line className="learn-w-margin" x1={margin} y1={paper.y} x2={margin} y2={paper.y + paper.height} />
      {axes && (
        <g className="learn-w-axes">
          <line className="learn-w-axis" x1={axes.x[0]} y1={axes.origin.y} x2={axes.x[1]} y2={axes.origin.y} markerEnd="url(#learn-w-arrow)" />
          <line className="learn-w-axis" x1={axes.origin.x} y1={axes.y[1]} x2={axes.origin.x} y2={axes.y[0]} markerEnd="url(#learn-w-arrow)" />
          <path
            className="learn-w-axis"
            d={[...axes.ticksX.map((x) => `M${x},${axes.origin.y - 6}v12`), ...axes.ticksY.map((y) => `M${axes.origin.x - 6},${y}h12`)].join('')}
          />
          {axes.ticksX.map((x) => (
            <text key={`x${x}`} className="learn-w-tick" x={x} y={axes.origin.y + 22} textAnchor="middle">
              {Math.round((x - axes.origin.x) / MAJOR)}
            </text>
          ))}
          {axes.ticksY.map((y) => (
            <text key={`y${y}`} className="learn-w-tick" x={axes.origin.x - 12} y={y + 5} textAnchor="end">
              {Math.round((axes.origin.y - y) / MAJOR)}
            </text>
          ))}
          <text className="learn-w-axis-name" x={axes.x[1] - 4} y={axes.origin.y - 14} textAnchor="end">
            x
          </text>
          <text className="learn-w-axis-name" x={axes.origin.x + 14} y={axes.y[0] + 12}>
            y
          </text>
        </g>
      )}
      {scene.sets.map((s) => (
        <g key={s.name} className="learn-w-set">
          <ellipse className="learn-w-set-outline" cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} />
          <text className="learn-w-set-name" x={s.x} y={s.y - s.ry - 12} textAnchor="middle">
            {s.name} · {label(s.group)}
          </text>
        </g>
      ))}
      {scene.formulas.map((f, i) => (
        <text key={i} className="learn-w-formula" x={f.x} y={f.y} textAnchor="middle" transform={`rotate(${f.angle.toFixed(1)} ${f.x.toFixed(1)} ${f.y.toFixed(1)})`}>
          {written(f.text)}
        </text>
      ))}
    </>
  );
}

/** A formula's text, each `^{…}` in it raised as an exponent. */
function written(text: string) {
  return text.split(/(\^\{[^}]*\})/).map((part, i) =>
    part.startsWith('^{') ? (
      <tspan key={i} className="learn-w-exponent" dy="-7">
        {part.slice(2, -1)}
        <tspan dy="7"> </tspan>
      </tspan>
    ) : (
      part
    ),
  );
}

/** A small pencilled figure: right triangle, circle with radius, angle, parabola, tangent. */
function Figure({ p }: { p: Prop }) {
  const transform = at(p, ` rotate(${deg(p.angle)}) scale(${p.size})`);
  switch (p.kind) {
    case 0:
      return (
        <g className="learn-w-figure" transform={transform}>
          <path d="M-26,18 L26,18 L-26,-22 Z" />
          <path d="M-26,8 h10 v10" />
          <text className="learn-w-figure-name" x="2" y="34" textAnchor="middle">a</text>
          <text className="learn-w-figure-name" x="-36" y="2" textAnchor="middle">b</text>
          <text className="learn-w-figure-name" x="6" y="-4">c</text>
        </g>
      );
    case 1:
      return (
        <g className="learn-w-figure" transform={transform}>
          <circle r="24" />
          <path d="M0,0 L20,-13" />
          <circle className="learn-w-figure-dot" r="2.2" />
          <text className="learn-w-figure-name" x="12" y="-12">r</text>
        </g>
      );
    case 2:
      return (
        <g className="learn-w-figure" transform={transform}>
          <path d="M-24,16 L28,16 M-24,16 L18,-20" />
          <path d="M-6,16 A18,18 0 0 0 -10.3,4.2" />
          <text className="learn-w-figure-name" x="-2" y="10">α</text>
        </g>
      );
    case 3:
      return (
        <g className="learn-w-figure" transform={transform}>
          <path className="learn-w-figure-faint" d="M-30,20 H30 M0,26 V-28" />
          <path d="M-22,-24 Q0,58 22,-24" />
        </g>
      );
    default:
      return (
        <g className="learn-w-figure" transform={transform}>
          <circle cx="-4" cy="4" r="18" />
          <path d="M-30,-14 L30,-26" />
          <path className="learn-w-figure-faint" d="M-4,4 L-7.5,-13.7" />
          <circle className="learn-w-figure-dot" cx="-7.5" cy="-13.7" r="2.2" />
        </g>
      );
  }
}

/** What lies on the sheet over the graphs: the figures, and each topic's plotted point. */
export function PlotProps({ scene }: { scene: PlotScene }) {
  return (
    <>
      {scene.figures.map((f, i) => (
        <Figure key={i} p={f} />
      ))}
      {scene.world.nodes.map((n) => (
        <g key={n.family} className="learn-w-point" transform={at(n)}>
          <circle className="learn-w-point-ring" r="36" />
          <path className="learn-w-point-cross" d="M-7,-7L7,7M-7,7L7,-7" />
        </g>
      ))}
    </>
  );
}

/** Where two graphs cross on purpose: an intersection point, ringed. */
export function Intersection({ j }: { j: Junction }) {
  return (
    <g className="learn-w-intersection" transform={at(j)}>
      <circle className="learn-w-intersection-ring" r="10" />
      <circle className="learn-w-intersection-dot" r="3.5" />
    </g>
  );
}

/** An exam on the sheet: a theorem in its box, its ∎ inked in once it is open. */
export function Theorem({ p, open, onClick }: { p: Point; open: boolean; onClick?(event: React.MouseEvent): void }) {
  return (
    <g className={open ? 'learn-w-theorem learn-is-open' : 'learn-w-theorem'} transform={at(p)} onClick={onClick}>
      <rect className="learn-w-theorem-card" x="-48" y="-36" width="96" height="72" rx="3" />
      <rect className="learn-w-theorem-head" x="-48" y="-36" width="96" height="18" rx="3" />
      <path className="learn-w-theorem-lines" d="M-38,-4h76M-38,8h64M-38,20h44" />
      <rect className="learn-w-qed" x="26" y="16" width="12" height="12" />
    </g>
  );
}
