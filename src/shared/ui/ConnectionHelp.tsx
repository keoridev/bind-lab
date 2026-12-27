import { normalizeSupabaseUrl } from "@/shared/api/normalizeUrl";
import { useEffect, useState } from "react";
import { Loader2, RefreshCw, WifiOff } from "lucide-react";
import { diagnoseSupabase, explainDiagnosis, type SupabaseDiagnosis } from "@/shared/api";

interface ConnectionHelpProps {
  /** Что ответил игровой канал (если успел), например «Unauthorized». */
  reason?: string;
  onRetry: () => void;
}

const PATIENCE_MS = 4000;

/**
 * Показывается, пока нет связи с игровым сервером. Сначала просто «подключаюсь»,
 * а если затянулось — проверяет проект и по шагам говорит, что поправить.
 */
export function ConnectionHelp({ reason, onRetry }: ConnectionHelpProps) {
  const [stuck, setStuck] = useState(false);
  const [diagnosis, setDiagnosis] = useState<SupabaseDiagnosis | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setStuck(true), PATIENCE_MS);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!stuck) return;
    let alive = true;
    void diagnoseSupabase(
      normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined),
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined,
    ).then((d) => {
      if (alive) setDiagnosis(d);
    });
    return () => {
      alive = false;
    };
  }, [stuck]);

  if (!stuck) {
    return (
      <div role="status" className="flex items-center gap-2 text-base text-text-secondary">
        <Loader2 className="h-4 w-4 animate-spin" /> Подключаюсь к игре…
      </div>
    );
  }

  const info = diagnosis ? explainDiagnosis(diagnosis, reason) : null;
  const usedUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "";
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-base">
      <div className="flex items-center gap-2 font-semibold text-text-primary">
        <WifiOff className="h-4 w-4 text-warning" />
        {info ? info.title : "Проверяю связь…"}
      </div>
      {info && (
        <ol className="ml-5 list-decimal space-y-1 text-base leading-relaxed text-text-secondary">
          {info.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
      {info && (
        <p className="text-sm text-text-muted">
          Сайт сейчас использует адрес: <code className="font-mono break-all text-text-secondary">{usedUrl || "не задан"}</code>
        </p>
      )}
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-bg-card min-h-10 px-3 text-base font-semibold text-text-primary hover:bg-surface-hover"
      >
        <RefreshCw className="h-4 w-4" /> Повторить
      </button>
    </div>
  );
}
