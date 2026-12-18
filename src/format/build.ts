import { IssueError, type Issue } from './issues';

export { formatIssue } from './issues';
export { linkTargets } from './links';
import { BLOCK_KINDS, FORMAT } from './kinds';
import { scenariosOf, stationsOf, variantsOf, type Data } from './lesson';
import { latexIssues } from './latex';
import { linkIssues } from './links';
import { localeIssues } from './locales';
import { checkChapterMarkdown, type ChapterText } from './markdown';
import { rangeIssues } from './ranges';
import { schemaIssues, type SchemaName } from './schema';
import { sanitizeSvg } from './svg';
import { loadYaml, type Loaded } from './yaml';

/**
 * The pack build (M21.4): a pack folder of the format 2 (spec/) read, checked and put together as
 * one `pack.json`. It runs wherever the files are at hand: `npm run packs` and the packs server
 * give it a folder's files, the lesson editor will give it those it edits.
 */

/** A pack's files by their path in the pack (`lessons/ohm.yaml`): text, or bytes for images. */
export type PackFiles = Record<string, string | Uint8Array>;

/** A YAML file of the pack, loaded and checked. */
export interface PackFile extends Loaded {
  file: string;
  data: Data;
}

/** What the build has read of a pack, for the checks that span several files. */
export interface ReadPack {
  pack: PackFile;
  locales: Record<string, PackFile>;
  tables: Record<string, PackFile>;
  einfuehrung: Record<string, PackFile>;
  lessons: Record<string, PackFile>;
  exams: Record<string, PackFile>;
  book?: {
    file: PackFile;
    symbols?: PackFile;
    chapters: Record<string, PackFile>;
    /** Each chapter's Markdown by language. */
    markdown: Record<string, Record<string, string>>;
    /** What each chapter's Markdown holds, by language. */
    texts: Record<string, Record<string, ChapterText>>;
    images: Record<string, Uint8Array | string>;
  };
}

export interface BuildResult {
  /** The pack read, when every file could be read: also when there are errors. */
  read?: ReadPack;
  errors: Issue[];
  warnings: Issue[];
}

/** Files a pack folder may hold besides the format's own: they are not built. */
const IGNORED = /^(README|LICEN[CS]E|CHANGELOG)(\.[a-z]+)?$|(^|\/)\./;

const text = (files: PackFiles, path: string): string | undefined => {
  const content = files[path];
  return content === undefined ? undefined : typeof content === 'string' ? content : new TextDecoder().decode(content);
};

/** The ids of the files in `folder` with `extension`, as `lessons/<id>.yaml` names them. */
const idsIn = (files: PackFiles, folder: string, extension = '.yaml') =>
  Object.keys(files)
    .filter((path) => path.startsWith(folder + '/') && path.endsWith(extension) && !path.slice(folder.length + 1).includes('/'))
    .map((path) => path.slice(folder.length + 1, -extension.length));

/**
 * Reads and checks the pack in `files`. `id`, if given, is the id its folder says it has; `others`
 * the link targets of the packs built with it (`linkTargets`), by id. Every problem is listed, as
 * far as the files can be read at all.
 */
export function readPack(files: PackFiles, id?: string, others?: Record<string, string[]>): BuildResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const used = new Set<string>();

  /** Loads `path` and checks it against `schema`; null where it cannot be read. */
  const load = (path: string, schema: SchemaName): PackFile | null => {
    used.add(path);
    const source = text(files, path);
    if (source === undefined) {
      errors.push({ file: path, message: 'the file is missing' });
      return null;
    }
    try {
      const loaded = loadYaml(source, path);
      if (!loaded.data || typeof loaded.data !== 'object' || Array.isArray(loaded.data)) {
        errors.push({ file: path, line: 1, message: 'the file must hold a map of keys' });
        return null;
      }
      errors.push(...schemaIssues(schema, loaded, path));
      return { ...loaded, file: path, data: loaded.data as Data };
    } catch (error) {
      if (error instanceof IssueError) errors.push(error.issue);
      else throw error;
      return null;
    }
  };

  const pack = load('pack.yaml', 'pack');
  if (!pack || errors.length) return { errors, warnings };
  const manifest = pack.data as { id: string; languages: string[]; fallback: string; einfuehrung?: string[]; lessons: string[]; exams?: string[] };
  if (id !== undefined && manifest.id !== id) errors.push({ file: 'pack.yaml', line: pack.lineOf(['id']), message: `the id is "${manifest.id}", but the pack's folder is "${id}"` });
  if (!manifest.languages.includes(manifest.fallback))
    errors.push({ file: 'pack.yaml', line: pack.lineOf(['fallback']), message: `the fallback "${manifest.fallback}" is not one of the languages ${manifest.languages.join(', ')}` });

  const read: ReadPack = { pack, locales: {}, tables: {}, einfuehrung: {}, lessons: {}, exams: {} };
  for (const language of manifest.languages) {
    const locale = load(`locales/${language}.yaml`, 'locale');
    if (locale) read.locales[language] = locale;
  }
  for (const extra of idsIn(files, 'locales').filter((language) => !manifest.languages.includes(language)))
    warnings.push({ file: `locales/${extra}.yaml`, message: `"${extra}" is not one of the pack's languages; the file is not built` });
  for (const table of idsIn(files, 'tables')) {
    const loaded = load(`tables/${table}.yaml`, 'table');
    if (loaded) read.tables[table] = loaded;
  }

  // einfuehrung/, lessons/ and exams/: every file listed in pack.yaml, every id listed has its file.
  for (const [folder, schema] of [['einfuehrung', 'einfuehrung'], ['lessons', 'lesson'], ['exams', 'exam']] as const) {
    const listed = (manifest[folder] ?? []) as string[];
    for (const extra of idsIn(files, folder).filter((file) => !listed.includes(file))) {
      used.add(`${folder}/${extra}.yaml`);
      errors.push({ file: `${folder}/${extra}.yaml`, message: `not listed under ${folder} in pack.yaml` });
    }
    for (const listedId of listed) {
      const path = `${folder}/${listedId}.yaml`;
      if (files[path] === undefined) {
        errors.push({ file: 'pack.yaml', line: pack.lineOf([folder, listed.indexOf(listedId)]), message: `${folder} lists "${listedId}", but there is no ${path}` });
        continue;
      }
      const loaded = load(path, schema);
      if (!loaded) continue;
      read[folder][listedId] = loaded;
      errors.push(...rangeIssues(loaded, path));
      if (loaded.data.id !== listedId) errors.push({ file: path, line: loaded.lineOf(['id']), message: `the id is "${loaded.data.id}", but the file is ${listedId}.yaml` });
    }
  }

  readBook(files, load, read, errors, used);
  if (read.book) for (const chapter of Object.values(read.book.chapters)) checkDiagrams(chapter, errors);

  for (const path of Object.keys(files))
    if (!used.has(path) && !IGNORED.test(path)) warnings.push({ file: path, message: 'not a file of the pack format; it is not built' });

  checkFamilies(read, errors);
  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)]) checkStations(lesson, errors);
  for (const exam of Object.values(read.exams)) checkExam(exam, read, errors);
  if (Object.keys(read.locales).length === manifest.languages.length) {
    const texts = localeIssues(read);
    errors.push(...texts.errors);
    warnings.push(...texts.warnings);
  }
  errors.push(...latexIssues(read));
  const links = linkIssues(read, others);
  errors.push(...links.errors);
  warnings.push(...links.warnings);
  return { read, errors, warnings };
}

/** The book: book.yaml, its chapters, their Markdown per language, symbols.yaml and images. */
function readBook(files: PackFiles, load: (path: string, schema: SchemaName) => PackFile | null, read: ReadPack, errors: Issue[], used: Set<string>) {
  const inBook = Object.keys(files).filter((path) => path.startsWith('book/'));
  if (!inBook.length) return;
  const file = load('book/book.yaml', 'book');
  if (!file) return;
  const chapters = (file.data.chapters ?? []) as string[];
  const book: NonNullable<ReadPack['book']> = { file, chapters: {}, markdown: {}, texts: {}, images: {} };
  read.book = book;
  if (files['book/symbols.yaml'] !== undefined) book.symbols = load('book/symbols.yaml', 'symbols') ?? undefined;
  for (const extra of idsIn(files, 'book').filter((name) => name !== 'book' && name !== 'symbols' && !chapters.includes(name))) {
    used.add(`book/${extra}.yaml`);
    errors.push({ file: `book/${extra}.yaml`, message: 'not listed under chapters in book/book.yaml' });
  }
  const languages = (read.pack.data.languages ?? []) as string[];
  chapters.forEach((chapter, index) => {
    const path = `book/${chapter}.yaml`;
    if (files[path] === undefined) {
      errors.push({ file: 'book/book.yaml', line: file.lineOf(['chapters', index]), message: `chapters lists "${chapter}", but there is no ${path}` });
      return;
    }
    const loaded = load(path, 'chapter');
    if (loaded) {
      book.chapters[chapter] = loaded;
      errors.push(...rangeIssues(loaded, path));
    }
    book.markdown[chapter] = {};
    book.texts[chapter] = {};
    const topics = Object.fromEntries(
      Object.entries((loaded?.data.topics ?? {}) as Record<string, { blocks?: Record<string, unknown> }>).map(([id, topic]) => [id, Object.keys(topic?.blocks ?? {})]),
    );
    for (const language of languages) {
      const markdown = `book/${language}/${chapter}.md`;
      used.add(markdown);
      const source = text(files, markdown);
      if (source === undefined) errors.push({ file: markdown, message: `the chapter "${chapter}" has no text in ${language}` });
      else {
        book.markdown[chapter][language] = source;
        book.texts[chapter][language] = checkChapterMarkdown(source, markdown, topics, errors);
      }
    }
  });
  for (const path of inBook.filter((p) => p.startsWith('book/images/'))) {
    used.add(path);
    book.images[path.slice('book/images/'.length)] = files[path];
  }
}

/** A diagram's boxes each in a cell of their own, ids unique; its arrows between two of its boxes. */
function checkDiagrams(chapter: PackFile, errors: Issue[]) {
  for (const [topic, body] of Object.entries((chapter.data.topics ?? {}) as Record<string, Data | null>))
    for (const [block, fields] of Object.entries((body?.blocks ?? {}) as Record<string, Data>)) {
      const diagram = fields?.diagram as { boxes?: { id: string; at: number[] }[]; arrows?: { from: string; to: string }[] } | undefined;
      if (!diagram?.boxes) continue;
      const at = (...path: (string | number)[]) => chapter.lineOf(['topics', topic, 'blocks', block, 'diagram', ...path]);
      const ids = new Set<string>();
      const cells = new Map<string, string>();
      diagram.boxes.forEach((box, k) => {
        if (ids.has(box.id)) errors.push({ file: chapter.file, line: at('boxes', k, 'id'), message: `two boxes of the diagram ${block} are called ${box.id}` });
        ids.add(box.id);
        const cell = String(box.at);
        const other = cells.get(cell);
        if (other) errors.push({ file: chapter.file, line: at('boxes', k, 'at'), message: `the boxes ${other} and ${box.id} of the diagram ${block} stand in the same cell [${cell}]` });
        else cells.set(cell, box.id);
      });
      (diagram.arrows ?? []).forEach((arrow, k) => {
        for (const end of ['from', 'to'] as const)
          if (!ids.has(arrow[end])) errors.push({ file: chapter.file, line: at('arrows', k, end), message: `an arrow of the diagram ${block} names the box "${arrow[end]}", which it has not` });
      });
    }
}

/** Families are unique, and builds-on and milestones name families the pack has. */
function checkFamilies(read: ReadPack, errors: Issue[]) {
  const families = new Map<string, string>();
  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)]) {
    const family = lesson.data.family as string;
    const other = families.get(family);
    if (other) errors.push({ file: lesson.file, line: lesson.lineOf(['family']), message: `the family ${family} is ${other}'s too` });
    else families.set(family, lesson.file);
  }
  const { pack } = read;
  const named = (family: string, path: (string | number)[]) => {
    if (!families.has(family)) errors.push({ file: 'pack.yaml', line: pack.lineOf(path), message: `no lesson of the pack is of the family ${family}` });
  };
  for (const [family, before] of Object.entries((pack.data['builds-on'] ?? {}) as Record<string, string[]>)) {
    named(family, ['builds-on', family]);
    before.forEach((b, i) => named(b, ['builds-on', family, i]));
  }
  ((pack.data.milestones ?? []) as { families: string[] }[]).forEach((milestone, m) => milestone.families.forEach((f, i) => named(f, ['milestones', m, 'families', i])));
}

/** A template id (`star-{item}`) as a pattern its stations' ids match. */
const idPattern = (id: string) => new RegExp(`^${id.replace(/[{][a-z_]+[}]/g, '[a-z0-9-]+').replace(/#/g, '[0-9]+')}$`);

/** Every `after` and every spotlight names a station of the lesson. */
function checkStations(lesson: PackFile, errors: Issue[]) {
  const stations = stationsOf(lesson.data);
  const patterns = stations.map((s) => idPattern(s.id));
  const exists = (id: string) => id === 'draw' || patterns.some((p) => p.test(id));
  // `after` as a list, or a switch of lists: every id any of its entries names.
  const named = (after: unknown, at: (string | number)[]): [string, (string | number)[]][] =>
    Array.isArray(after)
      ? after.map((id, i) => [String(id), [...at, i]])
      : after && typeof after === 'object'
        ? Object.entries(after).flatMap(([key, entry]) => (key === 'by' ? [] : named(entry, [...at, key])))
        : [];
  for (const station of stations)
    for (const [after, at] of named(station.fields.after, [...station.path, station.kind, 'after']))
      if (!exists(after)) errors.push({ file: lesson.file, line: lesson.lineOf(at), message: `after names "${after}", which is no station of the lesson` });
  const spotlights = ((lesson.data.spotlights as Data | undefined)?.stations ?? {}) as Data;
  for (const id of Object.keys(spotlights))
    if (!exists(id)) errors.push({ file: lesson.file, line: lesson.lineOf(['spotlights', 'stations', id]), message: `a spotlight names "${id}", which is no station of the lesson` });
}

/** The names of a lesson's values, its scenarios' own included. */
function valuesOf(lesson: Data): Set<string> {
  const values = new Set(Object.keys((lesson.values ?? {}) as Data));
  for (const scenario of Object.values(scenariosOf(lesson))) for (const name of Object.keys((scenario?.values ?? {}) as Data)) values.add(name);
  return values;
}

const QUANTITY_UNITS: Record<string, string> = { current: 'A', voltage: 'V', power: 'W', resistance: 'Ω' };

/** The unit of a lesson's value `name`, its scenarios' own included. */
function unitOf(lesson: Data, name: string): string | undefined {
  const own = ((lesson.values ?? {}) as Record<string, Data>)[name]?.unit;
  if (typeof own === 'string') return own;
  for (const scenario of Object.values(scenariosOf(lesson))) {
    const unit = ((scenario?.values ?? {}) as Record<string, Data>)[name]?.unit;
    if (typeof unit === 'string') return unit;
  }
  return undefined;
}

/**
 * The units a value station asks its value in, over the variants it is drawn in: its `of`'s (a
 * value, or a variant field naming one), else its quantity's.
 */
function stationUnits(lesson: Data, fields: Data, variant: unknown): string[] {
  const all = variantsOf(lesson);
  const drawn = typeof variant === 'string' ? [variant] : Array.isArray(variant) ? (variant as string[]) : Object.keys(all);
  const units = new Set<string>();
  for (const v of drawn) {
    const of = typeof fields.of === 'string' ? (typeof all[v]?.[fields.of] === 'string' ? (all[v][fields.of] as string) : fields.of) : undefined;
    const unit = of ? unitOf(lesson, of) : QUANTITY_UNITS[fields.quantity as string];
    if (unit) units.add(unit);
  }
  return [...units];
}

/**
 * An exam's parts: the lesson, its variant and the stations kept exist; `with`, `carry`,
 * `continues` and `same` name earlier parts; a carry's station is a value station whose value
 * has the bound value's unit; an own scenario has the lesson's scenario fields.
 */
function checkExam(exam: PackFile, read: ReadPack, errors: Issue[]) {
  const parts = (exam.data.parts ?? {}) as Record<string, Data>;
  const letters = Object.keys(parts);
  const examValues = Object.keys((exam.data.values ?? {}) as Data);
  const say = (path: (string | number)[], message: string) => errors.push({ file: exam.file, line: exam.lineOf(path), message });
  letters.forEach((letter, index) => {
    const part = parts[letter];
    const at = (...path: (string | number)[]) => ['parts', letter, ...path];
    const earlier = letters.slice(0, index);
    for (const field of ['continues', 'same'] as const)
      if (typeof part[field] === 'string' && !earlier.includes(part[field] as string)) say(at(field), `${field} names "${part[field]}", which is no earlier part`);
    const lessonId = (part.same ? parts[part.same as string]?.lesson : part.lesson) as string | undefined;
    if (!lessonId) return;
    const lesson = read.lessons[lessonId];
    if (!lesson) {
      say(at(part.same ? 'same' : 'lesson'), `no lesson "${lessonId}" in the pack`);
      return;
    }
    const variants = Object.keys(variantsOf(lesson.data));
    const asked = typeof part.variant === 'string' ? [part.variant] : Array.isArray(part.variant) ? (part.variant as string[]) : [];
    for (const variant of asked) if (!variants.includes(variant)) say(at('variant'), `the lesson ${lessonId} has no variant "${variant}"; it has ${variants.join(', ')}`);
    const stations = stationsOf(lesson.data);
    const patterns = stations.map((s) => idPattern(s.id));
    ((part.stations ?? []) as string[]).forEach((id, i) => {
      if (!patterns.some((p) => p.test(id))) say(at('stations', i), `the lesson ${lessonId} has no station "${id}"`);
    });
    // A scenario of the lesson named by id must exist; its values and the part's own may be bound too.
    const named = typeof part.scenario === 'string' && part.scenario !== 'exam' ? scenariosOf(lesson.data)[part.scenario] : undefined;
    if (typeof part.scenario === 'string' && part.scenario !== 'exam' && !named) say(at('scenario'), `the lesson ${lessonId} has no scenario "${part.scenario}"`);
    const ownValues = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) && (x as Data).values && typeof (x as Data).values === 'object' ? Object.keys((x as Data).values as Data) : []);
    const values = new Set([...valuesOf(lesson.data), ...ownValues(named), ...ownValues(part)]);
    const fields = new Set(Object.values(scenariosOf(lesson.data)).flatMap((s) => Object.keys(s ?? {})));
    const bound = (field: 'with' | 'carry') =>
      Object.entries((part[field] ?? {}) as Record<string, string>).forEach(([name, source]) => {
        const scenarioField = /^scenario\.(.+)$/.exec(name)?.[1];
        if (scenarioField ? !fields.has(scenarioField) : !values.has(name)) say(at(field, name), `the lesson ${lessonId} has no ${scenarioField ? 'scenario field' : 'value'} "${scenarioField ?? name}"`);
        const [from, what] = source.split('.');
        if (from === 'exam' && field === 'with') {
          if (!examValues.includes(what)) say(at(field, name), `the exam has no value "${what}"`);
          return;
        }
        if (!earlier.includes(from)) {
          if (field === 'with' && !source.includes('.')) return; // an expression over exam values
          say(at(field, name), `"${from}" is no earlier part`);
          return;
        }
        const before = read.lessons[(parts[from].same ? parts[parts[from].same as string]?.lesson : parts[from].lesson) as string];
        if (!before) return;
        if (field === 'carry') {
          const station = stationsOf(before.data).find((s) => s.id === what);
          if (!station || station.kind !== 'value') say(at(field, name), `part ${from} has no value station "${what}"`);
          else {
            const unit = unitOf(lesson.data, name);
            const theirs = stationUnits(before.data, station.fields, parts[from].variant);
            if (unit && theirs.length && !theirs.every((u) => u === unit)) say(at(field, name), `${name} is in ${unit}, but the station ${what} of part ${from} asks ${theirs.join(' or ')}`);
          }
        } else if (!valuesOf(before.data).has(what)) say(at(field, name), `part ${from} (${before.data.id}) has no value "${what}"`);
      });
    bound('with');
    bound('carry');
    if (part.scenario && typeof part.scenario === 'object' && fields.size) {
      const own = Object.keys(part.scenario as Data);
      const flags = new Set(Object.values(scenariosOf(lesson.data)).flatMap((s) => Object.entries(s ?? {}).filter(([, v]) => typeof v === 'boolean').map(([k]) => k)));
      for (const field of own) if (!fields.has(field)) say(at('scenario', field), `the scenarios of ${lessonId} have no field "${field}"`);
      for (const field of fields) if (!own.includes(field) && !flags.has(field) && field !== 'values' && field !== 'circuit' && field !== 'variants' && field !== 'require' && field !== 'nice')
        say(at('scenario'), `the scenario lacks the field "${field}" the scenarios of ${lessonId} have`);
    }
  });
}

export { FORMAT };

/**
 * A built pack, `pack.json`: the files of the pack as data, checked, in one document. The app
 * fetches it, checks it against the same schemas again and interprets it; it holds no code.
 */
export interface PackJson {
  format: typeof FORMAT;
  /** pack.yaml. */
  pack: Data;
  /** What it uses that an app must know: its station kinds and its book's blocks, sorted. */
  uses: { kinds: string[]; blocks: string[] };
  locales: Record<string, Data>;
  tables: Record<string, Data>;
  einfuehrung: Record<string, Data>;
  lessons: Record<string, Data>;
  exams: Record<string, Data>;
  book?: {
    chapters: string[];
    symbols?: Data;
    /** Each chapter's YAML and its Markdown by language. */
    chapter: Record<string, { topics: Data; markdown: Record<string, string> }>;
    /** Its images by path (`images/circuit.svg`), as data URLs. */
    images: Record<string, string>;
  };
}

const base64 = (bytes: Uint8Array) => {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const bytesOf = (content: string | Uint8Array) => (typeof content === 'string' ? new TextEncoder().encode(content) : content);

/**
 * An image of the book as a data URL, or why it is none: PNG by its signature, SVG by its root
 * element, made safe (./svg.ts); what was taken out of an SVG is in `removed`.
 */
function imageUrl(path: string, content: string | Uint8Array): { url: string; removed: string[] } | Error {
  const bytes = bytesOf(content);
  if (path.endsWith('.png')) {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return png.every((b, i) => bytes[i] === b) ? { url: `data:image/png;base64,${base64(bytes)}`, removed: [] } : new Error('not a PNG image');
  }
  if (path.endsWith('.svg')) {
    const text = new TextDecoder().decode(bytes);
    if (!/<svg[\s>]/.test(text)) return new Error('not an SVG image');
    const { svg, removed } = sanitizeSvg(text);
    return { url: `data:image/svg+xml;base64,${base64(new TextEncoder().encode(svg))}`, removed };
  }
  return new Error('an image is SVG or PNG');
}

export interface PackBuild extends BuildResult {
  /** The built pack: only where there are no errors. */
  pack?: PackJson;
}

/**
 * Builds the pack in `files` (see `readPack`): `pack.json` where nothing fails, with the errors
 * and warnings of design/platform-v2.md § Build checks either way.
 */
export function buildPack(files: PackFiles, id?: string, others?: Record<string, string[]>): PackBuild {
  const result: PackBuild = readPack(files, id, others);
  const { read, errors, warnings } = result;
  if (!read) return result;

  const kinds = new Set<string>();
  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)]) for (const station of stationsOf(lesson.data)) kinds.add(station.kind);
  const blocks = new Set<string>();
  const images: Record<string, string> = {};
  if (read.book) {
    const shown = new Set<string>();
    for (const chapter of Object.values(read.book.chapters))
      for (const [topic, body] of Object.entries((chapter.data.topics ?? {}) as Record<string, Data>))
        for (const [block, fields] of Object.entries((body?.blocks ?? {}) as Record<string, Data>)) {
          const kind = Object.keys(fields ?? {}).find((k) => BLOCK_KINDS.includes(k));
          if (kind) blocks.add(kind);
          const image = kind === 'image' ? ((fields.image as Data).file as string) : undefined;
          if (!image) continue;
          shown.add(image);
          const content = read.book.images[image.slice('images/'.length)];
          const line = chapter.lineOf(['topics', topic, 'blocks', block, 'image', 'file']);
          if (content === undefined) errors.push({ file: chapter.file, line, message: `the image book/${image} is missing` });
          else {
            const made = imageUrl(image, content);
            if (made instanceof Error) errors.push({ file: `book/${image}`, message: made.message });
            else {
              images[image] = made.url;
              if (made.removed.length) warnings.push({ file: `book/${image}`, message: `removed from the image, as the app shows none of it: ${made.removed.join(', ')}` });
            }
          }
        }
    for (const text of Object.values(read.book.texts)) for (const language of Object.values(text)) language.inline.forEach((kind) => blocks.add(kind));
    for (const image of Object.keys(read.book.images)) if (!shown.has(`images/${image}`)) warnings.push({ file: `book/images/${image}`, message: 'no image block shows it' });
  }
  if (errors.length) return result;

  const data = (files: Record<string, PackFile>) => Object.fromEntries(Object.entries(files).map(([key, file]) => [key, file.data]));
  result.pack = {
    format: FORMAT,
    pack: read.pack.data,
    uses: { kinds: [...kinds].sort(), blocks: [...blocks].sort() },
    locales: data(read.locales),
    tables: data(read.tables),
    einfuehrung: data(read.einfuehrung),
    lessons: data(read.lessons),
    exams: data(read.exams),
    ...(read.book
      ? {
          book: {
            chapters: (read.book.file.data.chapters ?? []) as string[],
            ...(read.book.symbols ? { symbols: read.book.symbols.data } : {}),
            chapter: Object.fromEntries(
              Object.entries(read.book.chapters).map(([id, file]) => [id, { topics: (file.data.topics ?? {}) as Data, markdown: read.book!.markdown[id] ?? {} }]),
            ),
            images,
          },
        }
      : {}),
  };
  return result;
}
