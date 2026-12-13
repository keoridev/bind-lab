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
}

export interface QuickAccessTile {
  id: string;
  title: string;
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
