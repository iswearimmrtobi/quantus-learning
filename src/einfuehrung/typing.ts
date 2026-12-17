import { givenStation, valueStation, worked } from '@sdk/builders';
import type { Station, Worksheet, WorksheetGenerator } from '@sdk/model';
import type { Random } from '@sdk/random';
import { both, type Language } from '@sdk/text';
import { drawUntil, num } from '@sdk/values';
import { SPEED, UNITS } from './cards';

/**
 * T2 Formeln eintippen: the typed lines of Gegeben and Gesucht, an index, a fraction, an equation
 * checked by Quantus, and values worked out with it, on a bike ride in two stretches of time. At
 * level 2, where the lines are typed. Shared by every subject: no figure.
 */

/** How to type in a math field, said where the first lines are asked. */
const TYPING = {
  en: 'Each value on a line of its own: type $s = 12\\,\\mathrm{km}$, Enter starts the next line, Backspace in an empty line takes it away. An index comes after _: t_1 gives $t_1$; the arrow key → leaves it. Units as you write them: km, h, km/h.',
  de: 'Jeder Wert auf einer eigenen Zeile: Tippe $s = 12\\,\\mathrm{km}$, Enter beginnt die nächste Zeile, Rücktaste in einer leeren Zeile nimmt sie weg. Ein Index kommt nach _: t_1 ergibt $t_1$; die Pfeiltaste → verlässt ihn. Einheiten so, wie du sie schreibst: km, h, km/h.',
};

/** A28 "What is asked?", in the words of an everyday task. */
const asked = (after: string[]): Station => ({
  id: 'asked',
  kind: 'A28',
  title: { en: 'What is asked?', de: 'Was ist gesucht?' },
  question: {
    en: 'Write down the symbols of the quantities the task asks for, a line each, such as $v$.',
    de: 'Schreibe die Formelzeichen der Größen auf, nach denen die Aufgabe fragt, eine Zeile je Größe, etwa $v$.',
  },
  check: {
    type: 'asked',
    quantities: [
      { id: 'v', symbol: 'v' },
      { id: 't', symbol: 't' },
    ],
  },
  placeholder: 'v',
  after,
  hints: [
    { text: { en: 'Read the tasks again: what are you to work out?', de: 'Lies die Teilaufgaben noch einmal: Was sollst du ausrechnen?' } },
    { text: { en: '“The average speed” asks for $v$, “the whole time” for $t$.', de: '„Die Durchschnittsgeschwindigkeit“ fragt nach $v$, „die ganze Zeit“ nach $t$.' } },
    { text: { en: 'Take the symbol of each quantity as the task writes it.', de: 'Nimm das Formelzeichen jeder Größe so, wie die Aufgabe es schreibt.' } },
  ],
  solution: { en: 'The quantities asked:', de: 'Die gesuchten Größen:' },
});

export function makeTyping(random: Random): Worksheet {
  // Whole kilometres and a speed in whole km/h, as a cyclist rides.
  const { s, t1, t2, v } = drawUntil(
    () => {
      const t1 = random.pick([1, 1.5, 2]);
      const t2 = random.pick([0.5, 0.75, 1]);
      const v = random.int(14, 24);
      return { t1, t2, v, s: v * (t1 + t2) };
    },
    (d) => Number.isInteger(d.s),
  );
  const t = t1 + t2;
  const km = (l: Language) => `${num(s, l)}\\,\\mathrm{km}`;
  const h = (x: number) => (l: Language) => `${num(x, l)}\\,\\mathrm{h}`;
  const [h1, h2, ht] = [h(t1), h(t2), h(t)];
  const kmh = `${v}\\,\\tfrac{\\mathrm{km}}{\\mathrm{h}}`;
  const names = { s: 's', t: 't', t1: 't_1', t2: 't_2', v: 'v' };
  const whole = worked('t', '\\sym{t1} + \\sym{t2}', { t1: `${t1}\\,\\mathrm{h}`, t2: `${t2}\\,\\mathrm{h}` }, { names, unit: 'h' });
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
      { en: 'How to type an index, a fraction and a unit such as km/h', de: 'Wie du einen Index, einen Bruch und eine Einheit wie km/h tippst' },
      { en: 'How to write a formula that Quantus checks: any form that is right counts', de: 'Wie du eine Formel schreibst, die Quantus prüft: Jede Form, die stimmt, zählt' },
      { en: 'How to calculate on with a result of your own', de: 'Wie du mit einem eigenen Zwischenergebnis weiterrechnest' },
    ],
    scenario: {
      en: `A cyclist rides $s = ${km('en')}$ to a lake: $t_1 = ${h1('en')}$ before a break and $t_2 = ${h2('en')}$ after it.`,
      de: `Eine Radfahrerin fährt $s = ${km('de')}$ zu einem See: $t_1 = ${h1('de')}$ vor einer Pause und $t_2 = ${h2('de')}$ danach.`,
    },
    parts: [
      {
        title: { en: 'a) Given and asked, typed', de: 'a) Gegeben und gesucht, getippt' },
        task: TYPING,
        stations: [
          givenStation(
            [
              { id: 's', symbol: 's', value: both(km) },
              { id: 't1', symbol: 't_1', value: both(h1) },
              { id: 't2', symbol: 't_2', value: both(h2) },
            ],
            {
              decoys: [{ id: 'v', symbol: 'v' }],
              cards: ['speed'],
              hints: [
                { en: 'Look at the unit of each value, and at the words around it in the text.', de: 'Sieh dir die Einheit jedes Werts an, und die Worte um ihn herum im Text.' },
                { text: { en: 'Kilometres are a distance $s$, hours a time $t$.', de: 'Kilometer sind eine Strecke $s$, Stunden eine Zeit $t$.' }, card: 'speed' },
                { en: 'There are two times: the index says which stretch each belongs to.', de: 'Es gibt zwei Zeiten: Der Index sagt, zu welchem Abschnitt jede gehört.' },
              ],
            },
          ),
          asked(['given']),
        ],
      },
      {
        title: { en: 'b) A formula, then the values', de: 'b) Eine Formel, dann die Werte' },
        task: {
          en: 'Write the formula for the average speed, then calculate the whole time $t$ and the average speed $v$. A fraction: type / and the part after it goes below the line.',
          de: 'Schreibe die Formel für die Durchschnittsgeschwindigkeit, dann berechne die ganze Zeit $t$ und die Durchschnittsgeschwindigkeit $v$. Ein Bruch: Tippe /, und was danach kommt, steht unter dem Strich.',
        },
        stations: [
          {
            id: 'equation',
            kind: 'A9',
            title: { en: 'The formula for $v$', de: 'Die Formel für $v$' },
            question: {
              en: 'Write $v$ as a formula of $s$, $t_1$ and $t_2$. Quantus checks it: any form that is right counts, such as $s = v \\cdot (t_1 + t_2)$.',
              de: 'Schreibe $v$ als Formel aus $s$, $t_1$ und $t_2$. Quantus prüft sie: Jede Form, die stimmt, zählt, etwa auch $s = v \\cdot (t_1 + t_2)$.',
            },
            check: { type: 'equation', expected: ['v = \\frac{s}{t_{1} + t_{2}}'], values: { s: String(s * 1000), t_1: String(t1 * 3600), t_2: String(t2 * 3600) } },
            placeholder: 'v = \\frac{s}{t}',
            after: ['asked'],
            cards: ['speed'],
            hints: [
              { text: { en: 'The average speed counts the whole trip: which time is that?', de: 'Die Durchschnittsgeschwindigkeit zählt die ganze Fahrt: Welche Zeit ist das?' }, card: 'speed' },
              { text: { en: 'The whole time is $t_1 + t_2$; the speed is distance over time.', de: 'Die ganze Zeit ist $t_1 + t_2$; die Geschwindigkeit ist Strecke durch Zeit.' }, card: 'speed' },
              { text: { en: 'Type v=s/, then t_1+t_2 below the line; the arrow key → leaves an index or the fraction.', de: 'Tippe v=s/, dann t_1+t_2 unter den Strich; die Pfeiltaste → verlässt einen Index oder den Bruch.' } },
            ],
            solution: { en: '$v = \\frac{s}{t_1 + t_2}$', de: '$v = \\frac{s}{t_1 + t_2}$' },
            working: [{ line: 'v = \\frac{s}{t_{1} + t_{2}}' }],
          },
          valueStation({
            id: 'time',
            title: { en: 'The whole time $t$', de: 'Die ganze Zeit $t$' },
            question: { en: 'How long does the cyclist ride in all?', de: 'Wie lange fährt die Radfahrerin insgesamt?' },
            check: { expected: `${t}\\,\\mathrm{h}` },
            placeholder: '2 h',
            after: ['equation'],
            cards: ['units'],
            hints: [
              { en: 'The ride has two stretches of time.', de: 'Die Fahrt hat zwei Zeitabschnitte.' },
              { en: 'Add them up.', de: 'Zähle sie zusammen.' },
              { en: '$t = t_1 + t_2$', de: '$t = t_1 + t_2$' },
            ],
            solution: both((l) => `$t = ${h1(l)} + ${h2(l)} = ${ht(l)}$`),
            working: [whole],
          }),
          valueStation({
            id: 'speed',
            title: { en: 'The average speed $v$', de: 'Die Durchschnittsgeschwindigkeit $v$' },
            question: { en: 'What is the average speed, with your whole time $t$?', de: 'Wie groß ist die Durchschnittsgeschwindigkeit, mit deiner ganzen Zeit $t$?' },
            check: { expected: `${v}\\,\\frac{\\mathrm{km}}{\\mathrm{h}}` },
            placeholder: '20 km/h',
            after: ['time'],
            cards: ['speed'],
            hints: [
              { en: 'Put the values into your formula.', de: 'Setze die Werte in deine Formel ein.' },
              { text: { en: 'The whole time is the one you just worked out.', de: 'Die ganze Zeit hast du gerade ausgerechnet.' }, card: 'speed' },
              { en: '$v = \\frac{s}{t}$', de: '$v = \\frac{s}{t}$' },
            ],
            solution: both((l) => `$v = \\frac{${km(l)}}{${ht(l)}} = ${kmh}$`),
            working: [whole, worked('v', '\\frac{\\sym{s}}{\\sym{t}}', { s: `${s}\\,\\mathrm{km}` }, { names, unit: 'km/h' })],
          }),
        ],
      },
    ],
    further: [],
    cards: [SPEED, UNITS],
    level: 2,
    spotlights: {
      given: [
        { place: 'task', text: { en: 'The values are in the task.', de: 'Die Werte stehen in der Aufgabe.' } },
        { place: 'input', text: { en: 'A line per value, such as s = 12 km; Enter for the next.', de: 'Schreibe eine Zeile je Wert, etwa s = 12 km; Enter beginnt die nächste.' } },
      ],
      asked: [
        { place: 'input', text: { en: 'Only the names, a line each: v, then t.', de: 'Hier nur die Namen, einen je Zeile: v, dann t.' } },
      ],
      equation: [
        { place: 'input', text: { en: 'Type / for a fraction; the arrow key → leaves it.', de: 'Tippe / für einen Bruch; die Pfeiltaste → verlässt ihn.' } },
      ],
      speed: [
        { place: 'input', text: { en: 'A unit with a slash: km/h.', de: 'Eine Einheit mit Schrägstrich: km/h.' } },
      ],
    },
  };
}

export const TYPING_LESSON: WorksheetGenerator = {
  id: 'intro-typing',
  family: 'T2',
  title: { en: 'Typing lines and formulas', de: 'Formeln eintippen' },
  summary: { en: 'Given and asked as typed lines, fractions and indices, an equation of your own.', de: 'Gegeben und Gesucht als Zeilen, Brüche und Indizes, eine eigene Gleichung.' },
  given: [{ id: 'any', label: { en: 'Distance and times', de: 'Strecke und Zeiten' } }],
  make: makeTyping,
};
