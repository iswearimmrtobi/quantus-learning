import { useT } from '@quantus/i18n';

/** The learning app's own texts; the Quantus parts bring theirs from `quantus/locales`. */
const TEXTS = {
  en: {
    title: 'Quantus Learning',
    settings: 'Settings',
    close: 'Close',
    language: 'Language',
    theme: 'Theme',
    'theme.system': 'Like the system',
    aids: 'Drawn by the editor',
    'aids.hint': 'Whatever is off, you work out yourself.',
    'aids.junctions': 'Junctions',
    'aids.currentArrows': 'Current arrows (I)',
    'aids.voltageArrows': 'Voltage arrows (U)',
    'aids.loops': 'Loops (meshes)',
    'aids.working': 'Equations and working',
    'aids.all': 'All on',
    'aids.none': 'All off',
    lesson: 'Lesson',
    task: 'Task',
    answer: 'Your answer',
    check: 'Check',
    'check.right': 'Right!',
    'check.wrong': 'Not yet. Check your equations and try again.',
    'check.unit': 'The unit does not fit the quantity asked for.',
    'check.unreadable': 'Quantus cannot read this: {reason}',
    'check.waiting': 'The circuit is still being solved.',
    'working.hidden': 'The working is hidden. Turn it on in the settings to compare your equations.',
    loading: 'Loading the Quantus engine…',
  },
  de: {
    title: 'Quantus Learning',
    settings: 'Einstellungen',
    close: 'Schließen',
    language: 'Sprache',
    theme: 'Farbschema',
    'theme.system': 'Wie das System',
    aids: 'Vom Editor gezeichnet',
    'aids.hint': 'Was aus ist, erarbeitest du selbst.',
    'aids.junctions': 'Knoten',
    'aids.currentArrows': 'Strompfeile (I)',
    'aids.voltageArrows': 'Spannungspfeile (U)',
    'aids.loops': 'Maschen',
    'aids.working': 'Gleichungen und Rechenweg',
    'aids.all': 'Alle an',
    'aids.none': 'Alle aus',
    lesson: 'Lektion',
    task: 'Aufgabe',
    answer: 'Deine Antwort',
    check: 'Prüfen',
    'check.right': 'Richtig!',
    'check.wrong': 'Noch nicht. Prüfe deine Gleichungen und versuche es noch einmal.',
    'check.unit': 'Die Einheit passt nicht zur gesuchten Größe.',
    'check.unreadable': 'Quantus kann das nicht lesen: {reason}',
    'check.waiting': 'Die Schaltung wird noch berechnet.',
    'working.hidden': 'Der Rechenweg ist ausgeblendet. Schalte ihn in den Einstellungen ein, um deine Gleichungen zu vergleichen.',
    loading: 'Die Quantus-Engine wird geladen…',
  },
} as const;

export type LearnKey = keyof (typeof TEXTS)['en'];

export function useLearnT() {
  const { language } = useT();
  const texts: Record<LearnKey, string> = TEXTS[language as keyof typeof TEXTS] ?? TEXTS.en;
  return (key: LearnKey, values: Record<string, string> = {}) =>
    texts[key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

/** A text given in several languages, as the lessons give theirs. */
export type Localized = Record<string, string> & { en: string };

export function useLocalized() {
  const { language } = useT();
  return (text: Localized) => text[language] ?? text.en;
}
