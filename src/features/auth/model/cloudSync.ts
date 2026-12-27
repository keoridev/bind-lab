import {
  mergeArtbook,
  mergeGameStats,
  sanitizeArtbook,
  sanitizeGameStats,
  useSessionStore,
  type SpeedTestRecord,
  type TypingStats,
} from "@/entities/session";
import { supabase } from "@/shared/api";
import {
  activeProfile,
  applyFont,
  applyPalette,
  applyRadius,
  FONT_STORAGE_KEY,
  PALETTE_STORAGE_KEY,
  RADIUS_STORAGE_KEY,
  resolvePalette,
} from "@/shared/lib";

function mergeSpeedRecords(
  local: Record<string, SpeedTestRecord>,
  remote: Record<string, SpeedTestRecord> | null | undefined
): Record<string, SpeedTestRecord> {
  const merged: Record<string, SpeedTestRecord> = { ...(remote ?? {}) };
  for (const [key, rec] of Object.entries(local)) {
    const prev = merged[key];
    if (!prev || rec.wpm > prev.wpm) {
      merged[key] = rec;
    }
  }
  return merged;
}

function mergeTypingStats(
  local: TypingStats,
  remote: TypingStats | null | undefined
): TypingStats {
  if (!remote) return local;
  return {
    totalChars: Math.max(local.totalChars, remote.totalChars ?? 0),
    totalErrors: Math.max(local.totalErrors, remote.totalErrors ?? 0),
    totalTimeMs: Math.max(local.totalTimeMs, remote.totalTimeMs ?? 0),
    bestCpm: Math.max(local.bestCpm, remote.bestCpm ?? 0),
  };
}

/** Чей аккаунт уже отдал оформление этому компьютеру: дальше главнее выбор, сделанный здесь. */
const LOOK_OWNER_KEY = "bindlab-look-account";

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Только то, что выбрано на этом компьютере. Не выбранное не должно затереть выбор в аккаунте. */
function readLocalAppearance(): { palette?: string; radius?: string; font?: string } {
  const palette = stored(PALETTE_STORAGE_KEY);
  const radius = stored(RADIUS_STORAGE_KEY);
  const font = stored(FONT_STORAGE_KEY);
  return { ...(palette && { palette }), ...(radius && { radius }), ...(font && { font }) };
}

/** Берёт оформление из аккаунта, но только при первом входе на этом компьютере. */
function adoptAppearance(userId: string, profile: Record<string, unknown> | null): void {
  if (stored(LOOK_OWNER_KEY) !== userId && profile) {
    const { radius, font } = profile;
    const palette = typeof profile.palette === "string" ? resolvePalette(profile.palette) : null;
    // Обычное оформление в аккаунте значит «не выбирали»: своё на компьютере остаётся
    const wins = (key: string, value: unknown, usual: string) =>
      value !== usual || stored(key) === null;
    if (palette && wins(PALETTE_STORAGE_KEY, palette, "mono-light")) {
      applyPalette(palette);
    }
    if (
      (radius === "none" || radius === "sm" || radius === "md") &&
      wins(RADIUS_STORAGE_KEY, radius, "md")
    ) {
      applyRadius(radius);
    }
    if ((font === "sans" || font === "mono") && wins(FONT_STORAGE_KEY, font, "sans")) {
      applyFont(font);
    }
  }
  try {
    localStorage.setItem(LOOK_OWNER_KEY, userId);
  } catch {
    // без localStorage оформление и так живёт до перезагрузки
  }
}

const joinIds = (local: string[], remote: unknown): string[] => [
  ...new Set([...local, ...(Array.isArray(remote) ? remote : []).filter((id): id is string => typeof id === "string")]),
];

/** Сохраняет текущий прогресс и настройки оформления в Supabase. */
export async function pushToCloud(userId: string): Promise<void> {
  // Уроки ученика с именем не должны попасть в чужой аккаунт
  if (!supabase || activeProfile()) return;
  const state = useSessionStore.getState();
  const now = new Date().toISOString();

  await Promise.all([
    supabase.from("profiles").upsert({
      id: userId,
      ...readLocalAppearance(),
      sound_enabled: state.soundEnabled,
      mascot_enabled: state.mascotEnabled,
      exam_mode: state.examMode,
      updated_at: now,
    }),
    supabase.from("user_progress").upsert({
      user_id: userId,
      completed_level_ids: state.completedLevelIds,
      activity_dates: state.activityDates,
      max_combo: state.maxCombo,
      elapsed_ms: Math.round(state.elapsedMs),
      total_errors: state.totalErrors,
      // Игры и наклейки лежат в том же поле: новых столбцов в базе не нужно
      typing_stats: {
        ...state.typingStats,
        games: state.gameStats,
        stickers: state.seenStickers,
        secrets: state.secrets,
        art: state.artbook,
      },
      speed_test_records: state.speedTestRecords,
      updated_at: now,
    }),
  ]);
}

/** Загружает данные из облака, объединяет с локальным прогрессом и сохраняет итог. */
export async function pullAndMergeFromCloud(userId: string): Promise<void> {
  // Уроки ученика с именем не должны попасть в чужой аккаунт
  if (!supabase || activeProfile()) return;

  const [profileAnswer, progressAnswer] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("user_progress")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  // Без ответа базы продолжать нельзя: пустые данные записались бы поверх сохранённых
  const failed = profileAnswer.error ?? progressAnswer.error;
  if (failed) throw new Error(failed.message);
  const progress = progressAnswer.data;
  adoptAppearance(userId, profileAnswer.data);

  if (progress) {
    const local = useSessionStore.getState();
    const remoteCompleted = Array.isArray(progress.completed_level_ids)
      ? (progress.completed_level_ids as string[])
      : [];
    const mergedCompleted = Array.from(
      new Set([...local.completedLevelIds, ...remoteCompleted])
    );
    const remoteDates = Array.isArray(progress.activity_dates)
      ? (progress.activity_dates as string[])
      : [];
    const mergedDates = Array.from(
      new Set([...local.activityDates, ...remoteDates])
    ).sort();

    const extra = progress.typing_stats as {
      games?: unknown;
      stickers?: unknown;
      secrets?: unknown;
      art?: unknown;
    } | null;

    useSessionStore.setState({
      gameStats: mergeGameStats(local.gameStats, sanitizeGameStats(extra?.games)),
      seenStickers: joinIds(local.seenStickers, extra?.stickers),
      secrets: joinIds(local.secrets, extra?.secrets),
      artbook: mergeArtbook(local.artbook, sanitizeArtbook(extra?.art)),
      completedLevelIds: mergedCompleted,
      activityDates: mergedDates,
      maxCombo: Math.max(local.maxCombo, Number(progress.max_combo ?? 0)),
      elapsedMs: Math.max(local.elapsedMs, Number(progress.elapsed_ms ?? 0)),
      totalErrors: Math.max(
        local.totalErrors,
        Number(progress.total_errors ?? 0)
      ),
      typingStats: mergeTypingStats(
        local.typingStats,
        progress.typing_stats as TypingStats | null
      ),
      speedTestRecords: mergeSpeedRecords(
        local.speedTestRecords,
        progress.speed_test_records as Record<string, SpeedTestRecord> | null
      ),
    });
  }

  await pushToCloud(userId);
}
