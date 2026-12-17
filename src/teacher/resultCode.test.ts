import { describe, expect, it } from 'vitest';
import { decodeResult, encodeResult, findResults, type Result } from './resultCode';

const lesson: Result = {
  task: { kind: 'lesson', subject: 'electrical', id: 'ohm', seed: '9a-B', given: 'measured', level: 2, fingerprint: 'k3j2' },
  name: 'Jürgen Öztürk',
  seconds: 754,
  stations: [
    { status: 'solved', tries: 0, hints: 0, warnings: 0 },
    { status: 'solved', tries: 2, hints: 1, warnings: 1 },
    { status: 'shown', tries: 3, hints: 3, warnings: 0 },
    { status: 'started', tries: 1, hints: 0, warnings: 0 },
    { status: 'open', tries: 0, hints: 0, warnings: 0 },
    { status: 'optional', tries: 0, hints: 0, warnings: 0 },
    { status: 'skipped', tries: 0, hints: 0, warnings: 0 },
    { status: 'locked', tries: 12, hints: 0, warnings: 0 },
  ],
};

const exam: Result = {
  task: { kind: 'exam', subject: 'electrical', id: 'motorhome', seed: 'x', level: 4 },
  parts: [
    { letter: 'a', points: [2, 1, 0] },
    { letter: 'b', points: [] },
  ],
};

describe('result codes', () => {
  it('gives back a lesson\'s result, with a name in umlauts', () => {
    const code = encodeResult(lesson);
    expect(code).toMatch(/^QL1\.[A-Za-z0-9_-]+\.[0-9a-z]+$/);
    expect(decodeResult(code)).toEqual({ code, result: lesson, intact: true });
  });

  it('gives back an exam\'s points, and a practice\'s families', () => {
    expect(decodeResult(encodeResult(exam))!.result).toEqual(exam);
    const practice: Result = { task: { kind: 'lesson', subject: 'electrical', id: 'practice', seed: 's', from: ['B1', 'B4'], level: 1 }, seconds: 0, stations: [] };
    expect(decodeResult(encodeResult(practice))!.result).toEqual(practice);
  });

  it('gives back the mode worked in, and reads codes made before it as a learner\'s', () => {
    expect(decodeResult(encodeResult({ ...lesson, mode: 'teacher' }))!.result.mode).toBe('teacher');
    expect(decodeResult(encodeResult({ ...exam, mode: 'debug' }))!.result.mode).toBe('debug');
    // A code of 12 fields, as made before the mode: the payload without its last field, checked again.
    const payload = encodeResult(lesson).split('.')[1];
    const fields = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as unknown[];
    const old = btoa(JSON.stringify(fields.slice(0, 12))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeResult(`QL1.${old}.x`)!.result).toEqual(lesson);
  });

  it('leaves out an empty name', () => {
    expect(decodeResult(encodeResult({ ...lesson, name: '  ' }))!.result.name).toBeUndefined();
  });

  it('notices a payload edited by hand', () => {
    const code = encodeResult(lesson);
    const [prefix, payload, check] = code.split('.');
    // The payload of another result under this one's check.
    const other = encodeResult({ ...lesson, stations: lesson.stations!.map((s) => ({ ...s, status: 'solved' as const })) }).split('.')[1];
    expect(decodeResult(`${prefix}.${other}.${check}`)!.intact).toBe(false);
    expect(decodeResult(`${prefix}.${payload}.${check === 'a' ? 'b' : 'a'}`)!.intact).toBe(false);
  });

  it('reads nothing from what is no code', () => {
    expect(decodeResult('QL1.abc.def')).toBeNull();
    expect(decodeResult('hello')).toBeNull();
    expect(decodeResult(`QL1.${btoa('[2,"l"]')}.x`)).toBeNull();
  });

  it('finds every code in a text once, between other words', () => {
    const a = encodeResult(lesson);
    const b = encodeResult(exam);
    const mail = `Hallo,\nhier mein Protokoll:\n${a}\n\nund die Prüfung (${b}). Nochmal: ${a}\nQL1.kaputt.x`;
    expect(findResults(mail).map((found) => found.code)).toEqual([a, b]);
  });
});
