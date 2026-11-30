import type { Context } from './check';
import { useLearnT } from './texts';
import type { Answer, Check, OwnAnswer, Quantity } from './worksheet/model';

interface Props {
  check: Check;
  answer: Answer;
  onAnswer(answer: Answer): void;
  disabled: boolean;
  context: Context;
  /** An example answer for an empty value. */
  placeholder?: string;
}

const QUANTITIES: Quantity[] = ['current', 'voltage', 'power', 'resistance'];

/** The inputs of a station, as its kind asks: a value, a quantity of one's own with its value, … */
export function StationInput({ check, answer, onAnswer, disabled, context, placeholder }: Props) {
  const t = useLearnT();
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
  }
}
