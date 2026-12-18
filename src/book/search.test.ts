import { describe, expect, it } from 'vitest';
import { exampleSubject } from './example';
import { subjectBook } from './model';
import { searchBook } from './search';

describe('the search of a book', () => {
  const book = subjectBook(exampleSubject())!;
  const search = (query: string, language: 'de' | 'en' = 'en') => [...searchBook(book, query, language)];

  it('finds topics by title, text, symbol names, formulas and quick checks, in the language read', () => {
    expect(search('electrical power')).toEqual(['power']);
    expect(search('Leistung', 'de')).toEqual(['power']);
    expect(search('Leistung')).toEqual([]);
    expect(search('resistance')).toContain('ohm');
    expect(search('R \\cdot I')).toEqual(['ohm']);
    expect(search('\\frac{U}{R}')).toEqual(['ohm']);
  });

  it('shows every topic for an empty query', () => {
    expect(search('  ')).toHaveLength(book.chapters.flatMap((c) => c.topics).length);
  });
});
