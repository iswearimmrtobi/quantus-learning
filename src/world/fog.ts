import { Random } from '../generate/random';
import type { Box } from './geometry';
import { fbm } from './noise';

/**
 * The fog of war as one bitmap: drawn once in a canvas at a fraction of world units and only
 * scaled when the map moves or zooms. It is soft all over, so a coarse bitmap looks as the live
 * SVG filters did (a grain, a mask of blurred walks and gradient holes), which the browser had to
 * run again on every zoom step.
 */

/** A soft round clearing: fully clear inside 30 % of `r`, fading out to `r`. */
export interface Clearing {
  x: number;
  y: number;
  r: number;
}

/** World units per pixel of the fog's bitmap, at most, and its longest side at most. */
const UNITS = 8;
const MAX_SIDE = 2048;
/** The grain's coarsest cell, in world units, and how coarse its own bitmap is. */
const GRAIN_CELL = 250;
const GRAIN_UNITS = 32;

/** How many pixels of the bitmap one world unit is. */
export const fogScale = (area: Box) => Math.min(1 / UNITS, MAX_SIDE / Math.max(area.width, area.height));

/**
 * The grain as alpha: a fractal noise, mostly near opaque with thinner patches, the same for the
 * same seed. Drawn coarse; scaled up smoothly it is as soft as the noise itself.
 */
function grain(seed: string, area: Box): HTMLCanvasElement | null {
  const width = Math.ceil(area.width / GRAIN_UNITS);
  const height = Math.ceil(area.height / GRAIN_UNITS);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const noise = fbm(new Random(`${seed}|fog`), 3);
  const image = context.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const n = noise((area.x + x * GRAIN_UNITS) / GRAIN_CELL, (area.y + y * GRAIN_UNITS) / GRAIN_CELL);
      image.data[(y * width + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, 0.6 * ((n + 1) / 2) + 0.62));
    }
  context.putImageData(image, 0, 0);
  return canvas;
}

const grains = new Map<string, HTMLCanvasElement | null>();
const grainOf = (seed: string, area: Box) => {
  const key = `${seed}|${area.x}|${area.y}|${area.width}|${area.height}`;
  if (!grains.has(key)) {
    if (grains.size > 8) grains.clear();
    grains.set(key, grain(seed, area));
  }
  return grains.get(key)!;
};

/**
 * Draws the fog over `area` into `canvas`: `colour` with the grain, cleared softly around each
 * of `clearings` and along `walks` (SVG path data, stroked `width` wide together, then blurred by
 * `blur`, all in world units).
 */
export function drawFog(
  canvas: HTMLCanvasElement,
  { seed, area, colour, clearings, walks }: { seed: string; area: Box; colour: string; clearings: Clearing[]; walks: { d: string[]; width: number; blur: number } },
) {
  const scale = fogScale(area);
  const width = Math.ceil(area.width * scale);
  const height = Math.ceil(area.height * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'source-over';
  context.filter = 'none';
  context.clearRect(0, 0, width, height);
  context.fillStyle = colour;
  context.fillRect(0, 0, width, height);
  const sheet = grainOf(seed, area);
  if (sheet) {
    context.globalCompositeOperation = 'destination-in';
    context.imageSmoothingEnabled = true;
    context.drawImage(sheet, 0, 0, width, height);
  }

  // What is cleared is cut away, in world units.
  context.globalCompositeOperation = 'destination-out';
  context.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
  if (walks.d.length) {
    context.filter = `blur(${(walks.blur * scale).toFixed(2)}px)`;
    context.strokeStyle = '#000';
    context.lineWidth = walks.width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke(new Path2D(walks.d.join(' ')));
  }
  context.filter = 'none';
  for (const c of clearings) {
    const gradient = context.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
    gradient.addColorStop(0.3, 'rgba(0,0,0,1)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    context.fill();
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'source-over';
}
