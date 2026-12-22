import { describe, expect, it } from 'vitest';
import { formatYearRange, toDateInputValue } from './date';

describe('date utils', () => {
  it('converts strings and Date instances to YYYY-MM-DD', () => {
    expect(toDateInputValue('2024-05-12T10:30:00.000Z')).toBe('2024-05-12');
    expect(toDateInputValue(new Date('2023-01-09T00:00:00.000Z'))).toBe('2023-01-09');
    expect(toDateInputValue(new Date('invalid'))).toBe('');
    expect(toDateInputValue(null)).toBe('');
    expect(toDateInputValue(undefined)).toBe('');
  });

  it('formats year ranges with optional current/present label', () => {
    expect(formatYearRange('2020-01-01', null, true)).toBe('2020 - Present');
    expect(formatYearRange('2020-01-01', null, true, 'Hiện tại')).toBe('2020 - Hiện tại');
    expect(formatYearRange('2018-06-01', '2022-06-01', false)).toBe('2018 - 2022');
    expect(formatYearRange('2019-06-01', null, false)).toBe('2019');
    expect(formatYearRange(null, '2021-06-01', false)).toBe('2021');
    expect(formatYearRange(null, null, false)).toBe('');
  });
});
