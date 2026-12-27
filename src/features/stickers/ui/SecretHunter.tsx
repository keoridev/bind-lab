import { useEffect, useState } from "react";
import { useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { bigParty, soundSynth } from "@/shared/lib";
import { EFFECT_MS, EFFECTS } from "../model/secretEffects";
import { createSecretMatcher } from "../model/secretWords";
import { SecretEffect } from "./SecretEffect";

const THEME_FLIPS = 4;
const THEME_MS = 8000;

/** Слушает клавиатуру и ищет пасхалки. Печатать не мешает: ничего не перехватывает. */
export function SecretHunter() {
  const findSecret = useSessionStore((s) => s.findSecret);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    const matcher = createSecretMatcher((id) => {
      findSecret(id);
      // В игре идёт время: наклейку даём, а экран не закрываем
      if (window.location.pathname === ROUTES.GAMES) return;
      soundSynth.playPop(10);
      if (EFFECTS[id]) setShown(id);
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
    if (!shown) return;
    const id = window.setTimeout(() => setShown(null), EFFECT_MS);
    return () => window.clearTimeout(id);
  }, [shown]);

  return shown && <SecretEffect key={shown} id={shown} />;
}
