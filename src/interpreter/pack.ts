import type { ExamGenerator } from '@sdk/exam';
import type { WorksheetGenerator } from '@sdk/model';
import type { Aid, LevelText, Milestone, Subject, WorldStyle } from '@sdk/subject';
import type { Localized } from '@sdk/text';
import type { PackJson } from '../format/build';
import { ALL_BLOCK_KINDS, FORMAT, STATION_KINDS } from '../format/kinds';
import type { Data } from '../format/lesson';
import { isValid, type SchemaName } from '../format/schema';
import { bookOf, rememberBook } from '../book/model';
import { localesOf, localized } from './locales';
import { examGenerator, lessonGenerator, type Drawing } from './lesson';

/**
 * A built pack of the format 2 (`pack.json`, spec/pack.md) as the app takes it: checked again, as
 * a server is never trusted, then turned into the subject the app shows. Its lessons are drawn by
 * the interpreter (./lesson.ts); nothing of the pack runs as code.
 */

/** The largest `pack.json` the app reads, in bytes: a pack is data, its images included. */
export const MAX_PACK_BYTES = 20 * 1024 * 1024;

/**
 * Why a pack is refused: not a valid pack, of another format, or one that needs a newer app (the
 * message then names what it uses that this app lacks: kinds, blocks, languages).
 */
export class PackRefusal extends Error {
  constructor(
    readonly reason: 'invalid' | 'newer' | 'format',
    message: string,
  ) {
    super(message);
  }
}

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * `data` (a parsed `pack.json`) checked as the build wrote it: the format this app reads, every
 * part valid against its schema, only kinds and blocks this app knows, a language it shows.
 * Throws a `PackRefusal` saying what is wrong.
 */
export function checkPack(data: unknown): PackJson {
  if (!isMap(data)) throw new PackRefusal('invalid', 'not a pack: no map of keys');
  if (data.format !== FORMAT) throw new PackRefusal('format', `the pack format ${String(data.format)}`);
  const invalid: string[] = [];
  const check = (name: SchemaName, part: unknown, where: string) => {
    if (!isValid(name, part)) invalid.push(where);
  };
  check('pack', data.pack, 'pack.yaml');
  const files = (field: string) => (isMap(data[field]) ? Object.entries(data[field]) : data[field] === undefined ? [] : (invalid.push(field), []));
  for (const [language, locale] of files('locales')) check('locale', locale, `locales/${language}.yaml`);
  for (const [id, table] of files('tables')) check('table', table, `tables/${id}.yaml`);
  for (const [id, lesson] of files('einfuehrung')) check('einfuehrung', lesson, `einfuehrung/${id}.yaml`);
  for (const [id, lesson] of files('lessons')) check('lesson', lesson, `lessons/${id}.yaml`);
  for (const [id, exam] of files('exams')) check('exam', exam, `exams/${id}.yaml`);
  if (data.book !== undefined) {
    const book = data.book as Data;
    if (!isMap(book) || !Array.isArray(book.chapters) || !isMap(book.chapter)) invalid.push('book');
    else {
      check('book', { chapters: book.chapters }, 'book/book.yaml');
      if (book.symbols !== undefined) check('symbols', book.symbols, 'book/symbols.yaml');
      for (const [id, chapter] of Object.entries(book.chapter)) check('chapter', { topics: (chapter as Data)?.topics }, `book/${id}.yaml`);
      // Images only as PNG or SVG data, shown through <img>: nothing a server sends there runs or loads.
      const images = book.images ?? {};
      if (!isMap(images) || Object.values(images).some((url) => typeof url !== 'string' || !/^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/=]*$/.test(url))) invalid.push('book/images');
    }
  }
  if (invalid.length) throw new PackRefusal('invalid', `not valid: ${invalid.join(', ')}`);

  const uses = isMap(data.uses) ? data.uses : {};
  const unknown = (used: unknown, known: readonly string[]) => (Array.isArray(used) ? used.filter((k) => !known.includes(String(k))).map(String) : []);
  const kinds = unknown(uses.kinds, STATION_KINDS);
  const blocks = unknown(uses.blocks, ALL_BLOCK_KINDS);
  if (kinds.length || blocks.length)
    throw new PackRefusal('newer', [...kinds, ...blocks].join(', '));

  const pack = data as unknown as PackJson;
  const languages = localesOf(pack).languages;
  if (!languages.length) throw new PackRefusal('newer', (pack.pack.languages as string[]).join(', '));
  return pack;
}

const AIDS: Record<string, Aid> = { junctions: 'junctions', 'current-arrows': 'currentArrows', 'voltage-arrows': 'voltageArrows', loops: 'loops', working: 'working' };

/**
 * The subject a checked pack gives: its texts, lessons, exams, map, badges and book; its lessons and
 * exams drawn by `drawing` (the interpreter, ./draw.ts), without which they list only.
 */
export function subjectOf(pack: PackJson, drawing?: Drawing): Subject {
  const manifest = pack.pack as {
    id: string;
    version: string;
    languages: string[];
    world: WorldStyle;
    aids?: string[];
    einfuehrung?: string[];
    lessons: string[];
    exams?: string[];
    'builds-on'?: Record<string, string[]>;
    milestones?: { id: string; sign: string; families: string[] }[];
    'debug-only'?: boolean;
  };
  const locales = localesOf(pack);
  const say = (key: string): Localized => localized(locales, key) ?? { en: '' };
  const lesson = (id: string, data: Data, einfuehrung: boolean): WorksheetGenerator => lessonGenerator(pack, id, data, einfuehrung, drawing);
  const worksheets = manifest.lessons.map((id) => lesson(id, pack.lessons[id], false));
  const familyOf = Object.fromEntries(Object.entries(pack.lessons).map(([id, data]) => [id, data.family as string]));
  const level = (n: number): LevelText => ({ name: say(`pack.levels.${n}.name`), meaning: say(`pack.levels.${n}.meaning`) });
  const subject: Subject = {
    id: manifest.id,
    version: manifest.version,
    title: say('pack.title'),
    languages: locales.languages,
    intro: say('pack.intro'),
    introduction: (manifest.einfuehrung ?? []).map((id) => lesson(id, pack.einfuehrung[id], true)),
    worksheets,
    exams: (manifest.exams ?? []).map((id): ExamGenerator => examGenerator(pack, id, pack.exams[id], familyOf, drawing)),
    buildsOn: manifest['builds-on'] ?? {},
    milestones: (manifest.milestones ?? []).map(
      (m): Milestone => ({ id: m.id, sign: m.sign, families: m.families, title: say(`pack.milestones.${m.id}.title`), how: say(`pack.milestones.${m.id}.how`) }),
    ),
    world: manifest.world,
    levels: [level(1), level(2), level(3), level(4)],
    ...(manifest.aids ? { aids: manifest.aids.map((a) => AIDS[a]) } : {}),
    ...(manifest['debug-only'] ? { debugOnly: true } : {}),
  };
  const book = bookOf(pack);
  if (book) rememberBook(subject, book);
  return subject;
}
