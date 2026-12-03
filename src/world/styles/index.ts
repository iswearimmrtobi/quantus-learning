import { worldLayout, type WorldInput, type WorldShape } from '../layout';
import type { Scene, WorldStyle } from '../scene';
import { islands, ISLANDS_SHAPE } from './islands';
import { trail, TRAIL_SHAPE } from './trail';

/** How each style lays out its world. */
export const SHAPES: Record<WorldStyle, WorldShape> = {
  islands: ISLANDS_SHAPE,
  trail: TRAIL_SHAPE,
  circuit: ISLANDS_SHAPE,
};

/** The scene of `input` in `style`: its layout, then the style's land on it. */
export function makeScene(style: WorldStyle, input: WorldInput): Scene {
  const world = worldLayout(input, SHAPES[style]);
  switch (style) {
    case 'trail':
      return trail(world);
    default:
      return islands(world);
  }
}
