// Hot-board copy helpers shared by web, API and backend (window and half-life labels).

/** Chinese label for an hour count: from two days up it reads as days, halves keep one decimal ("7 天", "3.5 天", "30 天"). */
export function hotHoursLabel(hours: number): string {
  const days = hours / 24;
  if (days >= 2) return `${Number.isInteger(days) ? days : Math.round(days * 10) / 10} 天`;
  return `${hours} 小时`;
}
