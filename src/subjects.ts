import { createContext, useContext } from 'react';
import type { LevelText, Subject } from '@sdk/subject';
import type { Level } from './settings';
import type { WorksheetGenerator } from './worksheet/model';
import { ELECTRICAL } from '../content/electrical/subject';

export type { LevelText, Subject };

/** The text of `level` in `subject`. */
export const levelText = (subject: Subject, level: Level): LevelText => subject.levels[level - 1];

/** Every subject, in the order of the tabs; the first is the start page's. */
export const SUBJECTS: Subject[] = [ELECTRICAL];

/** A subject's lessons: its Einführung, then its task families. */
export const lessonsOf = (subject: Subject): WorksheetGenerator[] => [...subject.introduction, ...subject.worksheets];

/** The subject `id`, or the first for none or one not known. */
export const subjectOf = (id: string | undefined) => SUBJECTS.find((subject) => subject.id === id) ?? SUBJECTS[0];

/** The subject of the page shown, for the links its parts make. */
export const SubjectContext = createContext<Subject>(SUBJECTS[0]);
export const useSubject = () => useContext(SubjectContext);
