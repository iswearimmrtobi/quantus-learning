import { describe, expect, it } from 'vitest';
import { letterOf, plainName, splitLine } from './lines';

describe('typed lines', () => {
  it('splits a line at its one = outside braces', () => {
    expect(splitLine('U_q = 10\\,\\mathrm{V}')).toEqual({ name: 'U_q', value: '10\\,\\mathrm{V}' });
    expect(splitLine('U_{\\mathrm{Kl}}=11{,}5\\,\\mathrm{V}')).toEqual({ name: 'U_{\\mathrm{Kl}}', value: '11{,}5\\,\\mathrm{V}' });
    expect(splitLine('10\\,\\mathrm{V}')).toBeNull();
    expect(splitLine('U = 1 = 2')).toBeNull();
    expect(splitLine('U = ')).toBeNull();
    expect(splitLine('2U = 3V')).toBeNull();
  });

  it('compares names however they are typed', () => {
    expect(plainName('U_{\\mathrm{Kl}}')).toBe('U_Kl');
    expect(plainName('U_{Kl}')).toBe('U_Kl');
    expect(letterOf('R_{i}')).toBe('R');
    expect(letterOf('I')).toBe('I');
  });
});
