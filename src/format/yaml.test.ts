// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { IssueError } from './issues';
import { loadYaml } from './yaml';

const refusal = (text: string) => {
  try {
    loadYaml(text, 'lessons/x.yaml');
  } catch (error) {
    if (error instanceof IssueError) return error.issue;
    throw error;
  }
  throw new Error('loaded');
};

describe('restricted YAML', () => {
  it('reads the core schema: no stays a string, numbers and flags are themselves', () => {
    expect(loadYaml('a: no\nb: yes\nc: true\nd: 0.5\ne: 4.7e3\nf: 012\n', 'x.yaml').data).toEqual({ a: 'no', b: 'yes', c: true, d: 0.5, e: 4700, f: 12 });
  });

  it('refuses anchors, aliases, tags, merge keys and directives, with their line', () => {
    expect(refusal('a: 1\nb: &x 2\n')).toMatchObject({ file: 'lessons/x.yaml', line: 2, message: expect.stringContaining('anchor') });
    expect(refusal('a: 1\nb: *x\n').message).toMatch(/alias|anchor/);
    expect(refusal('a: 1\n\nb: !!str 2\n')).toMatchObject({ line: 3, message: expect.stringContaining('tag') });
    expect(refusal('a:\n  <<: { b: 1 }\n')).toMatchObject({ line: 2, message: expect.stringContaining('merge key') });
    expect(refusal('%YAML 1.1\n---\na: 1\n')).toMatchObject({ line: 1 });
  });

  it('refuses a key twice and broken YAML, with the line', () => {
    expect(refusal('a: 1\nb: 2\na: 3\n')).toMatchObject({ line: 3 });
    expect(refusal('a: 1\nb: [1, 2\n').line).toBeGreaterThanOrEqual(2);
    expect(refusal('a: 1\n---\nb: 2\n').message).toBeTruthy();
  });

  it('finds the line of a place in the data, or of the nearest above it', () => {
    const { lineOf } = loadYaml('id: ohm\nparts:\n  - title: a\n    stations:\n      - given: [u]\n      - own\n', 'x.yaml');
    expect(lineOf([])).toBe(1);
    expect(lineOf(['parts'])).toBe(2);
    expect(lineOf(['parts', 0, 'stations', 1])).toBe(6);
    expect(lineOf(['parts', 0, 'stations', 0, 'given', 0])).toBe(5);
    expect(lineOf(['parts', 0, 'nothing', 3])).toBe(3);
  });
});
