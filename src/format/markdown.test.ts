// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readPack } from './build';
import { edit, examplePack } from './example-pack';
import type { Issue } from './issues';
import { checkChapterMarkdown } from './markdown';

const TOPICS = { ohm: ['law', 'plot'], power: ['law'] };
const GOOD = `# Grundstromkreis

Eine Quelle und eine Last.

## Ohmsches Gesetz {#ohm}

Am **Widerstand**{term} fällt bei {2 A} eine Spannung ab, siehe [[quantities]] und [[power|Leistung]].

{{law}}

### Umgestellt {#solved-for}

\`\`\`side-by-side
{{plot}}
Die Gerade $U = R \\cdot I$.
\`\`\`

## Leistung {#power}

\`\`\`formula card
P = U \\cdot I
\`\`\`

{{law}}

[Mehr](https://de.wikipedia.org/wiki/Leistung)
`;

const check = (source: string, topics: Record<string, string[]> = TOPICS) => {
  const issues: Issue[] = [];
  const text = checkChapterMarkdown(source, 'book/de/x.md', topics, issues);
  return { issues: issues.map((i) => `${i.line ?? '-'}: ${i.message}`), text };
};

describe("the book's Markdown", () => {
  it('reads the title, topics, sections, links, math and inline blocks', () => {
    const { issues, text } = check(GOOD);
    expect(issues).toEqual([]);
    expect(text.title).toBe('Grundstromkreis');
    expect(text.topics).toEqual([
      { id: 'ohm', title: 'Ohmsches Gesetz', sections: ['solved-for'] },
      { id: 'power', title: 'Leistung', sections: [] },
    ]);
    expect(text.links).toEqual([
      { target: 'quantities', line: 7 },
      { target: 'power', line: 7 },
    ]);
    expect(text.math.map((m) => m.tex)).toEqual(['U = R \\cdot I', 'P = U \\cdot I']);
    expect(text.inline).toEqual(['side-by-side', 'formula']);
  });

  it('places every topic in the YAML’s order and every block once', () => {
    expect(check(GOOD.replace('{{plot}}', '{{law}}')).issues).toEqual(['14: {{law}} is placed twice in the topic ohm', '-: the block plot of the topic ohm is not placed ({{plot}})']);
    expect(check(GOOD.replace('{{law}}\n\n###', '{{curve}}\n\n###')).issues).toEqual(['9: {{curve}} is no block of the topic ohm', '-: the block law of the topic ohm is not placed ({{law}})']);
    expect(check(GOOD, { power: ['law'], ohm: ['law', 'plot'] }).issues).toEqual(["-: the topics are not in the YAML's order: power, ohm"]);
    expect(check(GOOD, { ...TOPICS, energy: [] }).issues).toEqual(['-: the topic energy has no heading (## Title {#energy})']);
    expect(check(GOOD.replace('## Leistung {#power}', '## Leistung')).issues).toContain('18: a topic heading names its topic: ## Title {#id}');
  });

  it('refuses raw HTML, images, footnotes, deep headings and links that are not https', () => {
    const bad = GOOD.replace('Eine Quelle und eine Last.', 'Eine <b>Quelle</b>.\n\n<div>x</div>\n\n![Bild](a.png)\n\nText[^1].\n\n#### Tief\n\n[hier](http://example.com)');
    expect(check(bad).issues).toEqual([
      '3: raw HTML; the book is Markdown only',
      '5: raw HTML; the book is Markdown only',
      '7: an image in the Markdown; images are blocks ({{id}} of an image block)',
      '9: a footnote; the book has none',
      '11: a heading ####; the book has headings down to ###',
      '13: a link to "http://example.com"; a link leads outside with https only, and to a topic as [[topic]]',
    ]);
  });

  it('knows the inline blocks, and what each holds', () => {
    expect(check(GOOD.replace('```formula card', '```code')).issues).toContain('20: a fenced block of the kind "code"; the book writes note, pitfall, example, steps, table, formula, side-by-side');
    expect(check(GOOD.replace('```formula card', '```formula big')).issues).toEqual(['20: after the kind only "card" may follow, not "big"']);
    expect(check(GOOD.replace('```formula card\nP = U \\cdot I', '```table\nkein Tisch')).issues).toEqual(['20: a table block holds a pipe table']);
    expect(check(GOOD.replace('```formula card\nP = U \\cdot I', '```steps\n- eins\n- zwei')).issues).toEqual(['20: a steps block holds a numbered list']);
    expect(check(GOOD.replace('```formula card\nP = U \\cdot I', '```table\n| a | b |\n|---|---|\n| 1 | 2 |')).issues).toEqual([]);
  });

  it('reads values with their unit and terms, and nothing else in braces', () => {
    expect(check(GOOD.replace('bei {2 A}', 'bei {2,5 mA} und {0.5 Ω}')).issues).toEqual([]);
    expect(check(GOOD.replace('bei {2 A}', 'bei {zwei Ampere}')).issues).toEqual(['7: {zwei Ampere} is not a value with its unit, as {230 V}']);
    expect(check(GOOD.replace('**Widerstand**{term}', 'Widerstand{term}')).issues).toEqual(['7: {term} follows a word in bold: **Knoten**{term}']);
  });

  it('wants the title first, once', () => {
    expect(check(GOOD.replace('# Grundstromkreis\n', 'Vorweg.\n# Grundstromkreis\n')).issues).toEqual(['2: the title # comes first']);
    expect(check(GOOD.replace('# Grundstromkreis\n', '')).issues).toEqual(['1: the chapter has no title: # Title, first']);
  });

  it('are checked in every language of the pack', () => {
    const { errors } = readPack(edit(examplePack(), 'book/en/basic-circuit.md', (t) => t.replace('{{ui-plot}}', '')), 'electrical');
    expect(errors).toEqual([{ file: 'book/en/basic-circuit.md', message: 'the block ui-plot of the topic ohm is not placed ({{ui-plot}})' }]);
    const files = examplePack();
    delete files['book/en/basic-circuit.md'];
    expect(readPack(files, 'electrical').errors).toEqual([{ file: 'book/en/basic-circuit.md', message: 'the chapter "basic-circuit" has no text in en' }]);
  });
});
