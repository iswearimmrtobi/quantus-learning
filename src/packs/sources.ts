import type { Subject } from '@sdk/subject';
import { buildPack, formatIssue, type PackFiles } from '../format/build';
import { DRAWING } from '../interpreter/draw';
import { checkPack, subjectOf } from '../interpreter/pack';
import type { PackProblem, Packs } from './loader';
import { mergePorted } from './mixed';

/**
 * The packs of content/ from their sources, for the dev server (`npm run dev`): no build step, and
 * an edit to a lesson reloads like any module. A TypeScript pack is its `subject.ts`; a pack of the
 * format 2 (a `pack.yaml`, no `subject.ts`) is built here from its files as `npm run packs` builds
 * it, then loaded as the site loads its `pack.json`. A pack being ported has both, and is the
 * TypeScript one with what its YAML already has in its place (`mergePorted`). The built site never
 * includes this (see `store.ts`).
 */
export async function sourcePacks(): Promise<Packs> {
  const modules = import.meta.glob<{ default: Subject }>('../../content/*/subject.ts');
  const subjects = await Promise.all(Object.values(modules).map(async (load) => (await load()).default));
  const problems: PackProblem[] = [];
  for (const [id, files] of Object.entries(await yamlSources())) {
    const typescript = subjects.findIndex((s) => s.id === id);
    const built = buildPack(files, id);
    if (!built.pack) {
      problems.push({ kind: 'import', url: `content/${id}/`, detail: built.errors.map(formatIssue).join('; ') });
      continue;
    }
    for (const warning of built.warnings) console.warn(`content/${id}: ${formatIssue(warning)}`);
    try {
      const subject = subjectOf(checkPack(JSON.parse(JSON.stringify(built.pack))), DRAWING);
      if (typescript < 0) subjects.push(subject);
      else subjects[typescript] = mergePorted(subjects[typescript], subject);
    } catch (error) {
      problems.push({ kind: 'import', url: `content/${id}/`, detail: error instanceof Error ? error.message : String(error) });
    }
  }
  return { subjects: subjects.sort((a, b) => a.id.localeCompare(b.id)), problems, overrides: [] };
}

/** The files of each pack of the format 2 in content/, by its folder. */
async function yamlSources(): Promise<Record<string, PackFiles>> {
  const texts = import.meta.glob<string>(['../../content/*/**/*.yaml', '../../content/*/**/*.md', '../../content/*/**/*.svg'], { query: '?raw', import: 'default' });
  const images = import.meta.glob<string>('../../content/*/**/*.png', { query: '?url', import: 'default' });
  const packs: Record<string, PackFiles> = {};
  const place = (path: string, content: string | Uint8Array) => {
    const [, id, file] = /^\.\.\/\.\.\/content\/([^/]+)\/(.+)$/.exec(path)!;
    (packs[id] ??= {})[file] = content;
  };
  await Promise.all([
    ...Object.entries(texts).map(async ([path, load]) => place(path, await load())),
    ...Object.entries(images).map(async ([path, load]) => place(path, new Uint8Array(await (await fetch(await load())).arrayBuffer()))),
  ]);
  return Object.fromEntries(Object.entries(packs).filter(([, files]) => 'pack.yaml' in files));
}
