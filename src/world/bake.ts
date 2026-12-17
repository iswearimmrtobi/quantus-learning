import type { Subject } from '@sdk/subject';
import type { Scene, WorldStyle } from './scene';
import { pagesOf, pageSubject } from './pages';
import { worldInput, worldSeed } from './seed';
import { makeScene } from './styles/index';

/**
 * A subject's world drawn ahead (`world.json` of a built pack): the scenes of its pages (see
 * `pagesOf`) in its own style, the seed of the lessons it was drawn from and the code it was drawn
 * with. The pack build bakes it, so a page never has to lay out a big world while the learner waits.
 */
export interface BakedWorld {
  code: string;
  seed: string;
  style: WorldStyle;
  scenes: Scene[];
}

type WorldSubject = Pick<Subject, 'id' | 'worksheets' | 'exams' | 'milestones' | 'buildsOn' | 'world'>;

/** The scene of page `page` of `subject`'s world in `style`, drawn now. */
const drawPage = (subject: WorldSubject, style: WorldStyle, page: number) => makeScene(style, worldInput(pageSubject(subject, page)));

/** The world of `subject` in its own style, each page drawn now. */
export const bakeWorld = (subject: WorldSubject): BakedWorld => ({
  code: __WORLD_CODE__,
  seed: worldSeed(subject),
  style: subject.world,
  scenes: pagesOf(subject).map((_, page) => drawPage(subject, subject.world, page)),
});

const baked = new WeakMap<object, BakedWorld>();
const drawn = new WeakMap<object, Map<string, Scene>>();

/** Keeps the world baked for `subject` (its pack's `world.json`), if this app draws it the same. */
export function rememberWorld(subject: WorldSubject, world: BakedWorld) {
  if (world?.code === __WORLD_CODE__ && world.seed === worldSeed(subject) && world.style === subject.world && world.scenes?.length === pagesOf(subject).length)
    baked.set(subject, world);
}

/**
 * The scene of page `page` of `subject` in `style` (its own by default): the one baked with its
 * pack, else drawn here, once per subject, style and page.
 */
export function sceneOf(subject: WorldSubject, style: WorldStyle = subject.world, page = 0): Scene {
  const ahead = baked.get(subject);
  if (ahead?.style === style && ahead.scenes[page]) return ahead.scenes[page];
  let scenes = drawn.get(subject);
  if (!scenes) drawn.set(subject, (scenes = new Map()));
  const key = `${style}|${page}`;
  let scene = scenes.get(key);
  if (!scene) scenes.set(key, (scene = drawPage(subject, style, page)));
  return scene;
}
