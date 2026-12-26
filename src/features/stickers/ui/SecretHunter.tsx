import { useEffect, useState } from "react";
import { useSessionStore } from "@/entities/session";
import { bigParty, soundSynth } from "@/shared/lib";
import { createSecretMatcher } from "../model/secretWords";

/** Кто пробегает по экрану, когда угадано его слово. */
const RUNNERS: Record<string, "run" | "hop"> = {
  secret_goose: "run",
  secret_meow: "run",
  secret_ribbit: "hop",
};
const RUN_MS = 4200;
const THEME_FLIPS = 4;
const THEME_MS = 8000;

/** Слушает клавиатуру и ищет пасхалки. Печатать не мешает: ничего не перехватывает. */
export function SecretHunter() {
  const findSecret = useSessionStore((s) => s.findSecret);
  const [runner, setRunner] = useState<string | null>(null);

  useEffect(() => {
    const matcher = createSecretMatcher((id) => {
      findSecret(id);
      soundSynth.playPop(10);
      if (RUNNERS[id]) setRunner(id);
      else if (id === "secret_konami") bigParty();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement && e.target.type === "password") return;
      if (e.key !== "Shift") matcher.press(e.code, e.timeStamp);
    };
    window.addEventListener("keydown", onKey, { capture: true, passive: true });
    return () => {
      matcher.stop();
      window.removeEventListener("keydown", onKey, { capture: true });
    };
  }, [findSecret]);

  // Тему переключили несколько раз подряд
  useEffect(() => {
    let flips: number[] = [];
    let theme = document.documentElement.dataset.theme;
    const watcher = new MutationObserver(() => {
      if (document.documentElement.dataset.theme === theme) return;
      theme = document.documentElement.dataset.theme;
      const now = Date.now();
      flips = [...flips.filter((t) => now - t < THEME_MS), now];
      if (flips.length >= THEME_FLIPS) findSecret("secret_night");
    });
    watcher.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => watcher.disconnect();
  }, [findSecret]);

  useEffect(() => {
    if (!runner) return;
    const id = window.setTimeout(() => setRunner(null), RUN_MS);
    return () => window.clearTimeout(id);
  }, [runner]);

  if (!runner) return null;
  return (
    <div aria-hidden="true" className="secret-runner" data-move={RUNNERS[runner]} style={{ animationDuration: `${RUN_MS}ms` }}>
      <img src={`/stickers/${runner}.svg`} alt="" />
    </div>
  );
}
