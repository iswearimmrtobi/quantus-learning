import { describe, expect, it } from 'vitest';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import { TWOS_ARITHMETIC } from './generator';

describe('D13 Two’s complement arithmetic and overflow', () => {
  it('overflows for some seeds and not for others', () => {
    const overflows = Array.from({ length: 30 }, (_, k) => makeSheet(TWOS_ARITHMETIC, `d13-${k}`, 'any').parts[1].stations[1].solution!.en!.startsWith('Overflow'));
    expect(overflows).toContain(true);
    expect(overflows).toContain(false);
  });

  it('says the overflow by v, never by c alone', () => {
    for (let k = 0; k < 30; k++) {
      const station = makeSheet(TWOS_ARITHMETIC, `d13-${k}`, 'any').parts[1].stations[1];
      if (station.check.type !== 'choice') throw new Error('No choice.');
      const right = station.check.options.find((o) => o.right)!;
      expect(right.text.en).not.toContain('c = 1');
    }
  });
});

// Every sheet the seeds draw, on every level, solved by the engine; its languages and its
// fingerprints (docs/authoring.md, "Tests"). Add the lesson's own tests above this line.
familyTests(TWOS_ARITHMETIC);
