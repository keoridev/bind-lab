import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeWebSocket, resetFakeRealtime } from "@/shared/testing/fakeRealtime";

/** Один компьютер в классе: своя копия приложения и своё подключение. */
interface Computer {
  text: () => string;
  room: () => string;
  click: (label: string | RegExp) => Promise<void>;
  fill: (value: string, selector: string) => Promise<void>;
  close: () => Promise<void>;
}

const opened: { root: Root; box: HTMLElement }[] = [];
/** Время идёт короткими шагами: между ними React успевает перерисовать экран. */
async function wait(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(250, left)));
  }
}

async function open(name: string, url: string): Promise<Computer> {
  localStorage.clear();
  if (name) localStorage.setItem("bindlab-duel-nick", name);
  vi.resetModules();
  const { GamesPage } = await import("./GamesPage");
  let search = "";
  function Probe() {
    search = useLocation().search;
    return null;
  }
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  const entry = { root, box };
  opened.push(entry);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <GamesPage />
        <Probe />
      </MemoryRouter>
    )
  );
  await wait(300);
  return {
    text: () => box.textContent ?? "",
    room: () => new URLSearchParams(search).get("room") ?? "",
    click: async (label) => {
      const button = [...box.querySelectorAll("button")].find((b) =>
        typeof label === "string" ? b.textContent?.trim() === label : label.test(b.textContent ?? "")
      );
      if (!button) throw new Error(`Нет кнопки ${String(label)}: ${box.textContent}`);
      await act(async () => button.click());
      await wait(700);
    },
    fill: async (value, selector) => {
      const input = box.querySelector<HTMLInputElement>(selector);
      if (!input) throw new Error(`Нет поля ${selector}`);
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    },
    close: async () => {
      opened.splice(opened.indexOf(entry), 1);
      await act(async () => root.unmount());
      box.remove();
    },
  };
}

const CREATE = { race: /Я веду урок/, chain: /Создать/ };
const START = "Начать гонку для всех";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("fetch", async () => new Response("[]", { headers: { "content-type": "application/json" } }));
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test");
  Element.prototype.scrollIntoView = () => {};
  sessionStorage.clear();
  // Клиенты Supabase всех «компьютеров» живут в одной вкладке: предупреждение об этом не нужно
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(async () => {
  for (const { root, box } of opened.splice(0)) {
    await act(async () => root.unmount());
    box.remove();
  }
  resetFakeRealtime();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each(["race", "chain"] as const)("комната игры %s", (game) => {
  it.each(["по коду", "по ссылке"])("вход %s: связь держится, если имя уже сохранено", async (how) => {
    const host = await open("Сова", `/games?game=${game}`);
    await host.click(CREATE[game]);
    const code = host.room();
    expect(code).toMatch(/^\d{4}$/);

    const guest = await open("Лиса", `/games?game=${game}${how === "по ссылке" ? `&room=${code}` : ""}`);
    if (how === "по коду") {
      await guest.fill(code, 'input[inputmode="numeric"]');
      await guest.click("Войти");
    }
    // Дольше, чем проверка комнаты: раньше она через 4 секунды закрывала свой же канал
    await wait(8000);
    for (const computer of [host, guest]) {
      expect(computer.text()).toContain("на связи");
      expect(computer.text()).toContain("Сова");
      expect(computer.text()).toContain("Лиса");
    }
  });
});

describe("ведущий гонки", () => {
  async function room() {
    const host = await open("Сова", "/games?game=race");
    await host.click(CREATE.race);
    const url = `/games?game=race&room=${host.room()}`;
    // Ключ создателя лежит в его вкладке, у остальных его нет
    const owned = sessionStorage.getItem("bindlab-race-owner")!;
    sessionStorage.clear();
    const first = await open("Лиса", url);
    await wait(1000);
    const second = await open("Ёжик", url);
    await wait(1000);
    return { host, first, second, url, owned };
  }

  it("если создатель вышел, ведёт первый вошедший, а после возвращения снова создатель", async () => {
    const { host, first, second, url, owned } = await room();
    expect(host.text()).toContain(START);
    expect(first.text()).not.toContain(START);

    await host.close();
    await wait(2000);
    expect(first.text()).not.toContain(START);
    await wait(6000);
    expect(first.text()).toContain(START);
    expect(second.text()).not.toContain(START);
    expect(second.text()).toContain("Ждём, пока Лиса");

    sessionStorage.setItem("bindlab-race-owner", owned);
    const back = await open("Сова", url);
    await wait(1500);
    expect(back.text()).toContain(START);
    expect(first.text()).not.toContain(START);
    expect(second.text()).toContain("Ждём, пока Сова");
  });

  it("новый ведущий запускает гонку у всех", async () => {
    const { host, first, second } = await room();
    await host.close();
    await wait(8000);
    await first.click(new RegExp(START));
    await wait(3000);
    for (const computer of [first, second]) expect(computer.text()).toContain("Печатай текст");
  });
});

describe("итог цепочки", () => {
  async function match() {
    const owl = await open("Сова", "/games?game=chain");
    await owl.click(CREATE.chain);
    const url = `/games?game=chain&room=${owl.room()}`;
    const fox = await open("Лиса", url);
    const seat = sessionStorage.getItem("bindlab-chain-seat")!;
    await wait(1500);
    return { owl, fox, url, seat };
  }
  /** Все по очереди пропускают ходы, пока партия не кончится. */
  async function skipAll(players: Computer[]) {
    for (let i = 0; i < 10; i++) {
      for (const p of players) if (p.text().includes("Твой ход")) await p.click(/Пропустить/);
    }
  }
  function expectOneWinner(players: Computer[]) {
    const won = players.filter((p) => p.text().includes("Победа!"));
    const lost = players.filter((p) => p.text().includes("Побеждает"));
    expect([won.length, lost.length]).toEqual([1, 1]);
    expect(lost[0].text()).toContain(`Побеждает ${won[0] === players[0] ? "Сова" : "Лиса"}`);
  }

  it("победитель видит победу, соперник видит его имя", async () => {
    const { owl, fox } = await match();
    await owl.click("Начать игру");
    await skipAll([owl, fox]);
    expectOneWinner([owl, fox]);
  });

  it("когда время вышло, итог у обоих одинаковый", async () => {
    const { owl, fox } = await match();
    await owl.click("Начать игру");
    await wait(100_000);
    expectOneWinner([owl, fox]);
  });

  it("после обновления страницы игрок остаётся в партии", async () => {
    const { owl, fox, url, seat } = await match();
    await owl.click("Начать игру");
    await fox.close();
    await wait(500);
    sessionStorage.setItem("bindlab-chain-seat", seat);
    const nav = vi
      .spyOn(performance, "getEntriesByType")
      .mockReturnValue([{ type: "reload" }] as unknown as PerformanceEntryList);
    const back = await open("Лиса", url);
    nav.mockRestore();
    await wait(1500);
    await skipAll([owl, back]);
    expectOneWinner([owl, back]);
  });
});
