import { latinToRu, ruToLatin } from "@/shared/lib";

export interface SearchApp {
  id: string;
  title: string;
  aliases: string[];
  content: string[];
}

export const SEARCH_APPS: SearchApp[] = [
  { id: "calc", title: "Калькулятор", aliases: ["calc", "calculator"], content: ["0", "7 + 5 = 12"] },
  // id окон из поиска отличаются от окон других уровней (Проводник — win1, Параметры — win3, Блокнот — win4),
  // чтобы поиск не засчитывал чужие сочетания
  { id: "search_notepad", title: "Блокнот", aliases: ["notepad"], content: ["Новый текстовый документ"] },
  { id: "search_explorer", title: "Проводник", aliases: ["explorer", "файлы"], content: ["Документы", "Загрузки", "Проекты"] },
  { id: "search_settings", title: "Параметры", aliases: ["settings", "настройки"], content: ["Система и экран", "Язык и клавиатура"] },
  { id: "paint", title: "Paint", aliases: ["paint", "рисование"], content: ["Холст 800 × 600"] },
];

/** Программы, название или псевдоним которых начинается с запроса (раскладка не важна). */
export function searchApps(query: string): SearchApp[] {
  const q = query.trim().toLowerCase();
  if (!q) return SEARCH_APPS;
  const variants = [q, ruToLatin(q), latinToRu(q)];
  return SEARCH_APPS.filter((app) =>
    [app.title, ...app.aliases].some((name) =>
      variants.some((v) => name.toLowerCase().startsWith(v))
    )
  );
}
