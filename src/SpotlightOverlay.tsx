import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GRAB, layOutSpotlights, lit, MARKS, placeOf, PLACED, PLACES, type Box, type Moment, type Spotlight, toolChosen } from './spotlights';
import { useLearnT, useLocalized } from './texts';

const sameBoxes = (a: (Box | null)[], b: (Box | null)[]) =>
  a.length === b.length && a.every((x, k) => (x === null ? b[k] === null : !!b[k] && x.x === b[k]!.x && x.y === b[k]!.y && x.width === b[k]!.width && x.height === b[k]!.height));

const boxOf = (element: Element | null): Box | null => {
  if (!element) return null;
  const { x, y, width, height } = element.getBoundingClientRect();
  return { x, y, width, height };
};

/**
 * Rectangles around parts of the page and arrows to them from short texts, drawn over everything
 * while a station of the Einführung is open. It follows the page as it scrolls, resizes and
 * changes (measured each frame) and lets clicks through, but on a text, frame or arrow: that puts
 * the one spotlight away (`hidden` holds the ones put away, by index). A spotlight also waits for,
 * or goes with, what the learner does (`lit`): the sheet says whether the answer was checked and
 * is done; a part grabbed from the editor's palette or placed in its drawing, a tool pointed at
 * being chosen, and the learner's marks on the figure are seen here, once
 * for the station open.
 */
export function SpotlightOverlay({
  spotlights,
  hidden,
  onHide,
  checked,
  done,
}: {
  spotlights: Spotlight[];
  hidden: number[];
  onHide(k: number): void;
  checked: boolean;
  done: boolean;
}) {
  const t = useLearnT();
  const local = useLocalized();
  const [places, setPlaces] = useState<(Box | null)[]>([]);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [window_, setWindow] = useState({ width: window.innerWidth, height: window.innerHeight });
  const bubbles = useRef<(HTMLDivElement | null)[]>([]);
  const [grabbed, setGrabbed] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    const grab = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(GRAB)) setGrabbed(true);
    };
    document.addEventListener('pointerdown', grab, true);
    document.addEventListener('dragstart', grab, true);
    return () => {
      document.removeEventListener('pointerdown', grab, true);
      document.removeEventListener('dragstart', grab, true);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      if (document.querySelector(PLACED)) setPlaced(true);
      if (toolChosen(spotlights)) setChosen(true);
      setMarks(document.querySelectorAll(MARKS).length);
      const next = spotlights.map((s) => boxOf(placeOf(s.place)));
      setPlaces((prev) => (sameBoxes(prev, next) ? prev : next));
      setWindow((prev) => (prev.width === window.innerWidth && prev.height === window.innerHeight ? prev : { width: window.innerWidth, height: window.innerHeight }));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [spotlights]);

  // The texts' sizes, once drawn: the layout keeps them clear of each other.
  useLayoutEffect(() => {
    const next = spotlights.map((_, k) => ({ width: bubbles.current[k]?.offsetWidth ?? 220, height: bubbles.current[k]?.offsetHeight ?? 60 }));
    setSizes((prev) => (prev.length === next.length && prev.every((s, k) => s.width === next[k].width && s.height === next[k].height) ? prev : next));
  }, [spotlights, places, local]);

  const happened = new Set<Moment>([
    ...(grabbed || placed ? (['grabbed'] as const) : []),
    ...(placed ? (['placed'] as const) : []),
    ...(chosen ? (['chosen'] as const) : []),
    ...(checked ? (['checked'] as const) : []),
    ...(done ? (['done'] as const) : []),
  ]);
  // A spotlight that comes up with what the learner did brings its place into view, such as the
  // next station below the one just checked.
  const comingUp = spotlights
    .filter((s, k) => (s.from || s.marks) && !hidden.includes(k) && lit(s, happened, marks))
    .map((s) => s.place)
    .join();
  useEffect(() => {
    for (const place of comingUp ? comingUp.split(',') : []) document.querySelector(PLACES[place as keyof typeof PLACES])?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [comingUp]);
  const laid = layOutSpotlights(
    places.map((p, k) => (hidden.includes(k) || !lit(spotlights[k], happened, marks) ? null : p)),
    sizes,
    window_,
  );
  if (!laid.some(Boolean)) return null;
  return (
    <div className="learn-spotlights" aria-live="polite">
      <svg width={window_.width} height={window_.height} aria-hidden="true">
        <defs>
          <marker id="learn-spot-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" />
          </marker>
        </defs>
        {laid.map(
          (l, k) =>
            l && (
              <g key={k} onClick={() => onHide(k)}>
                <title>{t('spot.hide')}</title>
                <rect x={l.frame.x} y={l.frame.y} width={l.frame.width} height={l.frame.height} rx="8" />
                <line x1={l.from.x} y1={l.from.y} x2={l.to.x} y2={l.to.y} markerEnd="url(#learn-spot-head)" />
              </g>
            ),
        )}
      </svg>
      {spotlights.map((spotlight, k) => (
        <div
          key={k}
          ref={(el) => {
            bubbles.current[k] = el;
          }}
          className="learn-spot-text"
          style={laid[k] ? { left: laid[k]!.bubble.x, top: laid[k]!.bubble.y } : { visibility: 'hidden', left: 0, top: 0 }}
          role="button"
          tabIndex={laid[k] ? 0 : -1}
          title={t('spot.hide')}
          onClick={() => onHide(k)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onHide(k);
            }
          }}
        >
          {local(spotlight.text)}
        </div>
      ))}
    </div>
  );
}
