import type { PackFile, ReadPack } from './build';
import type { Issue } from './issues';
import { scenariosOf, stationsOf, variantsOf, wordValues, type Data } from './lesson';
import type { DataPath } from './yaml';

/**
 * The locale checks of the pack build (spec/pack.md § The fallback, spec/texts.md): every key a
 * file names exists in the fallback language (else an error), missing texts of the other
 * languages listed per language, `{name}` in keys and placeholders in texts naming something,
 * grammar forms a text uses, and texts used by nothing.
 */

/** The fields of a lesson, an Einführung or an exam that hold a text key. */
const KEY_FIELDS = new Set(['text', 'label', 'caption', 'draw-note', 'title', 'task', 'why', 'question', 'solution', 'placeholder', 'intro', 'welcome', 'learn']);
/** The fields of a chapter's YAML that hold a key (`name` only in a symbol table's row). */
const BOOK_KEY_FIELDS = new Set(['label', 'question', 'head', 'alt', 'text']);
/** Fields whose contents are Quantus's own data, holding no keys. */
const OPAQUE = new Set(['elements', 'bind', 'objects']);

const isMap = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);
const getIn = (root: unknown, key: string): unknown => key.split('.').reduce<unknown>((node, step) => (isMap(node) ? node[step] : undefined), root);

/** A key a file names, resolved to its place in the locales. */
interface Use {
  key: string;
  file: string;
  line?: number;
  /** The languages it must be in, the first its fallback. */
  languages: string[];
}

interface Context {
  read: ReadPack;
  errors: Issue[];
  uses: Use[];
  /** Keys used without being named (defaults, the scenarios' texts): neither required nor extra. */
  covered: Set<string>;
}

/** The languages a lesson or exam is checked in: its own, its fallback first. */
function languagesOf(file: PackFile, read: ReadPack): string[] {
  const pack = read.pack.data as { languages: string[]; fallback: string };
  const own = Array.isArray(file.data.languages) ? (file.data.languages as string[]) : pack.languages;
  const fallback = own.includes(pack.fallback) ? pack.fallback : own[0];
  return [fallback, ...own.filter((l) => l !== fallback)];
}

/**
 * `key` with every `{name}` written out by the words `name` can hold; null where it holds
 * `{item}` or `{index}`, whose words the build does not know; an Error naming a `{name}` that is no
 * word value.
 */
export function expandKey(key: string, words: Map<string, Set<string>>): string[] | null | Error {
  const names = [...key.matchAll(/[{]([a-z_][a-z0-9_.]*)[}]/g)].map((m) => m[1]);
  if (!names.length) return [key];
  if (names.some((n) => n === 'item' || n === 'index' || n.startsWith('item.'))) return null;
  const unknown = names.find((n) => !words.has(n));
  if (unknown) return new Error(`{${unknown}} in the key ${key} is no word value: a variant, a scenario, a variant's word or a picked word`);
  let keys = [key];
  for (const name of new Set(names)) keys = keys.flatMap((k) => [...words.get(name)!].map((w) => k.split(`{${name}}`).join(w)));
  return keys;
}

/** Collects the keys a lesson-like file names in its key fields, `ns` its namespace. */
function collectKeys(
  ctx: Context,
  file: PackFile,
  ns: string,
  languages: string[],
  words: Map<string, Set<string>>,
  scenarios: string[],
  fields = KEY_FIELDS,
): string[] {
  const scenarioTexts: string[] = [];
  const use = (key: string, path: DataPath) => {
    const line = file.lineOf(path);
    if (key === 'item' || key.startsWith('app.')) return;
    const expanded = expandKey(key, words);
    if (expanded instanceof Error) {
      ctx.errors.push({ file: file.file, line, message: expanded.message });
      return;
    }
    for (const k of expanded ?? []) {
      if (k.startsWith('common.')) ctx.uses.push({ key: k, file: file.file, line, languages });
      else if (k.startsWith('scenario.') && scenarios.length) {
        scenarioTexts.push(k.slice('scenario.'.length));
        for (const s of scenarios) ctx.uses.push({ key: `${ns}.scenario.${s}.${k.slice('scenario.'.length)}`, file: file.file, line, languages });
      } else ctx.uses.push({ key: `${ns}.${k}`, file: file.file, line, languages });
    }
  };
  const visit = (node: unknown, path: DataPath) => {
    if (Array.isArray(node)) node.forEach((item, i) => visit(item, [...path, i]));
    if (!isMap(node)) return;
    for (const [field, value] of Object.entries(node)) {
      const at = [...path, field];
      if (OPAQUE.has(field)) continue;
      // A line's core frames are labelled by keys.
      if (field === 'line' && isMap(value)) for (const end of ['out', 'back']) if (typeof value[end] === 'string') use(value[end] as string, [...at, end]);
      if (field === 'hints' && Array.isArray(value)) {
        // `formula`, alone or as `{ text: formula, card }`, is the station's formula, no key.
        value.forEach((hint, i) => (typeof hint === 'string' ? hint !== 'formula' && use(hint, [...at, i]) : !(isMap(hint) && hint.text === 'formula') && visit(hint, [...at, i])));
      } else if ((fields.has(field) || (field === 'name' && fields === BOOK_KEY_FIELDS && 'symbol' in node)) && typeof value === 'string') use(value, at);
      else if (fields.has(field) && isMap(value) && fields === KEY_FIELDS)
        // A switch of keys.
        for (const [word, key] of Object.entries(value)) {
          if (word !== 'by' && typeof key === 'string') use(key, [...at, word]);
        }
      else visit(value, at);
    }
  };
  visit(file.data, []);
  return scenarioTexts;
}

/** The names a text's placeholders may read in a lesson: values, variant and scenario fields. */
function namesOf(lesson: Data): Set<string> {
  const names = new Set<string>(['variant', 'scenario', 'item', 'index']);
  for (const name of Object.keys(isMap(lesson.values) ? lesson.values : {})) names.add(name);
  for (const variant of Object.values(variantsOf(lesson))) for (const field of Object.keys(variant ?? {})) names.add(field);
  for (const scenario of Object.values(scenariosOf(lesson)))
    for (const [field, value] of Object.entries(scenario ?? {})) {
      names.add(field);
      if (field === 'values' && isMap(value)) for (const name of Object.keys(value)) names.add(name);
    }
  return names;
}

/** The placeholders of a text, outside its math: `{device.acc|capital}` gives device and acc. */
export function placeholdersOf(text: string): { name: string; form?: string }[] {
  const plain = text.replace(/\$[^$]*\$/g, '').replace(/[{][{]/g, '');
  return [...plain.matchAll(/[{]([a-z_][a-z0-9_-]*)((?:\.[a-z0-9_-]+)*)(?:[|][^}]*)?[}]/g)].map((m) => ({ name: m[1], form: m[2] ? m[2].slice(1) : undefined }));
}

/** Every text (string) under `node`, with its key. */
function textsUnder(node: unknown, key: string, out: [string, string][] = []): [string, string][] {
  if (typeof node === 'string') out.push([key, node]);
  else if (Array.isArray(node)) node.forEach((item) => textsUnder(item, key, out));
  else if (isMap(node)) for (const [k, v] of Object.entries(node)) textsUnder(v, `${key}.${k}`, out);
  return out;
}

/**
 * The placeholders of a lesson's or exam's texts (all but its scenarios' own): each names a value,
 * a field, or a text of every scenario (`{setting}`), which must then exist; a grammar form a
 * text asks of a scenario's name must be one of its forms, or the name a plain string.
 */
function checkPlaceholders(ctx: Context, missing: Map<string, Set<string>>, file: PackFile, ns: string, names: Set<string>, scenarioNs: string[], languages: string[], skip: string[] = []) {
  const locales = ctx.read.locales;
  const [fallback] = languages;
  const reported = new Set<string>();
  for (const language of languages) {
    const texts = textsUnder(getIn(locales[language]?.data, ns), ns).filter(([key]) => !key.startsWith(`${ns}.scenario.`) && !skip.some((k) => key === k || key.startsWith(`${k}.`)));
    for (const [key, text] of texts)
      for (const { name, form } of placeholdersOf(text)) {
        if (names.has(name)) continue;
        const inScenarios = scenarioNs.map((s) => [s, getIn(locales[language]?.data, `${s}.${name}`)] as const);
        if (!scenarioNs.length || inScenarios.every(([s]) => getIn(locales[fallback]?.data, `${s}.${name}`) === undefined)) {
          const said = `${key}:${name}`;
          if (!reported.has(said)) ctx.errors.push({ file: `locales/${language}.yaml`, message: `{${name}} in ${key} names no value, field or text of ${file.data.id}` });
          reported.add(said);
          continue;
        }
        for (const [s, value] of inScenarios) {
          const wanted = form && form !== 'gender' && isMap(value) ? `${s}.${name}.${form}` : `${s}.${name}`;
          const found = form && form !== 'gender' && isMap(value) ? value[form] !== undefined : value !== undefined;
          if (found) continue;
          if (language === fallback) {
            if (!reported.has(wanted)) ctx.errors.push({ file: `locales/${language}.yaml`, message: `${key} uses {${name}${form ? '.' + form : ''}}, but ${wanted} is missing in ${language}, the fallback` });
            reported.add(wanted);
          } else missing.get(language)?.add(wanted);
        }
      }
  }
}

/** The leaf keys of a locale: its texts, a map of grammar forms counting as one. */
function leaves(node: unknown, key: string, out: string[] = []): string[] {
  if (!isMap(node) || Object.keys(node).some((k) => /^(nom|acc|dat|gen|gender)$/.test(k))) out.push(key);
  else for (const [k, v] of Object.entries(node)) leaves(v, key ? `${key}.${k}` : k, out);
  return out;
}

export function localeIssues(read: ReadPack): { errors: Issue[]; warnings: Issue[] } {
  const ctx: Context = { read, errors: [], uses: [], covered: new Set() };
  const pack = read.pack.data as { id: string; languages: string[]; fallback: string; milestones?: { id: string }[] };
  const packLanguages = [pack.fallback, ...pack.languages.filter((l) => l !== pack.fallback)];
  const reserved = new Set(['pack', 'common', 'table', 'book', 'app']);
  const require = (key: string, file: PackFile, path: DataPath, languages = packLanguages) => ctx.uses.push({ key, file: file.file, line: file.lineOf(path), languages });
  const placeholders: Parameters<typeof checkPlaceholders>[] = [];
  const missing = new Map(pack.languages.map((l) => [l, new Set<string>()]));

  // pack.yaml: the subject's title and intro, its milestones' texts; levels are optional.
  require('pack.title', read.pack, ['id']);
  require('pack.intro', read.pack, ['id']);
  (pack.milestones ?? []).forEach((m, i) => ['title', 'how'].forEach((t) => require(`pack.milestones.${m.id}.${t}`, read.pack, ['milestones', i])));
  ctx.covered.add('pack');

  for (const [id, table] of Object.entries(read.tables)) {
    // A catalogue (its rows rated by `value` in a unit) is labelled by its ratings: its names are optional.
    const rows = Object.values((table.data.rows ?? {}) as Data) as Data[];
    const catalogue = ((table.data.units ?? {}) as Data).value !== undefined && rows.every((r) => typeof r?.value === 'number');
    if (!catalogue) for (const row of Object.keys((table.data.rows ?? {}) as Data)) require(`table.${id}.${row}`, table, ['rows', row]);
    ctx.covered.add(`table.${id}`);
  }

  /** A lesson's labels of scenario texts (`scenario.source`), which an exam's own scenarios need too. */
  const scenarioLabels = new Map<string, string[]>();
  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)]) {
    const ns = lesson.data.id as string;
    if (reserved.has(ns)) ctx.errors.push({ file: lesson.file, line: lesson.lineOf(['id']), message: `"${ns}" is a namespace of the locales, not a lesson id` });
    const languages = languagesOf(lesson, read);
    const words = wordValues(lesson.data);
    const scenarios = Object.keys(scenariosOf(lesson.data));
    scenarioLabels.set(ns, collectKeys(ctx, lesson, ns, languages, words, scenarios));
    require(`${ns}.title`, lesson, ['id'], languages);
    require(`${ns}.summary`, lesson, ['id'], languages);
    const variants = Object.keys(variantsOf(lesson.data));
    if (lesson.data.variants) variants.forEach((v) => require(`${ns}.variants.${v}`, lesson, ['variants', v], languages));
    if (lesson.data.text === undefined)
      for (const variant of variants)
        ctx.uses.push({ key: read.locales[languages[0]] && getIn(read.locales[languages[0]].data, `${ns}.text.${variant}`) !== undefined ? `${ns}.text.${variant}` : `${ns}.text`, file: lesson.file, line: 1, languages });
    for (const key of ['text', 'variants', 'scenario']) ctx.covered.add(`${ns}.${key}`);
    for (const station of stationsOf(lesson.data)) {
      if (/[{#]/.test(station.id)) continue;
      for (const field of ['title', 'question', 'solution', 'caption', 'placeholder', 'why', 'option', 'step']) ctx.covered.add(`${ns}.${station.id}.${field}`);
      const at = [...station.path, station.kind];
      ((station.fields.options ?? []) as Data[]).forEach((option, i) => {
        if (isMap(option) && typeof option.id === 'string' && option.text === undefined) require(`${ns}.${station.id}.option.${option.id}`, lesson, [...at, 'options', i], languages);
      });
      ((station.fields.steps ?? []) as unknown[]).forEach((step, i) => {
        if (typeof step === 'string') require(`${ns}.${station.id}.step.${step}`, lesson, [...at, 'steps', i], languages);
      });
    }
    placeholders.push([ctx, missing, lesson, ns, namesOf(lesson.data), scenarios.map((s) => `${ns}.scenario.${s}`), languages]);
  }

  for (const exam of Object.values(read.exams)) {
    const ns = exam.data.id as string;
    const languages = languagesOf(exam, read);
    const examScenarios = Object.keys((exam.data.scenarios ?? {}) as Data);
    // A part's own circuit is read as its lesson's: collected below, not as the exam's keys.
    const withoutCircuits = { ...exam, data: { ...exam.data, parts: Object.fromEntries(Object.entries((exam.data.parts ?? {}) as Record<string, Data>).map(([l, p]) => [l, isMap(p) ? { ...p, circuit: undefined } : p])) } };
    collectKeys(ctx, withoutCircuits, ns, languages, new Map([['scenario', new Set(examScenarios)]]), []);
    require(`${ns}.title`, exam, ['id'], languages);
    require(`${ns}.story`, exam, ['id'], languages);
    const parts = (exam.data.parts ?? {}) as Record<string, Data>;
    const names = new Set<string>(Object.keys((exam.data.values ?? {}) as Data));
    const scenarioNs: string[] = [];
    const ownTexts: string[] = [];
    for (const [letter, part] of Object.entries(parts)) {
      require(`${ns}.task.${letter}`, exam, ['parts', letter], languages);
      const lessonId = (part.same ? parts[part.same as string]?.lesson : part.lesson) as string;
      const lesson = read.lessons[lessonId];
      if (lesson) namesOf(lesson.data).forEach((n) => names.add(n));
      // The texts of a part's own scenario, or of the exam's: those the lesson's labels read.
      const own = isMap(part.scenario) ? [`scenario.${letter}`] : part.scenario === 'exam' ? examScenarios.map((s) => `scenario.${s}`) : [];
      scenarioNs.push(...own.map((s) => `${ns}.${s}`));
      for (const s of own) for (const label of scenarioLabels.get(lessonId) ?? []) require(`${ns}.${s}.${label}`, exam, ['parts', letter], languages);
      // A scenario of the lesson by id: its texts the lesson's, which the part's text reads alone.
      const named = typeof part.scenario === 'string' && part.scenario !== 'exam' ? `${lessonId}.scenario.${part.scenario}` : undefined;
      if (named && typeof part.text === 'string' && lesson) {
        ownTexts.push(`${ns}.${part.text}`);
        placeholders.push([ctx, missing, exam, `${ns}.${part.text}`, new Set([...Object.keys((exam.data.values ?? {}) as Data), ...namesOf(lesson.data), ...Object.keys(isMap(part.values) ? part.values : {})]), [named], languages]);
      }
      // The labels of its own circuit: the lesson's keys, `scenario.…` the scenario's it draws.
      const texts = named ?? (own.length === 1 ? `${ns}.${own[0]}` : undefined);
      const labels = (node: unknown, path: DataPath): void => {
        if (Array.isArray(node)) node.forEach((item, i) => labels(item, [...path, i]));
        else if (isMap(node))
          for (const [field, value] of Object.entries(node)) {
            if (field === 'label' && typeof value === 'string') {
              const key = value.startsWith('common.') || value.startsWith('app.') ? value : value.startsWith('scenario.') && texts ? `${texts}.${value.slice('scenario.'.length)}` : `${lessonId}.${value}`;
              if (!key.startsWith('app.')) ctx.uses.push({ key, file: exam.file, line: exam.lineOf([...path, field]), languages });
            } else labels(value, [...path, field]);
          }
      };
      if (isMap(part.circuit)) labels(part.circuit, ['parts', letter, 'circuit']);
    }
    for (const key of ['task', 'scenario']) ctx.covered.add(`${ns}.${key}`);
    placeholders.push([ctx, missing, exam, ns, names, scenarioNs, languages, ownTexts]);
  }

  if (read.book) {
    const languages = packLanguages;
    for (const symbol of Object.keys((read.book.symbols?.data ?? {}) as Data)) require(`book.symbols.${symbol}`, read.book.symbols!, [symbol], languages);
    for (const [chapter, file] of Object.entries(read.book.chapters)) {
      collectKeys(ctx, file, `book.${chapter}`, languages, new Map(), [], BOOK_KEY_FIELDS);
      for (const [topic, body] of Object.entries((file.data.topics ?? {}) as Record<string, Data>))
        for (const [block, fields] of Object.entries((body?.blocks ?? {}) as Record<string, Data>))
          ((fields?.options ?? []) as Data[]).forEach((option, i) => {
            if (isMap(option) && typeof option.id === 'string') require(`book.${chapter}.${block}.option.${option.id}`, file, ['topics', topic, 'blocks', block, 'options', i], languages);
          });
    }
  }

  for (const args of placeholders) checkPlaceholders(...args);

  // Every key used: in the fallback, else an error; in the other languages, else listed.
  const reported = new Set<string>();
  for (const use of ctx.uses) {
    const [fallback, ...others] = use.languages;
    if (getIn(read.locales[fallback]?.data, use.key) === undefined) {
      const said = `${use.file}:${use.line}:${use.key}`;
      if (!reported.has(said))
        ctx.errors.push({ file: use.file, line: use.line, message: `the text ${use.key} is missing in ${fallback}, the fallback${others.length ? '' : ' language'}` });
      reported.add(said);
    } else if (!leaves(getIn(read.locales[fallback]?.data, use.key), '').includes('')) {
      // A key naming a group of texts (`question: { powers, total }`) would show its first.
      ctx.errors.push({ file: use.file, line: use.line, message: `the key ${use.key} names a group of texts, not one: ${Object.keys(getIn(read.locales[fallback]?.data, use.key) as Data).join(', ')}` });
    }
    for (const language of others) if (getIn(read.locales[language]?.data, use.key) === undefined) missing.get(language)?.add(use.key);
  }

  const warnings: Issue[] = [];
  for (const [language, keys] of missing)
    if (keys.size) warnings.push({ file: `locales/${language}.yaml`, message: `${keys.size} text${keys.size === 1 ? '' : 's'} missing, shown in ${pack.fallback}: ${[...keys].sort().join(', ')}` });

  // Texts used by nothing: a key not named, not under one named and not covered.
  const named = new Set(ctx.uses.map((u) => u.key));
  const isUsed = (key: string) => {
    const steps = key.split('.');
    return steps.some((_, i) => {
      const prefix = steps.slice(0, i + 1).join('.');
      return named.has(prefix) || ctx.covered.has(prefix);
    });
  };
  for (const locale of Object.values(read.locales)) {
    const unused = leaves(locale.data, '').filter((key) => !isUsed(key));
    if (unused.length) warnings.push({ file: locale.file, message: `${unused.length} text${unused.length === 1 ? '' : 's'} used by nothing: ${unused.sort().join(', ')}` });
  }
  return { errors: ctx.errors, warnings };
}
