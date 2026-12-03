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
  /**
   * Whether it shows the whole figure, the editor or the whole page (its `region` in the script
   * is not `station`): too large to read under the help buttons, it opens in a popup.
   */
  wide?: true;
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
    wide: true,
    caption: { en: 'With “Current I”, drag along a part, starting on it, the way the current flows.', de: 'Mit „Strom I“ entlang eines Bauteils ziehen, auf ihm beginnend, in Stromrichtung.' },
  },
  'voltage-arrows': {
    id: 'voltage-arrows',
    wide: true,
    caption: { en: 'With “Voltage U”, drag along each part the way its voltage arrow points.', de: 'Mit „Spannung U“ entlang jedes Bauteils ziehen, in Richtung seines Spannungspfeils.' },
  },
  junctions: { id: 'junctions', wide: true, caption: { en: 'With “Junction”, click each point where three or more wires meet.', de: 'Mit „Knoten“ jeden Punkt anklicken, an dem drei oder mehr Leitungen zusammenkommen.' } },
  loops: { id: 'loops', wide: true, caption: { en: 'With “Loop”, draw a circle in each mesh, the way the loop turns.', de: 'Mit „Masche“ einen Kreis in jede Masche zeichnen, in ihrem Umlaufsinn.' } },
  reduce: { id: 'reduce', caption: { en: 'Choose two resistances, then “In series” or “In parallel”; until one is left.', de: 'Zwei Widerstände wählen, dann „In Reihe“ oder „Parallel“ klicken, bis einer übrig ist.' } },
  fault: { id: 'fault', wide: true, caption: { en: 'Tap the part in the figure, then “Check”.', de: 'Das Bauteil im Schaltbild antippen, dann auf „Prüfen“ klicken.' } },
  slider: { id: 'slider', caption: { en: 'Drag the slider: the figure and the plot follow it.', de: 'Den Regler ziehen: Schaltbild und Diagramm folgen ihm.' } },
  'draw-place': {
    id: 'draw-place',
    wide: true,
    caption: { en: 'Drag the parts from the palette into the picture; R turns the one just placed.', de: 'Die Bauteile aus der Palette ins Bild ziehen; R dreht das gerade gesetzte.' },
  },
  'draw-wire': {
    id: 'draw-wire',
    wide: true,
    caption: { en: 'A wire: drag from one terminal to the next, until the loop is closed.', de: 'Eine Leitung: von einer Klemme zur nächsten ziehen, bis der Kreis geschlossen ist.' },
  },
  'draw-inspect': {
    id: 'draw-inspect',
    wide: true,
    caption: {
      en: 'Click a part: its name and value. The lamp gets no value, as the text gives none.',
      de: 'Ein Bauteil anklicken: Name und Wert eintragen. Die Lampe bekommt keinen Wert, weil der Text keinen nennt.',
    },
  },
  'draw-frame': {
    id: 'draw-frame',
    wide: true,
    caption: {
      en: 'Drag a box around the parts of one thing, click “Frame around selection”, choose its name.',
      de: 'Einen Kasten um die Bauteile eines Geräts ziehen, auf „Rahmen um Auswahl“ klicken, seinen Namen wählen.',
    },
  },
  asked: { id: 'asked', caption: { en: 'Only the names, a line each; _ for an index, → out of it.', de: 'Nur die Namen, einen je Zeile; _ beginnt einen Index, → führt wieder heraus.' } },
  own: { id: 'own', caption: { en: 'Choose a part and a quantity, then type your value and “Check”.', de: 'Ein Bauteil und eine Größe wählen, dann den Wert tippen und auf „Prüfen“ klicken.' } },
  tendency: { id: 'tendency', caption: { en: 'For each quantity ↑, ↓ or =, then “Check”.', de: 'Für jede Größe ↑, ↓ oder = wählen, dann auf „Prüfen“ klicken.' } },
  try: {
    id: 'try',
    wide: true,
    caption: {
      en: '“Try it out”, double-click a part and change it: the values follow. “Reset” brings the task’s circuit back.',
      de: '„Ausprobieren“, Doppelklick auf ein Bauteil und es ändern: Die Werte folgen. „Zurücksetzen“ holt die Schaltung der Aufgabe zurück.',
    },
  },
  'erase-zoom': {
    id: 'erase-zoom',
    wide: true,
    caption: {
      en: 'A click on a mark takes it away; “Erase” takes away what it is dragged across. The wheel zooms, “Fit” shows it all.',
      de: 'Ein Klick auf eine Markierung nimmt sie weg; „Radieren“ nimmt weg, worüber du ziehst. Das Mausrad zoomt, „Alles“ zeigt alles.',
    },
  },
  signs: { id: 'signs', wide: true, caption: { en: 'Read each arrow in the figure, then + or − for its term.', de: 'Jeden Pfeil im Schaltbild ansehen, dann + oder − für sein Glied wählen.' } },
  'frame-card': { id: 'frame-card', wide: true, caption: { en: 'Tap the label of a frame: its info card opens.', de: 'Auf die Beschriftung eines Rahmens tippen: Seine Infokarte öffnet sich.' } },
};

/** The clips that show how to answer `station`. */
export function clipsOf(station: Station): Clip[] {
  const { check } = station;
  if (station.clips) return station.clips.map((id) => CLIPS[id]);
  if (station.slider) return [CLIPS.slider];
  switch (check.type) {
    case 'value':
      return [CLIPS.value];
    case 'own':
      return [CLIPS.own];
    case 'given':
      return [CLIPS.given];
    case 'asked':
      return [CLIPS.asked];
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
    case 'tendency':
      return [CLIPS.tendency];
    case 'signs':
      return [CLIPS.signs];
    case 'draw':
      return [CLIPS['draw-place'], CLIPS['draw-wire'], CLIPS['draw-inspect'], CLIPS['draw-frame']];
    default:
      return [];
  }
}

/** The file of a clip in a language and theme (light or dark), under the site's base. */
export const clipUrl = (clip: Clip, language: string, theme: 'light' | 'dark', base: string) =>
  `${base}clips/${clip.id}.${language === 'de' ? 'de' : 'en'}.${theme}.webm`;
