import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, RotateCw, Search } from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn } from "@/shared/lib";

interface BrowserTab {
  id: number;
  title: string;
  url: string;
  heading: string;
  paragraphs: string[];
}

interface BrowserSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  onStartTimer: () => void;
  onSolved: () => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-[#6366F1]/40 px-0.5 text-[#FAFAFA]"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

export function BrowserSimulator({
  level,
  isSolved,
  onStartTimer,
  onSolved,
  onContextMenuBlocked,
}: BrowserSimulatorProps) {
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [incognitoOpen, setIncognitoOpen] = useState(false);

  const urlRef = useRef<HTMLInputElement | null>(null);
  const findRef = useRef<HTMLInputElement | null>(null);

  const checkSolved = useCallback(
    (snapshot: {
      tabs: BrowserTab[];
      activeTabId: number | null;
      bookmarks: string[];
      findOpen: boolean;
      findQuery: string;
      reloadCount: number;
      historyOpen: boolean;
      incognitoOpen: boolean;
    }) => {
      if (isSolved) return;
      let passed = false;

      switch (level.id) {
        case "br1":
          passed = snapshot.tabs.length >= 2;
          break;
        case "br2": {
          const t = snapshot.tabs.find((x) => x.id === snapshot.activeTabId);
          passed = Boolean(t && t.url.includes("docs.dev"));
          break;
        }
        case "br3":
          passed =
            snapshot.findOpen &&
            snapshot.findQuery.trim().toUpperCase() === "API";
          break;
        case "br4":
          passed = snapshot.bookmarks.length >= 1;
          break;
        case "br5":
          passed =
            snapshot.tabs.length === 1 && snapshot.tabs[0].id === 1;
          break;
        case "br6":
          passed = snapshot.tabs.some((t) => t.id === 99);
          break;
        case "br7":
          passed = snapshot.activeTabId === 2;
          break;
        case "br8":
          passed = snapshot.reloadCount >= 1;
          break;
        case "br9":
          passed = snapshot.historyOpen;
          break;
        case "br10":
          passed = snapshot.incognitoOpen;
          break;
      }

      if (passed) onSolved();
    },
    [isSolved, level.id, onSolved]
  );

  // Инициализация уровня Браузера
  useEffect(() => {
    setClosedTabs([]);
    setBookmarks([]);
    setFindOpen(false);
    setFindQuery("");
    setReloadCount(0);
    setHistoryOpen(false);
    setIncognitoOpen(false);

    let initTabs: BrowserTab[] = [];
    let initActive = 1;
    let initClosed: BrowserTab[] = [];

    switch (level.id) {
      case "br1":
        initTabs = [
          {
            id: 1,
            title: "Стартовая",
            url: "https://start.local",
            heading: "Главная страница",
            paragraphs: [
              "Откройте новую вкладку комбинацией Ctrl + T (или Alt + T).",
            ],
          },
        ];
        break;
      case "br2":
        initTabs = [
          {
            id: 1,
            title: "Новая вкладка",
            url: "",
            heading: "Новая вкладка",
            paragraphs: ["Нажмите Ctrl + L, введите docs.dev и нажмите Enter."],
          },
        ];
        break;
      case "br3":
        initTabs = [
          {
            id: 1,
            title: "Документация docs.dev",
            url: "https://docs.dev/guide",
            heading: "Руководство разработчика",
            paragraphs: [
              "Веб-приложения используют клавиатурные события DOM для ускорения навигации.",
              "Для системного перехвата клавиш в полноэкранном режиме используется Keyboard Lock API.",
            ],
          },
        ];
        break;
      case "br4":
        initTabs = [
          {
            id: 1,
            title: "Документация docs.dev",
            url: "https://docs.dev",
            heading: "Полезный справочник",
            paragraphs: [
              "Нажмите Ctrl + D, чтобы добавить эту страницу в закладки.",
            ],
          },
        ];
        break;
      case "br5":
        initTabs = [
          {
            id: 1,
            title: "Учебный портал",
            url: "https://edu.local",
            heading: "Учебный портал",
            paragraphs: ["Основная вкладка с уроком."],
          },
          {
            id: 2,
            title: "Реклама (Закрой меня)",
            url: "https://ads.local",
            heading: "Лишняя вкладка",
            paragraphs: [
              "Нажмите Ctrl + W (или Alt + W), чтобы закрыть эту вкладку.",
            ],
          },
        ];
        initActive = 2;
        break;
      case "br6":
        initTabs = [
          {
            id: 1,
            title: "Стартовая",
            url: "https://start.local",
            heading: "Стартовая",
            paragraphs: [
              "Нажмите Ctrl + Shift + T (или Alt + Shift + T), чтобы вернуть закрытую вкладку.",
            ],
          },
        ];
        initClosed = [
          {
            id: 99,
            title: "Конспект урока",
            url: "https://notes.edu",
            heading: "Конспект урока",
            paragraphs: ["Вкладка успешно восстановлена."],
          },
        ];
        break;
      case "br7":
        initTabs = [
          {
            id: 1,
            title: "Поиск",
            url: "https://search.local",
            heading: "Поиск",
            paragraphs: ["Переключитесь на следующую вкладку."],
          },
          {
            id: 2,
            title: "Видеоурок",
            url: "https://video.edu",
            heading: "Видеоурок",
            paragraphs: ["Вы на нужной вкладке."],
          },
        ];
        break;
      case "br8":
        initTabs = [
          {
            id: 1,
            title: "Лента новостей",
            url: "https://news.local",
            heading: "Лента новостей",
            paragraphs: ["Нажмите Ctrl + R или F5 для обновления."],
          },
        ];
        break;
      case "br9":
        initTabs = [
          {
            id: 1,
            title: "Стартовая",
            url: "https://start.local",
            heading: "Стартовая",
            paragraphs: ["Нажмите Ctrl + H, чтобы открыть историю."],
          },
        ];
        break;
      case "br10":
        initTabs = [
          {
            id: 1,
            title: "Обычная вкладка",
            url: "https://start.local",
            heading: "Обычный режим",
            paragraphs: ["Нажмите Ctrl + Shift + N (или Alt + Shift + N)."],
          },
        ];
        break;
    }

    setTabs(initTabs);
    setActiveTabId(initActive);
    setClosedTabs(initClosed);
    const active = initTabs.find((t) => t.id === initActive);
    setUrlInput(active?.url ?? "");
  }, [level.id]);

  // Синхронизация URL-строки при смене активной вкладки
  useEffect(() => {
    const active = tabs.find((t) => t.id === activeTabId);
    setUrlInput(active?.url ?? "");
  }, [tabs, activeTabId]);

  const addBookmark = useCallback(() => {
    const active = tabs.find((t) => t.id === activeTabId);
    if (!active) return;
    const label = active.title || active.url || "Страница";
    const nextBookmarks = bookmarks.includes(label)
      ? bookmarks
      : [...bookmarks, label];
    setBookmarks(nextBookmarks);
    checkSolved({
      tabs,
      activeTabId,
      bookmarks: nextBookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    checkSolved,
  ]);

  // Горячие клавиши браузера
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSolved) return;

      if ((e.ctrlKey || e.metaKey || e.altKey) && !e.shiftKey && e.code === "KeyT") {
        e.preventDefault();
        onStartTimer();
        const id = Date.now();
        const nextTabs: BrowserTab[] = [
          ...tabs,
          {
            id,
            title: "Новая вкладка",
            url: "",
            heading: "Новая вкладка открыта",
            paragraphs: ["Отлично! Вкладка создана с клавиатуры."],
          },
        ];
        setTabs(nextTabs);
        setActiveTabId(id);
        checkSolved({
          tabs: nextTabs,
          activeTabId: id,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen,
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey || e.altKey) && e.shiftKey && e.code === "KeyT") {
        e.preventDefault();
        onStartTimer();
        if (closedTabs.length === 0) return;
        const restored = closedTabs[closedTabs.length - 1];
        setClosedTabs((c) => c.slice(0, -1));
        const nextTabs = [...tabs, restored];
        setTabs(nextTabs);
        setActiveTabId(restored.id);
        checkSolved({
          tabs: nextTabs,
          activeTabId: restored.id,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen,
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey || e.altKey) && e.code === "KeyW") {
        e.preventDefault();
        onStartTimer();
        const idx = tabs.findIndex((t) => t.id === activeTabId);
        if (idx === -1) return;
        const removed = tabs[idx];
        const nextTabs = tabs.filter((_, i) => i !== idx);
        const nextActive = nextTabs.length
          ? nextTabs[Math.max(0, idx - 1)].id
          : null;
        setClosedTabs((c) => [...c, removed]);
        setTabs(nextTabs);
        setActiveTabId(nextActive);
        checkSolved({
          tabs: nextTabs,
          activeTabId: nextActive,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen,
        });
        return;
      }

      if (((e.ctrlKey || e.metaKey) && e.code === "KeyL") || (e.altKey && e.code === "KeyD")) {
        e.preventDefault();
        onStartTimer();
        urlRef.current?.focus();
        urlRef.current?.select();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === "KeyF") {
        e.preventDefault();
        onStartTimer();
        setFindOpen(true);
        requestAnimationFrame(() => findRef.current?.focus());
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === "KeyD") {
        e.preventDefault();
        onStartTimer();
        addBookmark();
        return;
      }

      if (
        (e.ctrlKey && e.code === "Tab") ||
        (e.altKey && e.code === "Tab") ||
        (e.altKey && e.code === "ArrowRight")
      ) {
        e.preventDefault();
        onStartTimer();
        if (tabs.length > 1) {
          const cur = tabs.findIndex((t) => t.id === activeTabId);
          const nextId = tabs[(cur + 1) % tabs.length].id;
          setActiveTabId(nextId);
          checkSolved({
            tabs,
            activeTabId: nextId,
            bookmarks,
            findOpen,
            findQuery,
            reloadCount,
            historyOpen,
            incognitoOpen,
          });
        }
        return;
      }

      if (((e.ctrlKey || e.metaKey) && e.code === "KeyR") || e.code === "F5") {
        e.preventDefault();
        onStartTimer();
        const nextReload = reloadCount + 1;
        setReloadCount(nextReload);
        const nextTabs = tabs.map((t) =>
          t.id === activeTabId
            ? {
                ...t,
                heading: "Лента новостей (Обновлено)",
                paragraphs: ["Страница успешно перезагружена."],
              }
            : t
        );
        setTabs(nextTabs);
        checkSolved({
          tabs: nextTabs,
          activeTabId,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount: nextReload,
          historyOpen,
          incognitoOpen,
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === "KeyH") {
        e.preventDefault();
        onStartTimer();
        setHistoryOpen(true);
        const nextTabs = tabs.map((t) =>
          t.id === activeTabId
            ? {
                ...t,
                heading: "История посещений",
                paragraphs: [
                  "1. docs.dev — 5 минут назад",
                  "2. edu.local — сегодня",
                ],
              }
            : t
        );
        setTabs(nextTabs);
        checkSolved({
          tabs: nextTabs,
          activeTabId,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen: true,
          incognitoOpen,
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey || e.altKey) && e.shiftKey && e.code === "KeyN") {
        e.preventDefault();
        onStartTimer();
        const id = Date.now();
        const nextTabs: BrowserTab[] = [
          ...tabs,
          {
            id,
            title: "Инкогнито",
            url: "incognito://new",
            heading: "Окно Инкогнито",
            paragraphs: [
              "История и cookie в этом режиме не сохраняются.",
            ],
          },
        ];
        setIncognitoOpen(true);
        setTabs(nextTabs);
        setActiveTabId(id);
        checkSolved({
          tabs: nextTabs,
          activeTabId: id,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen: true,
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSolved,
    tabs,
    activeTabId,
    closedTabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    addBookmark,
    checkSolved,
  ]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;

  const findMatchesCount = (() => {
    if (!findOpen || !findQuery.trim() || !activeTab) return 0;
    const escaped = findQuery
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const fullText = [activeTab.heading, ...activeTab.paragraphs].join(" ");
    const matches = fullText.match(new RegExp(escaped, "gi"));
    return matches ? matches.length : 0;
  })();

  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-[#27272A] bg-[#18181B]">
      {/* Панель вкладок */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#27272A] bg-[#111114] px-3 pt-2.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTabId(tab.id)}
            className={cn(
              "rounded-t-lg border border-b-0 px-3 py-1.5 text-xs font-medium transition-colors",
              tab.id === activeTabId
                ? "border-[#27272A] bg-[#18181B] text-[#FAFAFA]"
                : "border-transparent bg-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            )}
          >
            {tab.title}
          </button>
        ))}
      </div>

      {/* Навигационная панель */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#27272A] bg-[#18181B] px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setReloadCount((c) => c + 1)}
          title="Обновить (F5 / Ctrl+R)"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            onStartTimer();
            const raw = urlInput.trim();
            const fullUrl = raw.startsWith("http") ? raw : `https://${raw}`;
            const nextTabs = tabs.map((t) =>
              t.id === activeTabId
                ? {
                    ...t,
                    url: fullUrl,
                    title: raw || "Страница",
                    heading: `Загружен сайт: ${fullUrl}`,
                    paragraphs: [
                      "Страница успешно открыта через адресную строку.",
                    ],
                  }
                : t
            );
            setTabs(nextTabs);
            checkSolved({
              tabs: nextTabs,
              activeTabId,
              bookmarks,
              findOpen,
              findQuery,
              reloadCount,
              historyOpen,
              incognitoOpen,
            });
          }}
        >
          <input
            ref={urlRef}
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Введите адрес сайта..."
            className="h-8 w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 font-mono text-xs text-[#FAFAFA] outline-none focus:border-[#6366F1]"
          />
        </form>

        <button
          type="button"
          onClick={addBookmark}
          title="В закладки (Ctrl+D)"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#27272A] bg-[#202025] px-2.5 text-xs font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
        >
          <Bookmark className="h-3.5 w-3.5" />
          <span>Закладка</span>
        </button>
      </div>

      {/* Закладки */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs text-[#A1A1AA]">
        <span>Закладки:</span>
        {bookmarks.length === 0 ? (
          <span className="font-mono">пусто</span>
        ) : (
          bookmarks.map((bm) => (
            <span
              key={bm}
              className="rounded-md border border-[#6366F1]/40 bg-[#6366F1]/15 px-2 py-0.5 text-[11px] font-medium text-[#E0E7FF]"
            >
              {bm}
            </span>
          ))
        )}
      </div>

      {/* Поиск по странице */}
      {findOpen && (
        <div className="flex items-center gap-2 border-b border-[#27272A] bg-[#111114] px-3.5 py-2">
          <Search className="h-4 w-4 text-[#A1A1AA]" />
          <input
            ref={findRef}
            type="text"
            value={findQuery}
            onChange={(e) => {
              onStartTimer();
              const val = e.target.value;
              setFindQuery(val);
              checkSolved({
                tabs,
                activeTabId,
                bookmarks,
                findOpen,
                findQuery: val,
                reloadCount,
                historyOpen,
                incognitoOpen,
              });
            }}
            placeholder="Поиск по странице (Ctrl + F)..."
            className="h-8 flex-1 rounded-md border border-[#3F3F46] bg-[#09090B] px-2.5 font-mono text-xs text-[#FAFAFA] outline-none focus:border-[#6366F1]"
          />
          <span className="font-mono text-[11.5px] text-[#A1A1AA]">
            {findMatchesCount} совп.
          </span>
        </div>
      )}

      {/* Содержимое страницы */}
      <div
        onContextMenu={onContextMenuBlocked}
        className="min-h-[240px] bg-[#09090B] p-6 text-sm leading-relaxed text-[#FAFAFA]"
      >
        {activeTab ? (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#FAFAFA]">
              <HighlightText
                text={activeTab.heading}
                query={findOpen ? findQuery : ""}
              />
            </h3>
            {activeTab.paragraphs.map((p, idx) => (
              <p key={idx} className="text-[#A1A1AA]">
                <HighlightText text={p} query={findOpen ? findQuery : ""} />
              </p>
            ))}
          </div>
        ) : (
          <p className="text-[#A1A1AA]">
            Все вкладки закрыты. Нажмите Ctrl + T или Ctrl + Shift + T.
          </p>
        )}
      </div>
    </section>
  );
}

