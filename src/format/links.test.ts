// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readPack, type PackFiles } from './build';
import { edit, examplePack, filesOf } from './example-pack';
import { latexError, mathIn } from './latex';
import { linkTargets } from './links';

const build = (files: PackFiles, others?: Record<string, string[]>) => readPack(files, 'electrical', others);
const lesson = (change: (text: string) => string) => edit(examplePack(), 'lessons/ohm.yaml', change);

describe('LaTeX, rendered by KaTeX at build time', () => {
  it('renders what the texts write, with \\sym and \\val', () => {
    expect(latexError('\\sym{i} = \\frac{\\sym{u}}{\\sym{r}}')).toBeUndefined();
    expect(latexError('R_1 = \\val{r1}')).toBeUndefined();
    expect(latexError('\\frac{U}{R')).toMatch(/expected '}'/i);
    expect(mathIn('Bei $U$ und $$5 und $I = \\frac{U}{R}$.')).toEqual(['U', 'I = \\frac{U}{R}']);
  });

  it('fails the build on LaTeX that does not render, in texts, lessons, chapters and the Markdown', () => {
    const texts = edit(examplePack(), 'locales/en.yaml', (t) => t.replace("solution: $\\sym{r}$ stays", "solution: $\\sym{r$ stays"));
    expect(build(texts).errors).toEqual([{ file: 'locales/en.yaml', line: expect.any(Number), message: expect.stringContaining('LaTeX that does not render: \\sym{r') }]);
    expect(build(lesson((t) => t.replace('symbol: R }', 'symbol: "R_{" }'))).errors).toEqual([{ file: 'lessons/ohm.yaml', line: 24, message: expect.stringContaining('LaTeX that does not render: R_{') }]);
    const chapter = edit(examplePack(), 'book/basic-circuit.yaml', (t) => t.replace('law:     { formula: U = R \\cdot I, card: true }', 'law:     { formula: U = R \\cdots I \\badmacro, card: true }'));
    expect(build(chapter).errors).toEqual([{ file: 'book/basic-circuit.yaml', line: 7, message: expect.stringContaining('\\badmacro') }]);
    const markdown = edit(examplePack(), 'book/de/basic-circuit.md', (t) => t.replace('Je größer $R$', 'Je größer $R^$'));
    expect(build(markdown).errors).toEqual([{ file: 'book/de/basic-circuit.md', line: 15, message: expect.stringContaining('R^') }]);
  });
});

describe('links', () => {
  it('lead to a topic, an alias or a section of the book', () => {
    expect(build(lesson((t) => t.replace('cards: [quantities, ohm, units]', 'cards: [quantities, ohm#solved-for, node]'))).errors).toEqual([]);
    const broken = build(lesson((t) => t.replace('cards: [quantities, ohm, units]', 'cards: [quantity, ohm#solved, units]')));
    expect(broken.errors).toEqual([
      { file: 'lessons/ohm.yaml', line: 6, message: 'quantity: no topic quantity in the book' },
      { file: 'lessons/ohm.yaml', line: 6, message: 'ohm#solved: the topic ohm has no section {#solved} in book/de/basic-circuit.md' },
      { file: 'lessons/ohm.yaml', line: 6, message: 'ohm#solved: the topic ohm has no section {#solved} in book/en/basic-circuit.md' },
    ]);
  });

  it('are checked in hints, frames, needs and the Markdown', () => {
    expect(build(lesson((t) => t.replace('{ text: hint.law, card: ohm }', '{ text: hint.law, card: ohms }'))).errors).toEqual([{ file: 'lessons/ohm.yaml', line: 60, message: 'ohms: no topic ohms in the book' }]);
    expect(build(lesson((t) => t.replace('frame: source, label: scenario.source, card: quantities', 'frame: source, label: scenario.source, card: source'))).errors[0].message).toBe('source: no topic source in the book');
    expect(build(edit(examplePack(), 'book/basic-circuit.yaml', (t) => t.replace('needs: [quantities]', 'needs: [sizes]'))).errors).toEqual([{ file: 'book/basic-circuit.yaml', line: 5, message: 'sizes: no topic sizes in the book' }]);
    expect(build(edit(examplePack(), 'book/en/basic-circuit.md', (t) => t.replace('[[quantities]]', '[[quantity]]'))).errors).toEqual([{ file: 'book/en/basic-circuit.md', line: expect.any(Number), message: 'quantity: no topic quantity in the book' }]);
  });

  it('refuse an id or alias given twice', () => {
    const files = edit(examplePack(), 'book/basics.yaml', (t) => t.replace('junction: { aliases: [node] }', 'junction: { aliases: [node, ohm] }'));
    expect(build(files).errors).toEqual([{ file: 'book/basic-circuit.yaml', line: 4, message: "the topic id ohm is basics/junction's already" }]);
  });

  it('into another pack are checked when it is built with this one', () => {
    const files = lesson((t) => t.replace('cards: [quantities, ohm, units]', 'cards: [quantities, ohm, units, maths:fractions, app:units]'));
    expect(build(files).warnings).toEqual([{ file: 'lessons/ohm.yaml', line: 6, message: 'maths:fractions: the pack maths is not built with this one, so the link is not checked' }]);
    expect(build(files, { maths: ['fractions'] }).warnings).toEqual([]);
    expect(build(files, { maths: ['equations'] }).errors).toEqual([{ file: 'lessons/ohm.yaml', line: 6, message: 'maths:fractions: the pack maths has no topic fractions' }]);
  });

  it('are offered to other packs: topics, aliases and sections', () => {
    expect(linkTargets(build(examplePack()).read!)).toEqual(['quantities', 'units', 'arrows', 'junction', 'node', 'loop', 'ohm', 'ohm#solved-for', 'power']);
  });

  it('warn of a lesson that links no topic', () => {
    const files = lesson((t) =>
      t
        .replace('cards: [quantities, ohm, units]\n', '')
        .replace(/, card: [a-z]+ \}/g, ' }')
        .replace(/\{ text: ([a-z.0-9-]+) \}/g, '$1'),
    );
    expect(build(files).warnings).toEqual([{ file: 'lessons/ohm.yaml', message: 'the lesson links no topic of the Formelsammlung' }]);
  });

  it('of the spec examples lead where the excerpts reach', () => {
    const { errors } = readPack(filesOf('spec/examples/digital-intro'), 'digital-intro');
    expect(errors.filter((e) => !/family D25/.test(e.message)).map((e) => e.message)).toEqual(['kv-map: no topic kv-map in the book (the pack has no book/)', 'row-index: no topic row-index in the book (the pack has no book/)', 'kv-map: no topic kv-map in the book (the pack has no book/)', 'kv-map: no topic kv-map in the book (the pack has no book/)']);
  });
});
