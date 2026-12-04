import { createContext, useContext } from 'react';
import type { LevelText, Subject } from '@sdk/subject';
import type { Level } from './settings';
import type { WorksheetGenerator } from './worksheet/model';
import { SHARED_INTRODUCTION } from './einfuehrung';

export type { LevelText, Subject };

/** The text of `level` in `subject`. */
export const levelText = (subject: Subject, level: Level): LevelText => subject.levels[level - 1];

/** A subject's Einführung: the app's shared T1 and T2 first, then the pack's own. */
export const introductionOf = (subject: Subject): WorksheetGenerator[] => [...SHARED_INTRODUCTION, ...subject.introduction];

/** A subject's lessons: its Einführung, then its task families. */
export const lessonsOf = (subject: Subject): WorksheetGenerator[] => [...introductionOf(subject), ...subject.worksheets];

/** What stands for a subject while no pack gives one: no lessons, the levels by number. */
export const NO_SUBJECT: Subject = {
  id: '',
  version: '',
  title: { en: 'No subject', de: 'Kein Fach' },
  intro: { en: '', de: '' },
  introduction: [],
  worksheets: [],
  exams: [],
  buildsOn: {},
  milestones: [],
  world: 'islands',
  levels: [1, 2, 3, 4].map((n) => ({ name: { en: `Level ${n}`, de: `Stufe ${n}` }, meaning: { en: '', de: '' } })) as unknown as Subject['levels'],
};

/** The subjects shown: those still being made (`debugOnly`) only with the test tools on. */
export const shownSubjects = (subjects: Subject[], debug: boolean) => subjects.filter((subject) => debug || !subject.debugOnly);

/** The subject `id` of `subjects`, or the first for none or one not known. */
export const subjectOf = (subjects: Subject[], id: string | undefined) => subjects.find((subject) => subject.id === id) ?? subjects[0] ?? NO_SUBJECT;

/** Every subject the packs give, in the order of the tabs; the first is the start page's. */
export const SubjectsContext = createContext<Subject[]>([]);
export const useSubjects = () => useContext(SubjectsContext);

/** The subject of the page shown, for the links its parts make. */
export const SubjectContext = createContext<Subject>(NO_SUBJECT);
export const useSubject = () => useContext(SubjectContext);
