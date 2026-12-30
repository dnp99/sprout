/** A share in words: whole numbers, with one decimal below 10% so that a small
 * category never reads as nothing. */
export function shareLabel(pct: number, locale: string): string {
  const format = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  if (pct > 0 && pct < 0.05) return `<${format(0.1, 1)}%`;
  return `${format(pct, pct < 10 ? 1 : 0)}%`;
}
