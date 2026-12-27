import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { Heart, Pause, Play, RotateCcw, Snowflake } from "lucide-react";
import { useSessionStore } from "@/entities/session";
import { Segmented, WORD_PACKS } from "@/features/word-duel";
import { bigParty, burst, cn, readOpenGame, soundSynth, useOpenGame } from "@/shared/lib";
import {
  comboFactor,
  type Drop,
  FALL_LIVES,
  FALL_SPEEDS,
  type FallPackId,
  type FallSpeedId,
  type FallState,
  type FallStep,
  fallAccuracy,
  fallCpm,
  fallLang,
  releaseFall,
  startFall,
  tickFall,
  typeFall,
} from "../model/fallEngine";
import { Parachute } from "./Parachute";

const PACKS: readonly { id: FallPackId; title: string; desc: string }[] = [
  { id: "letters", title: "Буквы", desc: "По одной букве, для начала" },
  // Заглавную букву здесь прощаем, поэтому про Shift в «Именах» не говорим
  ...WORD_PACKS.map(({ id, title, desc }) => ({ id, title, desc: id === "names" ? "Имена людей" : desc })),
];

/** Вспышка на месте пойманного слова. */
interface Pop {
  id: number;
  x: number;
  y: number;
  text: string;
}

/** На узком экране слова на пяти дорожках налезли бы друг на друга. */
const lanesFor = (width: number) => (width < 560 ? 3 : 5);

interface Result {
  state: FallState;
  record: boolean;
}
/** Что запоминаем, чтобы F5 не выкинул из игры. */
interface KeptFall {
  pack: FallPackId;
  speed: FallSpeedId;
  /** Идёт игра. */
  state: FallState | null;
  result: Result | null;
}

export function FallingWordsGame() {
  const [kept] = useState(() => readOpenGame<KeptFall>("fall")?.data ?? null);
  const [pack, setPack] = useState<FallPackId>(kept?.pack ?? "words");
  const [speed, setSpeed] = useState<FallSpeedId>(kept?.speed ?? "calm");
  const [round, setRound] = useState(kept ? 1 : 0);
  const [result, setResult] = useState<Result | null>(kept?.result ?? null);
  /** Игра, которую продолжаем после F5. Следующая начнётся с начала. */
  const [resumed, setResumed] = useState(kept?.state ?? null);
  const liveRef = useRef<FallState | null>(null);
  useOpenGame(() => {
    if (round === 0) return null;
    const data: KeptFall = { pack, speed, state: result ? null : liveRef.current, result };
    return data.state || data.result ? { place: "fall", data } : null;
  });
  const best = useSessionStore((s) => s.gameStats.fallBestScore);
  const recordGame = useSessionStore((s) => s.recordGame);
  const recordKeyStats = useSessionStore((s) => s.recordKeyStats);

  const finish = useCallback(
    (state: FallState) => {
      const record = state.score > 0 && state.score > useSessionStore.getState().gameStats.fallBestScore;
      recordGame({ fallBestWords: state.caught, fallBestCombo: state.bestCombo, fallBestScore: state.score });
      recordKeyStats(fallLang(state.pack), state.keys);
      setResult({ state, record });
      if (record) {
        soundSynth.playFanfare();
        bigParty();
      }
    },
    [recordGame, recordKeyStats],
  );

  const start = () => {
    setResult(null);
    setResumed(null);
    setRound((n) => n + 1);
  };

  if (round > 0 && !result) {
    return (
      <FallField
        key={round}
        pack={pack}
        speed={speed}
        resumed={resumed}
        liveRef={liveRef}
        onFinish={finish}
        onExit={() => {
          setResumed(null);
          setRound(0);
        }}
      />
    );
  }

  if (result) {
    const { state, record } = result;
    const lost = [...new Set(state.lost)];
    return (
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-border-subtle bg-bg-card p-6 text-center">
        <h1 className="text-3xl font-extrabold">{record ? "Новый рекорд!" : "Игра окончена"}</h1>
        <p className="text-7xl leading-none font-extrabold text-accent-soft tabular-nums" data-testid="fall-score">
          {state.score}
        </p>
        <p className="text-lg text-text-secondary">
          {record ? "Столько очков у тебя ещё не было." : `Твой рекорд: ${best}`}
        </p>
        <dl className="grid w-full max-w-lg grid-cols-2 gap-x-6 gap-y-4 border-y border-border-subtle py-4 sm:grid-cols-4">
          {(
            [
              ["Поймано", state.caught],
              ["Подряд", state.bestCombo],
              ["Точность", `${fallAccuracy(state)}%`],
              ["Букв в минуту", fallCpm(state)],
            ] as const
          ).map(([name, value]) => (
            <div key={name} className="flex flex-col-reverse justify-end">
              <dt className="text-base text-text-secondary">{name}</dt>
              <dd className="text-2xl font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {lost.length > 0 && (
          <p className="text-lg text-text-secondary">
            Упали: <strong className="text-text-primary">{lost.join(", ")}</strong>. Попробуй поймать их в следующий раз.
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={start}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-accent px-6 text-lg font-bold text-white hover:bg-accent-hover"
          >
            <RotateCcw className="h-5 w-5" /> Ещё раз
          </button>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setRound(0);
            }}
            className="min-h-12 cursor-pointer rounded-xl border border-border-strong px-6 text-lg font-semibold hover:bg-surface-hover"
          >
            Другие слова
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <header className="text-center">
        <h1 className="text-3xl font-extrabold">Падающие слова</h1>
        <p className="mt-1.5 text-lg text-text-secondary">
          Напечатай слово, пока парашют не сел на землю. Упадут {FALL_LIVES} слова, и игра закончится.
        </p>
      </header>
      <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5">
        <div role="group" aria-label="Что падает" className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {PACKS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={pack === p.id}
              onClick={() => setPack(p.id)}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2.5 text-left first:min-[420px]:col-span-2",
                pack === p.id ? "border-accent bg-accent/10" : "border-border-subtle bg-bg-elevated hover:border-border-strong",
              )}
            >
              <span className="block text-lg font-bold">{p.title}</span>
              <span className="block text-base text-text-secondary">{p.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-base font-semibold">Как быстро падают</span>
          <Segmented
            label="Как быстро падают"
            value={speed}
            onChange={setSpeed}
            options={FALL_SPEEDS.map((s) => ({ value: s.id, label: s.title }))}
          />
        </div>
        <ul className="flex flex-col gap-1 text-base text-text-secondary">
          <li>Синий парашют замедляет все слова.</li>
          <li>Золотой ловит сразу всё, что на экране.</li>
          <li>Каждые 5 слов подряд без ошибок дают больше очков.</li>
        </ul>
        <button
          type="button"
          onClick={start}
          className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-lg font-bold text-white hover:bg-accent-hover"
        >
          <Play className="h-5 w-5" /> Играть
        </button>
        {best > 0 && <p className="text-center text-lg text-text-secondary">Твой рекорд: {best}</p>}
      </section>
    </div>
  );
}

interface FallFieldProps {
  pack: FallPackId;
  speed: FallSpeedId;
  resumed: FallState | null;
  /** Сюда игра кладёт себя после каждого шага: отсюда её запоминают. */
  liveRef: RefObject<FallState | null>;
  onFinish: (state: FallState) => void;
  onExit: () => void;
}

function FallField({ pack, speed, resumed, liveRef, onFinish, onExit }: FallFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nodesRef = useRef(new Map<number, HTMLElement>());
  const [view, setView] = useState<FallState>(() => resumed ?? startFall(pack, speed, lanesFor(window.innerWidth)));
  const stateRef = useRef(view);
  // После F5 ждём, пока ребёнок сам нажмёт «Играть дальше»
  const [paused, setPaused] = useState(resumed !== null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [wrong, setWrong] = useState(0);
  const [layoutHint, setLayoutHint] = useState(false);

  useEffect(() => {
    liveRef.current = stateRef.current;
  }, [liveRef]);

  const place = useCallback((drop: Drop, node: HTMLElement) => {
    const height = fieldRef.current?.clientHeight ?? 0;
    // Внизу полоса снега: слово садится на неё
    node.style.transform = `translate(-50%, ${drop.y * Math.max(0, height - node.offsetHeight - 14)}px)`;
  }, []);

  const apply = useCallback(
    ({ state, effects }: FallStep, redraw: boolean) => {
      const before = stateRef.current;
      stateRef.current = state;
      liveRef.current = state;
      for (const e of effects) {
        if (e.kind === "caught") {
          const field = fieldRef.current;
          const node = nodesRef.current.get(e.drop.id);
          const x = ((e.drop.lane + 0.5) / state.lanes) * 100;
          const y = node && field ? node.getBoundingClientRect().top - field.getBoundingClientRect().top : 0;
          const points = Math.max(2, e.drop.word.length) * 5 * comboFactor(before.combo);
          setPops((list) => [...list.slice(-8), { id: e.drop.id, x, y, text: `+${points}` }]);
          soundSynth.playPop(state.combo);
          if (e.drop.kind === "star" && field) {
            const box = field.getBoundingClientRect();
            burst((box.left + box.width / 2) / window.innerWidth, (box.top + box.height / 2) / window.innerHeight, 70);
          }
        } else if (e.kind === "landed") {
          soundSynth.playError();
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            fieldRef.current?.animate(
              { transform: ["none", "translateX(-7px)", "translateX(7px)", "translateX(-7px)", "none"] },
              320,
            );
          }
        } else if (e.kind === "wrong") {
          soundSynth.playError();
          setWrong((n) => n + 1);
        } else {
          soundSynth.playSuccess();
        }
      }
      if (redraw || effects.length > 0) setView(state);
      if (state.phase === "finished" && before.phase !== "finished") onFinish(state);
    },
    [onFinish, liveRef],
  );

  // Парашюты двигаем напрямую, без перерисовки React: на слабых школьных компьютерах так плавнее
  useEffect(() => {
    if (paused) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const before = stateRef.current;
      const step = tickFall(before, dt);
      apply(
        step,
        step.state.spawned !== before.spawned || step.state.freezeLeft > 0 !== before.freezeLeft > 0,
      );
      for (const drop of stateRef.current.drops) {
        const node = nodesRef.current.get(drop.id);
        if (node) place(drop, node);
      }
      if (stateRef.current.phase === "playing") frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [paused, apply, place]);

  useEffect(() => {
    if (!paused) inputRef.current?.focus({ preventScroll: true });
  }, [paused]);

  // Игра видна целиком, без прокрутки
  useEffect(() => {
    rootRef.current?.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    const stop = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, []);

  const type = (text: string) => {
    for (const ch of text) {
      if (fallLang(pack) === "RU" ? /[a-z]/i.test(ch) : /[а-яё]/i.test(ch)) {
        setLayoutHint(true);
        continue;
      }
      setLayoutHint(false);
      apply(typeFall(stateRef.current, ch), true);
    }
  };

  const factor = comboFactor(view.combo);
  return (
    <div ref={rootRef} className="flex scroll-mt-40 flex-col gap-3 sm:scroll-mt-18">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl border border-border-subtle bg-bg-card px-4 py-2.5">
        <span className="text-3xl font-extrabold tabular-nums" data-testid="fall-live-score">
          {view.score}
        </span>
        <span className="text-lg font-bold text-text-secondary">
          Подряд: <span className="text-text-primary tabular-nums">{view.combo}</span>
          {factor > 1 && <span className="ml-2 text-accent-soft">очки ×{factor}</span>}
        </span>
        <span role="img" className="flex gap-1" aria-label={`Жизней: ${view.lives}`}>
          {Array.from({ length: FALL_LIVES }, (_, i) => (
            <Heart
              key={i}
              className={cn("h-7 w-7", i < view.lives ? "fill-accent text-accent" : "text-border-strong")}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={() => setPaused(true)}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 text-base font-semibold hover:bg-surface-hover"
        >
          <Pause className="h-4 w-4" /> Пауза
        </button>
      </div>

      <div
          ref={fieldRef}
          onPointerDown={(e) => {
            // Щелчок по полю не должен забирать курсор у игры
            e.preventDefault();
            inputRef.current?.focus({ preventScroll: true });
          }}
          className="relative h-[clamp(300px,58vh,620px)] overflow-hidden rounded-2xl border border-border-subtle bg-bg-elevated"
          data-testid="fall-field"
        >
          <span className="absolute top-3 left-4 text-lg font-bold text-text-secondary">Уровень {view.level}</span>
          {view.freezeLeft > 0 && (
            <span className="absolute top-3 right-4 inline-flex items-center gap-1.5 text-lg font-bold text-text-secondary">
              <Snowflake className="h-5 w-5" /> Замедление
            </span>
          )}
          {view.drops.map((drop) => (
            <span
              key={drop.id}
              ref={(node) => {
                if (!node) return;
                nodesRef.current.set(drop.id, node);
                const now = stateRef.current.drops.find((d) => d.id === drop.id);
                if (now) place(now, node);
                return () => void nodesRef.current.delete(drop.id);
              }}
              className="absolute top-0 will-change-transform"
              style={{ left: `${((drop.lane + 0.5) / view.lanes) * 100}%`, zIndex: drop.id === view.targetId ? 2 : 1 }}
              data-word={drop.word}
            >
              <span key={drop.id === view.targetId ? wrong : 0} className={cn("block", drop.id === view.targetId && wrong > 0 && "fall-wrong")}>
                <Parachute drop={drop} typed={view.typed} active={drop.id === view.targetId} />
              </span>
            </span>
          ))}
          {pops.map((p) => (
            <span
              key={p.id}
              aria-hidden="true"
              onAnimationEnd={() => setPops((list) => list.filter((x) => x.id !== p.id))}
              className="fall-pop absolute text-2xl font-extrabold text-accent-soft"
              style={{ left: `${p.x}%`, top: p.y }}
            >
              {p.text}
            </span>
          ))}
          <svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-5 w-full">
            <path d="M0 9Q35 1 75 7T160 6 245 8 325 5 400 8V20H0Z" fill="#fff" stroke="var(--bl-border-strong)" vectorEffect="non-scaling-stroke" />
          </svg>
          {layoutHint && !paused && (
            <p role="alert" className="absolute inset-x-4 bottom-10 z-10 rounded-xl bg-text-primary px-4 py-2.5 text-center text-lg font-bold text-bg-card">
              Переключи клавиатуру на {fallLang(pack) === "RU" ? "русский" : "английский"} язык
            </p>
          )}
          {paused && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-bg-card">
              <p className="text-3xl font-extrabold">Пауза</p>
              <button
                type="button"
                autoFocus
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setPaused(false)}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-accent px-8 text-lg font-bold text-white hover:bg-accent-hover"
              >
                <Play className="h-5 w-5" /> Играть дальше
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onExit}
                className="min-h-11 cursor-pointer rounded-lg px-4 text-lg font-semibold text-text-secondary hover:bg-surface-hover"
              >
                Закончить
              </button>
            </div>
          )}
          <input
            ref={inputRef}
            type="text"
            value=""
            aria-label="Печатай падающие слова"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace") {
                apply({ state: releaseFall(stateRef.current), effects: [] }, true);
              } else if (e.key === "Escape") {
                setPaused(true);
              }
            }}
            onBlur={() => setPaused(true)}
            className="absolute bottom-0 left-1/2 h-px w-px opacity-0"
          />
      </div>
      <p className="text-center text-base text-text-secondary">
        Печатай первую букву слова, и оно выделится. Передумаешь, жми Backspace.
      </p>
    </div>
  );
}
