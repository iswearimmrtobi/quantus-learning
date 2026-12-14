import { useEffect, useState } from 'react';
import type { Kmap } from '@quantus/api';
import { Katex } from '@quantus/components/Katex';
import { MathField } from '@quantus/components/MathField';
import { depths, KvDiagram, type DrawnBlock } from '@quantus/components/KvMap';
import { rectPieces } from '@quantus/logic';
import type { LogicBit, LogicFunction, TableColumn } from '@sdk/checks';
import { GateEditor } from '../../GateEditor';
import { LogicPicture } from '../../figures/logic/LogicPicture';
import { useLearnT } from '../../texts';
import type { LogicDrawing } from '../../worksheet/model';
import type { InputProps } from '../registry';
import { cellKey, columnValues, hasDontCares, nextBit, OUTPUT, outputName, rowBits, rowCount } from './common';
import { askedCells } from './bitRow';
import { kmapOf, readBlock } from './kv';
import { readLine, writeLine, type TableLine } from './qmc';

/** The keys the last check found wrong. */
const wrongOf = (verdict: InputProps['verdict']) => (verdict?.kind === 'logic' ? verdict.wrong : []);

/** The values of the columns in between, for the cells given; none while they are worked out. */
function useColumns(f: LogicFunction, columns: TableColumn[]): LogicBit[][] | null {
  const [values, setValues] = useState<LogicBit[][] | null>(columns.length ? null : []);
  const key = JSON.stringify([f.inputs, columns]);
  useEffect(() => {
    let live = true;
    columnValues(f, columns).then((v) => live && setValues(v), () => live && setValues([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return values;
}

/** A cell tapped through 0, 1 (and – where the function has don't cares). */
export function BitCell({ value, label, wrong, disabled, dontCares, onChange }: { value: string; label: string; wrong: boolean; disabled: boolean; dontCares: boolean; onChange(value: string): void }) {
  return (
    <button type="button" className={`learn-bit${wrong ? ' wrong' : ''}${value ? '' : ' empty'}`} aria-label={label} disabled={disabled} onClick={() => onChange(nextBit(value, dontCares))}>
      {value === '-' ? '–' : value || '·'}
    </button>
  );
}

/** A25: the truth table, its inputs given, the open cells tapped through 0, 1, –. */
export function TruthTableInput({ check, answer: cells, onAnswer, disabled, verdict }: InputProps<'truthTable', Record<string, string>>) {
  const t = useLearnT();
  const f = check.function;
  const columns = check.columns ?? [];
  const given = new Set(check.given ?? []);
  const values = useColumns(f, columns);
  const wrong = wrongOf(verdict);
  const dontCares = hasDontCares(f);
  const name = outputName(f);
  const valueOf = (column: string, row: number) => (column === OUTPUT ? f.values[row] : (values?.[Number(column)]?.[row] ?? ''));
  const cell = (column: string, row: number, heading: string) => {
    const key = cellKey(column, row);
    if (given.has(key)) return <td key={key} className="given">{valueOf(column, row).replace('-', '–')}</td>;
    return (
      <td key={key}>
        <BitCell
          value={cells[key] ?? ''}
          label={t('logic.cell', { column: heading, row: String(row) })}
          wrong={wrong.includes(key)}
          disabled={disabled}
          dontCares={dontCares && column === OUTPUT}
          onChange={(v) => onAnswer({ ...cells, [key]: v })}
        />
      </td>
    );
  };
  return (
    <div className="learn-truth-scroll">
      <table className="learn-truth">
        <thead>
          <tr>
            <th scope="col" className="index">
              #
            </th>
            {f.inputs.map((input) => (
              <th key={input} scope="col">
                <Katex latex={input} />
              </th>
            ))}
            {columns.map((c, k) => (
              <th key={k} scope="col" className="between">
                <Katex latex={c.heading ?? c.latex} />
              </th>
            ))}
            <th scope="col" className="output">
              <Katex latex={name} />
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rowCount(f) }, (_, row) => (
            <tr key={row}>
              <th scope="row" className="index">
                {row}
              </th>
              {[...rowBits(row, f.inputs.length)].map((bit, k) => (
                <td key={k} className="input">
                  {bit}
                </td>
              ))}
              {columns.map((c, k) => cell(String(k), row, c.heading ?? c.latex))}
              {cell(OUTPUT, row, name)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A26: the digits typed, the base as an index after them. */
export function NumberInput({ check, answer, onAnswer, disabled, placeholder, verdict }: InputProps<'number', string>) {
  const t = useLearnT();
  const base = check.format.base;
  return (
    <span className={`learn-number${wrongOf(verdict).length ? ' wrong' : ''}`}>
      <input
        aria-label={t('answer')}
        placeholder={placeholder}
        value={answer}
        disabled={disabled}
        inputMode={base <= 10 ? 'numeric' : 'text'}
        autoCapitalize="characters"
        spellCheck={false}
        onChange={(e) => onAnswer(e.target.value)}
      />
      {base !== 10 && <Katex latex={`_{${base}}`} />}
    </span>
  );
}

/** The KV map of a function, once the engine has laid it out; its cells show what the input gives them. */
function useKmap(f: LogicFunction): Kmap | null {
  const [kmap, setKmap] = useState<Kmap | null>(null);
  const key = JSON.stringify(f);
  useEffect(() => {
    let live = true;
    kmapOf(f).then((k) => live && setKmap(k), () => live && setKmap(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return kmap;
}

/** A29: the cells of an empty KV map tapped through 0, 1, –; the rows given are filled already. */
export function KvFillInput({ check, answer: cells, onAnswer, disabled, verdict }: InputProps<'kvFill', Record<string, string>>) {
  const t = useLearnT();
  const f = check.function;
  const kmap = useKmap(f);
  const wrong = new Set(wrongOf(verdict));
  const dontCares = hasDontCares(f);
  if (!kmap) return <p className="learn-muted">…</p>;
  const given = (row: number) => check.given?.includes(row) ?? false;
  return (
    <div className="learn-kv">
      <KvDiagram
        kmap={kmap}
        value={(row) => (given(row) ? f.values[row] : ((cells[row] as '0' | '1' | '-' | undefined) ?? null))}
        zeros
        numbers
        blocks={[]}
        cellClass={(row) => [wrong.has(String(row)) ? 'learn-kv-wrong' : '', given(row) ? 'learn-kv-given' : ''].filter(Boolean).join(' ')}
        cellTitle={(cell) => t('logic.kv.cell', { row: String(cell.index) })}
        cellDisabled={(row) => disabled || given(row)}
        onCell={(row) => onAnswer({ ...cells, [row]: nextBit(cells[row] ?? '', dontCares) })}
        onCellKey={(row, event) => {
          if (event.key === '0' || event.key === '1' || (dontCares && event.key === '-')) {
            event.preventDefault();
            onAnswer({ ...cells, [row]: event.key });
          }
        }}
      />
    </div>
  );
}

/** The pieces of a block kept as a rectangle or as its rows, on `kmap`. */
function blockPieces(kmap: Kmap, block: string): DrawnBlock['pieces'] {
  const read = readBlock(block);
  if (!Array.isArray(read)) return rectPieces(kmap, read);
  const rows = [...read].sort((a, b) => a - b).join(',');
  const found = [...kmap.blocks, ...kmap.knfBlocks].find((b) => [...b.cells].sort((x, y) => x - y).join(',') === rows);
  if (found) return found.pieces;
  return kmap.cells.filter((c) => read.includes(c.index)).map((c) => ({ map: c.map, col: c.col, row: c.row, width: 1, height: 1, open: { left: false, right: false, top: false, bottom: false } }));
}

/** A30: blocks dragged over the cells of the filled KV map; each one listed, to be taken away. */
export function KvBlocksInput({ check, answer: blocks, onAnswer, disabled, verdict }: InputProps<'kvBlocks', string[]>) {
  const t = useLearnT();
  const f = check.function;
  const kmap = useKmap(f);
  const wrong = new Set(wrongOf(verdict));
  if (!kmap) return <p className="learn-muted">…</p>;
  const nested = depths(blocks.map(() => ({ cells: [] })));
  const drawn: DrawnBlock[] = blocks.map((block, k) => ({
    key: `b${k}`,
    pieces: blockPieces(kmap, block),
    colour: wrong.has(String(k)) ? 'var(--learn-red)' : `var(--loop-${k % 4})`,
    depth: nested[k],
    label: String(k + 1),
  }));
  return (
    <div className="learn-kv">
      <p className="learn-muted">{t('logic.kv.draw')}</p>
      <KvDiagram
        kmap={kmap}
        value={(row) => f.values[row]}
        zeros
        numbers={false}
        blocks={drawn}
        onRect={disabled ? undefined : (rect) => onAnswer([...blocks, JSON.stringify(rect)])}
        cellDisabled={() => disabled}
        cellTitle={(cell) => t('logic.kv.cell', { row: String(cell.index) })}
      />
      {blocks.length > 0 && !disabled && (
        <span className="learn-options chips">
          {blocks.map((_, k) => (
            <button key={k} type="button" className={wrong.has(String(k)) ? 'wrong' : undefined} aria-label={t('logic.kv.remove', { n: String(k + 1) })} onClick={() => onAnswer(blocks.filter((_, o) => o !== k))}>
              {k + 1} ✕
            </button>
          ))}
          <button type="button" onClick={() => onAnswer([])}>
            {t('logic.kv.clear')}
          </button>
        </span>
      )}
    </div>
  );
}

/** The signs offered beside a logic expression: added at its end. */
const SIGNS = [
  { label: '\\land', latex: ' \\land ' },
  { label: '\\lor', latex: ' \\lor ' },
  { label: '\\lnot', latex: '\\lnot ' },
  { label: '\\overline{x}', latex: '\\overline{}' },
  { label: '(\\,)', latex: '(' },
];

/** A31: an expression typed in the math field, with the signs of logic to tap. */
export function ExpressionInput({ answer, onAnswer, disabled, placeholder, onSubmit, verdict }: InputProps<'expression', string>) {
  const t = useLearnT();
  return (
    <span className={`learn-expression${wrongOf(verdict).length ? ' wrong' : ''}`}>
      {disabled ? (
        <Katex latex={answer || '\\ldots'} />
      ) : (
        <>
          <MathField value={answer} onChange={(latex) => onAnswer(latex)} onEnter={() => onSubmit?.()} placeholder={placeholder} autoFocus={false} />
          <span className="learn-options chips" role="group" aria-label={t('logic.expr.keys')}>
            {SIGNS.map((sign) => (
              <button key={sign.label} type="button" onClick={() => onAnswer(answer + sign.latex)}>
                <Katex latex={sign.label} />
              </button>
            ))}
          </span>
          <small className="learn-muted">{t('logic.expr.keys')}</small>
        </>
      )}
    </span>
  );
}

/** A32: one term per line, typed in a math field; lines added and taken away. */
export function TermsInput({ answer: terms, onAnswer, disabled, placeholder, verdict }: InputProps<'terms', string[]>) {
  const t = useLearnT();
  const wrong = wrongOf(verdict);
  const lines = terms.length ? terms : [''];
  return (
    <ol className="learn-terms">
      {lines.map((term, k) => (
        <li key={k} className={wrong.includes(String(k)) ? 'wrong' : undefined}>
          {disabled ? (
            <Katex latex={term || '\\ldots'} />
          ) : (
            <>
              <MathField value={term} onChange={(latex) => onAnswer(lines.map((l, o) => (o === k ? latex : l)))} onEnter={() => onAnswer([...lines, ''])} placeholder={k === 0 ? placeholder : undefined} autoFocus={false} />
              {lines.length > 1 && (
                <button type="button" aria-label={t('logic.terms.remove', { n: String(k + 1) })} onClick={() => onAnswer(lines.filter((_, o) => o !== k))}>
                  ✕
                </button>
              )}
            </>
          )}
        </li>
      ))}
      {!disabled && (
        <li>
          <button type="button" onClick={() => onAnswer([...lines, ''])}>
            + {t('logic.terms.add')}
          </button>
        </li>
      )}
    </ol>
  );
}

/** A33: the table round by round, each term with its group, its pattern and its tick. */
export function QmcTableInput({ check, answer: lines, onAnswer, disabled, verdict }: InputProps<'qmcTable', string[]>) {
  const t = useLearnT();
  const wrong = wrongOf(verdict);
  const read = lines.map(readLine);
  const roundCount = Math.max(1, ...read.map((l) => l.round + 1));
  const set = (k: number, change: Partial<TableLine>) => onAnswer(lines.map((l, o) => (o === k ? writeLine({ ...read[o], ...change }) : l)));
  const add = (round: number) => onAnswer([...lines, writeLine({ round, group: '', pattern: '', ticked: false })]);
  const width = check.function.inputs.length;
  return (
    <div className="learn-qmc">
      <small className="learn-muted">{t('logic.qmc.how')}</small>
      {Array.from({ length: roundCount }, (_, round) => (
        <section key={round} className={wrong.includes(`round:${round}`) ? 'wrong' : undefined}>
          <h4>{t('logic.qmc.round', { round: String(round + 1) })}</h4>
          <table>
            <thead>
              <tr>
                <th scope="col">{t('logic.qmc.group')}</th>
                <th scope="col">{t('logic.qmc.pattern')}</th>
                <th scope="col">✓</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {read.map((line, k) =>
                line.round !== round ? null : (
                  <tr key={k} className={wrong.includes(String(k)) ? 'wrong' : undefined}>
                    <td>
                      <input className="group" aria-label={t('logic.qmc.group')} inputMode="numeric" value={line.group} disabled={disabled} onChange={(e) => set(k, { group: e.target.value.replace(/\D/g, '') })} />
                    </td>
                    <td>
                      <input
                        className="pattern"
                        aria-label={t('logic.qmc.pattern')}
                        value={line.pattern}
                        maxLength={width}
                        size={width + 1}
                        disabled={disabled}
                        spellCheck={false}
                        onChange={(e) => set(k, { pattern: e.target.value.replace(/[–—_]/g, '-').replace(/[^01-]/g, '') })}
                      />
                    </td>
                    <td>
                      <input type="checkbox" aria-label={t('logic.qmc.ticked')} checked={line.ticked} disabled={disabled} onChange={(e) => set(k, { ticked: e.target.checked })} />
                    </td>
                    <td>
                      {!disabled && (
                        <button type="button" aria-label={t('logic.terms.remove', { n: line.pattern })} onClick={() => onAnswer(lines.filter((_, o) => o !== k))}>
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          {!disabled && (
            <button type="button" onClick={() => add(round)}>
              + {t('logic.qmc.addLine')}
            </button>
          )}
        </section>
      ))}
      {!disabled && (
        <button type="button" onClick={() => add(roundCount)}>
          + {t('logic.qmc.addRound')}
        </button>
      )}
    </div>
  );
}

/** A34: the editor opened in the figure's place; the circuit so far as a small picture. */
export function GatesInput({ check, answer: drawing, onAnswer, disabled }: InputProps<'gates', LogicDrawing>) {
  const t = useLearnT();
  const [open, setOpen] = useState(false);
  const parts = drawing?.logic ?? [];
  const gates = parts.filter((p) => p.kind === 'gate').length;
  const limits = [
    t('gates.palette.allowed', { gates: check.palette.map((g) => g.toUpperCase()).join(', ') }),
    check.maxGates !== undefined ? t('gates.limit.gates', { max: String(check.maxGates) }) : '',
    check.maxLevels !== undefined ? t('gates.limit.levels', { max: String(check.maxLevels) }) : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="learn-gates">
      <span className="learn-muted">{limits}</span>
      {gates > 0 && <LogicPicture parts={parts} alt={t('gates.title')} small />}
      <span>
        <button type="button" onClick={() => setOpen(true)} disabled={disabled}>
          {t('gates.open')}
        </button>{' '}
        <span className="learn-muted">{t('gates.count', { n: String(gates) })}</span>
      </span>
      {open && !disabled && <GateEditor parts={parts} onChange={(logic) => onAnswer({ logic })} palette={['input', 'output', 'wire', ...check.palette]} limits={limits} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** A35: the sum or difference written out in columns, the carries above, the flags beside. */
export function BitRowInput({ check, answer: cells, onAnswer, disabled, verdict }: InputProps<'bitRow', Record<string, string>>) {
  const t = useLearnT();
  const wrong = wrongOf(verdict);
  const asked = new Set(askedCells(check));
  const width = check.width;
  const pad = (digits: string) => digits.replace(/\s/g, '').padStart(width, '0').slice(-width);
  const cell = (key: string, label: string) =>
    asked.has(key) ? <BitCell value={cells[key] ?? ''} label={label} wrong={wrong.includes(key)} disabled={disabled} dontCares={false} onChange={(v) => onAnswer({ ...cells, [key]: v })} /> : null;
  const columns = Array.from({ length: width }, (_, k) => k);
  const subtract = check.operation === 'subtract';
  return (
    <div className="learn-truth-scroll">
      <table className="learn-bitrow">
        <tbody>
          {check.asked.includes('carries') && (
            <tr className="carries">
              <th scope="row">{t(subtract ? 'logic.bits.borrows' : 'logic.bits.carries')}</th>
              {columns.map((k) => (
                <td key={k}>{k < width - 1 ? cell(`carry:${k}`, t('logic.bits.carry', { column: String(width - 1 - k) })) : null}</td>
              ))}
            </tr>
          )}
          <tr>
            <th scope="row" />
            {[...pad(check.a)].map((bit, k) => (
              <td key={k}>{bit}</td>
            ))}
          </tr>
          <tr className="operand">
            <th scope="row">{subtract ? '−' : '+'}</th>
            {[...pad(check.b)].map((bit, k) => (
              <td key={k}>{bit}</td>
            ))}
          </tr>
          <tr className="result">
            <th scope="row">=</th>
            {columns.map((k) => (
              <td key={k}>{cell(`result:${k}`, t('logic.bits.result', { column: String(width - 1 - k) }))}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {check.asked.includes('flags') && (
        <span className="learn-flags">
          <label>
            c {cell('c', 'c')}
          </label>
          {asked.has('v') && (
            <label>
              v {cell('v', 'v')}
            </label>
          )}
        </span>
      )}
    </div>
  );
}
