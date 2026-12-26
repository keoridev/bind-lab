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
  type FontPreset,
  type PaletteId,
  type RadiusPreset,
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

function readLocalAppearance(): {
  palette: PaletteId;
  radius: RadiusPreset;
  font: FontPreset;
} {
  try {
    const palette =
      (localStorage.getItem(PALETTE_STORAGE_KEY) as PaletteId | null) ??
      "mono-light";
    const radius =
      (localStorage.getItem(RADIUS_STORAGE_KEY) as RadiusPreset | null) ?? "md";
    const font =
      (localStorage.getItem(FONT_STORAGE_KEY) as FontPreset | null) ?? "sans";
    return { palette, radius, font };
  } catch {
    return { palette: "mono-light", radius: "md", font: "sans" };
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
  const appearance = readLocalAppearance();
  const now = new Date().toISOString();

  await Promise.all([
    supabase.from("profiles").upsert({
      id: userId,
      palette: appearance.palette,
      radius: appearance.radius,
      font: appearance.font,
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

  const [{ data: profile }, { data: progress }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("user_progress")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  if (profile) {
    if (typeof profile.palette === "string") {
      applyPalette(profile.palette as PaletteId);
    }
    if (profile.radius === "none" || profile.radius === "sm" || profile.radius === "md") {
      applyRadius(profile.radius);
    }
    if (profile.font === "sans" || profile.font === "mono") {
      applyFont(profile.font);
    }
  }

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
