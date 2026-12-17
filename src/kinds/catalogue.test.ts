// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';
import lesson from '../../spec/schema/lesson.schema.json';
import { BARE_KINDS, STATION_KINDS } from '../format/kinds';
import { KINDS } from './index';

/**
 * The station-kind catalogue of docs/authoring.md, generated from the registry (`KINDS`) and the
 * checks as sdk/checks.ts documents them (`CheckTypes`), and the kinds of the format 2 with their
 * YAML fields, from the lesson schema: a kind added, a field changed or its check's comment
 * changed fails here until the doc is regenerated with `npm run catalogue`.
 */
const ROOT = join(__dirname, '../..');
const DOC = join(ROOT, 'docs/authoring.md');
const START = '<!-- catalogue:start (npm run catalogue) -->';
const END = '<!-- catalogue:end -->';
const YAML_START = '<!-- yaml-kinds:start (npm run catalogue) -->';
const YAML_END = '<!-- yaml-kinds:end -->';
const UPDATE = process.env.UPDATE_CATALOGUE === '1';

/** Each check type of `CheckTypes` with its comment and its fields, as sdk/checks.ts writes them. */
function documented(): Record<string, { about: string; fields: string }> {
  const file = join(ROOT, 'sdk/checks.ts');
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true);
  const types = source.statements.find((s): s is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(s) && s.name.text === 'CheckTypes');
  if (!types) throw new Error('sdk/checks.ts has no interface CheckTypes');
  const result: Record<string, { about: string; fields: string }> = {};
  for (const member of types.members) {
    if (!ts.isPropertySignature(member) || !member.type) continue;
    const docs = (member as unknown as { jsDoc?: ts.JSDoc[] }).jsDoc ?? [];
    const about = docs.map((d) => ts.getTextOfJSDocComment(d.comment) ?? '').join(' ').replace(/\s+/g, ' ').trim();
    result[member.name.getText(source)] = { about, fields: member.type.getText(source).replace(/\s+/g, ' ') };
  }
  return result;
}

/** A table cell: one line, no pipes. */
const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function catalogue(): string {
  const checks = documented();
  const number = (code: string) => Number(code.slice(1));
  const kinds = Object.values(KINDS).sort((a, b) => number(a.code) - number(b.code) || a.type.localeCompare(b.type));
  const rows = kinds.map((kind) => {
    const { about, fields } = checks[kind.type] ?? { about: '', fields: '' };
    // The code is a column of its own: a comment that starts with only it need not repeat it.
    const said = about.startsWith(`${kind.code}: `) ? about.charAt(kind.code.length + 2).toUpperCase() + about.slice(kind.code.length + 3) : about;
    const how = [kind.onFigure ? 'on the figure' : '', kind.keepsDraft ? 'in an editor, kept as a draft' : '', kind.optional ? 'optional, counts for nothing' : ''].filter(Boolean).join('; ');
    return `| ${kind.code} | \`${kind.type}\` | ${kind.group} | ${kind.fromLevel ?? 1} | ${kind.rightAnswer ? 'yes' : '–'} | ${cell([said, how && `(${how})`].filter(Boolean).join(' '))} | \`${cell(fields)}\` |`;
  });
  return [
    '| Code | `check.type` | Group | From level | Solve tools | What it asks | Check fields |',
    '|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
}

/** A part of the lesson schema, as read here. */
interface Schema {
  type?: string;
  enum?: unknown[];
  anyOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
}

/** A YAML field: its name, `*` if required, its words if it takes only those. */
function field(name: string, schema: Schema, required: string[]) {
  const words = schema.enum ?? schema.anyOf?.find((s) => s.enum)?.enum;
  return `\`${name}\`${required.includes(name) ? '*' : ''}${words ? ` (${words.map((w) => `\`${String(w)}\``).join(', ')})` : ''}`;
}

/**
 * The kinds a lesson of the format 2 may write, with their YAML fields as the lesson schema has
 * them: a registry kind under its check type in kebab-case, with its code; a station block
 * (spec/lesson.md, "Station blocks") builds one of those.
 */
function yamlKinds(): string {
  const kebab = (type: string) => type.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const codes = Object.fromEntries(Object.values(KINDS).map((kind) => [kebab(kind.type), kind.code]));
  const kinds = (lesson.$defs.station.anyOf[1] as { properties: Record<string, Schema> }).properties;
  const rows = STATION_KINDS.map((name) => {
    const schema = kinds[name];
    // A kind whose fields are one list may take the list itself (`given: [u, i]`).
    const object = schema.type === 'object' ? schema : schema.anyOf?.find((s) => s.type === 'object' && s.properties);
    const list = schema.anyOf?.some((s) => s !== object) ?? false;
    const fields = Object.entries(object?.properties ?? {}).map(([key, value]) => field(key, value, object?.required ?? []));
    const written = [(BARE_KINDS as readonly string[]).includes(name) ? 'alone, as a word' : '', list ? 'or the list itself' : ''].filter(Boolean).join('; ');
    const code = codes[name] ?? 'block';
    return { code, row: `| \`${name}\` | ${code} | ${cell(fields.join(', ') || '–')}${written ? ` (${written})` : ''} |` };
  });
  const number = (code: string) => (code === 'block' ? 1000 : Number(code.slice(1)));
  rows.sort((a, b) => number(a.code) - number(b.code));
  return ['| YAML kind | Code | Fields (`*` required) |', '|---|---|---|', ...rows.map((r) => r.row)].join('\n');
}

/** `doc` with what stands between `start` and `end` replaced by `table`. */
function between(doc: string, start: string, end: string, table: string): string {
  const [before, rest] = doc.split(start);
  expect(rest, `docs/authoring.md has no ${start}`).toBeDefined();
  return `${before}${start}\n${table}\n${rest.slice(rest.indexOf(end))}`;
}

it('the station-kind catalogue in docs/authoring.md is the registry\'s, and its YAML fields the lesson schema\'s', () => {
  const doc = readFileSync(DOC, 'utf8');
  const now = between(between(doc, START, END, catalogue()), YAML_START, YAML_END, yamlKinds());
  if (UPDATE) writeFileSync(DOC, now);
  expect(readFileSync(DOC, 'utf8'), 'the catalogue changed; regenerate it with `npm run catalogue`').toBe(now);
});

it('documents every check of the registry in sdk/checks.ts', () => {
  const checks = documented();
  for (const type of Object.keys(KINDS)) expect(checks[type]?.about, type).toBeTruthy();
});
