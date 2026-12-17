import type { LogicFunction } from '@sdk/checks';
import { logicTask, outputName, sceneOf, type TableTerm } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { logicVerdict } from './common';

/** A line of the table as it is kept: `round|group|pattern|1` (the last 1 if it is ticked). */
export interface TableLine {
  round: number;
  group: string;
  pattern: string;
  ticked: boolean;
}

export const readLine = (line: string): TableLine => {
  const [round, group, pattern, ticked] = line.split('|');
  return { round: Number(round) || 0, group: group ?? '', pattern: pattern ?? '', ticked: ticked === '1' };
};

export const writeLine = (line: TableLine) => `${line.round}|${line.group}|${line.pattern}|${line.ticked ? '1' : '0'}`;

/** The rounds of the table, the lines without a pattern left out. */
function roundsOf(lines: string[]): { rounds: TableTerm[][]; keys: string[][] } {
  const rounds: TableTerm[][] = [];
  const keys: string[][] = [];
  lines.forEach((text, k) => {
    const line = readLine(text);
    const pattern = line.pattern.trim();
    if (!pattern) return;
    const group = line.group.trim() === '' ? undefined : Number(line.group);
    (rounds[line.round] ??= []).push({ pattern, group: Number.isFinite(group) ? group : undefined, combined: line.ticked });
    (keys[line.round] ??= []).push(String(k));
  });
  for (let r = 0; r < rounds.length; r++) {
    rounds[r] ??= [];
    keys[r] ??= [];
  }
  return { rounds, keys };
}

const check = (f: LogicFunction, rounds: TableTerm[][]) => logicTask(sceneOf(f), { kind: 'checkTable', output: outputName(f), rounds });

/**
 * A33: the Quine–McCluskey table over the 1s and don't cares, round by round: each term's
 * pattern (`1-0`) in its group (its number of 1s) and whether it was combined (ticked).
 */
export const qmcTableKind: StationKindDef<'qmcTable', string[]> = {
  type: 'qmcTable',
  code: 'A33',
  group: 'logic',
  empty: () => [],
  ready: (_, lines) => lines.some((l) => readLine(l).pattern.trim() !== ''),
  async check(wanted, lines): Promise<Verdict> {
    const { rounds, keys } = roundsOf(lines);
    const result = await check(wanted.function, rounds);
    for (let r = 0; r < result.rounds.length; r++) {
      const round = result.rounds[r];
      const given = rounds[r] ?? [];
      const at = (patterns: string[]) => given.flatMap((t, k) => (patterns.includes(t.pattern) ? [keys[r][k]] : []));
      const values = { round: String(r + 1) };
      if (round.extra.length) return logicVerdict(at(round.extra), 'qmc.extra', { ...values, patterns: round.extra.join(', ') });
      if (round.missing.length) return logicVerdict([`round:${r}`], round.missing.length === 1 ? 'qmc.missing.one' : 'qmc.missing', { ...values, n: String(round.missing.length) });
      if (round.groups.length) return logicVerdict(at(round.groups), 'qmc.groups', { ...values, patterns: round.groups.join(', ') });
      if (round.ticks.length) return logicVerdict(at(round.ticks), 'qmc.ticks', { ...values, patterns: round.ticks.join(', ') });
    }
    return { kind: 'right' };
  },
  async rightAnswer(wanted) {
    const f = wanted.function;
    // The patterns of each round are what an empty table misses; the ticks, what one without any gets wrong.
    const empty = await check(f, Array.from({ length: f.inputs.length + 1 }, () => []));
    const patterns = empty.rounds.map((r) => r.missing).filter((r) => r.length > 0);
    const unticked = await check(f, patterns.map((round) => round.map((pattern) => ({ pattern, combined: false }))));
    return patterns.flatMap((round, r) =>
      round.map((pattern) => writeLine({ round: r, group: String([...pattern].filter((c) => c === '1').length), pattern, ticked: unticked.rounds[r]?.ticks.includes(pattern) ?? false })),
    );
  },
};
