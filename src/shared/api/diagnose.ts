export type SupabaseDiagnosis =
  | { kind: "not-configured" }
  | { kind: "unreachable" }
  | { kind: "paused-or-down"; status: number }
  | { kind: "bad-key"; status: number }
  | { kind: "ok" };

/** Что сказать человеку по результату проверки. Чистая функция — легко тестировать. */
export function explainDiagnosis(d: SupabaseDiagnosis, realtimeReason?: string): { title: string; steps: string[] } {
  switch (d.kind) {
    case "not-configured":
      return {
        title: "Сайт не знает ключи Supabase",
        steps: [
          "В Vercel: Settings → Environment Variables добавь VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY.",
          "Нажми Redeploy: ключи подставляются только при сборке.",
        ],
      };
    case "unreachable":
      return {
        title: "Не получается достучаться до Supabase",
        steps: [
          "Проверь, что у тебя есть интернет.",
          "Проверь адрес VITE_SUPABASE_URL в Vercel: он вида https://xxxx.supabase.co, без пробелов и лишних символов.",
          "Открой проект в Supabase: на бесплатном плане он засыпает, если им неделю не пользовались. Нажми Restore project.",
        ],
      };
    case "paused-or-down":
      return {
        title: "Проект Supabase не отвечает",
        steps: [
          `Сервер ответил ошибкой ${d.status}. Чаще всего проект на паузе: открой его в Supabase и нажми Restore project.`,
          "Подожди пару минут после запуска и нажми «Повторить».",
        ],
      };
    case "bad-key":
      return {
        title: "Supabase не принял ключ",
        steps: [
          "В Vercel проверь VITE_SUPABASE_PUBLISHABLE_KEY: это ключ Publishable (sb_publishable_…) или anon из Project Settings → API, не secret.",
          "После исправления нажми Redeploy.",
        ],
      };
    case "ok": {
      const reason = realtimeReason ? ` Ответ сервера: ${realtimeReason}.` : "";
      return {
        title: "Supabase работает, но игровой канал не открывается",
        steps: [
          `В Supabase открой Realtime → Settings и включи «Allow public access».${reason}`,
          "Если уже включено: подожди минуту, обнови страницу и нажми «Повторить».",
        ],
      };
    }
  }
}

/** Быстрая проверка проекта: отвечает ли сервер и принимает ли он ключ. */
export async function diagnoseSupabase(
  url: string | undefined,
  key: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<SupabaseDiagnosis> {
  if (!url || !key) return { kind: "not-configured" };
  try {
    const res = await fetchImpl(`${url.replace(/\/+$/, "")}/auth/v1/health`, {
      headers: { apikey: key },
    });
    if (res.status === 401 || res.status === 403) return { kind: "bad-key", status: res.status };
    if (res.status >= 500) return { kind: "paused-or-down", status: res.status };
    return { kind: "ok" };
  } catch {
    return { kind: "unreachable" };
  }
}
