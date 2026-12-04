import { createContext, useContext } from 'react';
import type { LevelText, Subject } from '@sdk/subject';
import type { Level } from './settings';
import { EXAMS } from './exams';
import { BUILDS_ON } from './worksheet/families';
import type { WorksheetGenerator } from './worksheet/model';
import { INTRODUCTION, WORKSHEETS } from './worksheets';

export type { LevelText, Subject };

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
  buildsOn: BUILDS_ON,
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
