// Builds the mounted packs (CONTENT_DIR, /content/<subject>/) into the folder served (PACKS_DIR,
// /srv/packs/<subject>/). A TypeScript pack is typechecked, then bundled; a pack of the format 2
// (pack.yaml) is checked and built to pack.json, its links into the other mounted packs checked
// too. Either goes into a fresh folder that takes the served one's place only when it passed: a
// lesson with a mistake leaves its pack as it was. Packs gone from the content are no longer
// served. The full tests run in CI, not here.
//
//   rebuild [subject…]     (inside the container: docker compose exec packs rebuild)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPack, isYamlPack, linkTargetsIn, packsIn } from '../scripts/build-packs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const content = resolve(process.env.CONTENT_DIR ?? '/content');
const served = resolve(process.env.PACKS_DIR ?? '/srv/packs');

/** Typechecks the pack `id` (its lessons, not their tests) against the SDK and the Quantus helpers; throws the errors. */
export function typecheck(id) {
  const dir = mkdtempSync(join(tmpdir(), 'typecheck-'));
  try {
    const config = join(dir, 'tsconfig.json');
    writeFileSync(
      config,
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          isolatedModules: true,
          resolveJsonModule: true,
          noEmit: true,
          types: [],
          baseUrl: root,
          paths: { '@quantus/*': ['quantus/desktop/src/*'], '@sdk/*': ['sdk/*'] },
        },
        include: [join(root, 'packs-server/globals.d.ts'), join(content, id, '**/*.ts')],
        exclude: [join(content, id, '**/*.test.ts')],
      }),
    );
    execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', config], { stdio: 'pipe' });
  } catch (error) {
    throw new Error(`does not typecheck:\n${error.stdout?.toString() || error.message}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Rebuilds the packs `ids` (all in the content when none are named); true if every one built. */
export async function rebuild(ids = []) {
  const all = packsIn(content);
  const wanted = ids.length ? ids : all;
  const fresh = mkdtempSync(join(tmpdir(), 'packs-'));
  let ok = true;
  try {
    const others = await linkTargetsIn(content);
    for (const id of wanted) {
      if (!all.includes(id)) {
        console.error(`packs/${id}: no pack ${join(content, id, 'pack.yaml')} or ${join(content, id, 'subject.ts')}`);
        ok = false;
        continue;
      }
      try {
        if (!isYamlPack(content, id)) typecheck(id);
        const manifest = await buildPack(content, id, fresh, others);
        rmSync(join(served, id), { recursive: true, force: true });
        renameSync(join(fresh, id), join(served, id));
        console.log(`packs/${id}: ${manifest.version}`);
        for (const warning of manifest.warnings ?? []) console.warn(`packs/${id}: warning: ${warning}`);
      } catch (error) {
        ok = false;
        const kept = existsSync(join(served, id, 'manifest.json')) ? ' (the version built before is still served)' : '';
        console.error(`packs/${id}${kept}: ${error.message}`);
      }
    }
    if (!ids.length)
      for (const entry of readdirSync(served, { withFileTypes: true }))
        if (entry.isDirectory() && !all.includes(entry.name)) {
          rmSync(join(served, entry.name), { recursive: true, force: true });
          console.log(`packs/${entry.name}: removed, no longer in the content`);
        }
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
  return ok;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit((await rebuild(process.argv.slice(2))) ? 0 : 1);
}
