import { describe, expect, it } from 'vitest';
import type { Station, Worksheet } from '../worksheet/model';
import type { Exam } from '@sdk/exam';
import { askedOnly, examPart, examSheet } from '@sdk/exam';
import { startDrawing } from './start';
import { DRAW_ID } from '../worksheet/draw';
import { FRESH } from '../worksheet/state';

const station = (id: string, after?: string[], type: 'value' | 'model' = 'value'): Station => ({
  id,
  kind: type === 'model' ? 'A1' : 'A10',
  title: { en: id },
  question: { en: id },
  check: type === 'model' ? { type: 'model', frame: 'f', options: [] } : { type: 'value', expected: '1V' },
  hints: [{ text: { en: '' } }, { text: { en: '' } }, { text: { en: '' } }],
  solution: { en: '' },
  ...(after ? { after } : {}),
});

const sheet: Worksheet = {
  id: 'sheet',
  family: 'B6',
  title: { en: 'Sheet' },
  intro: { en: '' },
  scenario: { en: 'Story.' },
  figure: { kind: 'circuit', circuit: [], frames: [], caption: { en: '' } },
  parts: [
    { title: { en: 'a)' }, task: { en: 'Sketch.' }, stations: [station('given'), station('model', undefined, 'model'), station('why', ['model'])] },
    { title: { en: 'b)' }, task: { en: 'Calculate.' }, stations: [station('arrows', ['model']), station('inner', ['arrows', 'given']), station('load', ['inner'])] },
  ],
  further: [station('fuse', ['load'])],
  cards: [],
};

describe('examSheet', () => {
  it('keeps the stations named, the models, in order, in one part with the exam’s task', () => {
    const task = { en: 'Model the battery.' };
    const exam = examSheet(sheet, ['inner', 'fuse', 'given'], task);
    expect(exam.parts).toHaveLength(1);
    expect(exam.parts[0].task).toEqual(task);
    expect(exam.parts[0].title).toEqual(task);
    expect(exam.parts[0].stations.map((s) => s.id)).toEqual(['given', 'model', 'inner', 'fuse']);
    expect(exam.further).toEqual([]);
  });

  it('lets a station wait for the stations kept, through those left out', () => {
    const stations = examSheet(sheet, ['inner', 'load', 'given'], { en: '' }).parts[0].stations;
    // inner waited for arrows (left out), which waited for the model.
    expect(stations.find((s) => s.id === 'inner')!.after).toEqual(['model', 'given']);
    expect(stations.find((s) => s.id === 'load')!.after).toEqual(['inner']);
    expect(examSheet(sheet, ['fuse'], { en: '' }).parts[0].stations.find((s) => s.id === 'fuse')!.after).toEqual(['model']);
  });

  it('names a station the worksheet does not have', () => {
    expect(() => examSheet(sheet, ['nothing'], { en: '' })).toThrow(/nothing/);
  });
});

describe('examPart', () => {
  it('opens the parts its carries set', () => {
    const part = examPart('b', { en: 'Cable.' }, { ...sheet, figure: { ...sheet.figure!, open: ['R1'] } }, ['given'], { carries: [{ from: 0, station: 'load', element: 'RL', field: 'r' }] });
    expect(part.letter).toBe('b');
    expect(part.worksheet.parts[0].title).toEqual({ en: 'Part b)', de: 'Teil b)' });
    expect(part.worksheet.figure!.open).toEqual(['R1', 'RL']);
    expect(part.carries).toHaveLength(1);
  });

  it('carries nothing by default', () => {
    const part = examPart('a', { en: '' }, sheet, ['given']);
    expect(part.carries).toBeUndefined();
    expect(part.worksheet.figure!.open).toBeUndefined();
  });
});

describe('an exam part without a figure', () => {
  const { figure: _figure, ...plain } = sheet;
  const asked: Station = { ...station('asked'), kind: 'A28', check: { type: 'asked', quantities: [{ id: 'U', symbol: 'U' }, { id: 'I', symbol: 'I' }] } };

  it('keeps no model of a circuit it does not have', () => {
    expect(examSheet(plain, ['given'], { en: '' }).parts[0].stations.map((s) => s.id)).toEqual(['given']);
  });

  it('asks only the quantities its task asks, and a sheet without Gesucht stays as it is', () => {
    const withAsked = { ...plain, parts: [{ title: { en: 'a)' }, stations: [asked, station('given')] }] };
    const only = askedOnly(withAsked, ['I']).parts[0].stations[0].check;
    expect(only.type === 'asked' && only.quantities.map((q) => q.id)).toEqual(['I']);
    expect(() => askedOnly(withAsked, ['P'])).toThrow(/P/);
    expect(askedOnly(plain, ['I'])).toBe(plain);
    expect(() => examPart('a', { en: '' }, plain, ['given'], { asked: ['I'] })).not.toThrow();
  });

  it('starts no drawing from an earlier part', () => {
    const exam: Exam = { id: 'e', title: { en: '' }, scenario: { en: '' }, parts: [examPart('a', { en: '' }, plain, ['given']), { ...examPart('b', { en: '' }, plain, ['given']), startsFrom: 0 }] };
    expect(startDrawing(exam, 1, [{ [DRAW_ID]: { ...FRESH, answer: { elements: [], frames: [] } } }], 'en')).toBeNull();
  });
});
