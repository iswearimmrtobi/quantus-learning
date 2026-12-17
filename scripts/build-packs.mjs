// Builds every content pack (content/<subject>/) into <out>/<subject>/pack.js, one ES module with
// the SDK and the Quantus helpers it uses bundled in, its world map drawn ahead (world.json) and its
// manifest.json; then <out>/../config.json listing them, unless told not to.
//
//   node scripts/build-packs.mjs [--content content] [--out dist/packs] [--no-config]
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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

/** The packs in `content`: its folders with a `subject.ts`. */
export const packsIn = (content) =>
  readdirSync(content, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(content, entry.name, 'subject.ts')))
    .map((entry) => entry.name)
    .sort();

/**
 * Builds the pack `id` of `content` into `<out>/<id>/` (pack.js and manifest.json) and returns its
 * manifest. Throws if the pack uses anything but sdk/, the Quantus helpers and its own files, or
 * does not export its subject.
 */
export async function buildPack(content, id, out) {
  const dir = join(out, id);
  rmSync(dir, { recursive: true, force: true });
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
    const manifest = {
      subject: subject.id,
      title: subject.title,
      version: subject.version,
      format: pack.format,
      world: 'world.json',
      ...(subject.debugOnly ? { debugOnly: true } : {}),
    };
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    return manifest;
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
  for (const id of packsIn(content)) {
    try {
      const manifest = await buildPack(content, id, out);
      built.push(id);
      console.log(`packs/${id}: ${manifest.version}`);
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
