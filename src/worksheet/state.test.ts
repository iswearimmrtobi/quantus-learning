import { describe, expect, it } from 'vitest';
import type { Station, Worksheet } from './model';
import { AIDS_OFF, AIDS_ON } from '../settings';
import { checked, current, FRESH, layOut, slotsOf, solutionOffered, statusOf, waitingFor, type StationState } from './state';

const station = (id: string, more: Partial<Station> = {}): Station => ({
  id,
  kind: 'A10',
  title: { en: id },
  question: { en: '' },
  check: { type: 'value', part: 'R1', quantity: 'current' },
  hints: [{ text: { en: '' } }, { text: { en: '' } }, { text: { en: '' } }],
  solution: { en: '' },
  ...more,
});

const sheet = (stations: Station[], further: Station[] = []): Worksheet => ({
  id: 'w',
  family: 'B0',
  title: { en: '' },
  intro: { en: '' },
  scenario: { en: '' },
  tasks: [],
  circuit: [],
  frames: [],
  caption: { en: '' },
  parts: [{ title: { en: 'a)' }, stations }],
  further,
  cards: [],
});

const solved: StationState = { ...FRESH, solved: true };

describe('layOut', () => {
  it('leaves out what the aids draw: junctions, loops, and the kind of arrow drawn', () => {
    const stations = [
      station('arrows', { kind: 'A2', check: { type: 'arrows', currents: true, voltages: true, system: 'consumer' } }),
      station('junctions', { kind: 'A3', check: { type: 'junctions' } }),
      station('loops', { kind: 'A4', check: { type: 'loops' } }),
      station('value'),
    ];
    const ids = (aids: typeof AIDS_ON) => slotsOf(layOut(sheet(stations), 'desktop', aids)).map((slot) => [slot.id, slot.number]);
    expect(ids(AIDS_OFF)).toHaveLength(4);
    expect(ids(AIDS_ON)).toEqual([['value', 1]]);
    const voltagesOnly = slotsOf(layOut(sheet(stations), 'desktop', { ...AIDS_OFF, currentArrows: true, loops: true }));
    expect(voltagesOnly.map((slot) => slot.id)).toEqual(['arrows', 'junctions', 'value']);
    expect(voltagesOnly[0].station?.check).toMatchObject({ currents: false, voltages: true });
  });

  it('numbers the stations through, Weiterdenken last', () => {
    const layout = layOut(sheet([station('a'), station('b')], [station('c')]), 'desktop');
    expect(slotsOf(layout).map((slot) => [slot.id, slot.number])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ]);
  });

  it('replaces a station not offered on the device, or skips it', () => {
    const replaced = station('a', { devices: ['desktop'], instead: station('a-phone') });
    const skipped = station('b', { devices: ['desktop', 'tablet'] });
    const [a, b] = slotsOf(layOut(sheet([replaced, skipped]), 'phone'));
    expect(a.id).toBe('a');
    expect(a.station?.id).toBe('a-phone');
    expect(b.station).toBeNull();
    expect(slotsOf(layOut(sheet([replaced, skipped]), 'tablet'))[1].station?.id).toBe('b');
  });
});

describe('locks', () => {
  const slots = slotsOf(layOut(sheet([station('a'), station('b', { after: ['a'] })]), 'desktop'));

  it('keeps a station locked until the ones it builds on are done', () => {
    expect(statusOf(slots[1], slots, {})).toBe('locked');
    expect(waitingFor(slots[1], slots, {})).toEqual([1]);
    expect(statusOf(slots[1], slots, { a: solved })).toBe('open');
    expect(statusOf(slots[1], slots, { a: { ...FRESH, solutionShown: true } })).toBe('open');
  });

  it('never waits for a skipped station', () => {
    const phone = slotsOf(layOut(sheet([station('a', { devices: ['desktop'] }), station('b', { after: ['a'] })]), 'phone'));
    expect(statusOf(phone[0], phone, {})).toBe('skipped');
    expect(statusOf(phone[1], phone, {})).toBe('open');
  });

  it('finds the station to work on', () => {
    expect(current(slots, {})?.id).toBe('a');
    expect(current(slots, { a: solved })?.id).toBe('b');
    expect(current(slots, { a: solved, b: solved })).toBeUndefined();
  });
});

describe('tries and hints', () => {
  it('counts every wrong answer, not what could not be read', () => {
    let state = checked(FRESH, '1V', { kind: 'wrong' });
    state = checked(state, '1A', { kind: 'dimension' });
    state = checked(state, '1)', { kind: 'unreadable', reason: '' });
    expect(state.tries).toBe(2);
    expect(state.solved).toBe(false);
    state = checked(state, '2V', { kind: 'right' });
    expect(state).toMatchObject({ tries: 2, solved: true, answer: '2V' });
  });

  it('offers the solution after three hints or three wrong tries', () => {
    expect(solutionOffered({ ...FRESH, hints: 2, tries: 2 })).toBe(false);
    expect(solutionOffered({ ...FRESH, hints: 3 })).toBe(true);
    expect(solutionOffered({ ...FRESH, tries: 3 })).toBe(true);
  });
});
