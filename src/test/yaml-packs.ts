/// <reference types="node" />
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Subject } from '@sdk/subject';
import { buildPack, formatIssue, linkTargets, readPack, type PackFiles } from '../format/build';
import { DRAWING } from '../interpreter/draw';
import type { Drawing } from '../interpreter/lesson';
import { checkPack, subjectOf } from '../interpreter/pack';
import { loadEngineNow } from './engine';

/**
 * The packs of the format 2 in content/ for the tests: each folder with a `pack.yaml`, those
 * being ported (beside a `subject.ts`, src/packs/mixed.ts) with what they already have, built from
 * its files as `npm run packs` builds it and loaded as the app loads its `pack.json`, its lessons
 * drawn by the interpreter.
 */
export const CONTENT = join(dirname(fileURLToPath(import.meta.url)), '../../content');

/** The ids of the packs of the format 2 in `content`. */
export const yamlPacksIn = (content = CONTENT): string[] =>
  readdirSync(content, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(content, entry.name, 'pack.yaml')))
    .map((entry) => entry.name)
    .sort();

/** The files of the pack folder `dir`, by their path in the pack: images as bytes, the rest as text. */
export function packFilesIn(dir: string): PackFiles {
  const files: PackFiles = {};
  const walk = (at: string, prefix: string) => {
    for (const name of readdirSync(at)) {
      if (name.startsWith('.')) continue;
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path, `${prefix}${name}/`);
      else files[`${prefix}${name}`] = /\.(png|jpe?g|webp)$/i.test(name) ? new Uint8Array(readFileSync(path)) : readFileSync(path, 'utf8');
    }
  };
  walk(dir, '');
  return files;
}

/** The files of a pack without those of a pack being ported that are TypeScript's, as `npm run packs` leaves them out. */
const portedFiles = (files: PackFiles): PackFiles =>
  'subject.ts' in files ? Object.fromEntries(Object.entries(files).filter(([path]) => !path.endsWith('.ts') && path !== 'fingerprints.json')) : files;

/**
 * The subject of each pack of the format 2 in `content`, built together (so links between them are
 * checked); throws with the build's errors of a pack that does not build.
 */
export function yamlSubjectsIn(content = CONTENT, drawing: Drawing = DRAWING): Subject[] {
  const ids = yamlPacksIn(content);
  const files = Object.fromEntries(ids.map((id) => [id, portedFiles(packFilesIn(join(content, id)))]));
  const others: Record<string, string[]> = {};
  for (const id of ids) {
    const { read } = readPack(files[id], id);
    if (read) others[id] = linkTargets(read);
  }
  return ids.map((id) => {
    const built = buildPack(files[id], id, others);
    if (!built.pack) throw new Error(`content/${id}: ${built.errors.length} error(s):\n  ${built.errors.map(formatIssue).join('\n  ')}`);
    return subjectOf(checkPack(JSON.parse(JSON.stringify(built.pack))), drawing);
  });
}

// Their lessons are drawn while the tests are collected, by the engine.
loadEngineNow();

/** The packs of the format 2 in content/, as the tests draw them. */
export const YAML_SUBJECTS: Subject[] = yamlSubjectsIn();
