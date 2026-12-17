import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Check } from '@sdk/model';
import { GALLERY_SEEDS, solveSheet } from './gallery';
import { parseRoute } from './route';
import { SeedGallery } from './SeedGallery';
import { loadEngineForTests } from './test/engine';
import { makeSheet } from './worksheet/sheet';
import { ELECTRICAL } from '../content/electrical/subject';
import { MATHS } from '../content/maths/subject';
import { buildPack } from './format/build';
import { examplePack } from './format/example-pack';
import { DRAWING } from './interpreter/draw';
import { checkPack, subjectOf } from './interpreter/pack';

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await loadEngineForTests();
});

const lesson = (subject: typeof MATHS, id: string) => subject.worksheets.find((w) => w.id === id)!;

describe('solving a sheet for the gallery', () => {
  it('answers every station of a sheet without a figure, on every level', async () => {
    const worksheet = makeSheet(lesson(MATHS, 'rearranging'), '1', 'any');
    for (const level of [1, 2, 3, 4] as const) {
      const solved = await solveSheet(worksheet, level, 'de');
      expect(solved.wrong, `level ${level}`).toEqual([]);
      expect(solved.right.length + solved.byHand.length).toBe(solved.stations);
    }
  });

  it('solves the circuit of a sheet with a figure, and leaves its drawing to the hand', async () => {
    const worksheet = makeSheet(lesson(ELECTRICAL, 'ohm'), '1', ELECTRICAL.worksheets.find((w) => w.id === 'ohm')!.given[0].id);
    const solved = await solveSheet(worksheet, 3, 'en');
    expect(solved.wrong).toEqual([]);
    expect(solved.byHand).toContain('draw');
    expect(solved.right.length).toBeGreaterThan(0);
  });

  it('names a station the tools cannot answer right', async () => {
    const worksheet = makeSheet(lesson(MATHS, 'rearranging'), '1', 'any');
    const station = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'insert')!;
    // A value the engine cannot work out.
    (station.check as Check<'value'>).expected = '\\frac{1}{';
    const solved = await solveSheet(worksheet, 2, 'en');
    expect(solved.wrong.map((w) => w.id)).toEqual(['insert']);
  });
});

describe('the seed gallery', () => {
  let host: HTMLElement;
  afterEach(() => host?.remove());

  it('shows a row per seed, a column per variant, and links each sheet on every level', () => {
    const series = lesson(ELECTRICAL, 'series');
    host = document.body.appendChild(document.createElement('div'));
    act(() => createRoot(host).render(<SeedGallery subject={ELECTRICAL} lesson={series} language="en" />));
    expect(host.querySelectorAll('tbody tr')).toHaveLength(GALLERY_SEEDS.length);
    expect(host.querySelectorAll('thead th')).toHaveLength(1 + series.given.length);
    const links = [...host.querySelectorAll<HTMLAnchorElement>('.learn-gallery-levels a')];
    expect(links).toHaveLength(GALLERY_SEEDS.length * series.given.length * 4);
    expect(parseRoute(links[1].getAttribute('href')!)).toEqual({ kind: 'lesson', subject: 'electrical', id: 'series', seed: GALLERY_SEEDS[0], given: series.given[0].id, level: 2 });
  });

  it('shows a lesson of a YAML pack, and in its cell why a sheet could not be drawn', () => {
    const yaml = subjectOf(checkPack(JSON.parse(JSON.stringify(buildPack(examplePack(), 'electrical').pack))), DRAWING);
    const ohm = yaml.worksheets.find((w) => w.id === 'ohm')!;
    // A lesson that fails to draw (here: one the interpreter cannot draw yet) breaks no other cell.
    const failing = { ...ohm, make: (...args: Parameters<typeof ohm.make>) => (args[1] === 'ur' ? lesson(ELECTRICAL, 'ohm').make(args[0], 'ur') : ohm.make(...args)) };
    host = document.body.appendChild(document.createElement('div'));
    act(() => createRoot(host).render(<SeedGallery subject={yaml} lesson={failing} language="en" />));
    expect(host.querySelectorAll('thead th')).toHaveLength(1 + ohm.given.length);
    const errors = [...host.querySelectorAll('td.learn-gallery-error')];
    expect(errors).toHaveLength(GALLERY_SEEDS.length * (ohm.given.length - 1));
    expect(errors[0].textContent).toContain('lessons/ohm.yaml');
    expect(host.querySelectorAll('.learn-gallery-levels')).toHaveLength(GALLERY_SEEDS.length);
    expect(host.textContent).toContain(`✗ ${errors.length} not drawn`);
  });
});
