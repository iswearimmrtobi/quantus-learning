import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020';
import book from '../../spec/schema/book.schema.json';
import chapter from '../../spec/schema/chapter.schema.json';
import common from '../../spec/schema/common.schema.json';
import einfuehrung from '../../spec/schema/einfuehrung.schema.json';
import exam from '../../spec/schema/exam.schema.json';
import lesson from '../../spec/schema/lesson.schema.json';
import locale from '../../spec/schema/locale.schema.json';
import pack from '../../spec/schema/pack.schema.json';
import symbols from '../../spec/schema/symbols.schema.json';
import table from '../../spec/schema/table.schema.json';
import type { Issue } from './issues';
import type { DataPath, Loaded } from './yaml';

/** The JSON Schemas of the pack format (spec/schema/), by the file they check. */
const SCHEMAS = { book, chapter, common, einfuehrung, exam, lesson, locale, pack, symbols, table };

export type SchemaName = Exclude<keyof typeof SCHEMAS, 'common'>;

let compiled: Map<SchemaName, ValidateFunction> | undefined;

function validator(name: SchemaName): ValidateFunction {
  if (!compiled) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    for (const schema of Object.values(SCHEMAS)) ajv.addSchema(schema);
    compiled = new Map(Object.entries(SCHEMAS).filter(([n]) => n !== 'common').map(([n, schema]) => [n as SchemaName, ajv.getSchema(schema.$id)!]));
  }
  return compiled.get(name)!;
}

const pathOf = (pointer: string): DataPath =>
  pointer
    .split('/')
    .slice(1)
    .map((step) => step.replace(/~1/g, '/').replace(/~0/g, '~'))
    .map((step) => (/^\d+$/.test(step) ? Number(step) : step));

/** What an Ajv error says, in a pack author's words. */
function say(error: ErrorObject): string {
  const where = error.instancePath ? error.instancePath.slice(1).replace(/\//g, '.') : 'the file';
  switch (error.keyword) {
    case 'additionalProperties':
      return `${where}: no field "${error.params.additionalProperty}" here`;
    case 'required':
      return `${where}: "${error.params.missingProperty}" is missing`;
    case 'enum':
      return `${where}: must be one of ${(error.params.allowedValues as unknown[]).join(', ')}`;
    case 'const':
      return `${where}: must be ${JSON.stringify(error.params.allowedValue)}`;
    default:
      return `${where}: ${error.message}`;
  }
}

/**
 * `data` checked against the schema `name`; an issue for each place it fails, at its line. Of
 * the many errors alternatives (`anyOf`) give, only those at the deepest places are kept: they
 * name what is wrong rather than every form the field might have had.
 */
export function schemaIssues(name: SchemaName, loaded: Loaded, file: string): Issue[] {
  const validate = validator(name);
  if (validate(loaded.data)) return [];
  const errors = (validate.errors ?? []).filter((e) => !['anyOf', 'oneOf', 'if', 'allOf'].includes(e.keyword));
  const depth = (e: ErrorObject) => pathOf(e.instancePath).length;
  // The deepest errors under each place where an alternative failed, so two wrong stations both show.
  const kept = errors.filter((e) => !errors.some((other) => depth(other) > depth(e) && other.instancePath.startsWith(e.instancePath + '/')));
  const seen = new Set<string>();
  const issues: Issue[] = [];
  // A station of an unknown kind fails both forms a station has: say so once.
  const station = /\/(stations\/\d+|further\/\d+|instead)$/;
  const unknown = new Map<string, string>();
  for (const e of kept) if (e.keyword === 'additionalProperties' && station.test(e.instancePath)) unknown.set(e.instancePath, String(e.params.additionalProperty));
  for (const error of kept.length ? kept : (validate.errors ?? [])) {
    const kind = unknown.get(error.instancePath);
    const message = kind ? `${error.instancePath.slice(1).replace(/\//g, '.')}: "${kind}" is no station kind this app knows` : say(error);
    if (seen.has(message)) continue;
    seen.add(message);
    issues.push({ file, line: loaded.lineOf(pathOf(error.instancePath)), message });
  }
  return issues;
}

/** `data` valid against the schema `name`, as the app checks a fetched pack again. */
export const isValid = (name: SchemaName, data: unknown) => validator(name)(data) as boolean;
