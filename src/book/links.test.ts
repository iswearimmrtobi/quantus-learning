import { describe, expect, it } from 'vitest';
import { loadEngineNow } from '../test/engine';
import { exampleSubject } from './example';
import { topicLinks } from './links';
import { subjectBook } from './model';

describe('the links around a topic', () => {
  loadEngineNow();
  const subject = exampleSubject();
  const links = topicLinks(subject, subjectBook(subject)!);

  it('names the lessons that link a topic, from the sheet, its stations, hints and frames', () => {
    expect(links.get('ohm')!.lessons.map((l) => l.id)).toEqual(['ohm']);
    expect(links.get('quantities')!.lessons.map((l) => l.id)).toEqual(['intro-marking', 'ohm']);
    expect(links.get('arrows')!.lessons.map((l) => l.id)).toEqual(['intro-marking']);
    expect(links.get('power')!.lessons).toEqual([]);
  });

  it('takes the prerequisites from needs, else from what the lessons build on', () => {
    expect(links.get('ohm')!.needs).toEqual(['quantities']);
    expect(links.get('power')!.needs).toEqual(['ohm']);
    // B1 builds on T3, the Einführung: its topics, less those B1 practises itself.
    expect(links.get('units')!.needs).toEqual(['arrows', 'junction', 'loop']);
    expect(links.get('arrows')!.needs).toEqual([]);
  });

  it('lists the topics whose text links it', () => {
    expect(links.get('quantities')!.linkedFrom).toEqual(['ohm']);
    expect(links.get('ohm')!.linkedFrom).toEqual([]);
  });
});
