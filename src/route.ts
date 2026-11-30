import { useCallback, useEffect, useState } from 'react';
import { AIDS_OFF, type Aids } from './settings';

/**
 * Where the learner is, as the URL's hash says: `#/lesson/<id>?seed=…&aids=…`, or the lesson list
 * for anything else. `seed` fixes the generated task; `aids` (the aids that are on, by name,
 * comma-separated, or `none`) overrides the settings, so a link can fix them, e.g. for a test.
 */
export type Route = { kind: 'lessons' } | { kind: 'lesson'; id: string; seed?: string; aids?: Aids };

const AID_NAMES = Object.keys(AIDS_OFF) as (keyof Aids)[];

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?', 2);
  const match = /^\/lesson\/([^/]+)\/?$/.exec(path);
  if (!match) return { kind: 'lessons' };
  const params = new URLSearchParams(query);
  const route: Route = { kind: 'lesson', id: decodeURIComponent(match[1]) };
  const seed = params.get('seed');
  if (seed) route.seed = seed;
  const aids = params.get('aids');
  if (aids !== null) {
    const on = new Set(aids.split(','));
    route.aids = Object.fromEntries(AID_NAMES.map((name) => [name, on.has(name)])) as unknown as Aids;
  }
  return route;
}

export function routeHash(route: Route): string {
  if (route.kind === 'lessons') return '#/';
  const params = new URLSearchParams();
  if (route.seed) params.set('seed', route.seed);
  if (route.aids) {
    const on = AID_NAMES.filter((name) => route.aids![name]);
    params.set('aids', on.length ? on.join(',') : 'none');
  }
  const query = params.toString().replace(/%2C/g, ',');
  return `#/lesson/${encodeURIComponent(route.id)}${query ? `?${query}` : ''}`;
}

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
