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
    about: 'About',
    'footer.powered': 'Powered by',
    'welcome.title': 'Welcome to Quantus Learning',
    'welcome.intro': 'Learn electronics by doing: work through the tasks yourself and check every step here.',
    'welcome.correctness.title': 'No guarantee of correctness',
    'welcome.correctness':
      'The tasks, texts and results are checked with care, but they can contain mistakes. Quantus Learning does not replace your teacher or your textbook; check important results yourself. Use it at your own risk.',
    'welcome.quantus.title': 'Built on Quantus',
    'welcome.quantus': 'Every calculation and the circuit editor come from Quantus, a free calculator for exact arithmetic with units. Its source code is on GitHub:',
    'welcome.quantus.link': 'Quantus on GitHub',
    'welcome.ai.title': 'Made with the help of AI',
    'welcome.ai':
      'Parts of this app, its code, texts and tasks, were written with the help of AI and then reviewed. If something looks wrong, it may be; please say so.',
    'welcome.ok': 'Understood',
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
    about: 'Über',
    'footer.powered': 'Powered by',
    'welcome.title': 'Willkommen bei Quantus Learning',
    'welcome.intro': 'Elektrotechnik lernen durch Tun: Löse die Aufgaben selbst und prüfe hier jeden Schritt.',
    'welcome.correctness.title': 'Keine Gewähr für Richtigkeit',
    'welcome.correctness':
      'Aufgaben, Texte und Ergebnisse werden sorgfältig geprüft, können aber Fehler enthalten. Quantus Learning ersetzt weder deine Lehrkraft noch dein Lehrbuch; prüfe wichtige Ergebnisse selbst nach. Die Nutzung erfolgt auf eigene Verantwortung.',
    'welcome.quantus.title': 'Auf Quantus gebaut',
    'welcome.quantus': 'Alle Berechnungen und der Schaltungseditor stammen aus Quantus, einem freien Rechner für exakte Rechnungen mit Einheiten. Der Quellcode liegt auf GitHub:',
    'welcome.quantus.link': 'Quantus auf GitHub',
    'welcome.ai.title': 'Mit Hilfe von KI erstellt',
    'welcome.ai':
      'Teile dieser App, ihr Code, ihre Texte und Aufgaben, wurden mit Hilfe von KI geschrieben und danach geprüft. Wenn dir etwas falsch vorkommt, kann es das sein; sag gern Bescheid.',
    'welcome.ok': 'Verstanden',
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
