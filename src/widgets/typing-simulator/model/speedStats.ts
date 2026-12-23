/** Итог проверки скорости: всё, что показываем ученику. */
export interface SpeedStats {
  /** Верно напечатанных символов */
  chars: number;
  /** Верно напечатанных слов целиком */
  words: number;
  /** Сколько секунд прошло (с десятыми) */
  seconds: number;
  charsPerMin: number;
  wordsPerMin: number;
  /** Точность по нажатиям, % */
  accuracy: number;
}

/** Точка графика скорости по секундам заезда. */
export interface SpeedTimelinePoint {
  /** Секунда от старта (1, 2, 3...) */
  second: number;
  /** Мгновенная/интервальная скорость в букв/мин */
  cpm: number;
  /** Мгновенная/интервальная скорость в слов/мин */
  wpm: number;
  /** Количество опечаток за эту секунду */
  errors: number;
}

/** Событие нажатия клавиши во время теста скорости. */
export interface SpeedKeyEvent {
  expected: string;
  correct: boolean;
  /** Задержка с предыдущего нажатия, мс */
  deltaMs: number;
  /** Время с начала заезда, мс */
  atMs: number;
}

/** Проблемная клавиша (где чаще всего ошибался или тормозил). */
export interface CharBottleneck {
  char: string;
  label: string;
  mistakes: number;
  avgMs: number;
  count: number;
}

/** Самая заметная просадка скорости на графике. */
export interface SpeedDipSummary {
  second: number;
  cpm: number;
  wpm: number;
  errors: number;
  dropPercent: number;
}

/** Достижение / награда за конкретный заезд. */
export interface SpeedRunBadge {
  id: string;
  title: string;
  desc: string;
  tone: "warning" | "success" | "accent";
}

/** Сколько символов напечатано верно (по позициям). */
export function countCorrectChars(typed: string, target: string): number {
  let correct = 0;
  const len = Math.min(typed.length, target.length);
  for (let i = 0; i < len; i++) if (typed[i] === target[i]) correct++;
  return correct;
}

/** Сколько слов текста напечатано целиком и без ошибок. Недопечатанное слово не считается. */
export function countCorrectWords(typed: string, target: string): number {
  let count = 0;
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(target))) {
    const end = m.index + m[0].length;
    if (typed.length < end) break;
    if (typed.slice(m.index, end) === m[0]) count++;
  }
  return count;
}

export function computeSpeedStats(input: {
  typed: string;
  target: string;
  totalKeystrokes: number;
  correctKeystrokes: number;
  elapsedMs: number;
}): SpeedStats {
  const { typed, target, totalKeystrokes, correctKeystrokes, elapsedMs } = input;
  const sec = Math.max(0.5, elapsedMs / 1000);
  const chars = countCorrectChars(typed, target);
  const words = countCorrectWords(typed, target);
  return {
    chars,
    words,
    seconds: Math.round(sec * 10) / 10,
    charsPerMin: Math.round((chars / sec) * 60),
    wordsPerMin: Math.round((words / sec) * 60),
    accuracy:
      totalKeystrokes > 0
        ? Math.round((correctKeystrokes / totalKeystrokes) * 100)
        : 100,
  };
}

/**
 * Строит посекундный график скорости и ошибок по массиву событий нажатий.
 * Для сглаживания резких пиков на 1-секундных интервалах использует окно 2 сек.
 */
export function buildSpeedTimeline(
  events: SpeedKeyEvent[],
  totalElapsedMs: number
): SpeedTimelinePoint[] {
  const totalSec = Math.max(1, Math.ceil(totalElapsedMs / 1000));
  if (events.length === 0) return [];

  const points: SpeedTimelinePoint[] = [];
  for (let sec = 1; sec <= totalSec; sec += 1) {
    const windowEndMs = Math.min(sec * 1000, totalElapsedMs);
    const windowStartMs = Math.max(0, windowEndMs - 2000);
    const windowDurationSec = Math.max(0.5, (windowEndMs - windowStartMs) / 1000);

    const bucketStartMs = (sec - 1) * 1000;
    const bucketEndMs = sec * 1000;

    let correctInWindow = 0;
    let errorsInBucket = 0;

    for (const ev of events) {
      if (ev.atMs >= windowStartMs && ev.atMs <= windowEndMs && ev.correct) {
        correctInWindow += 1;
      }
      if (ev.atMs >= bucketStartMs && ev.atMs < bucketEndMs && !ev.correct) {
        errorsInBucket += 1;
      }
    }

    const cpm = Math.round((correctInWindow / windowDurationSec) * 60);
    const wpm = Math.round(cpm / 5);
    points.push({ second: sec, cpm, wpm, errors: errorsInBucket });
  }

  return points;
}

/** Вычисляет стабильность темпа (0..100%) и самую сильную просадку скорости. */
export function analyzeSpeedTimeline(
  timeline: SpeedTimelinePoint[],
  avgCpm: number
): { consistency: number; worstDip: SpeedDipSummary | null } {
  if (timeline.length < 2 || avgCpm <= 0) {
    return { consistency: 100, worstDip: null };
  }

  // Пропускаем самую первую секунду разгона при поиске просадки (если заезд >= 3 сек)
  const candidates = timeline.length >= 3 ? timeline.slice(1) : timeline;

  let worst: SpeedTimelinePoint | null = null;
  let sumAbsDev = 0;

  for (const pt of candidates) {
    sumAbsDev += Math.abs(pt.cpm - avgCpm);
    if (!worst || pt.cpm < worst.cpm) {
      worst = pt;
    }
  }

  const meanAbsDev = sumAbsDev / candidates.length;
  const consistency = Math.max(
    0,
    Math.min(100, Math.round(100 - (meanAbsDev / avgCpm) * 100))
  );

  if (!worst) return { consistency, worstDip: null };

  const dropPercent = Math.round(((avgCpm - worst.cpm) / avgCpm) * 100);
  const isSignificantDip = dropPercent >= 20 || worst.errors > 0;

  return {
    consistency,
    worstDip: isSignificantDip
      ? {
          second: worst.second,
          cpm: worst.cpm,
          wpm: worst.wpm,
          errors: worst.errors,
          dropPercent: Math.max(0, dropPercent),
        }
      : null,
  };
}

/** Находит до 5 самых проблемных клавиш (по ошибкам и задержке нажатия). */
export function computeCharBottlenecks(
  events: SpeedKeyEvent[],
  limit = 5
): CharBottleneck[] {
  const map = new Map<
    string,
    { mistakes: number; totalMs: number; count: number }
  >();

  for (const ev of events) {
    const key = ev.expected.toLowerCase();
    const cur = map.get(key) ?? { mistakes: 0, totalMs: 0, count: 0 };
    if (!ev.correct) cur.mistakes += 1;
    // Ограничиваем разовую паузу 2500 мс, чтобы отвлечение не ломало статистику
    cur.totalMs += Math.min(2500, Math.max(20, ev.deltaMs));
    cur.count += 1;
    map.set(key, cur);
  }

  const items: CharBottleneck[] = [];
  for (const [char, data] of map.entries()) {
    const avgMs = Math.round(data.totalMs / data.count);
    // Показываем клавишу, если на ней были ошибки или она заметно медленнее среднего
    if (data.mistakes > 0 || avgMs >= 280) {
      items.push({
        char,
        label: char === " " ? "Пробел" : char.toUpperCase(),
        mistakes: data.mistakes,
        avgMs,
        count: data.count,
      });
    }
  }

  items.sort((a, b) => {
    if (b.mistakes !== a.mistakes) return b.mistakes - a.mistakes;
    return b.avgMs - a.avgMs;
  });

  return items.slice(0, limit);
}

/** Формирует список достижений, полученных именно в этом заезде. */
export function computeRunAchievements(input: {
  stats: SpeedStats;
  mistakes: number;
  isNewRecord: boolean;
  prevBestCpm: number | null;
  consistency: number;
}): SpeedRunBadge[] {
  const { stats, mistakes, isNewRecord, prevBestCpm, consistency } = input;
  const badges: SpeedRunBadge[] = [];

  if (isNewRecord) {
    const delta =
      prevBestCpm !== null && prevBestCpm > 0
        ? stats.charsPerMin - prevBestCpm
        : null;
    badges.push({
      id: "new_record",
      title: "Рекордсмен",
      desc:
        delta && delta > 0
          ? `+${delta} букв/мин к прошлому рекорду`
          : "Первый личный рекорд в этом режиме",
      tone: "warning",
    });
  }

  if (mistakes === 0 && stats.chars >= 20) {
    badges.push({
      id: "flawless",
      title: "Без единой ошибки",
      desc: "100% точность за весь заезд",
      tone: "success",
    });
  } else if (stats.accuracy >= 96 && stats.chars >= 20) {
    badges.push({
      id: "sniper",
      title: "Снайпер",
      desc: `Высокая точность — ${stats.accuracy}%`,
      tone: "success",
    });
  }

  if (stats.charsPerMin >= 350) {
    badges.push({
      id: "turbo",
      title: "Турбо-пальцы",
      desc: "Скорость выше 350 букв/мин",
      tone: "accent",
    });
  } else if (stats.charsPerMin >= 250) {
    badges.push({
      id: "lightning",
      title: "Молния",
      desc: "Скорость выше 250 букв/мин",
      tone: "accent",
    });
  } else if (stats.charsPerMin >= 150) {
    badges.push({
      id: "steady_fast",
      title: "Быстрый набор",
      desc: "Скорость выше 150 букв/мин",
      tone: "accent",
    });
  }

  if (consistency >= 78 && stats.seconds >= 5) {
    badges.push({
      id: "rhythm",
      title: "Ровный ритм",
      desc: `Стабильность темпа ${consistency}% без сильных спадов`,
      tone: "success",
    });
  }

  return badges;
}
