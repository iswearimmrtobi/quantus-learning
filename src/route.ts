import { useCallback, useEffect, useState } from 'react';
import { AIDS_OFF, LEVELS, type Aids, type Level } from './settings';

/**
 * Where the learner is, as the URL's hash says: `#/<subject>/lesson/<id>?seed=…&given=…&level=…&aids=…`;
 * `#/<subject>` the subject's page, with `/formulas` after it its Formelsammlung (`?card=<id>`
 * scrolls to a card), with `/map-lab` the Map lab (debug mode: a world of made-up topics, for
 * trying the map generator); `/introduction` after it, an old link to the
 * Einführung's tab, is the subject's page now, which starts with the Einführung;
 * the site's start page, a card per subject, for `#/` and anything else.
 * `seed` fixes the generated task, `given` the variant of what it gives (drawn from the seed
 * without it); `level` (1–4) and `aids` (the aids that are on, by name, comma-separated, or
 * `none`) override the settings, so a link can fix them, e.g. for a test; `book` (`cards`,
 * `closed`) lets a sheet open only the cards of its topics, or none.
 * `from` names the task families a "Gemischte Übung" draws from, comma-separated. An exam task is
 * `#/<subject>/exam/<id>?seed=…&level=…&part=…`, the same but for the variant and the families; `part` is the
 * letter of the part's tab it opens on. `#/teacher` is the teacher's link builder, `#/teacher/results`
 * the results their learners' codes give.
 * `#/dev/<subject>/lesson/<id>` is the seed gallery of a lesson (debug mode).
 */
export type Route = { kind: 'home' } | { kind: 'lessons'; subject: string; tab?: StartTab; card?: string } | { kind: 'teacher'; tab?: TeacherTab } | { kind: 'gallery'; subject: string; id: string } | Task;

/** The teacher's page besides the link builder: the results pasted in. */
export type TeacherTab = 'results';

/** A page of a subject besides its own: its Formelsammlung, the Map lab. */
export type StartTab = 'formulas' | 'map-lab';

/** A worksheet or an exam, as its link gives it. */
export type Task = { kind: 'lesson' | 'exam'; subject: string; id: string; seed?: string; given?: string; level?: Level; aids?: Aids; from?: string[]; part?: string; book?: BookMode };

/** What a sheet opens of the Formelsammlung, as a teacher's link may set it: only cards, or nothing. */
export type BookMode = 'cards' | 'closed';
const BOOK_MODES: BookMode[] = ['cards', 'closed'];

/** The pages a subject has besides its own; no subject may take one of these as its id. */
export const START_TABS: StartTab[] = ['formulas', 'map-lab'];
/** The page names no subject may take as its id: these, `introduction` (old links to its tab), the teacher's page and the authors' (`dev`). */
export const RESERVED_NAMES: string[] = [...START_TABS, 'introduction', 'teacher', 'dev'];
const isTab = (name: string): name is StartTab => (START_TABS as string[]).includes(name);
const isReserved = (name: string) => RESERVED_NAMES.includes(name);

const AID_NAMES = Object.keys(AIDS_OFF) as (keyof Aids)[];

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?', 2);
  const names = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (names.length === 1 && names[0] === 'teacher') return { kind: 'teacher' };
  if (names.length === 2 && names[0] === 'teacher' && names[1] === 'results') return { kind: 'teacher', tab: 'results' };
  if (names.length === 4 && names[0] === 'dev' && names[2] === 'lesson') return { kind: 'gallery', subject: names[1], id: names[3] };
  if (names.length === 1) return isReserved(names[0]) ? { kind: 'home' } : { kind: 'lessons', subject: names[0] };
  if (names.length === 2 && !isReserved(names[0]) && isTab(names[1])) {
    const card = names[1] === 'formulas' ? new URLSearchParams(query).get('card') : null;
    return { kind: 'lessons', subject: names[0], tab: names[1], ...(card ? { card } : {}) };
  }
  if (names.length === 2 && !isReserved(names[0]) && names[1] === 'introduction') return { kind: 'lessons', subject: names[0] };
  if (names.length !== 3 || isReserved(names[0]) || (names[1] !== 'lesson' && names[1] !== 'exam')) return { kind: 'home' };
  const params = new URLSearchParams(query);
  const route: Task = { kind: names[1], subject: names[0], id: names[2] };
  const seed = params.get('seed');
  if (seed) route.seed = seed;
  const given = params.get('given');
  if (given) route.given = given;
  const from = params.get('from');
  if (from) route.from = from.split(',').filter(Boolean);
  const part = params.get('part');
  if (part) route.part = part;
  const level = Number(params.get('level')) as Level;
  if (LEVELS.includes(level)) route.level = level;
  const book = params.get('book') as BookMode | null;
  if (book && BOOK_MODES.includes(book)) route.book = book;
  const aids = params.get('aids');
  if (aids !== null) {
    const on = new Set(aids.split(','));
    route.aids = Object.fromEntries(AID_NAMES.map((name) => [name, on.has(name)])) as unknown as Aids;
  }
  return route;
}

export function routeHash(route: Route): string {
  if (route.kind === 'teacher') return route.tab ? `#/teacher/${route.tab}` : '#/teacher';
  if (route.kind === 'gallery') return `#/dev/${encodeURIComponent(route.subject)}/lesson/${encodeURIComponent(route.id)}`;
  if (route.kind === 'home') return '#/';
  if (route.kind === 'lessons')
    return `#/${encodeURIComponent(route.subject)}${route.tab ? `/${route.tab}` : ''}${route.tab === 'formulas' && route.card ? `?card=${encodeURIComponent(route.card)}` : ''}`;
  const params = new URLSearchParams();
  if (route.seed) params.set('seed', route.seed);
  if (route.given) params.set('given', route.given);
  if (route.from?.length) params.set('from', route.from.join(','));
  if (route.level) params.set('level', String(route.level));
  if (route.part) params.set('part', route.part);
  if (route.book) params.set('book', route.book);
  if (route.aids) {
    const on = AID_NAMES.filter((name) => route.aids![name]);
    params.set('aids', on.length ? on.join(',') : 'none');
  }
  const query = params.toString().replace(/%2C/g, ',');
  return `#/${encodeURIComponent(route.subject)}/${route.kind}/${encodeURIComponent(route.id)}${query ? `?${query}` : ''}`;
}

/**
 * A teacher's link: the page `base` with the task as `route` gives it (lesson or exam, seed, the
 * variant given, the families of a practice) and the `level` fixed, e.g. 4 for a test; the
 * `aids` chosen, or without them the level's own; the Formelsammlung as `book` sets it, or open.
 */
export const teacherLink = (base: string, route: Task, level: Level, aids?: Aids, book?: BookMode) =>
  `${base}${routeHash({ ...route, level, aids, part: undefined, book })}`;

/** The current route, following back and forward; `go` adds a history entry, `replace` does not. */
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const changed = () => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  const go = useCallback((next: Route) => {
    location.hash = routeHash(next);
  }, []);
  const replace = useCallback((next: Route) => {
    location.replace(routeHash(next));
  }, []);
  return [route, go, replace] as const;
}
