import { createContext, useContext } from 'react';
import type { ExamGenerator } from './exam/model';
import type { Milestone } from './game';
import type { Aids, Level } from './settings';
import { EXAMS } from './exams';
import type { Localized } from './texts';
import type { WorksheetGenerator } from './worksheet/model';
import type { WorldStyle } from './world/scene';
import { INTRODUCTION, WORKSHEETS } from './worksheets';

/**
 * A subject: a start page of its own under a tab, with its Einführung, its task families (mapped
 * along what builds on what) and its exams. Electrical engineering is the only one so far; digital
 * and maths are to follow.
 */
export interface Subject {
  id: string;
  title: Localized;
  /** A line or two under the title on its start page: what the subject covers. */
  intro: Localized;
  introduction: WorksheetGenerator[];
  worksheets: WorksheetGenerator[];
  exams: ExamGenerator[];
  /** Its own badges, for groups of its families done. */
  milestones: Milestone[];
  /** How its world map looks: drawn from a seed of its lessons in this style. */
  world: WorldStyle;
  /** What its four levels are called and ask of the learner (1 the most guided, 4 the exam). */
  levels: [LevelText, LevelText, LevelText, LevelText];
  /** The aids its figure draws by itself, which the learner may switch off under "Anpassen"; none if not given. */
  aids?: (keyof Aids)[];
}

/** A level as a subject names it, and what it asks of the learner. */
export interface LevelText {
  name: Localized;
  meaning: Localized;
}

/** The text of `level` in `subject`. */
export const levelText = (subject: Subject, level: Level): LevelText => subject.levels[level - 1];

export const ELECTRICAL: Subject = {
  id: 'electrical',
  title: { en: 'Electrical engineering', de: 'Elektrotechnik' },
  intro: {
    en: "From Ohm's law to equivalent sources, on real circuits. Every task is drawn anew with its own values, and every answer is checked by the Quantus engine.",
    de: 'Vom Ohmschen Gesetz bis zur Ersatzquelle, an echten Schaltungen. Jede Aufgabe wird mit eigenen Werten neu gezogen, und jede Antwort prüft die Quantus-Engine.',
  },
  introduction: INTRODUCTION,
  worksheets: WORKSHEETS,
  exams: EXAMS,
  world: 'islands',
  levels: [
    {
      name: { en: '1 Guided', de: '1 Geführt' },
      meaning: { en: 'The editor draws arrows, junctions and loops; you pick what the text gives.', de: 'Der Editor zeichnet Pfeile, Knoten und Maschen; du ordnest zu, was der Text angibt.' },
    },
    {
      name: { en: '2 Calculate yourself', de: '2 Selbst rechnen' },
      meaning: { en: 'You write down what is given and asked and draw the aids yourself.', de: 'Du schreibst Gegebenes und Gesuchtes selbst auf und zeichnest die Hilfen selbst.' },
    },
    {
      name: { en: '3 Draw yourself', de: '3 Selbst zeichnen' },
      meaning: { en: 'On top of that you draw the circuit from the text, name its parts and frame them.', de: 'Dazu zeichnest du die Schaltung aus dem Text, benennst ihre Bauteile und rahmst sie ein.' },
    },
    {
      name: { en: '4 Exam', de: '4 Prüfung' },
      meaning: { en: 'Like 3, with no hints, no locks and no solution.', de: 'Wie 3, ohne Hinweise, ohne Sperren und ohne Lösung.' },
    },
  ],
  aids: ['junctions', 'currentArrows', 'voltageArrows', 'loops', 'working'],
  milestones: [
    {
      id: 'basics',
      sign: 'Ω',
      title: { en: 'Basics', de: 'Grundlagen' },
      how: { en: "Finish the circuit, Ohm's law, series and parallel connection.", de: 'Schließe Stromkreis, Ohmsches Gesetz, Reihen- und Parallelschaltung ab.' },
      families: ['B0', 'B1', 'B4', 'B5'],
    },
    {
      id: 'networks',
      sign: 'Σ',
      title: { en: 'Networks', de: 'Netzwerke' },
      how: { en: "Finish mixed networks and Kirchhoff's rules.", de: 'Schließe gemischte Schaltungen und Kirchhoffsche Regeln ab.' },
      families: ['B7', 'B10'],
    },
  ],
};

/** Every subject, in the order of the tabs; the first is the start page's. */
export const SUBJECTS: Subject[] = [ELECTRICAL];

/** A subject's lessons: its Einführung, then its task families. */
export const lessonsOf = (subject: Subject): WorksheetGenerator[] => [...subject.introduction, ...subject.worksheets];

/** The subject `id`, or the first for none or one not known. */
export const subjectOf = (id: string | undefined) => SUBJECTS.find((subject) => subject.id === id) ?? SUBJECTS[0];

/** The subject of the page shown, for the links its parts make. */
export const SubjectContext = createContext<Subject>(SUBJECTS[0]);
export const useSubject = () => useContext(SubjectContext);
