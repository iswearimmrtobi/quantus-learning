import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { parseRoute, routeHash, teacherLink, useRoute, type Route } from './route';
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

  it('reads a level, and only one of 1–4', () => {
    expect(parseRoute('#/lesson/x?level=3')).toEqual({ kind: 'lesson', id: 'x', level: 3 });
    expect(parseRoute('#/lesson/x?level=9')).toEqual({ kind: 'lesson', id: 'x' });
  });

  it('makes a teacher\'s link that fixes lesson, seed, variant and level', () => {
    const link = teacherLink('https://learn.example/', { kind: 'lesson', id: 'series', seed: '7', given: 'current', aids: AIDS_OFF }, 4);
    expect(link).toBe('https://learn.example/#/lesson/series?seed=7&given=current&level=4');
    expect(parseRoute(link.slice(link.indexOf('#')))).toEqual({ kind: 'lesson', id: 'series', seed: '7', given: 'current', level: 4 });
  });

  it('reads an exam with its seed and level, and gives a teacher\'s link to it', () => {
    expect(parseRoute('#/exam/motorhome?seed=5&level=4')).toEqual({ kind: 'exam', id: 'motorhome', seed: '5', level: 4 });
    expect(teacherLink('https://learn.example/', { kind: 'exam', id: 'motorhome', seed: '5' }, 4)).toBe('https://learn.example/#/exam/motorhome?seed=5&level=4');
  });

  it('keeps the part of an exam a link opens on, but not in a teacher\'s link', () => {
    expect(parseRoute('#/exam/motorhome?seed=5&part=b')).toEqual({ kind: 'exam', id: 'motorhome', seed: '5', part: 'b' });
    expect(routeHash({ kind: 'exam', id: 'motorhome', seed: '5', part: 'b' })).toBe('#/exam/motorhome?seed=5&part=b');
    expect(teacherLink('https://learn.example/', { kind: 'exam', id: 'motorhome', seed: '5', part: 'b' }, 4)).toBe('https://learn.example/#/exam/motorhome?seed=5&level=4');
  });

  it('shows the lesson list for anything else', () => {
    for (const hash of ['', '#', '#/', '#/nothing', '#/lesson/', '#/lesson/a/b', '#/exam/', '#/exams/a']) expect(parseRoute(hash)).toEqual({ kind: 'lessons' });
  });

  it('writes what it reads', () => {
    const routes: Route[] = [
      { kind: 'lessons' },
      { kind: 'lessons', subject: 'digital' },
      { kind: 'lessons', tab: 'introduction' },
      { kind: 'lessons', subject: 'digital', tab: 'introduction' },
      { kind: 'lesson', id: 'kirchhoff-rules' },
      { kind: 'lesson', id: 'kirchhoff-rules', seed: '7' },
      { kind: 'lesson', id: 'kirchhoff-rules', seed: '7', given: 'terminal' },
      { kind: 'lesson', id: 'kirchhoff-rules', seed: 'a b', aids: { ...AIDS_OFF, currentArrows: true, working: true } },
      { kind: 'lesson', id: 'kirchhoff-rules', aids: AIDS_OFF },
      { kind: 'lesson', id: 'kirchhoff-rules', level: 2, aids: AIDS_OFF },
      { kind: 'lesson', id: 'practice', seed: '7', from: ['B1', 'B4'] },
      { kind: 'exam', id: 'motorhome', seed: '7', level: 4 },
      { kind: 'lessons', tab: 'map-lab' },
      { kind: 'lessons', subject: 'digital', tab: 'map-lab' },
    ];
    for (const route of routes) expect(parseRoute(routeHash(route))).toEqual(route);
    expect(routeHash(routes[7])).toBe('#/lesson/kirchhoff-rules?seed=a+b&aids=currentArrows,working');
  });
});

describe('useRoute', () => {
  it('follows the hash, back and forward included', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

    let seen: Route | null = null;
    let go: ((route: Route) => void) | null = null;
    function Probe() {
      [seen, go] = useRoute();
      return null;
    }
    const hashChange = () => new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));

    location.hash = '';
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));
    expect(seen).toEqual({ kind: 'lessons' });

    await act(async () => {
      go!({ kind: 'lesson', id: 'kirchhoff-rules', seed: '3' });
      await hashChange();
    });
    expect(location.hash).toBe('#/lesson/kirchhoff-rules?seed=3');
    expect(seen).toEqual({ kind: 'lesson', id: 'kirchhoff-rules', seed: '3' });

    await act(async () => {
      history.back();
      await hashChange();
    });
    expect(seen).toEqual({ kind: 'lessons' });

    await act(async () => {
      history.forward();
      await hashChange();
    });
    expect(seen).toEqual({ kind: 'lesson', id: 'kirchhoff-rules', seed: '3' });
    root.unmount();
  });
});
