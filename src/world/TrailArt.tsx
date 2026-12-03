import { Compass, Mountain, Tree } from './IslandArt';
import type { Prop, TrailScene } from './scene';

const at = (p: Prop, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;
const deg = (angle = 0) => (angle * 180) / Math.PI;

/** The trail's ground: grass, meadows, fields, ponds and rivers. Roads are drawn by the map. */
export function TrailGround({ scene }: { scene: TrailScene }) {
  const { box } = scene;
  return (
    <>
      <rect className="learn-w-ground" x={box.x} y={box.y} width={box.width} height={box.height} />
      {scene.meadows.map((d, i) => (
        <path key={i} className="learn-w-meadow" d={d} />
      ))}
      {scene.fields.map((f, i) => (
        <g key={i} className={`learn-w-field learn-w-field-${f.kind}`}>
          <path d={f.d} />
          <path className="learn-w-furrows" d={f.rows} />
        </g>
      ))}
      {scene.ponds.map((d, i) => (
        <path key={i} className="learn-w-pond" d={d} />
      ))}
      {scene.rivers.map((r, i) => (
        <g key={i}>
          <path className="learn-w-river-bank" d={r.d} style={{ strokeWidth: r.width + 8 }} />
          <path className="learn-w-river" d={r.d} style={{ strokeWidth: r.width }} />
          <path className="learn-w-river-shine" d={r.d} style={{ strokeWidth: 2 }} />
        </g>
      ))}
    </>
  );
}

/** What stands by the roads: bridges, mountains, trees, stones, flowers, the gate. */
export function TrailProps({ scene, startLabel }: { scene: TrailScene; startLabel: string }) {
  return (
    <>
      {scene.bridges.map((b, i) => (
        <g key={i} transform={at(b, ` rotate(${deg(b.angle).toFixed(1)})`)}>
          <rect className="learn-w-bridge-deck" x="-26" y="-11" width="52" height="22" rx="3" />
          <path className="learn-w-bridge-rail" d="M-26,-11 L26,-11 M-26,11 L26,11" />
          <path className="learn-w-bridge-planks" d="M-20,-11 L-20,11 M-12,-11 L-12,11 M-4,-11 L-4,11 M4,-11 L4,11 M12,-11 L12,11 M20,-11 L20,11" />
        </g>
      ))}
      {scene.stones.map((p, i) => (
        <g key={i} transform={at(p, ` scale(${p.size.toFixed(2)})`)}>
          <ellipse className="learn-w-shadow" cx="1" cy="3" rx="7" ry="2.5" />
          <path className="learn-w-rock" d="M-7,3 Q-7,-5 0,-5 Q7,-5 7,3 Z" />
        </g>
      ))}
      {scene.flowers.map((p, i) => (
        <g key={i} className={`learn-w-flower learn-w-flower-${p.kind}`} transform={at(p)}>
          <circle cx="-4" cy="0" r="2.2" />
          <circle cx="3" cy="-3" r="2.2" />
          <circle cx="2" cy="4" r="2.2" />
        </g>
      ))}
      {scene.mountains.map((p, i) => (
        <Mountain key={i} p={p} />
      ))}
      {scene.trees.map((p, i) => (
        <Tree key={i} p={p} />
      ))}
      {scene.gate && (
        <g className="learn-w-gate-arch" transform={at(scene.gate)}>
          <ellipse className="learn-w-shadow" cx="0" cy="18" rx="44" ry="7" />
          <rect className="learn-w-post" x="-38" y="-30" width="10" height="48" />
          <rect className="learn-w-post" x="28" y="-30" width="10" height="48" />
          <path className="learn-w-sign" d="M-44,-44 L44,-44 L40,-26 L-40,-26 Z" />
          <text className="learn-w-sign-text" y="-31" textAnchor="middle">
            {startLabel}
          </text>
        </g>
      )}
      <Compass p={scene.compass} />
    </>
  );
}
