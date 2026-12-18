import {
  BookOpen,
  Code2,
  Cpu,
  GraduationCap,
  ListChecks,
  Sparkles,
  type LucideIcon,
} from "lucide-react";


export interface BrowserTab {
  id: number;
  title: string;
  url: string;
  heading: string;
  paragraphs: string[];
  /** Ссылка внутри статьи (уровень «Ctrl + клик») */
  link?: { label: string; title: string; url: string };
}

export interface QuickAccessTile {
  id: string;
  title: string;
  /** Короткая подпись под иконкой: целое слово, без обрезки. */
  label: string;
  domain: string;
  url: string;
  icon: LucideIcon;
  badgeClass: string;
  summary: string;
}

export const QUICK_ACCESS_TILES: QuickAccessTile[] = [
  {
    id: "codify",
    title: "Портал Codify",
    label: "Уроки",
    domain: "codify.edu",
    url: "https://codify.edu",
    icon: GraduationCap,
    badgeClass: "bg-accent/20 text-accent-soft border-accent/40",
    summary:
      "Учебная платформа с интерактивными уроками по программированию и алгоритмам.",
  },
  {
    id: "docs",
    title: "Документация HTML/CSS",
    label: "Справка",
    domain: "docs.dev",
    url: "https://docs.dev",
    icon: BookOpen,
    badgeClass: "bg-topic-windows/20 text-topic-windows-ink border-topic-windows/40",
    summary:
      "Справочник по тегам HTML, стилям Tailwind CSS и Web API для разработчиков.",
  },
  {
    id: "sandbox",
    title: "Песочница кода",
    label: "Игры",
    domain: "sandbox.dev",
    url: "https://sandbox.dev",
    icon: Code2,
    badgeClass: "bg-success/20 text-success border-success/40",
    summary:
      "Онлайн-редактор для быстрых экспериментов с JavaScript, TypeScript и React.",
  },
  {
    id: "ai",
    title: "Нейросети и Промпты",
    label: "Поиск",
    domain: "ai.lab",
    url: "https://ai.lab",
    icon: Sparkles,
    badgeClass: "bg-topic-touchpad/20 text-topic-touchpad-ink border-topic-touchpad/40",
    summary:
      "Коллекция полезных промптов для учёбы, проверки кода и генерации идей.",
  },
  {
    id: "glossary",
    title: "Словарь терминов",
    label: "Словарь",
    domain: "glossary.edu",
    url: "https://glossary.edu",
    icon: Cpu,
    badgeClass: "bg-warning/20 text-warning border-warning/40",
    summary:
      "Краткие объяснения понятий: API, DOM, Git, REST, буфер обмена и шорткаты.",
  },
  {
    id: "tasks",
    title: "Задачи курса",
    label: "Задания",
    domain: "tasks.edu",
    url: "https://tasks.edu",
    icon: ListChecks,
    badgeClass: "bg-error/20 text-error border-error/40",
    summary:
      "Практические задания по слепой печати, работе в браузере и управлению окнами.",
  },
];

export const START_ARTICLES = [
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
