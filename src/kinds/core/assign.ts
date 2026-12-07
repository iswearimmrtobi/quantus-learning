import { checkAssign } from '../../worksheet/answers';
import { namesOf } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { localValue } from './numbers';

const TYPED_GIVEN = {
  en: 'Write down what the text gives, a line each, such as $U = 12\\,\\mathrm{V}$.',
  de: 'Schreibe auf, was der Text gibt, eine Zeile je Wert, etwa $U = 12\\,\\mathrm{V}$.',
};

/** A5: each value from the text goes to a symbol; chips on level 1, typed lines (`given`) above. */
export const assignKind: StationKindDef<'assign', Record<string, string>> = {
  type: 'assign',
  code: 'A5',
  group: 'core',
  empty: () => ({}),
  ready: (wanted, chosen) => wanted.items.every((_, index) => chosen[index]),
  check: (wanted, chosen) => checkAssign(wanted.items, chosen),
  rightAnswer: (wanted) => Object.fromEntries(wanted.items.map((item, index) => [index, item.answers[0]])),
  solutionValue: (wanted, _, __, language) =>
    // Each value with the first symbol it may go to.
    wanted.items.map((item) => `${localValue(item.value, language)} \\to ${wanted.symbols.find((s) => s.id === item.answers[0])?.symbol ?? '?'}`).join(',\\quad '),
  forLevel(station, wanted, { view }) {
    if (view.level < 2) return station;
    const items = wanted.items.map((item) => {
      const named = wanted.symbols.find((s) => s.id === item.answers[0])!;
      return { id: named.id, value: item.value, names: namesOf(named), ...(item.currency ? { currency: true } : {}) };
    });
    return { ...station, question: TYPED_GIVEN, placeholder: 'U = 12\\,\\mathrm{V}', check: { type: 'given', items } };
  },
};
