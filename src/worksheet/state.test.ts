import { describe, expect, it } from 'vitest';
import type { Station, Worksheet } from './model';
import { AIDS_OFF, AIDS_ON } from '../settings';
import { checked, counted, current, FRESH, helpOffered, layOut, viewOf, slotsOf, solutionOffered, statusOf, waitingFor, type StationState } from './state';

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
  figure: { kind: 'circuit', circuit: [], frames: [], caption: { en: '' } },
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
    const ids = (aids: typeof AIDS_ON) => slotsOf(layOut(sheet(stations), 'desktop', { level: 2, aids })).map((slot) => [slot.id, slot.number]);
    expect(ids(AIDS_OFF)).toHaveLength(4);
    expect(ids(AIDS_ON)).toEqual([['value', 1]]);
    const voltagesOnly = slotsOf(layOut(sheet(stations), 'desktop', { level: 2, aids: { ...AIDS_OFF, currentArrows: true, loops: true } }));
    expect(voltagesOnly.map((slot) => slot.id)).toEqual(['arrows', 'junctions', 'value']);
    expect(voltagesOnly[0].station?.check).toMatchObject({ currents: false, voltages: true });
  });

  it('asks Gegeben as chips on level 1 and typed above, Gesucht from 2, the drawing from 3', () => {
    const given = station('given', {
      kind: 'A5',
      check: {
        type: 'assign',
        symbols: [
          { id: 'u', symbol: 'U', names: ['U_q', 'U_0'] },
          { id: 'i', symbol: 'I' },
        ],
        items: [{ value: '12\\,\\mathrm{V}', answers: ['u'] }],
      },
    });
    const asked = station('asked', { kind: 'A28', check: { type: 'asked', quantities: [{ id: 'i', symbol: 'I' }] } });
    const at = (level: 1 | 2 | 3 | 4) => slotsOf(layOut(sheet([given, asked]), 'desktop', viewOf(level)));
    expect(at(1).map((slot) => slot.id)).toEqual(['given']);
    expect(at(1)[0].station?.check.type).toBe('assign');
    expect(at(2).map((slot) => slot.id)).toEqual(['given', 'asked']);
    expect(at(2)[0].station?.check).toEqual({ type: 'given', items: [{ id: 'u', value: '12\\,\\mathrm{V}', names: ['U_q', 'U_0'] }] });
    expect(at(3).map((slot) => slot.id)).toEqual(['draw', 'given', 'asked']);
    expect(at(3)[0].station?.kind).toBe('A27');
    expect(at(4)).toHaveLength(3);
  });

  it('from level 3 has the circuit drawn first, in place of choosing a model, and waits for it', () => {
    const model = station('model', { kind: 'A1', check: { type: 'model', frame: 'f', options: [{ id: 'm', label: { en: '' }, elements: [], right: true }] } });
    const value = station('value', { after: ['model'] });
    const three = slotsOf(layOut(sheet([model, value]), 'desktop', viewOf(3)));
    expect(three.map((slot) => slot.id)).toEqual(['draw', 'value']);
    expect(three[1].station?.after).toEqual(['model', 'draw']);
    expect(statusOf(three[1], three, {})).toBe('locked');
    expect(slotsOf(layOut(sheet([model, value]), 'desktop', viewOf(2))).map((slot) => slot.id)).toEqual(['model', 'value']);
  });

  it('keeps the figure and its model choices where the editor is not offered', () => {
    const model = station('model', { kind: 'A1', check: { type: 'model', frame: 'f', options: [{ id: 'm', label: { en: '' }, elements: [], right: true }] } });
    const phone = slotsOf(layOut(sheet([model, station('value', { after: ['model'] })]), 'phone', viewOf(3)));
    expect(phone.map((slot) => [slot.id, slot.station?.id ?? null])).toEqual([
      ['draw', null],
      ['model', 'model'],
      ['value', 'value'],
    ]);
    expect(phone[2].station?.after).toEqual(['model']);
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

  it('asks a station only on the levels it names, and does not wait for one left out', () => {
    const chosen = station('chosen', { levels: [1, 2] });
    const typed = station('typed', { levels: [3, 4] });
    const next = station('next', { after: ['chosen', 'typed'] });
    for (const level of [1, 2, 3, 4] as const) {
      const slots = slotsOf(layOut({ ...sheet([chosen, typed, next]), figure: undefined }, 'desktop', viewOf(level)));
      expect(slots.map((slot) => slot.id), `level ${level}`).toEqual([level < 3 ? 'chosen' : 'typed', 'next']);
      expect(statusOf(slots[1], slots, { [slots[0].id]: solved }), `level ${level}`).toBe('open');
    }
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

  it('locks nothing on the exam level, and offers no help there', () => {
    const exam = slotsOf(layOut(sheet([station('a'), station('b', { after: ['a'] })]), 'desktop', viewOf(4)));
    expect(statusOf(exam[1], exam, {})).toBe('open');
    expect(helpOffered(viewOf(4))).toBe(false);
    expect(helpOffered(viewOf(3))).toBe(true);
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

  it('leaves an optional station (A11) out of the count and never makes it the one to work on', () => {
    const own = station('own', { kind: 'A11', check: { type: 'own' } });
    const withOwn = slotsOf(layOut(sheet([station('a'), own], [station('f')]), 'desktop'));
    expect(counted(withOwn).map((slot) => slot.id)).toEqual(['a', 'f']);
    expect(current(withOwn, { a: solved })?.id).toBe('f');
    expect(current(withOwn, { a: solved, f: solved })).toBeUndefined();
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

  it('keeps a circuit drawn as a draft until it is checked', () => {
    const drawn = { elements: [], frames: [] };
    const state = checked({ ...FRESH, draft: drawn }, drawn, { kind: 'wrong' });
    expect(state.draft).toBeUndefined();
    expect(state.answer).toBe(drawn);
  });

  it('keeps the warnings a right answer carried', () => {
    const state = checked(FRESH, ['U_0 = 12V'], { kind: 'right', warnings: [{ kind: 'otherName', name: 'U_0', usual: 'U_q' }] });
    expect(state).toMatchObject({ solved: true, warnings: 1 });
    expect(checked(FRESH, '2V', { kind: 'right' }).warnings).toBeUndefined();
  });

  it('offers the solution after three hints or three wrong tries', () => {
    expect(solutionOffered({ ...FRESH, hints: 2, tries: 2 })).toBe(false);
    expect(solutionOffered({ ...FRESH, hints: 3 })).toBe(true);
    expect(solutionOffered({ ...FRESH, tries: 3 })).toBe(true);
  });
});
