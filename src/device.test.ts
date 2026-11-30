import { describe, expect, it } from 'vitest';
import { deviceFor, offeredOn } from './device';

describe('devices', () => {
  it('tells desktop, tablet and phone apart', () => {
    expect(deviceFor(true, true)).toBe('desktop');
    // Wide but by touch, or narrower than 900 px.
    expect(deviceFor(false, true)).toBe('tablet');
    expect(deviceFor(false, false)).toBe('phone');
  });

  it('offers what names no devices everywhere, the rest where it says', () => {
    expect(offeredOn(undefined, 'phone')).toBe(true);
    expect(offeredOn(['desktop', 'tablet'], 'tablet')).toBe(true);
    expect(offeredOn(['desktop', 'tablet'], 'phone')).toBe(false);
  });
});
