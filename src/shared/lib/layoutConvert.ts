// Клавиши ЙЦУКЕН ↔ QWERTY по физическому положению
const RU = "йцукенгшщзхъфывапролджэячсмитьбю";
const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";

const RU_TO_EN = new Map<string, string>();
for (let i = 0; i < RU.length; i++) {
  RU_TO_EN.set(RU[i], EN[i]);
  RU_TO_EN.set(RU[i].toUpperCase(), EN[i].toUpperCase());
}

const EN_TO_RU = new Map<string, string>();
for (const [ru, en] of RU_TO_EN) EN_TO_RU.set(en, ru);

/** Текст, набранный на английской раскладке вместо русской, → что имелось в виду. */
export function latinToRu(text: string): string {
  return Array.from(text, (ch) => EN_TO_RU.get(ch) ?? ch).join("");
}

/** Текст, набранный на русской раскладке вместо английской, → что имелось в виду. */
export function ruToLatin(text: string): string {
  return Array.from(text, (ch) => RU_TO_EN.get(ch) ?? ch).join("");
}

/** Совпадает ли ввод с ожидаемым словом, даже если забыли переключить раскладку. */
export function matchesIgnoringLayout(input: string, expected: string): boolean {
  const a = input.trim().toLowerCase();
  const b = expected.trim().toLowerCase();
  return a === b || ruToLatin(a) === b;
}

/** Есть ли в тексте русские буквы (подсказка «переключи раскладку»). */
export function hasCyrillic(text: string): boolean {
  return /[а-яё]/i.test(text);
}
