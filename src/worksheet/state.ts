import { offeredOn, type Device } from '../device';
import type { Aids } from '../settings';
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
  parts: { title: Worksheet['parts'][number]['title']; slots: Slot[] }[];
  further: Slot[];
}

const shownOn = (station: Station, device: Device): Station | null =>
  offeredOn(station.devices, device) ? station : station.instead && offeredOn(station.instead.devices, device) ? station.instead : null;

/**
 * A station as the aids leave it: what the editor draws by itself is not asked for. Drawing arrows
 * (A2) asks only for the kind of arrow the editor does not draw; marking junctions (A3) and drawing
 * loops (A4) go when the editor draws them. Null when nothing is left to ask.
 */
export function withAids(station: Station, aids: Aids | undefined): Station | null {
  const check = station.check;
  if (!aids) return station;
  switch (check.type) {
    case 'arrows': {
      const currents = check.currents && !aids.currentArrows;
      const voltages = check.voltages && !aids.voltageArrows;
      return currents || voltages ? { ...station, check: { ...check, currents, voltages } } : null;
    }
    case 'junctions':
      return aids.junctions ? null : station;
    case 'loops':
      return aids.loops ? null : station;
    default:
      return station;
  }
}

/**
 * The stations as they are shown on `device` with `aids`, numbered through from 1, Weiterdenken
 * last. A station the aids make needless is left out, not skipped.
 */
export function layOut(worksheet: Worksheet, device: Device, aids?: Aids): Layout {
  let number = 0;
  const slots = (stations: Station[]): Slot[] =>
    stations.flatMap((written) => {
      const station = withAids(written, aids);
      return station ? [{ id: station.id, number: ++number, station: shownOn(station, device) }] : [];
    });
  return {
    parts: worksheet.parts.map((part) => ({ title: part.title, slots: slots(part.stations) })),
    further: slots(worksheet.further),
  };
}

export const slotsOf = (layout: Layout): Slot[] => [...layout.parts.flatMap((part) => part.slots), ...layout.further];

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
export function checked(state: StationState, answer: Answer, verdict: Verdict): StationState {
  // What could not be read, or not yet be checked, is no try.
  const wrong = verdict.kind !== 'right' && verdict.kind !== 'unreadable' && verdict.kind !== 'waiting';
  return { ...state, answer, verdict, tries: state.tries + (wrong ? 1 : 0), solved: state.solved || verdict.kind === 'right' };
}

/** The first station to work on: open and not done. */
export function current(slots: Slot[], states: Record<string, StationState>): Slot | undefined {
  return slots.find((slot) => statusOf(slot, slots, states) === 'open');
}
