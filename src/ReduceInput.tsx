import { useMemo, useState } from 'react';
import type { EditorElement } from '@quantus/circuit/model';
import { Katex } from '@quantus/components/Katex';
import { useLearnT } from './texts';
import { isReduced, networkOf, replay, stepLatex, take, type Reduction, type StepError, type StepKind } from './worksheet/reduce';

interface Props {
  id: string;
  source: string;
  elements: EditorElement[];
  answer: Reduction;
  onAnswer(answer: Reduction): void;
  disabled: boolean;
}

const KINDS: { kind: StepKind; count: (n: number) => boolean }[] = [
  { kind: 'series', count: (n) => n === 2 },
  { kind: 'parallel', count: (n) => n >= 2 },
  { kind: 'starToDelta', count: (n) => n === 3 },
  { kind: 'deltaToStar', count: (n) => n === 3 },
];

/**
 * A16: the steps taken so far, the resistances left as chips to choose, and a button per kind of
 * step. A step that does not hold is refused, with why; an undo takes the last one back.
 */
export function ReduceInput({ id, source, elements, answer, onAnswer, disabled }: Props) {
  const t = useLearnT();
  const [chosen, setChosen] = useState<string[]>([]);
  const [refused, setRefused] = useState<StepError | null>(null);
  const start = useMemo(() => networkOf(elements, source), [elements, source]);
  /** The network after each step: the start first. */
  const networks = useMemo(() => {
    const all = [start];
    for (const k of answer.steps.keys()) all.push(replay(start, answer.steps.slice(0, k + 1)).network);
    return all;
  }, [start, answer.steps]);
  const now = networks[networks.length - 1];
  const done = isReduced(now);

  const step = (kind: StepKind) => {
    const next = take(now, { kind, members: chosen }, answer.steps.length + 1);
    if (typeof next === 'string') return setRefused(next);
    setRefused(null);
    setChosen([]);
    onAnswer({ steps: [...answer.steps, { kind, members: chosen }] });
  };

  return (
    <div className="learn-reduce">
      {answer.steps.length > 0 && (
        <ol className="learn-reduce-steps">
          {answer.steps.map((s, k) => (
            <li key={k}>
              <Katex latex={stepLatex(networks[k], networks[k + 1], s)} />
            </li>
          ))}
        </ol>
      )}
      <p className="learn-muted">{done ? t('reduce.left') : t('reduce.choose')}</p>
      <span className="learn-options chips" role="group" aria-label={t('reduce.choose')}>
        {now.resistances.map((r) => (
          <label key={r.id} className={chosen.includes(r.id) ? 'chosen' : undefined}>
            <input
              type="checkbox"
              name={`${id}-${r.id}`}
              checked={chosen.includes(r.id)}
              disabled={disabled || done}
              onChange={(e) => {
                setRefused(null);
                setChosen((all) => (e.target.checked ? [...all, r.id] : all.filter((x) => x !== r.id)));
              }}
            />
            <Katex latex={r.symbol} />
          </label>
        ))}
      </span>
      {!done && (
        <span className="learn-reduce-kinds">
          {KINDS.map(({ kind, count }) => (
            <button key={kind} type="button" disabled={disabled || !count(chosen.length)} onClick={() => step(kind)}>
              {t(`reduce.${kind}`)}
            </button>
          ))}
        </span>
      )}
      {answer.steps.length > 0 && !disabled && (
        <button
          type="button"
          onClick={() => {
            setRefused(null);
            setChosen([]);
            onAnswer({ steps: answer.steps.slice(0, -1) });
          }}
        >
          {t('reduce.undo')}
        </button>
      )}
      {refused && (
        <p className="learn-feedback wrong" role="status">
          {t(`reduce.${refused}`)}
        </p>
      )}
      {done && !disabled && <p className="learn-muted">{t('reduce.done')}</p>}
    </div>
  );
}
