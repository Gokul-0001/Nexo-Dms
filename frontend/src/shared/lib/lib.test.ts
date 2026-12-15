import { describe, expect, it } from 'vitest';
import { csv } from './csv';
import { addDays, addHours, durationText, toISO } from './dates';
import { money, uid } from './format';
import { cn } from './cn';

describe('dates', () => {
  it('toISO uses local time as YYYY-MM-DDTHH:mm', () => {
    expect(toISO(new Date(2026, 11, 5, 9, 7))).toBe('2026-12-05T09:07');
  });
  it('addDays keeps the format of the input', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-12-30T10:00', 1)).toBe('2026-12-31T10:00');
  });
  it('addHours rolls over midnight', () => {
    expect(addHours('2026-12-14T23:00', 2)).toBe('2026-12-15T01:00');
  });
  it('durationText is short and readable', () => {
    expect(durationText(20 * 60000)).toBe('20m');
    expect(durationText(5 * 36e5)).toBe('5h');
    expect(durationText(52 * 36e5)).toBe('2d 4h');
    expect(durationText(-48 * 36e5)).toBe('2d');
  });
});

describe('format', () => {
  it('money uses the rupee sign and Indian grouping', () => {
    expect(money(1234567)).toBe('₹12,34,567');
    expect(money(0)).toBe('₹0');
  });
  it('uid is unique and prefixed', () => {
    expect(uid('p')).toMatch(/^p_/);
    expect(uid('p')).not.toBe(uid('p'));
  });
});

describe('csv', () => {
  it('quotes values and escapes quotes', () => {
    expect(
      csv([
        ['a', 'b "c"'],
        [1, 2],
      ]),
    ).toBe('"a","b ""c"""\n"1","2"');
  });
});

describe('cn', () => {
  it('merges conflicting tailwind classes, last wins', () => {
    expect(cn('p-2 text-sm', undefined, 'p-4')).toBe('text-sm p-4');
  });
});
