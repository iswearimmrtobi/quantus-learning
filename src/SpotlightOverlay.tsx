import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { layOutSpotlights, placeOf, type Box, type Spotlight } from './spotlights';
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
 * changes (measured each frame), lets every click through but its own "hide" button.
 */
export function SpotlightOverlay({ spotlights, onHide }: { spotlights: Spotlight[]; onHide(): void }) {
  const t = useLearnT();
  const local = useLocalized();
  const [places, setPlaces] = useState<(Box | null)[]>([]);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [window_, setWindow] = useState({ width: window.innerWidth, height: window.innerHeight });
  const bubbles = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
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

  const laid = layOutSpotlights(places, sizes, window_);
  if (!laid.some(Boolean)) return null;
  const first = laid.findIndex(Boolean);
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
              <g key={k}>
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
        >
          {local(spotlight.text)}
          {k === first && (
            <button type="button" className="learn-spot-hide" onClick={onHide} aria-label={t('spot.hide')} title={t('spot.hide')}>
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
