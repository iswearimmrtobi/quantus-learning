import { useState } from 'react';
import { teacherLink } from '../route';
import type { ResultTask } from './resultCode';

/** The link that gives the task of a result again, at its level. */
export const resultLink = (task: ResultTask) =>
  teacherLink(location.origin + location.pathname, { kind: task.kind, subject: task.subject, id: task.id, seed: task.seed, given: task.given, from: task.from }, task.level);

/** The name the learner gives their results: kept while the page is open, never stored. */
let sessionName = '';

/** The learner's name for their result codes, the same on every sheet until the page is closed. */
export function useLearnerName() {
  const [name, setName] = useState(sessionName);
  const change = (next: string) => {
    sessionName = next;
    setName(next);
  };
  return [name, change] as const;
}
