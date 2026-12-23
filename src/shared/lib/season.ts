/** Новогодние праздники: с 1 декабря по 14 января (старый Новый год). */
export function isNewYearSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 14);
}
