import type { PackFile, ReadPack } from './build';
import type { Issue } from './issues';
import type { DataPath } from './yaml';

/**
 * The links of a pack resolved (spec/book.md § Build checks): every `cards`, `card`, `needs` and
 * `[[topic]]` leads to a topic of the book, an alias of one, or a section `topic#id` written in
 * every language; ids and aliases are unique. A link into another pack (`electrical:ohm`) is
 * checked when that pack is built with this one; `app:` links wait for the app's own book.
 */

export interface Topic {
  id: string;
  chapter: string;
  aliases: string[];
  /** Its sections, by language. */
  sections: Record<string, string[]>;
}

/** The topics of a pack's book, by id and by alias; an issue for an id or alias given twice. */
export function topicsOf(read: ReadPack, issues: Issue[] = []): Map<string, Topic> {
  const topics = new Map<string, Topic>();
  if (!read.book) return topics;
  const owner = new Map<string, string>();
  for (const [chapter, file] of Object.entries(read.book.chapters))
    for (const [id, body] of Object.entries((file.data.topics ?? {}) as Record<string, { aliases?: string[] }>)) {
      const sections = Object.fromEntries(Object.entries(read.book.texts[chapter] ?? {}).map(([language, text]) => [language, text.topics.find((t) => t.id === id)?.sections ?? []]));
      const topic: Topic = { id, chapter, aliases: body?.aliases ?? [], sections };
      for (const [name, path] of [[id, ['topics', id]], ...topic.aliases.map((a, i) => [a, ['topics', id, 'aliases', i]])] as [string, DataPath][]) {
        const other = owner.get(name);
        if (other) issues.push({ file: file.file, line: file.lineOf(path), message: `the topic id ${name} is ${other}'s already` });
        else {
          owner.set(name, `${chapter}/${id}`);
          topics.set(name, topic);
        }
      }
    }
  return topics;
}

/** The links another pack may make into this one: its topics, aliases and `topic#section`s. */
export function linkTargets(read: ReadPack): string[] {
  const topics = topicsOf(read);
  return [...topics.entries()].flatMap(([name, topic]) => [name, ...new Set(Object.values(topic.sections).flat())].map((s, i) => (i ? `${name}#${s}` : s)));
}

/** Every topic a lesson-like file links (`cards`, `card`, `needs`), with where. */
function linksIn(file: PackFile): { target: string; path: DataPath }[] {
  const found: { target: string; path: DataPath }[] = [];
  const visit = (node: unknown, path: DataPath) => {
    if (Array.isArray(node)) node.forEach((item, i) => visit(item, [...path, i]));
    else if (node && typeof node === 'object')
      for (const [field, value] of Object.entries(node)) {
        if (field === 'elements' || field === 'objects') continue;
        if ((field === 'cards' || field === 'needs') && Array.isArray(value)) value.forEach((t, i) => typeof t === 'string' && found.push({ target: t, path: [...path, field, i] }));
        else if (field === 'card' && typeof value === 'string') found.push({ target: value, path: [...path, field] });
        else visit(value, [...path, field]);
      }
  };
  visit(file.data, []);
  return found;
}

/**
 * Every link of the pack resolved. `others` holds the link targets of the packs built with this
 * one, by their id; a link into a pack not among them is a warning, as it cannot be checked.
 */
export function linkIssues(read: ReadPack, others?: Record<string, string[]>): { errors: Issue[]; warnings: Issue[] } {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const topics = topicsOf(read, errors);
  const own = read.pack.data.id as string;
  const languages = read.pack.data.languages as string[];
  const resolve = (target: string, file: string, line: number | undefined) => {
    const [, pack, topic, section] = /^(?:([a-z][a-z0-9-]*):)?([a-z][a-z0-9-]*)(?:#([a-z][a-z0-9-]*))?$/.exec(target) ?? [];
    if (!topic) return errors.push({ file, line, message: `"${target}" is no topic link: topic, topic#section or pack:topic` });
    if (pack === 'app') return;
    if (pack && pack !== own) {
      const theirs = others?.[pack];
      if (!theirs) warnings.push({ file, line, message: `${target}: the pack ${pack} is not built with this one, so the link is not checked` });
      else if (!theirs.includes(section ? `${topic}#${section}` : topic)) errors.push({ file, line, message: `${target}: the pack ${pack} has no ${section ? `section ${topic}#${section}` : `topic ${topic}`}` });
      return;
    }
    const found = topics.get(topic);
    if (!found) return errors.push({ file, line, message: `${target}: no topic ${topic} in the book${read.book ? '' : ' (the pack has no book/)'}` });
    if (section)
      for (const language of languages)
        if (!(found.sections[language] ?? []).includes(section))
          errors.push({ file, line, message: `${target}: the topic ${found.id} has no section {#${section}} in book/${language}/${found.chapter}.md` });
  };

  for (const lesson of [...Object.values(read.einfuehrung), ...Object.values(read.lessons)]) {
    const links = linksIn(lesson);
    for (const { target, path } of links) resolve(target, lesson.file, lesson.lineOf(path));
    if (!links.length && read.lessons[lesson.data.id as string] === lesson) warnings.push({ file: lesson.file, message: 'the lesson links no topic of the Formelsammlung' });
  }
  for (const exam of Object.values(read.exams)) for (const { target, path } of linksIn(exam)) resolve(target, exam.file, exam.lineOf(path));
  if (read.book) {
    for (const chapter of Object.values(read.book.chapters)) for (const { target, path } of linksIn(chapter)) resolve(target, chapter.file, chapter.lineOf(path));
    for (const [chapter, texts] of Object.entries(read.book.texts))
      for (const [language, text] of Object.entries(texts)) for (const { target, line } of text.links) resolve(target, `book/${language}/${chapter}.md`, line);
  }
  return { errors, warnings };
}
