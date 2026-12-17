import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { parseRoute, routeHash, teacherLink, useRoute, type Route } from './route';
import { AIDS_OFF } from './settings';

describe('routes', () => {
  it('reads a lesson with its seed and aids', () => {
    expect(parseRoute('#/electrical/lesson/kirchhoff-rules?seed=42&aids=junctions,loops')).toEqual({
      kind: 'lesson',
      subject: 'electrical',
      id: 'kirchhoff-rules',
      seed: '42',
      aids: { ...AIDS_OFF, junctions: true, loops: true },
    });
    expect(parseRoute('#/electrical/lesson/kirchhoff-rules')).toEqual({ kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules' });
    expect(parseRoute('#/electrical/lesson/x?aids=none')).toEqual({ kind: 'lesson', subject: 'electrical', id: 'x', aids: AIDS_OFF });
  });

  it('reads the seed gallery of a lesson', () => {
    expect(parseRoute('#/dev/maths/lesson/rearranging')).toEqual({ kind: 'gallery', subject: 'maths', id: 'rearranging' });
    expect(routeHash({ kind: 'gallery', subject: 'maths', id: 'rearranging' })).toBe('#/dev/maths/lesson/rearranging');
    expect(parseRoute('#/dev/maths/exam/x')).toEqual({ kind: 'home' });
  });

  it('reads a level, and only one of 1–4', () => {
    expect(parseRoute('#/electrical/lesson/x?level=3')).toEqual({ kind: 'lesson', subject: 'electrical', id: 'x', level: 3 });
    expect(parseRoute('#/electrical/lesson/x?level=9')).toEqual({ kind: 'lesson', subject: 'electrical', id: 'x' });
  });

  it('makes a teacher\'s link that fixes lesson, seed, variant and level', () => {
    const link = teacherLink('https://learn.example/', { kind: 'lesson', subject: 'electrical', id: 'series', seed: '7', given: 'current', aids: AIDS_OFF }, 4);
    expect(link).toBe('https://learn.example/#/electrical/lesson/series?seed=7&given=current&level=4');
    expect(parseRoute(link.slice(link.indexOf('#')))).toEqual({ kind: 'lesson', subject: 'electrical', id: 'series', seed: '7', given: 'current', level: 4 });
  });

  it('makes a teacher\'s link with the aids chosen, or the level\'s', () => {
    const route = { kind: 'lesson' as const, subject: 'electrical', id: 'series', seed: '7' };
    const chosen = { ...AIDS_OFF, loops: true };
    const link = teacherLink('https://learn.example/', route, 3, chosen);
    expect(link).toBe('https://learn.example/#/electrical/lesson/series?seed=7&level=3&aids=loops');
    expect(parseRoute(link.slice(link.indexOf('#')))).toEqual({ ...route, level: 3, aids: chosen });
    expect(teacherLink('https://learn.example/', route, 3)).toBe('https://learn.example/#/electrical/lesson/series?seed=7&level=3');
  });

  it('keeps what a teacher\'s link opens of the Formelsammlung: only cards, or nothing', () => {
    const route = { kind: 'lesson' as const, subject: 'electrical', id: 'series', seed: '7' };
    const link = teacherLink('https://learn.example/', route, 4, undefined, 'cards');
    expect(link).toBe('https://learn.example/#/electrical/lesson/series?seed=7&level=4&book=cards');
    expect(parseRoute(link.slice(link.indexOf('#')))).toEqual({ ...route, level: 4, book: 'cards' });
    expect(parseRoute('#/electrical/lesson/series?book=closed')).toMatchObject({ book: 'closed' });
    expect(parseRoute('#/electrical/lesson/series?book=open')).not.toHaveProperty('book');
  });

  it('reads an exam with its seed and level, and gives a teacher\'s link to it', () => {
    expect(parseRoute('#/electrical/exam/motorhome?seed=5&level=4')).toEqual({ kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '5', level: 4 });
    expect(teacherLink('https://learn.example/', { kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '5' }, 4)).toBe('https://learn.example/#/electrical/exam/motorhome?seed=5&level=4');
  });

  it('keeps the part of an exam a link opens on, but not in a teacher\'s link', () => {
    expect(parseRoute('#/electrical/exam/motorhome?seed=5&part=b')).toEqual({ kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '5', part: 'b' });
    expect(routeHash({ kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '5', part: 'b' })).toBe('#/electrical/exam/motorhome?seed=5&part=b');
    expect(teacherLink('https://learn.example/', { kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '5', part: 'b' }, 4)).toBe('https://learn.example/#/electrical/exam/motorhome?seed=5&level=4');
  });

  it('shows the start page for anything else', () => {
    for (const hash of ['', '#', '#/', '#/a/nothing', '#/electrical/lesson/', '#/electrical/lesson/a/b', '#/electrical/exams/a', '#/introduction/lesson/a', '#/introduction', '#/map-lab'])
      expect(parseRoute(hash)).toEqual({ kind: 'home' });
  });

  it('reads a subject and its Map lab, and drops links of the old shape', () => {
    expect(parseRoute('#/digital')).toEqual({ kind: 'lessons', subject: 'digital' });
    // The Einführung had a tab of its own; it is the top of the subject's page now.
    expect(parseRoute('#/electrical/introduction')).toEqual({ kind: 'lessons', subject: 'electrical' });
    expect(parseRoute('#/digital/map-lab')).toEqual({ kind: 'lessons', subject: 'digital', tab: 'map-lab' });
    expect(parseRoute('#/electrical/formulas')).toEqual({ kind: 'lessons', subject: 'electrical', tab: 'formulas' });
    expect(parseRoute('#/electrical/formulas?card=ohm')).toEqual({ kind: 'lessons', subject: 'electrical', tab: 'formulas', card: 'ohm' });
    expect(parseRoute('#/formulas')).toEqual({ kind: 'home' });
    expect(parseRoute('#/lesson/series?seed=1')).toEqual({ kind: 'home' });
    expect(parseRoute('#/teacher')).toEqual({ kind: 'teacher' });
    expect(parseRoute('#/teacher/results')).toEqual({ kind: 'teacher', tab: 'results' });
    expect(parseRoute('#/teacher/other')).toEqual({ kind: 'home' });
  });

  it('writes what it reads', () => {
    const routes: Route[] = [
      { kind: 'home' },
      { kind: 'lessons', subject: 'digital' },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules' },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: '7' },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: '7', given: 'terminal' },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: 'a b', aids: { ...AIDS_OFF, currentArrows: true, working: true } },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', aids: AIDS_OFF },
      { kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', level: 2, aids: AIDS_OFF },
      { kind: 'lesson', subject: 'electrical', id: 'practice', seed: '7', from: ['B1', 'B4'] },
      { kind: 'exam', subject: 'electrical', id: 'motorhome', seed: '7', level: 4 },
      { kind: 'lesson', subject: 'maths', id: 'linear-equations', seed: '1' },
      { kind: 'lessons', subject: 'digital', tab: 'map-lab' },
      { kind: 'lessons', subject: 'electrical', tab: 'formulas' },
      { kind: 'lessons', subject: 'electrical', tab: 'formulas', card: 'loaded-divider' },
      { kind: 'teacher' },
      { kind: 'teacher', tab: 'results' },
    ];
    for (const route of routes) expect(parseRoute(routeHash(route))).toEqual(route);
    expect(routeHash(routes[5])).toBe('#/electrical/lesson/kirchhoff-rules?seed=a+b&aids=currentArrows,working');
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
    expect(seen).toEqual({ kind: 'home' });

    await act(async () => {
      go!({ kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: '3' });
      await hashChange();
    });
    expect(location.hash).toBe('#/electrical/lesson/kirchhoff-rules?seed=3');
    expect(seen).toEqual({ kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: '3' });

    await act(async () => {
      history.back();
      await hashChange();
    });
    expect(seen).toEqual({ kind: 'home' });

    await act(async () => {
      history.forward();
      await hashChange();
    });
    expect(seen).toEqual({ kind: 'lesson', subject: 'electrical', id: 'kirchhoff-rules', seed: '3' });
    root.unmount();
  });
});
