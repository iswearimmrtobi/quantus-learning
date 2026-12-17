import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import type { Issue } from './issues';

/**
 * A chapter's Markdown checked (spec/book.md § The Markdown): CommonMark without raw HTML, images
 * or footnotes; `# Title` once, first; `## Title {#id}` a topic of the chapter's YAML in its
 * order; `### Title {#id}` a section; `{{id}}` a block of the current topic, each placed once;
 * fenced inline blocks of the known kinds; `[[topic]]`, `**word**{term}`, `{230 V}` and `$…$`.
 */

/** The kinds of a block written inline, as a fenced block. */
export const INLINE_BLOCKS = ['note', 'pitfall', 'example', 'steps', 'table', 'formula', 'side-by-side'] as const;

/** What a chapter's Markdown in one language holds, for the checks across files. */
export interface ChapterText {
  title?: string;
  topics: { id: string; title: string; sections: string[] }[];
  /** `[[topic]]` links, with their line. */
  links: { target: string; line: number }[];
  /** LaTeX to render: `$…$` and `formula` blocks, with their line. */
  math: { tex: string; line: number; display: boolean }[];
  /** The kinds of the inline blocks it writes. */
  inline: string[];
}

const parser = new MarkdownIt('commonmark', { html: true }).enable('table');

/** The tokens of `source`, nested ones flattened. */
const tokensOf = (source: string): Token[] => parser.parse(source, {}).flatMap((t) => [t, ...(t.children ?? [])]);

/** `$…$` spans of a line, outside code spans. */
const mathOf = (line: string) => [...line.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length)).matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);

/** What a `{…}` in prose may be: a value with its unit (`{230 V}`), a term mark, an id. */
const VALUE = /^-?\d+([.,]\d+)?(e-?\d+)?\s*[^\s{}]*$/;

/**
 * Checks the Markdown `source` of `file`, the chapter whose YAML has `topics` (by id, each with its
 * blocks' ids in order). Issues go to `issues`; what it holds is returned.
 */
export function checkChapterMarkdown(source: string, file: string, topics: Record<string, string[]>, issues: Issue[]): ChapterText {
  const found: Issue[] = [];
  const say = (line: number | undefined, message: string) => {
    if (!found.some((i) => i.line === line && i.message === message)) found.push({ file, line, message });
  };
  const text: ChapterText = { topics: [], links: [], math: [], inline: [] };
  const lines = source.split('\n');
  const placed = new Map<string, number>();
  let topic: string | undefined;
  let fence: { kind: string; line: number; body: string[]; marker: string } | undefined;

  const place = (id: string, line: number) => {
    if (!topic) return say(line, `{{${id}}} before the first topic: a block belongs to a topic (## Title {#id})`);
    if (!topics[topic]?.includes(id)) return say(line, `{{${id}}} is no block of the topic ${topic}`);
    const key = `${topic}/${id}`;
    if (placed.has(key)) return say(line, `{{${id}}} is placed twice in the topic ${topic}`);
    placed.set(key, line);
  };

  /** The inline marks of a line of prose: links, terms, values, math. */
  const prose = (line: string, at: number) => {
    for (const tex of mathOf(line)) text.math.push({ tex, line: at, display: false });
    const plain = line.replace(/`[^`]*`/g, '').replace(/\$[^$]*\$/g, '');
    for (const m of plain.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) text.links.push({ target: m[1].trim(), line: at });
    if (/\[\^[^\]]+\]/.test(plain)) say(at, 'a footnote; the book has none');
    const rest = plain.replace(/\{\{[a-z][a-z0-9-]*\}\}/g, '').replace(/\*\*[^*]+\*\*\{term\}/g, '').replace(/\{#[a-z][a-z0-9-]*\}\s*$/, '');
    if (/\{term\}/.test(rest)) say(at, '{term} follows a word in bold: **Knoten**{term}');
    for (const m of rest.matchAll(/\{([^{}]*)\}/g)) if (m[1] !== 'term' && !VALUE.test(m[1].trim())) say(at, `{${m[1]}} is not a value with its unit, as {230 V}`);
  };

  const closeFence = () => {
    if (!fence) return;
    const { kind, line, body } = fence;
    const content = body.join('\n');
    if (kind === 'formula') text.math.push({ tex: content, line: line + 1, display: true });
    else {
      body.forEach((l, i) => {
        const block = /^\{\{([a-z][a-z0-9-]*)\}\}$/.exec(l.trim());
        if (block) place(block[1], line + 1 + i);
        else prose(l, line + 1 + i);
      });
      checkTokens(content, line, say);
      const tokens = tokensOf(content).map((t) => t.type);
      if (kind === 'table' && !tokens.includes('table_open')) say(line, 'a table block holds a pipe table');
      if (kind === 'steps' && !tokens.includes('ordered_list_open')) say(line, 'a steps block holds a numbered list');
      if (kind === 'side-by-side' && body.filter((l) => /^\{\{[a-z][a-z0-9-]*\}\}$/.test(l.trim())).length !== 1) say(line, 'a side-by-side block holds one {{figure}} and the text beside it');
    }
    fence = undefined;
  };

  let prose_: string[] = [];
  let proseStart = 1;
  const flushProse = () => {
    checkTokens(prose_.join('\n'), proseStart - 1, say);
    prose_ = [];
  };

  lines.forEach((line, index) => {
    const at = index + 1;
    if (fence) {
      if (line.trim().startsWith(fence.marker) && line.trim().replace(/[`~]/g, '') === '') closeFence();
      else fence.body.push(line);
      return;
    }
    const opening = /^(```+|~~~+)\s*(.*)$/.exec(line.trim());
    if (opening) {
      flushProse();
      proseStart = at + 1;
      const [kind, ...flags] = opening[2].split(/\s+/).filter(Boolean);
      if (!(INLINE_BLOCKS as readonly string[]).includes(kind)) say(at, `a fenced block of the kind "${kind ?? ''}"; the book writes ${INLINE_BLOCKS.join(', ')}`);
      else text.inline.push(kind);
      if (flags.some((f) => f !== 'card')) say(at, `after the kind only "card" may follow, not "${flags.find((f) => f !== 'card')}"`);
      if (!topic) say(at, 'an inline block before the first topic');
      fence = { kind: kind ?? '', line: at, body: [], marker: opening[1] };
      return;
    }
    if (!prose_.length) proseStart = at;
    prose_.push(line);
    const heading = /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (heading) {
      const [, hashes, title] = heading;
      const id = /\{#([a-z][a-z0-9-]*)\}$/.exec(title)?.[1];
      const name = title.replace(/\s*\{#[^}]*\}$/, '');
      for (const tex of mathOf(name)) text.math.push({ tex, line: at, display: false });
      if (hashes.length === 1) {
        if (text.title !== undefined || text.topics.length) say(at, 'the chapter has one title, # Title, first');
        else if (lines.slice(0, index).some((l) => l.trim())) say(at, 'the title # comes first');
        text.title = name;
      } else if (hashes.length === 2) {
        if (!id) return say(at, 'a topic heading names its topic: ## Title {#id}');
        topic = id;
        text.topics.push({ id, title: name, sections: [] });
      } else if (hashes.length === 3) {
        if (!topic) say(at, 'a section before the first topic');
        else if (id) text.topics[text.topics.length - 1].sections.push(id);
      } else say(at, `a heading ${hashes}; the book has headings down to ###`);
      if (hashes.length === 1 && id) say(at, 'the chapter title takes no {#id}');
      return;
    }
    const block = /^\{\{([a-z][a-z0-9-]*)\}\}$/.exec(line.trim());
    if (block) return place(block[1], at);
    prose(line, at);
  });
  if (fence) {
    say(fence.line, 'a fenced block is not closed');
    fence = undefined;
  }
  flushProse();

  if (text.title === undefined) say(1, 'the chapter has no title: # Title, first');
  const ids = text.topics.map((t) => t.id);
  const expected = Object.keys(topics);
  for (const id of ids) if (!expected.includes(id)) say(undefined, `the topic ${id} is not in the chapter's YAML`);
  for (const id of expected) if (!ids.includes(id)) say(undefined, `the topic ${id} has no heading (## Title {#${id}})`);
  if (ids.filter((id) => expected.includes(id)).join() !== expected.filter((id) => ids.includes(id)).join()) say(undefined, `the topics are not in the YAML's order: ${expected.join(', ')}`);
  if (new Set(ids).size !== ids.length) say(undefined, 'a topic has two headings');
  for (const [id, blocks] of Object.entries(topics)) for (const block of blocks) if (ids.includes(id) && !placed.has(`${id}/${block}`)) say(undefined, `the block ${block} of the topic ${id} is not placed ({{${block}}})`);
  issues.push(...found.sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity)));
  return text;
}

/** What markdown-it finds in a stretch of `source` from line `offset` + 1: raw HTML, images, links. */
function checkTokens(source: string, offset: number, say: (line: number | undefined, message: string) => void) {
  const tokens = parser.parse(source, {});
  for (const token of tokens) {
    const line = token.map ? offset + token.map[0] + 1 : undefined;
    if (token.type === 'html_block') say(line, 'raw HTML; the book is Markdown only');
    for (const child of token.children ?? []) {
      if (child.type === 'html_inline') say(line, 'raw HTML; the book is Markdown only');
      if (child.type === 'image') say(line, 'an image in the Markdown; images are blocks ({{id}} of an image block)');
      if (child.type === 'link_open') {
        const href = child.attrGet('href') ?? '';
        if (!/^https:\/\//.test(href)) say(line, `a link to "${href}"; a link leads outside with https only, and to a topic as [[topic]]`);
      }
    }
  }
}
