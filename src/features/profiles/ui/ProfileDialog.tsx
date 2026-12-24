import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { ArrowLeft, Trash2, X } from "lucide-react";
import { useAuthStore } from "@/features/auth";
import { isSupabaseConfigured } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import {
  activeProfile,
  chooseProfile,
  cleanPlayerName,
  cn,
  hasUnnamedProgress,
  isRealPlayerName,
  listProfiles,
  markProfileChosen,
  PLAYER_NAME_MAX,
  type Profile,
  removeProfile,
  saveProfile,
} from "@/shared/lib";
import {
  CLASS_CODE_LENGTH,
  type ClassInfo,
  cleanClassCode,
  formatClassCode,
  openClass,
} from "../api/classApi";
import { flushStudent } from "../model/useStudentSync";

const LAST_CLASS_KEY = "bindlab-class";

function readLastClass(): string {
  try {
    return cleanClassCode(localStorage.getItem(LAST_CLASS_KEY) ?? "");
  } catch {
    return "";
  }
}

type Step = "people" | "name" | "code" | "class" | "whose";

const BIG =
  "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border border-border-subtle bg-bg-elevated px-4 text-left text-lg font-bold text-text-primary transition-colors hover:border-border-strong hover:bg-surface-hover disabled:cursor-default disabled:opacity-60";
const PRIMARY =
  "min-h-12 w-full cursor-pointer rounded-xl bg-accent px-5 text-lg font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";
const LINK =
  "min-h-11 cursor-pointer rounded-lg px-3 text-base font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary";
const INPUT =
  "h-14 w-full rounded-xl border-2 border-border-subtle bg-bg-primary px-4 text-xl font-semibold text-text-primary focus:border-accent focus:outline-none";

interface ProfileDialogProps {
  /** Код из ссылки учителя: сразу открываем список класса. */
  classCode?: string;
  onClose: () => void;
}

/** «Кто занимается?»: выбрать себя, добавить имя или войти в класс по коду. */
export function ProfileDialog({ classCode = "", onClose }: ProfileDialogProps) {
  const [people, setPeople] = useState(listProfiles);
  const [step, setStep] = useState<Step>(classCode ? "code" : people.length ? "people" : "name");
  const [name, setName] = useState("");
  const [code, setCode] = useState(classCode || readLastClass);
  const [info, setInfo] = useState<ClassInfo | null>(null);
  const [pending, setPending] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const signedIn = useAuthStore((s) => s.user !== null);
  const me = activeProfile();
  const unnamed = hasUnnamedProgress();
  const boxRef = useRef<HTMLDivElement>(null);

  const close = () => {
    markProfileChosen();
    onClose();
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
      }
      // Клавиши из окна не должны попадать в урок под ним
      e.stopPropagation();
    };
    const box = boxRef.current;
    box?.addEventListener("keydown", onKey);
    return () => box?.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    boxRef.current
      ?.querySelector<HTMLElement>("input, [data-first]")
      ?.focus();
  }, [step]);

  const go = async (id: string | null) => {
    setBusy(true);
    await flushStudent();
    chooseProfile(id);
    window.location.assign(ROUTES.HOME);
  };

  const add = (profile: Profile) => {
    const known = listProfiles().some((p) => p.id === profile.id);
    // Уроки из аккаунта остаются в аккаунте, их не предлагаем
    if (!known && unnamed && !signedIn) {
      setPending(profile);
      setStep("whose");
      return;
    }
    saveProfile(profile);
    void go(profile.id);
  };

  const submitName = (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanPlayerName(name);
    if (!isRealPlayerName(clean)) return setError("Напиши своё имя, хотя бы две буквы.");
    if (people.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      return setError(`${clean} уже есть в списке. Если это не ты, добавь первую букву фамилии.`);
    }
    add({ id: `p${Date.now().toString(36)}`, name: clean });
  };

  const findClass = async (raw: string) => {
    const clean = cleanClassCode(raw);
    if (clean.length !== CLASS_CODE_LENGTH) {
      return setError(`В коде класса ${CLASS_CODE_LENGTH} цифр. Спроси его у учителя.`);
    }
    setBusy(true);
    setError("");
    try {
      const found = await openClass(clean);
      if (!found) {
        setError("Такого класса нет. Проверь цифры.");
        setStep("code");
        return;
      }
      try {
        localStorage.setItem(LAST_CLASS_KEY, clean);
      } catch {
        // код придётся ввести ещё раз
      }
      setInfo(found);
      setStep("class");
    } catch {
      setError("Не получилось открыть класс. Проверь интернет и попробуй ещё раз.");
      setStep("code");
    } finally {
      setBusy(false);
    }
  };
  const openLinked = useRef(findClass);
  useEffect(() => {
    if (!classCode) return;
    const id = window.setTimeout(() => void openLinked.current(classCode), 0);
    return () => window.clearTimeout(id);
  }, [classCode]);

  const titles: Record<Step, string> = {
    people: "Кто занимается?",
    name: "Как тебя зовут?",
    code: "Код класса",
    class: info ? `${info.name}: найди себя` : "Найди себя",
    whose: "Это твои уроки?",
  };
  const toClass = () => {
    setError("");
    if (readLastClass()) void findClass(readLastClass());
    else setStep("code");
  };

  let body: ReactNode;
  if (step === "people") {
    body = (
      <>
        <ul className="flex flex-col gap-2">
          {people.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              <button
                type="button"
                data-first={i === 0 ? "" : undefined}
                disabled={busy}
                onClick={() => (p.id === me?.id ? close() : void go(p.id))}
                className={cn(BIG, p.id === me?.id && "border-accent")}
              >
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.className && (
                  <span className="shrink-0 text-base font-normal text-text-secondary">{p.className}</span>
                )}
              </button>
              {editing && (
                <button
                  type="button"
                  aria-label={`Убрать ${p.name}`}
                  onClick={() => {
                    const question = p.studentId
                      ? `Убрать «${p.name}» с этого компьютера? Уроки сохранены в классе.`
                      : `Убрать «${p.name}»? Уроки и рекорды удалятся, вернуть их нельзя.`;
                    if (!window.confirm(question)) return;
                    removeProfile(p.id);
                    if (p.id === me?.id) window.location.assign(ROUTES.HOME);
                    else setPeople(listProfiles());
                  }}
                  className="inline-flex h-14 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-surface-hover hover:text-error"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
            </li>
          ))}
          {(unnamed || signedIn) && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => (me ? void go(null) : close())}
                className={cn(BIG, "font-semibold", !me && "border-accent")}
              >
                {signedIn ? "Мой аккаунт" : "Без имени"}
              </button>
            </li>
          )}
        </ul>
        <div className="mt-4 flex flex-wrap gap-1">
          <button type="button" onClick={() => setStep("name")} className={LINK}>
            Меня тут нет
          </button>
          {isSupabaseConfigured && (
            <button type="button" disabled={busy} onClick={toClass} className={LINK}>
              Я из класса
            </button>
          )}
          <button type="button" onClick={() => setEditing((v) => !v)} className={cn(LINK, "ml-auto font-normal")}>
            {editing ? "Готово" : "Изменить список"}
          </button>
        </div>
      </>
    );
  } else if (step === "name") {
    body = (
      <form onSubmit={submitName} className="flex flex-col gap-3">
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          maxLength={PLAYER_NAME_MAX}
          autoComplete="off"
          aria-label="Твоё имя"
          aria-invalid={error !== ""}
          className={INPUT}
        />
        <button type="submit" disabled={busy} className={PRIMARY}>
          Готово
        </button>
        {isSupabaseConfigured && (
          <button type="button" disabled={busy} onClick={toClass} className={LINK}>
            У меня есть код класса
          </button>
        )}
      </form>
    );
  } else if (step === "code") {
    body = (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void findClass(code);
        }}
        className="flex flex-col gap-3"
      >
        <input
          value={formatClassCode(code)}
          onChange={(e) => {
            setCode(cleanClassCode(e.target.value));
            setError("");
          }}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0000 0000"
          aria-label="Код класса, 8 цифр"
          aria-invalid={error !== ""}
          className={cn(INPUT, "text-center text-2xl tracking-widest tabular-nums")}
        />
        <button type="submit" disabled={busy} className={PRIMARY}>
          {busy ? "Ищу…" : "Дальше"}
        </button>
      </form>
    );
  } else if (step === "class" && info) {
    body = (
      <>
        {info.students.length === 0 && (
          <p className="text-base text-text-secondary">В классе пока нет имён. Скажи об этом учителю.</p>
        )}
        <ul className="grid gap-2 sm:grid-cols-2">
          {info.students.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                data-first={i === 0 ? "" : undefined}
                disabled={busy}
                onClick={() =>
                  add({
                    id: `s-${s.id}`,
                    name: s.name,
                    studentId: s.id,
                    classCode: info.code,
                    className: info.name,
                  })
                }
                className={BIG}
              >
                <span className="truncate">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setStep("code")} className={cn(LINK, "mt-3")}>
          Это не мой класс
        </button>
      </>
    );
  } else if (step === "whose" && pending) {
    const answer = (mine: boolean) => {
      saveProfile(pending, mine);
      void go(pending.id);
    };
    body = (
      <>
        <p className="text-base text-text-secondary">
          На этом компьютере уже есть пройденные уроки, но без имени.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" data-first="" disabled={busy} onClick={() => answer(true)} className={BIG}>
            Да, это мои
          </button>
          <button type="button" disabled={busy} onClick={() => answer(false)} className={BIG}>
            Нет, начну сначала
          </button>
        </div>
      </>
    );
  }

  return (
    <div
      data-timer-ignore
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl bg-bg-card p-6"
      >
        <div className="mb-4 flex items-center gap-2">
          {(step === "code" || step === "class" || (step === "name" && people.length > 0)) && (
            <button
              type="button"
              aria-label="Назад"
              onClick={() => {
                setError("");
                setStep(people.length ? "people" : "name");
              }}
              className="-ml-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-hover"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <h2 id="profile-title" className="min-w-0 flex-1 text-2xl font-extrabold text-text-primary">
            {titles[step]}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Закрыть"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-hover"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && (
          <p role="alert" className="mb-3 text-base font-semibold text-error">
            {error}
          </p>
        )}
        {body}
      </div>
    </div>
  );
}
