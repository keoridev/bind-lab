import type { TopicLevel } from "./schema";

/**
 * Курс «Предложения»: настоящие фразы вместо наборов букв, от лёгких к сложным.
 * Тексты лежат в widgets/typing-simulator/model/phraseTexts.ts: каждая попытка берёт новую фразу.
 * Курс стоит в конце «Печати», поэтому индексы прогресса старых уровней не сдвигаются.
 */

interface PhraseDef {
  id: string;
  stage: string;
  title: string;
  desc: string;
  life: string;
  comboLabel: string;
  steps: string[];
  exam?: { minAccuracy: number; minCpm: number };
}

const S1 = "1 · Лёгкие";
const S2 = "2 · Средние";
const S3 = "3 · Сложные";
const S4 = "4 · Мастер";

const PHRASE_DEFS: PhraseDef[] = [
  {
    id: "typ_phrase_home",
    stage: S1,
    title: "Удобные слова",
    desc: "Слова только из домашнего ряда: пальцы почти не двигаются.",
    life: "С удобных слов легче всего поймать ритм — как разминка перед бегом.",
    comboLabel: "Домашний ряд",
    steps: ["Держи пальцы на ФЫВА и ОЛДЖ.", "Печатай ровно, без спешки."],
  },
  {
    id: "typ_phrase_simple",
    stage: S1,
    title: "Простые фразы",
    desc: "Короткая фраза из частых слов. Без заглавных букв и знаков.",
    life: "Так выглядит обычная переписка: короткие слова подряд.",
    comboLabel: "Маленькие буквы",
    steps: [
      "Читай слово целиком, а не по буквам.",
      "Пробел — большим пальцем.",
    ],
  },
  {
    id: "typ_phrase_sentence",
    stage: S2,
    title: "Предложение с точкой",
    desc: "Одно предложение: заглавная буква в начале и точка в конце.",
    life: "Каждое сообщение и сочинение начинается с заглавной и кончается точкой.",
    comboLabel: "Заглавная + точка",
    steps: [
      "Заглавную букву — с Shift другой руки.",
      "Точка в русской раскладке — справа внизу, рядом с правым Shift.",
    ],
  },
  {
    id: "typ_phrase_two",
    stage: S2,
    title: "Два предложения",
    desc: "Два предложения подряд: после точки — пробел и снова заглавная.",
    life: "Так пишутся ответы учителю, сообщения и посты.",
    comboLabel: "Точка · пробел · Shift",
    steps: ["После точки ставь пробел.", "Новое предложение — с заглавной."],
  },
  {
    id: "typ_phrase_punct",
    stage: S3,
    title: "Запятые, вопросы, восклицания",
    desc: "Фразы с запятыми, вопросом и восклицанием.",
    life: "Живая речь: вопросы, ответы, эмоции — всё это знаки препинания.",
    comboLabel: ", ? !",
    steps: [
      "В русской раскладке запятая — Shift + точка.",
      "«?» и «!» — тоже через Shift.",
    ],
  },
  {
    id: "typ_phrase_long",
    stage: S3,
    title: "Длинные слова",
    desc: "Предложение из длинных слов. Не торопись — следи за каждой буквой.",
    life: "Длинные слова учат держать внимание и не терять место в слове.",
    comboLabel: "Длинные слова",
    steps: [
      "Дели длинное слово на слоги про себя.",
      "Точность важнее скорости.",
    ],
  },
  {
    id: "typ_phrase_paragraph",
    stage: S4,
    title: "Абзац с цифрами",
    desc: "Небольшой абзац: несколько предложений, цифры и знаки.",
    life: "Так выглядит настоящий текст: доклад, письмо или пост.",
    comboLabel: "Абзац",
    steps: [
      "Цифры — в верхнем ряду, не смотри на клавиатуру.",
      "Если ошибся — просто продолжай.",
    ],
  },
  {
    id: "typ_exam_phrases",
    stage: S4,
    title: "Экзамен: предложения",
    desc: "Абзац без подсказок. Для зачёта: точность от 93% и скорость от 110 Зн/мин.",
    life: "Подтверждает, что ты уверенно печатаешь обычный текст.",
    comboLabel: "Экзамен · ≥ 93%",
    steps: [
      "Подсказок нет — смотри только на текст.",
      "Для зачёта: точность от 93% и скорость от 110 Зн/мин.",
    ],
    exam: { minAccuracy: 93, minCpm: 110 },
  },
];

export const PHRASE_LEVELS: Omit<TopicLevel, "steps">[] = PHRASE_DEFS.map(
  (def, i) => ({
    id: def.id,
    topic: "typing",
    typingTrack: "phrases",
    stageLabel: def.stage,
    order: 100 + i,
    title: def.title,
    desc: def.desc,
    life: def.life,
    comboLabel: def.comboLabel,
    keys: [{ id: "Space", label: "Пробел" }],
    ...(def.exam
      ? {
          isExam: true,
          minAccuracy: def.exam.minAccuracy,
          minCpm: def.exam.minCpm,
        }
      : {}),
  }),
);

export const PHRASE_STEPS: Record<string, string[]> = Object.fromEntries(
  PHRASE_DEFS.map((def) => [def.id, def.steps]),
);
