import { beforeAll, describe, expect, it } from 'vitest';
import { buildPack } from '../format/build';
import { examplePack } from '../format/example-pack';
import { loadEngineForTests, loadEngineNow } from '../test/engine';
import { familyTests, SEEDS } from '../test/family-tests';
import { expectLanguages } from '../test/languages';
import { makeSheet } from '../worksheet/sheet';
import { DRAWING } from './draw';
import { checkPack, subjectOf } from './pack';

loadEngineNow();

/** The example's B1 Ohm (spec/examples/electrical) drawn by the interpreter, through every test a lesson gets. */
const SUBJECT = subjectOf(checkPack(JSON.parse(JSON.stringify(buildPack(examplePack()).pack))), DRAWING);
const OHM = SUBJECT.worksheets[0];

beforeAll(loadEngineForTests);

describe('a lesson of the format 2 drawn as a worksheet', () => {
  it('has its parts with their letters, the stations derived, the locks of the parts before', () => {
    const sheet = makeSheet(OHM, 'toast', 'ur');
    expect(sheet.parts.map((p) => p.title.en)).toEqual(['a) Given and asked', 'b) Calculation', 'c) Less voltage']);
    const [given, asked] = sheet.parts[0].stations;
    expect(given.check.type === 'assign' && given.check.symbols.map((s) => s.symbol)).toEqual(['U', 'R', 'I', 'P']);
    expect(asked.check).toEqual({ type: 'asked', quantities: [{ id: 'i', symbol: 'I' }] });
    const value = sheet.parts[1].stations[0];
    expect(value).toMatchObject({ id: 'asks', kind: 'A10', check: { type: 'value', part: 'R', quantity: 'current' }, after: ['given', 'asked'] });
    expect(value.title.en).toBe('Current $\\sym{i}$');
    expect(value.hints[2].text.en).toBe('$\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}$');
    expect(value.working?.[0]).toMatchObject({ quantity: 'i', formula: '\\frac{\\sym{u}}{\\sym{r}}' });
    expect(sheet.further[0]).toMatchObject({ id: 'double', kind: 'A22', check: { changes: [{ part: 'R' }] } });
    expect(sheet.further[0].after).toContain('lower');
    expect(sheet.topics).toEqual(['quantities', 'ohm', 'units']);
  });

  it('writes every text in both languages', () => {
    for (const seed of SEEDS) for (const { id } of OHM.given) expectLanguages(makeSheet(OHM, seed, id), ['de', 'en'], `ohm?seed=${seed}&given=${id}`);
  });
});

familyTests(OHM);
