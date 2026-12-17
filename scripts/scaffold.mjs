// Scaffolds for authors: a new lesson in a pack, or a new pack.
//
//   node scripts/scaffold.mjs lesson <subject> <id> [--family X3] [--title "Title"]   (npm run new-lesson)
//   node scripts/scaffold.mjs subject <id> [--letter X] [--title "Title"]             (npm run new-subject)
//   [--content content]  the folder of the packs
//   [--format 1]         new-subject: a TypeScript pack (subject.ts) rather than one of the format 2
//
// A new pack is of the format 2 (spec/): pack.yaml and its locales. A new lesson takes its pack's
// format: lessons/<id>.yaml and its texts in a pack.yaml's pack, a generator in a TypeScript one.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseDocument } from 'yaml';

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

/** The TypeScript and YAML files under `dir`, deep. */
const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.(ts|yaml)$/.test(e.name) ? [join(dir, e.name)] : []));

/** A family as a TypeScript lesson (`family: 'M1'`) or a YAML one (`family: M1`) names it. */
const FAMILY = /\bfamily: '?([A-Z])(\d+)\b/g;

/** The task families the pack `subject` of `content` has, from its sources: `['M1', 'M2']`. */
export const familiesOf = (content, subject) =>
  [...new Set(sources(join(content, subject)).flatMap((file) => [...readFileSync(file, 'utf8').matchAll(FAMILY)].map((m) => m[1] + m[2])))].sort();

/** Whether the pack `subject` of `content` is of the format 2: a `pack.yaml`, no `subject.ts`. */
export const isYamlPack = (content, subject) => existsSync(join(content, subject, 'pack.yaml')) && !existsSync(join(content, subject, 'subject.ts'));

/** The file that says what a pack is: its pack.yaml or its subject.ts. */
const manifestOf = (content, subject) => join(content, subject, isYamlPack(content, subject) ? 'pack.yaml' : 'subject.ts');

/**
 * The letter of the pack's families: from its families, else from what its pack.yaml or
 * subject.ts says ("task families are X1"). The app's letters (T for the pack's own Einführung)
 * do not count.
 */
function letterOf(content, subject) {
  const letters = new Set(familiesOf(content, subject).map((f) => f[0]).filter((l) => !RESERVED_LETTERS.includes(l)));
  if (letters.size === 1) return [...letters][0];
  return readFileSync(manifestOf(content, subject), 'utf8').match(/task families are ([A-Z])1\b/)?.[1];
}

/** The packs of `content`, of either format. */
const packsIn = (content) => (existsSync(content) ? readdirSync(content).filter((p) => existsSync(join(content, p, 'subject.ts')) || existsSync(join(content, p, 'pack.yaml'))) : []);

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
  if (!existsSync(join(pack, 'subject.ts')) && !existsSync(join(pack, 'pack.yaml')))
    throw new Error(`there is no pack "${subject}" (${relative(process.cwd(), pack)}/pack.yaml); make it with npm run new-subject ${subject}`);
  const yaml = isYamlPack(content, subject);
  const dir = yaml ? join(pack, 'lessons', `${id}.yaml`) : join(pack, id);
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
  if (yaml) return { written: newYamlLesson(pack, id, family, title), family };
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

/** `title` as a YAML scalar: plain where it can be, else double-quoted. */
const yamlText = (title) => (/^[\p{L}\p{N}][\p{L}\p{N} ,.()'’–-]*$/u.test(title) ? title : JSON.stringify(title));

/**
 * The lesson `id` of the family `family` in the YAML pack at `pack`: `lessons/<id>.yaml`, its texts
 * at the end of each of the pack's locales (the fallback gets English ones to translate where no
 * template is in its language), its id last in pack.yaml's `lessons`. Returns the files written.
 */
function newYamlLesson(pack, id, family, title) {
  const manifest = join(pack, 'pack.yaml');
  const doc = parseDocument(readFileSync(manifest, 'utf8'));
  const { languages = [], fallback, lessons } = doc.toJS() ?? {};
  for (const language of languages) {
    const locale = join(pack, 'locales', `${language}.yaml`);
    if (existsSync(locale) && parseDocument(readFileSync(locale, 'utf8')).toJS()?.[id] !== undefined) throw new Error(`locales/${language}.yaml has texts under "${id}" already`);
  }
  const values = { ID: id, FAMILY: family, TITLE: yamlText(title), LABEL: title };
  const file = join(pack, 'lessons', `${id}.yaml`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, filled('yaml-lesson/lesson.yaml.tmpl', values));
  const written = [file];
  for (const language of languages) {
    const template = existsSync(join(TEMPLATES, `yaml-lesson/${language}.yaml.tmpl`)) ? language : language === fallback ? 'en' : undefined;
    if (!template) continue;
    const locale = join(pack, 'locales', `${language}.yaml`);
    mkdirSync(dirname(locale), { recursive: true });
    const before = existsSync(locale) ? readFileSync(locale, 'utf8') : '';
    appendFileSync(locale, `${before && !before.endsWith('\n') ? '\n' : ''}${before.trim() ? '\n' : ''}${filled(`yaml-lesson/${template}.yaml.tmpl`, values)}`);
    written.push(locale);
  }
  if (Array.isArray(lessons) && lessons.includes(id)) throw new Error(`${id} is in pack.yaml's lessons already`);
  if (doc.get('lessons')) doc.addIn(['lessons'], id);
  else doc.set('lessons', [id]);
  writeFileSync(manifest, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
  written.push(manifest);
  return written;
}

/**
 * Creates the pack `id`, without lessons, shown only with the test tools on: of the format 2
 * (`content/<id>/pack.yaml` and its locales), or with `format: '1'` a TypeScript pack
 * (`content/<id>/subject.ts`).
 */
export function newSubject(content, id, { letter = id[0].toUpperCase(), title = titleOf(id), format = '2' } = {}) {
  if (!ID.test(id)) throw new Error(`"${id}" is no subject id: lower case, digits and hyphens, e.g. "digital"`);
  if (RESERVED_NAMES.includes(id)) throw new Error(`"${id}" is the name of a page of the app; choose another id`);
  const dir = join(content, id);
  if (existsSync(dir)) throw new Error(`${relative(process.cwd(), dir)} is there already`);
  if (!/^[A-Z]$/.test(letter)) throw new Error(`"${letter}" is no family letter: one capital letter`);
  if (RESERVED_LETTERS.includes(letter)) throw new Error(`the letter ${letter} is the app's (A station kinds, T the Einführung); choose another with --letter`);
  if (!['1', '2'].includes(String(format))) throw new Error(`"${format}" is no pack format: 2 (YAML), or 1 (TypeScript) until the switch`);
  const taken = packsIn(content).find((p) => letterOf(content, p) === letter);
  if (taken) throw new Error(`the letter ${letter} is taken by the pack "${taken}"; choose another with --letter`);
  mkdirSync(dir, { recursive: true });
  if (String(format) === '2') {
    const values = { ID: id, LETTER: letter, TITLE: yamlText(title), LABEL: title };
    const written = [join(dir, 'pack.yaml'), join(dir, 'locales/de.yaml'), join(dir, 'locales/en.yaml')];
    mkdirSync(join(dir, 'locales'));
    writeFileSync(written[0], filled('pack/pack.yaml.tmpl', values));
    writeFileSync(written[1], filled('pack/de.yaml.tmpl', values));
    writeFileSync(written[2], filled('pack/en.yaml.tmpl', values));
    return { written, letter };
  }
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
  ${isYamlPack(content, subject) ? 'npm test -- src/test/packs.test.ts' : `npm test -- content/${subject}/${id}`}
  Add ${family} to the subject's ${isYamlPack(content, subject) ? 'builds-on and a milestone where it belongs (content/' + subject + '/pack.yaml)' : `buildsOn and a milestone where it belongs (content/${subject}/subject.ts)`}.
  See docs/authoring.md.`);
    } else if (what === 'subject' && names.length === 1) {
      const [id] = names;
      const { written, letter } = newSubject(content, id, options);
      console.log(`The pack "${id}", families ${letter}1, ${letter}2, …:\n${shown(written)}

Next:
  npm run new-lesson ${id} <lesson-id>
  npm run fingerprints
  It shows only with the test tools on (${isYamlPack(content, id) ? 'debug-only' : 'debugOnly'}). See docs/authoring.md.`);
    } else {
      console.error('usage: npm run new-lesson <subject> <id> [-- --family X3 --title "Title"]\n       npm run new-subject <id> [-- --letter X --title "Title" --format 1]');
      process.exit(2);
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
