import { isDone, type Slot, type StationState } from '../worksheet/state';

/** What a station is worth in an exam. */
export const STATION_POINTS = 2;

/**
 * The points a station earns: all of them when it was right the first time, one when right after
 * wrong tries, none while not right or once its solution was seen. A result right from the
 * learner's own earlier one (Folgefehler) counts as right.
 */
export function stationPoints(state: StationState | undefined): number {
  if (!state?.solved || state.solutionShown) return 0;
  return state.tries === 0 ? STATION_POINTS : 1;
}

/** The stations that earn points: those shown, but not one's own intermediate result (A11), which is a help. */
export const scored = (slots: Slot[]) => slots.filter((slot) => slot.station && slot.station.kind !== 'A11');

/** A part's points: earned and possible, and each station's, with its number and title. */
export interface PartPoints {
  letter: string;
  earned: number;
  max: number;
  /** Stations done: right, or their solution seen. */
  done: number;
  rows: { number: number; title: string; points: number }[];
}

export function partPoints(letter: string, slots: Slot[], states: Record<string, StationState> | undefined, title: (slot: Slot) => string): PartPoints {
  const rows = scored(slots).map((slot) => ({ number: slot.number, title: title(slot), points: stationPoints(states?.[slot.id]) }));
  return {
    letter,
    earned: rows.reduce((sum, row) => sum + row.points, 0),
    max: rows.length * STATION_POINTS,
    done: scored(slots).filter((slot) => isDone(states?.[slot.id])).length,
    rows,
  };
}

type Translate = (key: 'exam.protocol.part' | 'exam.protocol.row' | 'exam.protocol.total', values?: Record<string, string>) => string;

/** The exam's Protokoll as plain text, for a teacher: the title, each part's points and stations', the total. */
export function examProtocolText(title: string, parts: PartPoints[], t: Translate): string {
  const total = parts.reduce((sum, part) => sum + part.earned, 0);
  const max = parts.reduce((sum, part) => sum + part.max, 0);
  return [
    title,
    ...parts.flatMap((part) => [
      t('exam.protocol.part', { letter: part.letter, earned: String(part.earned), max: String(part.max) }),
      ...part.rows.map((row) =>
        t('exam.protocol.row', { number: String(row.number), title: row.title.replace(/\$/g, ''), points: String(row.points), max: String(STATION_POINTS) }),
      ),
    ]),
    t('exam.protocol.total', { earned: String(total), max: String(max) }),
  ].join('\n');
}
