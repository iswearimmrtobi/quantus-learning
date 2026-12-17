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
  return files;
}

/** `files` with `path`'s text changed by `change`. */
export const edit = (files: PackFiles, path: string, change: (text: string) => string): PackFiles => ({ ...files, [path]: change(String(files[path])) });
