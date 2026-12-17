// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import { describe, expect, it } from 'vitest';
import { isAlias, isNode, parseDocument, visit } from 'yaml';

/**
 * The pack format's JSON Schemas (spec/schema/) compile, and the examples (spec/examples/) are
 * valid: each YAML file against the schema its place in a pack calls for, in YAML as restricted
 * (spec/lesson.md § Conventions), and each chapter's Markdown places every block of its YAML.
 */

const SCHEMAS = 'spec/schema';
const EXAMPLES = 'spec/examples';

function ajv(): Ajv2020 {
  const validator = new Ajv2020({ allErrors: true, strict: false });
  for (const file of readdirSync(SCHEMAS)) validator.addSchema(JSON.parse(readFileSync(join(SCHEMAS, file), 'utf8')));
  return validator;
}

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

/** The schema a file of a pack is checked against, by its place in the pack. */
function schemaOf(path: string): string | null {
  const parts = relative(EXAMPLES, path).split(sep).slice(1);
  const [top, name] = parts;
  if (!path.endsWith('.yaml')) return null;
  if (parts.length === 1 && top === 'pack.yaml') return 'pack';
  if (top === 'locales') return 'locale';
  if (top === 'lessons') return 'lesson';
  if (top === 'einfuehrung') return 'einfuehrung';
  if (top === 'exams') return 'exam';
  if (top === 'tables') return 'table';
  if (top === 'book') return name === 'book.yaml' ? 'book' : name === 'symbols.yaml' ? 'symbols' : 'chapter';
  throw new Error(`no schema for ${path}`);
}

/** Parses restricted YAML: the core schema, and no anchors, aliases or tags. */
function load(text: string, where = 'yaml'): unknown {
  const doc = parseDocument(text, { schema: 'core', merge: false, uniqueKeys: true });
  if (doc.errors.length) throw new Error(`${where}: ${doc.errors[0].message}`);
  visit(doc, (_, node) => {
    if (isAlias(node)) throw new Error(`${where}: an alias`);
    if (isNode(node) && node.anchor) throw new Error(`${where}: an anchor`);
    if (isNode(node) && node.tag) throw new Error(`${where}: a tag`);
  });
  return doc.toJS();
}

const validator = ajv();
const valid = (schema: string, data: unknown) => {
  const validate = validator.getSchema(`https://learn.tobifrosch.dev/schema/2/${schema}.schema.json`)!;
  const ok = validate(data);
  return { ok, errors: validator.errorsText(validate.errors, { separator: '\n' }) };
};

describe('the pack format', () => {
  it('compiles every schema', () => {
    for (const file of readdirSync(SCHEMAS)) expect(validator.getSchema(JSON.parse(readFileSync(join(SCHEMAS, file), 'utf8')).$id)).toBeTruthy();
  });

  for (const path of files(EXAMPLES)) {
    const schema = schemaOf(path);
    if (!schema) continue;
    it(`${relative(EXAMPLES, path)} is a valid ${schema}`, () => {
      const result = valid(schema, load(readFileSync(path, 'utf8'), path));
      expect(result.errors).toBe('No errors');
      expect(result.ok).toBe(true);
    });
  }

  it('places every block of a chapter once, and every topic, in each language', () => {
    for (const pack of readdirSync(EXAMPLES)) {
      const book = join(EXAMPLES, pack, 'book');
      if (!statSync(join(EXAMPLES, pack)).isDirectory() || !readdirSync(join(EXAMPLES, pack)).includes('book')) continue;
      const { chapters } = load(readFileSync(join(book, 'book.yaml'), 'utf8')) as { chapters: string[] };
      const languages = readdirSync(book).filter((name) => statSync(join(book, name)).isDirectory() && name !== 'images');
      for (const chapter of chapters) {
        const { topics } = load(readFileSync(join(book, `${chapter}.yaml`), 'utf8')) as { topics: Record<string, { blocks?: Record<string, unknown> }> };
        for (const language of languages) {
          const markdown = readFileSync(join(book, language, `${chapter}.md`), 'utf8');
          const placed: [string, string][] = [];
          let topic: string | null = null;
          const headings: string[] = [];
          for (const line of markdown.split('\n')) {
            const heading = /^## .* \{#([a-z][a-z0-9-]*)\}$/.exec(line);
            if (heading) headings.push((topic = heading[1]));
            const block = /^\{\{([a-z][a-z0-9-]*)\}\}$/.exec(line.trim());
            if (block) placed.push([topic ?? '', block[1]]);
          }
          expect(headings, `${language}/${chapter}.md`).toEqual(Object.keys(topics));
          const blocks = Object.entries(topics).flatMap(([id, t]) => Object.keys(t.blocks ?? {}).map((b) => `${id}/${b}`));
          expect(placed.map(([t, b]) => `${t}/${b}`).sort(), `${language}/${chapter}.md`).toEqual(blocks.sort());
        }
      }
    }
  });
});

describe('the schemas refuse', () => {
  const ohm = () => load(readFileSync(join(EXAMPLES, 'electrical/lessons/ohm.yaml'), 'utf8')) as Record<string, any>;

  it('a station of an unknown kind', () => {
    const lesson = ohm();
    lesson.parts[0].stations.push({ guess: { id: 'x' } });
    expect(valid('lesson', lesson).ok).toBe(false);
  });

  it('a station with two hints', () => {
    const lesson = ohm();
    lesson.parts[1].stations[0].value.hints.pop();
    expect(valid('lesson', lesson).ok).toBe(false);
  });

  it('an unknown key in a lesson', () => {
    expect(valid('lesson', { ...ohm(), script: 'lessons/ohm.ts' }).ok).toBe(false);
  });

  it('a value of no form', () => {
    const lesson = ohm();
    lesson.values.u = { unit: 'V' };
    expect(valid('lesson', lesson).ok).toBe(false);
  });

  it('an Einführung key in a lesson, and scenarios in an Einführung', () => {
    expect(valid('lesson', { ...ohm(), level: 2 }).ok).toBe(false);
    const marking = load(readFileSync(join(EXAMPLES, 'electrical/einfuehrung/intro-marking.yaml'), 'utf8')) as Record<string, any>;
    expect(valid('einfuehrung', { ...marking, scenarios: { a: {} } }).ok).toBe(false);
  });

  it('a part with both lesson and same', () => {
    expect(valid('exam', { id: 'x', parts: { a: { lesson: 'ohm', stations: ['given'] }, b: { lesson: 'ohm', same: 'a', stations: ['own'] } } }).ok).toBe(false);
  });

  it('anchors, aliases and tags', () => {
    expect(() => load('a: &x 1\nb: *x\n')).toThrow();
    expect(() => load('a: !!str 1\n')).toThrow();
  });

  it('a pack of another format', () => {
    const pack = load(readFileSync(join(EXAMPLES, 'electrical/pack.yaml'), 'utf8')) as Record<string, unknown>;
    expect(valid('pack', { ...pack, format: 1 }).ok).toBe(false);
  });
});
