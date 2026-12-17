import { isAlias, isMap, isNode, isPair, isScalar, LineCounter, parseDocument, visit, type Document } from 'yaml';
import { IssueError } from './issues';

/** A path into loaded data: map keys and list indices. */
export type DataPath = (string | number)[];

/** A YAML file as loaded: its data, and the line of any place in it. */
export interface Loaded {
  data: unknown;
  /** The line (from 1) of the value at `path`, or of the nearest place above it that exists. */
  lineOf(path: DataPath): number | undefined;
}

/**
 * Loads a file of a pack as YAML restricted (spec/lesson.md § Conventions): YAML 1.2 with the core
 * schema, so `no` stays a string; one document; no anchors, aliases, merge keys, tags or
 * directives; no key twice. Anything else throws an IssueError naming `file` and the line.
 */
export function loadYaml(text: string, file: string): Loaded {
  const lines = new LineCounter();
  const doc = parseDocument(text, { schema: 'core', version: '1.2', merge: false, uniqueKeys: true, lineCounter: lines, prettyErrors: false });
  const lineAt = (offset: number) => lines.linePos(offset).line;
  const refuse = (offset: number | undefined, message: string): never => {
    throw new IssueError({ file, line: offset === undefined ? undefined : lineAt(offset), message });
  };
  const [error] = doc.errors;
  if (error) refuse(error.pos[0], error.message.split('\n')[0]);
  const directive = /^%/m.exec(text);
  if (directive) refuse(directive.index, 'a YAML directive; a pack file has none');
  visit(doc, (_, node) => {
    if (isAlias(node)) refuse(node.range?.[0], `an alias (*${node.source}); write the value out`);
    if (isNode(node) && node.anchor) refuse(node.range?.[0], `an anchor (&${node.anchor}); write the value out where it is used`);
    if (isNode(node) && node.tag) refuse(node.range?.[0], `a tag (${node.tag}); YAML tags are not used in a pack`);
    if (isPair(node) && isScalar(node.key) && node.key.value === '<<') refuse(node.key.range?.[0], 'a merge key (<<); write the keys out');
  });
  return { data: doc.toJS(), lineOf: (path) => lineOfPath(doc, path, lineAt) };
}

function lineOfPath(doc: Document, path: DataPath, lineAt: (offset: number) => number): number | undefined {
  // The deepest node along the path that exists: a key's line for a map entry.
  let node: unknown = doc.contents;
  let line = isNode(node) && node.range ? lineAt(node.range[0]) : undefined;
  for (const step of path) {
    if (isMap(node)) {
      const pair = node.items.find((item) => isScalar(item.key) && String(item.key.value) === String(step));
      if (!pair) break;
      if (isNode(pair.key) && pair.key.range) line = lineAt(pair.key.range[0]);
      node = pair.value;
    } else if (isNode(node) && 'items' in node && Array.isArray(node.items) && typeof step === 'number') {
      node = node.items[step];
      if (!isNode(node)) break;
      if (node.range) line = lineAt(node.range[0]);
    } else break;
  }
  return line;
}
