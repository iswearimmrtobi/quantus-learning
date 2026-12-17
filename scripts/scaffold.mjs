// Scaffolds for authors: a new lesson in a pack, or a new pack.
//
//   node scripts/scaffold.mjs lesson <subject> <id> [--family X3] [--title "Title"]   (npm run new-lesson)
//   node scripts/scaffold.mjs subject <id> [--letter X] [--title "Title"]             (npm run new-subject)
//   [--content content]  the folder of the packs
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = join(root, 'scripts/templates');

/** Letters no pack's families may take: T the Einführung, A the station kinds. */
const RESERVED_LETTERS = ['A', 'T'];
/** Names no subject may take as its id: the app's own pages (src/route.ts, RESERVED_NAMES). */
export const RESERVED_NAMES = ['introduction', 'formulas', 'map-lab', 'teacher', 'dev'];
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** `linear-equations` → `LINEAR_EQUATIONS`. */
export const constantOf = (id) => id.toUpperCase().replace(/-/g, '_');
/** `linear-equations` → `LinearEquations`. */
export const pascalOf = (id) => id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
/** `linear-equations` → `Linear equations`. */
export const titleOf = (id) => (id[0].toUpperCase() + id.slice(1)).replace(/-/g, ' ');

/** The TypeScript files under `dir`, deep. */
const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));

/** The task families the pack `subject` of `content` has, from its sources: `['M1', 'M2']`. */
export const familiesOf = (content, subject) =>
  [...new Set(sources(join(content, subject)).flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/\bfamily: '([A-Z])(\d+)'/g)].map((m) => m[1] + m[2])))].sort();

/**
 * The letter of the pack's families: from its families, else from what its subject.ts says. The
 * app's letters (T for the pack's own Einführung) do not count.
 */
function letterOf(content, subject) {
  const letters = new Set(familiesOf(content, subject).map((f) => f[0]).filter((l) => !RESERVED_LETTERS.includes(l)));
  if (letters.size === 1) return [...letters][0];
  return readFileSync(join(content, subject, 'subject.ts'), 'utf8').match(/task families are ([A-Z])1\b/)?.[1];
}

/** The template `name` with each `__KEY__` replaced. */
function filled(name, values) {
  const text = readFileSync(join(TEMPLATES, name), 'utf8');
  return text.replace(/__([A-Z]+)__/g, (all, key) => {
    if (!(key in values)) throw new Error(`${name}: no value for ${all}`);
    return values[key];
  });
}

/** `source` (a subject.ts) with `name` imported from `from` and added at the end of `WORKSHEETS`. */
export function registered(source, name, from) {
  const list = /(export const WORKSHEETS: WorksheetGenerator\[\] = \[)([^\]]*)(\];)/;
  const found = source.match(list);
  if (!found) throw new Error('subject.ts has no `export const WORKSHEETS: WorksheetGenerator[] = [...]` to add the lesson to');
  const entries = found[2].split(',').map((e) => e.trim()).filter(Boolean);
  if (entries.includes(name)) throw new Error(`${name} is in WORKSHEETS already`);
  entries.push(name);
  const body = found[2].includes('\n') ? `\n${entries.map((e) => `  ${e},`).join('\n')}\n` : entries.join(', ');
  let next = source.replace(list, `$1${body}$3`);
  const line = `import { ${name} } from '${from}';\n`;
  const imports = [...next.matchAll(/^import [^;]*;\n/gm)];
  const at = imports.length ? imports.at(-1).index + imports.at(-1)[0].length : 0;
  next = next.slice(0, at) + line + next.slice(at);
  return next;
}

/**
 * Creates the lesson `id` in the pack `subject`: `<id>/generator.ts`, `scenarios.ts` and
 * `generator.test.ts`, registered in its subject.ts. Returns the files written and the family.
 */
export function newLesson(content, subject, id, { family, title = titleOf(id) } = {}) {
  if (!ID.test(id)) throw new Error(`"${id}" is no lesson id: lower case, digits and hyphens, e.g. "linear-equations"`);
  const pack = join(content, subject);
  if (!existsSync(join(pack, 'subject.ts'))) throw new Error(`there is no pack "${subject}" (${relative(process.cwd(), pack)}/subject.ts); make it with npm run new-subject ${subject}`);
  const dir = join(pack, id);
  if (existsSync(dir)) throw new Error(`${relative(process.cwd(), dir)} is there already`);
  const families = familiesOf(content, subject);
  if (!family) {
    const letter = letterOf(content, subject);
    if (!letter) throw new Error(`the families of "${subject}" have no single letter: name the family with --family, e.g. --family X1`);
    const numbers = families.filter((f) => f[0] === letter).map((f) => Number(f.slice(1)));
    family = `${letter}${numbers.length ? Math.max(...numbers) + 1 : 1}`;
  }
  if (!/^[A-Z]\d+$/.test(family)) throw new Error(`"${family}" is no family: a capital letter and a number, e.g. M3`);
  if (families.includes(family)) throw new Error(`the family ${family} is there already in "${subject}"`);
  const values = { ID: id, CONST: constantOf(id), NAME: pascalOf(id), FAMILY: family, TITLE: title.replace(/'/g, "\\'") };
  mkdirSync(dir);
  const written = [];
  for (const name of ['scenarios.ts', 'generator.ts', 'generator.test.ts']) {
    writeFileSync(join(dir, name), filled(`lesson/${name}.tmpl`, values));
    written.push(join(dir, name));
  }
  const subjectFile = join(pack, 'subject.ts');
  writeFileSync(subjectFile, registered(readFileSync(subjectFile, 'utf8'), values.CONST, `./${id}/generator`));
  written.push(subjectFile);
  return { written, family };
}

/** Creates the pack `id`: `content/<id>/subject.ts`, without lessons, shown only with the test tools on. */
export function newSubject(content, id, { letter = id[0].toUpperCase(), title = titleOf(id) } = {}) {
  if (!ID.test(id)) throw new Error(`"${id}" is no subject id: lower case, digits and hyphens, e.g. "digital"`);
  if (RESERVED_NAMES.includes(id)) throw new Error(`"${id}" is the name of a page of the app; choose another id`);
  const dir = join(content, id);
  if (existsSync(dir)) throw new Error(`${relative(process.cwd(), dir)} is there already`);
  if (!/^[A-Z]$/.test(letter)) throw new Error(`"${letter}" is no family letter: one capital letter`);
  if (RESERVED_LETTERS.includes(letter)) throw new Error(`the letter ${letter} is the app's (A station kinds, T the Einführung); choose another with --letter`);
  const packs = existsSync(content) ? readdirSync(content).filter((p) => existsSync(join(content, p, 'subject.ts'))) : [];
  const taken = packs.find((p) => letterOf(content, p) === letter);
  if (taken) throw new Error(`the letter ${letter} is taken by the pack "${taken}"; choose another with --letter`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'subject.ts');
  writeFileSync(file, filled('subject/subject.ts.tmpl', { ID: id, CONST: constantOf(id), LETTER: letter, TITLE: title.replace(/'/g, "\\'") }));
  return { written: [file], letter };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const options = {};
  const plain = [];
  for (let k = 0; k < args.length; k++) {
    if (args[k].startsWith('--')) options[args[k].slice(2)] = args[++k];
    else plain.push(args[k]);
  }
  const content = resolve(options.content ?? join(root, 'content'));
  const [what, ...names] = plain;
  const shown = (files) => files.map((f) => `  ${relative(process.cwd(), f)}`).join('\n');
  try {
    if (what === 'lesson' && names.length === 2) {
      const [subject, id] = names;
      const { written, family } = newLesson(content, subject, id, options);
      console.log(`${family} ${id} in "${subject}":\n${shown(written)}

Next:
  npm run fingerprints   records the tasks its seeds draw
  npm test -- content/${subject}/${id}
  Add ${family} to the subject's buildsOn and a milestone where it belongs (content/${subject}/subject.ts).
  See docs/authoring.md.`);
    } else if (what === 'subject' && names.length === 1) {
      const [id] = names;
      const { written, letter } = newSubject(content, id, options);
      console.log(`The pack "${id}", families ${letter}1, ${letter}2, …:\n${shown(written)}

Next:
  npm run new-lesson ${id} <lesson-id>
  npm run fingerprints
  It shows only with the test tools on (debugOnly). See docs/authoring.md.`);
    } else {
      console.error('usage: npm run new-lesson <subject> <id> [-- --family X3 --title "Title"]\n       npm run new-subject <id> [-- --letter X --title "Title"]');
      process.exit(2);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
