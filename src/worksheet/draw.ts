import type { EditorElement, EditorKind } from '@quantus/circuit/model';
import type { Frame } from '@quantus/schematic/frames';
import { withRightModels } from './answers';
import type { Station, Worksheet, WorksheetFrame } from './model';

/**
 * A27 "Draw the circuit from the text" (levels 3 and 4): the learner draws the worksheet's circuit
 * in an empty editor, names its parts and frames the real components, before anything else. The
 * reference is the circuit with the right model in every placeholder frame, so the drawing answers
 * the model choices (A1) too.
 */

/** What the learner drew: the parts and wires, and the frames around them. */
export interface DrawnCircuit {
  elements: EditorElement[];
  frames: Frame[];
}

export const DRAW_ID = 'draw';

/** The frames of the worksheet with the right model's parts as the members of a placeholder. */
export function referenceFrames(worksheet: Worksheet): WorksheetFrame[] {
  const models = new Map(
    [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) =>
      s.check.type === 'model' ? [[s.check.frame, s.check.options.find((o) => o.right)!] as const] : [],
    ),
  );
  return worksheet.frames.map((frame) => {
    const model = models.get(frame.id);
    return model ? { ...frame, members: model.elements.map((e) => e.id), terminals: model.terminals ?? frame.terminals, closed: false, box: undefined } : frame;
  });
}

/** The station, first on the sheet: the palette has the kinds of parts the circuit has, and wires. */
export function drawStation(worksheet: Worksheet): Station {
  const circuit = withRightModels(worksheet);
  const palette: EditorKind[] = [...new Set<EditorKind>([...circuit.map((e) => e.kind).filter((k) => k !== 'ground'), 'wire'])];
  return {
    id: DRAW_ID,
    kind: 'A27',
    title: { en: 'Draw the circuit', de: 'Zeichne die Schaltung' },
    question: {
      en: 'Draw the circuit the text describes, with the values it gives. Name the parts, and frame the parts of each real component, labelled with its name.',
      de: 'Zeichne die Schaltung, die der Text beschreibt, mit den Werten, die er gibt. Benenne die Bauteile, und rahme die Bauteile jedes echten Geräts ein, beschriftet mit seinem Namen.',
    },
    check: { type: 'draw', circuit, frames: referenceFrames(worksheet), palette },
    devices: ['desktop'],
    hints: [
      { text: { en: 'Which real things does the text name? Each becomes a frame.', de: 'Welche echten Dinge nennt der Text? Jedes wird ein Rahmen.' } },
      { text: { en: 'Which parts model each of them: a source, a resistor, both?', de: 'Welche Bauteile bilden jedes davon nach: eine Quelle, ein Widerstand, beides?' } },
      { text: { en: 'Join them with wires as the text says: one after the other is in series, side by side in parallel.', de: 'Verbinde sie mit Leitungen, wie der Text es sagt: nacheinander ist in Reihe, nebeneinander parallel.' } },
    ],
    solution: { en: 'The circuit as the figure shows it.', de: 'Die Schaltung, wie das Schaltbild sie zeigt.' },
  };
}
