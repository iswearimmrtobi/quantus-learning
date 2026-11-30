import { describe, expect, it } from 'vitest';
import { parseRoute, routeHash, type Route } from './route';
import { AIDS_OFF } from './settings';

describe('routes', () => {
  it('reads a lesson with its seed and aids', () => {
    expect(parseRoute('#/lesson/kirchhoff-rules?seed=42&aids=junctions,loops')).toEqual({
      kind: 'lesson',
      id: 'kirchhoff-rules',
      seed: '42',
      aids: { ...AIDS_OFF, junctions: true, loops: true },
    });
    expect(parseRoute('#/lesson/kirchhoff-rules')).toEqual({ kind: 'lesson', id: 'kirchhoff-rules' });
    expect(parseRoute('#/lesson/x?aids=none')).toEqual({ kind: 'lesson', id: 'x', aids: AIDS_OFF });
  });

  it('shows the lesson list for anything else', () => {
    for (const hash of ['', '#', '#/', '#/nothing', '#/lesson/', '#/lesson/a/b']) expect(parseRoute(hash)).toEqual({ kind: 'lessons' });
  });

  it('writes what it reads', () => {
    const routes: Route[] = [
      { kind: 'lessons' },
      { kind: 'lesson', id: 'kirchhoff-rules' },
      { kind: 'lesson', id: 'kirchhoff-rules', seed: '7' },
      { kind: 'lesson', id: 'kirchhoff-rules', seed: 'a b', aids: { ...AIDS_OFF, currentArrows: true, working: true } },
      { kind: 'lesson', id: 'kirchhoff-rules', aids: AIDS_OFF },
    ];
    for (const route of routes) expect(parseRoute(routeHash(route))).toEqual(route);
    expect(routeHash(routes[3])).toBe('#/lesson/kirchhoff-rules?seed=a+b&aids=currentArrows,working');
  });
});
