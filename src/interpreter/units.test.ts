import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Data } from '../format/lesson';
import { loadEngineNow } from '../test/engine';
import { drawValues } from './draw-values';
import type { Locales } from './locales';
import { sheetOf } from './sheet';
import type { NumberValue, RecordValue } from './values';

loadEngineNow();

const TABLES = { materials: { units: { rho: 'Ω*mm^2/m', alpha: '1/K' }, rows: { copper: { rho: 0.0178, alpha: 0.0039 }, aluminium: { rho: 0.0282, alpha: 0.004 } } } };

const LESSON: Data = {
  id: 'bill',
  family: 'B2',
  scenarios: { flat: { metal: 'aluminium' } },
  values: {
    material: { row: 'table.materials', id: 'scenario.metal' },
    any: { pick: 'table.materials' },
    rho: { is: 'material.rho * 2', unit: 'Ω*mm^2/m' },
    energy: { draw: '100..300 step 10', unit: 'kWh', symbol: 'W' },
    price: { draw: '0.25..0.40 step 0.01', unit: '€/kWh', symbol: 'k' },
    cost: { is: 'energy * price', unit: '€', symbol: 'K' },
    share: { is: 0.05, unit: '%', symbol: 'p' },
    half: { is: 'energy / (2 * energy)', unit: '%', symbol: 'q' },
    speed: { is: 45, unit: 'km/h', 'unit-tex': '\\tfrac{km}{h}', symbol: 'v' },
  },
  text: 'text',
  parts: [{ title: 'part', stations: [{ given: ['energy', 'price'] }, { asked: ['cost'] }, { value: { of: 'cost', formula: 'energy * price', hints: ['h', 'h', 'formula'] } }, { value: { id: 'half', of: 'half', formula: 'energy / (2 * energy)', hints: ['h', 'h', 'formula'] } }] }],
};
const LOCALES: Locales = {
  languages: ['de', 'en'],
  fallback: 'de',
  files: {
    de: { table: { materials: { copper: { nom: 'Kupfer', gender: 'n' }, aluminium: { nom: 'Aluminium', gender: 'n' } } }, bill: { title: 'Rechnung', text: '{material} mit {material.rho}; {energy} zu {price} kosten {cost}; {share}; {speed}.', part: 'Teil', h: 'Hinweis', cost: { question: 'Was kostet es?' }, half: { question: 'Welcher Anteil?' } } },
    en: { table: { materials: { copper: 'copper', aluminium: 'aluminium' } }, bill: { title: 'Bill', text: '{material} with {material.rho}; {energy} at {price} cost {cost}; {share}; {speed}.', part: 'Part', h: 'Hint', cost: { question: 'What does it cost?' }, half: { question: 'What share?' } } },
  },
};

describe('tables, units and money', () => {
  const drawn = drawValues(LESSON, 'bill', 'lessons/bill.yaml', 'default', new Random('x'), TABLES);
  it('looks a row up by id and picks one, its fields in the table’s units', () => {
    const material = drawn.values.material as RecordValue;
    expect(material).toMatchObject({ id: 'aluminium', names: 'table.materials.aluminium', fields: { rho: { value: 0.0282, unit: 'Ω*mm^2/m' } } });
    expect((drawn.values.rho as NumberValue).value).toBeCloseTo(0.0564, 12);
    expect(['copper', 'aluminium']).toContain((drawn.values.any as RecordValue).id);
  });

  it('writes money with two decimals, a price per unit with its own, a ratio in percent, a unit shown its own way', () => {
    const sheet = sheetOf(drawn, LOCALES, LESSON);
    const cost = (drawn.values.cost as NumberValue).value;
    expect(sheet.scenario.de).toMatch(/^Aluminium mit \$0\{,\}0282\\,\\mathrm\{\\Omega \\cdot mm\^\{2\}\/m\}\$; \$\d+\\,\\mathrm\{kWh\}\$ zu \$0\{,\}\d\d\\,\\tfrac\{\\text\{€\}\}\{\\mathrm\{kWh\}\}\$ kosten \$\d+\{,\}\d\d\\,\\text\{€\}\$; \$5\\,\\%\$; \$45\\,\\tfrac\{km\}\{h\}\$\.$/);
    const [given, , value] = sheet.parts[0].stations;
    expect(given.check.type === 'assign' && given.check.items.map((i) => !!i.currency)).toEqual([false, true]);
    expect(value.check).toEqual({ type: 'value', expected: String(cost), currency: true });
  });

  it('works a share in percent out in percent, and checks it as the ratio times 100 %', () => {
    const half = sheetOf(drawn, LOCALES, LESSON).parts[0].stations[3];
    expect(half.working?.[0].unit).toBe('%');
    expect(half.check).toMatchObject({ type: 'value', expected: '\\frac{1}{2} \\cdot 100\\,\\%' });
  });
});
