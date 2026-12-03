import { describe, expect, it } from 'vitest';
import { clock, protocolText, rowStatus } from './protocol';

describe('protocol', () => {
  it('writes the time as minutes and seconds', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(65)).toBe('1:05');
    expect(clock(3601.7)).toBe('60:01');
  });

  it('says "started" for an open station worked on', () => {
    expect(rowStatus('open', 0, 0)).toBe('open');
    expect(rowStatus('open', 1, 0)).toBe('started');
    expect(rowStatus('open', 0, 2)).toBe('started');
    expect(rowStatus('solved', 2, 1)).toBe('solved');
    expect(rowStatus('open', 0, 0, true)).toBe('optional');
    expect(rowStatus('locked', 0, 0, true)).toBe('optional');
    expect(rowStatus('solved', 0, 0, true)).toBe('solved');
  });

  it('writes a line per station', () => {
    const t = (key: string, values: Record<string, string> = {}) => `${key}(${Object.values(values).join('|')})`;
    const text = protocolText(
      { title: 'Sheet', seconds: 90, checked: 3, right: 1, rows: [{ number: 1, title: 'Current through $R_1$', status: 'solved', tries: 2, hints: 1, warnings: 1 }] },
      t,
    );
    expect(text.split('\n')).toEqual([
      'Sheet',
      'protocol.time(1:30)',
      'protocol.checked(3|1)',
      'protocol.row(1|Current through R_1|protocol.status.solved()|2|1|1)',
    ]);
  });
});
