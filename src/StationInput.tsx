import { useState } from 'react';
import { CircuitPicture } from '@quantus/circuit/picture';
import type { EditorElement } from '@quantus/circuit/model';
import { BuildEditor } from './BuildEditor';
import { DrawEditor } from './DrawEditor';
import type { DrawnCircuit } from './worksheet/draw';
import { Graph } from './Graph';
import { ruleOf, type Context } from './check';
import type { Tool } from './useFigureMarks';
import { ReduceInput } from './ReduceInput';
import { TypedLines } from './TypedLines';
import { Rich } from './Rich';
import { PLACEHOLDER } from './worksheets/common';
import { useLearnT, useLocalized } from './texts';
import { Katex } from '@quantus/components/Katex';
import { MathField } from '@quantus/components/MathField';
import type { Reduction } from './worksheet/reduce';
import type { Answer, Check, OwnAnswer, Quantity, Tendency, Verdict } from './worksheet/model';

interface Props {
  /** The station's id, naming its groups of options. */
  id: string;
  check: Check;
  answer: Answer;
  onAnswer(answer: Answer): void;
  disabled: boolean;
  context: Context;
  /** An example answer for an empty value. */
  placeholder?: string;
  /** What the last check said, to mark the items it found wrong. */
  verdict: Verdict | null;
  /** For A2: which arrows a tap places, and whether a voltage arrow waits for its second point. */
  figure?: { tool: Tool; onTool(tool: Tool): void; pending: boolean };
  /** Enter in a field that takes it itself (the equation's). */
  onSubmit?(): void;
  /** The values at the parts are shown, as the settings' working: in the editor of A15 too. */
  working?: boolean;
}

const QUANTITIES: Quantity[] = ['current', 'voltage', 'power', 'resistance'];
const TENDENCIES: { id: Tendency; sign: string }[] = [
  { id: 'up', sign: '↑' },
  { id: 'down', sign: '↓' },
  { id: 'same', sign: '=' },
];

/**
 * The inputs of a station, as its kind asks: a value, a quantity of one's own with its value, a
 * model among small pictures, a symbol for each value given, options of a question, a tendency
 * for each quantity.
 */
export function StationInput({ id, check, answer, onAnswer, disabled, context, placeholder, verdict, figure, onSubmit, working = false }: Props) {
  const t = useLearnT();
  const local = useLocalized();
  /** A15: the editor's larger view is open. */
  const [building, setBuilding] = useState(false);
  switch (check.type) {
    case 'value':
      return <input aria-label={t('answer')} placeholder={placeholder} value={answer as string} disabled={disabled} onChange={(e) => onAnswer(e.target.value)} />;
    case 'own': {
      const own = answer as OwnAnswer;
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
    case 'model':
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
    case 'assign': {
      const chosen = answer as Record<string, string>;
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
                      <input
                        type="radio"
                        name={`${id}-${index}`}
                        checked={chosen[index] === symbol.id}
                        disabled={disabled}
                        onChange={() => onAnswer({ ...chosen, [index]: symbol.id })}
                      />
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
    case 'choice': {
      const chosen = answer as string[];
      return (
        <div
          className={check.options.some((o) => o.picture || o.plot) ? 'learn-options pictures choices' : 'learn-options'}
          role={check.multiple ? 'group' : 'radiogroup'}
          aria-label={t('answer')}
        >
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
              <span>
                <Rich text={local(option.text)} />
              </span>
            </label>
          ))}
        </div>
      );
    }
    case 'build': {
      const built = answer as EditorElement[];
      const added = built.filter((e) => !check.start.some((s) => s.id === e.id) && e.kind !== 'wire').length;
      return (
        <>
          <button type="button" onClick={() => setBuilding(true)} disabled={disabled}>
            {t('build.open')}
          </button>
          <span className="learn-muted">{t('build.count', { n: String(added) })}</span>
          {building && (
            <BuildEditor elements={built} onChange={onAnswer} palette={check.palette} requirements={check.requirements} values={working} onClose={() => setBuilding(false)} />
          )}
        </>
      );
    }
    case 'draw': {
      const drawn = answer as DrawnCircuit;
      const parts = drawn.elements.filter((e) => e.kind !== 'wire').length;
      return (
        <>
          <button type="button" onClick={() => setBuilding(true)} disabled={disabled}>
            {t('draw.open')}
          </button>
          <span className="learn-muted">{t('draw.count', { parts: String(parts), frames: String(drawn.frames.length) })}</span>
          {building && <DrawEditor drawn={drawn} onChange={onAnswer} palette={check.palette} frames={check.frames} note={check.note} onClose={() => setBuilding(false)} />}
        </>
      );
    }
    case 'sketch': {
      const ys = answer as Record<string, string>;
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
    case 'component':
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
    case 'order': {
      const order = answer as string[];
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
    case 'tendency': {
      const chosen = answer as Record<string, string>;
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
    case 'arrows': {
      const both = check.currents && check.voltages && !check.given?.length;
      return (
        <>
          {both && figure && (
            <span className="learn-options chips" role="radiogroup" aria-label={t('tool')}>
              {(['current', 'voltage'] as const).map((tool) => (
                <label key={tool} className={`${figure.tool === tool ? 'chosen' : ''} learn-tool-${tool}`}>
                  <input type="radio" name={`${id}-tool`} checked={figure.tool === tool} disabled={disabled} onChange={() => figure.onTool(tool)} />
                  <span>{t(`tool.${tool}`)}</span>
                </label>
              ))}
            </span>
          )}
          {figure?.pending && <span className="learn-muted">{t('tool.second')}</span>}
        </>
      );
    }
    case 'junctions':
    case 'loops':
      return null;
    case 'fault': {
      const tapped = context.drawing?.tapped;
      return <span className="learn-muted">{tapped ? t('fault.tapped', { part: tapped }) : t('fault.tap')}</span>;
    }
    case 'table': {
      const cells = answer as Record<string, string>;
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
    case 'balance': {
      const sums = answer as Record<string, string>;
      const wrong = verdict?.kind === 'cells' ? verdict.cells : {};
      return (
        <span className="learn-balance">
          {(['generated', 'consumed'] as const).map((key) => (
            <label key={key} className={wrong[key] ? 'wrong' : undefined}>
              <Katex latex={key === 'generated' ? '\\sum P_{\\mathrm{gen}} =' : '\\sum P_{\\mathrm{cons}} ='} />
              <input
                aria-label={t(`balance.${key}`)}
                placeholder={PLACEHOLDER.power}
                value={sums[key] ?? ''}
                disabled={disabled}
                onChange={(e) => onAnswer({ ...sums, [key]: e.target.value })}
              />
            </label>
          ))}
        </span>
      );
    }
    case 'given':
    case 'asked':
      return (
        <TypedLines
          lines={answer as string[]}
          onLines={onAnswer}
          disabled={disabled}
          wrong={verdict?.kind === 'lines' ? verdict.wrong : []}
          placeholder={placeholder}
        />
      );
    case 'reduce':
      return <ReduceInput id={id} source={check.source} elements={context.elements} answer={answer as Reduction} onAnswer={onAnswer} disabled={disabled} />;
    case 'equation':
      return (
        <span className="learn-equation">
          {disabled ? (
            <Katex latex={(answer as string) || '\\ldots'} />
          ) : (
            <MathField value={answer as string} onChange={(latex) => onAnswer(latex)} onEnter={() => onSubmit?.()} placeholder={placeholder} autoFocus={false} />
          )}
          {check.rules?.length ? (
            <small className="learn-muted">
              <Rich text={t('equation.names')} />
            </small>
          ) : null}
        </span>
      );
    case 'signs': {
      const rule = ruleOf(check, context.solution?.learner);
      if (!rule) return <span className="learn-muted">{t('signs.waiting')}</span>;
      const chosen = answer as Record<string, string>;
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
  }
}
