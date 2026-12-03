import type { Localized } from './texts';

/**
 * The places of the page a spotlight can point at, each as the selector that finds it. Kept in one
 * place so a button that moves is put right here, and the Quantus editor needs no marks of its own.
 * `.learn-station.expanded` is the station being worked on.
 */
export const PLACES = {
  task: '.learn-taskcard',
  figure: '.learn-circuit svg.schematic-canvas',
  frameLabel: '.learn-circuit .frame-label',
  tools: '.learn-figure-tools',
  'tool-current': '.learn-tool-current',
  'tool-voltage': '.learn-tool-voltage',
  'tool-junction': '.learn-tool-junction',
  'tool-loop': '.learn-tool-loop',
  'tool-erase': '.learn-tool-erase',
  zoom: '.learn-circuit .zoom-controls',
  try: '.learn-try',
  question: '.learn-station.expanded .learn-question',
  input: '.learn-station.expanded form.learn-row > :first-child',
  check: '.learn-station.expanded form.learn-row > button[type=submit]',
  tips: '.learn-station.expanded .learn-help > button:nth-of-type(1)',
  solution: '.learn-station.expanded .learn-help > button:nth-of-type(2)',
  clip: '.learn-station.expanded .learn-help > button:nth-of-type(3)',
  slider: '.learn-station.expanded .learn-slider',
  chips: '.learn-station.expanded .learn-options.chips',
  newTask: '.learn-controls .learn-primary',
  given: '.learn-given',
  palette: '.learn-figure-host .schematic-palette',
  canvas: '.learn-figure-host svg.schematic-canvas',
  next: '.learn-station.closed.next',
} as const;

export type Place = keyof typeof PLACES;

/**
 * What the learner did on the station open: took a part from the editor's palette, placed one in
 * its drawing, chose a tool above the figure that one of its spotlights points at, pressed
 * "Prüfen", got it right (or saw the solution).
 */
export type Moment = 'grabbed' | 'placed' | 'chosen' | 'checked' | 'done';

/** A part taken from the palette of the editor that takes the figure's place, and one in its drawing. */
export const GRAB = '.learn-figure-host .schematic-palette .palette-item';
export const PLACED = '.learn-figure-host svg.schematic-canvas .part';

/** The learner's marks on the figure: arrows, junctions, loops. */
export const MARKS = '.learn-circuit .learn-marks > *';

/** Whether a tool above the figure that a spotlight points at is the one chosen. */
export const toolChosen = (spotlights: Spotlight[], root: Document = document) =>
  spotlights.some((s) => s.place.startsWith('tool-') && !!root.querySelector(`${PLACES[s.place]}.chosen`));

/** A part of the page to point at while a station is open, and what to say about it. */
export interface Spotlight {
  place: Place;
  text: Localized;
  /** Shown only once this happened. */
  from?: Moment;
  /** Put away by itself once this happened. */
  until?: Moment;
  /** Shown only once the figure has this many of the learner's marks, such as one arrow per branch. */
  marks?: number;
}

/**
 * Whether a spotlight is up after what happened and with `marks` of the learner's on the figure: it
 * waits for its `from` and its number of marks and goes with its `until`; once the answer is
 * checked, only the ones that wait for the check or for it being right stay.
 */
export function lit(spotlight: Spotlight, happened: ReadonlySet<Moment>, marks = 0): boolean {
  if (spotlight.from && !happened.has(spotlight.from)) return false;
  if (spotlight.marks && marks < spotlight.marks) return false;
  if (spotlight.until && happened.has(spotlight.until)) return false;
  if (happened.has('checked') && spotlight.from !== 'checked' && spotlight.from !== 'done') return false;
  return true;
}

/**
 * The element of a place, if the page shows it now: of some size, and seen at its centre, not
 * scrolled out of a row or the window, nor covered.
 */
export function placeOf(place: Place, root: Document = document): Element | null {
  const element = root.querySelector(PLACES[place]);
  if (!element) return null;
  const box = element.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  const seen = root.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  return seen && (element === seen || element.contains(seen)) ? element : null;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

/** Where a spotlight's text goes, and its arrow from the text to the frame around the place. */
export interface Laid {
  frame: Box;
  bubble: Box;
  from: Point;
  to: Point;
}

/** Room around a place inside its frame, and between a frame and its text. */
export const PADDING = 6;
const GAP = 34;
const MARGIN = 8;

const grown = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, width: b.width + 2 * by, height: b.height + 2 * by });
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const centre = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Where the line from the centre of `b` towards `p` leaves `b`. */
function edgeTowards(b: Box, p: Point): Point {
  const c = centre(b);
  const [dx, dy] = [p.x - c.x, p.y - c.y];
  if (!dx && !dy) return c;
  const t = Math.min(dx ? b.width / 2 / Math.abs(dx) : Infinity, dy ? b.height / 2 / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

/**
 * The frames around the places shown (`null`: not on the page now) and a place for each text of
 * size `sizes[k]`: beside its frame, on the side towards the middle of the window, the other side,
 * below or above, the first where it stays in the window and covers no frame and no text placed
 * before; else below, kept in the window.
 */
export function layOutSpotlights(places: (Box | null)[], sizes: { width: number; height: number }[], window: { width: number; height: number }): (Laid | null)[] {
  const frames = places.map((p) => p && grown(p, PADDING));
  const taken: Box[] = frames.filter((f): f is Box => !!f).map((f) => grown(f, 4));
  const inside = (b: Box) => b.x >= MARGIN && b.y >= MARGIN && b.x + b.width <= window.width - MARGIN && b.y + b.height <= window.height - MARGIN;
  const clamp = (b: Box): Box => ({
    ...b,
    x: Math.min(Math.max(b.x, MARGIN), Math.max(MARGIN, window.width - MARGIN - b.width)),
    y: Math.min(Math.max(b.y, MARGIN), Math.max(MARGIN, window.height - MARGIN - b.height)),
  });
  return frames.map((frame, k) => {
    if (!frame) return null;
    const { width, height } = sizes[k] ?? { width: 220, height: 60 };
    const c = centre(frame);
    const right = { x: frame.x + frame.width + GAP, y: c.y - height / 2, width, height };
    const left = { x: frame.x - GAP - width, y: c.y - height / 2, width, height };
    // Towards the middle of the window first: away from the controls beside a place at its edge.
    const candidates: Box[] = [
      ...(c.x > window.width / 2 ? [left, right] : [right, left]),
      { x: c.x - width / 2, y: frame.y + frame.height + GAP, width, height },
      { x: c.x - width / 2, y: frame.y - GAP - height, width, height },
    ];
    const bubble = candidates.find((b) => inside(b) && !taken.some((t) => overlap(t, b))) ?? clamp(candidates[2]);
    taken.push(grown(bubble, 4));
    const to = edgeTowards(frame, centre(bubble));
    return { frame, bubble, from: edgeTowards(bubble, centre(frame)), to };
  });
}
