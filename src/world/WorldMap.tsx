import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Random } from '@sdk/random';
import { useLearnT } from '../texts';
import { pointAlong, polylineLength, type Point } from './geometry';
import { IslandGround, IslandProps } from './IslandArt';
import { Signpost, TrailGround, TrailProps } from './TrailArt';
import { CircuitGround, CircuitProps, Processor } from './CircuitArt';
import { Intersection, PlotGround, PlotProps, Theorem } from './PlotArt';
import { Meter, SchematicGround, SchematicProps, WireHop } from './SchematicArt';
import { drawFog } from './fog';
import { signOf, type Junction } from './junctions';
import { route, START } from './layout';
import type { Scene } from './scene';
import { bake, bakeScale, BAKE_FROM, type Tile } from './raster';
import { WorldView, ZOOM_MAX, type ViewHandle } from './WorldView';

/** A topic as the map shows it. */
export interface Place {
  family: string;
  title: string;
  state: 'done' | 'open' | 'waiting';
  stars: number;
}

/** An exam as the map shows it: open, or what it still waits for. */
export interface Castle {
  id: string;
  title: string;
  waiting: string[];
}

const STORE = 'quantus-learning.map';

/** Where the learner's token stood when the map was last seen, per subject. */
function lastStand(subject: string): string | undefined {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, string>)[subject];
  } catch {
    return undefined;
  }
}
function saveStand(subject: string, family: string) {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, string>;
    localStorage.setItem(STORE, JSON.stringify({ ...all, [subject]: family }));
  } catch {
    // A full or blocked storage only costs the walk next time.
  }
}

/** A few puffs of cloud around a point, the same each time for the same key. */
function puffs(key: string): { x: number; y: number; r: number }[] {
  const random = new Random(key);
  return Array.from({ length: 6 }, (_, k) => {
    const angle = (k / 6) * Math.PI * 2 + random.next();
    const far = k === 0 ? 0 : 26 + random.next() * 30;
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far * 0.7, r: 30 + random.next() * 22 };
  });
}

/** How far the fog clears around a place reached, and how far past the world's edge it reaches (to cover the open sea around it). */
const CLEAR = 200;
const FOG_MARGIN = 4000;

/** Calls back when the page's colours may have changed: the theme set on the root, or the system's. */
function useColourScheme(): number {
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const bump = () => setChanges((n) => n + 1);
    const observer = new MutationObserver(bump);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
    const media = typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-color-scheme: dark)');
    media?.addEventListener('change', bump);
    return () => (observer.disconnect(), media?.removeEventListener('change', bump));
  }, []);
  return changes;
}

/**
 * The fog of war: one sheet over the whole world, and the open around it, with soft holes where
 * the learner has got to: the start, the topics offered or done, the exams open, and along the
 * walks from what is done. It is a bitmap drawn once (`drawFog`), not live SVG filters, so zooming
 * only scales it. What waits stays under it, with a few denser clouds on top (`Clouds`).
 */
function FogSheet({ scene, place, castles }: { scene: Scene; place: Map<string, Place>; castles: Castle[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { world, box } = scene;
  const reached = (family: string) => place.get(family)?.state !== 'waiting';
  const done = (family: string) => place.get(family)?.state === 'done';
  const holes: Point[] = [
    ...(scene.start ? [scene.start] : []),
    ...world.nodes.filter((n) => reached(n.family)),
    ...world.exams.filter((e) => !castles.find((c) => c.id === e.id)?.waiting.length),
  ];
  const walks = scene.walks.filter((w) => w.from === START || done(w.from)).map((w) => w.d);
  // What is cleared, as a key: the fog is drawn again only when that (or the colours) changes.
  const key = `${holes.map((p) => `${p.x},${p.y}`).join(';')}|${walks.join(';')}`;
  const area = { x: box.x - FOG_MARGIN, y: box.y - FOG_MARGIN, width: box.width + 2 * FOG_MARGIN, height: box.height + 2 * FOG_MARGIN };
  const scheme = useColourScheme();
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element || typeof navigator === 'undefined' || /jsdom/.test(navigator.userAgent)) return;
    drawFog(element, {
      seed: world.seed,
      area,
      colour: getComputedStyle(element).color,
      clearings: holes.flatMap((p) => puffs(`${world.seed}|clear|${p.x}|${p.y}`).map((c) => ({ x: p.x + c.x * 2, y: p.y + c.y * 2, r: CLEAR * (0.7 + c.r / 100) }))),
      walks: { d: walks, width: CLEAR * 0.9, blur: 40 },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scene, scheme]);
  return <canvas ref={canvas} className="learn-world-fog" style={{ left: area.x, top: area.y, width: area.width, height: area.height }} aria-hidden="true" />;
}

/** Denser clouds drifting over the topics and exams still waiting, gone once they are open. */
function Clouds({ scene, place, castles }: { scene: Scene; place: Map<string, Place>; castles: Castle[] }) {
  const id = `cloud${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { world } = scene;
  const reached = (family: string) => place.get(family)?.state !== 'waiting';
  return (
    <g className="learn-w-clouds" fill={`url(#${id})`}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0.5" className="learn-w-cloud-stop" />
          <stop offset="1" className="learn-w-cloud-stop" stopOpacity="0" />
        </radialGradient>
      </defs>
      {world.nodes.map((n) => (
        <g key={n.family} className={reached(n.family) ? 'learn-w-cloud learn-is-clear' : 'learn-w-cloud'} transform={`translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`}>
          {puffs(`${world.seed}|fog|${n.family}`).map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r={c.r * 1.2} />
          ))}
        </g>
      ))}
      {world.exams.map((e) => (
        <g key={e.id} className={castles.find((c) => c.id === e.id)?.waiting.length ? 'learn-w-cloud' : 'learn-w-cloud learn-is-clear'} transform={`translate(${e.x.toFixed(1)} ${e.y.toFixed(1)})`}>
          {puffs(`${world.seed}|fog|${e.id}`).map((c, i) => (
            <circle key={i} cx={c.x} cy={c.y} r={c.r * 1.3} />
          ))}
        </g>
      ))}
    </g>
  );
}

/**
 * Where two walks cross on purpose: on a board a 0 Ω jumper carrying one trace over the other;
 * on graph paper an intersection point; in a schematic a wire hopping over; at sea a buoy; elsewhere a little square with a signpost beside it.
 */
function JunctionArt({ j, style }: { j: Junction; style: Scene['style'] }) {
  if (style === 'plot') return <Intersection j={j} />;
  if (style === 'schematic') return <WireHop j={j} />;
  if (style === 'circuit')
    return (
      <g className="learn-w-jumper" transform={`translate(${j.x.toFixed(1)} ${j.y.toFixed(1)}) rotate(${((j.angle * 180) / Math.PI).toFixed(1)})`}>
        <rect className="learn-w-pad" x="-22" y="-6" width="10" height="12" rx="2" />
        <rect className="learn-w-pad" x="12" y="-6" width="10" height="12" rx="2" />
        <rect className="learn-w-resistor" x="-14" y="-7" width="28" height="14" rx="2" />
        <rect className="learn-w-jumper-band" x="-2" y="-7" width="4" height="14" />
      </g>
    );
  if (j.kind === 1)
    return (
      <g className="learn-w-buoy" transform={`translate(${j.x.toFixed(1)} ${j.y.toFixed(1)})`}>
        <ellipse className="learn-w-buoy-ring" cx="0" cy="6" rx="13" ry="4" />
        <path className="learn-w-buoy-body" d="M-7,6 L-4,-12 L4,-12 L7,6 Z" />
        <rect className="learn-w-buoy-band" x="-5.5" y="-5" width="11" height="4" />
        <circle className="learn-w-buoy-light" cx="0" cy="-15" r="3" />
      </g>
    );
  return (
    <g className="learn-w-junction">
      <circle className="learn-w-square" cx={j.x} cy={j.y} r="12" />
      <Signpost p={signOf(j)} />
    </g>
  );
}

/** A castle for an exam: flags out once it is open, a gate shut before. */
function CastleArt({ p, open, onClick }: { p: Point; open: boolean; onClick(event: React.MouseEvent): void }) {
  return (
    <g className={open ? 'learn-w-castle learn-is-open' : 'learn-w-castle'} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} onClick={onClick}>
      <ellipse className="learn-w-shadow" cx="0" cy="26" rx="44" ry="8" />
      <path className="learn-w-wall" d="M-34,26 L-34,-6 L-40,-6 L-40,-16 L-34,-16 L-34,-12 L-28,-12 L-28,-16 L-22,-16 L-22,-6 L22,-6 L22,-16 L28,-16 L28,-12 L34,-12 L34,-16 L40,-16 L40,-6 L34,-6 L34,26 Z" />
      <path className="learn-w-keep" d="M-14,-6 L-14,-30 L-18,-30 L-18,-38 L-12,-38 L-12,-34 L-6,-34 L-6,-38 L6,-38 L6,-34 L12,-34 L12,-38 L18,-38 L18,-30 L14,-30 L14,-6 Z" />
      <path className="learn-w-gate" d="M-8,26 L-8,10 Q0,0 8,10 L8,26 Z" />
      <rect className="learn-w-window" x="-3" y="-26" width="6" height="9" rx="3" />
      <line className="learn-w-pole" x1="0" y1="-38" x2="0" y2="-58" />
      <path className="learn-w-banner" d="M0,-58 L16,-53 L0,-48 Z" />
    </g>
  );
}

interface ArtProps {
  scene: Scene;
  done(family: string): boolean;
  castles: Castle[];
  groupTitle(group: string): string;
  onChooseExam?(event: React.MouseEvent, id: string): void;
}

const lit = (done: ArtProps['done']) => (w: Scene['walks'][number]) => w.from === START || done(w.from);

/** Under the current: the ground in its style, the casings and the walks (drawn on from those `done`). */
function GroundUnder({ scene, done, groupTitle }: Pick<ArtProps, 'scene' | 'done' | 'groupTitle'>) {
  const on = lit(done);
  return (
    <>
      {scene.style === 'islands' && <IslandGround scene={scene} />}
      {scene.style === 'trail' && <TrailGround scene={scene} />}
      {scene.style === 'circuit' && <CircuitGround scene={scene} label={groupTitle} />}
      {scene.style === 'plot' && <PlotGround scene={scene} label={groupTitle} />}
      {scene.style === 'schematic' && <SchematicGround scene={scene} label={groupTitle} />}
      <g className="learn-w-casings">
        {scene.walks.map((w) => (
          <path key={`${w.from}-${w.to}`} className="learn-w-casing" d={w.d} />
        ))}
      </g>
      <g className="learn-w-walks">
        {scene.walks.map((w) => (
          <path key={`${w.from}-${w.to}`} className={on(w) ? 'learn-w-walk learn-is-done' : 'learn-w-walk'} d={w.d} />
        ))}
      </g>
    </>
  );
}

/** Over the current: the junctions and the props of the style. */
function GroundOver({ scene, groupTitle }: Pick<ArtProps, 'scene' | 'groupTitle'>) {
  const t = useLearnT();
  return (
    <>
      {scene.junctions.map((j, i) => (
        <JunctionArt key={i} j={j} style={scene.style} />
      ))}
      {scene.style === 'islands' && <IslandProps scene={scene} label={groupTitle} />}
      {scene.style === 'trail' && <TrailProps scene={scene} startLabel={t('map.start.trail')} />}
      {scene.style === 'circuit' && <CircuitProps scene={scene} />}
      {scene.style === 'plot' && <PlotProps scene={scene} />}
      {scene.style === 'schematic' && <SchematicProps scene={scene} />}
    </>
  );
}

/** The current along the walks from what is done (shown in the styles that have one). */
function Flows({ scene, done, mask }: Pick<ArtProps, 'scene' | 'done'> & { mask?: string }) {
  return (
    <g className="learn-w-flows" mask={mask && `url(#${mask})`} data-live="">
      {scene.walks.filter(lit(done)).map((w) => (
        <path key={`${w.from}-${w.to}`} className="learn-w-flow" d={w.d} />
      ))}
    </g>
  );
}

/** The exams' art: castles, processors, theorems, meters. */
function Exams({ scene, castles, onChooseExam }: Pick<ArtProps, 'scene' | 'castles' | 'onChooseExam'>) {
  return (
    <>
      {scene.world.exams.map((e) => {
        const open = !castles.find((c) => c.id === e.id)?.waiting.length;
        // The castle itself opens its exam as its name on the map does (the button stays what keyboards and readers use).
        const choose = (event: React.MouseEvent) => onChooseExam?.(event, e.id);
        if (scene.style === 'circuit') return <Processor key={e.id} p={e} open={open} onClick={choose} />;
        if (scene.style === 'plot') return <Theorem key={e.id} p={e} open={open} onClick={choose} />;
        if (scene.style === 'schematic') return <Meter key={e.id} p={e} id={e.id} open={open} onClick={choose} />;
        return <CastleArt key={e.id} p={e} open={open} onClick={choose} />;
      })}
    </>
  );
}

/**
 * A world's drawing, without what is interactive over it: its ground in its style, the walks
 * between its topics (drawn on from those `done`), the junctions, the props and the exams' art.
 * The map draws it under its markers; the start page draws it small on a subject's card.
 */
export function WorldArt({ scene, done, castles, groupTitle, onChooseExam }: ArtProps) {
  return (
    <>
      <GroundUnder scene={scene} done={done} groupTitle={groupTitle} />
      <Flows scene={scene} done={done} />
      <GroundOver scene={scene} groupTitle={groupTitle} />
      <Exams scene={scene} castles={castles} onChooseExam={onChooseExam} />
    </>
  );
}

/** Where the current dips under what stands on its walks (in world units), in the styles that have a current. */
const UNDER: Partial<Record<Scene['style'], { node: number; junction: number; start: number }>> = {
  circuit: { node: 58, junction: 24, start: 38 },
  plot: { node: 38, junction: 12, start: 0 },
  schematic: { node: 36, junction: 13, start: 24 },
};

/** The current over a baked ground, kept off what the ground draws over it (chips, junctions). */
function FlowMask({ id, scene }: { id: string; scene: Scene }) {
  const under = UNDER[scene.style];
  const { box } = scene;
  return (
    <mask id={id} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height}>
      <rect fill="#fff" x={box.x} y={box.y} width={box.width} height={box.height} />
      {under &&
        [
          ...scene.world.nodes.map((n) => ({ ...n, r: under.node })),
          ...scene.junctions.map((j) => ({ ...j, r: under.junction })),
          ...(scene.start ? [{ ...scene.start, r: under.start }] : []),
        ].map((c, i) => (
          <circle key={i} fill="#000" cx={c.x} cy={c.y} r={c.r} />
        ))}
    </mask>
  );
}

/** The bitmaps of a world's still art, per scene: by the walks lit and the colours, the last two kept. */
const baked = new WeakMap<Scene, Map<string, Tile[]>>();
/** Scenes too small to bake. */
const small = new WeakSet<Scene>();

/**
 * The still art of the world: ground, walks, junctions, props. Drawn live at first; a big world is
 * then baked into bitmaps (`bake`) in an idle moment and shown as those, again once the walks lit
 * or the colours change. Tells (`onBaked`) whether the bitmaps are shown, so the current goes over them.
 */
function StillArt({ scene, done, groupTitle, onBaked }: Pick<ArtProps, 'scene' | 'done' | 'groupTitle'> & { onBaked(shown: boolean): void }) {
  const holder = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const scheme = useColourScheme();
  const [colours, setColours] = useState<string>();
  useLayoutEffect(() => setColours(getComputedStyle(holder.current!).color), [scheme]);
  const [, setBaked] = useState(0);
  const key = `${scene.walks.filter(lit(done)).map((w) => `${w.from}-${w.to}`).join(',')}|${colours}`;
  const tiles = colours === undefined ? undefined : baked.get(scene)?.get(key);

  useLayoutEffect(() => {
    onBaked(!!tiles);
    const element = sheet.current!;
    if (!tiles) return;
    element.replaceChildren(
      ...tiles.map((t) => {
        Object.assign(t.canvas.style, { left: `${t.x}px`, top: `${t.y}px`, width: `${t.width}px`, height: `${t.height}px` });
        return t.canvas;
      }),
    );
    return () => element.replaceChildren();
  });

  useEffect(() => {
    const element = svg.current;
    if (tiles || !element || colours === undefined || small.has(scene)) return;
    if (element.querySelectorAll('*').length < BAKE_FROM) return void small.add(scene);
    let gone = false;
    const idle = window.requestIdleCallback ?? ((call: () => void) => window.setTimeout(call, 200));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => {
      void bake(element, scene.box, bakeScale(scene.box, ZOOM_MAX, window.devicePixelRatio || 1)).then((made) => {
        if (!made) return void small.add(scene);
        let kept = baked.get(scene);
        if (!kept) baked.set(scene, (kept = new Map()));
        kept.set(key, made);
        while (kept.size > 2) kept.delete(kept.keys().next().value!);
        if (!gone) setBaked((n) => n + 1);
      });
    });
    return () => {
      gone = true;
      cancel(handle);
    };
  }, [scene, key, tiles, colours]);

  return (
    <div ref={holder} className="learn-world-still" aria-hidden="true">
      {!tiles && (
        <svg
          ref={svg}
          className="learn-world-art"
          width={scene.box.width}
          height={scene.box.height}
          viewBox={`${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}`}
          style={{ left: scene.box.x, top: scene.box.y }}
        >
          <GroundUnder scene={scene} done={done} groupTitle={groupTitle} />
          <Flows scene={scene} done={done} />
          <GroundOver scene={scene} groupTitle={groupTitle} />
        </svg>
      )}
      <div ref={sheet} />
    </div>
  );
}

/**
 * The world map of a subject: its ground in the subject's style, the walks between its topics
 * (drawn on once the topic they come from is done), clouds over what is not unlocked yet, castles
 * for the exams, the topics as markers, and the learner's token walking to the next one.
 */
export function WorldMap({
  subject,
  scene,
  places,
  castles,
  chosen,
  onChoose,
  chosenExam,
  onChooseExam,
  examCard,
  player,
  game,
  card,
  groupTitle,
  inset = 0,
  marks = [],
}: {
  /** Places to ring in red over everything (the Map lab's problems). */
  marks?: Point[];
  /** How much of the map's right a panel covers. */
  inset?: number;
  subject: string;
  scene: Scene;
  places: Place[];
  castles: Castle[];
  chosen?: string;
  onChoose(family: string | undefined): void;
  /** The exam whose card is open: its topics are marked on the map. */
  chosenExam?: string;
  onChooseExam(id: string | undefined): void;
  /** The chosen exam's card, shown beside its castle. */
  examCard?: ReactNode;
  /** The family the learner goes on with. */
  player?: string;
  game: boolean;
  /** The chosen topic's card, shown beside its marker. */
  card?: ReactNode;
  groupTitle(group: string): string;
}) {
  const t = useLearnT();
  const view = useRef<ViewHandle>(null);
  const { world } = scene;
  const node = useMemo(() => new Map(world.nodes.map((n) => [n.family, n])), [world]);
  const place = new Map(places.map((p) => [p.family, p]));
  const done = (family: string) => place.get(family)?.state === 'done';
  const startAt = (player && node.get(player)) || scene.start || world.nodes[0];

  // The token: where it stood last time, walking on to where the learner goes on now.
  const token = useRef<HTMLDivElement>(null);
  const [standing, setStanding] = useState<string | undefined>(() => lastStand(subject) ?? (scene.start ? START : player));
  const pointOf = (at: string | undefined): Point | undefined => (at === START ? (scene.start ?? undefined) : at ? node.get(at) : undefined);
  useEffect(() => {
    if (!player) return;
    const element = token.current;
    const from = standing ?? player;
    const way = from === player ? null : route({ ...world, walks: scene.walks }, from, player);
    const put = (p: Point) => {
      if (!element) return;
      element.style.left = `${p.x}px`;
      element.style.top = `${p.y}px`;
    };
    const end = () => {
      put(node.get(player)!);
      saveStand(subject, player);
      setStanding(player);
    };
    if (!way?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    const length = polylineLength(way);
    const duration = Math.min(3200, 600 + length * 2.2);
    let frame = 0;
    const timer = setTimeout(() => {
      const begun = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - begun) / duration);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const p = pointAlong(way, e * length);
        put(p);
        view.current?.reveal(p);
        if (k < 1) frame = requestAnimationFrame(step);
        else end();
      };
      frame = requestAnimationFrame(step);
    }, 500);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    // Walks only when where the learner goes on changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player, scene]);
  const tokenAt = pointOf(standing) ?? pointOf(player);

  // A topic or exam chosen glides to the left of the view, so its card has room on the right.
  const chosenCastle = chosenExam ? world.exams.find((e) => e.id === chosenExam) : undefined;
  useEffect(() => {
    const n = chosen && node.get(chosen);
    if (n && card) view.current?.centre(n, undefined, { x: -170, y: 0 });
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (chosenCastle && examCard) view.current?.centre(chosenCastle, undefined, { x: -170, y: 0 });
  }, [chosenExam]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosenNode = chosen ? node.get(chosen) : undefined;
  const [stillBaked, setStillBaked] = useState(false);
  const flowMask = `flows${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const wanted = new Set(chosenCastle?.families ?? []);
  return (
    <div className={`learn-world learn-world-${scene.style}`}>
      <WorldView
        ref={view}
        box={scene.box}
        start={startAt}
        label={t('map.label')}
        inset={inset}
        marks={
          <>
            {scene.start && scene.style !== 'trail' && (
              <span className="learn-world-start" style={{ left: scene.start.x, top: scene.start.y }}>
                {t(`map.start.${scene.style}`)}
              </span>
            )}
            {world.exams.map((e) => {
              const castle = castles.find((c) => c.id === e.id)!;
              const open = !castle.waiting.length;
              const text = open ? t('exams.uses', { families: e.families.join(', ') }) : t('exams.locked', { families: castle.waiting.join(', ') });
              return (
                <button
                  key={e.id}
                  type="button"
                  className={open ? 'learn-world-castle' : 'learn-world-castle learn-is-waiting'}
                  style={{ left: e.x, top: e.y }}
                  data-x={e.x}
                  data-y={e.y}
                  aria-pressed={chosenExam === e.id}
                  aria-label={`${t('exams.kind')}: ${castle.title}. ${text}`}
                  onClick={() => onChooseExam(chosenExam === e.id ? undefined : e.id)}
                >
                  <span className="learn-world-name">{castle.title}</span>
                  <span className="learn-world-note">{open ? t('exams.kind') : `🔒 ${castle.waiting.join(', ')}`}</span>
                </button>
              );
            })}
            {world.nodes.map((n) => {
              const p = place.get(n.family)!;
              return (
                <button
                  key={n.family}
                  type="button"
                  className={`learn-world-marker learn-is-${p.state}${wanted.has(n.family) ? ' learn-is-wanted' : ''}`}
                  style={{ left: n.x, top: n.y }}
                  data-x={n.x}
                  data-y={n.y}
                  aria-pressed={chosen === n.family}
                  aria-label={`${n.family} ${p.title}: ${t(`topic.${p.state}`)}`}
                  onClick={() => onChoose(chosen === n.family ? undefined : n.family)}
                >
                  <span className="learn-world-pin">{p.state === 'done' ? '✓' : n.family}</span>
                  {game && p.stars > 0 && (
                    <span className="learn-world-stars" aria-hidden="true">
                      {[1, 2, 3].map((i) => (
                        <span key={i} className={i <= p.stars ? 'learn-star-on' : undefined}>
                          ★
                        </span>
                      ))}
                    </span>
                  )}
                  <span className="learn-world-name">
                    {p.state === 'done' && <span className="learn-world-code">{n.family} </span>}
                    {p.title}
                  </span>
                </button>
              );
            })}
            {tokenAt && player && (
              <div ref={token} className="learn-world-token" style={{ left: tokenAt.x, top: tokenAt.y }} title={t('map.you')} aria-hidden="true">
                <span />
              </div>
            )}
            {card && chosenNode && (
              <div className="learn-world-card" style={{ left: chosenNode.x, top: chosenNode.y }}>
                {card}
              </div>
            )}
            {examCard && chosenCastle && (
              <div className="learn-world-card" style={{ left: chosenCastle.x, top: chosenCastle.y }}>
                {examCard}
              </div>
            )}
          </>
        }
      >
        <StillArt scene={scene} done={done} groupTitle={groupTitle} onBaked={setStillBaked} />
        <svg
          className="learn-world-art"
          width={scene.box.width}
          height={scene.box.height}
          viewBox={`${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}`}
          style={{ left: scene.box.x, top: scene.box.y }}
          aria-hidden="true"
          onClick={() => (onChoose(undefined), onChooseExam(undefined))}
        >
          {stillBaked && (
            <>
              <FlowMask id={flowMask} scene={scene} />
              <Flows scene={scene} done={done} mask={flowMask} />
            </>
          )}
          <Exams scene={scene} castles={castles} onChooseExam={(event, id) => (event.stopPropagation(), onChooseExam(chosenExam === id ? undefined : id))} />
        </svg>
        <FogSheet scene={scene} place={place} castles={castles} />
        <svg
          className="learn-world-art learn-world-over"
          width={scene.box.width}
          height={scene.box.height}
          viewBox={`${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}`}
          style={{ left: scene.box.x, top: scene.box.y }}
          aria-hidden="true"
        >
          <Clouds scene={scene} place={place} castles={castles} />
          {marks.map((p, i) => (
            <circle key={i} className="learn-w-problem" cx={p.x} cy={p.y} r="22" />
          ))}
        </svg>
      </WorldView>
      <div className="learn-world-controls">
        <button type="button" onClick={() => view.current?.zoomBy(1.3)} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}>
          +
        </button>
        <button type="button" onClick={() => view.current?.zoomBy(1 / 1.3)} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}>
          −
        </button>
        <button type="button" onClick={() => tokenAt && view.current?.centre(pointOf(player) ?? tokenAt, 1)} aria-label={t('map.centre')} title={t('map.centre')}>
          ⌖
        </button>
      </div>
    </div>
  );
}
