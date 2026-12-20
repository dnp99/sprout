/** Payer colors represent series order, independently of category assignments. */
export function payerChartColor(index: number): string {
  return `var(--chart-category-${(index % 6) + 1}, var(--primary-ink))`;
}
