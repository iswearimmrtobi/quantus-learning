import { lazy, Suspense, type ReactNode } from 'react';
import type { Data } from '../format/lesson';
import { blockKind } from './model';
import { useBookScope, type BookScope } from './scope';
import { DIAGRAM_BLOCKS } from './diagram';
import { IMAGE_BLOCKS } from './image';
import { PLOT_BLOCKS } from './plots';
import type { QuickSpec } from './quick';
import { TEXT_BLOCKS } from './text-blocks';

/**
 * The blocks of a topic's YAML (spec/book.md § Blocks), each drawn by its kind. A block's short
 * texts are keys under `book.<chapter>.` in the pack's locales.
 */

/** How a kind of block is drawn: from its fields, in the scope of its topic; `block` the whole block (`card` and a quick check's fields), `id` its id. */
export type BlockDraw = (fields: Data, scope: BookScope, block: Data, id: string) => ReactNode;

/** Circuits and logic figures come with the Quantus editor: loaded when a topic shows one. */
const FigureBlock = lazy(() => import('./figures'));

const FIGURE_BLOCKS: Record<string, BlockDraw> = {
  circuit: (fields, scope) => (
    <Suspense fallback={<div className="learn-book-circuit pending" />}>
      <FigureBlock kind="circuit" fields={fields} scope={scope} />
    </Suspense>
  ),
  logic: (fields, scope) => (
    <Suspense fallback={<div className="learn-logic-figure pending" />}>
      <FigureBlock kind="logic" fields={fields} scope={scope} />
    </Suspense>
  ),
};

/** A quick check comes with the checking of stations: loaded when a topic has one; never on a card. */
const QuickCheck = lazy(() => import('./quick'));

const QUICK_BLOCKS: Record<string, BlockDraw> = {
  quick: (_fields, scope, block, id) =>
    scope.card ? null : (
      <Suspense fallback={null}>
        <QuickCheck block={block as unknown as QuickSpec} id={id} scope={scope} />
      </Suspense>
    ),
};

const KINDS: Record<string, BlockDraw> = { ...TEXT_BLOCKS, ...PLOT_BLOCKS, ...FIGURE_BLOCKS, ...DIAGRAM_BLOCKS, ...IMAGE_BLOCKS, ...QUICK_BLOCKS };

/** The block `id` of the current topic. */
export function BlockView({ id }: { id: string }) {
  const scope = useBookScope();
  const block = scope.topic.blocks[id];
  if (!block) return null;
  const kind = blockKind(block);
  const draw = KINDS[kind];
  return (
    <div className={`learn-block learn-block-${kind}`} data-block={id}>
      {draw ? draw(block[kind] as Data, scope, block, id) : null}
    </div>
  );
}
