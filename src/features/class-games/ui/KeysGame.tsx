import { useEffect, useMemo, useRef, useState } from "react";
import { cn, soundSynth } from "@/shared/lib";
import { HOTKEYS, hotkeyAt, isHotkey, isModifier } from "../model/hotkeys";
import { seedFor, shuffledBy } from "../model/random";
import type { GameProps } from "./gameProps";
import { Say } from "./parts";

const HINT_MS = 4_000;
const CAP =
  "inline-flex h-16 min-w-16 items-center justify-center rounded-xl border-2 border-b-[5px] border-border-strong bg-bg-card px-4 text-3xl font-extrabold";

export function KeysGame({ seed, playerId, saved, onProgress }: GameProps<null>) {
  const order = useMemo(() => shuffledBy(HOTKEYS, seedFor(seed, playerId)), [seed, playerId]);
  const [done, setDone] = useState(saved?.score ?? 0);
  const [hintFor, setHintFor] = useState(-1);
  const [shake, setShake] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const task = hotkeyAt(order, done);
  const hint = hintFor === done;
  const [touch] = useState(() => window.matchMedia?.("(hover: none) and (pointer: coarse)").matches ?? false);
  const [mod] = useState(() => (/Mac/i.test(navigator.platform) ? "⌘" : "Ctrl"));

  useEffect(() => boxRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const id = window.setTimeout(() => setHintFor(done), HINT_MS);
    return () => window.clearTimeout(id);
  }, [done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isModifier(e.code)) return;
      // Иначе браузер откроет печать, закладки или историю, даже если клавиши не те
      if ((e.ctrlKey || e.metaKey) && e.code !== "KeyR" && /^Key[A-Z]$/.test(e.code)) e.preventDefault();
      else if (["Tab", "Escape", "Enter", "Space", "F5", "F11", "F12"].includes(e.code) || (e.ctrlKey && e.code === "KeyR")) return;
      if (e.repeat) return;
      if (isHotkey(task, e)) {
        soundSynth.playPop(done % 10);
        setDone(done + 1);
        setShake(0);
        onProgress(done + 1, null);
      } else {
        soundSynth.playError();
        setShake((n) => n + 1);
        setHintFor(done);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [task, done, onProgress]);

  return (
    <div ref={boxRef} tabIndex={-1} className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 text-center outline-none">
      {touch && <p className="text-lg text-text-secondary">Для этой игры нужна настоящая клавиатура.</p>}
      <p key={shake} className={cn("flex min-h-28 items-center text-5xl leading-tight font-extrabold", shake > 0 && "fall-wrong")} data-testid="keys-task" data-key={task.id}>
        {task.task}
      </p>
      <div className={cn("flex h-20 items-center gap-3", !hint && "invisible")} aria-hidden={!hint}>
        <kbd className={CAP}>{mod}</kbd>
        <span className="text-3xl font-bold">+</span>
        <kbd className={CAP}>{task.label}</kbd>
      </div>
      <Say tone={shake > 0 ? "bad" : "plain"}>
        {shake > 0
          ? "Не то. Нажми то, что в подсказке"
          : hint
            ? `Держи ${mod} и нажми ${task.label}`
            : "Нажми нужные клавиши вместе"}
      </Say>
      <p className="text-lg">
        Сделано: <strong className="tabular-nums">{done}</strong>
      </p>
    </div>
  );
}
