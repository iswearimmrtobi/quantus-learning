import type { Subject } from '../subjects';
import { text } from '@sdk/text';
import type { WorldInput } from './layout';

/**
 * The seed of a subject's world: the subject, its families with their (English) titles in the
 * catalogue's order, and its exams. The same lessons give the same world; a lesson added, renamed
 * or moved gives another.
 */
export const worldSeed = (subject: Pick<Subject, 'id' | 'worksheets' | 'exams'>) =>
  [subject.id, ...subject.worksheets.map((w) => `${w.family}:${text(w.title, 'en')}`), ...subject.exams.map((e) => `exam:${e.id}`)].join('|');

/** What the world of `subject` is made from. */
export const worldInput = (subject: Pick<Subject, 'id' | 'worksheets' | 'exams' | 'milestones' | 'buildsOn'>): WorldInput => ({
  families: subject.worksheets.map((w) => w.family),
  buildsOn: subject.buildsOn,
  groups: subject.milestones.map((m) => ({ id: m.id, families: m.families })),
  exams: subject.exams.map((e) => ({ id: e.id, families: e.families })),
  seed: worldSeed(subject),
});
