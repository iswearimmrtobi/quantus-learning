import type { ReactNode } from 'react';
import type { Data } from '../format/lesson';
import { plain, textAt } from '../interpreter/locales';
import { useBookScope, type BookScope } from './scope';
import { blockKind } from './model';

/**
 * The blocks of a topic's YAML (spec/book.md § Blocks), each drawn by its kind. A block's short
 * texts are keys under `book.<chapter>.` in the pack's locales.
 */

/** The text of `key` (under `book.<chapter>.`) in the scope's language, else the fallback's; the key where none has it. */
export const blockText = (scope: BookScope, key: string, under = `book.${scope.topic.chapter}.`): string =>
  plain(textAt(scope.book.locales, `${under}${key}`, scope.language)) ?? key;

/** How each kind of block is drawn: its fields, the scope it is drawn in. */
export type BlockDraw = (fields: Data, scope: BookScope, block: Data) => ReactNode;

const KINDS: Record<string, BlockDraw> = {};

/** The block `id` of the current topic. */
export function BlockView({ id }: { id: string }) {
  const scope = useBookScope();
  const block = scope.topic.blocks[id];
  if (!block) return null;
  const kind = blockKind(block);
  const draw = KINDS[kind];
  return (
    <div className={`learn-block learn-block-${kind}`} data-block={id}>
      {draw ? draw(block[kind] as Data, scope, block) : null}
    </div>
  );
}
