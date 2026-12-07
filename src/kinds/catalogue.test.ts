// @vitest-environment node
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { KINDS } from './index';

/**
 * The station-kind catalogue of docs/authoring.md, generated from the registry (`KINDS`) and the
 * checks as sdk/checks.ts documents them (`CheckTypes`): a kind added, or its check's comment
 * changed, fails here until the doc is regenerated with `npm run catalogue`.
 */
const ROOT = join(__dirname, '../..');
const DOC = join(ROOT, 'docs/authoring.md');
const START = '<!-- catalogue:start (npm run catalogue) -->';
const END = '<!-- catalogue:end -->';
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

it('the station-kind catalogue in docs/authoring.md is the registry\'s', () => {
  const doc = readFileSync(DOC, 'utf8');
  const [before, rest] = doc.split(START);
  expect(rest, `docs/authoring.md has no ${START}`).toBeDefined();
  const after = rest.slice(rest.indexOf(END));
  const now = `${before}${START}\n${catalogue()}\n${after}`;
  if (UPDATE) writeFileSync(DOC, now);
  expect(readFileSync(DOC, 'utf8'), 'the catalogue changed; regenerate it with `npm run catalogue`').toBe(now);
});

it('documents every check of the registry in sdk/checks.ts', () => {
  const checks = documented();
  for (const type of Object.keys(KINDS)) expect(checks[type]?.about, type).toBeTruthy();
});
