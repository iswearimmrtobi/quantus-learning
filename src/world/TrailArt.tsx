import { Compass, Mountain, Tree } from './IslandArt';
import type { Point } from './geometry';
import type { Prop, TrailScene } from './scene';

const at = (p: Prop, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;
const deg = (angle = 0) => (angle * 180) / Math.PI;

/** The trail's ground: grass, meadows, fields, ponds and rivers. Roads are drawn by the map. */
/** A signpost: a post with two boards pointing either way. */
export function Signpost({ p }: { p: Point }) {
  return (
    <g className="learn-w-signpost" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
      <ellipse className="learn-w-shadow" cx="1" cy="10" rx="6" ry="2" />
      <rect className="learn-w-post" x="-1.5" y="-14" width="3" height="24" />
      <path className="learn-w-sign" d="M-2,-13 L11,-13 L15,-10 L11,-7 L-2,-7 Z" />
      <path className="learn-w-sign" d="M2,-5 L-11,-5 L-15,-2 L-11,1 L2,1 Z" />
    </g>
  );
}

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

/** A cottage (kind 0, 1) or a barn (2) of a village. */
function House({ p }: { p: Prop }) {
  const barn = p.kind === 2;
  return (
    <g className={`learn-w-house learn-w-house-${p.kind ?? 0}`} transform={at(p, ` rotate(${deg(p.angle).toFixed(1)}) scale(${p.size.toFixed(2)})`)}>
      <ellipse className="learn-w-shadow" cx="2" cy="11" rx={barn ? 18 : 14} ry="3.5" />
      {barn ? (
        <>
          <rect className="learn-w-barn-wall" x="-15" y="-5" width="30" height="16" />
          <path className="learn-w-barn-roof" d="M-18,-4 L-10,-15 L10,-15 L18,-4 Z" />
          <path className="learn-w-barn-door" d="M-5,11 L-5,1 L5,1 L5,11 M-5,1 L5,11 M5,1 L-5,11" />
        </>
      ) : (
        <>
          <rect className="learn-w-house-wall" x="-10" y="-4" width="20" height="14" />
          <path className="learn-w-house-roof" d="M-13,-3 L0,-15 L13,-3 Z" />
          <rect className="learn-w-house-door" x="-2.5" y="3" width="5" height="7" />
          <rect className="learn-w-house-window" x="4" y="0" width="4" height="4" />
          <rect className="learn-w-house-window" x="-8" y="0" width="4" height="4" />
        </>
      )}
    </g>
  );
}

/** A windmill (kind 0), its sails turning slowly, or a barn with a silo (1) beside a field. */
function Farm({ p }: { p: Prop }) {
  return p.kind === 0 ? (
    <g className="learn-w-mill" transform={at(p)}>
      <ellipse className="learn-w-shadow" cx="2" cy="16" rx="12" ry="3.5" />
      <path className="learn-w-house-wall" d="M-8,16 L-5,-12 L5,-12 L8,16 Z" />
      <path className="learn-w-house-roof" d="M-7,-11 L0,-19 L7,-11 Z" />
      <rect className="learn-w-house-door" x="-2.5" y="8" width="5" height="8" />
      <g transform="translate(0 -13)">
        <g className="learn-w-sails">
          <path d="M0,0 L-2,-22 L3,-22 Z M0,0 L22,-2 L22,3 Z M0,0 L2,22 L-3,22 Z M0,0 L-22,2 L-22,-3 Z" />
        </g>
        <circle className="learn-w-house-roof" r="2.5" />
      </g>
    </g>
  ) : (
    <g transform={at(p)}>
      <ellipse className="learn-w-shadow" cx="4" cy="12" rx="22" ry="4" />
      <rect className="learn-w-silo" x="12" y="-16" width="9" height="28" rx="2" />
      <path className="learn-w-barn-roof" d="M12,-16 Q16.5,-22 21,-16 Z" />
      <rect className="learn-w-barn-wall" x="-16" y="-4" width="28" height="16" />
      <path className="learn-w-barn-roof" d="M-19,-3 L-2,-16 L15,-3 Z" />
      <path className="learn-w-barn-door" d="M-7,12 L-7,2 L3,2 L3,12 M-7,2 L3,12 M3,2 L-7,12" />
    </g>
  );
}

/** A sheep (kind 0) or a cow (1), facing left or right. */
function Animal({ p }: { p: Prop }) {
  const flip = (p.angle ?? 1) < 0 ? ' scale(-1 1)' : '';
  return p.kind === 1 ? (
    <g className="learn-w-cow" transform={at(p, flip)}>
      <ellipse className="learn-w-shadow" cx="0" cy="5" rx="8" ry="2" />
      <path className="learn-w-cow-legs" d="M-5,1 L-5,5 M-2,1 L-2,5 M3,1 L3,5 M5,1 L5,5" />
      <rect className="learn-w-cow-body" x="-7" y="-5" width="13" height="7" rx="2.5" />
      <circle className="learn-w-cow-spot" cx="-2" cy="-2" r="2" />
      <rect className="learn-w-cow-head" x="5" y="-7" width="5" height="5" rx="1.5" />
    </g>
  ) : (
    <g className="learn-w-sheep" transform={at(p, flip)}>
      <ellipse className="learn-w-shadow" cx="0" cy="4" rx="6" ry="1.8" />
      <path className="learn-w-sheep-legs" d="M-3,1 L-3,4 M2,1 L2,4" />
      <ellipse className="learn-w-sheep-wool" cx="0" cy="-1.5" rx="5.5" ry="4" />
      <circle className="learn-w-sheep-head" cx="5" cy="-3" r="2.2" />
    </g>
  );
}

/** What stands by the roads: bridges, villages, fences, bushes, signposts, farms, animals, mountains, trees, stones, flowers, the gate. */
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
      {scene.fences.map((d, i) => (
        <g key={i} className="learn-w-fence">
          <path className="learn-w-fence-rail" d={d} />
          <path className="learn-w-fence-posts" d={d} />
        </g>
      ))}
      {scene.bushes.map((p, i) => (
        <g key={i} transform={at(p, ` scale(${p.size.toFixed(2)})`)}>
          <ellipse className="learn-w-shadow" cx="1" cy="3" rx="8" ry="2.5" />
          <circle className="learn-w-tree" cx="-3" cy="-1" r="4.5" />
          <circle className="learn-w-tree" cx="3" cy="-1.5" r={p.kind ? 5 : 4} />
          <circle className="learn-w-tree-light" cx="-1" cy="-3.5" r="2.5" />
        </g>
      ))}
      {scene.animals.map((p, i) => (
        <Animal key={i} p={p} />
      ))}
      {scene.mountains.map((p, i) => (
        <Mountain key={i} p={p} />
      ))}
      {scene.farms.map((p, i) => (
        <Farm key={i} p={p} />
      ))}
      {scene.houses.map((p, i) => (
        <House key={i} p={p} />
      ))}
      {scene.trees.map((p, i) => (
        <Tree key={i} p={p} />
      ))}
      {scene.signs.map((p, i) => (
        <Signpost key={i} p={p} />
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
