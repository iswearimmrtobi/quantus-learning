import { loop, part, series } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { valueStation, worked } from '@sdk/builders';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, volts } from '@sdk/values';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import { OHM, QUANTITIES, SERIES_CARD } from '../cards';
import { writer } from '@sdk/text';

/**
 * T5 Eine Schaltung zeichnen: the editor of level 3, on a battery feeding a lamp through a series
 * resistor. The lamp's value is not in the text, so it is drawn open; the battery and the lamp are
 * framed and labelled. At level 3, where the drawing (A27) comes first; on larger screens only.
 */

export const SOURCE = 'V';
export const RESISTOR = 'R1';
export const LAMP = 'R2';

export function makeDrawing(random: Random): Worksheet {
  const { u, r1, i } = drawUntil(
    () => ({ u: random.pick([6, 9, 12]), r1: resistor(random, 100, 470), i: random.pick([0.01, 0.015, 0.02, 0.025, 0.03]) }),
    // The lamp unlike the resistor, so a drawing with the lamp open matches one way only.
    (v) => v.u - v.r1 * v.i >= 0.3 * v.u && isNice((v.u - v.r1 * v.i) / v.i, 3) && Math.abs((v.u - v.r1 * v.i) / v.i - v.r1) > 1,
  );
  const r2 = significant((u - r1 * i) / i, 6);
  const say = writer({ u: volts(u), r1: ohms(r1), i: amperes(i) });
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }, { id: 'battery' }),
    series([part({ id: RESISTOR, kind: 'resistor', r: engine(ohms(r1)) }), part({ id: LAMP, kind: 'resistor', r: engine(ohms(r2)) }, { id: 'lamp' })]),
  );
  const names = { U: 'U', R1: 'R_1', R2: 'R_2', I: 'I', U1: 'U_1', U2: 'U_2' };
  const drop = worked('U1', '\\sym{R1} \\cdot \\sym{I}', { R1: ohms(r1), I: amperes(i) }, { names });
  const [battery, lamp] = ['battery', 'lamp'].map((id) => circuit.frames.find((f) => f.id === id)!);
  return {
    id: 'intro-drawing',
    family: 'T5',
    title: { en: 'Drawing a circuit', de: 'Eine Schaltung zeichnen' },
    intro: {
      en: 'From level 3 you draw the circuit first: how the editor works.',
      de: 'Ab Stufe 3 zeichnest du die Schaltung zuerst selbst: So geht der Editor.',
    },
    learn: [
      { en: 'How to draw a circuit in the editor: parts, wires and values', de: 'Wie du im Editor eine Schaltung zeichnest: Bauteile, Leitungen und Werte' },
      { en: 'What to do with a part whose value the text does not give', de: 'Was du mit einem Bauteil machst, dessen Wert der Text nicht nennt' },
      { en: 'How to frame and label the parts that make up one real thing', de: 'Wie du die Bauteile, die ein reales Ding bilden, umrahmst und beschriftest' },
      { en: 'How the worksheet goes on in your drawing, with your names', de: 'Wie das Arbeitsblatt in deiner Zeichnung weitergeht, mit deinen Namen' },
    ],
    scenario: say(
      (v) => `A battery of $${v.u}$ lights a small lamp through a series resistor of $${v.r1}$. A current of $${v.i}$ flows.`,
      (v) => `Eine Batterie mit $${v.u}$ bringt eine kleine Lampe über einen Vorwiderstand von $${v.r1}$ zum Leuchten. Es fließt ein Strom von $${v.i}$.`,
    ),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      open: [LAMP],
      drawNote: {
        en: 'A wire: drag from one terminal to another. The lamp is a resistor without a value: the text gives none.',
        de: 'Eine Leitung: Zieh von einer Klemme zur anderen. Die Lampe ist ein Widerstand ohne Wert: Der Text nennt keinen.',
      },
      frames: [
        { ...battery, label: { en: 'Battery', de: 'Batterie' } },
        { ...lamp, label: { en: 'Lamp', de: 'Lampe' } },
      ],
      frameCards: { battery: 'quantities', lamp: 'ohm' },
      caption: { en: 'Your drawing is the figure now.', de: 'Deine Zeichnung ist jetzt das Schaltbild.' },
    },
    parts: [
      {
        title: { en: 'a) In your drawing', de: 'a) In deiner Zeichnung' },
        task: {
          en: 'Once the drawing is right, the worksheet goes on in it, with your names.',
          de: 'Sobald die Zeichnung stimmt, geht das Arbeitsblatt in ihr weiter, mit deinen Namen.',
        },
        stations: [
          valueStation({
            id: 'voltage',
            title: { en: 'Voltage at the series resistor', de: 'Spannung am Vorwiderstand' },
            question: { en: 'What voltage is there across the series resistor?', de: 'Welche Spannung liegt am Vorwiderstand?' },
            check: { part: RESISTOR, quantity: 'voltage' },
            cards: ['ohm'],
            hints: [
              { en: 'What do you know about the series resistor?', de: 'Was weißt du über den Vorwiderstand?' },
              { text: { en: 'Its resistance, and the current through it: the same everywhere in series.', de: 'Seinen Widerstand, und den Strom durch ihn: In Reihe überall derselbe.' }, card: 'series' },
              { text: { en: '$U = R \\cdot I$', de: '$U = R \\cdot I$' }, card: 'ohm' },
            ],
            solution: say(
              (v) => `$U = ${v.r1} \\cdot ${v.i}$`,
              (v) => `$U = ${v.r1} \\cdot ${v.i}$`,
            ),
            working: [drop],
          }),
          valueStation({
            id: 'lamp',
            title: { en: 'Resistance of the lamp', de: 'Widerstand der Lampe' },
            question: { en: 'What resistance does the lamp have?', de: 'Welchen Widerstand hat die Lampe?' },
            check: { part: LAMP, quantity: 'resistance' },
            after: ['voltage'],
            cards: ['series'],
            hints: [
              { en: 'What voltage is left for the lamp?', de: 'Welche Spannung bleibt für die Lampe?' },
              { text: { en: 'The battery’s voltage less the drop at the series resistor.', de: 'Die Spannung der Batterie minus den Abfall am Vorwiderstand.' }, card: 'series' },
              { text: { en: 'Then $R = \\frac{U}{I}$ at the lamp.', de: 'Dann $R = \\frac{U}{I}$ an der Lampe.' }, card: 'ohm' },
            ],
            solution: { en: 'The lamp’s voltage divided by the current.', de: 'Die Spannung der Lampe geteilt durch den Strom.' },
            working: [
              drop,
              worked('U2', '\\sym{U} - \\sym{U1}', { U: volts(u) }, { names }),
              worked('R2', '\\frac{\\sym{U2}}{\\sym{I}}', { I: amperes(i) }, { names }),
            ],
          }),
        ],
      },
    ],
    further: [],
    cards: [QUANTITIES, OHM, SERIES_CARD],
    level: 3,
    spotlights: {
      draw: [
        { place: 'palette', until: 'grabbed', text: { en: 'Drag the parts from here.', de: 'Zieh die Bauteile von hier ins Bild.' } },
        { place: 'canvas', from: 'placed', text: { en: 'Build the circuit here: a wire runs from terminal to terminal.', de: 'Baue die Schaltung hier: Eine Leitung geht von Klemme zu Klemme.' } },
      ],
    },
  };
}

export const DRAWING: WorksheetGenerator = {
  id: 'intro-drawing',
  family: 'T5',
  title: { en: 'Drawing a circuit', de: 'Eine Schaltung zeichnen' },
  summary: { en: 'Build a circuit from a text: parts, wires, values and names.', de: 'Eine Schaltung nach Text aufbauen: Bauteile, Leitungen, Werte und Namen.' },
  given: [{ id: 'any', label: { en: 'Battery, resistor and lamp', de: 'Batterie, Widerstand und Lampe' } }],
  make: makeDrawing,
};
