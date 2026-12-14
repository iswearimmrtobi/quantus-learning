import type { Subject } from '@sdk/subject';
import type { Scene, WorldStyle } from './scene';
import { worldInput, worldSeed } from './seed';
import { makeScene } from './styles/index';

/**
 * A subject's world drawn ahead (`world.json` of a built pack): the scene of its own style, the
 * seed of the lessons it was drawn from and the code it was drawn with. The pack build bakes it,
 * so a page never has to lay out a big world while the learner waits.
 */
export interface BakedWorld {
  code: string;
  seed: string;
  style: WorldStyle;
  scene: Scene;
}

type WorldSubject = Pick<Subject, 'id' | 'worksheets' | 'exams' | 'milestones' | 'buildsOn' | 'world'>;

/** The world of `subject` in its own style, drawn now. */
export const bakeWorld = (subject: WorldSubject): BakedWorld => ({
  code: __WORLD_CODE__,
  seed: worldSeed(subject),
  style: subject.world,
  scene: makeScene(subject.world, worldInput(subject)),
});

const baked = new WeakMap<object, BakedWorld>();
const drawn = new WeakMap<object, Map<WorldStyle, Scene>>();

/** Keeps the world baked for `subject` (its pack's `world.json`), if this app draws it the same. */
export function rememberWorld(subject: WorldSubject, world: BakedWorld) {
  if (world?.code === __WORLD_CODE__ && world.seed === worldSeed(subject) && world.style === subject.world) baked.set(subject, world);
}

/**
 * The scene of `subject` in `style` (its own by default): the one baked with its pack, else drawn
 * here, once per subject and style.
 */
export function sceneOf(subject: WorldSubject, style: WorldStyle = subject.world): Scene {
  const ahead = baked.get(subject);
  if (ahead?.style === style) return ahead.scene;
  let scenes = drawn.get(subject);
  if (!scenes) drawn.set(subject, (scenes = new Map()));
  let scene = scenes.get(style);
  if (!scene) scenes.set(style, (scene = makeScene(style, worldInput(subject))));
  return scene;
}
