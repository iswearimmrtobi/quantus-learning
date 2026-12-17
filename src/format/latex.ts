import katex from 'katex';
import type { PackFile, ReadPack } from './build';
import type { Issue } from './issues';
import type { DataPath } from './yaml';

/**
 * LaTeX rendered by KaTeX at build time (design/platform-v2.md § Build checks): what doesn't render
 * is an error, so no learner sees a red formula. The options are the app's: no `trust`, limits on
 * size and macro expansion, and the macros texts use inside `$…$` (`\sym{u}`, `\val{u}`).
 */

const OPTIONS: katex.KatexOptions = {
  throwOnError: true,
  strict: 'ignore',
  trust: false,
  maxSize: 20,
  maxExpand: 1000,
  macros: { '\\sym': '#1', '\\val': '#1' },
};

/** Why `tex` does not render, or undefined if it does. */
export function latexError(tex: string, display = false): string | undefined {
  try {
    katex.renderToString(tex, { ...OPTIONS, displayMode: display, macros: { ...OPTIONS.macros } });
    return undefined;
  } catch (error) {
    return (error as Error).message.replace(/^KaTeX parse error: /, '');
  }
}

/** The `$…$` spans of a text (`$$` writes a dollar). */
export const mathIn = (text: string) => [...text.replace(/\$\$/g, '').matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);

/**
 * Whether a field holds LaTeX, by its name and the field it stands in: in a lesson a value's
 * `symbol` and `unit-tex`, an equation's `expected`, a truth table's `columns`, a logic value's
 * `expression` (elsewhere `expected` and `expression` are an expression and a value's name);
 * in a chapter a block's formulas, steps, table rows, symbols, axis names and logic expressions.
 */
type IsLatex = (field: string, parent: string | undefined) => boolean;
const LESSON_LATEX: IsLatex = (field, parent) =>
  field === 'symbol' || field === 'unit-tex' || (field === 'expected' && parent === 'equation') || (field === 'columns' && parent === 'truth-table') || (field === 'expression' && parent === 'logic-expression');
const CHAPTER_LATEX: IsLatex = (field, parent) =>
  ['formula', 'step', 'rows', 'symbol', 'symbols', 'transfer', 'expression'].includes(field) || (field === 'name' && (parent === 'x' || parent === 'y'));

/** Every LaTeX string under the fields `fields` of a file, with where it is. */
function latexOf(file: PackFile, isLatex: IsLatex): { tex: string; path: DataPath }[] {
  const found: { tex: string; path: DataPath }[] = [];
  const strings = (node: unknown, path: DataPath) => {
    if (typeof node === 'string' || typeof node === 'number') found.push({ tex: String(node), path });
    else if (Array.isArray(node)) node.forEach((item, i) => strings(item, [...path, i]));
    else if (node && typeof node === 'object')
      for (const [k, v] of Object.entries(node)) if (k !== 'by') strings(v, [...path, k]);
  };
  const visit = (node: unknown, path: DataPath, parent?: string) => {
    if (Array.isArray(node)) node.forEach((item, i) => visit(item, [...path, i], parent));
    else if (node && typeof node === 'object')
      for (const [field, value] of Object.entries(node)) {
        if (field === 'elements' || field === 'objects') continue;
        if (isLatex(field, parent)) {
          if (field === 'symbols' && Array.isArray(value)) value.forEach((s, i) => (typeof s === 'string' ? found.push({ tex: s, path: [...path, field, i] }) : visit(s, [...path, field, i], field)));
          else strings(value, [...path, field]);
        } else visit(value, [...path, field], field);
      }
  };
  visit(file.data, []);
  return found;
}

export function latexIssues(read: ReadPack): Issue[] {
  const issues: Issue[] = [];
  const check = (tex: string, file: string, line: number | undefined, display = false) => {
    const error = latexError(tex.replace(/#/g, '1'), display);
    if (error) issues.push({ file, line, message: `LaTeX that does not render: ${tex} (${error})` });
  };
  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)])
    for (const { tex, path } of latexOf(lesson, LESSON_LATEX)) check(tex, lesson.file, lesson.lineOf(path));
  for (const locale of Object.values(read.locales)) {
    const visit = (node: unknown, path: DataPath) => {
      if (typeof node === 'string') for (const tex of mathIn(node)) check(tex, locale.file, locale.lineOf(path));
      else if (Array.isArray(node)) node.forEach((item, i) => visit(item, [...path, i]));
      else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) visit(v, [...path, k]);
    };
    visit(locale.data, []);
  }
  if (read.book) {
    for (const symbol of Object.keys(read.book.symbols?.data ?? {})) check(symbol, read.book.symbols!.file, read.book.symbols!.lineOf([symbol]));
    for (const chapter of Object.values(read.book.chapters)) for (const { tex, path } of latexOf(chapter, CHAPTER_LATEX)) check(tex, chapter.file, chapter.lineOf(path));
    for (const [chapter, texts] of Object.entries(read.book.texts))
      for (const [language, text] of Object.entries(texts)) for (const { tex, line, display } of text.math) check(tex, `book/${language}/${chapter}.md`, line, display);
  }
  return issues;
}
