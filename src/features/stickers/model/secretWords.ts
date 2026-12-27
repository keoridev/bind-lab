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
export const SECRETS: ReadonlyMap<string, string> = new Map([
  ["Digit6 Digit7", "secret_67"],
  [codes("черемша"), "secret_cheremsha"],
  [codes("тралалело"), "secret_shark"],
  [codes("тралала"), "secret_shark"],
  [codes("бобр"), "secret_beaver"],
  [codes("бобер"), "secret_beaver"],
  [codes("бобёр"), "secret_beaver"],
  [codes("краб"), "secret_crab"],
  [codes("котики"), "secret_cats"],
  [codes("матрица"), "secret_matrix"],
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
      // Цифры справа на клавиатуре те же самые
      code = code.replace(/^Numpad(?=\d$)/, "Digit");
      if (!CODES.includes(code) && !/^(Arrow|Digit)/.test(code)) {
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
