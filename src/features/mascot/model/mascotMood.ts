export type MascotMood = "idle" | "hint" | "happy" | "oops";

export interface MascotState {
  mood: MascotMood;
  phrase: string;
}

export interface MascotInput {
  statusKind: "idle" | "success" | "error";
  combo: number;
  examMode: boolean;
  isIdleHint: boolean;
  hasVirtualMod: boolean;
  levelId: string;
  /** Детский режим: короткие добрые реплики. */
  kids?: boolean;
  /** Вариант «Школьник» (10–12 лет): те же реплики спокойнее и без сюсюканья. */
  teen?: boolean;
}

const IDLE_PHRASES = [
  "Я рядом, пробуй спокойно!",
  "Готов? Жми клавиши смело.",
  "Не спеши, всё получится!",
] as const;

const HINT_PHRASES = [
  "Посмотри на подсветку клавиш рядом.",
  "Сначала зажми модификатор, потом клавишу.",
  "Кликай по кейкапам, если нужна помощь.",
] as const;

const OOPS_PHRASES = [
  "Ничего страшного, попробуй ещё раз!",
  "Почти вышло — проверь комбинацию.",
  "Без спешки, сделай ещё попытку.",
] as const;

function pickStable(list: readonly string[], seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return list[hash % list.length];
}

/**
 * Вычисляет текущую эмоцию и короткую реплику маскота.
 * В режиме экзамена (examMode) никогда не выдаёт подсказки по клавишам.
 */
const KIDS_HAPPY = ["Ура! Отлично получилось!", "Ты супер!", "Молодец! Так держать!", "Вжух, и готово!", "Лягух доволен!", "Плюс тысяча ауры!"] as const;
const KIDS_OOPS = [
  "Ничего страшного, нажми эту клавишу!",
  "Почти! Попробуем ещё разок?",
  "Бывает! Даже лягух ошибается.",
] as const;

const TEEN_HAPPY = ["Чётко! Идём дальше.", "Отлично, так держать!", "Есть! Следующий уровень ждёт.", "Стонкс! Погнали дальше.", "Плюс тысяча ауры."] as const;
const TEEN_OOPS = ["Не страшно, пробуй ещё раз.", "Почти! Проверь комбинацию.", "Не стонкс. Ещё разок!", "Это не баг, это тренировка."] as const;

export function resolveMascotState(input: MascotInput): MascotState {
  const base = resolveBaseMascotState(input);
  if ((!input.kids && !input.teen) || input.examMode) return base;
  const seed = `${input.levelId}-${input.combo}`;
  if (input.teen) {
    if (base.mood === "happy") return { mood: "happy", phrase: pickStable(TEEN_HAPPY, seed) };
    if (base.mood === "oops") return { mood: "oops", phrase: pickStable(TEEN_OOPS, seed) };
    if (base.mood === "idle") return { mood: "idle", phrase: "Погнали! Покажи, что умеешь." };
    return base;
  }
  if (base.mood === "happy") {
    return { mood: "happy", phrase: pickStable(KIDS_HAPPY, seed) };
  }
  if (base.mood === "oops") {
    return { mood: "oops", phrase: pickStable(KIDS_OOPS, seed) };
  }
  if (base.mood === "idle") {
    return { mood: "idle", phrase: "Привет! Давай попробуем вместе!" };
  }
  return base;
}

function resolveBaseMascotState(input: MascotInput): MascotState {
  const { statusKind, combo, examMode, isIdleHint, hasVirtualMod, levelId } =
    input;

  if (statusKind === "success") {
    if (combo >= 5) {
      return {
        mood: "happy",
        phrase: `Серия x${combo}! Отличный ритм!`,
      };
    }
    if (combo >= 2) {
      return {
        mood: "happy",
        phrase: `Класс! ${combo} подряд без ошибок!`,
      };
    }
    return {
      mood: "happy",
      phrase: "Точно в цель! Идём дальше.",
    };
  }

  if (statusKind === "error") {
    return {
      mood: "oops",
      phrase: pickStable(OOPS_PHRASES, `${levelId}-${combo}`),
    };
  }

  if (examMode) {
    return {
      mood: "idle",
      phrase: "Режим экзамена — верю в тебя!",
    };
  }

  if (hasVirtualMod) {
    return {
      mood: "hint",
      phrase: "Модификатор зажат — жми вторую клавишу!",
    };
  }

  if (isIdleHint) {
    return {
      mood: "hint",
      phrase: pickStable(HINT_PHRASES, levelId),
    };
  }

  return {
    mood: "idle",
    phrase: pickStable(IDLE_PHRASES, levelId),
  };
}
