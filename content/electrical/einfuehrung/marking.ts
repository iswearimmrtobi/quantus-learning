import { ladder, part, series } from '@sdk/circuit';
import type { Random } from '@sdk/random';
import { engine, ohms, resistor, volts } from '@sdk/values';
import type { Worksheet, WorksheetGenerator } from '@sdk/model';
import { CARDS } from '../kirchhoff/generator';
import { writer } from '@sdk/text';

/**
 * T3 Im Schaltbild zeichnen: the tools above the figure, one at a time. Current arrows, then
 * voltage arrows, junctions, loops, and the signs that follow from them, on a source with $R_1$
 * feeding $R_2$ and $R_3$ in parallel. At level 2, where the editor draws no aids; the learner
 * chooses each tool.
 */

export const SOURCE = 'V';

/** How to take a mark away and to zoom, said once where the first marks are drawn. */
const REMOVING = {
  en: 'A click on a mark takes it away, with any tool; “Erase” takes away all it is dragged across. + and − above the figure, or the mouse wheel, zoom; “Fit” shows the whole drawing again.',
  de: 'Ein Klick auf eine Markierung nimmt sie weg, mit jedem Werkzeug; „Radieren“ nimmt alles weg, worüber du ziehst. + und − über dem Bild, oder das Mausrad, zoomen; „Alles“ zeigt wieder die ganze Zeichnung.',
};

export function makeMarking(random: Random): Worksheet {
  const u = random.pick([9, 12, 24]);
  const [r1, r2, r3] = [resistor(random, 100, 330), resistor(random, 220, 1000), resistor(random, 220, 1000)];
  const say = writer({ u: volts(u), r1: ohms(r1), r2: ohms(r2), r3: ohms(r3) });
  const circuit = ladder([
    series([part({ id: SOURCE, kind: 'voltageSource', u: engine(volts(u)) }), part({ id: 'R1', kind: 'resistor', r: engine(ohms(r1)) })], { id: 'supply' }),
    part({ id: 'R2', kind: 'resistor', r: engine(ohms(r2)) }),
    part({ id: 'R3', kind: 'resistor', r: engine(ohms(r3)) }),
  ]);
  const supply = circuit.frames.find((f) => f.id === 'supply')!;
  return {
    id: 'intro-marking',
    family: 'T3',
    title: { en: 'Marking the figure', de: 'Im Schaltbild zeichnen' },
    intro: {
      en: 'Arrows, junctions and loops: drawn with the tools above the figure.',
      de: 'Pfeile, Knoten und Maschen zeichnest du mit den Werkzeugen über dem Bild.',
    },
    learn: [
      { en: 'How to draw current and voltage arrows with the tools above the figure', de: 'Wie du mit den Werkzeugen über dem Bild Strom- und Spannungspfeile zeichnest' },
      { en: 'How to mark junctions and loops', de: 'Wie du Knoten und Maschen markierst' },
      { en: 'How the signs in the junction and loop rules follow from your marks', de: 'Wie die Vorzeichen in Knoten- und Maschenregel aus deinen Markierungen folgen' },
      { en: 'How to take marks away and zoom', de: 'Wie du Markierungen wegnimmst und zoomst' },
    ],
    scenario: say(
      (v) => `A source of $${v.u}$ with $R_1 = ${v.r1}$ feeds two resistors in parallel, $R_2 = ${v.r2}$ and $R_3 = ${v.r3}$.`,
      (v) => `Eine Quelle mit $${v.u}$ und $R_1 = ${v.r1}$ speist zwei parallele Widerstände, $R_2 = ${v.r2}$ und $R_3 = ${v.r3}$.`,
    ),
    figure: {
      kind: 'circuit',
      circuit: circuit.elements,
      frames: [{ ...supply, label: { en: 'Source', de: 'Quelle' } }],
      frameCards: { supply: 'quantities' },
      caption: {
        en: 'Choose a tool above the figure to draw on it. Tap the label of a frame to see what it stands for.',
        de: 'Wähle ein Werkzeug über dem Bild, um hineinzuzeichnen. Tippe auf die Beschriftung eines Rahmens, um zu sehen, wofür er steht.',
      },
    },
    parts: [
      {
        title: { en: 'a) Arrows', de: 'a) Pfeile' },
        task: REMOVING,
        stations: [
          {
            id: 'currents',
            kind: 'A2',
            title: { en: 'Current arrows', de: 'Strompfeile' },
            question: {
              en: 'Choose “Current I” and drag along a part the way the current flows: an arrow appears. Give each of the three branches one. Dragged again the other way, an arrow turns round.',
              de: 'Wähle „Strom I“ und zieh entlang eines Bauteils in Stromrichtung: Ein Pfeil erscheint. Gib jedem der drei Zweige einen. Ziehst du andersherum noch einmal, dreht sich der Pfeil um.',
            },
            check: { type: 'arrows', currents: true, voltages: false, system: 'consumer' },
            cards: ['arrows'],
            onFigure: true,
            caption: { en: 'Drag along a part the way the current flows.', de: 'Zieh entlang eines Bauteils in Stromrichtung.' },
            // Where marks are first drawn, also how to take them away and to zoom (REMOVING); the
            // first figure of the Einführung, also what a frame's label opens.
            clips: ['current-arrows', 'erase-zoom', 'frame-card'],
            hints: [
              { text: { en: 'Which way does the current leave the source?', de: 'In welche Richtung verlässt der Strom die Quelle?' } },
              { text: { en: 'Any direction counts, as long as one branch has one current: the sign of the result tells the real one.', de: 'Jede Richtung zählt, solange ein Zweig einen Strom hat: Das Vorzeichen des Ergebnisses zeigt die wirkliche.' }, card: 'arrows' },
              { text: { en: 'Three branches: the source with $R_1$, then $R_2$, then $R_3$. One arrow on a part of each.', de: 'Drei Zweige: die Quelle mit $R_1$, dann $R_2$, dann $R_3$. Gib jedem einen Pfeil, an einem seiner Bauteile.' } },
            ],
            solution: { en: 'One current arrow in each branch, in any direction.', de: 'Ein Strompfeil in jedem Zweig, in beliebiger Richtung.' },
          },
          {
            id: 'voltages',
            kind: 'A2',
            title: { en: 'Voltage arrows', de: 'Spannungspfeile' },
            question: {
              en: 'Now “Voltage U”: drag along each part to give it a voltage arrow, in the consumer system: at a resistor with its current arrow, at the source against it.',
              de: 'Jetzt „Spannung U“: Zieh entlang jedes Bauteils, um ihm einen Spannungspfeil zu geben, im Verbraucherzählpfeilsystem: am Widerstand mit seinem Strompfeil, an der Quelle gegen ihn.',
            },
            check: { type: 'arrows', currents: false, voltages: true, system: 'consumer' },
            cards: ['arrows'],
            onFigure: true,
            after: ['currents'],
            caption: { en: 'Drag along each part for its voltage arrow.', de: 'Zieh entlang jedes Bauteils für seinen Spannungspfeil.' },
            hints: [
              { text: { en: 'How many parts are there? Each gets one voltage arrow.', de: 'Wie viele Bauteile gibt es? Jedes bekommt einen Spannungspfeil.' } },
              { text: { en: 'Consumer system: at a resistor the voltage arrow points with the current arrow.', de: 'Verbraucherzählpfeilsystem: Am Widerstand zeigt der Spannungspfeil mit dem Strompfeil.' }, card: 'arrows' },
              { text: { en: 'At the source it points against its current arrow.', de: 'An der Quelle zeigt er gegen ihren Strompfeil.' }, card: 'arrows' },
            ],
            solution: { en: 'At each resistor with its current arrow, at the source against it.', de: 'An jedem Widerstand mit seinem Strompfeil, an der Quelle gegen ihn.' },
          },
        ],
      },
      {
        title: { en: 'b) Junctions and loops', de: 'b) Knoten und Maschen' },
        stations: [
          {
            id: 'junctions',
            kind: 'A3',
            title: { en: 'Junctions', de: 'Knoten' },
            question: {
              en: 'Choose “Junction” and click each point where three or more wires meet.',
              de: 'Wähle „Knoten“ und klick jeden Punkt an, an dem drei oder mehr Leitungen zusammenkommen.',
            },
            check: { type: 'junctions' },
            cards: ['junction'],
            onFigure: true,
            after: ['voltages'],
            caption: { en: 'Click the points where three or more wires meet.', de: 'Klick die Punkte an, an denen drei oder mehr Leitungen zusammenkommen.' },
            hints: [
              { text: { en: 'Where does the current split up?', de: 'Wo teilt sich der Strom auf?' } },
              { text: { en: 'A corner of a wire is no junction; a junction joins three branches.', de: 'Eine Ecke einer Leitung ist kein Knoten; ein Knoten verbindet drei Zweige.' }, card: 'junction' },
              { text: { en: 'Two: where $R_2$ meets the top wire and where it meets the bottom one.', de: 'Zwei: wo $R_2$ an die obere und wo es an die untere Leitung stößt.' } },
            ],
            solution: { en: 'The two points where the middle branch meets the top and the bottom wire.', de: 'Die zwei Punkte, an denen der mittlere Zweig die obere und die untere Leitung trifft.' },
          },
          {
            id: 'loops',
            kind: 'A4',
            title: { en: 'Loops', de: 'Maschen' },
            question: {
              en: 'Choose “Loop” and draw a circle inside a window of the drawing, the way the loop is to turn. Draw one in each of the two windows.',
              de: 'Wähle „Masche“ und zeichne einen Kreis in ein Fenster der Zeichnung, in die Richtung, in die der Umlauf gehen soll. Zeichne einen in jedes der beiden Fenster.',
            },
            check: { type: 'loops' },
            cards: ['loop'],
            onFigure: true,
            after: ['junctions'],
            caption: { en: 'Draw a circle in each mesh.', de: 'Zeichne einen Kreis in jede Masche.' },
            hints: [
              { text: { en: 'How many windows does the drawing have?', de: 'Wie viele Fenster hat die Zeichnung?' } },
              { text: { en: 'Branches − junctions + 1 = 3 − 2 + 1 = 2 loops.', de: 'Zweige − Knoten + 1 = 3 − 2 + 1 = 2 Maschen.' }, card: 'loop' },
              { text: { en: 'Circle once between the source and $R_2$, once between $R_2$ and $R_3$; either way round.', de: 'Kreise einmal zwischen Quelle und $R_2$, einmal zwischen $R_2$ und $R_3$; in beliebiger Richtung.' } },
            ],
            solution: { en: 'One loop in each of the two meshes, either way round.', de: 'Ein Umlauf in jeder der beiden Maschen, in beliebiger Richtung.' },
          },
        ],
      },
      {
        title: { en: 'c) The signs from your marks', de: 'c) Die Vorzeichen aus deinen Markierungen' },
        task: {
          en: 'The rules are written in your own arrows: set + or − for each term.',
          de: 'Die Regeln stehen in deinen eigenen Pfeilen: Setze + oder − für jedes Glied.',
        },
        stations: [
          {
            id: 'junction-signs',
            kind: 'A8',
            title: { en: 'Signs in the junction rule', de: 'Vorzeichen in der Knotenregel' },
            question: {
              en: 'At the top junction: a current whose arrow points in counts $+$, one pointing out $-$.',
              de: 'Am oberen Knoten: Ein Strom, dessen Pfeil hineinzeigt, zählt $+$, einer, der hinauszeigt, $-$.',
            },
            check: { type: 'signs', rule: 'junction', index: 0 },
            cards: ['junction'],
            after: ['junctions'],
            hints: [
              { text: { en: 'Which of your arrows point towards the top junction?', de: 'Welche deiner Pfeile zeigen zum oberen Knoten hin?' } },
              { text: { en: 'The arrow of a branch counts all along it.', de: 'Der Pfeil eines Zweigs gilt den ganzen Zweig entlang.' }, card: 'junction' },
              { text: { en: 'In: $+$, out: $-$; the sum is zero.', de: 'Hinein: $+$, hinaus: $-$; die Summe ist null.' } },
            ],
            solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
          },
          {
            id: 'loop-signs',
            kind: 'A8',
            title: { en: 'Signs in a loop rule', de: 'Vorzeichen in einer Maschenregel' },
            question: {
              en: 'Your first loop $M_1$: a voltage whose arrow points along the loop counts $+$, one against it $-$.',
              de: 'Dein erster Umlauf $M_1$: Eine Spannung, deren Pfeil mit dem Umlauf zeigt, zählt $+$, eine dagegen $-$.',
            },
            check: { type: 'signs', rule: 'loop', index: 0 },
            cards: ['loop'],
            after: ['loops'],
            hints: [
              { text: { en: 'Go round the loop the way its arrow turns.', de: 'Geh in Pfeilrichtung um die Masche.' } },
              { text: { en: 'Along the loop: $+$; against it: $-$.', de: 'Mit dem Umlauf: $+$; dagegen: $-$.' }, card: 'loop' },
              { text: { en: 'The sum around the whole loop is zero.', de: 'Die Summe über den ganzen Umlauf ist null.' } },
            ],
            solution: { en: 'In your arrows the rule reads:', de: 'In deinen Pfeilen lautet die Regel:' },
          },
        ],
      },
    ],
    further: [],
    cards: CARDS,
    level: 2,
    ownTools: true,
    spotlights: {
      currents: [
        { place: 'tool-current', until: 'chosen', text: { en: 'Choose this tool first.', de: 'Wähle zuerst dieses Werkzeug.' } },
        { place: 'figure', from: 'chosen', text: { en: 'Drag along each part, starting on it.', de: 'Zieh entlang jedes Bauteils, auf ihm beginnend.' } },
        // Once each branch has its arrow: where to check it. Only here, the first check on the figure.
        { place: 'check', marks: 3, text: { en: 'Three arrows: check them here.', de: 'Drei Pfeile: Prüfe sie hier.' } },
      ],
      voltages: [
        { place: 'tool-voltage', until: 'chosen', text: { en: 'Now this tool.', de: 'Nimm jetzt dieses Werkzeug.' } },
        { place: 'figure', from: 'chosen', text: { en: 'Drag along each part, the way its voltage arrow points.', de: 'Zieh entlang jedes Bauteils, in Richtung seines Spannungspfeils.' } },
      ],
      junctions: [
        { place: 'tool-junction', until: 'chosen', text: { en: 'The tool for junctions.', de: 'Das ist das Werkzeug für Knoten.' } },
        { place: 'figure', from: 'chosen', text: { en: 'Click where three or more wires meet.', de: 'Klick dort, wo drei oder mehr Leitungen zusammenkommen.' } },
      ],
      loops: [
        { place: 'tool-loop', until: 'chosen', text: { en: 'The tool for loops.', de: 'Das ist das Werkzeug für Maschen.' } },
        { place: 'zoom', from: 'chosen', text: { en: 'Zoom here; “Fit” shows the whole drawing.', de: 'Hier zoomen; „Alles“ zeigt die ganze Zeichnung.' } },
      ],
      'junction-signs': [
        { place: 'input', text: { en: '+ or − for each current.', de: 'Wähle + oder − für jeden Strom.' } },
      ],
      'loop-signs': [
        { place: 'input', text: { en: '+ or − for each voltage.', de: 'Wähle + oder − für jede Spannung.' } },
      ],
    },
  };
}

export const MARKING: WorksheetGenerator = {
  id: 'intro-marking',
  family: 'T3',
  title: { en: 'Marking the figure', de: 'Im Schaltbild zeichnen' },
  summary: { en: 'Draw current and voltage arrows, junctions and loops on the circuit.', de: 'Strom- und Spannungspfeile, Knoten und Maschen ins Schaltbild zeichnen.' },
  given: [{ id: 'any', label: { en: 'Source and three resistors', de: 'Quelle und drei Widerstände' } }],
  make: makeMarking,
};
