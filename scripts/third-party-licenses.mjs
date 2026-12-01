// Writes THIRD-PARTY-LICENSES.md, which the site ships under licenses/ (vite.config.ts): Quantus's
// license, the Rust crates compiled into the engine through cargo-about (about.toml, about.hbs),
// then the npm packages that end up in the bundle, which are the non-dev entries of
// package-lock.json. Run it (`npm run licenses`) after changing dependencies or the submodule.
import { execFileSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const crates = execFileSync('cargo', ['about', 'generate', '-c', 'about.toml', '-m', 'engine/Cargo.toml', 'about.hbs'], { cwd: root, encoding: 'utf8' });

const [heading, ...rest] = crates.split('\n## Rust crates');
const quantus = '## Quantus\n\n```text\n' + (await readFile(join(root, 'quantus', 'LICENSE'), 'utf8')).trim() + '\n```\n\n';

const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));
const packages = Object.entries(lock.packages)
  .filter(([path, entry]) => path !== '' && !entry.dev)
  .map(([path]) => path)
  .sort((a, b) => a.localeCompare(b));

const MIT = `MIT License

Copyright (c) <holders>

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

let npm = '## npm packages\n\n';
for (const path of packages) {
  const dir = join(root, path);
  const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  const repository = typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url;
  npm += `### ${manifest.name} ${manifest.version}\n\n`;
  npm += `License: ${manifest.license ?? 'see the package'}${repository ? ` (${repository})` : ''}\n\n`;
  const files = (await readdir(dir)).filter((name) => /^licen[cs]e/i.test(name) && !name.endsWith('.spdx')).sort();
  if (files.length === 0) {
    // An MIT package without its text (@arnog/colors): the text, naming the package's authors.
    if (manifest.license !== 'MIT') throw new Error(`${manifest.name} ships no license text: add it to this script`);
    npm += '```text\n' + MIT.replace('<holders>', `the authors of ${manifest.name}`) + '\n```\n\n';
  }
  for (const file of files) {
    const text = (await readFile(join(dir, file), 'utf8')).trim();
    npm += '```text\n' + text + '\n```\n\n';
  }
}

const text = heading.trimEnd() + '\n\n' + quantus + '## Rust crates' + rest.join('\n## Rust crates').trimEnd() + '\n\n' + npm.trimEnd() + '\n';
await writeFile(join(root, 'THIRD-PARTY-LICENSES.md'), text.replace(/\r\n?/g, '\n'));
console.log(`THIRD-PARTY-LICENSES.md written (${packages.length} npm packages)`);
