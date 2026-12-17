import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { PackFiles } from './build';

/** For the tests: a pack folder's files, as the build gets them. */
export function filesOf(dir: string): PackFiles {
  const walk = (at: string): string[] => readdirSync(at).flatMap((name) => (statSync(join(at, name)).isDirectory() ? walk(join(at, name)) : [join(at, name)]));
  return Object.fromEntries(walk(dir).map((path) => [relative(dir, path), readFileSync(path, 'utf8')]));
}

/**
 * The electrical example of the spec (spec/examples/electrical) as a whole pack: an excerpt has
 * lessons the Wohnmobil and builds-on name and the book links but lacks, so here its pack.yaml
 * lists only what is there, the Wohnmobil is left out, and the topics its lessons link exist.
 */
export function examplePack(): PackFiles {
  const files = filesOf('spec/examples/electrical');
  delete files['exams/motorhome.yaml'];
  for (const language of ['de', 'en']) files[`locales/${language}.yaml`] = String(files[`locales/${language}.yaml`]).replace(/\nmotorhome:\n[^]*?\n(?=book:\n)/, '\n');
  files['pack.yaml'] = `id: electrical
format: 2
version: 2.0.0
licence: CC-BY-4.0
languages: [de, en]
fallback: de
world: schematic
einfuehrung: [intro-marking]
lessons: [ohm]
builds-on:
  B1: [T3]
milestones:
  - { id: basics, sign: Ω, families: [B1] }
`;
  // The topics the example's lessons link besides those of its chapter, in a chapter before it.
  files['book/book.yaml'] = 'chapters: [basics, basic-circuit]\n';
  files['book/basics.yaml'] = 'topics:\n  quantities: {}\n  units: {}\n  arrows: {}\n  junction: { aliases: [node] }\n  loop: {}\n';
  const basics = (title: string, names: string[]) =>
    `# ${title}\n\n${['quantities', 'units', 'arrows', 'junction', 'loop'].map((id, i) => `## ${names[i]} {#${id}}\n\n…\n`).join('\n')}`;
  files['book/de/basics.md'] = basics('Grundlagen', ['Größen', 'Einheiten', 'Zählpfeile', 'Knoten', 'Masche']);
  files['book/en/basics.md'] = basics('Basics', ['Quantities', 'Units', 'Reference arrows', 'Junction', 'Loop']);
  return files;
}

/** `files` with `path`'s text changed by `change`. */
export const edit = (files: PackFiles, path: string, change: (text: string) => string): PackFiles => ({ ...files, [path]: change(String(files[path])) });
