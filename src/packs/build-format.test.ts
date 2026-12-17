// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { examplePack } from '../format/example-pack';
import { isValid } from '../format/schema';
import { checkPack, subjectOf } from '../interpreter/pack';
import { pagesOf } from '../world/pages';
import { worldSeed } from '../world/seed';
// @ts-expect-error: a build script, plain JavaScript
import { buildPack, linkTargetsIn, packsIn } from '../../scripts/build-packs.mjs';

/**
 * `npm run packs` and the packs container on packs of the format 2 (pack.yaml): the spec's
 * electrical example, and a teacher's pack linking one of its topics.
 */
const dir = mkdtempSync(join(tmpdir(), 'format-packs-'));
const content = join(dir, 'content');
const out = join(dir, 'out');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const write = (pack: string, files: Record<string, string | Uint8Array>) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(content, pack, path)), { recursive: true });
    writeFileSync(join(content, pack, path), text);
  }
};

const TEACHER = {
  'pack.yaml': 'id: workshop\nformat: 2\nversion: 1.0.0\nlicence: CC-BY-4.0\nlanguages: [de]\nfallback: de\nworld: islands\nlessons: [resistor]\n',
  'locales/de.yaml':
    'pack:\n  title: Werkstatt\n  intro: Aufgaben aus der Werkstatt.\nresistor:\n  title: Widerstand\n  summary: Ein Widerstand.\n  text: Ein Widerstand.\n  part:\n    a: Eigenes\n',
  'lessons/resistor.yaml': 'id: resistor\nfamily: W1\ncards: [electrical:ohm]\nparts:\n  - title: part.a\n    stations: [own]\n',
};

describe('packs of the format 2', () => {
  write('electrical', examplePack());
  write('workshop', TEACHER);

  it('are found by their pack.yaml, and offer their topics to links from the others', async () => {
    expect(packsIn(content)).toEqual(['electrical', 'workshop']);
    const targets = await linkTargetsIn(content);
    expect(targets.electrical).toContain('ohm#solved-for');
    expect(targets.workshop).toEqual([]);
  });

  it('build to pack.json and a manifest, checked against the packs built with them', async () => {
    const others = await linkTargetsIn(content);
    const manifest = await buildPack(content, 'electrical', out, others);
    expect(manifest).toEqual({ subject: 'electrical', title: { en: 'Electrical engineering 1', de: 'Elektrotechnik 1' }, version: '2.0.0', format: 2, pack: 'pack.json', world: 'world.json', warnings: [] });
    expect(JSON.parse(readFileSync(join(out, 'electrical/manifest.json'), 'utf8'))).toEqual({ ...manifest, warnings: undefined });
    const pack = JSON.parse(readFileSync(join(out, 'electrical/pack.json'), 'utf8'));
    expect(isValid('lesson', pack.lessons.ohm)).toBe(true);
    // The world drawn ahead, as the app would draw it for the subject the pack gives.
    const world = JSON.parse(readFileSync(join(out, 'electrical/world.json'), 'utf8'));
    const subject = subjectOf(checkPack(pack));
    expect(world.seed).toBe(worldSeed(subject));
    expect(world.scenes).toHaveLength(pagesOf(subject).length);

    expect((await buildPack(content, 'workshop', out, others)).warnings).toEqual([]);
    const alone = await buildPack(content, 'workshop', out, {});
    expect(alone.warnings).toEqual(['lessons/resistor.yaml:3: electrical:ohm: the pack electrical is not built with this one, so the link is not checked']);
  });

  it('fail with every error at its line, and leave nothing behind', async () => {
    write('workshop', { 'lessons/resistor.yaml': TEACHER['lessons/resistor.yaml'].replace('electrical:ohm', 'electrical:ohms') });
    await expect(buildPack(content, 'workshop', out, await linkTargetsIn(content))).rejects.toThrow('1 error:\n  lessons/resistor.yaml:3: electrical:ohms: the pack electrical has no topic ohms');
    expect(existsSync(join(out, 'workshop'))).toBe(false);
    write('workshop', TEACHER);
  });

  it('are rebuilt by the packs container, which keeps the version built before when one fails', async () => {
    const served = join(dir, 'served');
    mkdirSync(served, { recursive: true });
    process.env.CONTENT_DIR = content;
    process.env.PACKS_DIR = served;
    // @ts-expect-error: a script, plain JavaScript
    const { rebuild } = await import('../../packs-server/rebuild.mjs');
    expect(await rebuild()).toBe(true);
    const built = readFileSync(join(served, 'workshop/pack.json'), 'utf8');
    write('workshop', { 'lessons/resistor.yaml': TEACHER['lessons/resistor.yaml'].replace('family: W1', 'family: w1') });
    expect(await rebuild(['workshop'])).toBe(false);
    expect(readFileSync(join(served, 'workshop/pack.json'), 'utf8')).toBe(built);
  }, 60_000);
});
