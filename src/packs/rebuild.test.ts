// @vitest-environment node
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * The packs container's `rebuild` (packs-server/rebuild.mjs) on a copy of the maths pack: built
 * and served; a pack with a type error keeps the version built before; a pack gone is removed.
 */
const dir = mkdtempSync(join(tmpdir(), 'rebuild-'));
const content = join(dir, 'content');
const served = join(dir, 'served');
mkdirSync(served);
cpSync('content/maths', join(content, 'maths'), { recursive: true });
process.env.CONTENT_DIR = content;
process.env.PACKS_DIR = served;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('rebuilding the mounted packs', () => {
  it('builds each pack, keeps the one built before when a pack fails, and drops a pack gone', async () => {
    // @ts-expect-error: a script, plain JavaScript
    const { rebuild } = await import('../../packs-server/rebuild.mjs');
    expect(await rebuild()).toBe(true);
    const pack = readFileSync(join(served, 'maths/pack.js'), 'utf8');

    appendFileSync(join(content, 'maths/linear-equations/scenarios.ts'), "\nexport const wrong: number = 'a';\n");
    expect(await rebuild(['maths'])).toBe(false);
    expect(readFileSync(join(served, 'maths/pack.js'), 'utf8')).toBe(pack);

    mkdirSync(join(served, 'gone'));
    rmSync(join(content, 'maths'), { recursive: true });
    expect(await rebuild()).toBe(true);
    expect(existsSync(join(served, 'gone'))).toBe(false);
    expect(existsSync(join(served, 'maths'))).toBe(false);
  }, 60_000);
});
