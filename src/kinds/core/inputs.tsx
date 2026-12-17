import { Katex } from '@quantus/components/Katex';
import { MathField } from '@quantus/components/MathField';
import { CircuitPicture } from '@quantus/circuit/picture';
import { Graph } from '../../Graph';
import { LogicPicture } from '../../figures/logic/LogicPicture';
import { Rich } from '../../Rich';
import { TypedLines } from '../../TypedLines';
import { useLearnT, useLocalized } from '../../texts';
import type { OwnAnswer, Quantity } from '../../worksheet/model';
import type { InputProps } from '../registry';

const QUANTITIES: Quantity[] = ['current', 'voltage', 'power', 'resistance'];

/** A10: a value typed. */
export function ValueInput({ answer, onAnswer, disabled, placeholder }: InputProps<'value', string>) {
  const t = useLearnT();
  return <input aria-label={t('answer')} placeholder={placeholder} value={answer} disabled={disabled} onChange={(e) => onAnswer(e.target.value)} />;
}

/** A11: a part and a quantity of it chosen, and its value typed. */
export function OwnInput({ answer: own, onAnswer, disabled, context, placeholder }: InputProps<'own', OwnAnswer>) {
  const t = useLearnT();
  const parts = context.elements.filter((e) => e.kind !== 'wire' && e.kind !== 'ground' && context.solution?.elements.some((s) => s.id === e.id));
  // A source has no resistance of its own.
  const hasResistance = context.solution?.elements.find((e) => e.id === own.part)?.resistance != null;
  const quantities = QUANTITIES.filter((q) => q !== 'resistance' || hasResistance);
  const set = (change: Partial<OwnAnswer>) => onAnswer({ ...own, ...change });
  return (
    <>
      <select aria-label={t('own.part')} value={own.part} disabled={disabled} onChange={(e) => set({ part: e.target.value })}>
        <option value="">{t('own.part')}</option>
        {parts.map((part) => (
          <option key={part.id} value={part.id}>
            {part.id}
          </option>
        ))}
      </select>
      <select aria-label={t('own.quantity')} value={own.quantity} disabled={disabled} onChange={(e) => set({ quantity: e.target.value as Quantity })}>
        {quantities.map((quantity) => (
          <option key={quantity} value={quantity}>
            {t(`quantity.${quantity}`)}
          </option>
        ))}
      </select>
      <input aria-label={t('answer')} placeholder={placeholder} value={own.value} disabled={disabled} onChange={(e) => set({ value: e.target.value })} />
    </>
  );
}

/** A5: a symbol chosen for each value of the text. */
export function AssignInput({ id, check, answer: chosen, onAnswer, disabled, verdict }: InputProps<'assign', Record<string, string>>) {
  const local = useLocalized();
  const wrong = verdict?.kind === 'some' ? verdict.wrong : [];
  return (
    <ul className="learn-assign">
      {check.items.map((item, index) => {
        const value = typeof item.value === 'string' ? item.value : local(item.value);
        return (
          <li key={index} className={wrong.includes(String(index)) ? 'wrong' : undefined}>
            <span>
              <Katex latex={value} /> {item.note && <Rich text={local(item.note)} />}
            </span>
            <span className="learn-options chips" role="radiogroup" aria-label={value}>
              {check.symbols.map((symbol) => (
                <label key={symbol.id} className={chosen[index] === symbol.id ? 'chosen' : undefined}>
                  <input type="radio" name={`${id}-${index}`} checked={chosen[index] === symbol.id} disabled={disabled} onChange={() => onAnswer({ ...chosen, [index]: symbol.id })} />
                  <Katex latex={symbol.symbol} />
                </label>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A6: one option chosen, or several. */
export function ChoiceInput({ id, check, answer: chosen, onAnswer, disabled }: InputProps<'choice', string[]>) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <div className={check.options.some((o) => o.picture || o.plot || o.logic) ? 'learn-options pictures choices' : 'learn-options'} role={check.multiple ? 'group' : 'radiogroup'} aria-label={t('answer')}>
      {check.options.map((option) => (
        <label key={option.id} className={chosen.includes(option.id) ? 'chosen' : undefined}>
          <input
            type={check.multiple ? 'checkbox' : 'radio'}
            name={id}
            checked={chosen.includes(option.id)}
            disabled={disabled}
            onChange={(e) => onAnswer(!check.multiple ? [option.id] : e.target.checked ? [...chosen, option.id] : chosen.filter((c) => c !== option.id))}
          />
          {option.picture && <CircuitPicture elements={option.picture} alt={local(option.text)} />}
          {option.plot && <Graph plot={option.plot} label={local(option.text)} small />}
          {option.logic && <LogicPicture inputs={option.logic.inputs} latex={option.logic.latex} output={option.logic.output} alt={local(option.text)} small />}
          <span>
            <Rich text={local(option.text)} />
          </span>
        </label>
      ))}
    </div>
  );
}

/** A20: a point dragged at each x. */
export function SketchInput({ check, answer: ys, onAnswer, disabled, verdict }: InputProps<'sketch', Record<string, string>>) {
  const t = useLearnT();
  return (
    <Graph
      plot={check.plot}
      label={t('sketch.label')}
      hidden
      points={{
        xs: check.xs,
        ys: check.xs.map((_, k) => Number(ys[k])),
        onChange: (k, y) => onAnswer({ ...ys, [k]: String(y) }),
        wrong: verdict?.kind === 'some' ? verdict.wrong : [],
        disabled,
      }}
    />
  );
}

/** A21: a component chosen. */
export function ComponentInput({ id, check, answer, onAnswer, disabled }: InputProps<'component', string>) {
  const t = useLearnT();
  const local = useLocalized();
  return (
    <div className="learn-options chips" role="radiogroup" aria-label={t('answer')}>
      {check.options.map((option) => (
        <label key={option.id} className={answer === option.id ? 'chosen' : undefined}>
          <input type="radio" name={id} checked={answer === option.id} disabled={disabled} onChange={() => onAnswer(option.id)} />
          <Katex latex={local(option.label)} />
        </label>
      ))}
    </div>
  );
}

/** A23: the steps moved up and down. */
export function OrderInput({ check, answer: order, onAnswer, disabled, verdict }: InputProps<'order', string[]>) {
  const t = useLearnT();
  const local = useLocalized();
  const wrong = verdict?.kind === 'some' ? verdict.wrong : [];
  const move = (k: number, by: number) => {
    const next = [...order];
    [next[k], next[k + by]] = [next[k + by], next[k]];
    onAnswer(next);
  };
  return (
    <ol className="learn-order">
      {order.map((stepId, k) => {
        const step = check.steps.find((s) => s.id === stepId)!;
        return (
          <li key={stepId} className={wrong.includes(stepId) ? 'wrong' : undefined}>
            <span>
              <Rich text={local(step.text)} />
            </span>
            <span className="learn-order-moves">
              <button type="button" aria-label={t('order.up')} disabled={disabled || k === 0} onClick={() => move(k, -1)}>
                ↑
              </button>
              <button type="button" aria-label={t('order.down')} disabled={disabled || k === order.length - 1} onClick={() => move(k, 1)}>
                ↓
              </button>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** A5 typed, A28: a line each. */
export function LinesInput({ answer, onAnswer, disabled, verdict, placeholder }: InputProps<'given' | 'asked', string[]>) {
  return <TypedLines lines={answer} onLines={onAnswer} disabled={disabled} wrong={verdict?.kind === 'lines' ? verdict.wrong : []} placeholder={placeholder} />;
}

/** A9: an equation typed in the math field. */
export function EquationInput({ check, answer, onAnswer, disabled, placeholder, onSubmit }: InputProps<'equation', string>) {
  const t = useLearnT();
  return (
    <span className="learn-equation">
      {disabled ? (
        <Katex latex={answer || '\\ldots'} />
      ) : (
        <MathField value={answer} onChange={(latex) => onAnswer(latex)} onEnter={() => onSubmit?.()} placeholder={placeholder} autoFocus={false} />
      )}
      {check.rules?.length ? (
        <small className="learn-muted">
          <Rich text={t('equation.names')} />
        </small>
      ) : null}
    </span>
  );
}
