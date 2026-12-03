import type { IslandScene, Prop } from './scene';

const at = (p: Prop, extra = '') => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${extra}`;

/** A mountain: a lit side, a shaded side and, when high, snow. */
export function Mountain({ p }: { p: Prop }) {
  const peaks = [
    'M-26,14 L-6,-20 L2,-10 L9,-18 L28,14 Z',
    'M-24,14 L0,-24 L24,14 Z',
    'M-28,14 L-12,-12 L-4,-4 L6,-22 L28,14 Z',
  ];
  const shade = ['M-6,-20 L4,14 L28,14 L9,-18 L2,-10 Z', 'M0,-24 L6,14 L24,14 Z', 'M6,-22 L10,14 L28,14 Z'];
  const snow = ['M-6,-20 L-12,-10 L-6,-12 L-2,-8 L2,-10 Z', 'M0,-24 L-7,-12 L-2,-14 L3,-11 L7,-12 Z', 'M6,-22 L0,-11 L5,-13 L9,-10 L12,-12 Z'];
  const k = p.kind ?? 0;
  return (
    <g transform={at(p, ` scale(${p.size.toFixed(2)})`)}>
      <ellipse className="learn-w-shadow" cx="2" cy="14" rx="28" ry="5" />
      <path className="learn-w-rock" d={peaks[k]} />
      <path className="learn-w-rock-shade" d={shade[k]} />
      {p.size > 1 && <path className="learn-w-snow" d={snow[k]} />}
    </g>
  );
}

/** A tree: a round one, a pine, or a pair. */
export function Tree({ p }: { p: Prop }) {
  const k = p.kind ?? 0;
  return (
    <g transform={at(p, ` scale(${p.size.toFixed(2)})`)}>
      <ellipse className="learn-w-shadow" cx="1" cy="5" rx="8" ry="2.5" />
      {k === 1 ? (
        <>
          <rect className="learn-w-trunk" x="-1.5" y="0" width="3" height="5" />
          <path className="learn-w-pine" d="M0,-18 L8,1 L-8,1 Z" />
          <path className="learn-w-pine-shade" d="M0,-18 L8,1 L2,1 Z" />
        </>
      ) : (
        <>
          <rect className="learn-w-trunk" x="-1.5" y="-2" width="3" height="7" />
          <circle className="learn-w-tree" cx="0" cy="-7" r={k === 2 ? 6 : 8} />
          <circle className="learn-w-tree-light" cx="-2.5" cy="-9.5" r={k === 2 ? 2.5 : 3.5} />
          {k === 2 && <circle className="learn-w-tree" cx="6" cy="-3" r="5" />}
        </>
      )}
    </g>
  );
}

/** A sailing boat, heading `angle`. */
export function Boat({ p, big }: { p: Prop; big?: boolean }) {
  const s = big ? 1.6 : 1;
  const flip = Math.cos(p.angle ?? 0) < 0 ? -1 : 1;
  return (
    <g transform={at(p, ` scale(${(s * flip).toFixed(2)} ${s})`)}>
      <path className="learn-w-wake" d="M-26,6 q6,-3 12,0 M-30,10 q8,-3 16,0" />
      <path className="learn-w-hull" d="M-14,2 L14,2 L9,9 L-10,9 Z" />
      <rect className="learn-w-trunk" x="-1" y="-20" width="2" height="22" />
      <path className="learn-w-sail" d="M1,-19 L13,0 L1,0 Z" />
      <path className="learn-w-sail" d="M-1,-15 L-10,0 L-1,0 Z" />
      {big && <path className="learn-w-flag" d="M1,-20 L8,-23 L1,-26 Z" />}
    </g>
  );
}

/** A compass rose. */
export function Compass({ p }: { p: Prop }) {
  return (
    <g className="learn-w-compass" transform={at(p)}>
      <circle r="34" />
      <circle r="27" />
      <path className="learn-w-compass-dark" d="M0,-40 L6,-6 L0,0 Z M40,0 L6,6 L0,0 Z M0,40 L-6,6 L0,0 Z M-40,0 L-6,-6 L0,0 Z" />
      <path className="learn-w-compass-light" d="M0,-40 L-6,-6 L0,0 Z M40,0 L6,-6 L0,0 Z M0,40 L6,6 L0,0 Z M-40,0 L-6,6 L0,0 Z" />
      <text y="-46" textAnchor="middle">N</text>
    </g>
  );
}

/** The islands' ground: water, the bands of land, what stands on it, bridges and boats. Walks are drawn by the map. */
export function IslandGround({ scene }: { scene: IslandScene }) {
  const { box } = scene;
  return (
    <>
      <defs>
        <pattern id="learn-w-ripple" width="60" height="40" patternUnits="userSpaceOnUse">
          <path className="learn-w-ripple" d="M4,12 q6,-4 12,0 M34,32 q6,-4 12,0" />
        </pattern>
      </defs>
      <rect className="learn-w-sea" x={box.x} y={box.y} width={box.width} height={box.height} />
      <rect fill="url(#learn-w-ripple)" x={box.x} y={box.y} width={box.width} height={box.height} />
      {scene.shallows.map((d, i) => (
        <path key={i} className="learn-w-shallow" d={d} />
      ))}
      {scene.sand.map((d, i) => (
        <path key={i} className="learn-w-sand" d={d} />
      ))}
      {scene.grass.map((d, i) => (
        <path key={i} className="learn-w-grass" d={d} />
      ))}
      {scene.hills.map((d, i) => (
        <path key={i} className="learn-w-hill" d={d} />
      ))}
      {scene.waves.map((p, i) => (
        <path key={i} className="learn-w-wave" transform={at(p, ` scale(${p.size.toFixed(2)})`)} d="M-14,0 q7,-6 14,0 t14,0" />
      ))}
      {scene.harbour && (
        <g className="learn-w-harbour">
          <path className="learn-w-pier" d={scene.harbour.pier} />
          <path className="learn-w-planks" d={scene.harbour.pier} />
          <Boat p={scene.harbour.ship} big />
        </g>
      )}
    </>
  );
}

/** What stands on the islands, drawn over the walks: bridges, boats, mountains, trees, names. */
export function IslandProps({ scene, label }: { scene: IslandScene; label(group: string): string }) {
  return (
    <>
      {scene.bridges.map((d, i) => (
        <g key={i}>
          <path className="learn-w-bridge" d={d} />
          <path className="learn-w-planks" d={d} />
        </g>
      ))}
      {scene.boats.map((p, i) => (
        <Boat key={i} p={p} />
      ))}
      {scene.mountains.map((p, i) => (
        <Mountain key={i} p={p} />
      ))}
      {scene.trees.map((p, i) => (
        <Tree key={i} p={p} />
      ))}
      {scene.labels.map((l) => (
        <text key={l.group} className="learn-w-label" x={l.x} y={l.y} textAnchor="middle">
          {label(l.group)}
        </text>
      ))}
      <Compass p={scene.compass} />
    </>
  );
}
