import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSecretMatcher, PAUSE_MS } from "./secretWords";

const GOOSE = ["KeyU", "KeyE", "KeyC", "KeyM"];
const KVA = ["KeyR", "KeyD", "KeyF"];

describe("секретные слова", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const type = (keys: string[], gap = 100) => {
    const found: string[] = [];
    const matcher = createSecretMatcher((id) => found.push(id));
    let now = 5000;
    for (const key of keys) matcher.press(key, (now += gap));
    vi.advanceTimersByTime(PAUSE_MS);
    return found;
  };

  it("узнаёт слово по клавишам, раскладка не важна", () => {
    expect(type(GOOSE)).toEqual(["secret_goose"]);
    expect(type(["KeyG", "Space", ...KVA])).toEqual(["secret_ribbit"]);
    expect(type(["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY"])).toEqual(["secret_qwerty"]);
    expect(
      type(["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight"]),
    ).toEqual(["secret_konami"]);
  });

  it("не срабатывает внутри других слов", () => {
    expect(type([...KVA, "KeyL"])).toEqual([]);
    expect(type(["KeyJ", ...KVA])).toEqual([]);
    expect(type([...Array<string>(30).fill("KeyA"), ...KVA])).toEqual([]);
  });

  it("два секрета подряд засчитываются оба", () => {
    const found: string[] = [];
    const matcher = createSecretMatcher((id) => found.push(id));
    GOOSE.forEach((key, i) => matcher.press(key, 5000 + i * 100));
    vi.advanceTimersByTime(PAUSE_MS);
    KVA.forEach((key, i) => matcher.press(key, 6000 + i * 100));
    vi.advanceTimersByTime(PAUSE_MS);
    expect(found).toEqual(["secret_goose", "secret_ribbit"]);
  });

  it("после долгой паузы слово начинается заново", () => {
    expect(type(GOOSE, 2000)).toEqual([]);
  });
});
