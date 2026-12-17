import { useState } from 'react';
import type { BookMode } from '../route';
import { LEVELS, type Aids, type Level } from '../settings';

/** Where the teacher's saved links are kept. */
const KEY = 'quantus-learning.teacher-links';
/** The most links kept; the oldest go first. */
export const SAVED_KEPT = 30;

/** The link builder's form as it was, to fill it in again. */
export interface LinkForm {
  subject: string;
  /** The task select's value: `lesson:<id>`, `exam:<id>`. */
  choice: string;
  given: string;
  level: Level;
  aids: Aids | null;
  seed: string;
  /** The families of a "Gemischte Übung"; null: all. */
  families: string[] | null;
  /** The groups of a class set, and whether they share the variant; null: no class set. */
  classSet: { count: number; sameGiven: boolean } | null;
  /** What the sheet opens of the Formelsammlung; null (or not there, saved before) all of it. */
  book?: BookMode | null;
}

/** A link the teacher saved under a name. */
export interface SavedLink {
  name: string;
  /** When it was saved, also its id. */
  saved: number;
  /** The task's title in the language set when it was saved. */
  title: string;
  /** The links, one or a group's each (`A: …` a line). */
  links: string;
  form: LinkForm;
}

const isSaved = (item: unknown): item is SavedLink => {
  const link = item as SavedLink;
  return !!link && typeof link.name === 'string' && typeof link.saved === 'number' && typeof link.links === 'string' && !!link.form && LEVELS.includes(link.form.level);
};

/** The saved links, newest first; none if the storage holds none or something else. */
export function loadSaved(): SavedLink[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(items) ? items.filter(isSaved) : [];
  } catch {
    return [];
  }
}

/** `list` with `link` first; one of the same name gives way to it, and only the newest `SAVED_KEPT` stay. */
export const withSaved = (list: SavedLink[], link: SavedLink): SavedLink[] => [link, ...list.filter((l) => l.name !== link.name)].slice(0, SAVED_KEPT);

/** The saved links and the ways to change them, written to local storage on every change. */
export function useSavedLinks() {
  const [list, setList] = useState(loadSaved);
  const store = (next: SavedLink[]) => {
    setList(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Full or refused: the list stays for this visit.
    }
  };
  return {
    list,
    save: (link: SavedLink) => store(withSaved(list, link)),
    remove: (saved: number) => store(list.filter((l) => l.saved !== saved)),
  };
}
