import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import { loadEngineNow } from '../test/engine';
import { sheetChecks } from '../test/family-tests';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import type { DigitsValue } from './bits';
import { sheetOf } from './sheet';
import type { Locales } from './locales';

loadEngineNow();

const LESSON: Data = {
  id: 'bits',
  family: 'D9',
  values: {
    n: { draw: '-100..100', except: 0 },
    m: { draw: '1..120' },
    hex: { 'in-base': 'm', base: 16, places: 2 },
    bin: { 'in-base': 'm', base: 2, places: 8 },
    w: { word: 'n', representation: 'twos-complement', width: 8 },
    sum: { columns: ['w', 'm'], operation: 'add', width: 8 },
    steps: { 'division-steps': 'm', base: 2 },
    mode: { 'in-base': 493, base: 2, places: 9 },
    plus: { is: 'm + 1' },
  },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { number: { id: 'to-hex', value: 'm', format: { base: 16, width: 8 }, from: { base: 2, width: 8 }, hints: ['h', 'h', 'h'] } },
        { number: { id: 'twos', value: 'n', format: { base: 2, width: 8, representation: 'twos-complement' }, hints: ['h', 'h', 'h'] } },
        { 'bit-row': { id: 'add', a: 'w', b: 'm', operation: 'add', width: 8, representation: 'twos-complement', hints: ['h', 'h', 'h'] } },
      ],
    },
  ],
};
const LOCALES: Locales = {
  languages: ['en'],
  fallback: 'en',
  files: { en: { bits: { title: 'Bits', text: '{m} is {hex}, {bin|group:4}; {w}; {mode|rwx}; {plus}.', part: 'Part', h: 'Hint', 'to-hex': { title: 'Hex', question: 'In hex?' }, twos: { title: 'Word', question: 'The word?' }, add: { title: 'Add', question: 'Add them.' } } } },
};

const draw = (seed: string) => drawValues({ ...LESSON, values: { ...(LESSON.values as Data), n: { draw: '-100..100' } } }, 'bits', 'lessons/bits.yaml', 'default', new Random(seed));

describe('numbers in bits', () => {
  it('writes digits in a base, words, columns and the division, and reads them as numbers', () => {
    const { values } = draw('x');
    const m = (values.m as { value: number }).value;
    const n = (values.n as { value: number }).value;
    expect(values.hex).toMatchObject({ kind: 'digits', digits: m.toString(16).toUpperCase().padStart(2, '0'), base: 16, value: m });
    expect((values.w as DigitsValue).digits).toBe(((n + 256) % 256).toString(2).padStart(8, '0'));
    const result = (values.sum as { fields: Record<string, DigitsValue> }).fields.result.digits;
    expect(parseInt(result, 2)).toBe((n + m + 256) % 256);
    expect((values.steps as { items: unknown[] }).items.length).toBe(m.toString(2).length);
    expect(values.plus).toMatchObject({ value: m + 1 });
    const sheet = sheetOf(drawValues(LESSON, 'bits', 'lessons/bits.yaml', 'default', new Random('x')), LOCALES, LESSON);
    expect(sheet.scenario.en).toMatch(/^\$\d+\$ is \$(\\mathrm\{[0-9A-F]{2}\}|\d\d)_\{16\}\$, \$[01]{4}\\ [01]{4}_\{2\}\$; \$[01]{8}_\{2\}\$; `rwxr-xr-x`; \$\d+\$\.$/);
    const [hex, twos, add] = sheet.parts[0].stations;
    expect(hex.check).toMatchObject({ type: 'number', format: { base: 16, width: 8, representation: 'unsigned' }, from: { format: { base: 2 } } });
    expect(twos.check).toMatchObject({ type: 'number', format: { representation: 'twosComplement' } });
    expect(add.check).toMatchObject({ type: 'bitRow', width: 8, asked: ['carries', 'result', 'flags'] });
  });
});

describe('bits sheets', () => {
  for (const seed of ['1', '2', '3']) describe(`?seed=${seed}`, () => sheetChecks(sheetOf(drawValues(LESSON, 'bits', 'lessons/bits.yaml', 'default', new Random(seed)), LOCALES, LESSON)));
});
