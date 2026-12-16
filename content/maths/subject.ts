import { defineSubject, type WorksheetGenerator } from '@sdk/index';
import { CARDS } from './cards';
import { LINEAR_EQUATIONS } from './linear-equations/generator';
import { REARRANGING } from './rearranging/generator';

/** Every worksheet, one per task family, in the order they are learnt. */
export const WORKSHEETS: WorksheetGenerator[] = [LINEAR_EQUATIONS, REARRANGING];

/** Mathematics: the pilot of a second subject, shown only with the test tools on. */
export const MATHS = defineSubject({
  id: 'maths',
  version: '0.1.0',
  title: { en: 'Mathematics', de: 'Mathematik' },
  intro: {
    en: 'Equations from everyday tasks: set up, solved and checked. Every task is drawn anew with its own values, and every answer is checked by the Quantus engine.',
    de: 'Gleichungen aus Alltagsaufgaben: aufgestellt, gelöst und geprüft. Jede Aufgabe wird mit eigenen Werten neu gezogen, und jede Antwort prüft die Quantus-Engine.',
  },
  introduction: [],
  worksheets: WORKSHEETS,
  exams: [],
  cards: CARDS,
  // Rearranging a formula is solving an equation, in symbols.
  buildsOn: { M2: ['M1'] },
  world: 'plot',
  levels: [
    {
      name: { en: '1 Guided', de: '1 Geführt' },
      meaning: { en: 'You pick what the text gives and choose the equation from three.', de: 'Du ordnest zu, was der Text angibt, und wählst die Gleichung aus dreien.' },
    },
    {
      name: { en: '2 Calculate yourself', de: '2 Selbst rechnen' },
      meaning: { en: 'You write down what is given and asked and do the calculating yourself.', de: 'Du schreibst Gegebenes und Gesuchtes selbst auf und rechnest selbst.' },
    },
    {
      name: { en: '3 Set up yourself', de: '3 Selbst aufstellen' },
      meaning: { en: 'On top of that you set up the equation yourself.', de: 'Dazu stellst du die Gleichung selbst auf.' },
    },
    {
      name: { en: '4 Exam', de: '4 Prüfung' },
      meaning: { en: 'Like 3, with no hints, no locks and no solution.', de: 'Wie 3, ohne Hinweise, ohne Sperren und ohne Lösung.' },
    },
  ],
  milestones: [
    {
      id: 'equations',
      sign: '=',
      title: { en: 'Equations', de: 'Gleichungen' },
      how: { en: 'Finish linear equations and rearranging formulas.', de: 'Schließe Lineare Gleichungen und Formeln umstellen ab.' },
      families: ['M1', 'M2'],
    },
  ],
  debugOnly: true,
});

export default MATHS;
