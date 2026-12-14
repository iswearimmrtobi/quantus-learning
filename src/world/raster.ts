import semi500 from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-500-normal.woff2?url';
import semi600 from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2?url';
import type { Box } from './geometry';

/**
 * A world's still art baked into bitmaps: drawn once from its live SVG, then only moved and scaled
 * with the map. A big world is thousands of little shapes the browser would otherwise draw again
 * whenever a part of it comes into view or the zoom changes; a bitmap costs nothing to move.
 */

/** A piece of the bitmap and where it lies, in world units. */
export interface Tile {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** From how many shapes on a map baking pays; a smaller map stays live SVG, animations and all. */
export const BAKE_FROM = 600;
/** The pixels all tiles together may hold at most, and a tile's longest side (well inside any GPU's limits). */
const BUDGET = 16_000_000;
const TILE = 2048;
/** How far each tile reaches into the next, in pixels, so no seam shows where two meet. */
const OVERLAP = 2;

/** The styles a shape's look comes from, copied onto it: in the bitmap no style sheet applies. */
const PAINT = [
  'display',
  'visibility',
  'opacity',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'paint-order',
  'stop-color',
  'stop-opacity',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'text-transform',
  'text-anchor',
  'dominant-baseline',
];

/** The faces of Barlow Semi Condensed the page loads (src/fonts.ts), for the map's lettering. */
const FACES: [number, string][] = [
  [500, semi500],
  [600, semi600],
];

const base64 = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

/** The faces as `@font-face` rules with the fonts inside: an SVG drawn as an image sees no font of the page. */
let faces: Promise<string> | undefined;
const fontFaces = () =>
  (faces ??= Promise.all(
    FACES.map(async ([weight, url]) => {
      const font = base64(await (await fetch(url)).arrayBuffer());
      return `@font-face{font-family:'Barlow Semi Condensed';font-weight:${weight};src:url(data:font/woff2;base64,${font}) format('woff2')}`;
    }),
  )
    .then((rules) => rules.join(''))
    .catch(() => ''));

/** `svg` as a document of its own: each shape with the look it has on the page, the fonts inside. */
async function standalone(svg: SVGSVGElement): Promise<string> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((element, i) => {
    const style = getComputedStyle(element);
    to[i].setAttribute('style', PAINT.map((name) => `${name}:${style.getPropertyValue(name)}`).join(';'));
    to[i].removeAttribute('class');
  });
  // What moves stays live over the bitmap.
  copy.querySelectorAll('[data-live]').forEach((element) => element.remove());
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const rules = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  rules.textContent = await fontFaces();
  copy.prepend(rules);
  return new XMLSerializer().serializeToString(copy);
}

/** How many pixels of the bitmap a world unit gets: sharp at the zoom the map allows, within the budget. */
export const bakeScale = (box: Box, zoomMax: number, ratio = 1) => Math.min(zoomMax * ratio, Math.sqrt(BUDGET / (box.width * box.height)));

/** The tiles covering `width`×`height` pixels: each at most TILE, reaching OVERLAP into the next. */
export function tiling(width: number, height: number) {
  const tiles: { x: number; y: number; width: number; height: number }[] = [];
  for (let y = 0; y < height; y += TILE)
    for (let x = 0; x < width; x += TILE) tiles.push({ x, y, width: Math.min(TILE + OVERLAP, width - x), height: Math.min(TILE + OVERLAP, height - y) });
  return tiles;
}

/**
 * Bakes the live `svg` (drawing `box` of the world) into tiles, `scale` pixels to a world unit;
 * null where the browser cannot (no canvas, a test's DOM): the map then keeps the SVG.
 */
export async function bake(svg: SVGSVGElement, box: Box, scale: number): Promise<Tile[] | null> {
  if (typeof document === 'undefined' || /jsdom/.test(navigator.userAgent)) return null;
  const url = URL.createObjectURL(new Blob([await standalone(svg)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = Math.ceil(box.width * scale);
    const height = Math.ceil(box.height * scale);
    return tiling(width, height).map((t) => {
      const canvas = document.createElement('canvas');
      canvas.width = t.width;
      canvas.height = t.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(image, t.x / scale, t.y / scale, t.width / scale, t.height / scale, 0, 0, t.width, t.height);
      return { canvas, x: box.x + t.x / scale, y: box.y + t.y / scale, width: t.width / scale, height: t.height / scale };
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
