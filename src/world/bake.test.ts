import { describe, expect, it } from 'vitest';
import { ELECTRICAL } from '../../content/electrical/subject';
import { bakeWorld, rememberWorld, sceneOf } from './bake';
import { makeScene } from './styles/index';
import { worldInput } from './seed';

/** A subject of its own, so what one test remembers is not another's. */
const fresh = () => ({ ...ELECTRICAL });

describe('a world drawn ahead', () => {
  it('is the scene of the subject in its own style, and survives JSON', () => {
    const baked = JSON.parse(JSON.stringify(bakeWorld(ELECTRICAL)));
    expect(baked.style).toBe(ELECTRICAL.world);
    expect(baked.scene).toEqual(JSON.parse(JSON.stringify(makeScene(ELECTRICAL.world, worldInput(ELECTRICAL)))));
  });

  it('is shown in place of drawing, for the subject’s own style only', () => {
    const subject = fresh();
    const baked = JSON.parse(JSON.stringify(bakeWorld(subject)));
    rememberWorld(subject, baked);
    expect(sceneOf(subject)).toBe(baked.scene);
    expect(sceneOf(subject, 'islands')).not.toBe(baked.scene);
  });

  it('is not used if drawn by other code or from other lessons', () => {
    const other = fresh();
    rememberWorld(other, { ...bakeWorld(other), code: 'older' });
    const changed = { ...fresh(), worksheets: ELECTRICAL.worksheets.slice(1) };
    const before = bakeWorld(fresh());
    rememberWorld(changed, before);
    expect(sceneOf(other)).not.toBe(before.scene);
    expect(sceneOf(changed).world.nodes).toHaveLength(changed.worksheets.length);
  });

  it('is drawn on the page once per subject and style when not baked', () => {
    const subject = fresh();
    expect(sceneOf(subject, 'plot')).toBe(sceneOf(subject, 'plot'));
  });
});
