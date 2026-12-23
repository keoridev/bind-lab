import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Trophy, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { COURSE_TOPICS, LAB_TOPICS, TOPIC_META, type TopicKey } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { isSupabaseConfigured } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import {
  fetchTopicLeaderboard,
  pushOwnScores,
  readSavedName,
  saveName,
} from "../api/leaderboardApi";
import {
  computeOwnScores,
  formatDuration,
  isValidLeaderboardName,
  NAME_MAX,
  normalizeLeaderboardName,
  rankEntries,
  type LeaderboardEntry,
} from "../model/leaderboard";

const TOPICS: TopicKey[] = [...COURSE_TOPICS, ...LAB_TOPICS];

interface LeaderboardDialogProps {
  initialTopic: TopicKey;
  onClose: () => void;
}

type LoadState = "idle" | "loading" | "ready" | "error";

/** Рейтинг по вкладке: больше уровней — выше, при равенстве выше тот, кто быстрее. */
export function LeaderboardDialog({ initialTopic, onClose }: LeaderboardDialogProps) {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const topicElapsedMs = useSessionStore((s) => s.topicElapsedMs);
  const levelRecords = useSessionStore((s) => s.levelRecords);

  const [topic, setTopic] = useState<TopicKey>(initialTopic);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [name, setName] = useState(readSavedName);
  const [draftName, setDraftName] = useState(name);
  const [editingName, setEditingName] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const own = useMemo(
    () =>
      computeOwnScores(completedLevelIds, topicElapsedMs, levelRecords).find((s) => s.topic === topic) ?? {
        topic,
        levels: 0,
        timeMs: 0,
      },
    [completedLevelIds, topicElapsedMs, levelRecords, topic],
  );

  const load = useCallback(
    async (forTopic: TopicKey, withPush: boolean) => {
      if (!isSupabaseConfigured) return;
      setLoadState("loading");
      try {
        if (withPush && userId) await pushOwnScores(userId);
        setEntries(rankEntries(await fetchTopicLeaderboard(forTopic)));
        setLoadState("ready");
      } catch {
        setLoadState("error");
      }
    },
    [userId],
  );

  // Первая загрузка — сразу со своим свежим счётом, дальше при смене вкладки только читаем
  const pushedRef = useRef(false);
  useEffect(() => {
    const withPush = !pushedRef.current;
    pushedRef.current = true;
    void load(topic, withPush);
  }, [topic, load]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const normalizedDraft = normalizeLeaderboardName(draftName);
  const submitName = () => {
    if (!isValidLeaderboardName(normalizedDraft)) return;
    saveName(normalizedDraft);
    setName(normalizedDraft);
    setEditingName(false);
    pushedRef.current = true;
    void load(topic, true);
  };

  const ownPlace = userId ? entries.findIndex((e) => e.userId === userId) + 1 : 0;
  const showNameForm = Boolean(userId) && (!name || editingName);

  return (
    <div
      data-timer-ignore
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lb-title"
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border-subtle bg-bg-card shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-border-subtle px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning/15">
            <Trophy className="h-5 w-5 text-warning" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="lb-title" className="text-base font-bold text-text-primary">
              Рейтинг
            </h2>
            <p className="text-[12px] text-text-secondary">
              Выше тот, у кого больше уровней. Если поровну, выше тот, кто быстрее. Пройди
              уровень ещё раз и улучши время.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-text-muted hover:bg-surface-hover hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-border-subtle px-4 py-2" role="tablist" aria-label="Вкладка">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={topic === t}
              onClick={() => setTopic(t)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                topic === t
                  ? "bg-accent text-white"
                  : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
              )}
            >
              {TOPIC_META[t].title}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto px-5 py-4">
          <div className="flex items-center justify-between rounded-xl bg-bg-elevated px-4 py-3 text-sm">
            <span className="text-text-secondary">Ты во вкладке «{TOPIC_META[topic].title}»</span>
            <span className="tabular-nums font-semibold text-text-primary tabular-nums" data-testid="lb-own">
              {own.levels} ур. · {formatDuration(own.timeMs)}
              {ownPlace > 0 && <span className="ml-2 text-warning">#{ownPlace}</span>}
            </span>
          </div>

          {!isSupabaseConfigured ? (
            <p className="rounded-lg border border-border-subtle px-3 py-2.5 text-[13px] text-text-secondary">
              Общего рейтинга пока нет. Здесь виден только твой результат.
            </p>
          ) : !userId ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle px-3 py-2.5 text-[13px] text-text-secondary">
              <span>Чтобы попасть в рейтинг, войди в аккаунт.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(ROUTES.PROFILE);
                }}
                className="shrink-0 cursor-pointer rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                Войти
              </button>
            </div>
          ) : showNameForm ? (
            <form
              className="flex flex-col gap-2 rounded-lg border border-border-subtle px-3 py-3"
              onSubmit={(e) => {
                e.preventDefault();
                submitName();
              }}
            >
              <label htmlFor="lb-name" className="text-[13px] font-medium text-text-primary">
                Как тебя показать в рейтинге?
              </label>
              <div className="flex gap-2">
                <input
                  id="lb-name"
                  value={draftName}
                  maxLength={NAME_MAX}
                  autoComplete="nickname"
                  placeholder="Например, Маша"
                  onChange={(e) => setDraftName(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-border-subtle bg-bg-primary px-3 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!isValidLeaderboardName(normalizedDraft)}
                  className="cursor-pointer rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {name ? "Сохранить" : "Участвовать"}
                </button>
              </div>
              <span className="text-[11px] text-text-muted">Имя увидят все. Почту никто не видит.</span>
            </form>
          ) : (
            <div className="flex items-center justify-between text-[12px] text-text-secondary">
              <span>
                Ты в рейтинге как <strong className="text-text-primary">{name}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setDraftName(name);
                  setEditingName(true);
                }}
                className="cursor-pointer text-accent hover:underline"
              >
                Изменить имя
              </button>
            </div>
          )}

          {isSupabaseConfigured && (
            <div className="flex flex-col" data-testid="lb-list">
              {loadState === "loading" && entries.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" /> Загружаю…
                </div>
              ) : loadState === "error" ? (
                <p className="py-4 text-center text-[13px] text-text-secondary">
                  Не удалось загрузить рейтинг. Проверь интернет и что миграция лидерборда запущена в Supabase.
                </p>
              ) : entries.length === 0 ? (
                <p className="py-4 text-center text-[13px] text-text-secondary">
                  Здесь пока никого нет. Пройди уровень — и стань первым!
                </p>
              ) : (
                <ol className="flex flex-col gap-1">
                  {entries.map((e, i) => (
                    <li
                      key={e.userId}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                        e.userId === userId ? "bg-accent/10 ring-1 ring-accent/40" : "odd:bg-bg-elevated/60",
                      )}
                    >
                      <span
                        className={cn(
                          "w-7 shrink-0 text-center tabular-nums text-xs font-bold tabular-nums",
                          i === 0 ? "text-warning" : "text-text-muted",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-text-primary">{e.name}</span>
                      <span className="tabular-nums text-xs text-text-primary tabular-nums">{e.levels} ур.</span>
                      <span className="w-24 text-right tabular-nums text-xs text-text-muted tabular-nums">
                        {formatDuration(e.timeMs)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
