// Builds every content pack (content/<subject>/) into <out>/<subject>/ with its manifest.json, then
// <out>/../config.json listing them, unless told not to. A pack of TypeScript (subject.ts) becomes
// pack.js, one ES module with the SDK and the Quantus helpers it uses bundled in, and its world map
// drawn ahead (world.json); a pack of the format 2 (pack.yaml, spec/) is checked and becomes
// pack.json (src/format/), its warnings listed, and its world is drawn ahead the same way. A pack
// being ported has both: its pack.js, and a pack.json of what is already YAML (src/packs/mixed.ts).
//
//   node scripts/build-packs.mjs [--content content] [--out dist/packs] [--no-config]
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { BAKE_ENTRY, worldAliases, worldCode } from './world-code.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let baker = null;

/** The app's world code (src/world/bake.ts), bundled once, to draw a subject's world with. */
function worldBaker() {
  baker ??= (async () => {
    const dir = mkdtempSync(join(tmpdir(), 'bake-'));
    try {
      const file = join(dir, 'bake.mjs');
      await build({
        entryPoints: [join(root, BAKE_ENTRY)],
        bundle: true,
        format: 'esm',
        platform: 'neutral',
        outfile: file,
        logLevel: 'warning',
        alias: worldAliases(root),
        define: { __WORLD_CODE__: JSON.stringify(worldCode(root)) },
      });
      return await import(pathToFileURL(file).href);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  })();
  return baker;
}

let format = null;

/**
 * The pack build of the format 2 (src/format/build.ts), bundled once, with what lists a built
 * pack's subject (src/interpreter/pack.ts) for its world map.
 */
function formatBuild() {
  format ??= (async () => {
    const dir = mkdtempSync(join(tmpdir(), 'format-'));
    try {
      const file = join(dir, 'build.mjs');
      await build({
        stdin: {
          contents: "export * from './src/format/build.ts';\nexport { subjectOf } from './src/interpreter/pack.ts';\n",
          resolveDir: root,
          loader: 'ts',
        },
        alias: { '@sdk': join(root, 'sdk') },
        bundle: true,
        format: 'esm',
        platform: 'node',
        outfile: file,
        logLevel: 'warning',
        // Its CommonJS dependencies (yaml) require Node's own modules.
        banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
      });
      return await import(pathToFileURL(file).href);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  })();
  return format;
}

/** The packs in `content`: its folders with a `subject.ts` or a `pack.yaml`. */
export const packsIn = (content) =>
  readdirSync(content, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && (existsSync(join(content, entry.name, 'subject.ts')) || existsSync(join(content, entry.name, 'pack.yaml'))))
    .map((entry) => entry.name)
    .sort();

/** Whether the pack `id` of `content` is of the format 2 (a `pack.yaml`) rather than TypeScript. */
export const isYamlPack = (content, id) => existsSync(join(content, id, 'pack.yaml')) && !existsSync(join(content, id, 'subject.ts'));

/** Whether the pack `id` of `content` has files of the format 2: a pack of it, or one being ported. */
const hasYaml = (content, id) => existsSync(join(content, id, 'pack.yaml'));

/** The files of a pack folder by their path in it, as bytes; none of its dotfiles or node_modules. */
function filesOf(dir) {
  const files = {};
  const walk = (at, prefix) => {
    for (const name of readdirSync(at)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path, `${prefix}${name}/`);
      else files[`${prefix}${name}`] = new Uint8Array(readFileSync(path));
    }
  };
  walk(dir, '');
  return files;
}

/**
 * The topics each pack of the format 2 in `content` offers to links from other packs, by its id:
 * what a pack's links into another are checked against. A pack that cannot be read offers none.
 */
export async function linkTargetsIn(content) {
  const { readPack, linkTargets } = await formatBuild();
  const targets = {};
  for (const id of packsIn(content).filter((id) => hasYaml(content, id))) {
    const { read } = readPack(filesOf(join(content, id)), id);
    if (read) targets[id] = linkTargets(read);
  }
  return targets;
}

/**
 * Builds the pack `id` of the format 2 into `<out>/<id>/` (pack.json and manifest.json), its links
 * into the packs of `others` checked; returns its manifest and warnings. Throws with every error.
 */
async function buildYamlPack(content, id, out, others) {
  const { subjectOf } = await formatBuild();
  const { pack, warnings } = await writePackJson(content, id, out, others);
  const dir = join(out, id);
  // The world map, laid out here once rather than on every learner's page, from the subject as the app lists it.
  const subject = subjectOf(pack);
  writeFileSync(join(dir, 'world.json'), JSON.stringify((await worldBaker()).bakeWorld(subject)));
  const manifest = {
    subject: id,
    title: subject.title,
    version: pack.pack.version,
    format: pack.format,
    pack: 'pack.json',
    world: 'world.json',
    ...(pack.pack['debug-only'] ? { debugOnly: true } : {}),
  };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { ...manifest, warnings };
}

/** The files of a pack without those of a pack being ported that are TypeScript's: its code and its fingerprints. */
const portedFiles = (files) =>
  'subject.ts' in files ? Object.fromEntries(Object.entries(files).filter(([path]) => !path.endsWith('.ts') && path !== 'fingerprints.json')) : files;

/** The files of the format 2 of the pack `id` built into `<out>/<id>/pack.json`; the pack and its warnings. Throws with every error. */
async function writePackJson(content, id, out, others) {
  const { buildPack: buildFormat, formatIssue } = await formatBuild();
  const result = buildFormat(portedFiles(filesOf(join(content, id))), id, others);
  if (!result.pack) throw new Error(`${result.errors.length} error${result.errors.length === 1 ? '' : 's'}:\n  ${result.errors.map(formatIssue).join('\n  ')}`);
  mkdirSync(join(out, id), { recursive: true });
  writeFileSync(join(out, id, 'pack.json'), JSON.stringify(result.pack));
  return { pack: result.pack, warnings: result.warnings.map(formatIssue) };
}

/**
 * Builds the pack `id` of `content` into `<out>/<id>/` (pack.js or pack.json, and manifest.json)
 * and returns its manifest, with the warnings of a pack of the format 2; `others` are the link
 * targets of the packs built with it (`linkTargetsIn`). Throws if a TypeScript pack uses anything
 * but sdk/, the Quantus helpers and its own files, or does not export its subject, and with the
 * errors of a pack of the format 2.
 */
export async function buildPack(content, id, out, others) {
  const dir = join(out, id);
  rmSync(dir, { recursive: true, force: true });
  if (isYamlPack(content, id)) {
    try {
      return await buildYamlPack(content, id, out, others);
    } catch (error) {
      rmSync(dir, { recursive: true, force: true });
      throw error;
    }
  }
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'pack.js');
  try {
    const result = await build({
      stdin: {
        // The subject, and the data format the pack was written against, which the app checks.
        contents: `export { default } from './subject.ts';\nexport { DATA_FORMAT as format } from '@sdk/index';\n`,
        resolveDir: join(content, id),
        loader: 'ts',
      },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      sourcemap: true,
      outfile: file,
      metafile: true,
      logLevel: 'warning',
      // The lessons are CC BY 4.0; the SDK bundled with them is MIT (content/LICENSE.md).
      banner: { js: '/* Lessons: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ — Quantus Learning SDK: MIT. See content/LICENSE.md. */' },
      legalComments: 'eof',
      alias: { '@sdk': join(root, 'sdk'), '@quantus': join(root, 'quantus/desktop/src') },
      // The paths of the app's tsconfig are not the pack's.
      tsconfigRaw: { compilerOptions: { target: 'es2022', useDefineForClassFields: true } },
    });
    // Only what a lesson is written with may go into a pack: the app (React, the editor) never.
    const allowed = [join(root, 'sdk'), join(root, 'quantus/desktop/src'), resolve(content)].map((d) => relative(process.cwd(), d) + '/');
    const outside = Object.keys(result.metafile.inputs).filter((input) => !input.startsWith('<stdin>') && !allowed.some((d) => input.startsWith(d)));
    if (outside.length) throw new Error(`a pack may use only sdk/, the Quantus helpers and its own files, not:\n  ${outside.join('\n  ')}`);
    const pack = await import(`${pathToFileURL(file).href}?${Date.now()}`);
    const subject = pack.default;
    if (subject?.id !== id) throw new Error(`${id}/subject.ts must export the subject "${id}" by default, not "${subject?.id}"`);
    // The world map, laid out here once rather than on every learner's page.
    writeFileSync(join(dir, 'world.json'), JSON.stringify((await worldBaker()).bakeWorld(subject)));
    // Being ported: what is already YAML goes beside it, and takes its lessons' place in the app.
    const ported = hasYaml(content, id) ? await writePackJson(content, id, out, others) : undefined;
    const manifest = {
      subject: subject.id,
      title: subject.title,
      version: subject.version,
      format: pack.format,
      world: 'world.json',
      ...(ported ? { pack: 'pack.json' } : {}),
      ...(subject.debugOnly ? { debugOnly: true } : {}),
    };
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    return ported ? { ...manifest, warnings: ported.warnings } : manifest;
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const option = (name, fallback) => (args.includes(name) ? resolve(args[args.indexOf(name) + 1]) : fallback);
  const content = option('--content', join(root, 'content'));
  const out = option('--out', join(root, 'dist/packs'));
  const built = [];
  let failed = false;
  const others = await linkTargetsIn(content);
  for (const id of packsIn(content)) {
    try {
      const manifest = await buildPack(content, id, out, others);
      built.push(id);
      console.log(`packs/${id}: ${manifest.version}`);
      for (const warning of manifest.warnings ?? []) console.warn(`packs/${id}: warning: ${warning}`);
    } catch (error) {
      failed = true;
      console.error(`packs/${id}: ${error.message}`);
    }
  }
  // The app's list of packs: those built here, relative to the page.
  if (!args.includes('--no-config')) {
    const config = join(out, '..', 'config.json');
    writeFileSync(config, JSON.stringify({ packs: built.map((id) => `${relative(dirname(config), join(out, id))}/`) }, null, 2) + '\n');
  }
  process.exit(failed ? 1 : 0);
}
