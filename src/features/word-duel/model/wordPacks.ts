export type WordPackId = "words" | "names" | "it" | "english";

export interface WordPack {
  id: WordPackId;
  title: string;
  desc: string;
  lang: "RU" | "EN";
  words: readonly string[];
}

export const WORD_PACKS: readonly WordPack[] = [
  {
    id: "words",
    title: "Обычные слова",
    desc: "Понятные русские слова на каждый день",
    lang: "RU",
    words: [
      "окно", "книга", "урок", "школа", "парк", "небо", "облако", "река",
      "берег", "ветер", "мост", "дорога", "дом", "двор", "комната", "стол",
      "лампа", "время", "утро", "вечер", "зима", "весна", "лето", "осень",
      "дружба", "игра", "команда", "победа", "задача", "ответ", "идея", "план",
      "музыка", "песня", "город", "улица", "поезд", "карта", "звезда", "луна",
      "солнце", "трава", "лес", "озеро", "гора", "волна", "экран", "звук",
    ],
  },
  {
    id: "names",
    title: "Имена",
    desc: "Популярные имена с заглавной буквы (тренирует Shift)",
    lang: "RU",
    words: [
      "Анна", "Олег", "Максим", "Даша", "София", "Артем", "Кирилл", "Алина",
      "Иван", "Мария", "Егор", "Полина", "Тимур", "Диана", "Никита", "Вика",
      "Роман", "Арина", "Денис", "Ксения", "Илья", "Вера", "Миша", "Настя",
      "Павел", "Юля", "Сергей", "Таня", "Глеб", "Ольга", "Лев", "Ева",
      "Адам", "Нина", "Ян", "Рита", "Филипп", "Злата", "Борис", "Ульяна",
    ],
  },
  {
    id: "it",
    title: "IT и код",
    desc: "Частые слова из HTML, CSS и JavaScript",
    lang: "EN",
    words: [
      "html", "css", "flex", "grid", "div", "span", "class", "style",
      "input", "button", "label", "form", "link", "nav", "main", "aside",
      "state", "props", "hook", "fetch", "async", "await", "const", "return",
      "array", "index", "click", "focus", "hover", "width", "color", "border",
      "margin", "padding", "gap", "center", "block", "inline", "node", "tree",
    ],
  },
  {
    id: "english",
    title: "English",
    desc: "Короткие популярные английские слова",
    lang: "EN",
    words: [
      "apple", "cloud", "music", "dream", "river", "spark", "green", "light",
      "night", "story", "world", "smile", "friend", "magic", "power", "speed",
      "focus", "space", "earth", "ocean", "brain", "learn", "build", "write",
      "mouse", "paper", "table", "chair", "clock", "phone", "sound", "video",
      "happy", "sunny", "brave", "smart", "quick", "clean", "fresh", "sweet",
    ],
  },
];

export function getWordPack(id: WordPackId): WordPack {
  return WORD_PACKS.find((p) => p.id === id) ?? WORD_PACKS[0];
}

/** Детерминированный генератор (Mulberry32) — оба игрока получают одинаковый список слов. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateRoundWords(
  packId: WordPackId,
  count: number,
  seed: number
): string[] {
  const pool = [...getWordPack(packId).words];
  const rand = mulberry32(seed);
  const result: string[] = [];

  let lastWord = "";
  while (result.length < count) {
    // Перемешиваем копию Fisher–Yates
    const batch = [...pool];
    for (let i = batch.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [batch[i], batch[j]] = [batch[j], batch[i]];
    }
    for (const w of batch) {
      if (result.length >= count) break;
      if (w === lastWord && batch.length > 1) continue;
      result.push(w);
      lastWord = w;
    }
  }
  return result;
}

/** Длина кода комнаты: 4 цифры — легко продиктовать и набрать при любой раскладке. */
export const ROOM_CODE_LENGTH = 4;

/** Код комнаты из цифр: дети с русской раскладкой не смогут набрать латинские буквы. */
export function generateRoomCode(length = ROOM_CODE_LENGTH): string {
  let out = String(1 + Math.floor(Math.random() * 9)); // без ведущего нуля
  for (let i = 1; i < length; i += 1) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

/** Оставляет только цифры кода: «12 34», «№1234» и т. п. превращаются в «1234». */
export function normalizeRoomCode(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^\\d{${ROOM_CODE_LENGTH}}$`).test(code);
}
