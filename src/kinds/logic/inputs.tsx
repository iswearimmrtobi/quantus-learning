import { useEffect, useState } from 'react';
import { Katex } from '@quantus/components/Katex';
import type { LogicBit, LogicFunction, TableColumn } from '@sdk/checks';
import { useLearnT } from '../../texts';
import type { InputProps } from '../registry';
import { cellKey, columnValues, hasDontCares, nextBit, OUTPUT, outputName, rowBits, rowCount } from './common';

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
