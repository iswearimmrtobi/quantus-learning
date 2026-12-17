import type { KvBlock, Kmap } from '@quantus/api';
import type { LogicFunction } from '@sdk/checks';
import { logic, logicTask, outputName, sceneOf } from '../../engine/logic';
import type { Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { cellsVerdict, logicVerdict } from './common';

/** The KV map of a function, as the logic mode lays it out; null for one it has none for. */
export async function kmapOf(f: LogicFunction): Promise<Kmap | null> {
  const response = await logic(sceneOf(f));
  return response.outputs[0]?.kmap ?? null;
}

/** The rows the learner fills: all but those `given`. */
const openRows = (check: { function: LogicFunction; given?: number[] }) =>
  check.function.values.map((_, row) => row).filter((row) => !check.given?.includes(row));

/** A29: the function entered into an empty KV map, cell by cell (by row number). */
export const kvFillKind: StationKindDef<'kvFill', Record<string, string>> = {
  type: 'kvFill',
  code: 'A29',
  group: 'logic',
  empty: () => ({}),
  ready: (check, cells) => openRows(check).every((row) => !!cells[row]),
  check: (check, cells) => cellsVerdict(openRows(check).filter((row) => cells[row] !== check.function.values[row]).map(String)),
  rightAnswer: (check) => Object.fromEntries(check.function.values.map((value, row) => [String(row), value])),
  /** Guided (level 1): the even rows filled already, unless the lesson gives its own. */
  forLevel(station, check, { view }) {
    if (view.level > 1 || check.given) return station;
    return { ...station, check: { ...check, given: check.function.values.map((_, row) => row).filter((row) => row % 2 === 0) } };
  },
};

/** A block drawn, as it is kept: a dragged rectangle or the rows it covers, as JSON. */
export const readBlock = (block: string): KvBlock => JSON.parse(block) as KvBlock;

/** What a fault of a drawn block says, by its kind. */
const FAULTS = ['wrongValue', 'empty', 'size', 'shape'] as const;

/**
 * A30: blocks drawn on the KV map over the 1s (DNF) or the 0s (KNF), checked by Quantus: each a
 * block of 1, 2, 4 … cells of the right shape with no 0 (1) inside, all of them covered, and with
 * `minimal` none that could grow or is redundant, as few as can be.
 */
export const kvBlocksKind: StationKindDef<'kvBlocks', string[]> = {
  type: 'kvBlocks',
  code: 'A30',
  group: 'logic',
  empty: () => [],
  ready: (_, blocks) => blocks.length > 0,
  async check(check, blocks): Promise<Verdict> {
    const f = check.function;
    const result = await logicTask(sceneOf(f), { kind: 'checkBlocks', output: outputName(f), form: check.form, blocks: blocks.map(readBlock) });
    const knf = check.form === 'knf';
    for (const fault of FAULTS) {
      const wrong = result.blocks.flatMap((b, k) => (b.faults.some((x) => x.kind === fault) ? [String(k)] : []));
      if (wrong.length) return logicVerdict(wrong, `kv.${fault}${knf ? '.knf' : ''}`, { n: wrong.map((k) => Number(k) + 1).join(', ') });
    }
    if (result.uncovered.length) return logicVerdict(['uncovered'], `kv.uncovered${knf ? '.knf' : ''}`, { rows: result.uncovered.join(', ') });
    if (check.minimal) {
      for (const fault of ['grow', 'redundant'] as const) {
        const wrong = result.blocks.flatMap((b, k) => (b.faults.some((x) => x.kind === fault) ? [String(k)] : []));
        if (wrong.length) return logicVerdict(wrong, `kv.${fault}`, { n: wrong.map((k) => Number(k) + 1).join(', ') });
      }
      if (result.minimal === false) return logicVerdict(['all'], 'kv.notMinimal');
    }
    return { kind: 'right' };
  },
  async rightAnswer(check) {
    const kmap = await kmapOf(check.function);
    const blocks = (check.form === 'dnf' ? kmap?.blocks : kmap?.knfBlocks) ?? [];
    return blocks.map((b) => JSON.stringify([...b.cells].sort((x, y) => x - y)));
  },
};
