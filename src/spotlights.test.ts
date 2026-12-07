import { describe, expect, it } from 'vitest';
import { layOutSpotlights, lit, PADDING, toolChosen, type Moment, type Spotlight } from './spotlights';

const WINDOW = { width: 1200, height: 800 };
const SIZE = { width: 200, height: 50 };
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('spotlights', () => {
  it('frames each place and puts its text beside it, towards the middle of the window', () => {
    const [laid] = layOutSpotlights([{ x: 100, y: 300, width: 80, height: 30 }], [SIZE], WINDOW);
    expect(laid!.frame).toEqual({ x: 100 - PADDING, y: 300 - PADDING, width: 80 + 2 * PADDING, height: 30 + 2 * PADDING });
    expect(laid!.bubble.x).toBeGreaterThan(laid!.frame.x + laid!.frame.width);
    // The arrow runs from the text to the frame's edge.
    expect(laid!.to.x).toBeCloseTo(laid!.frame.x + laid!.frame.width);
  });

  it('puts the text left of a place at the right edge of the window', () => {
    const [laid] = layOutSpotlights([{ x: 1100, y: 300, width: 80, height: 30 }], [SIZE], WINDOW);
    expect(laid!.bubble.x + laid!.bubble.width).toBeLessThan(1100);
  });

  it('lets no text cover a frame or another text, and keeps every text in the window', () => {
    const places = [
      { x: 900, y: 300, width: 100, height: 40 },
      { x: 900, y: 360, width: 100, height: 40 },
      { x: 300, y: 330, width: 100, height: 40 },
    ];
    const laid = layOutSpotlights(places, places.map(() => SIZE), WINDOW).map((l) => l!);
    for (const a of laid) {
      expect(a.bubble.x).toBeGreaterThanOrEqual(0);
      expect(a.bubble.x + a.bubble.width).toBeLessThanOrEqual(WINDOW.width);
      for (const b of laid) {
        expect(overlap(a.bubble, b.frame)).toBe(false);
        if (a !== b) expect(overlap(a.bubble, b.bubble)).toBe(false);
      }
    }
  });

  it('leaves out a place the page does not show', () => {
    expect(layOutSpotlights([null], [SIZE], WINDOW)).toEqual([null]);
  });
});

describe('lit', () => {
  const text = { en: 'x' };
  const after = (...moments: Moment[]) => new Set(moments);
  const plain: Spotlight = { place: 'check', text };

  it('waits for its moment and goes with its end', () => {
    const palette: Spotlight = { place: 'palette', text, until: 'grabbed' };
    const canvas: Spotlight = { place: 'canvas', text, from: 'placed' };
    expect(lit(palette, after())).toBe(true);
    expect(lit(palette, after('grabbed'))).toBe(false);
    expect(lit(canvas, after('grabbed'))).toBe(false);
    expect(lit(canvas, after('grabbed', 'placed'))).toBe(true);
  });

  it('waits for its number of marks on the figure', () => {
    const check: Spotlight = { place: 'check', text, marks: 3 };
    expect(lit(check, after(), 2)).toBe(false);
    expect(lit(check, after(), 3)).toBe(true);
    expect(lit(check, after('checked'), 3)).toBe(false);
  });

  it('puts every spotlight away once the answer is checked, but the ones that wait for it', () => {
    const next: Spotlight = { place: 'next', text, from: 'done' };
    expect(lit(plain, after())).toBe(true);
    expect(lit(plain, after('checked'))).toBe(false);
    expect(lit({ ...plain, from: 'placed' }, after('placed', 'checked'))).toBe(false);
    expect(lit(next, after('checked'))).toBe(false);
    expect(lit(next, after('checked', 'done'))).toBe(true);
  });
});

describe('toolChosen', () => {
  it('sees the tool a spotlight points at being chosen, not another one', () => {
    const spotlights: Spotlight[] = [{ place: 'tool-voltage', text: { en: 'x' }, until: 'chosen' }];
    document.body.innerHTML = '<button class="learn-tool-current chosen"></button><button class="learn-tool-voltage"></button>';
    expect(toolChosen(spotlights)).toBe(false);
    document.body.innerHTML = '<button class="learn-tool-current"></button><button class="learn-tool-voltage chosen"></button>';
    expect(toolChosen(spotlights)).toBe(true);
  });
});
