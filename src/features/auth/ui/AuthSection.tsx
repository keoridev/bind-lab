import { type FormEvent, useState } from "react";
import { Cloud, CloudOff, Loader2, LogOut, RefreshCw } from "lucide-react";
import { isSupabaseConfigured } from "@/shared/api";
import { cn } from "@/shared/lib";
import { useAuthStore } from "../model/authStore";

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
      <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
          <CloudOff className="h-3.5 w-3.5 text-text-muted" />
          <span>Гостевой режим (локально)</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
          Прогресс и тема сохраняются в браузере. Чтобы включить облачный
          профиль, добавьте ключи Supabase в <code className="font-mono">.env.local</code>.
        </p>
      </div>
    );
  }

  if (user) {
    const initial = (user.email?.[0] ?? "U").toUpperCase();
    return (
      <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-strong bg-bg-card font-mono text-sm font-bold text-text-primary">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-text-primary">
              {user.email}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-text-muted">
              <Cloud
                className={cn(
                  "h-3 w-3",
                  syncStatus === "synced" && "text-success",
                  syncStatus === "error" && "text-error"
                )}
              />
              <span>
                {syncStatus === "syncing"
                  ? "Синхронизация…"
                  : syncStatus === "synced"
                    ? "Синхронизировано"
                    : syncStatus === "error"
                      ? "Ошибка синхронизации"
                      : "Облако подключено"}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5">
          <button
            type="button"
            disabled={syncStatus === "syncing"}
            onClick={() => void syncNow()}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1.5 text-xs font-medium text-text-primary transition-colors hover:bg-surface-hover disabled:opacity-50"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5",
                syncStatus === "syncing" && "animate-spin"
              )}
            />
            Сохранить
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void signOut()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            <LogOut className="h-3.5 w-3.5" />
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

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-lg border border-border-subtle bg-bg-elevated p-3"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-text-primary">
          Облачный профиль
        </span>
        <div className="inline-flex rounded-md border border-border-subtle bg-bg-card p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              clearError();
            }}
            className={cn(
              "cursor-pointer rounded px-2 py-0.5 font-medium transition-colors",
              mode === "signin"
                ? "bg-surface-hover text-text-primary"
                : "text-text-muted hover:text-text-primary"
            )}
          >
            Вход
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              clearError();
            }}
            className={cn(
              "cursor-pointer rounded px-2 py-0.5 font-medium transition-colors",
              mode === "signup"
                ? "bg-surface-hover text-text-primary"
                : "text-text-muted hover:text-text-primary"
            )}
          >
            Регистрация
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          className="h-8 w-full rounded-md border border-border-subtle bg-bg-card px-2.5 text-xs text-text-primary placeholder:text-text-faint focus:border-border-strong focus:outline-none"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Пароль (от 6 символов)"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          className="h-8 w-full rounded-md border border-border-subtle bg-bg-card px-2.5 text-xs text-text-primary placeholder:text-text-faint focus:border-border-strong focus:outline-none"
        />
        {error && <p className="text-[11px] text-error">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {mode === "signin" ? "Войти" : "Создать аккаунт"}
        </button>
      </div>
    </form>
  );
}
