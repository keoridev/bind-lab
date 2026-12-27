import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "./normalizeUrl";

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as
  | string
  | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);

/** Браузер не принимает keepalive с телом больше 64 КБ. */
const KEEPALIVE_MAX = 60_000;

/** Прогресс ученика должен дойти, даже если вкладку закрыли сразу после отправки. */
const fetchSurvivingClose: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const body = init?.body;
  const keepalive =
    url.endsWith("/student_save") &&
    typeof body === "string" &&
    new TextEncoder().encode(body).length < KEEPALIVE_MAX;
  return fetch(input, keepalive ? { ...init, keepalive } : init);
};

/**
 * Клиент Supabase. Если переменные окружения не заданы (например, в тестах
 * или офлайн-сборке), равен null — приложение спокойно работает в гостевом режиме.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: { fetch: fetchSurvivingClose },
      // По умолчанию обрыв замечается почти через минуту: для игры это долго
      realtime: { heartbeatIntervalMs: 10_000 },
    })
  : null;

// Интернет вернулся: подключаемся сразу, а не когда подойдёт очередная попытка
if (supabase && typeof window !== "undefined") {
  const { realtime } = supabase;
  window.addEventListener("online", () => {
    if (realtime.getChannels().length > 0 && !realtime.isConnected()) realtime.connect();
  });
}
