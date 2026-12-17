import { defineSubject, type WorksheetGenerator } from '@sdk/index';
import { CARDS } from './cards';
import { GATES_INTRO } from './einfuehrung/gates';
import { EXAMS } from './exams';
import { KV } from './einfuehrung/kv';
import { NUMBERS } from './einfuehrung/numbers';
import { TABLE } from './einfuehrung/table';
import { STATEMENTS } from './statements/generator';
import { OPERATORS_LESSON } from './operators/generator';
import { MORE_OPERATORS_LESSON } from './more-operators/generator';
import { CIRCUITS } from './circuits/generator';
import { PRECEDENCE_LESSON } from './precedence/generator';
import { EXPRESSION_TABLE } from './expression-table/generator';
import { PLACE_VALUES_LESSON } from './place-values/generator';
import { TO_BASE } from './to-base/generator';
import { BIN_OCT_HEX } from './bin-oct-hex/generator';
import { BINARY_ADDITION_LESSON } from './binary-addition/generator';
import { BINARY_SUBTRACTION_LESSON } from './binary-subtraction/generator';
import { SIGNED_LESSON } from './signed/generator';
import { TWOS_ARITHMETIC } from './twos-arithmetic/generator';
import { GRAY_LESSON } from './gray/generator';
import { BCD_LESSON } from './bcd/generator';
import { ROW_INDEX_LESSON } from './row-index/generator';
import { LAWS_LESSON } from './laws/generator';
import { SIMPLIFYING } from './simplifying/generator';
import { DE_MORGAN_LESSON } from './de-morgan/generator';
import { NAND_NOR_LESSON } from './nand-nor/generator';
import { DNF } from './dnf/generator';
import { CANONICAL_DNF } from './canonical-dnf/generator';
import { KNF } from './knf/generator';
import { CANONICAL_KNF } from './canonical-knf/generator';
import { CANONICAL_SWITCH } from './canonical-switch/generator';
import { KV_MAP_LESSON } from './kv-map/generator';
import { KV_DNF } from './kv-dnf/generator';
import { KV_KNF } from './kv-knf/generator';
import { DONT_CARES_LESSON } from './dont-cares/generator';
import { IMPLICANTS_LESSON } from './implicants/generator';
import { QUINE_MCCLUSKEY } from './quine-mccluskey/generator';
import { COVER_TABLE } from './cover-table/generator';
import { TISON_LESSON } from './tison/generator';
import { COST_LESSON } from './cost/generator';
import { SHANNON_LESSON } from './shannon/generator';
import { DESIGN } from './design/generator';

/**
 * Einführung in die Digitaltechnik: statements and gates, numbers in bits, switching algebra, the
 * normal forms, minimising (KV map, Quine–McCluskey, Tison) and a circuit from words.
 * Its task families are D1, D2, …; `npm run new-lesson digital-intro <id>` adds one. Variables
 * are listed most significant first (c, b, a), so a row's index is its number.
 */

/** Every worksheet, one per task family, in the order they are learnt. */
export const WORKSHEETS: WorksheetGenerator[] = [
  STATEMENTS,
  OPERATORS_LESSON,
  MORE_OPERATORS_LESSON,
  CIRCUITS,
  PRECEDENCE_LESSON,
  EXPRESSION_TABLE,
  PLACE_VALUES_LESSON,
  TO_BASE,
  BIN_OCT_HEX,
  BINARY_ADDITION_LESSON,
  BINARY_SUBTRACTION_LESSON,
  SIGNED_LESSON,
  TWOS_ARITHMETIC,
  GRAY_LESSON,
  BCD_LESSON,
  ROW_INDEX_LESSON,
  LAWS_LESSON,
  SIMPLIFYING,
  DE_MORGAN_LESSON,
  NAND_NOR_LESSON,
  DNF,
  CANONICAL_DNF,
  KNF,
  CANONICAL_KNF,
  CANONICAL_SWITCH,
  KV_MAP_LESSON,
  KV_DNF,
  KV_KNF,
  DONT_CARES_LESSON,
  IMPLICANTS_LESSON,
  QUINE_MCCLUSKEY,
  COVER_TABLE,
  TISON_LESSON,
  COST_LESSON,
  SHANNON_LESSON,
  DESIGN,
];

/** The pack's own Einführung, after the shared T1 and T2: the inputs of the logic kinds. */
export const INTRODUCTION: WorksheetGenerator[] = [TABLE, KV, GATES_INTRO, NUMBERS];

/** Every lesson of the pack: its own Einführung and the families. */
export const LESSONS: WorksheetGenerator[] = [...INTRODUCTION, ...WORKSHEETS];

/** The families each family builds on, only the nearest (design/exercise-types.md § D). */
export const BUILDS_ON: Record<string, string[]> = {
  D2: ['D1'],
  D3: ['D2'],
  D4: ['D3'],
  D5: ['D3'],
  D6: ['D5'],
  D8: ['D7'],
  D9: ['D8'],
  D10: ['D9'],
  D11: ['D10'],
  D12: ['D9', 'D10'],
  D13: ['D11', 'D12'],
  D14: ['D9'],
  D15: ['D9'],
  D16: ['D6', 'D7'],
  D17: ['D6'],
  D18: ['D17'],
  D19: ['D17'],
  D20: ['D4', 'D19'],
  D21: ['D18'],
  D22: ['D16', 'D21'],
  D23: ['D21'],
  D24: ['D22', 'D23'],
  D25: ['D24'],
  D26: ['D22'],
  D27: ['D26'],
  D28: ['D24', 'D27'],
  D29: ['D15', 'D27'],
  D30: ['D27'],
  D31: ['D30'],
  D32: ['D31'],
  D33: ['D30'],
  D34: ['D4', 'D27'],
  D35: ['D22'],
  D36: ['D20', 'D27', 'D28', 'D34'],
};

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => `D${from + k}`);

export const DIGITAL_INTRO = defineSubject({
  id: 'digital-intro',
  version: '0.1.0',
  title: { en: 'Introduction to digital technology', de: 'Einführung in die Digitaltechnik' },
  intro: {
    en: 'Statements and gates, numbers in bits, switching algebra and minimising, up to a gate circuit designed from a description. Every task is drawn anew, and every answer is checked by the Quantus engine.',
    de: 'Aussagen und Gatter, Zahlen in Bits, Schaltalgebra und Minimieren, bis zur Gatterschaltung, die du aus einer Beschreibung entwirfst. Jede Aufgabe wird neu gezogen, und jede Antwort prüft die Quantus-Engine.',
  },
  introduction: INTRODUCTION,
  worksheets: WORKSHEETS,
  exams: EXAMS,
  cards: CARDS,
  buildsOn: BUILDS_ON,
  world: 'circuit',
  levels: [
    {
      name: { en: '1 Guided', de: '1 Geführt' },
      meaning: {
        en: 'You choose from options; tables and KV maps come partly filled, with hints.',
        de: 'Du wählst aus Vorschlägen; Tabellen und KV-Diagramme sind teils ausgefüllt, mit Hinweisen.',
      },
    },
    {
      name: { en: '2 Fill in yourself', de: '2 Selbst ausfüllen' },
      meaning: {
        en: 'You fill in the tables, draw the KV blocks and convert on your own.',
        de: 'Du füllst die Tabellen aus, ziehst die KV-Blöcke und rechnest selbst um.',
      },
    },
    {
      name: { en: '3 Design yourself', de: '3 Selbst entwerfen' },
      meaning: {
        en: 'From the text alone: you set up the function, minimise it and build the circuit.',
        de: 'Nur aus dem Text: Du stellst die Funktion auf, minimierst sie und baust die Schaltung.',
      },
    },
    {
      name: { en: '4 Exam', de: '4 Prüfung' },
      meaning: { en: 'Like 3, with no hints, no locks and no solution.', de: 'Wie 3, ohne Hinweise, ohne Sperren und ohne Lösung.' },
    },
  ],
  milestones: [
    {
      id: 'gates',
      sign: '∧',
      title: { en: 'Statements and gates', de: 'Aussagen und Gatter' },
      how: { en: 'Finish D1 to D6: from statements to gates, circuits and tables.', de: 'Schließe D1 bis D6 ab: von Aussagen zu Gattern, Schaltungen und Tabellen.' },
      families: range(1, 6),
    },
    {
      id: 'numbers',
      sign: '₂',
      title: { en: 'Numbers in bits', de: 'Zahlen in Bits' },
      how: { en: 'Finish D7 to D15: bases, adding and subtracting, signs, Gray and BCD.', de: 'Schließe D7 bis D15 ab: Basen, Addieren und Subtrahieren, Vorzeichen, Gray und BCD.' },
      families: range(7, 15),
    },
    {
      id: 'algebra',
      sign: '=',
      title: { en: 'Switching algebra', de: 'Schaltalgebra' },
      how: { en: 'Finish D16 to D20: row index, laws, simplifying, De Morgan, NAND and NOR.', de: 'Schließe D16 bis D20 ab: Zeilenindex, Gesetze, Vereinfachen, De Morgan, NAND und NOR.' },
      families: range(16, 20),
    },
    {
      id: 'forms',
      sign: 'Σ',
      title: { en: 'Normal forms', de: 'Normalformen' },
      how: { en: 'Finish D21 to D25: DNF, KNF and their canonical forms.', de: 'Schließe D21 bis D25 ab: DNF, KNF und ihre kanonischen Formen.' },
      families: range(21, 25),
    },
    {
      id: 'minimising',
      sign: '▦',
      title: { en: 'Minimising', de: 'Minimieren' },
      how: { en: 'Finish D26 to D34: KV maps, don’t cares, prime implicants, Quine–McCluskey, Tison, cost.', de: 'Schließe D26 bis D34 ab: KV-Diagramme, Don’t Cares, Primimplikanten, Quine–McCluskey, Tison, Kosten.' },
      families: range(26, 34),
    },
    {
      id: 'design',
      sign: '⚙',
      title: { en: 'Designing', de: 'Entwerfen' },
      how: { en: 'Finish D35 and D36: Shannon’s expansion and a circuit from a description.', de: 'Schließe D35 und D36 ab: die Shannon-Entwicklung und eine Schaltung aus einer Beschreibung.' },
      families: range(35, 36),
    },
  ],
  // Shown only with the test tools on until it is ready (M11 done, reviewed and checked in the browser).
  debugOnly: true,
});

export default DIGITAL_INTRO;
