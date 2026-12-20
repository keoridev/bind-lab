import { describe, expect, it } from "vitest";
import {
  MAX_ATTEMPTS,
  MAX_HEARTS,
  skipChainTurn,
  startChainMatch,
  submitChainWord,
} from "./chainEngine";

function createTestGame(startingLetter = "К", startingPlayerIndex: 0 | 1 = 0) {
  return startChainMatch({
    players: [
      { id: "p1", name: "Алиса" },
      { id: "p2", name: "Борис" },
    ],
    startingLetter,
    startingPlayerIndex,
    category: "all",
  });
}

describe("word-chain engine", () => {
  it("passes turn to next player on last letter (К -> карандаш -> Ш -> школа -> А)", () => {
    let state = createTestGame("К", 0);
    expect(state.currentLetter).toBe("К");
    expect(state.activePlayerIndex).toBe(0);
    expect(state.players[0].hearts).toBe(MAX_HEARTS);
    expect(state.attemptsLeft).toBe(MAX_ATTEMPTS);

    state = submitChainWord(state, "Карандаш");
    expect(state.activePlayerIndex).toBe(1);
    expect(state.currentLetter).toBe("Ш");
    expect(state.history).toHaveLength(1);
    expect(state.history[0].word).toBe("карандаш");

    state = submitChainWord(state, "школа");
    expect(state.activePlayerIndex).toBe(0);
    expect(state.currentLetter).toBe("А");
    expect(state.history).toHaveLength(2);
  });

  it("skips unplayable trailing ь/ъ/ы/й (тетрадь -> Д)", () => {
    let state = createTestGame("Т", 0);
    state = submitChainWord(state, "тетрадь");
    expect(state.currentLetter).toBe("Д");
    expect(state.activePlayerIndex).toBe(1);
  });

  it("forbids repeating already used words and consumes 1 attempt", () => {
    let state = createTestGame("К", 0);
    state = submitChainWord(state, "кошка"); // -> А
    state = submitChainWord(state, "акула"); // -> А
    const afterRepeat = submitChainWord(state, "акула");

    expect(afterRepeat.activePlayerIndex).toBe(0);
    expect(afterRepeat.attemptsLeft).toBe(MAX_ATTEMPTS - 1);
    expect(afterRepeat.history).toHaveLength(2);
    expect(afterRepeat.lastFeedback?.kind).toBe("error");
    expect(afterRepeat.lastFeedback?.text).toContain("повторять нельзя");
  });

  it("gives 5 attempts for wrong or misspelled words, then burns 1 heart and passes turn", () => {
    let state = createTestGame("К", 0);

    // 4 ошибки подряд (опечатка «карондаш») — ход остаётся у Алисы, подсказка предлагает «карандаш»
    for (let i = 1; i <= 4; i += 1) {
      state = submitChainWord(state, "карондаш");
      expect(state.activePlayerIndex).toBe(0);
      expect(state.attemptsLeft).toBe(MAX_ATTEMPTS - i);
      expect(state.players[0].hearts).toBe(MAX_HEARTS);
    }
    expect(state.lastFeedback?.text).toContain("карандаш");

    // 5-я ошибка сжигает 1 сердечко и передаёт ход Борису с новыми 5 попытками
    state = submitChainWord(state, "карондаш");
    expect(state.players[0].hearts).toBe(MAX_HEARTS - 1);
    expect(state.activePlayerIndex).toBe(1);
    expect(state.attemptsLeft).toBe(MAX_ATTEMPTS);
    expect(state.phase).toBe("playing");
  });

  it("burns 1 heart on skip and ends match when all 3 hearts are lost", () => {
    let state = createTestGame("К", 0);

    // Алиса пропускает 1-й раз -> 2 сердечка, ход Бориса
    state = skipChainTurn(state);
    expect(state.players[0].hearts).toBe(2);
    expect(state.activePlayerIndex).toBe(1);

    // Борис отвечает «карандаш» -> ход снова у Алисы
    state = submitChainWord(state, "карандаш");
    expect(state.activePlayerIndex).toBe(0);

    // Алиса пропускает 2-й раз -> 1 сердечко
    state = skipChainTurn(state);
    expect(state.players[0].hearts).toBe(1);

    // Борис отвечает «шапка» -> ход снова у Алисы
    state = submitChainWord(state, "шапка");
    expect(state.activePlayerIndex).toBe(0);

    // Алиса пропускает 3-й раз -> 0 сердечек, победа Бориса
    state = skipChainTurn(state);
    expect(state.players[0].hearts).toBe(0);
    expect(state.phase).toBe("finished");
    expect(state.winnerId).toBe("p2");
  });
});
