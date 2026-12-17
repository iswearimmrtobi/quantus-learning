import katex from 'katex';
import MarkdownIt from 'markdown-it';
import type StateCore from 'markdown-it/lib/rules_core/state_core.mjs';
import type StateInline from 'markdown-it/lib/rules_inline/state_inline.mjs';
import { localNumber, unitTex } from '../interpreter/format';

/**
 * The book's Markdown as HTML (spec/book.md § The Markdown): CommonMark with pipe tables, raw HTML
 * escaped, never passed through; `$…$` rendered by KaTeX; `[[topic]]` a link to a topic with its
 * title; `**word**{term}` a term; `{230 V}` a value written per language; links outside open in a
 * new tab. The build has refused anything else, so what is left is safe to set as HTML.
 */

/** What the HTML is written for: the language, and where a topic link leads. */
export interface ProseEnv {
  language: string;
  /** A topic link (`ohm`, `ohm#solved-for`, `electrical:ohm`): where it leads and its title; undefined for one not found. */
  topic(ref: string): { href: string; title: string } | undefined;
}

export const KATEX: katex.KatexOptions = { throwOnError: false, strict: 'ignore', trust: false, maxSize: 20, maxExpand: 1000, macros: { '\\sym': '#1', '\\val': '#1' } };

/** LaTeX as KaTeX's HTML. */
export const texHtml = (tex: string, display = false) => katex.renderToString(tex, { ...KATEX, displayMode: display, macros: { ...KATEX.macros } });

/** A value as written in prose (`230 V`, `0.5 mA`), in LaTeX for `language`. */
export function valueOf(text: string, language: string): string {
  const [, number, unit] = /^(-?\d+(?:[.,]\d+)?(?:e-?\d+)?)\s*(.*)$/.exec(text.trim()) ?? [];
  if (number === undefined) return text;
  const n = localNumber(number.replace(',', '.'), language);
  return unit ? `${n}\\,${unitTex(unit)}` : n;
}

const VALUE = /^-?\d+([.,]\d+)?(e-?\d+)?\s*[^\s{}]*$/;

function math(state: StateInline, silent: boolean): boolean {
  if (state.src[state.pos] !== '$') return false;
  const end = state.src.indexOf('$', state.pos + 1);
  if (end < 0 || end === state.pos + 1) return false;
  if (!silent) state.push('math_inline', 'math', 0).content = state.src.slice(state.pos + 1, end);
  state.pos = end + 1;
  return true;
}

function topicLink(state: StateInline, silent: boolean): boolean {
  if (!state.src.startsWith('[[', state.pos)) return false;
  const end = state.src.indexOf(']]', state.pos + 2);
  if (end < 0) return false;
  const [ref, text] = state.src.slice(state.pos + 2, end).split('|');
  if (!silent) {
    const token = state.push('topic_link', 'a', 0);
    token.meta = { ref: ref.trim(), text: text?.trim() };
  }
  state.pos = end + 2;
  return true;
}

function braces(state: StateInline, silent: boolean): boolean {
  if (state.src[state.pos] !== '{') return false;
  const end = state.src.indexOf('}', state.pos + 1);
  if (end < 0) return false;
  const inner = state.src.slice(state.pos + 1, end);
  if (inner === 'term') {
    if (!silent) state.push('term_mark', '', 0);
  } else if (VALUE.test(inner.trim())) {
    if (!silent) state.push('value', 'span', 0).content = inner;
  } else return false;
  state.pos = end + 1;
  return true;
}

/** `**word**{term}`: the bold word before a term mark becomes the term. */
function terms(state: StateCore) {
  for (const block of state.tokens) {
    const children = block.children;
    if (!children) continue;
    for (let k = children.length - 1; k >= 0; k--) {
      if (children[k].type !== 'term_mark') continue;
      // Emphasis leaves an empty text where its delimiters stood.
      let close = k - 1;
      while (close >= 0 && children[close].type === 'text' && !children[close].content) close--;
      if (children[close]?.type === 'strong_close') {
        let open = close - 1;
        while (open >= 0 && children[open].type !== 'strong_open') open--;
        if (open >= 0) {
          children[open].attrJoin('class', 'learn-term');
          children[open].attrSet('data-term', children.slice(open + 1, close).map((t) => t.content).join(''));
        }
      }
      children.splice(k, 1);
    }
  }
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const parser = new MarkdownIt('commonmark', { html: false }).enable('table');
parser.inline.ruler.before('escape', 'math', math);
parser.inline.ruler.before('link', 'topic_link', topicLink);
parser.inline.ruler.before('escape', 'braces', braces);
parser.core.ruler.push('terms', terms);
parser.renderer.rules.math_inline = (tokens, k) => texHtml(tokens[k].content);
parser.renderer.rules.value = (tokens, k, _options, env: ProseEnv) => `<span class="learn-value">${texHtml(valueOf(tokens[k].content, env.language))}</span>`;
parser.renderer.rules.topic_link = (tokens, k, _options, env: ProseEnv) => {
  const { ref, text } = tokens[k].meta as { ref: string; text?: string };
  const target = env.topic(ref);
  const shown = escape(text ?? target?.title ?? ref);
  return target ? `<a class="learn-topic-link" href="${escape(target.href)}">${shown}</a>` : `<span class="learn-topic-link">${shown}</span>`;
};
const linkOpen = parser.renderer.rules.link_open ?? ((tokens, k, options, _env, self) => self.renderToken(tokens, k, options));
parser.renderer.rules.link_open = (tokens, k, options, env, self) => {
  tokens[k].attrSet('target', '_blank');
  tokens[k].attrSet('rel', 'noopener noreferrer');
  return linkOpen(tokens, k, options, env, self);
};

/** `markdown` as HTML. */
export const proseHtml = (markdown: string, env: ProseEnv): string => parser.render(markdown, env);

/** `markdown` of one line as inline HTML, without a paragraph around it. */
export const inlineHtml = (markdown: string, env: ProseEnv): string => parser.renderInline(markdown, env);
