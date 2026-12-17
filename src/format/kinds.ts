import chapter from '../../spec/schema/chapter.schema.json';
import lesson from '../../spec/schema/lesson.schema.json';

/**
 * The kinds of the pack format this app knows: the station kinds and station blocks of a lesson,
 * and the blocks of the book. Read from the schemas themselves, so the build, the loader and the
 * schemas never disagree. A built pack names those it uses (`pack.json`'s `uses`); the app refuses
 * a pack that uses one it does not know.
 */

/** The pack format this app reads and the build writes. */
export const FORMAT = 2;

/** Kinds written as a bare word, without fields. */
export const BARE_KINDS = ['own', 'junctions', 'loops', 'balance'] as const;

/** Every station kind and station block a lesson may use. */
export const STATION_KINDS: readonly string[] = Object.keys(
  (lesson.$defs.station.anyOf[1] as { properties: Record<string, unknown> }).properties,
).sort();

/** The kinds of a block written inline, as a fenced block. */
export const INLINE_BLOCKS = ['note', 'pitfall', 'example', 'steps', 'table', 'formula', 'side-by-side'] as const;

/** The fields of a chapter's block that are not its kind: whether the card shows it, a quick check's. */
const BLOCK_FIELDS = ['card', 'question', 'expect', 'unit', 'tolerance', 'options'];

/** The kinds of a chapter's blocks: each block is one of them, with `card` and a quick check's fields besides. */
export const BLOCK_KINDS: readonly string[] = Object.keys(chapter.$defs.block.properties).filter((k) => !BLOCK_FIELDS.includes(k));

/** Every block kind the book may use, inline ones included. */
export const ALL_BLOCK_KINDS: readonly string[] = [...new Set([...BLOCK_KINDS, ...INLINE_BLOCKS])].sort();
