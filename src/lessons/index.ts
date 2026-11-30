import { framesFromFile, fromFile, type EditorElement } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import type { Device } from '../device';
import type { Localized } from '../texts';
import basicKirchhoff from '@quantus-root/example_circuits/basic_kirchhoff.json';

/** A question on the lesson's circuit, answered with a value and its unit. */
export interface Task {
  question: Localized;
  /** The part whose quantity is asked for. */
  part: string;
  quantity: 'current' | 'voltage';
  /** How far the answer may be off, relatively; 1 % by default. */
  tolerance?: number;
  /** The devices the task is offered on; all if not given. */
  devices?: Device[];
}

export interface Lesson {
  id: string;
  title: Localized;
  /** Paragraphs; `$…$` is LaTeX. */
  body: Localized[];
  circuit: EditorElement[];
  /** Frames around the parts that model one real thing, from the circuit's file. */
  frames: Frame[];
  tasks: Task[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'kirchhoff-rules',
    title: { en: "Kirchhoff's rules", de: 'Kirchhoffsche Regeln' },
    body: [
      {
        en: 'Junction rule: at every junction, the currents flowing in add up to the currents flowing out, $\\sum I_\\text{in} = \\sum I_\\text{out}$.',
        de: 'Knotenregel: An jedem Knoten ist die Summe der zufließenden Ströme gleich der Summe der abfließenden, $\\sum I_\\text{zu} = \\sum I_\\text{ab}$.',
      },
      {
        en: 'Loop rule: around every closed loop, the voltages add up to zero, $\\sum U = 0$.',
        de: 'Maschenregel: In jeder geschlossenen Masche ist die Summe der Spannungen null, $\\sum U = 0$.',
      },
      {
        en: 'Mark the junctions, choose a direction for each current and a loop direction, write the equations and solve them.',
        de: 'Markiere die Knoten, wähle für jeden Strom eine Richtung und einen Umlaufsinn je Masche, stelle die Gleichungen auf und löse sie.',
      },
    ],
    circuit: fromFile(basicKirchhoff),
    frames: framesFromFile(basicKirchhoff),
    tasks: [
      {
        question: { en: 'Which current flows through $R_1$?', de: 'Welcher Strom fließt durch $R_1$?' },
        part: 'R1',
        quantity: 'current',
      },
      {
        question: { en: 'Which voltage lies across $R_2$?', de: 'Welche Spannung liegt an $R_2$?' },
        part: 'R2',
        quantity: 'voltage',
      },
    ],
  },
];
