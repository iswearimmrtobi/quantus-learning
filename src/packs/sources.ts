import type { Subject } from '@sdk/subject';
import type { Packs } from './loader';

/**
 * The packs of content/ from their sources, for the dev server (`npm run dev`): no build, and an
 * edit to a lesson reloads like any module. The built site never includes this (see `store.ts`).
 */
export async function sourcePacks(): Promise<Packs> {
  const modules = import.meta.glob<{ default: Subject }>('../../content/*/subject.ts');
  const subjects = await Promise.all(Object.values(modules).map(async (load) => (await load()).default));
  return { subjects: subjects.sort((a, b) => a.id.localeCompare(b.id)), problems: [], overrides: [] };
}
