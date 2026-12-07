import type { Status } from './state';

/** A station's line in the Protokoll. */
export interface ProtocolRow {
  number: number;
  title: string;
  /** As the badge says, `started` for an open station with tries or hints, `optional` for an optional one not worked on. */
  status: Status | 'started' | 'optional';
  tries: number;
  hints: number;
  /** Warnings on the right answer. */
  warnings: number;
}

export interface Protocol {
  title: string;
  seconds: number;
  /** Results checked, and how many of them were right. */
  checked: number;
  right: number;
  rows: ProtocolRow[];
}

/** Minutes and seconds, `m:ss`. */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** A row's status, with "begonnen" for an open station that was worked on, "optional" for an optional one not yet. */
export const rowStatus = (status: Status, tries: number, hints: number, optional = false): ProtocolRow['status'] =>
  status === 'open' && (tries > 0 || hints > 0) ? 'started' : optional && (status === 'open' || status === 'locked') ? 'optional' : status;

type Translate = (key: 'protocol.time' | 'protocol.checked' | 'protocol.row' | `protocol.status.${ProtocolRow['status']}`, values?: Record<string, string>) => string;

/** The Protokoll as plain text, for a teacher: the sheet, the time, the checks, a line per station. */
export function protocolText(protocol: Protocol, t: Translate): string {
  return [
    protocol.title,
    t('protocol.time', { time: clock(protocol.seconds) }),
    t('protocol.checked', { checked: String(protocol.checked), right: String(protocol.right) }),
    ...protocol.rows.map((row) =>
      t('protocol.row', {
        number: String(row.number),
        // `$R_1$` reads as R_1 in plain text.
        title: row.title.replace(/\$/g, ''),
        status: t(`protocol.status.${row.status}`),
        tries: String(row.tries),
        hints: String(row.hints),
        warnings: String(row.warnings),
      }),
    ),
  ].join('\n');
}
