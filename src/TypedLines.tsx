import { useEffect, useRef, useState } from 'react';
import { Katex } from '@quantus/components/Katex';
import { MathField, type MathFieldHandle } from '@quantus/components/MathField';
import { useLearnT } from './texts';

interface Props {
  lines: string[];
  onLines(lines: string[]): void;
  disabled: boolean;
  /** The lines the last check found wrong, by index. */
  wrong: string[];
  /** LaTeX the empty first line shows greyed out. */
  placeholder?: string;
}

/**
 * Lines of math fields (A5 typed, A28), one quantity each: Enter adds a line below, Backspace in an
 * empty one removes it, Up and Down move between them.
 */
export function TypedLines({ lines, onLines, disabled, wrong, placeholder }: Props) {
  const t = useLearnT();
  const fields = useRef<(MathFieldHandle | null)[]>([]);
  /** The line to focus once it is there. */
  const [focus, setFocus] = useState<number | null>(null);
  useEffect(() => {
    if (focus === null) return;
    // A new field sets itself up in its own effects: it takes the focus a frame later.
    requestAnimationFrame(() => fields.current[focus]?.focus());
    setFocus(null);
  }, [focus, lines.length]);

  if (disabled)
    return (
      <ol className="learn-lines" aria-label={t('answer')}>
        {lines.filter((line) => line.trim()).map((line, k) => (
          <li key={k}>
            <Katex latex={line} />
          </li>
        ))}
      </ol>
    );

  const set = (k: number, latex: string) => onLines(lines.map((line, i) => (i === k ? latex : line)));
  const add = (k: number) => {
    onLines([...lines.slice(0, k + 1), '', ...lines.slice(k + 1)]);
    setFocus(k + 1);
  };
  const remove = (k: number) => {
    if (lines.length === 1) return;
    onLines(lines.filter((_, i) => i !== k));
    setFocus(Math.max(0, k - 1));
  };

  return (
    <ol className="learn-lines" aria-label={t('answer')}>
      {lines.map((line, k) => (
        <li key={k} className={wrong.includes(String(k)) ? 'wrong' : undefined}>
          <MathField
            ref={(field) => {
              fields.current[k] = field;
            }}
            value={line}
            onChange={(latex) => set(k, latex)}
            onEnter={() => add(k)}
            onBackspaceEmpty={() => remove(k)}
            onLeaveLine={(direction) => setFocus(Math.min(lines.length - 1, Math.max(0, k + direction)))}
            placeholder={k === 0 ? placeholder : undefined}
            autoFocus={false}
          />
        </li>
      ))}
      <li className="learn-lines-add">
        <button type="button" onClick={() => add(lines.length - 1)}>
          {t('lines.add')}
        </button>
      </li>
    </ol>
  );
}
