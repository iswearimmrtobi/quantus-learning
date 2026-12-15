import type { Milestone, Subject } from '@sdk/subject';
import { chaptersOf } from '../worksheet/chapters';
import type { Lesson } from '../worksheet/families';

/** At most this many milestones to a page of the world map. */
export const PAGE_MAX = 4;

/** A page of a subject's world map: some of its milestones, and the families on it in the catalogue's order. */
export interface WorldPage {
  milestones: Milestone[];
  families: string[];
}

type PagedSubject = Pick<Subject, 'id' | 'worksheets' | 'exams' | 'milestones' | 'buildsOn'>;

/**
 * How many milestones each page takes, `n` in all: as few pages as hold `PAGE_MAX` each, as even
 * as can be, the bigger ones first (6 → 3, 3; 7 → 4, 3).
 */
export function pageSizes(n: number): number[] {
  const pages = Math.max(1, Math.ceil(n / PAGE_MAX));
  return Array.from({ length: pages }, (_, i) => Math.floor(n / pages) + (i < n % pages ? 1 : 0));
}

/**
 * The pages of `subject`'s world map: its milestones' chapters dealt out by `pageSizes`, a run of
 * families in no milestone on the page of the chapter before it (at the start, the first). When the
 * milestones are no chapters (see `chaptersOf`), one page holds everything.
 */
export function pagesOf(subject: { worksheets: Lesson[]; milestones: Milestone[] }): WorldPage[] {
  const chapters = chaptersOf(subject.worksheets, subject.milestones);
  const sizes = pageSizes(chapters.filter((c) => c.milestone).length);
  const pages: WorldPage[] = sizes.map(() => ({ milestones: [], families: [] }));
  let page = 0;
  for (const chapter of chapters) {
    if (chapter.milestone) {
      if (pages[page].milestones.length >= sizes[page]) page++;
      pages[page].milestones.push(chapter.milestone);
    }
    pages[page].families.push(...chapter.lessons.map((l) => l.family));
  }
  return pages;
}

/** The page `family` is on, else the first. */
export const pageOfFamily = (pages: WorldPage[], family: string | undefined): number => Math.max(0, pages.findIndex((p) => family !== undefined && p.families.includes(family)));

/**
 * The page an exam stands on: the one of its last family in the catalogue's order, so it is on
 * one page only (-1 when it has no family of the subject).
 */
export function pageOfExam(pages: WorldPage[], subject: { worksheets: Lesson[] }, families: string[]): number {
  const last = subject.worksheets.filter((w) => families.includes(w.family)).at(-1)?.family;
  return last === undefined ? -1 : pages.findIndex((p) => p.families.includes(last));
}

/**
 * `subject` cut to its page `index`: the families, milestones and exams on it. With a single page
 * the subject itself, so its world stays the one it always was.
 */
export function pageSubject<S extends PagedSubject>(subject: S, index: number, pages: WorldPage[] = pagesOf(subject)): S {
  if (pages.length <= 1) return subject;
  const page = pages[index];
  return {
    ...subject,
    id: `${subject.id}#${index + 1}`,
    worksheets: subject.worksheets.filter((w) => page.families.includes(w.family)),
    milestones: page.milestones,
    exams: subject.exams.filter((e) => pageOfExam(pages, subject, e.families) === index),
  };
}
