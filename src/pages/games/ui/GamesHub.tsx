import { type FormEvent, useEffect, useState } from "react";
import { CLASS_GAME_META, NameField, usePlayerName } from "@/features/class-games";
import { isValidRoomCode, normalizeRoomCode, ReturnToRoom } from "@/features/word-duel";
import { findRoom, isSupabaseConfigured } from "@/shared/api";
import { dropOpenGame, forgetSeat, type RoomGame } from "@/shared/lib";

interface HubGame {
  id: string;
  title: string;
  short: string;
  who: string;
  picture: string;
}

const both = (id: keyof typeof CLASS_GAME_META): HubGame => ({ ...CLASS_GAME_META[id], who: "Одному или классом" });

const GAMES: readonly HubGame[] = [
  both("tree"),
  { id: "race", title: "Гонка печати", short: "Кто быстрее напечатает текст", who: "Классом или с ботом", picture: "/stickers/race_finish.svg" },
  both("words"),
  { id: "party", title: "Цепочка классом", short: "Называй слово на последнюю букву. Не успеешь, вылетишь", who: "Классом, до 30 человек", picture: "/stickers/chain_win_30.svg" },
  both("snowman"),
  { id: "chain", title: "Цепочка слов", short: "То же, но у каждого своё время на всю игру", who: "С друзьями или с ботом", picture: "/stickers/chain_win.svg" },
  both("typo"),
  { id: "fall", title: "Падающие слова", short: "Напечатай слово, пока парашют не сел", who: "Одному", picture: "/stickers/fall_130.svg" },
  both("snow"),
  both("keys"),
];

interface GamesHubProps {
  onPick: (game: string) => void;
  /** Комната найдена: входим в неё. */
  onEnter: (game: RoomGame, room: string) => void;
}

/** Вход в игры: сверху код от ведущего, ниже все игры. */
export function GamesHub({ onPick, onEnter }: GamesHubProps) {
  const field = usePlayerName();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  // Выбирают новую игру: старую продолжать не нужно
  useEffect(dropOpenGame, []);

  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidRoomCode(code)) {
      setError("В коде 4 цифры, например 4821");
      return;
    }
    if (!field.check()) return;
    if (!isSupabaseConfigured) {
      setError("Для игры классом нужен интернет и настроенная база");
      return;
    }
    setChecking(true);
    const found = await findRoom(code);
    setChecking(false);
    if (found.kind) onEnter(found.kind, code);
    else if (found.checked) {
      forgetSeat(code);
      setError(`Комнаты ${code} нет. Проверь цифры у ведущего.`);
    } else setError("Не получилось проверить код. Посмотри, есть ли интернет, и попробуй ещё раз.");
  };

  return (
    <div className="flex flex-col gap-8">
      <h1 className="sr-only">Игры</h1>
      <ReturnToRoom onReturn={onEnter} />
      <form onSubmit={(e) => void join(e)} className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-bg-card p-5">
        <div>
          <h2 className="text-2xl font-extrabold">Играем классом? Введи код</h2>
          <p className="mt-1 text-lg text-text-secondary">Его говорит ведущий. Нужная игра откроется сама.</p>
        </div>
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <NameField field={field} />
          <div className="flex flex-col gap-2">
            <label htmlFor="hub-code" className="text-lg font-bold">
              4 цифры
            </label>
            <div className="flex gap-2">
              <input
                id="hub-code"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0000"
                value={code}
                aria-invalid={error !== ""}
                onChange={(e) => {
                  setCode(normalizeRoomCode(e.target.value));
                  setError("");
                }}
                className="h-14 min-w-0 flex-1 rounded-xl border-2 border-border-strong bg-bg-elevated px-3 text-center text-3xl font-bold tracking-[0.25em] tabular-nums placeholder:text-text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={checking}
                className="h-14 shrink-0 cursor-pointer rounded-xl bg-accent px-6 text-lg font-bold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {checking ? "Ищем…" : "Войти"}
              </button>
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-lg font-semibold text-error">
            {error}
          </p>
        )}
      </form>

      <section>
        <h2 className="text-2xl font-extrabold">Или выбери игру</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {GAMES.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => onPick(g.id)}
                data-game={g.id}
                className="flex h-full w-full cursor-pointer items-center gap-4 rounded-xl border border-border-subtle bg-bg-card p-3.5 text-left hover:border-accent hover:bg-surface-hover"
              >
                <img src={g.picture} alt="" className="h-16 w-16 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-xl leading-tight font-extrabold">{g.title}</span>
                  <span className="mt-0.5 block text-base leading-snug text-text-secondary">{g.short}</span>
                  <span className="mt-1 block text-base font-semibold">{g.who}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
