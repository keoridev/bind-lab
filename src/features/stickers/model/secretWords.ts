const RU = "йцукенгшщзхъфывапролджэячсмитьбюё";
const CODES = [
  ..."QWERTYUIOP",
  "BracketLeft",
  "BracketRight",
  ..."ASDFGHJKL",
  "Semicolon",
  "Quote",
  ..."ZXCVBNM",
  "Comma",
  "Period",
  "Backquote",
].map((c) => (c.length === 1 ? `Key${c}` : c));

const codes = (word: string) => [...word].map((ch) => CODES[RU.indexOf(ch)]).join(" ");
const UP = "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight";

/** Слова узнаём по клавишам, поэтому раскладка не важна. */
const SECRETS: ReadonlyMap<string, string> = new Map([
  [codes("мяу"), "secret_meow"],
  [codes("ква"), "secret_ribbit"],
  [codes("гусь"), "secret_goose"],
  [codes("спасибо"), "secret_thanks"],
  [codes("йцукен"), "secret_qwerty"],
  [codes("абракадабра"), "secret_magic"],
  [UP, "secret_konami"],
]);

/** Столько молчим после слова: «ква» не должно сработать посреди «квартиры». */
export const PAUSE_MS = 600;
const LONGEST = 16;

/** Собирает нажатия и говорит, когда набрано секретное слово целиком. */
export function createSecretMatcher(onFound: (id: string) => void) {
  let word: string[] = [];
  let last = 0;
  let timer = 0;
  return {
    press(code: string, now: number) {
      window.clearTimeout(timer);
      if (now - last > 1500) word = [];
      last = now;
      if (!CODES.includes(code) && !code.startsWith("Arrow")) {
        word = [];
        return;
      }
      // После длинного слова буфер переполнен, и его хвост за секрет не считаем
      if (word.length <= LONGEST) word.push(code);
      const id = SECRETS.get(word.join(" "));
      if (!id) return;
      timer = window.setTimeout(() => {
        word = [];
        onFound(id);
      }, PAUSE_MS);
    },
    stop() {
      window.clearTimeout(timer);
    },
  };
}
