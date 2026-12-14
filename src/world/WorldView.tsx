import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import type { Box, Point } from './geometry';

/** What the map can ask of its view. */
export interface ViewHandle {
  /** Brings `p` to the middle of the view (at `zoom`, else the zoom it has), gliding unless the learner asked for less motion. */
  centre(p: Point, zoom?: number, offset?: Point): void;
  /** Glides `p` into view if it is near the edge or out of it. */
  reveal(p: Point): void;
  zoomBy(factor: number): void;
}

export const ZOOM_MAX = 2.2;
/** How far past the world's edge the middle of the view may go, as a share of the view's width and height. */
const OVERSHOOT = { x: 0.35, y: 0.2 };
/** How many pixels a press may move and still be a click, not a drag. */
const SLOP = 5;

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A view onto a world bigger than the screen: dragged with a finger or the mouse, zoomed with two
 * fingers or the wheel, moved with the arrow keys and + and − when it has the focus. The world
 * (`children`, in world units, `box` around it) is drawn on one layer moved and scaled as a whole,
 * so a move costs no render. Over it, `marks` (also in world units) get `--z`, the zoom,
 * `--inverse`, one over it, and `--mark`, for what should keep about its size on the screen: set
 * there only, so a zoom restyles them and not every shape of the world beneath.
 */
export function WorldView({
  box,
  start,
  label,
  inset = 0,
  children,
  marks,
  ref,
}: {
  box: Box;
  start: Point;
  label: string;
  /** How much of the view's right is covered (by a panel): what is centred is centred in the rest. */
  inset?: number;
  children: ReactNode;
  marks?: ReactNode;
  ref?: Ref<ViewHandle>;
}) {
  const covered = useRef(inset);
  covered.current = inset;
  const frame = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const marksLayer = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, z: 1, width: 1, height: 1 });
  const glide = useRef(0);

  const zoomMin = () => {
    const { width, height } = view.current;
    return Math.max(0.15, Math.min(1, Math.min(width / box.width, height / box.height)));
  };
  /**
   * Keeps the world in view: the middle of the view may go past the world's edge by a share of
   * the view (OVERSHOOT), into the open sea around it, so even a world smaller than the view can
   * be moved about.
   */
  const clamp = () => {
    const v = view.current;
    v.z = Math.max(zoomMin(), Math.min(ZOOM_MAX, v.z));
    const fit = (screen: number, from: number, size: number, t: number, over: number) =>
      Math.max(screen / 2 - (from + size) * v.z - screen * over, Math.min(screen / 2 - from * v.z + screen * over, t));
    v.x = fit(v.width, box.x, box.width, v.x, OVERSHOOT.x);
    v.y = fit(v.height, box.y, box.height, v.y, OVERSHOOT.y);
  };
  // While the view moves, the map's animations rest (`learn-is-moving`): each would draw it again.
  const moving = useRef(false);
  const rest = useRef(0);
  const stir = () => {
    if (!moving.current) {
      moving.current = true;
      frame.current?.classList.add('learn-is-moving');
    }
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => {
      moving.current = false;
      frame.current?.classList.remove('learn-is-moving');
    }, 250);
  };
  const shown = useRef({ z: NaN });
  const apply = () => {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    clamp();
    const { x, y, z } = view.current;
    const element = layer.current;
    if (!element) return;
    stir();
    element.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    const marks = marksLayer.current;
    if (marks && shown.current.z !== z) {
      shown.current.z = z;
      marks.style.setProperty('--z', String(z));
      marks.style.setProperty('--inverse', String(1 / z));
      // Places keep about their size on the screen: a little smaller zoomed out, a little bigger zoomed in.
      marks.style.setProperty('--mark', String(Math.max(0.72, Math.min(1.3, z ** 0.35)) / z));
    }
  };
  /** Applies the view at the next frame, once however many wheel or pointer events came before it. */
  const pending = useRef(0);
  const schedule = () => {
    if (!pending.current) pending.current = requestAnimationFrame(apply);
  };
  const target = (p: Point, z: number, offset: Point = { x: 0, y: 0 }) => {
    const { width, height } = view.current;
    const free = width - covered.current > 320 ? width - covered.current : width;
    return { x: free / 2 + offset.x - p.x * z, y: height / 2 + offset.y - p.y * z, z };
  };
  const moveTo = (to: { x: number; y: number; z: number }) => {
    cancelAnimationFrame(glide.current);
    const v = view.current;
    if (reduced()) {
      Object.assign(v, to);
      return apply();
    }
    const from = { x: v.x, y: v.y, z: v.z };
    const begun = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - begun) / 450);
      const e = 1 - (1 - t) ** 3;
      v.x = from.x + (to.x - from.x) * e;
      v.y = from.y + (to.y - from.y) * e;
      v.z = from.z + (to.z - from.z) * e;
      apply();
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };
  const zoomAbout = (factor: number, sx: number, sy: number) => {
    cancelAnimationFrame(glide.current);
    const v = view.current;
    const z = Math.max(zoomMin(), Math.min(ZOOM_MAX, v.z * factor));
    v.x = sx - ((sx - v.x) * z) / v.z;
    v.y = sy - ((sy - v.y) * z) / v.z;
    v.z = z;
    schedule();
  };

  const reveal = (p: Point) => {
    const { x, y, z, width, height } = view.current;
    const [sx, sy] = [p.x * z + x, p.y * z + y];
    const margin = Math.min(120, width / 4, height / 4);
    if (sx < margin || sy < margin || sx > width - margin || sy > height - margin) moveTo(target(p, z));
  };

  useImperativeHandle(ref, () => ({
    centre: (p, zoom, offset) => moveTo(target(p, zoom ?? view.current.z, offset)),
    reveal,
    zoomBy: (factor) => zoomAbout(factor, view.current.width / 2, view.current.height / 2),
  }));

  // The view's size, followed; at first the start in the middle.
  useLayoutEffect(() => {
    const element = frame.current!;
    const measure = () => {
      view.current.width = element.clientWidth || 1;
      view.current.height = element.clientHeight || 1;
    };
    measure();
    // A small screen starts further out, to show more than one topic.
    Object.assign(view.current, target(start, Math.max(0.7, Math.min(1, view.current.width / 1000))));
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      measure();
      apply();
    });
    observer.observe(element);
    return () => observer.disconnect();
    // The start only counts at first; later the map moves the view itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box]);

  // Nothing left waiting once the view is gone.
  useEffect(
    () => () => {
      clearTimeout(rest.current);
      cancelAnimationFrame(pending.current);
    },
    [],
  );

  // The wheel zooms about the pointer; it must be able to stop the page from scrolling.
  useEffect(() => {
    const element = frame.current!;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const lines = event.deltaMode === 1 ? 16 : 1;
      zoomAbout(Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  });

  // Dragging and pinching: the pointers down, where each began, and whether this press became a drag.
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const pressed = useRef<Point | null>(null);
  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      dragged.current = false;
      pressed.current = { x: event.clientX, y: event.clientY };
    }
    cancelAnimationFrame(glide.current);
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const was = pointers.current.get(event.pointerId);
    if (!was) return;
    const now = { x: event.clientX, y: event.clientY };
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    if (!dragged.current && pressed.current && Math.hypot(now.x - pressed.current.x, now.y - pressed.current.y) < SLOP) return;
    if (!dragged.current) {
      dragged.current = true;
      frame.current?.setPointerCapture(event.pointerId);
      frame.current?.classList.add('learn-is-dragging');
    }
    if (others.length === 1) {
      const [, other] = others[0];
      const rect = frame.current!.getBoundingClientRect();
      const before = Math.hypot(was.x - other.x, was.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      const v = view.current;
      v.x += (now.x - was.x) / 2;
      v.y += (now.y - was.y) / 2;
      if (before > 0) zoomAbout(after / before, (now.x + other.x) / 2 - rect.left, (now.y + other.y) / 2 - rect.top);
      else schedule();
    } else if (others.length === 0) {
      view.current.x += now.x - was.x;
      view.current.y += now.y - was.y;
      schedule();
    }
    pointers.current.set(event.pointerId, now);
  };
  const onPointerUp = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) frame.current?.classList.remove('learn-is-dragging');
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== frame.current) return;
    const step = 80;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[event.key]) {
      const v = view.current;
      moveTo({ x: v.x + moves[event.key][0], y: v.y + moves[event.key][1], z: v.z });
    } else if (event.key === '+' || event.key === '=') zoomAbout(1.25, view.current.width / 2, view.current.height / 2);
    else if (event.key === '-') zoomAbout(0.8, view.current.width / 2, view.current.height / 2);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={frame}
      className="learn-world-view"
      tabIndex={0}
      role="group"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      // A press that became a drag is no click on what it began on.
      onClickCapture={(event) => {
        if (dragged.current) {
          event.stopPropagation();
          event.preventDefault();
          dragged.current = false;
        }
      }}
      onFocus={(event) => {
        const place = (event.target as HTMLElement).closest<HTMLElement>('[data-x]');
        if (place) reveal({ x: Number(place.dataset.x), y: Number(place.dataset.y) });
      }}
    >
      <div ref={layer} className="learn-world-layer">
        {children}
        <div ref={marksLayer} className="learn-world-marks">
          {marks}
        </div>
      </div>
    </div>
  );
}
