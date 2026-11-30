export const RANDOM_TRAINING_TEXTS: string[] = [
  "Космический корабль «Восход» вышел на орбиту точно по расписанию.",
  "Горячие клавиши экономят до 40% времени при работе с кодом и текстом.",
  "Турнир по скоростной печати начнется ровно в 16:00 по местному времени.",
  "Секретный пароль от терминала: NEON-BYTE-774.",
];

export const BUGGY_TRAINING_TEXTS: string[] = [
  "Загрузка [БАГ] ядра завершена успешно.",
  "Привет, [УДАЛИТЬ] мир программирования!",
  "Команда готова [СБОЙ] к старту миссии.",
  "Уровень пройден [ОШИБКА] без единого клика мышью.",
];

export function pickRandomPreset(list: string[], current?: string): string {
  const filtered = list.filter((item) => item !== current);
  const pool = filtered.length > 0 ? filtered : list;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? "";
}

