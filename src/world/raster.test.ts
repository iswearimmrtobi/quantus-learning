import { describe, expect, it } from 'vitest';
import { bake, bakeScale, tiling } from './raster';

describe('baking a world into bitmaps', () => {
  it('covers the bitmap with tiles that overlap a little and never pass its edge', () => {
    const tiles = tiling(5000, 3000);
    expect(tiles).toHaveLength(6);
    expect(tiles[0]).toEqual({ x: 0, y: 0, width: 2050, height: 2050 });
    expect(tiles.at(-1)).toEqual({ x: 4096, y: 2048, width: 904, height: 952 });
  });

  it('is sharp up to the zoom the map allows, within the budget of pixels', () => {
    expect(bakeScale({ x: 0, y: 0, width: 1000, height: 1000 }, 2.2)).toBe(2.2);
    expect(bakeScale({ x: 0, y: 0, width: 1000, height: 1000 }, 2.2, 2)).toBe(4);
    const big = { x: 0, y: 0, width: 4000, height: 4000 };
    expect(big.width * big.height * bakeScale(big, 2.2) ** 2).toBeCloseTo(16_000_000);
  });

  it('leaves a map live where the browser cannot bake it', async () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    expect(await bake(svg, { x: 0, y: 0, width: 100, height: 100 }, 1)).toBeNull();
  });
});
