import type { Milestone } from '@sdk/subject';
import type { Lesson } from './families';
import type { Step } from './path';

/**
 * A chapter of a subject's page: the families of one milestone that follow each other in the
 * catalogue's order, or a run of families in no milestone (`milestone` undefined).
 */
export interface Chapter<L extends Lesson = Lesson> {
  milestone?: Milestone;
  lessons: L[];
}

/**
 * The chapters of `lessons`, in their order: a new chapter starts wherever the milestone changes.
 * A subject whose milestones cover no family has one chapter without a milestone.
 */
export function chaptersOf<L extends Lesson>(lessons: L[], milestones: Milestone[]): Chapter<L>[] {
  const chapters: Chapter<L>[] = [];
  for (const lesson of lessons) {
    const milestone = milestones.find((m) => m.families.includes(lesson.family));
    const last = chapters.at(-1);
    if (last && last.milestone === milestone) last.lessons.push(lesson);
    else chapters.push({ milestone, lessons: [lesson] });
  }
  return chapters;
}

/**
 * The chapter the learner works in (its index): the one holding the lesson the path continues or
 * offers next, else the first not finished, else none (-1).
 */
export function openChapter(chapters: Chapter[], done: Set<string>, steps: Step[]): number {
  const step = steps.find((s) => s.kind !== 'repeat');
  const at = step ? chapters.findIndex((c) => c.lessons.some((l) => l.id === step.lesson)) : -1;
  return at >= 0 ? at : chapters.findIndex((c) => c.lessons.some((l) => !done.has(l.family)));
}
