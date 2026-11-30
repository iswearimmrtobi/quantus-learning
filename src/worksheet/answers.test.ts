import { describe, expect, it } from 'vitest';
import { emptyAnswer, ready } from './answers';
import type { Check } from './model';

const value: Check = { type: 'value', part: 'R1', quantity: 'current' };
const own: Check = { type: 'own' };

describe('answers', () => {
  it('start empty and are ready once filled', () => {
    expect(ready(value, emptyAnswer(value))).toBe(false);
    expect(ready(value, '2V')).toBe(true);
    expect(ready(own, emptyAnswer(own))).toBe(false);
    expect(ready(own, { part: 'R1', quantity: 'voltage', value: '2V' })).toBe(true);
  });
});
