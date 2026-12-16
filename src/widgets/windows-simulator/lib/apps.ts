import type { LucideIcon } from "lucide-react";
import { Calculator, FileText, Folder, Paintbrush, Settings, Terminal } from "lucide-react";

export interface LaunchApp {
  id: string;
  title: string;
  content: string[];
  Icon: LucideIcon;
  tone: string;
}

/** Закреплённые в меню «Пуск». id отдельные (start_/search_), чтобы не засчитывать чужие уровни. */
export const PINNED_APPS: LaunchApp[] = [
  { id: "search_explorer", title: "Проводник", content: ["Документы", "Загрузки", "Проекты"], Icon: Folder, tone: "text-amber-300" },
  { id: "search_settings", title: "Параметры", content: ["Система", "Bluetooth и устройства", "Сеть и интернет", "Язык и время"], Icon: Settings, tone: "text-sky-300" },
  { id: "terminal", title: "Терминал", content: ["BindOS Shell v1.0"], Icon: Terminal, tone: "text-emerald-300" },
  { id: "search_notepad", title: "Блокнот", content: ["Новый текстовый документ"], Icon: FileText, tone: "text-sky-300" },
  { id: "start_calc", title: "Калькулятор", content: ["0"], Icon: Calculator, tone: "text-slate-200" },
  { id: "paint", title: "Paint", content: [], Icon: Paintbrush, tone: "text-rose-300" },
];

export const RECOMMENDED = [
  { title: "Доклад о планетах.docx", meta: "Недавно добавлено", Icon: FileText },
  { title: "homework.pdf", meta: "Вчера", Icon: FileText },
  { title: "presentation.pptx", meta: "Вчера", Icon: FileText },
];
