// The code a world map is drawn with, as a hash of its sources (src/world/bake.ts and all it
// imports). A pack build bakes its subject's world with this code; the app uses a baked world only
// when its own code hashes the same (vite.config.ts defines __WORLD_CODE__), else it draws it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

/** Where the baking starts: the world's layout and styles, and nothing of React. */
export const BAKE_ENTRY = 'src/world/bake.ts';

/** The aliases the world code is written with. */
export const worldAliases = (root) => ({ '@sdk': join(root, 'sdk') });

/** The hash of the sources the world of a subject is drawn with. */
export function worldCode(root) {
  const { metafile } = buildSync({
    entryPoints: [join(root, BAKE_ENTRY)],
    bundle: true,
    write: false,
    metafile: true,
    platform: 'neutral',
    format: 'esm',
    logLevel: 'silent',
    absWorkingDir: root,
    alias: worldAliases(root),
    define: { __WORLD_CODE__: '""' },
  });
  const hash = createHash('sha256');
  for (const input of Object.keys(metafile.inputs).sort()) hash.update(input).update('\0').update(readFileSync(join(root, input))).update('\0');
  return hash.digest('hex').slice(0, 16);
}
