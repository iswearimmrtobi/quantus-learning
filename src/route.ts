import { useCallback, useEffect, useState } from 'react';
import { AIDS_OFF, LEVELS, type Aids, type Level } from './settings';

/**
 * Where the learner is, as the URL's hash says: `#/<subject>/lesson/<id>?seed=…&given=…&level=…&aids=…`,
 * or the start page for anything else: of the subject `#/<subject>` names, else of the first; with
 * `/introduction` after it (`#/introduction` for the first), its tab of the Einführung; with
 * `/map-lab`, the Map lab (debug mode: a world of made-up topics, for trying the map generator).
 * `seed` fixes the generated task, `given` the variant of what it gives (drawn from the seed
 * without it); `level` (1–4) and `aids` (the aids that are on, by name, comma-separated, or
 * `none`) override the settings, so a link can fix them, e.g. for a test.
 * `from` names the task families a "Gemischte Übung" draws from, comma-separated. An exam task is
 * `#/<subject>/exam/<id>?seed=…&level=…&part=…`, the same but for the variant and the families; `part` is the
 * letter of the part's tab it opens on. `#/teacher` is the teacher's link builder.
 * `#/dev/<subject>/lesson/<id>` is the seed gallery of a lesson (debug mode).
 */
export type Route = { kind: 'lessons'; subject?: string; tab?: StartTab } | { kind: 'teacher' } | { kind: 'gallery'; subject: string; id: string } | Task;

/** A tab of the start page besides the subject's own. */
export type StartTab = 'introduction' | 'map-lab';

/** A worksheet or an exam, as its link gives it. */
export type Task = { kind: 'lesson' | 'exam'; subject: string; id: string; seed?: string; given?: string; level?: Level; aids?: Aids; from?: string[]; part?: string };

/** The tabs a start page has; no subject may take one of these as its id. */
export const START_TABS: StartTab[] = ['introduction', 'map-lab'];
const isTab = (name: string): name is StartTab => (START_TABS as string[]).includes(name);

/** The page names no subject may take as its id: the start page's tabs, the teacher's page and the authors' (`dev`). */
export const RESERVED_NAMES: string[] = [...START_TABS, 'teacher', 'dev'];

const AID_NAMES = Object.keys(AIDS_OFF) as (keyof Aids)[];

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?', 2);
  const names = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (names.length === 1 && names[0] === 'teacher') return { kind: 'teacher' };
  if (names.length === 4 && names[0] === 'dev' && names[2] === 'lesson') return { kind: 'gallery', subject: names[1], id: names[3] };
  if (names.length === 1) return isTab(names[0]) ? { kind: 'lessons', tab: names[0] } : { kind: 'lessons', subject: names[0] };
  if (names.length === 2 && !isTab(names[0]) && isTab(names[1])) return { kind: 'lessons', subject: names[0], tab: names[1] };
  if (names.length !== 3 || isTab(names[0]) || (names[1] !== 'lesson' && names[1] !== 'exam')) return { kind: 'lessons' };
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
  const aids = params.get('aids');
  if (aids !== null) {
    const on = new Set(aids.split(','));
    route.aids = Object.fromEntries(AID_NAMES.map((name) => [name, on.has(name)])) as unknown as Aids;
  }
  return route;
}

export function routeHash(route: Route): string {
  if (route.kind === 'teacher') return '#/teacher';
  if (route.kind === 'gallery') return `#/dev/${encodeURIComponent(route.subject)}/lesson/${encodeURIComponent(route.id)}`;
  if (route.kind === 'lessons') {
    const path = `${route.subject ? `/${encodeURIComponent(route.subject)}` : ''}${route.tab ? `/${route.tab}` : ''}`;
    return `#${path || '/'}`;
  }
  const params = new URLSearchParams();
  if (route.seed) params.set('seed', route.seed);
  if (route.given) params.set('given', route.given);
  if (route.from?.length) params.set('from', route.from.join(','));
  if (route.level) params.set('level', String(route.level));
  if (route.part) params.set('part', route.part);
  if (route.aids) {
    const on = AID_NAMES.filter((name) => route.aids![name]);
    params.set('aids', on.length ? on.join(',') : 'none');
  }
  const query = params.toString().replace(/%2C/g, ',');
  return `#/${encodeURIComponent(route.subject)}/${route.kind}/${encodeURIComponent(route.id)}${query ? `?${query}` : ''}`;
}

/**
 * A teacher's link: the page `base` with the task as `route` gives it (lesson or exam, seed, the
 * variant given, the families of a practice) and the `level` fixed, e.g. 4 for a test; the level's
 * own aids.
 */
export const teacherLink = (base: string, route: Task, level: Level) =>
  `${base}${routeHash({ ...route, level, aids: undefined, part: undefined })}`;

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
