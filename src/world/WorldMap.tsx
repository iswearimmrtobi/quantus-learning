import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Random } from '../generate/random';
import { routeHash } from '../route';
import { useLearnT } from '../texts';
import { pointAlong, polylineLength, type Point } from './geometry';
import { IslandGround, IslandProps } from './IslandArt';
import { TrailGround, TrailProps } from './TrailArt';
import { CircuitGround, CircuitProps, Processor } from './CircuitArt';
import { route, START } from './layout';
import type { Scene } from './scene';
import { WorldView, type ViewHandle } from './WorldView';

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

/** A castle for an exam: flags out once it is open, a gate shut before. */
function CastleArt({ p, open }: { p: Point; open: boolean }) {
  return (
    <g className={open ? 'learn-w-castle learn-is-open' : 'learn-w-castle'} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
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
  player,
  game,
  card,
  groupTitle,
  inset = 0,
}: {
  /** How much of the map's right a panel covers. */
  inset?: number;
  subject: string;
  scene: Scene;
  places: Place[];
  castles: Castle[];
  chosen?: string;
  onChoose(family: string | undefined): void;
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

  // A topic chosen glides to the left of the view, so its card has room on the right.
  useEffect(() => {
    const n = chosen && node.get(chosen);
    if (n && card) view.current?.centre(n, undefined, { x: -170, y: 0 });
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosenNode = chosen ? node.get(chosen) : undefined;
  return (
    <div className={`learn-world learn-world-${scene.style}`}>
      <WorldView ref={view} box={scene.box} start={startAt} label={t('map.label')} inset={inset}>
        <svg
          className="learn-world-art"
          width={scene.box.width}
          height={scene.box.height}
          viewBox={`${scene.box.x} ${scene.box.y} ${scene.box.width} ${scene.box.height}`}
          style={{ left: scene.box.x, top: scene.box.y }}
          aria-hidden="true"
          onClick={() => onChoose(undefined)}
        >
          {scene.style === 'islands' && <IslandGround scene={scene} />}
          {scene.style === 'trail' && <TrailGround scene={scene} />}
          {scene.style === 'circuit' && <CircuitGround scene={scene} label={groupTitle} />}
          <g className="learn-w-casings">
            {scene.walks.map((w) => (
              <path key={`${w.from}-${w.to}`} className="learn-w-casing" d={w.d} />
            ))}
          </g>
          <g className="learn-w-walks">
            {scene.walks.map((w) => (
              <path key={`${w.from}-${w.to}`} className={w.from === START || done(w.from) ? 'learn-w-walk learn-is-done' : 'learn-w-walk'} d={w.d} />
            ))}
          </g>
          <g className="learn-w-flows">
            {scene.walks
              .filter((w) => w.from === START || done(w.from))
              .map((w) => (
                <path key={`${w.from}-${w.to}`} className="learn-w-flow" d={w.d} />
              ))}
          </g>
          {scene.style === 'islands' && <IslandProps scene={scene} label={groupTitle} />}
          {scene.style === 'trail' && <TrailProps scene={scene} startLabel={t('map.start.trail')} />}
          {scene.style === 'circuit' && <CircuitProps scene={scene} />}
          {world.exams.map((e) => {
            const open = !castles.find((c) => c.id === e.id)?.waiting.length;
            return scene.style === 'circuit' ? <Processor key={e.id} p={e} open={open} /> : <CastleArt key={e.id} p={e} open={open} />;
          })}
          <g className="learn-w-fog">
            {world.nodes.map((n) => (
              <g key={n.family} className={place.get(n.family)?.state === 'waiting' ? 'learn-w-cloud' : 'learn-w-cloud learn-is-clear'} transform={`translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`}>
                {puffs(`${world.seed}|fog|${n.family}`).map((c, i) => (
                  <circle key={i} cx={c.x} cy={c.y} r={c.r} />
                ))}
              </g>
            ))}
            {world.exams.map((e) => (
              <g key={e.id} className={castles.find((c) => c.id === e.id)?.waiting.length ? 'learn-w-cloud' : 'learn-w-cloud learn-is-clear'} transform={`translate(${e.x.toFixed(1)} ${e.y.toFixed(1)})`}>
                {puffs(`${world.seed}|fog|${e.id}`).map((c, i) => (
                  <circle key={i} cx={c.x} cy={c.y} r={c.r * 1.1} />
                ))}
              </g>
            ))}
          </g>
        </svg>
        {scene.start && scene.style !== 'trail' && (
          <span className="learn-world-start" style={{ left: scene.start.x, top: scene.start.y }}>
            {t(`map.start.${scene.style}`)}
          </span>
        )}
        {world.exams.map((e) => {
          const castle = castles.find((c) => c.id === e.id)!;
          const open = !castle.waiting.length;
          const text = open ? t('exams.uses', { families: e.families.join(', ') }) : t('exams.locked', { families: castle.waiting.join(', ') });
          const body = (
            <>
              <span className="learn-world-name">{castle.title}</span>
              <span className="learn-world-note">{open ? t('exams.kind') : `🔒 ${castle.waiting.join(', ')}`}</span>
            </>
          );
          return open ? (
            <a key={e.id} className="learn-world-castle" href={routeHash({ kind: 'exam', id: e.id })} style={{ left: e.x, top: e.y }} data-x={e.x} data-y={e.y} aria-label={`${t('exams.kind')}: ${castle.title}. ${text}`}>
              {body}
            </a>
          ) : (
            <span key={e.id} className="learn-world-castle learn-is-waiting" style={{ left: e.x, top: e.y }} title={text}>
              {body}
            </span>
          );
        })}
        {world.nodes.map((n) => {
          const p = place.get(n.family)!;
          return (
            <button
              key={n.family}
              type="button"
              className={`learn-world-marker learn-is-${p.state}`}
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
