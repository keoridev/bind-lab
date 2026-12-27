import { type FormEvent, useState } from "react";
import { Cloud, CloudOff, Loader2, LogOut, RefreshCw } from "lucide-react";
import { isSupabaseConfigured } from "@/shared/api";
import { cn } from "@/shared/lib";
import { useAuthStore } from "../model/authStore";

const BUTTON =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border-strong px-4 text-base font-semibold text-text-primary transition-colors hover:bg-surface-hover disabled:opacity-50";
const FIELD =
  "h-11 w-full rounded-lg border border-border-strong bg-bg-card px-3 text-base text-text-primary placeholder:text-text-muted";

const SYNC_TEXT = {
  idle: "Облако подключено",
  syncing: "Сохраняю в облако…",
  synced: "Всё сохранено в облаке",
  error: "Не получилось сохранить в облако. Проверь интернет и нажми «Сохранить сейчас»",
} as const;

export function AuthSection() {
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const error = useAuthStore((s) => s.error);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const signOut = useAuthStore((s) => s.signOut);
  const syncNow = useAuthStore((s) => s.syncNow);
  const clearError = useAuthStore((s) => s.clearError);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!isSupabaseConfigured) {
    return (
      <p className="text-base text-text-secondary">
        Успехи сохраняются на этом компьютере. Не очищай данные браузера, чтобы их не потерять.
      </p>
    );
  }

  if (user) {
    const failed = syncStatus === "error";
    const Icon = failed ? CloudOff : Cloud;
    return (
      <div>
        <p className="text-base font-semibold break-all text-text-primary">{user.email}</p>
        <p className={cn("mt-1 flex items-center gap-2 text-base", failed ? "text-error" : "text-text-secondary")}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          {SYNC_TEXT[syncStatus]}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={syncStatus === "syncing"} onClick={() => void syncNow()} className={BUTTON}>
            <RefreshCw className={cn("h-4 w-4", syncStatus === "syncing" && "animate-spin")} aria-hidden="true" />
            Сохранить сейчас
          </button>
          <button type="button" disabled={loading} onClick={() => void signOut()} className={BUTTON}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Выйти
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) return;
    if (mode === "signin") {
      await signIn(email, password);
    } else {
      await signUp(email, password);
    }
  };

  const signingIn = mode === "signin";
  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex max-w-sm flex-col gap-3">
      <p className="text-base text-text-secondary">
        {signingIn
          ? "Войди, и успехи будут на любом компьютере."
          : "Придумай пароль, и успехи будут на любом компьютере."}
      </p>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Почта"
        aria-label="Почта"
        autoComplete="email"
        className={FIELD}
      />
      <input
        type="password"
        required
        minLength={6}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Пароль, от 6 символов"
        aria-label="Пароль"
        autoComplete={signingIn ? "current-password" : "new-password"}
        className={FIELD}
      />
      {error && (
        <p role="alert" className="text-base text-error">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-base font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {signingIn ? "Войти" : "Создать аккаунт"}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(signingIn ? "signup" : "signin");
          clearError();
        }}
        className="min-h-10 cursor-pointer text-base font-semibold text-text-primary underline underline-offset-4"
      >
        {signingIn ? "У меня ещё нет аккаунта" : "У меня уже есть аккаунт"}
      </button>
    </form>
  );
}
