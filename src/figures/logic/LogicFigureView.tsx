import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Kmap } from '@quantus/api';
import { Katex } from '@quantus/components/Katex';
import { KvDiagram } from '@quantus/components/KvMap';
import type { LogicFigure } from '@sdk/model';
import { outputName } from '../../engine/logic';
import { kmapOf } from '../../kinds/logic/kv';
import { rowBits } from '../../kinds/logic/common';
import { useLearnT } from '../../texts';
import { LogicPicture } from './LogicPicture';

/**
 * The logic figure (§ 11.6): the gate circuit with a switch per input to try it, the lamp lit or
 * not; or the truth table; or the KV map. Read only.
 */
export function LogicFigureView({ figure, caption }: { figure: LogicFigure; caption: ReactNode }) {
  return (
    <div className="learn-circuit learn-logic-figure">
      {figure.show === 'circuit' && <CircuitShown figure={figure} />}
      {figure.show === 'table' && <TableShown figure={figure} />}
      {figure.show === 'kmap' && <MapShown figure={figure} />}
      <p className="learn-figure-caption">{caption}</p>
    </div>
  );
}

function CircuitShown({ figure }: { figure: LogicFigure }) {
  const t = useLearnT();
  const f = figure.function;
  const [on, setOn] = useState<Record<string, boolean>>({});
  const switches = useMemo(() => new Map(f.inputs.map((name) => [name, !!on[name]])), [f.inputs, on]);
  const row = f.inputs.reduce((n, name) => n * 2 + (on[name] ? 1 : 0), 0);
  return (
    <>
      <div className="learn-logic-switches" role="group" aria-label={t('logic.figure.switches')}>
        {f.inputs.map((name) => (
          <button key={name} type="button" className={on[name] ? 'on' : undefined} aria-pressed={!!on[name]} onClick={() => setOn((o) => ({ ...o, [name]: !o[name] }))}>
            <Katex latex={`${name} = ${on[name] ? 1 : 0}`} />
          </button>
        ))}
        <span className="learn-muted">{t('logic.figure.row', { row: String(row) })}</span>
      </div>
      <LogicPicture inputs={f.inputs} latex={figure.expression} output={outputName(f)} switches={switches} alt={t('logic.figure.circuit')} />
    </>
  );
}

function TableShown({ figure }: { figure: LogicFigure }) {
  const f = figure.function;
  return (
    <div className="learn-truth-scroll">
      <table className="learn-truth">
        <thead>
          <tr>
            <th className="index">#</th>
            {f.inputs.map((name) => (
              <th key={name}>
                <Katex latex={name} />
              </th>
            ))}
            <th className="output">
              <Katex latex={outputName(f)} />
            </th>
          </tr>
        </thead>
        <tbody>
          {f.values.map((value, row) => (
            <tr key={row}>
              <th className="index">{row}</th>
              {[...rowBits(row, f.inputs.length)].map((bit, k) => (
                <td key={k}>{bit}</td>
              ))}
              <td className="output">{value === '-' ? '–' : value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MapShown({ figure }: { figure: LogicFigure }) {
  const f = figure.function;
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
  if (!kmap) return null;
  return (
    <div className="learn-kv">
      <KvDiagram kmap={kmap} value={(row) => f.values[row]} zeros numbers blocks={[]} cellDisabled={() => true} />
    </div>
  );
}
