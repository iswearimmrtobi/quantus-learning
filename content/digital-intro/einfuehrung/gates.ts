import { gatesStation } from '@sdk/builders';
import { and, functionOf, not, or, v, variables } from '@sdk/logic';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import { GATES } from '../cards';
import { math, t, tex, VARS3 } from '../common';

/**
 * T5 (DT3) Gatter zeichnen (larger screens): how a gate circuit is built in the logic editor: gates
 * from the palette, wires from pin to pin, the switches tried. On a phone the circuit is chosen
 * from three instead.
 */
export function makeGates(random: Random): Worksheet {
  const [c, b, a] = VARS3.map(v);
  const [first, second] = random.shuffle([and(c, b), and(c, a), and(b, a)]);
  const missing = v(VARS3.find((x) => !variables(first).includes(x))!);
  const lamp = or(first, not(missing));
  const f = functionOf(lamp, VARS3, 'f');
  // Two that are not: another product, and the input not negated.
  const others: [string, string] = [tex(or(second, not(missing))), tex(or(first, missing))];
  return {
    id: 'intro-gates',
    family: 'T5',
    title: t('Drawing gates', 'Gatter zeichnen'),
    intro: t('Here you build a gate circuit in the editor.', 'Hier baust du eine Gatterschaltung im Editor.'),
    learn: [
      t('How to place gates from the palette', 'Wie du Gatter aus der Palette setzt'),
      t('How to draw wires from pin to pin', 'Wie du Leitungen von Anschluss zu Anschluss ziehst'),
      t('How to try your circuit with its switches', 'Wie du deine Schaltung mit ihren Schaltern ausprobierst'),
    ],
    scenario: t(`Build the circuit of $f = ${tex(lamp)}$ from gates.`, `Baue die Schaltung von $f = ${tex(lamp)}$ aus Gattern.`),
    parts: [
      {
        title: t('a) The circuit', 'a) Die Schaltung'),
        stations: [
          gatesStation(random, {
            id: 'gates',
            title: t('Build it', 'Bau sie'),
            question: t(
              `Open the editor: the switches $c, b, a$ and the lamp $f$ are there already. Drag an AND, an OR and a NOT from the palette, then draw wires from an output pin to the input pins it drives. Tap a switch to try the circuit, then close the editor and press “Check”. It is ${math(lamp)}.`,
              `Öffne den Editor: Die Schalter $c, b, a$ und die Lampe $f$ sind schon da. Zieh ein UND, ein ODER und ein NICHT aus der Palette, dann Leitungen von einem Ausgang zu den Eingängen, die er speist. Tippe einen Schalter an, um die Schaltung auszuprobieren, dann schließ den Editor und klicke „Prüfen“. Es ist ${math(lamp)}.`,
            ),
            check: { function: f, palette: ['and', 'or', 'not'], example: tex(lamp) },
            others,
            cards: ['gates'],
            hints: [
              t('Start with what is joined last: the OR in front of the lamp.', 'Fang mit dem an, was zuletzt verknüpft wird: dem ODER vor der Lampe.'),
              { text: t('An AND for the product, a NOT for the negated input; both go into the OR.', 'Ein UND für das Produkt, ein NICHT für den negierten Eingang; beide gehen ins ODER.'), card: 'gates' },
              t('Three gates: AND, NOT, OR.', 'Drei Gatter: UND, NICHT, ODER.'),
            ],
            solution: t(`AND and NOT into an OR: ${math(lamp)}.`, `UND und NICHT in ein ODER: ${math(lamp)}.`),
          }),
        ],
      },
    ],
    further: [],
    cards: [GATES],
    spotlights: {
      gates: [
        { place: 'input', text: { en: 'Take a gate from the palette, place it, and wire its inputs and output.', de: 'Nimm ein Gatter aus der Palette, setz es ab und verbinde seine Ein- und Ausgänge.' } },
      ],
    },
  };
}

export const GATES_INTRO: WorksheetGenerator = {
  id: 'intro-gates',
  family: 'T5',
  title: t('Drawing gates', 'Gatter zeichnen'),
  summary: t('Place gates, draw wires, try the switches.', 'Gatter setzen, Leitungen ziehen, Schalter ausprobieren.'),
  given: [{ id: 'any', label: t('Three inputs, three gates', 'Drei Eingänge, drei Gatter') }],
  make: makeGates,
};
