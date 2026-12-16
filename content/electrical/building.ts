import type { EditorElement, EditorKind } from '@quantus/circuit/model';
import type { Both } from '@sdk/text';
import type { ChoiceOption, Hint, Plot, Requirement, Slider, Station, ValueCheck, WorkingStep } from '@sdk/model';

/** What the stations that work with the circuit (A15, A19) share across the families. */

interface Build {
  id: string;
  title: Both;
  question: Both;
  /** The parts the task gives, placed where the figure has them, without wires. */
  start: EditorElement[];
  palette: EditorKind[];
  requirements: Requirement[];
  /** A circuit that meets them: the figure's, mostly. */
  example: EditorElement[];
  hints: [Hint, Hint, Hint];
  solution: Both;
  cards?: string[];
  after?: string[];
  /**
   * Offered where the editor is not (design/exercise-types.md § F): the circuit that meets the
   * requirements chosen among small pictures (A1).
   */
  choose: { question: Both; options: ChoiceOption[] };
}

/** The parts of a circuit without its wires: what a learner gets to wire up. */
export const withoutWires = (elements: EditorElement[]) => elements.filter((e) => e.kind !== 'wire');

/**
 * A15: build a circuit to its requirements in the full editor, on a desktop or a tablet; on a
 * phone, choose the one that meets them (A1).
 */
export function buildStation(o: Build): Station {
  const { choose, start, palette, requirements, example, ...station } = o;
  return {
    ...station,
    kind: 'A15',
    check: { type: 'build', start, palette, requirements, example },
    devices: ['desktop', 'tablet'],
    instead: {
      id: o.id,
      kind: 'A1',
      title: o.title,
      question: choose.question,
      check: { type: 'choice', options: choose.options },
      hints: o.hints,
      solution: o.solution,
      cards: o.cards,
      after: o.after,
    },
  };
}

interface Explore {
  id: string;
  title: Both;
  question: Both;
  slider: Slider;
  plot: Plot;
  /** What is asked once the learner has explored: a value read off. */
  check: ValueCheck;
  placeholder?: string;
  /** How the value is worked out instead of read off. */
  working?: WorkingStep[];
  hints: [Hint, Hint, Hint];
  solution: Both;
  cards?: string[];
  after?: string[];
}

/** A19: a slider that moves the figure, with the plot of what it changes, then a value asked. */
export function exploreStation(o: Explore): Station {
  const { check, ...station } = o;
  return { ...station, kind: 'A19', check: { type: 'value', ...check } };
}

/** A step for a slider: about a hundredth of its range, rounded to one significant digit. */
export const sliderStep = (min: number, max: number) => Number(((max - min) / 100).toPrecision(1));
