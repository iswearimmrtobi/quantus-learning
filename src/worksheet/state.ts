import { offeredOn, type Device } from '../device';
import { drawStation, DRAW_ID } from './draw';
import { circuitOf } from '../figures/circuit/figure';
import { kindOf } from '../kinds/index';
import { levelAids, type Aids, type Level } from '../settings';
import type { Answer, Station, Verdict, Worksheet } from './model';

/** Where the learner is with a station. */
export interface StationState {
  /** Wrong tries: any wrong answer, not one Quantus could not read. */
  tries: number;
  /** Hints opened, 0 to 3. */
  hints: number;
  /** The last answer checked, and what the check said. */
  answer: Answer | null;
  verdict: Verdict | null;
  solved: boolean;
  solutionShown: boolean;
  /** The warnings the right answer carried; none if not there (saved before warnings). */
  warnings?: number;
  /**
   * A circuit drawn or built (A27, A15) but not checked yet: kept with the sheet, so it is there
   * again when the learner comes back, as from another part of an exam.
   */
  draft?: Answer;
}

export const FRESH: StationState = { tries: 0, hints: 0, answer: null, verdict: null, solved: false, solutionShown: false };

/**
 * A station's place on the worksheet for this device: its number and what is shown there, the
 * station itself, what replaces it, or nothing (skipped, "Nur auf größerem Bildschirm").
 * `id` is the station's as written, so locks and the state refer to it either way.
 */
export interface Slot {
  id: string;
  number: number;
  station: Station | null;
}

export interface Layout {
  parts: (Pick<Worksheet['parts'][number], 'title' | 'task'> & { slots: Slot[] })[];
  further: Slot[];
}

const shownOn = (station: Station, device: Device): Station | null =>
  offeredOn(station.devices, device) ? station : station.instead && offeredOn(station.instead.devices, device) ? station.instead : null;

/** How the worksheet is set: the level, and the aids the editor draws (the level's unless set by hand). */
export interface View {
  level: Level;
  aids: Aids;
}

/**
 * A station as the level and the aids leave it, or null when nothing is left to ask: a kind comes
 * from its first level on (Gesucht from 2, drawing the circuit from 3), a station only on the
 * levels it names, and its kind says what the level and the aids change (src/kinds). Where the
 * learner draws the circuit, every other station waits for it. On the exam level nothing is locked.
 */
export function forLevel(written: Station, view: View | undefined, drawing = (view?.level ?? 0) >= 3): Station | null {
  if (!view) return written;
  const { level } = view;
  const kind = kindOf(written.check.type);
  if (kind.fromLevel && level < kind.fromLevel) return null;
  if (written.levels && !written.levels.includes(level)) return null;
  const station = level === 4 ? unlocked(written) : drawing && written.kind !== 'A27' ? afterDrawing(written) : written;
  return kind.forLevel ? kind.forLevel(station, station.check, { view, drawing }) : station;
}

const afterDrawing = (station: Station): Station => ({ ...station, after: [...(station.after ?? []), DRAW_ID] });

const unlocked = (station: Station): Station => ({ ...station, after: undefined, instead: station.instead && unlocked(station.instead) });

/** Hints and the solution are offered on every level but the exam. */
export const helpOffered = (view: View | undefined) => view?.level !== 4;

/** The view of a level with its own aids. */
export const viewOf = (level: Level, custom?: Aids | null): View => ({ level, aids: custom ?? levelAids(level) });

/**
 * The stations as they are shown on `device` in `view`, numbered through from 1, Weiterdenken
 * last. A station the level or the aids make needless is left out, not skipped.
 */
export function layOut(worksheet: Worksheet, device: Device, view?: View): Layout {
  // From level 3 the learner draws the circuit first; where the editor is not offered, the figure
  // is there as on level 2, with its model choices (A1).
  const draw = view && view.level >= 3 && circuitOf(worksheet) ? drawStation(worksheet) : null;
  const drawing = !!draw && offeredOn(draw.devices, device);
  if (draw) worksheet = { ...worksheet, parts: worksheet.parts.map((part, k) => (k === 0 ? { ...part, stations: [draw, ...part.stations] } : part)) };
  let number = 0;
  const slots = (stations: Station[]): Slot[] =>
    stations.flatMap((written) => {
      const station = forLevel(written, view, drawing);
      return station ? [{ id: station.id, number: ++number, station: shownOn(station, device) }] : [];
    });
  return {
    parts: worksheet.parts.map((part) => ({ title: part.title, task: part.task, slots: slots(part.stations) })),
    further: slots(worksheet.further),
  };
}

export const slotsOf = (layout: Layout): Slot[] => [...layout.parts.flatMap((part) => part.slots), ...layout.further];

/** Optional: A11, the learner's own intermediate result. It counts for nothing and is never the station to work on. */
export const optional = (station: Station | null) => !!station && !!kindOf(station.check.type).optional;

/** The stations that count: shown, and not optional. */
export const counted = (slots: Slot[]): Slot[] => slots.filter((slot) => slot.station && !optional(slot.station));

/** Done enough for what builds on it: solved, or its solution seen. */
export const isDone = (state: StationState | undefined) => !!state && (state.solved || state.solutionShown);

export type Status = 'open' | 'locked' | 'solved' | 'shown' | 'skipped';

/**
 * The numbers of the stations `slot` waits for. A skipped station never holds anything up: the
 * worksheet is never blocked by the device.
 */
export function waitingFor(slot: Slot, slots: Slot[], states: Record<string, StationState>): number[] {
  const after = slot.station?.after ?? [];
  return slots.filter((other) => after.includes(other.id) && other.station && !isDone(states[other.id])).map((other) => other.number);
}

export function statusOf(slot: Slot, slots: Slot[], states: Record<string, StationState>): Status {
  if (!slot.station) return 'skipped';
  const state = states[slot.id];
  if (state?.solved) return 'solved';
  if (state?.solutionShown) return 'shown';
  return waitingFor(slot, slots, states).length ? 'locked' : 'open';
}

/** The solution is offered after three hints or three wrong tries. */
export const solutionOffered = (state: StationState) => state.hints >= 3 || state.tries >= 3;

/** The state after `answer` was checked. */
/** `state` with `answer` checked as `verdict`; a draft goes, the answer checked stands in its place. */
export function checked(state: StationState, answer: Answer, verdict: Verdict): StationState {
  // What could not be read, or not yet be checked, is no try.
  const wrong = verdict.kind !== 'right' && verdict.kind !== 'unreadable' && verdict.kind !== 'waiting';
  const right = verdict.kind === 'right' && !state.solved;
  // The answer checked is the one kept now.
  const { draft: _draft, ...rest } = state;
  return {
    ...rest,
    answer,
    verdict,
    tries: state.tries + (wrong ? 1 : 0),
    solved: state.solved || verdict.kind === 'right',
    ...(right && verdict.warnings?.length ? { warnings: verdict.warnings.length } : {}),
  };
}

/** The first station to work on: open, not done, and not optional. */
export function current(slots: Slot[], states: Record<string, StationState>): Slot | undefined {
  return slots.find((slot) => !optional(slot.station) && statusOf(slot, slots, states) === 'open');
}

/** The circuits drawn or built, kept as a draft until checked; other answers stay with their card. */
export const keepsDraft = (check: Station['check']) => !!kindOf(check.type).keepsDraft;
