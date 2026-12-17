import type { Random } from '@sdk/random';
import { examPart, type ExamGenerator } from '@sdk/exam';
import type { Both } from '@sdk/text';
import * as design from '../design/generator';
import * as nandNor from '../nand-nor/generator';

/** A rule of the greenhouse controller: its output, the inputs said in words, and the rule. */
interface Rule {
  id: string;
  output: string;
  text: Both;
  expression: string;
}

const RULES: Rule[] = [
  {
    id: 'vent',
    output: 'h',
    text: {
      en: 'The roof hatch opens, $h = 1$, when it is too warm ($c$) or too humid ($a$), but never while it rains ($b$).',
      de: 'Die Dachklappe öffnet, $h = 1$, wenn es zu warm ($c$) oder zu feucht ($a$) ist, aber nie, solange es regnet ($b$).',
    },
    expression: '(c \\lor a) \\land \\lnot b',
  },
  {
    id: 'heater',
    output: 'w',
    text: {
      en: 'The heater runs, $w = 1$, when it is too cold ($c$) and the door is shut ($b$ is 1 while it is open), or when it is too cold and the frost guard is on ($a$).',
      de: 'Die Heizung läuft, $w = 1$, wenn es zu kalt ist ($c$) und die Tür zu ist ($b$ ist 1, solange sie offen ist), oder wenn es zu kalt ist und der Frostschutz an ist ($a$).',
    },
    expression: 'c \\land \\lnot b \\lor c \\land a',
  },
  {
    id: 'sprinkler',
    output: 's',
    text: {
      en: 'The sprinklers run, $s = 1$, when the soil is dry ($b$) and it does not rain ($c$), or when the soil is dry and the timer is on ($a$).',
      de: 'Die Sprinkler laufen, $s = 1$, wenn der Boden trocken ist ($b$) und es nicht regnet ($c$), oder wenn der Boden trocken ist und die Zeitschaltuhr an ist ($a$).',
    },
    expression: 'b \\land \\lnot c \\lor b \\land a',
  },
];

/**
 * Gewächshaus (design/exercise-types.md § E): a rule of a greenhouse controller in words: a) its
 * truth table and minimal DNF (D36), b) the same rule built from NAND chips only (D20), c) the
 * gate inputs of its two-level circuit (D36).
 */
export const GREENHOUSE: ExamGenerator = {
  id: 'greenhouse',
  title: { en: 'Greenhouse', de: 'Gewächshaus' },
  families: ['D36', 'D20', 'D36'],
  make(random: Random) {
    const rule = random.pick(RULES);
    const words = design.DESIGN.sheet(design.makeDesign(random, 'any', { id: rule.id, inputs: ['c', 'b', 'a'], output: rule.output, text: rule.text, expression: rule.expression }));
    const a = examPart(
      'a',
      { en: 'Set up the truth table of the rule, and minimise it.', de: 'Stellen Sie die Wahrheitstabelle der Regel auf und minimieren Sie sie.' },
      words,
      ['table', 'blocks', 'minimal'],
    );
    const b = examPart(
      'b',
      { en: 'Only NAND chips are in stock. Build the rule from them.', de: 'Es sind nur NAND-Bausteine vorrätig. Bauen Sie die Regel daraus auf.' },
      nandNor.NAND_NOR_LESSON.sheet(nandNor.makeNandNor(random, 'nand', { id: rule.id, text: rule.text, output: rule.output, expression: rule.expression })),
      ['written', 'board'],
    );
    const c = examPart(
      'c',
      {
        en: 'What does the two-level circuit of the minimal DNF cost, in gate inputs? (The NAND circuit of b) has as many, NOTs not counted.)',
        de: 'Was kostet die zweistufige Schaltung der minimalen DNF, in Gattereingängen? (Die NAND-Schaltung aus b) hat ebenso viele, NICHT nicht gezählt.)',
      },
      words,
      ['cost'],
    );
    return {
      id: 'greenhouse',
      title: { en: 'Greenhouse', de: 'Gewächshaus' },
      scenario: {
        en: `A greenhouse gets a small controller from switching gates. ${rule.text.en}`,
        de: `Ein Gewächshaus bekommt eine kleine Steuerung aus Gattern. ${rule.text.de}`,
      },
      parts: [a, b, c],
    };
  },
};
