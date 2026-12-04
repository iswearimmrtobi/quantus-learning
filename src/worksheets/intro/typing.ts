import { loop, part, series } from '../../generate/circuit';
import type { Random } from '../../generate/random';
import { amperes, drawUntil, engine, isNice, ohms, resistor, significant, volts } from '../../generate/values';
import type { Worksheet, WorksheetGenerator } from '../../worksheet/model';
import { OHM, QUANTITIES, SERIES_CARD, UNITS } from '../cards';
import { askedStation, givenStation, ownStation, PLACEHOLDER } from '../common';
import { writer } from '../text';

/**
 * T2 Formeln eintippen: the typed lines of Gegeben and Gesucht, an index, a fraction, an equation
 * checked by Quantus, and an own intermediate result, on two resistors in series. At level 2, where
 * the lines are typed.
 */

export const SOURCE = 'U';
export const R1 = 'R1';
export const R2 = 'R2';

/** How to type in a math field, said where the first lines are asked. */
const TYPING = {
  en: 'Each value on a line of its own: type $U = 12\\,\\mathrm{V}$, Enter starts the next line, Backspace in an empty line takes it away. An index comes after _: R_1 gives $R_1$; the arrow key → leaves it. For Ω type Ohm.',
  de: 'Jeder Wert auf einer eigenen Zeile: Tippe $U = 12\\,\\mathrm{V}$, Enter beginnt die nächste Zeile, Rücktaste in einer leeren Zeile nimmt sie weg. Ein Index kommt nach _: R_1 ergibt $R_1$; die Pfeiltaste → verlässt ihn. Für Ω tippst du Ohm.',
};

export function makeTyping(random: Random): Worksheet {
  const { u, r1, r2 } = drawUntil(
    () => ({ u: random.pick([9, 12, 24]), r1: resistor(random, 100, 470), r2: resistor(random, 100, 470) }),
    (v) => v.r1 !== v.r2 && isNice(v.u / (v.r1 + v.r2), 3) && isNice((v.u * v.r1) / (v.r1 + v.r2), 3),
  );
  const i = significant(u / (r1 + r2), 3);
  const say = writer({ u: volts(u), r1: ohms(r1), r2: ohms(r2), i: amperes(i) });
  const circuit = loop(
    part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }, { id: 'supply' }),
    series([part({ id: R1, kind: 'resistor', r: engine(ohms(r1)) }), part({ id: R2, kind: 'resistor', r: engine(ohms(r2)) })]),
  );
  const supply = circuit.frames.find((f) => f.id === 'supply')!;
  const [u0, r1v, r2v] = [say((v) => v.u, (v) => v.u), say((v) => v.r1, (v) => v.r1), say((v) => v.r2, (v) => v.r2)];
  return {
    id: 'intro-typing',
    family: 'T2',
    title: { en: 'Typing lines and formulas', de: 'Formeln eintippen' },
    intro: {
      en: 'From level 2 you type what is given and asked, and formulas.',
      de: 'Ab Stufe 2 tippst du Gegebenes, Gesuchtes und Formeln selbst.',
    },
    learn: [
      { en: 'How to type what is given and asked, one value per line', de: 'Wie du Gegebenes und Gesuchtes eintippst, jeden Wert auf einer eigenen Zeile' },
      { en: 'How to type an index, a fraction and a unit such as Ω', de: 'Wie du einen Index, einen Bruch und eine Einheit wie Ω tippst' },
      { en: 'How to write a formula that Quantus checks: any form that is right counts', de: 'Wie du eine Formel schreibst, die Quantus prüft: Jede Form, die stimmt, zählt' },
      { en: 'How to calculate on with a result of your own', de: 'Wie du mit einem eigenen Zwischenergebnis weiterrechnest' },
    ],
    scenario: say(
      (v) => `A power supply of $${v.u}$ feeds two resistors in series, $R_1 = ${v.r1}$ and $R_2 = ${v.r2}$.`,
      (v) => `Ein Netzteil mit $${v.u}$ speist zwei Widerstände in Reihe, $R_1 = ${v.r1}$ und $R_2 = ${v.r2}$.`,
    ),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [{ ...supply, label: { en: 'Power supply', de: 'Netzteil' } }],
      frameCards: { supply: 'quantities' },
      caption: { en: 'Type the names as the task writes them: $U$, $R_1$, $R_2$.', de: 'Tippe die Namen so, wie die Aufgabe sie schreibt: $U$, $R_1$, $R_2$.' },
    },
    parts: [
      {
        title: { en: 'a) Given and asked, typed', de: 'a) Gegeben und gesucht, getippt' },
        task: TYPING,
        stations: [
          givenStation([
            { id: 'u', symbol: 'U', value: u0 },
            { id: 'r1', symbol: 'R_1', value: r1v },
            { id: 'r2', symbol: 'R_2', value: r2v },
          ]),
          askedStation(
            [
              { id: 'I', symbol: 'I' },
              { id: 'u1', symbol: 'U_1' },
            ],
            ['given'],
          ),
        ],
      },
      {
        title: { en: 'b) A formula, then the values', de: 'b) Eine Formel, dann die Werte' },
        task: {
          en: 'Write the formula for the current, then calculate the current and the voltage $U_1$ across $R_1$. A fraction: type / and the part after it goes below the line.',
          de: 'Schreibe die Formel für den Strom, dann berechne den Strom und die Spannung $U_1$ an $R_1$. Ein Bruch: Tippe /, und was danach kommt, steht unter dem Strich.',
        },
        stations: [
          {
            id: 'equation',
            kind: 'A9',
            title: { en: 'The formula for $I$', de: 'Die Formel für $I$' },
            question: {
              en: 'Write $I$ as a formula of $U$, $R_1$ and $R_2$. Quantus checks it: any form that is right counts, such as $U = I \\cdot (R_1 + R_2)$.',
              de: 'Schreibe $I$ als Formel aus $U$, $R_1$ und $R_2$. Quantus prüft sie: Jede Form, die stimmt, zählt, etwa auch $U = I \\cdot (R_1 + R_2)$.',
            },
            check: { type: 'equation', expected: ['I = \\frac{U}{R_{1} + R_{2}}'], values: { U: String(u), R_1: String(r1), R_2: String(r2) } },
            placeholder: 'I = \\frac{U}{R}',
            after: ['asked'],
            cards: ['series'],
            hints: [
              { text: { en: 'In series, what resistance does the supply see?', de: 'Welchen Widerstand sieht das Netzteil bei einer Reihenschaltung?' }, card: 'series' },
              { text: { en: 'The sum $R_1 + R_2$; then Ohm’s law.', de: 'Die Summe $R_1 + R_2$; dann das ohmsche Gesetz.' }, card: 'ohm' },
              { text: { en: 'Type I=U/, then R_1+R_2 below the line; the arrow key → leaves an index or the fraction.', de: 'Tippe I=U/, dann R_1+R_2 unter den Strich; die Pfeiltaste → verlässt einen Index oder den Bruch.' } },
            ],
            solution: { en: '$I = \\frac{U}{R_1 + R_2}$', de: '$I = \\frac{U}{R_1 + R_2}$' },
          },
          {
            id: 'current',
            kind: 'A10',
            title: { en: 'Current $I$', de: 'Strom $I$' },
            question: { en: 'What current flows?', de: 'Welcher Strom fließt?' },
            check: { type: 'value', part: R1, quantity: 'current' },
            placeholder: PLACEHOLDER.current,
            after: ['equation'],
            cards: ['ohm'],
            hints: [
              { text: { en: 'Put the values into your formula.', de: 'Setze die Werte in deine Formel ein.' } },
              { text: { en: 'Add the resistances first.', de: 'Addiere zuerst die Widerstände.' }, card: 'series' },
              { text: { en: '$I = \\frac{U}{R_1 + R_2}$', de: '$I = \\frac{U}{R_1 + R_2}$' } },
            ],
            solution: say(
              (v) => `$I = \\frac{${v.u}}{${v.r1} + ${v.r2}}$`,
              (v) => `$I = \\frac{${v.u}}{${v.r1} + ${v.r2}}$`,
            ),
          },
          {
            id: 'voltage',
            kind: 'A10',
            title: { en: 'Voltage $U_1$', de: 'Spannung $U_1$' },
            question: { en: 'What voltage is there across $R_1$?', de: 'Welche Spannung liegt an $R_1$?' },
            check: { type: 'value', part: R1, quantity: 'voltage' },
            placeholder: PLACEHOLDER.voltage,
            after: ['current'],
            cards: ['ohm'],
            hints: [
              { text: { en: 'The current through $R_1$ is known now.', de: 'Der Strom durch $R_1$ ist jetzt bekannt.' } },
              { text: { en: "Ohm's law at $R_1$ alone.", de: 'Das ohmsche Gesetz an $R_1$ allein.' }, card: 'ohm' },
              { text: { en: '$U_1 = R_1 \\cdot I$', de: '$U_1 = R_1 \\cdot I$' } },
            ],
            solution: say(
              (v) => `$U_1 = ${v.r1} \\cdot ${v.i}$`,
              (v) => `$U_1 = ${v.r1} \\cdot ${v.i}$`,
            ),
          },
          {
            ...ownStation(['given']),
            question: {
              en: 'Here you check any value on your own way: choose a part and a quantity, such as the voltage across $R_2$, and type what you got.',
              de: 'Hier prüfst du einen beliebigen Wert auf deinem eigenen Weg: Wähle ein Bauteil und eine Größe, etwa die Spannung an $R_2$, und tippe, was du heraushast.',
            },
          },
        ],
      },
    ],
    further: [],
    cards: [QUANTITIES, OHM, SERIES_CARD, UNITS],
    level: 2,
    spotlights: {
      given: [
        { place: 'task', text: { en: 'The values are in the task.', de: 'Die Werte stehen in der Aufgabe.' } },
        { place: 'input', text: { en: 'A line per value, such as U = 24 V; Enter for the next.', de: 'Schreibe eine Zeile je Wert, etwa U = 24 V; Enter beginnt die nächste.' } },
      ],
      asked: [
        { place: 'input', text: { en: 'Only the names, a line each: I, then U_1.', de: 'Hier nur die Namen, einen je Zeile: I, dann U_1.' } },
      ],
      equation: [
        { place: 'input', text: { en: 'Type / for a fraction; the arrow key → leaves it.', de: 'Tippe / für einen Bruch; die Pfeiltaste → verlässt ihn.' } },
      ],
      own: [
        { place: 'input', text: { en: 'Choose a part and a quantity, then type your value.', de: 'Wähle ein Bauteil und eine Größe, dann tippe deinen Wert.' } },
      ],
    },
  };
}

export const TYPING_LESSON: WorksheetGenerator = {
  id: 'intro-typing',
  family: 'T2',
  title: { en: 'Typing lines and formulas', de: 'Formeln eintippen' },
  summary: { en: 'Given and asked as typed lines, fractions and indices, an equation of your own.', de: 'Gegeben und Gesucht als Zeilen, Brüche und Indizes, eine eigene Gleichung.' },
  given: [{ id: 'any', label: { en: 'Voltage and resistances', de: 'Spannung und Widerstände' } }],
  make: makeTyping,
};
