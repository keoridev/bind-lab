import { describe, expect, it } from "vitest";
import {
  chainPlaces,
  dropChainPlayers,
  ERROR_TIME_PENALTY_MS,
  expireChainTime,
  MAX_ATTEMPTS,
  MAX_HEARTS,
  skipChainTurn,
  startChainMatch,
  submitChainWord,
  turnsUntil,
} from "./chainEngine";

function createTestGame(
  startingLetter = "К",
  startingPlayerIndex: 0 | 1 = 0,
  initialTimeMs = 60_000
) {
  return startChainMatch({
    players: [
      { id: "p1", name: "Алиса" },
      { id: "p2", name: "Борис" },
    ],
    startingLetter,
    startingPlayerIndex,
    category: "all",
    initialTimeMs,
    nowMs: 1_000,
  });
}

describe("word-chain engine (шахматные часы и 5 попыток на всю игру)", () => {
  it("принимает «оливье» и «острый», замораживает таймер ответившего и считает слова", () => {
    let state = createTestGame("О", 0, 60_000);

    // Алиса думала 4 секунды и ввела «Оливье» -> таймер Алисы замер на 56с, у неё 1 слово, ход Бориса на «Е»
    state = submitChainWord(state, "Оливье", 5_000);
    expect(state.activePlayerIndex).toBe(1);
    expect(state.currentLetter).toBe("Е");
    expect(state.players[0].timeLeftMs).toBe(56_000);
    expect(state.players[0].wordsCount).toBe(1);
    expect(state.players[1].timeLeftMs).toBe(60_000);

    // Борис думал 3 секунды и ввёл «енот» -> на «Т», затем Алиса «трава» -> «А», Борис «арбуз» -> «З», проверим «острый» на отдельной игре
    let state2 = createTestGame("О", 0, 60_000);
    state2 = submitChainWord(state2, "Острый", 3_000);
    expect(state2.activePlayerIndex).toBe(1);
    expect(state2.currentLetter).toBe("Р");
    expect(state2.players[0].wordsCount).toBe(1);
  });

  it("за забытую раскладку не наказывает, а подсказывает", () => {
    const before = createTestGame("П", 0);
    const after = submitChainWord(before, "gjxnf", 4_000);
    expect(after.lastFeedback?.text).toContain("Переключи клавиатуру на русский язык");
    expect(after.players).toEqual(before.players);
    expect(after.turnStartedAtMs).toBe(before.turnStartedAtMs);
    expect(submitChainWord(before, "123", 4_000).lastFeedback?.text).toContain("русскими буквами");
  });

  it("пропускает неигровые окончания ь/ъ/ы/й (тетрадь -> Д)", () => {
    let state = createTestGame("Т", 0);
    state = submitChainWord(state, "тетрадь", 2_000);
    expect(state.currentLetter).toBe("Д");
    expect(state.activePlayerIndex).toBe(1);
  });

  it("5 попыток даются НА ВСЮ ИГРУ (не сбрасываются после верного хода) + штраф времени за ошибку", () => {
    let state = createTestGame("К", 0, 60_000);

    // Алиса ошибается 2 раза за 2 сек -> потрачено 2 попытки (осталось 3 на всю игру) и штраф времени
    state = submitChainWord(state, "карондаш", 2_000);
    expect(state.players[0].attemptsLeft).toBe(4);
    expect(state.players[0].timeLeftMs).toBe(60_000 - 1_000 - ERROR_TIME_PENALTY_MS);

    state = submitChainWord(state, "карондаш", 3_000);
    expect(state.players[0].attemptsLeft).toBe(3);

    // Алиса отвечает верно «карандаш» -> ход Бориса, у Бориса все 5 попыток, а у Алисы так и осталось 3!
    state = submitChainWord(state, "карандаш", 4_000);
    expect(state.activePlayerIndex).toBe(1);
    expect(state.players[1].attemptsLeft).toBe(MAX_ATTEMPTS);
    expect(state.players[0].attemptsLeft).toBe(3);

    // Борис отвечает «школа» -> ход возвращается Алисе, у неё по-прежнему 3 попытки (не 5!)
    state = submitChainWord(state, "школа", 5_000);
    expect(state.activePlayerIndex).toBe(0);
    expect(state.players[0].attemptsLeft).toBe(3);
    expect(state.attemptsLeft).toBe(3);

    // Алиса тратит оставшиеся 3 попытки -> сразу проигрывает игру!
    state = submitChainWord(state, "абракадабра", 6_000);
    state = submitChainWord(state, "абракадабра", 7_000);
    expect(state.phase).toBe("playing");
    expect(state.players[0].attemptsLeft).toBe(1);

    state = submitChainWord(state, "абракадабра", 8_000);
    expect(state.phase).toBe("finished");
    expect(state.finishKind).toBe("attempts");
    expect(state.winnerId).toBe("p2");
    expect(state.loserId).toBe("p1");
  });

  it("когда время истекает, побеждает тот, кто написал больше слов", () => {
    let state = createTestGame("К", 0, 30_000);

    // Алиса написала «карандаш» (1 слово), Борис пропустил ход (-1 сердечко, 0 слов), Алиса написала «шапка» (2 слова)
    state = submitChainWord(state, "карандаш", 2_000);
    state = skipChainTurn(state, 4_000);
    state = submitChainWord(state, "шапка", 6_000);

    // Теперь ход Бориса (у Алисы 2 слова, у Бориса 0 слов) и у Бориса заканчивается время
    const finished = expireChainTime(state);
    expect(finished.phase).toBe("finished");
    expect(finished.finishKind).toBe("time");
    expect(finished.winnerId).toBe("p1");
    expect(finished.loserId).toBe("p2");

    // Даже если бы время вышло на ходу Алисы, у Алисы 2 слова против 1 слова Бориса -> побеждает Алиса по количеству слов!
    let state2 = submitChainWord(state, "арбуз", 8_000); // теперь у Алисы 2 слова, у Бориса 1 слово, ход Алисы
    expect(state2.activePlayerIndex).toBe(0);
    state2 = expireChainTime(state2);
    expect(state2.winnerId).toBe("p1");
  });

  it("сжигает 1 сердечко при пропуске и завершает игру при потере всех 3 сердечек", () => {
    let state = createTestGame("К", 0);
    state = skipChainTurn(state, 2_000);
    expect(state.players[0].hearts).toBe(MAX_HEARTS - 1);
    state = submitChainWord(state, "карандаш", 3_000);
    state = skipChainTurn(state, 4_000);
    state = submitChainWord(state, "шапка", 5_000);
    state = skipChainTurn(state, 6_000);
    expect(state.phase).toBe("finished");
    expect(state.finishKind).toBe("hearts");
    expect(state.winnerId).toBe("p2");
  });
});

describe("цепочка компанией", () => {
  const four = (initialTimeMs = 60_000) =>
    startChainMatch({
      players: ["Сова", "Лиса", "Ёжик", "Бобр"].map((name, i) => ({ id: `p${i}`, name })),
      startingLetter: "К",
      startingPlayerIndex: 3,
      category: "all",
      initialTimeMs,
      nowMs: 1_000,
    });

  it("ходят по кругу, часы идут только у того, кто ходит", () => {
    let s = four();
    s = submitChainWord(s, "кот", 6_000); // Бобр
    expect(s.activePlayerIndex).toBe(0);
    s = submitChainWord(s, "трава", 8_000); // Сова
    s = submitChainWord(s, "арбуз", 11_000); // Лиса
    expect(s.activePlayerIndex).toBe(2);
    expect(s.players.map((p) => p.timeLeftMs)).toEqual([58_000, 57_000, 60_000, 55_000]);
  });

  it("у кого вышло время, тот выбывает, а остальные играют дальше", () => {
    let s = expireChainTime(four(), 60_000);
    expect(s.phase).toBe("playing");
    expect(s.players[3]).toMatchObject({ out: "time", timeLeftMs: 0 });
    expect(s.activePlayerIndex).toBe(0);
    // Сова пропускает, пока не кончатся сердечки; Бобра в кругу больше нет
    for (let round = 0; round < MAX_HEARTS; round += 1) {
      expect(s.activePlayerIndex).toBe(0);
      s = skipChainTurn(s, 60_000);
      if (round < MAX_HEARTS - 1) {
        s = submitChainWord(s, ["кот", "арбуз"][round], 60_000);
        s = submitChainWord(s, ["трава", "зебра"][round], 60_000);
      }
    }
    expect(s.players[0].out).toBe("hearts");
    expect(s.phase).toBe("playing");
    expect(s.activePlayerIndex).toBe(1);
  });

  it("побеждает тот, у кого больше слов, даже если его время уже вышло", () => {
    let s = submitChainWord(four(), "кот", 1_000); // Бобр: 1 слово
    for (let i = 0; i < 3; i += 1) s = skipChainTurn(s, 1_000);
    s = expireChainTime(s, 60_000); // время Бобра
    s = expireChainTime(s, 120_000);
    s = expireChainTime(s, 180_000);
    expect(s.phase).toBe("finished");
    expect(s.winnerId).toBe("p3");
    expect(chainPlaces(s).map((p) => p.name)).toEqual(["Бобр", "Ёжик", "Лиса", "Сова"]);
  });

  it("кто потратил все попытки, выиграть уже не может", () => {
    let s = submitChainWord(four(), "кот", 0);
    for (let i = 0; i < 3; i += 1) s = skipChainTurn(s, 0);
    for (let i = 0; i < MAX_ATTEMPTS; i += 1) s = submitChainWord(s, "йцук", 0);
    expect(s.players[3].out).toBe("attempts");
    expect(s.phase).toBe("playing");
    s = expireChainTime(s, 60_000);
    s = expireChainTime(s, 120_000);
    expect(s.winnerId).toBe("p2");
    expect(chainPlaces(s).at(-1)?.name).toBe("Бобр");
  });

  it("кто ушёл из комнаты, того больше не ждут", () => {
    let s = dropChainPlayers(four(), new Set(["p3", "p0"]), 9_000);
    expect(s.activePlayerIndex).toBe(1);
    expect(s.turnStartedAtMs).toBe(9_000);
    expect(s.players.map((p) => p.out)).toEqual(["left", null, null, "left"]);
    // Ушёл не тот, кто ходит: его ход не прерывается
    s = dropChainPlayers(s, new Set(["p2"]), 20_000);
    expect(s).toMatchObject({ phase: "finished", winnerId: "p1" });
    expect(dropChainPlayers(s, new Set(["p1"]), 21_000)).toBe(s);
  });

  it("говорит, через сколько ходов очередь", () => {
    const s = four();
    expect(["p3", "p0", "p1", "p2"].map((id) => turnsUntil(s, id))).toEqual([0, 1, 2, 3]);
    const later = dropChainPlayers(s, new Set(["p0"]), 0);
    expect(turnsUntil(later, "p1")).toBe(1);
    expect(turnsUntil(later, "p0")).toBeNull();
  });
});
