import { useId, useState } from 'react';
import { check } from '../check';
import { invoke } from '../engine/tauri-core';
import { engineTex } from '../interpreter/format';
import { number } from '../interpreter/values';
import { Rich } from '../Rich';
import { feedback } from '../StationCard';
import { useLearnT, useLocalized } from '../texts';
import type { Verdict } from '../worksheet/model';
import { blockText, type BookScope } from './scope';

/**
 * A quick check of the book (spec/book.md § Interactive, but fixed): a value or a choice, checked
 * like a value or choice station, never scored or saved. Loaded with the checking when a topic
 * has one.
 */

/** What `expression` comes to, as Quantus reads a value with `unit`: exactly where the engine has it. */
async function expectedTex(expression: string | number, unit: string | undefined): Promise<string> {
  const answer = await invoke<{ value?: { kind: string; number?: string; exact?: string } }>('expression', { request: { expression: String(expression), values: {} } });
  const value = answer.value;
  if (value?.kind !== 'number') throw new Error(`the quick check expects ${expression}, which is no number`);
  return engineTex(number(Number(value.number), { ...(value.exact ? { exact: value.exact } : {}), ...(unit ? { unit } : {}) }));
}

export interface QuickSpec {
  quick: 'value' | 'choice';
  question: string;
  expect?: string | number;
  unit?: string;
  tolerance?: number;
  options?: { id: string; right: boolean }[];
}

/** "Kurz geprüft": a value or a choice, checked when the reader asks, kept only while the page is open. */
export default function QuickCheck({ block, id, scope }: { block: QuickSpec; id: string; scope: BookScope }) {
  const t = useLearnT();
  const local = useLocalized();
  const [answer, setAnswer] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const name = useId();
  const options = block.options ?? [];
  const several = options.filter((o) => o.right).length > 1;

  const submit = async () => {
    if (block.quick === 'choice') {
      const right = options.filter((o) => o.right).map((o) => o.id);
      setVerdict({ kind: chosen.length === right.length && chosen.every((c) => right.includes(c)) ? 'right' : 'wrong' });
      return;
    }
    if (!answer.trim()) return;
    const expected = await expectedTex(block.expect ?? 0, block.unit);
    setVerdict(await check(answer, { expected, ...(block.tolerance !== undefined ? { tolerance: block.tolerance } : {}) }, { elements: [], solution: null }));
  };

  const said = verdict && (verdict.kind === 'wrong' ? t('book.quick.wrong') : feedback(verdict, t, local));
  return (
    <section className="learn-book-quick" aria-labelledby={`${name}-q`}>
      <strong className="learn-block-label">{t('book.quick')}</strong>
      <p id={`${name}-q`}>
        <Rich text={blockText(scope, block.question)} />
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {block.quick === 'value' ? (
          <input
            type="text"
            inputMode="decimal"
            value={answer}
            aria-labelledby={`${name}-q`}
            placeholder={block.unit ? t('book.quick.placeholder', { unit: block.unit }) : undefined}
            onChange={(e) => (setAnswer(e.target.value), setVerdict(null))}
          />
        ) : (
          <fieldset className="learn-book-options" aria-labelledby={`${name}-q`}>
            {options.map((option) => (
              <label key={option.id}>
                <input
                  type={several ? 'checkbox' : 'radio'}
                  name={name}
                  checked={chosen.includes(option.id)}
                  onChange={(e) => {
                    setVerdict(null);
                    setChosen((c) => (several ? (e.target.checked ? [...c, option.id] : c.filter((x) => x !== option.id)) : [option.id]));
                  }}
                />{' '}
                <Rich text={blockText(scope, `${id}.option.${option.id}`)} />
              </label>
            ))}
          </fieldset>
        )}
        <button type="submit">{t('check')}</button>
      </form>
      {said && (
        <p className={verdict!.kind === 'right' ? 'learn-book-verdict right' : 'learn-book-verdict'} role="status">
          <Rich text={said} />
        </p>
      )}
    </section>
  );
}

