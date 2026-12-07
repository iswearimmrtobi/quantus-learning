import type { Point } from './geometry';
import type { Junction } from './junctions';
import type { SchematicScene } from './scene';

const at = (p: Point, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;
const deg = (angle = 0) => (angle * 180) / Math.PI;

/** The sheet: blueprint with a fine grid, the border with its zones, the title block, the frames, the notes. */
export function SchematicGround({ scene, label }: { scene: SchematicScene; label(group: string): string }) {
  const { sheet, border, titleBlock: t } = scene;
  return (
    <>
      <defs>
        <pattern id="learn-w-blueprint" width="20" height="20" patternUnits="userSpaceOnUse">
          <path className="learn-w-blueprint-line" d="M20,0H0V20" />
        </pattern>
        <pattern id="learn-w-blueprint-major" width="100" height="100" patternUnits="userSpaceOnUse">
          <path className="learn-w-blueprint-major" d="M100,0H0V100" />
        </pattern>
      </defs>
      <rect className="learn-w-sheet-shadow" x={sheet.x + 8} y={sheet.y + 10} width={sheet.width} height={sheet.height} rx="3" />
      <rect className="learn-w-blueprint" x={sheet.x} y={sheet.y} width={sheet.width} height={sheet.height} rx="3" />
      <rect fill="url(#learn-w-blueprint)" x={sheet.x} y={sheet.y} width={sheet.width} height={sheet.height} />
      <rect fill="url(#learn-w-blueprint-major)" x={sheet.x} y={sheet.y} width={sheet.width} height={sheet.height} />
      <rect className="learn-w-border" x={border.x} y={border.y} width={border.width} height={border.height} />
      {scene.zones.map((z, i) => (
        <text key={i} className="learn-w-zone" x={z.x} y={z.y} textAnchor="middle">
          {z.text}
        </text>
      ))}
      <g className="learn-w-title-block">
        <rect className="learn-w-border" x={t.x} y={t.y} width={t.width} height={t.height} />
        <path className="learn-w-border-thin" d={`M${t.x},${t.y + 40}h${t.width}M${t.x + 180},${t.y + 40}v40`} />
        <text className="learn-w-title" x={t.x + 14} y={t.y + 28}>
          Quantus Learning
        </text>
        <text className="learn-w-title-small" x={t.x + 14} y={t.y + 66}>
          {scene.world.seed.split('|')[0].slice(0, 22)}
        </text>
        <text className="learn-w-title-small" x={t.x + 194} y={t.y + 66}>
          1 / 1 · A
        </text>
      </g>
      {scene.frames.map((f) => (
        <g key={f.name} className="learn-w-frame">
          <rect className="learn-w-frame-outline" x={f.box.x} y={f.box.y} width={f.box.width} height={f.box.height} rx="6" />
          <text className="learn-w-frame-name" x={f.box.x + 12} y={f.box.y - 10}>
            {f.name} · {label(f.group)}
          </text>
        </g>
      ))}
      {scene.notes.map((n, i) => (
        <text key={i} className="learn-w-note" x={n.x} y={n.y} textAnchor="middle">
          {n.text}
        </text>
      ))}
    </>
  );
}

/** A symbol drawn over its wire (the wire under it blanked out): resistor, capacitor, coil, diode. */
function Symbol({ kind }: { kind?: number }) {
  switch (kind) {
    case 1:
      return (
        <>
          <path className="learn-w-gap" d="M-6,0H6" />
          <path className="learn-w-symbol-plate" d="M-5,-14V14M5,-14V14" />
        </>
      );
    case 2:
      return (
        <>
          <path className="learn-w-gap" d="M-20,0H20" />
          <path className="learn-w-symbol" d="M-20,0 a5,6 0 0 1 10,0 a5,6 0 0 1 10,0 a5,6 0 0 1 10,0 a5,6 0 0 1 10,0" />
        </>
      );
    case 3:
      return (
        <>
          <path className="learn-w-gap" d="M-9,0H9" />
          <path className="learn-w-symbol learn-w-symbol-filled" d="M-9,-11 L9,0 L-9,11 Z M9,-11V11" />
        </>
      );
    default:
      return (
        <>
          <path className="learn-w-gap" d="M-18,0H18" />
          <rect className="learn-w-symbol" x="-18" y="-7" width="36" height="14" />
        </>
      );
  }
}

/** What lies over the wires: the symbols with their names, the voltage source, the topics' nodes. */
export function SchematicProps({ scene }: { scene: SchematicScene }) {
  return (
    <>
      {scene.components.map((c, i) => (
        <g key={i}>
          <g transform={at(c, ` rotate(${deg(c.angle)})`)}>
            <Symbol kind={c.kind} />
          </g>
          <text
            className="learn-w-designator"
            x={c.x + c.side.x * 22}
            y={c.y + c.side.y * 22 + (c.side.y ? -14 : -4)}
            textAnchor={c.side.x ? 'start' : 'middle'}
          >
            {c.name}
            <tspan className="learn-w-value" x={c.x + c.side.x * 22} dy="15">
              {c.value}
            </tspan>
          </text>
        </g>
      ))}
      {scene.source && (
        <g className="learn-w-source">
          <g transform={at(scene.source, ` rotate(${deg(scene.source.angle)})`)}>
            <path className="learn-w-symbol" d="M0,0H46M46,-14V14M53,-9V9M60,-4V4" />
            <circle className="learn-w-symbol learn-w-source-body" r="22" />
            <path className="learn-w-symbol" d="M-22,0H22" />
          </g>
          <text className="learn-w-designator" x={scene.source.x - 28} y={scene.source.y - 28} textAnchor="end">
            U₀
          </text>
        </g>
      )}
      {scene.world.nodes.map((n) => (
        <circle key={n.family} className="learn-w-node" cx={n.x} cy={n.y} r="34" />
      ))}
    </>
  );
}

/** Where two wires cross without joining: the second hops over the first. */
export function WireHop({ j }: { j: Junction }) {
  return (
    <g className="learn-w-hop" transform={at(j, ` rotate(${deg(j.angle)})`)}>
      <path className="learn-w-gap" d="M-11,0H11" />
      <path className="learn-w-symbol" d="M-11,0 A11,11 0 0 1 11,0" />
    </g>
  );
}

/** An exam on the sheet: a panel meter (V, A or Ω by its id), its needle swung over once it is open. */
export function Meter({ p, id, open, onClick }: { p: Point; id: string; open: boolean; onClick?(event: React.MouseEvent): void }) {
  const unit = ['V', 'A', 'Ω'][[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 3];
  const ticks = Array.from({ length: 9 }, (_, k) => {
    const a = ((-140 + k * 12.5) * Math.PI) / 180;
    const [r1, r2] = [k % 2 ? 26 : 23, 31];
    return `M${(Math.cos(a) * r1).toFixed(1)},${(10 + Math.sin(a) * r1).toFixed(1)}L${(Math.cos(a) * r2).toFixed(1)},${(10 + Math.sin(a) * r2).toFixed(1)}`;
  }).join('');
  return (
    <g className={open ? 'learn-w-meter learn-is-open' : 'learn-w-meter'} transform={at(p)} onClick={onClick}>
      <rect className="learn-w-meter-case" x="-42" y="-38" width="84" height="76" rx="8" />
      <path className="learn-w-meter-scale" d="M-23.7,-9.9 A31,31 0 0 1 23.7,-9.9" />
      <path className="learn-w-meter-ticks" d={ticks} />
      <g className="learn-w-meter-needle" transform="translate(0 10)">
        <path d="M0,0 L0,-30" />
      </g>
      <circle className="learn-w-meter-hub" cy="10" r="4" />
      <text className="learn-w-meter-unit" y="30" textAnchor="middle">
        {unit}
      </text>
    </g>
  );
}
