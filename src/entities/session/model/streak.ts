export interface CalendarDay {
  date: string;
  active: boolean;
  isToday: boolean;
}

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  practicedToday: boolean;
  totalActiveDays: number;
  last28Days: CalendarDay[];
}

/** Локальная дата формата YYYY-MM-DD (без смещения UTC). */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

/** Считает текущий и лучший стрик дней подряд, а также сетку последних 28 дней. */
export function computeStreakStats(
  activityDates: string[],
  now: Date = new Date()
): StreakStats {
  const validSet = new Set(
    activityDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getLocalDateKey(addDays(now, -1));
  const practicedToday = validSet.has(todayKey);

  // Текущий стрик: считаем от сегодня, либо от вчера (если сегодня ещё не занимался)
  let currentStreak = 0;
  let cursorOffset = practicedToday ? 0 : validSet.has(yesterdayKey) ? -1 : 1;
  if (cursorOffset <= 0) {
    while (validSet.has(getLocalDateKey(addDays(now, cursorOffset)))) {
      currentStreak += 1;
      cursorOffset -= 1;
    }
  }

  // Лучший стрик за всё время
  const sorted = Array.from(validSet).sort();
  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    if (i === 0) {
      run = 1;
    } else {
      const prev = new Date(`${sorted[i - 1]}T00:00:00`);
      const curr = new Date(`${sorted[i]}T00:00:00`);
      const diffDays = Math.round(
        (curr.getTime() - prev.getTime()) / 86_400_000
      );
      run = diffDays === 1 ? run + 1 : 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  // Календарь последних 28 дней (4 недели)
  const last28Days: CalendarDay[] = [];
  for (let i = 27; i >= 0; i -= 1) {
    const key = getLocalDateKey(addDays(now, -i));
    last28Days.push({
      date: key,
      active: validSet.has(key),
      isToday: i === 0,
    });
  }

  return {
    currentStreak,
    bestStreak,
    practicedToday,
    totalActiveDays: validSet.size,
    last28Days,
  };
}
