import { describe, expect, it } from 'vitest';
import { buildPack, formatIssue } from '../format/build';
import { examplePack } from '../format/example-pack';
import { loadEngineNow } from '../test/engine';
import { sheetChecks, SEEDS } from '../test/family-tests';
import { makeExam } from '../worksheet/sheet';
import { DRAWING } from './draw';
import { checkPack, subjectOf } from './pack';

loadEngineNow();

/** The example pack with an exam of two parts on Ohm's law: b) takes a)'s voltage, and its resistance from a)'s answer. */
function examPack() {
  const files = examplePack();
  files['pack.yaml'] = String(files['pack.yaml']).replace('lessons: [ohm]\n', 'lessons: [ohm]\nexams: [desk]\n');
  files['exams/desk.yaml'] = `id: desk
parts:
  a:
    lesson: ohm
    variant: ui
    scenario: { voltages: [12], current: 0.5..2 step 0.5 }
    stations: [given, asked, asks]
  b:
    lesson: ohm
    variant: ur
    scenario: { voltages: [6, 9], current: 1..3 step 0.5 }
    with: { u: a.u }
    carry: { r: a.asks }
    continues: a
    stations: [given, asked, asks]
    text: text.b
  c:
    lesson: ohm
    variant: ui
    scenario: toaster
    stations: [given, asked, asks]
  d:
    lesson: ohm
    variant: ui
    scenario: toaster
    values: { u: { is: 200, unit: V, symbol: U }, r_cord: { is: 2, unit: Ω, symbol: R_c } }
    circuit:
      loop:
        - { id: U, kind: voltageSource, u: u }
        - { id: Rc, kind: resistor, r: r_cord, open: true }
        - { id: R, kind: resistor, r: r }
    given: [i]
    stations: [given, asked, asks]
`;
  const texts = {
    en: 'desk:\n  title: The desk lamp\n  story: A desk lamp on a lab supply.\n  task: { a: Its resistance., b: Its current., c: A toaster., d: On its cord. }\n  text: { b: "The lamp of a) at {u}, its resistance {r}." }\n  scenario:\n    a: { setting: A lamp., source: Supply, device: the lamp }\n    b: { setting: The same lamp., source: Supply, device: the lamp }\n',
    de: 'desk:\n  title: Die Schreibtischlampe\n  story: Eine Schreibtischlampe am Labornetzteil.\n  task: { a: Ihr Widerstand., b: Ihr Strom., c: Ein Toaster., d: An seiner Schnur. }\n  text: { b: "Die Lampe aus a) an {u}, ihr Widerstand {r}." }\n  scenario:\n    a: { setting: Eine Lampe., source: Netzteil, device: die Lampe }\n    b: { setting: Dieselbe Lampe., source: Netzteil, device: die Lampe }\n',
  };
  for (const language of ['de', 'en'] as const) files[`locales/${language}.yaml`] = String(files[`locales/${language}.yaml`]).replace(/\nbook:\n/, `\n${texts[language]}book:\n`);
  const built = buildPack(files, 'electrical');
  if (!built.pack) throw new Error(built.errors.map(formatIssue).join('\n'));
  return subjectOf(checkPack(JSON.parse(JSON.stringify(built.pack))), DRAWING);
}

const SUBJECT = examPack();
const EXAM = SUBJECT.exams[0];

describe('an exam of the format 2', () => {
  it('adds values and a circuit of its own to the scenario a part draws, and lists only its given', () => {
    const d = makeExam(EXAM, 'lamp').parts[3];
    const circuit = d.worksheet.figure!.circuit;
    expect(circuit.find((e) => e.id === 'U')!.u).toBe('200V');
    expect(circuit.find((e) => e.id === 'Rc')!.r).toBe('2\\Omega');
    const given = d.worksheet.parts[0].stations.find((st) => st.id === 'given')!.check;
    expect(given.type === 'assign' && given.items.length).toBe(1);
  });

  it("draws a scenario of the lesson named by its id, with the lesson's texts", () => {
    const c = makeExam(EXAM, 'lamp').parts[2];
    expect(c.worksheet.scenario.en).toMatch(/^A toaster browns two slices of bread with its heating element\./);
  });

  it('draws its parts from its lessons in its own scenarios, bound to earlier parts', () => {
    const exam = makeExam(EXAM, 'lamp');
    expect(exam.title.en).toBe('The desk lamp');
    expect(exam.scenario.de).toBe('Eine Schreibtischlampe am Labornetzteil.');
    const [a, b] = exam.parts;
    expect(a.task.en).toBe('Its resistance.');
    expect(a.worksheet.parts[0].stations.map((s) => s.id)).toEqual(['given', 'asked', 'asks']);
    expect(a.worksheet.scenario.en).toMatch(/^A lamp\. The lamp runs at \$12\\,\\mathrm\{V\}\$/);
    // b) runs at a)'s voltage, its resistance a)'s, and takes the learner's answer there while it is wrong.
    expect(b.worksheet.scenario).toEqual({ en: 'The lamp of a) at $12\\,\\mathrm{V}$, its resistance $R$ from a).', de: 'Die Lampe aus a) an $12\\,\\mathrm{V}$, ihr Widerstand $R$ aus a).' });
    expect(b.carries).toEqual([{ from: 0, station: 'asks', element: 'R', field: 'r' }]);
    expect(b.startsFrom).toBe(0);
    expect(b.worksheet.figure?.open).toContain('R');
    const rOf = (k: number) => exam.parts[k].worksheet.figure!.circuit.find((e) => e.id === 'R')!.r;
    expect(rOf(1)).toBe(rOf(0));
    expect(b.worksheet.parts[0].stations.map((s) => s.id)).toEqual(['given', 'asked', 'asks']);
  });

  it('draws the same exam from the same seed', () => {
    for (const seed of SEEDS) expect(JSON.stringify(makeExam(EXAM, seed))).toBe(JSON.stringify(makeExam(EXAM, seed)));
  });
});

describe.each(SEEDS.slice(0, 3).flatMap((seed) => makeExam(EXAM, seed).parts.map((part) => [`?seed=${seed} ${part.letter})`, part.worksheet] as const)))('%s', (_, worksheet) => sheetChecks(worksheet));
