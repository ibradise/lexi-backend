import {
  addLocalDays,
  computeCurrentStreak,
  toLocalDayKey,
} from '../../src/services/streak.service';

const day = (year: number, monthIndex: number, dayOfMonth: number): Date =>
  new Date(year, monthIndex, dayOfMonth, 12, 0, 0);

describe('Streak Service', () => {
  describe('toLocalDayKey', () => {
    it('zero-pads the month and day', () => {
      expect(toLocalDayKey(new Date(2024, 0, 5))).toBe('2024-01-05');
    });

    it('maps a late-evening timestamp to its own day', () => {
      expect(toLocalDayKey(new Date(2024, 0, 5, 23, 59, 59))).toBe('2024-01-05');
    });

    it('maps midnight to the new day', () => {
      expect(toLocalDayKey(new Date(2024, 0, 6, 0, 0, 0))).toBe('2024-01-06');
    });
  });

  describe('addLocalDays', () => {
    it('crosses a month boundary', () => {
      expect(toLocalDayKey(addLocalDays(new Date(2024, 0, 31), 1))).toBe(
        '2024-02-01',
      );
    });

    it('crosses a year boundary', () => {
      expect(toLocalDayKey(addLocalDays(new Date(2024, 11, 31), 1))).toBe(
        '2025-01-01',
      );
    });

    it('handles a leap day', () => {
      expect(toLocalDayKey(addLocalDays(new Date(2024, 1, 28), 1))).toBe(
        '2024-02-29',
      );
      expect(toLocalDayKey(addLocalDays(new Date(2024, 1, 29), 1))).toBe(
        '2024-03-01',
      );
    });
  });

  describe('computeCurrentStreak', () => {
    const now = day(2024, 5, 15);

    it('returns 0 with no activity', () => {
      expect(computeCurrentStreak([], now)).toBe(0);
    });

    it('returns 1 when only today has activity', () => {
      expect(computeCurrentStreak(['2024-06-15'], now)).toBe(1);
    });

    it('counts consecutive days ending today', () => {
      expect(
        computeCurrentStreak(
          ['2024-06-15', '2024-06-14', '2024-06-13'],
          now,
        ),
      ).toBe(3);
    });

    it('stays alive when the last activity was yesterday', () => {
      expect(computeCurrentStreak(['2024-06-14', '2024-06-13'], now)).toBe(2);
    });

    it('returns 1 for yesterday only', () => {
      expect(computeCurrentStreak(['2024-06-14'], now)).toBe(1);
    });

    it('stops at the first missing day', () => {
      expect(computeCurrentStreak(['2024-06-15', '2024-06-13'], now)).toBe(1);
      expect(computeCurrentStreak(['2024-06-14', '2024-06-12'], now)).toBe(1);
    });

    it('returns 0 when the last activity is older than yesterday', () => {
      expect(computeCurrentStreak(['2024-06-13'], now)).toBe(0);
    });

    it('counts duplicate days once', () => {
      expect(
        computeCurrentStreak(['2024-06-15', '2024-06-15', '2024-06-14'], now),
      ).toBe(2);
    });

    it('handles the year boundary', () => {
      const newYear = day(2025, 0, 1);
      expect(
        computeCurrentStreak(
          ['2025-01-01', '2024-12-31', '2024-12-30'],
          newYear,
        ),
      ).toBe(3);
    });

    it('handles a leap day', () => {
      const afterLeapDay = day(2024, 2, 1);
      expect(
        computeCurrentStreak(
          ['2024-03-01', '2024-02-29', '2024-02-28'],
          afterLeapDay,
        ),
      ).toBe(3);
    });

    it('is independent of the time of day', () => {
      const startOfDay = new Date(2024, 5, 15, 0, 0, 0);
      const endOfDay = new Date(2024, 5, 15, 23, 59, 59);
      expect(
        computeCurrentStreak(['2024-06-15', '2024-06-14'], startOfDay),
      ).toBe(2);
      expect(
        computeCurrentStreak(['2024-06-15', '2024-06-14'], endOfDay),
      ).toBe(2);
    });
  });
});
