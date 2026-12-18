// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Subject } from '@sdk/subject';
import { DATA_FORMAT } from '@sdk/index';
import { fingerprint } from '../worksheet/fingerprint';
import { bakeWorld } from '../world/bake';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { DRAWING } from '../interpreter/draw';
import { checkPack, subjectOf } from '../interpreter/pack';
import { mergePorted } from './mixed';
import { loadEngineForTests } from '../test/engine';
// @ts-expect-error: a build script, plain JavaScript
import { buildPack, packsIn } from '../../scripts/build-packs.mjs';

/** The packs as `npm run packs` builds them: each one draws the tasks its sources draw. */
const RECORDED = JSON.parse(readFileSync(join(__dirname, '../../content/electrical/fingerprints.json'), 'utf8')) as Record<string, string>;
const out = mkdtempSync(join(tmpdir(), 'packs-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('a built pack', () => {
  const built: Record<string, { default: Subject; format: number; manifest: Record<string, unknown> }> = {};
  beforeAll(async () => {
    // A pack being ported draws its YAML lessons by the engine.
    await loadEngineForTests();
    for (const id of packsIn('content') as string[]) {
      const manifest = await buildPack('content', id, out);
      const module = await import(/* @vite-ignore */ join(out, id, 'pack.js'));
      // Being ported: its pack.json takes the TypeScript lessons' place, as the loader does it.
      const subject = manifest.pack ? mergePorted(module.default, subjectOf(checkPack(JSON.parse(readFileSync(join(out, id, manifest.pack), 'utf8'))), DRAWING)) : module.default;
      built[id] = { ...module, default: subject, manifest };
    }
  }, 60_000);

  it('is there for every subject of content/, with its manifest', () => {
    expect(Object.keys(built)).toContain('electrical');
    for (const [id, pack] of Object.entries(built)) {
      expect(pack.manifest).toMatchObject({ subject: id, version: pack.default.version, format: DATA_FORMAT });
      expect(pack.format).toBe(DATA_FORMAT);
    }
  });

  it('has its world map drawn ahead, by the code of this app', () => {
    for (const [id, pack] of Object.entries(built)) {
      expect(pack.manifest.world).toBe('world.json');
      const world = JSON.parse(readFileSync(join(out, id, 'world.json'), 'utf8'));
      expect(world, id).toEqual(JSON.parse(JSON.stringify(bakeWorld(pack.default))));
    }
  });

  it('draws the tasks recorded for its sources', () => {
    const { default: electrical } = built.electrical;
    for (const lesson of [...electrical.introduction, ...electrical.worksheets])
      for (const { id: given } of lesson.given) expect(fingerprint(makeSheet(lesson, '1', given)), `${lesson.id} ${given}`).toBe(RECORDED[`lesson/${lesson.id}?seed=1&given=${given}`]);
    for (const exam of electrical.exams)
      for (const part of makeExam(exam, '1').parts) expect(fingerprint(part.worksheet)).toBe(RECORDED[`exam/${exam.id}?seed=1&part=${part.letter}`]);
  });
});
