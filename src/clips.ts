import type { Localized } from './texts';
import type { Station } from './worksheet/model';

/**
 * The clips "Zeig mir, wie": a short video of a gesture, recorded on the Einführung by
 * `npm run clips` (scripts/record-clips.mjs, whose ids these are) into public/clips/: one per
 * language and theme (light and dark), as the page around the gesture shows words.
 */
export interface Clip {
  id: string;
  /** What it shows, beside it: for those who do not play it. */
  caption: Localized;
}

export const CLIPS: Record<string, Clip> = {
  value: { id: 'value', caption: { en: 'Type the number and its unit, then “Check”.', de: 'Die Zahl mit ihrer Einheit tippen, dann auf „Prüfen“ klicken.' } },
  given: {
    id: 'given',
    caption: { en: 'A line each: name = value; Enter for the next line, _ for an index, → out of it.', de: 'Eine Zeile je Wert schreiben: Name = Wert. Enter beginnt die nächste Zeile, _ einen Index, und → führt wieder heraus.' },
  },
  equation: { id: 'equation', caption: { en: 'A fraction: type /, then what goes below the line; → leaves it.', de: 'Für einen Bruch / tippen, dann, was unter den Strich kommt; → verlässt ihn.' } },
  'current-arrows': {
    id: 'current-arrows',
    caption: { en: 'With “Current I”, drag along a part, starting on it, the way the current flows.', de: 'Mit „Strom I“ entlang eines Bauteils ziehen, auf ihm beginnend, in Stromrichtung.' },
  },
  'voltage-arrows': {
    id: 'voltage-arrows',
    caption: { en: 'With “Voltage U”, drag along each part the way its voltage arrow points.', de: 'Mit „Spannung U“ entlang jedes Bauteils ziehen, in Richtung seines Spannungspfeils.' },
  },
  junctions: { id: 'junctions', caption: { en: 'With “Junction”, click each point where three or more wires meet.', de: 'Mit „Knoten“ jeden Punkt anklicken, an dem drei oder mehr Leitungen zusammenkommen.' } },
  loops: { id: 'loops', caption: { en: 'With “Loop”, draw a circle in each mesh, the way the loop turns.', de: 'Mit „Masche“ einen Kreis in jede Masche zeichnen, in ihrem Umlaufsinn.' } },
  reduce: { id: 'reduce', caption: { en: 'Choose two resistances, then “In series” or “In parallel”; until one is left.', de: 'Zwei Widerstände wählen, dann „In Reihe“ oder „Parallel“ klicken, bis einer übrig ist.' } },
  fault: { id: 'fault', caption: { en: 'Tap the part in the figure, then “Check”.', de: 'Das Bauteil im Schaltbild antippen, dann auf „Prüfen“ klicken.' } },
  slider: { id: 'slider', caption: { en: 'Drag the slider: the figure and the plot follow it.', de: 'Den Regler ziehen: Schaltbild und Diagramm folgen ihm.' } },
};

/** The clips that show how to answer `station`. */
export function clipsOf(station: Station): Clip[] {
  const { check } = station;
  if (station.slider) return [CLIPS.slider];
  switch (check.type) {
    case 'value':
    case 'own':
      return [CLIPS.value];
    case 'given':
    case 'asked':
      return [CLIPS.given];
    case 'equation':
      return [CLIPS.equation];
    case 'arrows':
      return [...(check.currents ? [CLIPS['current-arrows']] : []), ...(check.voltages ? [CLIPS['voltage-arrows']] : [])];
    case 'junctions':
      return [CLIPS.junctions];
    case 'loops':
      return [CLIPS.loops];
    case 'reduce':
      return [CLIPS.reduce];
    case 'fault':
      return [CLIPS.fault];
    default:
      return [];
  }
}

/** The file of a clip in a language and theme (light or dark), under the site's base. */
export const clipUrl = (clip: Clip, language: string, theme: 'light' | 'dark', base: string) =>
  `${base}clips/${clip.id}.${language === 'de' ? 'de' : 'en'}.${theme}.webm`;
