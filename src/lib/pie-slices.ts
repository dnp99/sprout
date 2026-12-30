export interface PieSlice {
  /** Null for everything beyond the named slices. */
  key: string | null;
  cents: number;
  /** Where the slice begins and how much it takes, as parts of a full turn (0–1). */
  start: number;
  share: number;
}

/**
 * Slices for a list already sorted largest first: the first `max` rows by name,
 * then the rest together. A row whose refunds outweigh its spending has no slice.
 */
export function pieSlices(rows: { key: string; cents: number }[], max: number): PieSlice[] {
  const positive = rows.filter((row) => row.cents > 0);
  const total = positive.reduce((sum, row) => sum + row.cents, 0);
  const restCents = positive.slice(max).reduce((sum, row) => sum + row.cents, 0);
  const parts: { key: string | null; cents: number }[] = [
    ...positive.slice(0, max),
    ...(restCents ? [{ key: null, cents: restCents }] : []),
  ];
  let before = 0;
  return parts.map(({ key, cents }) => {
    const slice = { key, cents, start: before / total, share: cents / total };
    before += cents;
    return slice;
  });
}
