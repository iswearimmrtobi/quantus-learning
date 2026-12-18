// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readPack } from './build';
import { edit, examplePack, filesOf } from './example-pack';

/** The errors of the build but the missing texts, which locales.test.ts covers. */
const errorsOf = (files: Parameters<typeof readPack>[0]) => readPack(files, 'electrical').errors.filter((e) => !/^the text .* is missing/.test(e.message));

describe('the pack build reads a pack', () => {
  it('reads every file of the example', () => {
    const { read, errors } = readPack(examplePack(), 'electrical');
    expect(errors).toEqual([]);
    expect(Object.keys(read!.lessons)).toEqual(['ohm']);
    expect(Object.keys(read!.einfuehrung)).toEqual(['intro-marking']);
    expect(Object.keys(read!.locales)).toEqual(['de', 'en']);
    expect(Object.keys(read!.tables)).toEqual(['materials']);
    expect(Object.keys(read!.book!.chapters)).toEqual(['basics', 'basic-circuit']);
    expect(Object.keys(read!.book!.markdown['basic-circuit'])).toEqual(['de', 'en']);
  });

  it('refuses a pack.yaml of another format or another id', () => {
    expect(errorsOf(edit(examplePack(), 'pack.yaml', (t) => t.replace('format: 2', 'format: 3')))).toEqual([{ file: 'pack.yaml', line: 2, message: 'format: must be 2' }]);
    expect(readPack(examplePack(), 'elektro').errors[0].message).toMatch(/folder is "elektro"/);
    expect(errorsOf(edit(examplePack(), 'pack.yaml', (t) => t.replace('fallback: de', 'fallback: fr')))[0]).toMatchObject({ line: 6, message: expect.stringContaining('not one of the languages') });
  });

  it('checks each file against its schema, at the line', () => {
    const files = edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('      - own\n', '      - own\n      - guess: { id: x }\n'));
    expect(errorsOf(files)).toEqual([{ file: 'lessons/ohm.yaml', line: 65, message: 'parts.1.stations.3: "guess" is no station kind this app knows' }]);
    const hints = edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('            - formula\n', ''));
    expect(errorsOf(hints).map((e) => e.message).join('\n')).toMatch(/hints: must NOT have fewer than 3 items/);
  });

  it('lists every lesson file in pack.yaml, and has a file for every id listed', () => {
    const extra = { ...examplePack(), 'lessons/power.yaml': 'id: power\n' };
    expect(errorsOf(extra)).toContainEqual({ file: 'lessons/power.yaml', message: 'not listed under lessons in pack.yaml' });
    const missing = edit(examplePack(), 'pack.yaml', (t) => t.replace('lessons: [ohm]', 'lessons: [ohm, power]'));
    expect(errorsOf(missing)).toEqual([{ file: 'pack.yaml', line: 9, message: 'lessons lists "power", but there is no lessons/power.yaml' }]);
    const renamed = edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('id: ohm', 'id: ohms'));
    expect(errorsOf(renamed)).toEqual([{ file: 'lessons/ohm.yaml', line: 4, message: 'the id is "ohms", but the file is ohm.yaml' }]);
  });

  it('refuses broken ranges and restricted YAML with their line', () => {
    const range = edit(examplePack(), 'lessons/ohm.yaml', (t) => t.replace('current: 1..4 step 0.5', 'current: 1..4 step 0.7'));
    expect(errorsOf(range)).toEqual([{ file: 'lessons/ohm.yaml', line: 14, message: expect.stringContaining('does not divide') }]);
    const alias = edit(examplePack(), 'tables/materials.yaml', (t) => t.replace('steel:     { rho: 0.13,   alpha: 0.0050 }', 'steel: &s { rho: 0.13, alpha: 0.0050 }'));
    expect(errorsOf(alias)).toEqual([{ file: 'tables/materials.yaml', line: 7, message: expect.stringContaining('anchor') }]);
  });

  it('checks families, builds-on and milestones', () => {
    const files = edit(examplePack(), 'pack.yaml', (t) => t.replace('B1: [T3]', 'B1: [B0]'));
    expect(errorsOf(files)).toEqual([{ file: 'pack.yaml', line: 11, message: 'no lesson of the pack is of the family B0' }]);
    const twice = edit(examplePack(), 'einfuehrung/intro-marking.yaml', (t) => t.replace('family: T3', 'family: B1'));
    expect(errorsOf(twice).map((e) => e.message)).toContain("the family B1 is einfuehrung/intro-marking.yaml's too");
  });

  it('checks that after and spotlights name stations of the lesson', () => {
    const files = edit(examplePack(), 'einfuehrung/intro-marking.yaml', (t) => t.replace('after: [junctions]', 'after: [nodes]').replace('    loop-signs:\n', '    loop-sign:\n'));
    expect(errorsOf(files).map((e) => e.message)).toEqual(['after names "nodes", which is no station of the lesson', 'a spotlight names "loop-sign", which is no station of the lesson']);
  });

  it('checks every station a switch of after names', () => {
    const files = edit(examplePack(), 'einfuehrung/intro-marking.yaml', (t) => t.replace('after: [junctions]', 'after: { by: variant, any: [junctions], else: [nodes] }'));
    expect(errorsOf(files)).toEqual([expect.objectContaining({ message: 'after names "nodes", which is no station of the lesson' })]);
  });

  it("checks a part's scenario of its lesson by id, and binds the part's own values", () => {
    const files = {
      ...examplePack(),
      'pack.yaml': String(examplePack()['pack.yaml']) + 'exams: [check]\n',
      'exams/check.yaml': `id: check
parts:
  a: { lesson: ohm, variant: ui, scenario: kettle, stations: [given] }
  b:
    lesson: ohm
    variant: ur
    scenario: toaster
    values: { r_cord: { is: 0, unit: Ω } }
    with: { r_cord: a.r, cord: a.r }
    stations: [given]
`,
    };
    expect(errorsOf(files).map((e) => `${e.line}: ${e.message}`)).toEqual([
      '3: the lesson ohm has no scenario "kettle"',
      '9: the lesson ohm has no value "cord"',
    ]);
  });

  it('checks the parts of an exam against their lessons', () => {
    const files = {
      ...examplePack(),
      'pack.yaml': String(examplePack()['pack.yaml']) + 'exams: [check]\n',
      'exams/check.yaml': `id: check
values:
  t: { draw: 1..3 }
parts:
  a: { lesson: ohm, variant: ui, stations: [given, asked, asks, double] }
  b:
    lesson: ohm
    variant: [ur, iu]
    with: { u: a.u, i: exam.t, r: a.x }
    carry: { lower: a.double, double: a.given, i: a.asks }
    continues: c
    stations: [given, lower, power]
    scenario: { voltages: [12], current: 1..2, colour: red }
  c: { same: a, stations: [own] }
  d: { lesson: power, stations: [given] }
`,
    };
    expect(errorsOf(files).map((e) => `${e.line}: ${e.message}`)).toEqual([
      '11: continues names "c", which is no earlier part',
      '8: the lesson ohm has no variant "iu"; it has ui, ur, ir',
      '12: the lesson ohm has no station "power"',
      '9: part a (ohm) has no value "x"',
      '10: lower is in V, but the station double of part a asks A',
      '10: the lesson ohm has no value "double"',
      '10: part a has no value station "given"',
      '10: i is in A, but the station asks of part a asks Ω',
      '13: the scenarios of ohm have no field "colour"',
      '15: no lesson "power" in the pack',
    ]);
  });
});

describe('the spec examples', () => {
  it('read as packs, but for what their excerpts lack', () => {
    const { errors } = readPack(filesOf('spec/examples/digital-intro'), 'digital-intro');
    expect(errors.filter((e) => !/no topic/.test(e.message))).toEqual([{ file: 'pack.yaml', line: 11, message: 'no lesson of the pack is of the family D25' }]);
  });
});

describe('the diagrams of the book', () => {
  /** The example with a diagram in the topic quantities, placed in both languages. */
  const withDiagram = (diagram: string) => {
    let files = edit(examplePack(), 'book/basics.yaml', (t) => t.replace('  quantities: {}', `  quantities:\n    blocks:\n      chain:\n        diagram: ${diagram}`));
    for (const language of ['de', 'en']) files = edit(files, `book/${language}/basics.md`, (t) => t.replace('{#quantities}\n\n…\n', '{#quantities}\n\n…\n\n{{chain}}\n'));
    return files;
  };

  it('takes boxes in cells of their own and arrows between them', () => {
    expect(errorsOf(withDiagram('{ boxes: [{ id: a, at: [0, 0], text: a }, { id: b, at: [1, 0], text: b }], arrows: [{ from: a, to: b }] }'))).toEqual([]);
  });

  it('refuses two boxes in one cell, a box twice, and an arrow to no box', () => {
    const messages = errorsOf(withDiagram('{ boxes: [{ id: a, at: [0, 0], text: a }, { id: a, at: [0, 0], text: b }], arrows: [{ from: a, to: c }] }')).map((e) => e.message);
    expect(messages).toEqual([
      'two boxes of the diagram chain are called a',
      'the boxes a and a of the diagram chain stand in the same cell [0,0]',
      'an arrow of the diagram chain names the box "c", which it has not',
    ]);
  });
});
