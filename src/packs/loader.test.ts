import { describe, expect, it } from 'vitest';
import { DATA_FORMAT } from '@sdk/index';
import type { Subject } from '@sdk/subject';
import { NO_SUBJECT } from '../subjects';
import { loadPacks, type Fetching } from './loader';
import { ELECTRICAL } from '../../content/electrical/subject';
import { bakeWorld, sceneOf } from '../world/bake';
import { buildPack, type PackJson } from '../format/build';
import { examplePack } from '../format/example-pack';
import { FORMAT } from '../format/kinds';
import { MAX_PACK_BYTES } from '../interpreter/pack';
import { subjectBook } from '../book/model';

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
    text: async () => {
      throw new Error('404');
    },
  };
}

/** The spec's electrical example, built; `change` alters its pack.json before it is served. */
function servedData(change: (pack: PackJson) => unknown = (pack) => pack, size?: number): Fetching {
  const built = buildPack(examplePack()).pack!;
  const pack = JSON.stringify(change(JSON.parse(JSON.stringify(built))));
  return {
    json: async (url) => {
      if (url.endsWith('config.json')) return { packs: ['electrical'] };
      return { subject: 'electrical', title: { de: 'Elektrotechnik 1' }, version: '2.0.0', format: FORMAT, pack: 'pack.json' };
    },
    module: async () => {
      throw new Error('a pack of the format 2 is no module');
    },
    text: async (url, limit) => {
      expect(url).toBe('https://x.test/electrical/pack.json');
      if ((size ?? pack.length) > limit) throw new Error('too large');
      return pack;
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
      served({ a: { subject: subject('a'), manifestFormat: 99 }, b: { subject: subject('b'), format: 99 }, c: { subject: subject('c') } }),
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
      text: async () => '',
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

  it('loads a pack of the format 2 from its pack.json, as a subject', async () => {
    const packs = await loadPacks('https://x.test/config.json', servedData());
    expect(packs.problems).toEqual([]);
    const [electrical] = packs.subjects;
    expect(electrical).toMatchObject({ id: 'electrical', version: '2.0.0', title: { de: 'Elektrotechnik 1', en: 'Electrical engineering 1' }, world: 'schematic', languages: ['en', 'de'] });
    expect(electrical.worksheets.map((w) => [w.id, w.family, w.given.map((g) => g.id)])).toEqual([['ohm', 'B1', ['ui', 'ur', 'ir']]]);
    expect(electrical.worksheets[0].given[0].label).toEqual({ en: 'Voltage and current', de: 'Spannung und Strom' });
    expect(electrical.introduction.map((w) => w.id)).toEqual(['intro-marking']);
    expect(electrical.milestones[0]).toMatchObject({ id: 'basics', families: ['B1'], title: { de: 'Grundlagen' } });
    expect(electrical.levels[3].name.de).toBe('4 Prüfung');
  });

  it('loads a pack being ported: its pack.js, with the lessons and the book of its pack.json in their place', async () => {
    const pack = JSON.stringify(buildPack(examplePack()).pack!);
    const fetching: Fetching = {
      json: async (url) => (url.endsWith('config.json') ? { packs: ['electrical'] } : { subject: 'electrical', title: ELECTRICAL.title, version: '1', format: DATA_FORMAT, pack: 'pack.json' }),
      module: async () => ({ default: ELECTRICAL, format: DATA_FORMAT }),
      text: async () => pack,
    };
    const { subjects, problems } = await loadPacks('https://x.test/config.json', fetching);
    expect(problems).toEqual([]);
    const [electrical] = subjects;
    expect(electrical.worksheets.map((w) => w.id)).toEqual(ELECTRICAL.worksheets.map((w) => w.id));
    expect(electrical.worksheets.find((w) => w.id === 'ohm')!.given.map((g) => g.id)).toEqual(['ui', 'ur', 'ir']);
    expect(electrical.worksheets.find((w) => w.id === 'series')).toBe(ELECTRICAL.worksheets.find((w) => w.id === 'series'));
    expect(electrical.milestones).toBe(ELECTRICAL.milestones);
    expect(subjectBook(electrical)?.pack).toBe('electrical');
  });

  it('refuses a pack of the format 2 that is not valid, too large, or uses what this app lacks', async () => {
    const problems = async (fetching: Fetching) => (await loadPacks('https://x.test/config.json', fetching)).problems;
    const invalid = await problems(servedData((pack) => ({ ...pack, lessons: { ohm: { ...pack.lessons.ohm, family: 'b1' } } })));
    expect(invalid).toEqual([{ kind: 'invalid', url: 'https://x.test/electrical/', title: { de: 'Elektrotechnik 1' }, detail: 'not valid: lessons/ohm.yaml' }]);
    const html = await problems(servedData((pack) => ({ ...pack, book: { ...pack.book!, images: { 'images/a.svg': 'data:text/html;base64,PHNjcmlwdD4=' } } })));
    expect(html).toMatchObject([{ kind: 'invalid', detail: 'not valid: book/images' }]);
    const newer = await problems(servedData((pack) => ({ ...pack, uses: { kinds: ['value', 'hologram'], blocks: ['formula', 'video'] } })));
    expect(newer).toMatchObject([{ kind: 'newer', detail: 'hologram, video' }]);
    expect(await problems(servedData((pack) => ({ ...pack, format: 3 })))).toMatchObject([{ kind: 'format', format: 3 }]);
    expect(await problems(servedData(undefined, MAX_PACK_BYTES + 1))).toMatchObject([{ kind: 'import', detail: 'too large' }]);
    expect(await problems(servedData((pack) => ({ ...pack, pack: { ...pack.pack, id: 'maths' } })))).toMatchObject([{ kind: 'mismatch', subject: 'maths' }]);
  });
});
