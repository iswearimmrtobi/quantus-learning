// @vitest-environment node
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { RESERVED_NAMES } from '../route';
// @ts-expect-error: a script, plain JavaScript
import { familiesOf, newLesson, newSubject, registered, RESERVED_NAMES as SCAFFOLD_RESERVED } from '../../scripts/scaffold.mjs';

/**
 * `npm run new-lesson` and `npm run new-subject`, into a copy of the maths pack. That the files
 * they write typecheck and pass their tests is checked by hand (docs/authoring.md): here, where
 * they go and how a lesson is registered.
 */
const content = mkdtempSync(join(tmpdir(), 'scaffold-'));
afterAll(() => rmSync(content, { recursive: true, force: true }));
mkdirSync(join(content, 'maths'));
cpSync('content/maths', join(content, 'maths'), { recursive: true });

describe('a new lesson', () => {
  it('takes the next family of its pack and is registered last', () => {
    const { written, family } = newLesson(content, 'maths', 'percent');
    expect(family).toBe('M3');
    expect(written.map((f: string) => f.slice(content.length + 1))).toEqual([
      'maths/percent/scenarios.ts',
      'maths/percent/generator.ts',
      'maths/percent/generator.test.ts',
      'maths/subject.ts',
    ]);
    const generator = readFileSync(join(content, 'maths/percent/generator.ts'), 'utf8');
    expect(generator).toContain("id: 'percent',");
    expect(generator).toContain("family: 'M3',");
    expect(generator).toContain('export const PERCENT = defineGenerator');
    expect(generator).not.toMatch(/__[A-Z]+__/);
    expect(readFileSync(join(content, 'maths/percent/generator.test.ts'), 'utf8')).toContain('familyTests(PERCENT);');
    const subject = readFileSync(join(content, 'maths/subject.ts'), 'utf8');
    expect(subject).toContain("import { PERCENT } from './percent/generator';");
    expect(subject).toContain('[LINEAR_EQUATIONS, REARRANGING, PERCENT]');
    expect(familiesOf(content, 'maths')).toEqual(['M1', 'M2', 'M3']);
  });

  it('takes the pack\'s letter beside the T of its own Einführung', () => {
    mkdirSync(join(content, 'circuits/einfuehrung'), { recursive: true });
    writeFileSync(join(content, 'circuits/subject.ts'), "import { OHM } from './ohm';\n\nexport const WORKSHEETS: WorksheetGenerator[] = [OHM];\n");
    writeFileSync(join(content, 'circuits/ohm.ts'), "export const OHM = { family: 'B1' };\nexport const LINE = { family: 'B3' };\n");
    writeFileSync(join(content, 'circuits/einfuehrung/marking.ts'), "export const MARKING = { family: 'T3' };\n");
    expect(newLesson(content, 'circuits', 'star-delta').family).toBe('B4');
    expect(() => newSubject(content, 'buildings', { letter: 'B' })).toThrow(/taken by the pack "circuits"/);
  });

  it('refuses an id or a family taken, and a pack not there', () => {
    expect(() => newLesson(content, 'maths', 'percent')).toThrow(/there already/);
    expect(() => newLesson(content, 'maths', 'other', { family: 'M1' })).toThrow(/M1 is there already/);
    expect(() => newLesson(content, 'maths', 'Percent_2')).toThrow(/no lesson id/);
    expect(() => newLesson(content, 'nothing', 'x')).toThrow(/no pack "nothing"/);
  });
});

describe('registering a lesson', () => {
  it('keeps a list written over several lines so', () => {
    const source = "import { A } from './a/generator';\n\nexport const WORKSHEETS: WorksheetGenerator[] = [\n  A,\n];\n";
    expect(registered(source, 'B', './b/generator')).toBe(
      "import { A } from './a/generator';\nimport { B } from './b/generator';\n\nexport const WORKSHEETS: WorksheetGenerator[] = [\n  A,\n  B,\n];\n",
    );
  });

  it('fills an empty list', () => {
    expect(registered("import x from 'x';\nexport const WORKSHEETS: WorksheetGenerator[] = [];\n", 'B', './b/generator')).toContain('= [B];');
  });
});

describe('a new subject', () => {
  it('is a pack of its own with its letter, shown only with the test tools on, that takes lessons', () => {
    const { written, letter } = newSubject(content, 'geometry', { title: 'Geometrie' });
    expect(letter).toBe('G');
    expect(written.map((f: string) => f.slice(content.length + 1))).toEqual(['geometry/subject.ts']);
    const subject = readFileSync(join(content, 'geometry/subject.ts'), 'utf8');
    expect(subject).toContain("id: 'geometry',");
    expect(subject).toContain('debugOnly: true,');
    expect(subject).toContain("title: { en: 'Geometrie', de: 'Geometrie' },");
    expect(newLesson(content, 'geometry', 'areas').family).toBe('G1');
    expect(existsSync(join(content, 'geometry/areas/generator.ts'))).toBe(true);
  });

  it('takes no name of the app and no letter taken', () => {
    for (const name of RESERVED_NAMES) expect(SCAFFOLD_RESERVED).toContain(name);
    expect(() => newSubject(content, 'teacher')).toThrow(/page of the app/);
    expect(() => newSubject(content, 'mechanics', { letter: 'M' })).toThrow(/taken by the pack "maths"/);
    expect(() => newSubject(content, 'tests')).toThrow(/the app's/);
  });
});
