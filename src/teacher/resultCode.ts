import { LEVELS, type Level } from '../settings';
import type { ProtocolRow } from '../worksheet/protocol';

/**
 * A result code (`QL1.<payload>.<check>`): what a learner did on a task, in a line they copy with
 * the Protokoll and a teacher pastes into `#/teacher/results`. The payload is the task (as its
 * link gives it, with the fingerprint of the sheet), an optional name, the mode worked in (teacher, debug), the working time and each
 * station's status, tries and hints, or in an exam each station's points. The check is a hash of
 * the payload: it shows a code edited by hand, not one made by someone who reads this file.
 * Nothing leaves the browser: the code goes where the learner pastes it.
 */

/** The task a result is for. */
export interface ResultTask {
  kind: 'lesson' | 'exam';
  subject: string;
  id: string;
  seed: string;
  /** The variant drawn, a lesson's. */
  given?: string;
  /** The families of a "Gemischte Übung". */
  from?: string[];
  level: Level;
  /** The sheet's `fingerprint` (an exam's: its parts', joined): a task changed since shows as such. */
  fingerprint?: string;
}

/**
 * The mode the learner worked in, where it was not the plain one: teacher mode (solving a station
 * or a sheet) or the test tools (debug mode, which includes it).
 */
export type ResultMode = 'teacher' | 'debug';

/** A station's line in a lesson's result. */
export type StationResult = Pick<ProtocolRow, 'status' | 'tries' | 'hints' | 'warnings'>;

export interface Result {
  task: ResultTask;
  /** The name the learner gave, if any. */
  name?: string;
  /** The mode it was worked in; none: as a learner. */
  mode?: ResultMode;
  /** Working time, whole seconds; an exam has none. */
  seconds?: number;
  /** A lesson: each station shown, in order. */
  stations?: StationResult[];
  /** An exam: each part's points, station by station. */
  parts?: { letter: string; points: number[] }[];
}

const PREFIX = 'QL1';
/** Salts the check, so a hash of the payload alone does not pass. */
const SALT = 'quantus-learning/result/1';

/** The mode of a result from the settings' switches; undefined: as a learner. */
export const resultMode = (teacher: boolean, debug: boolean): ResultMode | undefined => (debug ? 'debug' : teacher ? 'teacher' : undefined);

const MODE: Record<ResultMode | '', string> = { '': '', teacher: 't', debug: 'd' };
const MODE_OF: Record<string, ResultMode> = { t: 'teacher', d: 'debug' };

const STATUS: Record<ProtocolRow['status'], string> = { open: 'o', started: 'b', optional: 'p', locked: 'l', solved: 's', shown: 'v', skipped: 'k' };
const STATUS_OF = Object.fromEntries(Object.entries(STATUS).map(([status, letter]) => [letter, status])) as Record<string, ProtocolRow['status']>;

/** FNV-1a, 32 bits, over the UTF-16 code units: short, and enough to notice an edit. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let k = 0; k < text.length; k++) {
    hash ^= text.charCodeAt(k);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
const checkOf = (payload: string) => fnv1a(SALT + payload).toString(36);

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (code: string) => {
  const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
};

/** The result as a code to paste. */
export function encodeResult(result: Result): string {
  const { task } = result;
  const body = task.kind === 'lesson'
    ? (result.stations ?? []).map((s) => `${STATUS[s.status]}${s.tries}.${s.hints}.${s.warnings}`).join(',')
    : (result.parts ?? []).map((p) => `${p.letter}:${p.points.join('')}`).join(',');
  const fields = [1, task.kind === 'lesson' ? 'l' : 'e', task.subject, task.id, task.seed, task.given ?? '', (task.from ?? []).join(','), task.level, task.fingerprint ?? '', result.name?.trim() ?? '', Math.round(result.seconds ?? -1), body, MODE[result.mode ?? '']];
  const payload = toBase64Url(JSON.stringify(fields));
  return `${PREFIX}.${payload}.${checkOf(payload)}`;
}

/** A code found, decoded: `intact` is false where the check does not match the payload. */
export interface Found {
  code: string;
  result: Result;
  intact: boolean;
}

/** Reads a code; null where it is no result code of this version at all. */
export function decodeResult(code: string): Found | null {
  const match = /^QL1\.([A-Za-z0-9_-]+)\.([0-9a-z]+)$/.exec(code.trim());
  if (!match) return null;
  const [, payload, check] = match;
  try {
    const fields = JSON.parse(fromBase64Url(payload)) as unknown[];
    if (!Array.isArray(fields) || fields[0] !== 1 || (fields.length !== 12 && fields.length !== 13)) return null;
    // Codes made before the mode was added have 12 fields: worked as a learner.
    const [, kind, subject, id, seed, given, from, level, fingerprint, name, seconds, body, mode = ''] = fields as [number, string, string, string, string, string, string, number, string, string, number, string, string?];
    if ((kind !== 'l' && kind !== 'e') || !LEVELS.includes(level as Level) || typeof body !== 'string') return null;
    const task: ResultTask = { kind: kind === 'l' ? 'lesson' : 'exam', subject: String(subject), id: String(id), seed: String(seed), level: level as Level };
    if (given) task.given = String(given);
    if (from) task.from = String(from).split(',');
    if (fingerprint) task.fingerprint = String(fingerprint);
    const result: Result = { task };
    if (name) result.name = String(name);
    if (mode) {
      if (!MODE_OF[String(mode)]) return null;
      result.mode = MODE_OF[String(mode)];
    }
    if (typeof seconds === 'number' && seconds >= 0) result.seconds = seconds;
    const items = body ? body.split(',') : [];
    if (task.kind === 'lesson') {
      result.stations = items.map((item) => {
        const parsed = /^([a-z])(\d+)\.(\d+)\.(\d+)$/.exec(item);
        if (!parsed || !STATUS_OF[parsed[1]]) throw new Error(`station ${item}`);
        return { status: STATUS_OF[parsed[1]], tries: Number(parsed[2]), hints: Number(parsed[3]), warnings: Number(parsed[4]) };
      });
    } else {
      result.parts = items.map((item) => {
        const parsed = /^([a-z]+):(\d*)$/.exec(item);
        if (!parsed) throw new Error(`part ${item}`);
        return { letter: parsed[1], points: [...parsed[2]].map(Number) };
      });
    }
    return { code: match[0], result, intact: checkOf(payload) === check };
  } catch {
    return null;
  }
}

/** Every result code in `text` (a mail, a chat, a list), in order, each once. */
export function findResults(text: string): Found[] {
  const codes = [...new Set(text.match(/QL1\.[A-Za-z0-9_-]+\.[0-9a-z]+/g) ?? [])];
  return codes.flatMap((code) => decodeResult(code) ?? []);
}
