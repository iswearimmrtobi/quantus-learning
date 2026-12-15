import { describe, expect, it } from 'vitest';
import { DATA_FORMAT } from '@sdk/index';
import type { Subject } from '@sdk/subject';
import { NO_SUBJECT } from '../subjects';
import { loadPacks, type Fetching } from './loader';
import { ELECTRICAL } from '../../content/electrical/subject';
import { bakeWorld, sceneOf } from '../world/bake';

const subject = (id: string, version = '1'): Subject => ({ ...NO_SUBJECT, id, version, title: { en: id } });

/** Packs served from memory: by URL, a manifest and a module, or nothing. */
function served(packs: Record<string, { subject: Subject; format?: number; manifestFormat?: number }>, list = Object.keys(packs), more: object = {}): Fetching {
  return {
    json: async (url) => {
      if (url === 'https://x.test/config.json') return { packs: list, ...more };
      const name = Object.keys(packs).find((n) => url === `https://x.test/${n}/manifest.json`);
      if (!name) throw new Error('404');
      const { subject, manifestFormat = DATA_FORMAT } = packs[name];
      return { subject: subject.id, title: subject.title, version: subject.version, format: manifestFormat };
    },
    module: async (url) => {
      const name = Object.keys(packs).find((n) => url === `https://x.test/${n}/pack.js`)!;
      return { default: packs[name].subject, format: packs[name].format ?? DATA_FORMAT };
    },
  };
}

describe('the pack loader', () => {
  it('loads the packs listed, in their order', async () => {
    const packs = await loadPacks('https://x.test/config.json', served({ a: { subject: subject('electrical') }, b: { subject: subject('maths') } }));
    expect(packs.subjects.map((s) => s.id)).toEqual(['electrical', 'maths']);
    expect(packs.problems).toEqual([]);
  });

  it('lets a later pack of the same subject win, and notes it', async () => {
    const packs = await loadPacks('https://x.test/config.json', served({ a: { subject: subject('electrical', '1') }, b: { subject: subject('maths') }, c: { subject: subject('electrical', '2') } }));
    expect(packs.subjects.map((s) => `${s.id}@${s.version}`)).toEqual(['electrical@2', 'maths@1']);
    expect(packs.overrides).toEqual([{ subject: 'electrical', url: 'https://x.test/a/', by: 'https://x.test/c/' }]);
  });

  it('refuses a pack of another data format, by its manifest or its module', async () => {
    const packs = await loadPacks(
      'https://x.test/config.json',
      served({ a: { subject: subject('a'), manifestFormat: DATA_FORMAT + 1 }, b: { subject: subject('b'), format: DATA_FORMAT + 1 }, c: { subject: subject('c') } }),
    );
    expect(packs.subjects.map((s) => s.id)).toEqual(['c']);
    expect(packs.problems.map((p) => p.kind)).toEqual(['format', 'format']);
  });

  it('brings the world its manifest names, and loads a pack whose world is not there', async () => {
    const world = JSON.parse(JSON.stringify(bakeWorld(ELECTRICAL)));
    const asked: string[] = [];
    const fetching: Fetching = {
      json: async (url) => {
        asked.push(url);
        if (url.endsWith('config.json')) return { packs: ['a', 'b'] };
        if (url.endsWith('a/world.json')) return world;
        if (url.endsWith('b/world.json')) throw new Error('404');
        return { subject: 'electrical', title: ELECTRICAL.title, version: '1', format: DATA_FORMAT, world: 'world.json' };
      },
      module: async (url) => ({ default: url.includes('/a/') ? { ...ELECTRICAL } : { ...ELECTRICAL, id: 'other' }, format: DATA_FORMAT }),
    };
    const packs = await loadPacks('https://x.test/config.json', fetching);
    expect(asked).toContain('https://x.test/a/world.json');
    expect(packs.problems.map((p) => p.kind)).toEqual(['mismatch']);
    expect(sceneOf(packs.subjects[0])).toBe(world.scenes[0]);
  });

  it('says so for a pack not there and for a config not there', async () => {
    const missing = await loadPacks('https://x.test/config.json', served({ a: { subject: subject('a') } }, ['a', 'gone']));
    expect(missing.problems).toEqual([{ kind: 'manifest', url: 'https://x.test/gone/', detail: '404' }]);
    const none = await loadPacks('https://x.test/nothing.json', served({}));
    expect(none.problems[0].kind).toBe('config');
  });

  it('reads who runs the site from the config, the texts given only', async () => {
    const site = { host: 'Hochschule Musterstadt', privacyContact: ' datenschutz@example.org ', imprint: '', other: 'x' };
    const packs = await loadPacks('https://x.test/config.json', served({ a: { subject: subject('a') } }, ['a'], site));
    expect(packs.site).toEqual({ host: 'Hochschule Musterstadt', privacyContact: 'datenschutz@example.org' });
    expect((await loadPacks('https://x.test/config.json', served({}))).site).toEqual({});
    const pages = await loadPacks('https://x.test/config.json', served({}, [], { hostedBy: 'github-pages' }));
    expect(pages.site).toEqual({ hostedBy: 'github-pages' });
    expect((await loadPacks('https://x.test/config.json', served({}, [], { hostedBy: 'elsewhere' }))).site).toEqual({});
  });
});
