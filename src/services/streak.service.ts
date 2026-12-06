const pad = (value: number): string => String(value).padStart(2, '0');

export const toLocalDayKey = (date: Date): string => {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const addLocalDays = (date: Date, days: number): Date => {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
};

export const computeCurrentStreak = (
  dayKeys: Iterable<string>,
  now: Date,
): number => {
  const keys = new Set(dayKeys);
  if (keys.size === 0) {
    return 0;
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let cursor: Date;

  if (keys.has(toLocalDayKey(today))) {
    cursor = today;
  } else {
    const yesterday = addLocalDays(today, -1);
    if (!keys.has(toLocalDayKey(yesterday))) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (keys.has(toLocalDayKey(cursor))) {
    streak += 1;
    cursor = addLocalDays(cursor, -1);
  }

  return streak;
};
