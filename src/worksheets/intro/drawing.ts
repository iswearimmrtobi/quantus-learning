import { loop, part, series } from '../../generate/circuit';
import type { Random } from '../../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, volts } from '../../generate/values';
import type { Worksheet, WorksheetGenerator } from '../../worksheet/model';
import { OHM, QUANTITIES, SERIES_CARD } from '../cards';
import { PLACEHOLDER } from '../common';
import { writer } from '../text';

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
  const [battery, lamp] = ['battery', 'lamp'].map((id) => circuit.frames.find((f) => f.id === id)!);
  return {
    id: 'intro-drawing',
    family: 'T5',
    title: { en: 'Drawing a circuit', de: 'Eine Schaltung zeichnen' },
    intro: {
      en: 'From level 3 you draw the circuit from the text first, then the worksheet goes on in your drawing. Here is how the editor works.',
      de: 'Ab Stufe 3 zeichnest du die Schaltung zuerst selbst aus dem Text, dann geht das Arbeitsblatt in deiner Zeichnung weiter. Hier lernst du den Editor kennen.',
    },
    scenario: say(
      (v) => `A battery of $${v.u}$ lights a small lamp through a series resistor of $${v.r1}$. A current of $${v.i}$ flows.`,
      (v) => `Eine Batterie mit $${v.u}$ bringt eine kleine Lampe über einen Vorwiderstand von $${v.r1}$ zum Leuchten. Es fließt ein Strom von $${v.i}$.`,
    ),
    circuit: circuit.elements,
    open: [LAMP],
    drawNote: {
      en: 'How: drag a part from the palette onto the grid. Drag from a terminal to another to draw a wire. Double-click a part to give it its value and name. Drag across free space to select parts, then “Frame around selection” and choose its label. The lamp is a resistor without a value: the text gives none.',
      de: 'So geht’s: Zieh ein Bauteil aus der Palette auf die Fläche. Zieh von einer Klemme zur anderen, um eine Leitung zu zeichnen. Doppelklick auf ein Bauteil gibt ihm Wert und Namen. Zieh über freie Fläche, um Bauteile zu wählen, dann „Rahmen um Auswahl“ und wähle seine Beschriftung. Die Lampe ist ein Widerstand ohne Wert: Der Text nennt keinen.',
    },
    frames: [
      { ...battery, label: { en: 'Battery', de: 'Batterie' } },
      { ...lamp, label: { en: 'Lamp', de: 'Lampe' } },
    ],
    frameCards: { battery: 'quantities', lamp: 'ohm' },
    caption: { en: 'Your drawing is the figure now.', de: 'Deine Zeichnung ist jetzt das Schaltbild.' },
    parts: [
      {
        title: { en: 'a) In your drawing', de: 'a) In deiner Zeichnung' },
        task: {
          en: 'Once the drawing is right, the worksheet goes on in it, with your names.',
          de: 'Sobald die Zeichnung stimmt, geht das Arbeitsblatt in ihr weiter, mit deinen Namen.',
        },
        stations: [
          {
            id: 'voltage',
            kind: 'A10',
            title: { en: 'Voltage at the series resistor', de: 'Spannung am Vorwiderstand' },
            question: { en: 'What voltage is there across the series resistor?', de: 'Welche Spannung liegt am Vorwiderstand?' },
            check: { type: 'value', part: RESISTOR, quantity: 'voltage' },
            placeholder: PLACEHOLDER.voltage,
            cards: ['ohm'],
            hints: [
              { text: { en: 'What do you know about the series resistor?', de: 'Was weißt du über den Vorwiderstand?' } },
              { text: { en: 'Its resistance, and the current through it: the same everywhere in series.', de: 'Seinen Widerstand, und den Strom durch ihn: In Reihe überall derselbe.' }, card: 'series' },
              { text: { en: '$U = R \\cdot I$', de: '$U = R \\cdot I$' }, card: 'ohm' },
            ],
            solution: say(
              (v) => `$U = ${v.r1} \\cdot ${v.i}$`,
              (v) => `$U = ${v.r1} \\cdot ${v.i}$`,
            ),
          },
          {
            id: 'lamp',
            kind: 'A10',
            title: { en: 'Resistance of the lamp', de: 'Widerstand der Lampe' },
            question: { en: 'What resistance does the lamp have?', de: 'Welchen Widerstand hat die Lampe?' },
            check: { type: 'value', part: LAMP, quantity: 'resistance' },
            placeholder: PLACEHOLDER.resistance,
            after: ['voltage'],
            cards: ['series'],
            hints: [
              { text: { en: 'What voltage is left for the lamp?', de: 'Welche Spannung bleibt für die Lampe?' } },
              { text: { en: 'The battery’s voltage less the drop at the series resistor.', de: 'Die Spannung der Batterie minus den Abfall am Vorwiderstand.' }, card: 'series' },
              { text: { en: 'Then $R = \\frac{U}{I}$ at the lamp.', de: 'Dann $R = \\frac{U}{I}$ an der Lampe.' }, card: 'ohm' },
            ],
            solution: { en: 'The lamp’s voltage divided by the current.', de: 'Die Spannung der Lampe geteilt durch den Strom.' },
          },
        ],
      },
    ],
    further: [],
    cards: [QUANTITIES, OHM, SERIES_CARD],
    level: 3,
  };
}

export const DRAWING: WorksheetGenerator = {
  id: 'intro-drawing',
  family: 'T5',
  title: { en: 'Drawing a circuit', de: 'Eine Schaltung zeichnen' },
  given: [{ id: 'any', label: { en: 'Battery, resistor and lamp', de: 'Batterie, Widerstand und Lampe' } }],
  make: makeDrawing,
};
