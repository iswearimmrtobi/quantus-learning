import { describe, expect, it } from 'vitest';
import { DIGITAL_INTRO } from '../../content/digital-intro/subject';
import { ELECTRICAL } from '../../content/electrical/subject';
import { pageSubject } from './pages';
import { bakeWorld, rememberWorld, sceneOf } from './bake';
import { makeScene } from './styles/index';
import { worldInput } from './seed';

/** A subject of its own, so what one test remembers is not another's. */
const fresh = () => ({ ...ELECTRICAL });

describe('a world drawn ahead', () => {
  it('is the scene of the subject in its own style, and survives JSON', () => {
    const baked = JSON.parse(JSON.stringify(bakeWorld(ELECTRICAL)));
    expect(baked.style).toBe(ELECTRICAL.world);
    expect(baked.scenes).toEqual([JSON.parse(JSON.stringify(makeScene(ELECTRICAL.world, worldInput(ELECTRICAL))))]);
  });

  it('has a scene for each page of a long subject', () => {
    const baked = bakeWorld(DIGITAL_INTRO);
    expect(baked.scenes).toHaveLength(2);
    expect(baked.scenes[1]).toEqual(makeScene(DIGITAL_INTRO.world, worldInput(pageSubject(DIGITAL_INTRO, 1))));
  });

  it('is shown in place of drawing, for the subject’s own style only', () => {
    const subject = fresh();
    const baked = JSON.parse(JSON.stringify(bakeWorld(subject)));
    rememberWorld(subject, baked);
    expect(sceneOf(subject)).toBe(baked.scenes[0]);
    expect(sceneOf(subject, 'islands')).not.toBe(baked.scenes[0]);
  });

  it('is not used if drawn by other code or from other lessons', () => {
    const other = fresh();
    rememberWorld(other, { ...bakeWorld(other), code: 'older' });
    const changed = { ...fresh(), worksheets: ELECTRICAL.worksheets.slice(1) };
    const before = bakeWorld(fresh());
    rememberWorld(changed, before);
    expect(sceneOf(other)).not.toBe(before.scenes[0]);
    expect(sceneOf(changed).world.nodes).toHaveLength(changed.worksheets.length);
  });

  it('is drawn on the page once per subject and style when not baked', () => {
    const subject = fresh();
    expect(sceneOf(subject, 'plot')).toBe(sceneOf(subject, 'plot'));
    const digital = { ...DIGITAL_INTRO };
    expect(sceneOf(digital, 'plot', 1)).toBe(sceneOf(digital, 'plot', 1));
    expect(sceneOf(digital, 'plot', 1)).not.toBe(sceneOf(digital, 'plot', 0));
  });
});
