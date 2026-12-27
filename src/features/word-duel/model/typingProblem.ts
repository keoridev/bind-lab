/** Что не так с набранным словом. Причину называем, если она не в опечатке, а в клавиатуре. */
export function typingProblem(word: string, typed: string, lang: "RU" | "EN"): string | null {
  if (!typed || word.startsWith(typed)) return null;
  if (lang === "RU" ? /[a-z[\];']/i.test(typed) : /[а-яё]/i.test(typed)) {
    return `Сотри и переключи клавиатуру на ${lang === "RU" ? "русский" : "английский"} язык`;
  }
  const small = word.toLowerCase();
  if (small.startsWith(typed.toLowerCase())) {
    return word === small
      ? "Сотри и печатай маленькими буквами: выключи Caps Lock"
      : "Сотри: имя пишется с большой буквы, а дальше маленькие. Помогает Shift";
  }
  return "Ошибка! Сотри её клавишей Backspace";
}
