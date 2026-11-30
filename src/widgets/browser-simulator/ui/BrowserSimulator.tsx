import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Code2,
  Compass,
  Cpu,
  GraduationCap,
  History,
  ListChecks,
  MoreVertical,
  Plus,
  RotateCw,
  Search,
  Shield,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import type { VirtualModifiers } from "@/entities/session";
import { cn } from "@/shared/lib";

interface BrowserTab {
  id: number;
  title: string;
  url: string;
  heading: string;
  paragraphs: string[];
}

const QUICK_ACCESS_TILES = [
  {
    id: "codify",
    title: "Портал Codify",
    domain: "codify.edu",
    url: "https://codify.edu",
    icon: GraduationCap,
    badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
    summary:
      "Учебная платформа с интерактивными уроками по программированию и алгоритмам.",
  },
  {
    id: "docs",
    title: "Документация HTML/CSS",
    domain: "docs.dev",
    url: "https://docs.dev",
    icon: BookOpen,
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
    summary:
      "Справочник по тегам HTML, стилям Tailwind CSS и Web API для разработчиков.",
  },
  {
    id: "sandbox",
    title: "Песочница кода",
    domain: "sandbox.dev",
    url: "https://sandbox.dev",
    icon: Code2,
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    summary:
      "Онлайн-редактор для быстрых экспериментов с JavaScript, TypeScript и React.",
  },
  {
    id: "ai",
    title: "Нейросети и Промпты",
    domain: "ai.lab",
    url: "https://ai.lab",
    icon: Sparkles,
    badgeClass: "bg-violet-500/20 text-violet-300 border-violet-500/40",
    summary:
      "Коллекция полезных промптов для учёбы, проверки кода и генерации идей.",
  },
  {
    id: "glossary",
    title: "Словарь терминов",
    domain: "glossary.edu",
    url: "https://glossary.edu",
    icon: Cpu,
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    summary:
      "Краткие объяснения понятий: API, DOM, Git, REST, буфер обмена и шорткаты.",
  },
  {
    id: "tasks",
    title: "Задачи курса",
    domain: "tasks.edu",
    url: "https://tasks.edu",
    icon: ListChecks,
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    summary:
      "Практические задания по слепой печати, работе в браузере и управлению окнами.",
  },
];

const START_ARTICLES = [
  {
    title: "Зачем учить горячие клавиши?",
    tag: "Продуктивность",
    text: "Регулярное использование Ctrl + T, Ctrl + W и Ctrl + F экономит до 30 минут в день при работе с браузером и API.",
  },
  {
    title: "Совет дня: поиск по странице",
    tag: "Браузер",
    text: "Нажми Ctrl + F, чтобы мгновенно найти нужное слово или термин даже на очень длинной странице документации.",
  },
  {
    title: "Безопасный вход через Инкогнито",
    tag: "Безопасность",
    text: "На чужом компьютере открывай приватное окно (Ctrl + Shift + N), чтобы не сохранять пароли и историю.",
  },
];

interface BrowserSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  virtualModifiers: VirtualModifiers;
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
  virtualModifiers,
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [startSearchQuery, setStartSearchQuery] = useState("");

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
    setMenuOpen(false);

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
              "Откройте новую вкладку комбинацией Ctrl + T, кнопкой Ctrl на экране или значком +.",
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
              "Нажмите Ctrl + D или звёздочку в адресной строке, чтобы добавить страницу в закладки.",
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
              "Нажмите Ctrl + W (или крестик × на вкладке), чтобы закрыть эту вкладку.",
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
            paragraphs: ["Переключитесь на вкладку «Видеоурок»."],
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
            paragraphs: ["Нажмите Ctrl + R, F5 или кнопку обновления."],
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
            paragraphs: ["Нажмите Ctrl + H или откройте «История» в меню."],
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
            paragraphs: [
              "Нажмите Ctrl + Shift + N или выберите «Новое окно инкогнито» в меню.",
            ],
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

  useEffect(() => {
    const active = tabs.find((t) => t.id === activeTabId);
    setUrlInput(active?.url ?? "");
  }, [tabs, activeTabId]);

  const openNewTab = useCallback(() => {
    onStartTimer();
    const id = Date.now();
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id,
        title: "Новая вкладка",
        url: "",
        heading: "Новая вкладка открыта",
        paragraphs: ["Отлично! Новая вкладка создана."],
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
  }, [
    tabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const closeTabById = useCallback(
    (tabId: number) => {
      onStartTimer();
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return;
      const removed = tabs[idx];
      const nextTabs = tabs.filter((_, i) => i !== idx);
      const nextActive =
        tabId === activeTabId
          ? nextTabs.length
            ? nextTabs[Math.max(0, idx - 1)].id
            : null
          : activeTabId;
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
    },
    [
      tabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
      onStartTimer,
      checkSolved,
    ]
  );

  const reloadActiveTab = useCallback(() => {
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
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const addBookmark = useCallback(() => {
    onStartTimer();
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
    onStartTimer,
    checkSolved,
  ]);

  const openHistoryView = useCallback(() => {
    onStartTimer();
    setMenuOpen(false);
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
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const openIncognitoTab = useCallback(() => {
    onStartTimer();
    setMenuOpen(false);
    const id = Date.now();
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id,
        title: "Инкогнито",
        url: "incognito://new",
        heading: "Окно Инкогнито",
        paragraphs: ["История и cookie в этом режиме не сохраняются."],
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
  }, [
    tabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    onStartTimer,
    checkSolved,
  ]);

  // Горячие клавиши браузера (физические + виртуальные модификаторы)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSolved) return;

      const ctrl = e.ctrlKey || virtualModifiers.ctrl;
      const shift = e.shiftKey || virtualModifiers.shift;
      const alt = e.altKey || virtualModifiers.alt;
      const meta = e.metaKey || virtualModifiers.meta;
      const mod = ctrl || meta;

      if ((mod || alt) && !shift && e.code === "KeyT") {
        e.preventDefault();
        openNewTab();
        return;
      }

      if ((mod || alt) && shift && e.code === "KeyT") {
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

      if ((mod || alt) && e.code === "KeyW") {
        e.preventDefault();
        if (activeTabId !== null) {
          closeTabById(activeTabId);
        }
        return;
      }

      if ((mod && e.code === "KeyL") || (alt && e.code === "KeyD")) {
        e.preventDefault();
        onStartTimer();
        urlRef.current?.focus();
        urlRef.current?.select();
        return;
      }

      if (mod && e.code === "KeyF") {
        e.preventDefault();
        onStartTimer();
        setFindOpen(true);
        requestAnimationFrame(() => findRef.current?.focus());
        return;
      }

      if (mod && e.code === "KeyD") {
        e.preventDefault();
        addBookmark();
        return;
      }

      if (
        (ctrl && e.code === "Tab") ||
        (alt && e.code === "Tab") ||
        (alt && e.code === "ArrowRight")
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

      if ((mod && e.code === "KeyR") || e.code === "F5") {
        e.preventDefault();
        reloadActiveTab();
        return;
      }

      if (mod && e.code === "KeyH") {
        e.preventDefault();
        openHistoryView();
        return;
      }

      if ((mod || alt) && shift && e.code === "KeyN") {
        e.preventDefault();
        openIncognitoTab();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSolved,
    virtualModifiers,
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
    openNewTab,
    closeTabById,
    addBookmark,
    reloadActiveTab,
    openHistoryView,
    openIncognitoTab,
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
      {/* Панель вкладок с кнопкой + и крестиком × */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#27272A] bg-[#111114] px-3 pt-2">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => {
                setActiveTabId(tab.id);
                checkSolved({
                  tabs,
                  activeTabId: tab.id,
                  bookmarks,
                  findOpen,
                  findQuery,
                  reloadCount,
                  historyOpen,
                  incognitoOpen,
                });
              }}
              className={cn(
                "group flex cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs font-medium transition-colors",
                isActive
                  ? "border-[#27272A] bg-[#18181B] text-[#FAFAFA]"
                  : "border-transparent bg-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
              )}
            >
              <span>{tab.title}</span>
              <button
                type="button"
                aria-label={`Закрыть вкладку ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeTabById(tab.id);
                }}
                className="rounded p-0.5 text-[#71717A] hover:bg-white/10 hover:text-[#FAFAFA]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={openNewTab}
          title="Новая вкладка (Ctrl + T)"
          aria-label="Новая вкладка"
          className="mb-1 ml-1 flex h-6 w-6 items-center justify-center rounded-md text-[#A1A1AA] hover:bg-white/10 hover:text-[#FAFAFA]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Навигационная панель */}
      <div className="relative flex flex-wrap items-center gap-2 border-b border-[#27272A] bg-[#18181B] px-3.5 py-2">
        <button
          type="button"
          onClick={reloadActiveTab}
          title="Обновить (F5 / Ctrl+R)"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        <form
          className="relative flex-1"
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
            className="h-8 w-full rounded-md border border-[#27272A] bg-[#09090B] pl-3 pr-8 font-mono text-xs text-[#FAFAFA] outline-none focus:border-[#6366F1]"
          />
          <button
            type="button"
            onClick={addBookmark}
            title="В закладки (Ctrl+D)"
            aria-label="Добавить в закладки"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#A1A1AA] hover:text-amber-400"
          >
            <Star
              className={cn(
                "h-3.5 w-3.5",
                bookmarks.length > 0 && "fill-amber-400 text-amber-400"
              )}
            />
          </button>
        </form>

        {/* Кнопка меню ⋮ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            title="Меню браузера"
            aria-label="Меню браузера"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 flex w-56 flex-col overflow-hidden rounded-lg border border-[#3F3F46] bg-[#202025] p-1 shadow-xl">
              <button
                type="button"
                onClick={openIncognitoTab}
                className="flex items-center gap-2 rounded px-3 py-2 text-left text-xs text-[#FAFAFA] hover:bg-[#6366F1]/25"
              >
                <Shield className="h-3.5 w-3.5 text-[#818CF8]" />
                <span>Новое окно инкогнито</span>
              </button>
              <button
                type="button"
                onClick={openHistoryView}
                className="flex items-center gap-2 rounded px-3 py-2 text-left text-xs text-[#FAFAFA] hover:bg-[#6366F1]/25"
              >
                <History className="h-3.5 w-3.5 text-[#10B981]" />
                <span>История</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Панель закладок */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#27272A] bg-[#111114] px-3.5 py-1.5 text-xs text-[#A1A1AA]">
        <Bookmark className="h-3.5 w-3.5 text-[#71717A]" />
        <span className="mr-1 text-[11px]">Закладки:</span>
        {bookmarks.length === 0 ? (
          <span className="rounded border border-dashed border-[#27272A] px-2 py-0.5 font-mono text-[11px] text-[#71717A]">
            нажми звёздочку или Ctrl + D
          </span>
        ) : (
          bookmarks.map((bm) => (
            <span
              key={bm}
              className="inline-flex items-center gap-1 rounded-md border border-[#6366F1]/40 bg-[#6366F1]/15 px-2 py-0.5 text-[11px] font-medium text-[#E0E7FF]"
            >
              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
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
        className="min-h-[280px] bg-[#0B0C12] p-5 text-sm leading-relaxed text-[#FAFAFA]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(99, 102, 241, 0.12), transparent 70%)",
        }}
      >
        {activeTab ? (
          activeTab.url === "https://start.local" || activeTab.url === "" ? (
            <div className="mx-auto flex max-w-4xl flex-col gap-5">
              {/* Центрированный логотип и поиск */}
              <div className="flex flex-col items-center gap-3 pt-1">
                <div className="flex items-center gap-2 text-base font-semibold tracking-tight text-[#FAFAFA]">
                  <Compass className="h-5 w-5 text-[#818CF8]" />
                  <span>BindBrowser · Стартовая</span>
                </div>

                <form
                  className="relative w-full max-w-md"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const q = startSearchQuery.trim();
                    if (!q) return;
                    onStartTimer();
                    const nextUrl = q.includes(".")
                      ? q.startsWith("http")
                        ? q
                        : `https://${q}`
                      : `https://search.local/?q=${encodeURIComponent(q)}`;
                    const nextTabs = tabs.map((t) =>
                      t.id === activeTab.id
                        ? {
                            ...t,
                            title: q,
                            url: nextUrl,
                            heading: `Результаты по запросу: ${q}`,
                            paragraphs: [
                              `Открыт адрес ${nextUrl}. Используй Ctrl + L для быстрого перехода в адресную строку.`,
                            ],
                          }
                        : t
                    );
                    setStartSearchQuery("");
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
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                  <input
                    type="text"
                    value={startSearchQuery}
                    onChange={(e) => setStartSearchQuery(e.target.value)}
                    placeholder="Поиск в интернете или введите адрес (например, docs.dev)..."
                    className="h-9 w-full rounded-xl border border-[#27272A] bg-[#18181B] pl-9 pr-3 text-xs text-[#FAFAFA] placeholder-[#71717A] outline-none focus:border-[#6366F1]"
                  />
                </form>
              </div>

              {/* 6 карточек быстрого доступа */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {QUICK_ACCESS_TILES.map((tile) => {
                  const TileIcon = tile.icon;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => {
                        onStartTimer();
                        const newId = Date.now();
                        const nextTabs: BrowserTab[] = [
                          ...tabs,
                          {
                            id: newId,
                            title: tile.title,
                            url: tile.url,
                            heading: tile.title,
                            paragraphs: [
                              tile.summary,
                              `Домен: ${tile.domain}. Нажмите Ctrl + D, чтобы добавить эту страницу в закладки.`,
                            ],
                          },
                        ];
                        setTabs(nextTabs);
                        setActiveTabId(newId);
                        checkSolved({
                          tabs: nextTabs,
                          activeTabId: newId,
                          bookmarks,
                          findOpen,
                          findQuery,
                          reloadCount,
                          historyOpen,
                          incognitoOpen,
                        });
                      }}
                      className="flex items-center gap-3 rounded-xl border border-[#27272A] bg-[#18181B]/90 p-3 text-left transition-all hover:border-[#6366F1]/60 hover:bg-[#202025]"
                    >
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                          tile.badgeClass
                        )}
                      >
                        <TileIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#FAFAFA]">
                          {tile.title}
                        </div>
                        <div className="truncate font-mono text-[10.5px] text-[#71717A]">
                          {tile.domain}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 3 мини-карточки заметок/статей */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {START_ARTICLES.map((art) => (
                  <div
                    key={art.title}
                    className="rounded-xl border border-[#27272A]/80 bg-[#111114]/90 p-3"
                  >
                    <span className="rounded bg-[#27272A] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                      {art.tag}
                    </span>
                    <div className="mt-1.5 text-xs font-semibold text-[#FAFAFA]">
                      <HighlightText
                        text={art.title}
                        query={findOpen ? findQuery : ""}
                      />
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#A1A1AA]">
                      <HighlightText
                        text={art.text}
                        query={findOpen ? findQuery : ""}
                      />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-3 rounded-xl border border-[#27272A] bg-[#111114]/90 p-5">
              <div className="font-mono text-[11px] text-[#818CF8]">
                {activeTab.url}
              </div>
              <h3 className="text-base font-semibold text-[#FAFAFA]">
                <HighlightText
                  text={activeTab.heading}
                  query={findOpen ? findQuery : ""}
                />
              </h3>
              {activeTab.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm text-[#A1A1AA]">
                  <HighlightText text={p} query={findOpen ? findQuery : ""} />
                </p>
              ))}
            </div>
          )
        ) : (
          <p className="text-center text-[#A1A1AA]">
            Все вкладки закрыты. Нажмите Ctrl + T или значок + выше.
          </p>
        )}
      </div>
    </section>
  );
}
