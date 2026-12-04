import { useState } from 'react';
import type { EditorElement } from '@quantus/circuit/model';
import { CircuitPicture } from '@quantus/circuit/picture';
import { Katex } from '@quantus/components/Katex';
import { BuildEditor } from '../../BuildEditor';
import { DrawEditor } from '../../DrawEditor';
import { ReduceInput as Reduce } from '../../ReduceInput';
import { Rich } from '../../Rich';
import { useLearnT, useLocalized } from '../../texts';
import { PLACEHOLDER } from '../../worksheets/common';
import type { DrawnCircuit } from '../../worksheet/draw';
import type { Tendency } from '../../worksheet/model';
import type { Reduction } from '../../worksheet/reduce';
import type { InputProps } from '../registry';
import { ruleOf } from './solve';

const TENDENCIES: { id: Tendency; sign: string }[] = [
  { id: 'up', sign: '↑' },
  { id: 'down', sign: '↓' },
  { id: 'same', sign: '=' },
];

/** A1: a model among small pictures. */
export function ModelInput({ id, check, answer, onAnswer, disabled }: InputProps<'model', string>) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <div className="learn-options pictures" role="radiogroup" aria-label={t('answer')}>
      {check.options.map((option) => (
        <label key={option.id} className={answer === option.id ? 'chosen' : undefined}>
          <input type="radio" name={id} value={option.id} checked={answer === option.id} disabled={disabled} onChange={() => onAnswer(option.id)} />
          <CircuitPicture elements={option.picture ?? option.elements} alt={local(option.label)} />
          <span>
            <Rich text={local(option.label)} />
          </span>
        </label>
      ))}
    </div>
  );
}

/** A15: the full editor, in a larger view. */
export function BuildInput({ check, answer: built, onAnswer, disabled, working = false }: InputProps<'build', EditorElement[]>) {
  const t = useLearnT();
  const [building, setBuilding] = useState(false);
  const added = built.filter((e) => !check.start.some((s) => s.id === e.id) && e.kind !== 'wire').length;
  return (
    <>
      <button type="button" onClick={() => setBuilding(true)} disabled={disabled}>
        {t('build.open')}
      </button>
      <span className="learn-muted">{t('build.count', { n: String(added) })}</span>
      {building && <BuildEditor elements={built} onChange={onAnswer} palette={check.palette} requirements={check.requirements} values={working} onClose={() => setBuilding(false)} />}
    </>
  );
}

/** A27: the drawing editor, open where the sheet keeps it, else on its own. */
export function DrawInput({ check, answer: drawn, onAnswer, disabled, editor }: InputProps<'draw', DrawnCircuit>) {
  const t = useLearnT();
  const [building, setBuilding] = useState(false);
  const parts = drawn.elements.filter((e) => e.kind !== 'wire').length;
  const open = editor ? editor.open : building;
  const setOpen = editor ? editor.onOpen : setBuilding;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={disabled}>
        {t('draw.open')}
      </button>
      <span className="learn-muted">{t('draw.count', { parts: String(parts), frames: String(drawn.frames.length) })}</span>
      {open && !disabled && <DrawEditor drawn={drawn} onChange={onAnswer} palette={check.palette} frames={check.frames} note={check.note} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A7: ↑, ↓ or = for each quantity. */
export function TendencyInput({ id, check, answer: chosen, onAnswer, disabled, verdict }: InputProps<'tendency', Record<string, string>>) {
  const t = useLearnT();
  const wrong = verdict?.kind === 'some' ? verdict.wrong : [];
  return (
    <ul className="learn-assign">
      {check.quantities.map((q) => (
        <li key={q.id} className={wrong.includes(q.id) ? 'wrong' : undefined}>
          <Katex latex={q.symbol} />
          <span className="learn-options chips" role="radiogroup" aria-label={q.symbol}>
            {TENDENCIES.map((tendency) => (
              <label key={tendency.id} className={chosen[q.id] === tendency.id ? 'chosen' : undefined} title={t(`tendency.${tendency.id}`)}>
                <input type="radio" name={`${id}-${q.id}`} checked={chosen[q.id] === tendency.id} disabled={disabled} onChange={() => onAnswer({ ...chosen, [q.id]: tendency.id })} />
                <span aria-label={t(`tendency.${tendency.id}`)}>{tendency.sign}</span>
              </label>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A17: the part tapped on the figure, named. */
export function FaultInput({ context }: InputProps<'fault'>) {
  const t = useLearnT();
  const tapped = context.drawing?.tapped;
  return <span className="learn-muted">{tapped ? t('fault.tapped', { part: tapped }) : t('fault.tap')}</span>;
}

/** A12: a value for each part and quantity. */
export function TableInput({ check, answer: cells, onAnswer, disabled, verdict }: InputProps<'table', Record<string, string>>) {
  const t = useLearnT();
  const wrong = verdict?.kind === 'cells' ? verdict.cells : {};
  return (
    <table className="learn-table">
      <thead>
        <tr>
          <th />
          {check.quantities.map((q) => (
            <th key={q} scope="col">
              {t(`quantity.${q}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {check.rows.map((row) => (
          <tr key={row.part}>
            <th scope="row">
              <Katex latex={row.symbol} />
            </th>
            {check.quantities.map((q) => {
              const key = `${row.part}:${q}`;
              return (
                <td key={q} className={wrong[key] ? 'wrong' : undefined}>
                  <input
                    aria-label={`${t(`quantity.${q}`)} ${row.part}`}
                    placeholder={PLACEHOLDER[q]}
                    value={cells[key] ?? ''}
                    disabled={disabled}
                    onChange={(e) => onAnswer({ ...cells, [key]: e.target.value })}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A13: the power given and the power taken. */
export function BalanceInput({ answer: sums, onAnswer, disabled, verdict }: InputProps<'balance', Record<string, string>>) {
  const t = useLearnT();
  const wrong = verdict?.kind === 'cells' ? verdict.cells : {};
  return (
    <span className="learn-balance">
      {(['generated', 'consumed'] as const).map((key) => (
        <label key={key} className={wrong[key] ? 'wrong' : undefined}>
          <Katex latex={key === 'generated' ? '\\sum P_{\\mathrm{gen}} =' : '\\sum P_{\\mathrm{cons}} ='} />
          <input aria-label={t(`balance.${key}`)} placeholder={PLACEHOLDER.power} value={sums[key] ?? ''} disabled={disabled} onChange={(e) => onAnswer({ ...sums, [key]: e.target.value })} />
        </label>
      ))}
    </span>
  );
}

/** A16: the network reduced step by step. */
export function ReduceInput({ id, check, answer, onAnswer, disabled, context }: InputProps<'reduce', Reduction>) {
  return <Reduce id={id} source={check.source} elements={context.elements} answer={answer} onAnswer={onAnswer} disabled={disabled} />;
}

/** A8: + or − for each term of the rule. */
export function SignsInput({ check, answer: chosen, onAnswer, disabled, verdict, context }: InputProps<'signs', Record<string, string>>) {
  const t = useLearnT();
  const rule = ruleOf(check, context.solution?.learner);
  if (!rule) return <span className="learn-muted">{t('signs.waiting')}</span>;
  const wrong = verdict?.kind === 'some' ? verdict.wrong : [];
  return (
    <span className="learn-signs" role="group" aria-label={t('answer')}>
      {rule.terms.map((term, k) => (
        <span key={k} className={wrong.includes(String(k)) ? 'learn-term wrong' : 'learn-term'}>
          <select aria-label={t('signs.sign')} value={chosen[k] ?? ''} disabled={disabled} onChange={(e) => onAnswer({ ...chosen, [k]: e.target.value })}>
            <option value="">±</option>
            <option value="+">+</option>
            <option value="-">−</option>
          </select>
          <Katex latex={term.latex} />
        </span>
      ))}
      <Katex latex="= 0" />
    </span>
  );
}
