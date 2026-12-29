import { afterEach, expect, test, vi } from 'vitest';
import { todayNumber } from './useToday.js';

afterEach(() => vi.useRealTimers());

test.each([
  // January 1, 2027 is day 739982. See dates.test.js.
  [[2027, 0, 1], 739982],
  // 31 + 28 + 13 days later.
  [[2027, 2, 14], 740054],
  [[2027, 11, 31], 740346],
])(
  'AC-32: on %j today is day %i, from midnight to midnight',
  (date, number) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(...date, 0, 0, 0));
    expect(todayNumber()).toBe(number);
    vi.setSystemTime(new Date(...date, 23, 59, 59));
    expect(todayNumber()).toBe(number);
  },
);
