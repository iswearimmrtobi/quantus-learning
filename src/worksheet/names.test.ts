import { describe, expect, it } from 'vitest';
import { FRESH } from './state';
import { Random } from '@sdk/random';
import { makeRealSource } from '../../content/electrical/real-source/generator';
import { aliases, learnerNames, partNames, withNames } from './names';

describe('the learner\'s names', () => {
  it('are taken from the right answers of solved stations', () => {
    const states = {
      given: { ...FRESH, solved: true, verdict: { kind: 'right' as const, names: { Uq: 'U_0', I: 'I' } } },
      asked: { ...FRESH, verdict: { kind: 'right' as const, names: { P: 'P_L' } } },
    };
    expect(learnerNames(states)).toEqual({ Uq: 'U_0', I: 'I' });
  });

  it('stand in texts where \\sym{key} is written', () => {
    expect(withNames('$\\sym{Uq} = \\sym{I} \\cdot R_i$', { Uq: 'U_0', I: 'I' })).toBe('${U_0} = {I} \\cdot R_i$');
    expect(withNames('$\\sym{x}$', {})).toBe('${x}$');
  });

  it('stand for the figure\'s in equations', () => {
    expect(aliases({ Uq: 'U_q', I: 'I', Ukl: 'U_{\\mathrm{Kl}}' }, { Uq: 'U_0', I: 'I', Ukl: 'U_{Kl}' })).toEqual({ U_0: 'U_q' });
  });

  it('name the figure\'s parts whose own values they are', () => {
    const sheet = makeRealSource(new Random('names'), 'terminal');
    // The inner resistance and the source voltage are parts' own values; the current is no part's.
    expect(partNames(sheet, { Ri: 'R_i', Uq: 'U_0', I: 'I_L' })).toEqual({ Ri: 'R_i', Uq: 'U_0' });
  });
});
