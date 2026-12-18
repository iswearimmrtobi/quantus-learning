import type { Subject } from '@sdk/subject';
import { rememberBook, subjectBook } from '../book/model';

/**
 * A pack being ported (M21.9–21.12): a TypeScript pack (`subject.ts`) whose folder also holds a
 * `pack.yaml` with the lessons, exams and book already written in the format 2. The subject is
 * the TypeScript one, each lesson, Einführung and exam the YAML pack has taking the place of the
 * TypeScript one with the same id, and the YAML pack's book its Formelsammlung. Its order,
 * badges, levels and map stay the TypeScript pack's until the switch removes it.
 */
export function mergePorted(typescript: Subject, ported: Subject): Subject {
  const swap = <T extends { id: string }>(old: readonly T[], next: readonly T[]) => old.map((item) => next.find((n) => n.id === item.id) ?? item);
  const subject: Subject = {
    ...typescript,
    introduction: swap(typescript.introduction, ported.introduction),
    worksheets: swap(typescript.worksheets, ported.worksheets),
    exams: swap(typescript.exams, ported.exams),
  };
  const book = subjectBook(ported);
  if (book) rememberBook(subject, book);
  return subject;
}
