import { describe, expect, it } from 'vitest';
import { exampleSubject } from './example';
import { glossaryOf, sentencesOf } from './glossary';
import { subjectBook } from './model';

describe('the glossary of a book', () => {
  const book = subjectBook(exampleSubject())!;

  it('has the terms with their sentences, the titles and the symbol names, merged, in alphabetical order', () => {
    const en = glossaryOf(book, 'en');
    expect(en.map((e) => e.label)).toEqual(en.map((e) => e.label).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    expect(en.find((e) => e.label === 'resistor')).toEqual({
      label: 'resistor',
      topic: 'ohm',
      sentence: 'When a current flows through a **resistor**{term}, a voltage drops across it.',
    });
    // A term that is also a symbol's name is one entry, with the symbol.
    expect(en.find((e) => e.label === 'Power')).toMatchObject({ topic: 'power', symbol: 'P', sentence: expect.stringContaining('energy') });
    expect(en.find((e) => e.label === "Ohm's law")).toEqual({ label: "Ohm's law", topic: 'ohm' });
    // A symbol's name points to the first topic with it.
    expect(en.find((e) => e.label === 'voltage')).toEqual({ label: 'voltage', topic: 'ohm', symbol: 'U' });
    expect(en.filter((e) => e.label.toLowerCase() === 'voltage')).toHaveLength(1);
  });

  it('is written in the language read', () => {
    const de = glossaryOf(book, 'de');
    expect(de.find((e) => e.label === 'Widerstand')).toMatchObject({ topic: 'ohm', sentence: expect.stringMatching(/^Fließt durch einen \*\*Widerstand\*\*\{term\} ein Strom/) });
    expect(de.find((e) => e.label === 'Ohmsches Gesetz')).toBeDefined();
  });

  it('cuts sentences outside formulas and values, not after a one-letter abbreviation', () => {
    expect(sentencesOf('Bei {0.5 mA} gilt $a. b$. Zum\nBeispiel z. B. so! Und? Ja')).toEqual(['Bei {0.5 mA} gilt $a. b$.', 'Zum Beispiel z. B. so!', 'Und?', 'Ja']);
  });
});
