import { SPEED_SENTENCES } from "./phraseTexts";

export type SpeedTestLang = "RU" | "EN" | "CODE";
export type SpeedTestFormat =
  | { type: "time"; value: 15 | 30 | 60 }
  | { type: "words"; value: 15 | 30 | 50 };

export const RU_WORDS: string[] = [
  "время", "человек", "дело", "жизнь", "день", "рука", "работа", "слово", "место", "вопрос",
  "лицо", "глаз", "страна", "друг", "мир", "дом", "случай", "сторона", "голова", "ребенок",
  "сила", "конец", "вид", "система", "часть", "город", "земля", "машина", "вода", "отец",
  "проблема", "час", "право", "нога", "решение", "дверь", "образ", "история", "власть", "закон",
  "война", "голос", "тысяча", "книга", "возможность", "результат", "ночь", "стол", "имя", "область",
  "статья", "число", "компания", "народ", "группа", "развитие", "процесс", "условие", "средство", "начало",
  "свет", "пора", "путь", "душа", "уровень", "форма", "связь", "минута", "улица", "вечер",
  "качество", "мысль", "дорога", "действие", "месяц", "школа", "цель", "общество", "идея", "проект",
  "код", "экран", "клавиша", "компьютер", "программа", "алгоритм", "данные", "сеть", "сайт", "файл",
  "папка", "текст", "кнопка", "окно", "меню", "поиск", "скорость", "точность", "урок", "задача",
  "ответ", "пример", "список", "строка", "буква", "цифра", "знак", "память", "модуль", "игра",
  "игрок", "команда", "победа", "рекорд", "старт", "финиш", "таймер", "секунда", "быстро", "точно",
  "просто", "легко", "важно", "нужно", "можно", "всегда", "иногда", "сейчас", "потом", "скоро",
  "здесь", "рядом", "вместе", "дальше", "выше", "ниже", "слева", "справа", "вперед", "назад",
  "новый", "старый", "большой", "малый", "главный", "первый", "второй", "третий", "лучший", "умный",
  "чистый", "яркий", "сильный", "быстрый", "смелый", "добрый", "верный", "ясный", "тихий", "громкий",
  "делать", "знать", "стать", "видеть", "хотеть", "думать", "сказать", "говорить", "писать", "читать",
  "учить", "искать", "найти", "открыть", "закрыть", "создать", "понять", "помнить", "решить", "играть",
];

export const EN_WORDS: string[] = [
  "time", "year", "people", "way", "day", "man", "thing", "world", "life", "hand",
  "part", "child", "eye", "place", "work", "week", "case", "point", "group", "number",
  "night", "home", "water", "room", "area", "money", "story", "fact", "month", "right",
  "study", "book", "word", "issue", "side", "kind", "head", "house", "friend", "power",
  "hour", "game", "line", "end", "member", "law", "car", "city", "name", "team",
  "minute", "idea", "body", "back", "face", "level", "office", "door", "health", "person",
  "art", "history", "party", "result", "change", "reason", "girl", "moment", "air", "force",
  "code", "screen", "key", "mouse", "file", "folder", "text", "button", "window", "search",
  "speed", "score", "skill", "lesson", "task", "answer", "list", "string", "letter", "digit",
  "memory", "system", "module", "player", "winner", "record", "start", "finish", "timer", "second",
  "fast", "quick", "smart", "clean", "bright", "strong", "clear", "simple", "easy", "ready",
  "always", "often", "never", "today", "soon", "here", "there", "near", "next", "first",
  "second", "third", "best", "good", "new", "great", "high", "small", "large", "long",
  "make", "know", "take", "see", "come", "think", "look", "want", "give", "use",
  "find", "tell", "ask", "seem", "feel", "try", "leave", "call", "keep", "let",
  "begin", "help", "talk", "turn", "start", "show", "hear", "play", "run", "move",
  "live", "hold", "bring", "write", "read", "learn", "open", "close", "build", "create",
];

export const CODE_SNIPPETS: string[] = [
  "const", "let", "function", "return", "export", "import", "from", "default",
  "<div>", "</div>", "<span>", "</span>", "<button>", "</button>", "<input />",
  'class="card"', 'id="app"', 'type="text"', "onClick={run}", "value={count}",
  "useState(0)", "useEffect(() => {})", "console.log(data)", "items.map((x) => x)",
  "if (ready)", "else", "true", "false", "null", "async", "await", "fetch(url)",
  "length", "push(item)", "filter(Boolean)", "Math.round(n)", "document.title",
  "window.focus()", "e.preventDefault()", "setCount(count + 1)", "interface Props {}",
  "type Key = string;", "const sum = a + b;", "return result;", "flex gap-2",
];

/** Что печатаем в тесте скорости: случайные слова или связные предложения. */
export type SpeedTestContent = "words" | "sentences";

/** Перемешанные предложения подряд, обрезанные ровно до wordCount слов. */
export function generateSentenceText(
  lang: "RU" | "EN",
  wordCount: number,
  random: () => number = Math.random
): string {
  const pool = lang === "RU" ? SPEED_SENTENCES.ru : SPEED_SENTENCES.en;
  const words: string[] = [];
  let bag: string[] = [];
  let prev = "";
  while (words.length < wordCount) {
    if (bag.length === 0) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[0] === prev && bag.length > 1) bag.push(bag.shift()!);
    }
    const sentence = bag.shift()!;
    prev = sentence;
    words.push(...sentence.split(" "));
  }
  return words.slice(0, wordCount).join(" ");
}

export function generateSpeedTestText(
  lang: SpeedTestLang,
  wordCount: number,
  content: SpeedTestContent = "words"
): string {
  if (content === "sentences" && lang !== "CODE") {
    return generateSentenceText(lang, wordCount);
  }
  const pool =
    lang === "RU" ? RU_WORDS : lang === "EN" ? EN_WORDS : CODE_SNIPPETS;

  const result: string[] = [];
  let prev = "";

  for (let i = 0; i < wordCount; i++) {
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate === prev && pool.length > 1) {
      candidate = pool[(pool.indexOf(candidate) + 1) % pool.length];
    }
    prev = candidate;
    result.push(candidate);
  }

  return result.join(" ");
}

