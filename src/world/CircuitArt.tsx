import type { Point } from './geometry';
import type { CircuitScene, Prop } from './scene';

const at = (p: Point, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;
const deg = (angle = 0) => (angle * 180) / Math.PI;

/** Pins along a chip's sides: `n` each on the left and right of a `w`×`h` body. */
function pins(w: number, h: number, n: number, top = 0) {
  const lines: string[] = [];
  for (let k = 0; k < n; k++) {
    const y = -h / 2 + ((k + 0.5) * h) / n;
    lines.push(`M${-w / 2 - 7},${y}h7M${w / 2},${y}h7`);
  }
  for (let k = 0; k < top; k++) {
    const x = -w / 2 + ((k + 0.5) * w) / top;
    lines.push(`M${x},${-h / 2 - 7}v7M${x},${h / 2}v7`);
  }
  return lines.join('');
}

/** The board: solder mask with a fine grid, mounting holes, the regions' packages in silk. */
export function CircuitGround({ scene, label }: { scene: CircuitScene; label(group: string): string }) {
  const { board } = scene;
  return (
    <>
      <defs>
        <pattern id="learn-w-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle className="learn-w-grid-dot" cx="10" cy="10" r="1" />
        </pattern>
      </defs>
      <rect className="learn-w-board-edge" x={board.x - 6} y={board.y - 6} width={board.width + 12} height={board.height + 12} rx="28" />
      <rect className="learn-w-board" x={board.x} y={board.y} width={board.width} height={board.height} rx="24" />
      <rect fill="url(#learn-w-grid)" x={board.x} y={board.y} width={board.width} height={board.height} rx="24" />
      {scene.holes.map((h, i) => (
        <g key={i} transform={at(h)}>
          <circle className="learn-w-pad" r="13" />
          <circle className="learn-w-hole" r="7" />
        </g>
      ))}
      {scene.packages.map((k) => (
        <g key={k.name} className="learn-w-package">
          <path className="learn-w-package-pins" d={k.pins} />
          <rect className="learn-w-package-body" x={k.box.x} y={k.box.y} width={k.box.width} height={k.box.height} rx="10" />
          <circle className="learn-w-silk-dot" cx={k.box.x + 18} cy={k.box.y + 18} r="5" />
          <text className="learn-w-silk-name" x={k.box.x + 32} y={k.box.y + 24}>
            {k.name}
            {k.group ? ` · ${label(k.group)}` : ''}
          </text>
        </g>
      ))}
      {scene.silk.map((s, i) => (
        <text key={i} className="learn-w-silk" x={s.x} y={s.y} textAnchor="middle" style={{ fontSize: s.size }}>
          {s.text}
        </text>
      ))}
    </>
  );
}

/** A small part: resistor, capacitor, transistor, electrolytic. */
function Part({ p }: { p: Prop }) {
  const transform = at(p, ` rotate(${deg(p.angle)})`);
  switch (p.kind) {
    case 0:
      return (
        <g transform={transform}>
          <rect className="learn-w-pad" x="-11" y="-5" width="6" height="10" />
          <rect className="learn-w-pad" x="5" y="-5" width="6" height="10" />
          <rect className="learn-w-resistor" x="-7" y="-4" width="14" height="8" />
        </g>
      );
    case 1:
      return (
        <g transform={transform}>
          <rect className="learn-w-pad" x="-11" y="-5" width="6" height="10" />
          <rect className="learn-w-pad" x="5" y="-5" width="6" height="10" />
          <rect className="learn-w-capacitor" x="-7" y="-4" width="14" height="8" />
        </g>
      );
    case 2:
      return (
        <g transform={transform}>
          <path className="learn-w-pins" d="M-6,-6v-5M6,-6v-5M0,6v5" />
          <rect className="learn-w-chip" x="-9" y="-6" width="18" height="12" rx="1" />
        </g>
      );
    default:
      return (
        <g transform={transform}>
          <circle className="learn-w-elko" r="11" />
          <path className="learn-w-elko-mark" d="M-11,0 A11,11 0 0 1 -5,-9.8 L-5,9.8 A11,11 0 0 1 -11,0 Z" />
          <circle className="learn-w-elko-top" r="7" />
        </g>
      );
  }
}

/** What sits on the board over the traces: the topics' chips, the parts, vias, the port. */
export function CircuitProps({ scene }: { scene: CircuitScene }) {
  return (
    <>
      {scene.vias.map((v, i) => (
        <g key={i} transform={at(v)}>
          <circle className="learn-w-pad" r="5" />
          <circle className="learn-w-hole" r="2.2" />
        </g>
      ))}
      {scene.parts.map((p, i) => (
        <Part key={i} p={p} />
      ))}
      {scene.world.nodes.map((n) => (
        <g key={n.family} transform={at(n)}>
          <path className="learn-w-pins" d={pins(92, 64, 5)} />
          <rect className="learn-w-chip" x="-46" y="-32" width="92" height="64" rx="4" />
          <circle className="learn-w-chip-dot" cx="-36" cy="-22" r="3" />
        </g>
      ))}
      {scene.port && (
        <g transform={at(scene.port, ` rotate(${deg((scene.port.angle ?? 0) + Math.PI / 2)})`)}>
          <rect className="learn-w-port" x="-30" y="-28" width="60" height="50" rx="3" />
          <path className="learn-w-port-mouth" d="M-20,22 L-20,-6 L-8,-6 L-8,-14 L8,-14 L8,-6 L20,-6 L20,22 Z" />
          <path className="learn-w-port-contacts" d="M-14,-4v8M-10,-4v8M-6,-4v8M-2,-4v8M2,-4v8M6,-4v8M10,-4v8M14,-4v8" />
          <circle className="learn-w-led-green" cx="-22" cy="-20" r="3" />
          <circle className="learn-w-led-amber" cx="22" cy="-20" r="3" />
        </g>
      )}
    </>
  );
}

/** An exam on the board: a processor, its pins lit once it is open. */
export function Processor({ p, open, onClick }: { p: Point; open: boolean; onClick?(event: React.MouseEvent): void }) {
  return (
    <g className={open ? 'learn-w-cpu learn-is-open' : 'learn-w-cpu'} transform={at(p)} onClick={onClick}>
      <path className="learn-w-pins" d={pins(84, 84, 8, 8)} />
      <rect className="learn-w-chip" x="-42" y="-42" width="84" height="84" rx="6" />
      <rect className="learn-w-cpu-die" x="-22" y="-22" width="44" height="44" rx="3" />
      <path className="learn-w-cpu-crown" d="M-12,6 L-12,-8 L-6,-1 L0,-12 L6,-1 L12,-8 L12,6 Z" />
    </g>
  );
}
