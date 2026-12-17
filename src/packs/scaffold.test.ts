// @vitest-environment node
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildPack, formatIssue } from '../format/build';
import { RESERVED_NAMES } from '../route';
import { packFilesIn } from '../test/yaml-packs';
// @ts-expect-error: a script, plain JavaScript
import { familiesOf, newLesson, newSubject, registered, RESERVED_NAMES as SCAFFOLD_RESERVED } from '../../scripts/scaffold.mjs';

/**
 * `npm run new-lesson` and `npm run new-subject`, into a copy of the maths pack. A pack of the
 * format 2 and its lessons are built here as `npm run packs` builds them; that the TypeScript files
 * they write typecheck and pass their tests is checked by hand (docs/authoring.md). Here also
 * where they go and how a lesson is registered.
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
  it('is a pack of the format 2 with its letter, shown only with the test tools on, that builds', () => {
    const { written, letter } = newSubject(content, 'geometry', { title: 'Geometrie' });
    expect(letter).toBe('G');
    expect(written.map((f: string) => f.slice(content.length + 1))).toEqual(['geometry/pack.yaml', 'geometry/locales/de.yaml', 'geometry/locales/en.yaml']);
    const built = buildPack(packFilesIn(join(content, 'geometry')), 'geometry');
    expect(built.errors.map(formatIssue)).toEqual([]);
    expect(built.pack!.pack).toMatchObject({ id: 'geometry', lessons: [], 'debug-only': true });
    expect(built.pack!.locales.de).toMatchObject({ pack: { title: 'Geometrie' } });
  });

  it('takes lessons of the format 2: each in lessons/, its texts in every locale, listed in pack.yaml, and builds', () => {
    expect(newLesson(content, 'geometry', 'areas').family).toBe('G1');
    const { written, family } = newLesson(content, 'geometry', 'volumes', { title: 'Körper: Volumen' });
    expect(family).toBe('G2');
    expect(written.map((f: string) => f.slice(content.length + 1))).toEqual(['geometry/lessons/volumes.yaml', 'geometry/locales/de.yaml', 'geometry/locales/en.yaml', 'geometry/pack.yaml']);
    const pack = readFileSync(join(content, 'geometry/pack.yaml'), 'utf8');
    expect(pack).toContain('lessons: [areas, volumes]');
    // Its comments are kept.
    expect(pack).toContain('# Shown only with the test tools on');
    expect(readFileSync(join(content, 'geometry/lessons/volumes.yaml'), 'utf8')).not.toMatch(/__[A-Z]+__/);
    const built = buildPack(packFilesIn(join(content, 'geometry')), 'geometry');
    expect(built.errors.map(formatIssue)).toEqual([]);
    expect(built.warnings.map(formatIssue)).toEqual(['areas', 'volumes'].map((id) => `lessons/${id}.yaml: the lesson links no topic of the Formelsammlung`));
    expect(built.pack!.lessons.volumes).toMatchObject({ id: 'volumes', family: 'G2' });
    expect(built.pack!.locales.en).toMatchObject({ volumes: { title: 'Körper: Volumen' }, areas: { title: 'Areas' } });
    expect(familiesOf(content, 'geometry')).toEqual(['G1', 'G2']);
    expect(() => newLesson(content, 'geometry', 'areas')).toThrow(/there already/);
  });

  it('is a TypeScript pack with the format 1, until the switch', () => {
    const { written, letter } = newSubject(content, 'optics', { title: 'Optik', format: '1' });
    expect(letter).toBe('O');
    expect(written.map((f: string) => f.slice(content.length + 1))).toEqual(['optics/subject.ts']);
    const subject = readFileSync(join(content, 'optics/subject.ts'), 'utf8');
    expect(subject).toContain("id: 'optics',");
    expect(subject).toContain('debugOnly: true,');
    expect(subject).toContain("title: { en: 'Optik', de: 'Optik' },");
    expect(newLesson(content, 'optics', 'lenses').family).toBe('O1');
    expect(existsSync(join(content, 'optics/lenses/generator.ts'))).toBe(true);
  });

  it('takes no name of the app and no letter taken, by a pack of either format', () => {
    for (const name of RESERVED_NAMES) expect(SCAFFOLD_RESERVED).toContain(name);
    expect(() => newSubject(content, 'teacher')).toThrow(/page of the app/);
    expect(() => newSubject(content, 'mechanics', { letter: 'M' })).toThrow(/taken by the pack "maths"/);
    expect(() => newSubject(content, 'graphs', { letter: 'G' })).toThrow(/taken by the pack "geometry"/);
    expect(() => newSubject(content, 'tests')).toThrow(/the app's/);
    expect(() => newSubject(content, 'waves', { format: '3' })).toThrow(/no pack format/);
  });
});
