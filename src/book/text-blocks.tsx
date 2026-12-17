import { Katex } from '@quantus/components/Katex';
import type { Data } from '../format/lesson';
import { unitTex } from '../interpreter/format';
import { useLearnT, type LearnKey } from '../texts';
import { BlockView, type BlockDraw } from './blocks';
import { Prose } from './Prose';
import { blockText, type BookScope } from './scope';

/**
 * The blocks of text (spec/book.md § Blocks): a formula, a derivation, a symbol table and a table
 * of values from the YAML; a note, a typical mistake, an example, steps, a table or a formula
 * written inline in one language's Markdown.
 */

/** `text` safe inside `\text{…}`. */
const textTex = (text: string) =>
  text.replace(/[\\{}$%#&_^~]/g, (c) => (c === '\\' ? '\\textbackslash{}' : c === '^' ? '\\^{}' : c === '~' ? '\\~{}' : `\\${c}`));

/** `step` with an alignment mark before its first `=` outside braces, or at its start. */
function aligned(step: string): string {
  let depth = 0;
  for (let k = 0; k < step.length; k++) {
    const c = step[k];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '=' && depth === 0) return `${step.slice(0, k)}&${step.slice(k)}`;
  }
  return `&${step}`;
}

/** A derivation as one aligned formula: the steps lined up at `=`, each reason beside its step. */
export function derivationTex(steps: { step: string; reason?: string }[]): string {
  const rows = steps.map(({ step, reason }) => `${aligned(step)}${reason ? ` && \\text{${textTex(reason)}}` : ''}`);
  return `\\begin{aligned}${rows.join(' \\\\ ')}\\end{aligned}`;
}

/** A row of a symbol table: the symbol (LaTeX), its name, its unit (LaTeX). */
export interface SymbolRow {
  symbol: string;
  name: string;
  unit?: string;
}

/** The rows of a symbol table: a symbol by itself takes its name and unit from the book's symbols. */
export function symbolRows(rows: (string | { symbol: string; name: string; unit?: string })[], scope: BookScope): SymbolRow[] {
  return rows.map((row) => {
    if (typeof row === 'string') {
      const unit = scope.book.symbols[row]?.unit;
      return { symbol: row, name: blockText(scope, row, 'book.symbols.'), ...(unit ? { unit: unitTex(unit) } : {}) };
    }
    return { symbol: row.symbol, name: blockText(scope, row.name), ...(row.unit ? { unit: unitTex(row.unit) } : {}) };
  });
}

function Symbols({ rows }: { rows: SymbolRow[] }) {
  const t = useLearnT();
  return (
    <table className="learn-card-symbols">
      <caption>{t('card.symbols')}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.symbol}>
            <th scope="row">
              <Katex latex={row.symbol} />
            </th>
            <td>{row.name}</td>
            <td>{row.unit && <Katex latex={row.unit} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ValueTable({ head, rows, scope }: { head?: string[]; rows: (string | number)[][]; scope: BookScope }) {
  return (
    <table className="learn-book-table">
      {head && (
        <thead>
          <tr>
            {head.map((key) => (
              <th key={key} scope="col">
                {blockText(scope, key)}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            {row.map((cell, c) => (
              <td key={c}>
                <Katex latex={String(cell)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const TEXT_BLOCKS: Record<string, BlockDraw> = {
  formula: (tex) => (
    <div className="learn-formula">
      <Katex latex={String(tex)} display />
    </div>
  ),
  derivation: (steps) => (
    <div className="learn-formula">
      <Katex latex={derivationTex(steps as unknown as { step: string; reason?: string }[])} display />
    </div>
  ),
  symbols: (rows, scope) => <Symbols rows={symbolRows(rows as unknown as Parameters<typeof symbolRows>[0], scope)} />,
  table: (table: Data, scope) => <ValueTable head={table.head as string[] | undefined} rows={table.rows as (string | number)[][]} scope={scope} />,
};

/** The label an inline block of this kind shows above it. */
const LABELS: Record<string, LearnKey> = { note: 'book.note', pitfall: 'book.pitfall', example: 'card.example' };

/** The Markdown of an inline block cut at the blocks of the topic it places (`{{id}}` alone on a line). */
export function placed(markdown: string): { markdown: string; block?: string }[] {
  const parts: { markdown: string; block?: string }[] = [];
  let prose: string[] = [];
  const flush = () => {
    if (prose.join('').trim()) parts.push({ markdown: prose.join('\n') });
    prose = [];
  };
  for (const line of markdown.split('\n')) {
    const block = /^\{\{([a-z][a-z0-9-]*)\}\}$/.exec(line.trim());
    if (block) {
      flush();
      parts.push({ markdown: '', block: block[1] });
    } else prose.push(line);
  }
  flush();
  return parts;
}

/** A block written inline, in the Markdown of one language. */
export function InlineBlock({ block, markdown, scope }: { block: string; markdown: string; scope: BookScope }) {
  const t = useLearnT();
  if (block === 'formula')
    return (
      <div className="learn-block learn-block-formula learn-formula">
        <Katex latex={markdown} display />
      </div>
    );
  if (block === 'side-by-side') {
    const parts = placed(markdown);
    return (
      <div className="learn-block learn-block-side-by-side">
        {parts.filter((p) => p.block).map((p) => (
          <div key={p.block} className="learn-side-figure">
            <BlockView id={p.block!} />
          </div>
        ))}
        <div className="learn-side-text">
          {parts.filter((p) => !p.block).map((p, k) => (
            <Prose key={k} markdown={p.markdown} env={scope.env} />
          ))}
        </div>
      </div>
    );
  }
  const label = LABELS[block];
  const body = placed(markdown).map((part, k) => (part.block ? <BlockView key={k} id={part.block} /> : <Prose key={k} markdown={part.markdown} env={scope.env} />));
  return label ? (
    <aside className={`learn-block learn-block-${block}`}>
      <strong className="learn-block-label">{t(label)}</strong>
      {body}
    </aside>
  ) : (
    <div className={`learn-block learn-block-${block}`}>{body}</div>
  );
}
