import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Data } from '../format/lesson';
import { familyTests } from '../test/family-tests';
import { loadEngineNow } from '../test/engine';
import { lessonGenerator } from './lesson';
import { DRAWING } from './draw';
import { makeSheet } from '../worksheet/sheet';
import type { PackJson } from '../format/build';

loadEngineNow();

/** A kitchen's devices side by side on the socket: values, parts, Given, Asked and stations one per device. */
const LESSON: Data = {
  id: 'kitchen',
  family: 'B5',
  variants: { powers: {} },
  scenarios: {
    kitchen: {
      devices: [
        { id: 'kettle', p: 2000 },
        { id: 'toaster', p: 800 },
        { id: 'radio', p: 20 },
      ],
    },
  },
  values: {
    u: { is: 230, unit: 'V', symbol: 'U' },
    p: { each: 'scenario.devices', is: 'item.p', unit: 'W', symbol: 'P_#' },
    // In an each, a list as long as the items is the item's own: `p` is P_k; `sum(p)` the list's.
    i: { each: 'scenario.devices', is: 'p / u', unit: 'A', symbol: 'I_#' },
    share: { each: 'scenario.devices', is: 'p / sum(p)' },
    total: { is: 'sum(i)', unit: 'A', symbol: 'I' },
  },
  circuit: {
    loop: [
      { id: 'U', kind: 'voltageSource', u: 'u', frame: 'socket', label: 'scenario.source' },
      { parallel: { each: 'scenario.devices', part: { id: 'R#', kind: 'resistor', r: 'u^2 / p', frame: 'device#', label: 'item', open: true } } },
    ],
  },
  parts: [
    { title: 'part.a', stations: [{ given: [{ of: 'u' }, { of: 'p' }] }, { asked: ['i', 'total'] }] },
    {
      title: 'part.b',
      stations: [
        { value: { each: 'scenario.devices', id: 'current-{item}', of: 'i', part: 'R{index}', formula: 'p / u', hints: ['hint', 'hint', 'formula'] } },
        { value: { id: 'total', of: 'total', part: 'U', formula: 'sum(i)', hints: ['hint', 'hint', { text: 'formula', card: 'parallel' }] } },
      ],
    },
  ],
};
const texts = (en: boolean) => ({
  kitchen: {
    title: en ? 'Kitchen' : 'Küche',
    summary: en ? 'Devices side by side.' : 'Geräte nebeneinander.',
    variants: { powers: en ? 'Powers' : 'Leistungen' },
    text: en ? '{scenario.devices|list|capital} run at {u}, with {p|equations}.' : '{scenario.devices|list|capital} laufen an {u}, mit {p|equations}.',
    hint: en ? 'A hint.' : 'Ein Hinweis.',
    question: 'Q?',
    part: { a: en ? 'Given' : 'Gegeben', b: en ? 'Currents' : 'Ströme' },
    'current-kettle': { question: en ? 'The kettle’s current?' : 'Der Strom des Wasserkochers?' },
    'current-toaster': { question: en ? 'The toaster’s current?' : 'Der Strom des Toasters?' },
    'current-radio': { question: en ? 'The radio’s current?' : 'Der Strom des Radios?' },
    total: { question: en ? 'The total current?' : 'Der Gesamtstrom?' },
    scenario: { kitchen: { source: en ? 'Socket' : 'Steckdose', devices: { kettle: en ? 'the kettle' : { nom: 'der Wasserkocher', gender: 'm' }, toaster: en ? 'the toaster' : 'der Toaster', radio: en ? 'the radio' : 'das Radio' } } },
  },
});
const PACK = { pack: { languages: ['de', 'en'], fallback: 'de' }, locales: { en: texts(true), de: texts(false) }, tables: {} } as unknown as PackJson;
const KITCHEN = lessonGenerator(PACK, 'kitchen', LESSON, false, DRAWING);

describe('item lists', () => {
  it('make a value, a part, a line and a station per item', () => {
    const sheet = makeSheet(KITCHEN, 'x', 'powers');
    expect(sheet.figure?.circuit.filter((e) => e.kind === 'resistor').map((e) => e.id)).toEqual(['R1', 'R2', 'R3']);
    expect(sheet.figure?.circuit.find((e) => e.id === 'R2')?.r).toMatch(/^\\frac\{52900\}\{800\}|66\.125|529\}\{8\}/);
    expect(sheet.figure?.frames.map((f) => [f.id, f.label.en])).toEqual([['socket', 'Socket'], ['device1', 'Kettle'], ['device2', 'Toaster'], ['device3', 'Radio']]);
    const [given, asked] = sheet.parts[0].stations;
    expect(given.check.type === 'assign' && given.check.items.map((i) => i.answers)).toEqual([['u'], ['p_1'], ['p_2'], ['p_3']]);
    expect(asked.check.type === 'asked' && asked.check.quantities.map((q) => q.symbol)).toEqual(['I_1', 'I_2', 'I_3', 'I']);
    const stations = sheet.parts[1].stations;
    expect(stations.map((s) => s.id)).toEqual(['current-kettle', 'current-toaster', 'current-radio', 'total']);
    expect(stations[1].after).toEqual(['current-kettle']);
    expect(stations[0].check).toMatchObject({ part: 'R1', quantity: 'current' });
    // The formula as a hint, with the card it opens.
    expect(stations[3].hints[2]).toMatchObject({ card: 'parallel', text: { en: expect.stringContaining('\\sym{i_1}') } });
    expect(stations[3].working?.[0].formula).toBe('\\left(\\sym{i_1} + \\sym{i_2} + \\sym{i_3}\\right)');
    expect(sheet.scenario.de).toBe('Der Wasserkocher, der Toaster und das Radio laufen an $230\\,\\mathrm{V}$, mit $P_1 = 2\\,\\mathrm{kW}$, $P_2 = 800\\,\\mathrm{W}$ und $P_3 = 20\\,\\mathrm{W}$.');
    void Random;
  });
});

familyTests(KITCHEN);
