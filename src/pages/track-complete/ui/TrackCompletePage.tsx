import { useState } from "react";
import { ArrowRight, Compass, PartyPopper, Trophy } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { DIFFICULTY_LABELS, TOPIC_META, type TopicKey } from "@/entities/level";
import {
  isTrackFinished,
  trackScope,
  TRACKS,
  useSessionStore,
} from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

/** Экран завершения трека с потолком сложности: предлагает перейти к полному модулю. */
export function TrackCompletePage() {
  const navigate = useNavigate();
  const trackId = useSessionStore((s) => s.trackId);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const continueFullModule = useSessionStore((s) => s.continueFullModule);

  // Выход с экрана меняет стор (трек сбрасывается): не отправлять на главную по дороге
  const [leaving, setLeaving] = useState(false);

  const track = trackId ? TRACKS[trackId] : null;
  if (leaving) return null;
  if (!track || !isTrackFinished(track, completedLevelIds)) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  const cappedTopic = Object.keys(track.limits ?? {})[0] as TopicKey | undefined;
  const cappedLevel = track.limits?.[cappedTopic as TopicKey];
  const done = trackScope(track).length;

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-primary px-4 py-8 text-text-primary">
      <section className="flex w-full max-w-[560px] flex-col gap-5 rounded-[14px] border border-border-subtle bg-bg-card p-7 shadow-card">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-success/40 bg-success/15 text-success">
          <PartyPopper className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Путь «{track.title}» пройден
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Вы выполнили {done} уровней: {track.topics.map((t) => TOPIC_META[t].title).join(", ")}.
            {cappedTopic && cappedLevel && (
              <>
                {" "}
                В модуле «{TOPIC_META[cappedTopic].title}» вы прошли базовые
                уровни ({DIFFICULTY_LABELS[cappedLevel]}). Дальше идут уровни
                посложнее.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {cappedTopic && (
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                setLeaving(true);
                continueFullModule(cappedTopic);
                navigate(ROUTES.SANDBOX);
              }}
              startContent={<ArrowRight className="h-4 w-4" />}
            >
              Продолжить: весь модуль «{TOPIC_META[cappedTopic].title}»
            </Button>
          )}
          <Button
            onClick={() => navigate(ROUTES.RESULTS)}
            startContent={<Trophy className="h-4 w-4" />}
          >
            Мой результат
          </Button>
          <Button
            onClick={() => navigate(ROUTES.HOME)}
            startContent={<Compass className="h-4 w-4" />}
          >
            Выбрать другой путь
          </Button>
        </div>
      </section>
    </div>
  );
}
