import type { Random } from '../generate/random';

/** A smooth noise over the plane: about −1…1, the same at the same point for the same seed. */
export type Noise = (x: number, y: number) => number;

/** A lattice point's value in −1…1, mixed from its coordinates and the seed with integer arithmetic only. */
function corner(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise: a value on each whole-numbered point, blended smoothly between them. */
export function valueNoise(random: Random): Noise {
  const seed = Math.floor(random.next() * 4294967296) | 0;
  return (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const u = smooth(x - ix);
    const v = smooth(y - iy);
    const a = corner(ix, iy, seed);
    const b = corner(ix + 1, iy, seed);
    const c = corner(ix, iy + 1, seed);
    const d = corner(ix + 1, iy + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/**
 * Fractal noise: `octaves` layers of value noise, each twice as fine and half as strong, scaled
 * back to about −1…1. One unit of `x`, `y` is the coarsest layer's cell.
 */
export function fbm(random: Random, octaves = 4): Noise {
  const layers = Array.from({ length: octaves }, () => valueNoise(random));
  const total = layers.reduce((sum, _, k) => sum + 0.5 ** k, 0);
  return (x, y) => layers.reduce((sum, layer, k) => sum + layer(x * 2 ** k + k * 17.3, y * 2 ** k - k * 9.1) * 0.5 ** k, 0) / total;
}
