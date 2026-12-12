/** Display-only helpers for the import Map step and the all-rows dialog. They
 *  never change what gets imported: the raw merchant and ISO date stay on the
 *  row; these only make the preview easier to scan. */

import type { MappedRow } from "./types";

/** Bank exports often SHOUT ("UBER EATS TORONTO"). Title-case text that is
 *  mostly uppercase, but keep codes intact: short tokens (SP, CA) and tokens
 *  with digits (086, T9DH52XD25, EQ3) stay as written. Mixed-case input is
 *  assumed deliberate and returned unchanged. */
export function displayMerchant(raw: string): string {
  const letters = raw.replace(/[^A-Za-z]/g, "");
  if (!letters) return raw;
  const upper = letters.replace(/[^A-Z]/g, "").length;
  if (upper / letters.length < 0.6) return raw;
  return raw.replace(/[A-Za-z0-9'’*&.\-]+/g, (token) => {
    if (/\d/.test(token) || token.replace(/[^A-Za-z]/g, "").length <= 2) return token;
    return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
  });
}

/** Parse a `YYYY-MM-DD` import date as a local calendar day. `new Date(iso)`
 *  would read it as UTC midnight and show the previous day west of Greenwich. */
export function importDay(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export interface ImportDayGroup {
  /** The row's ISO date, or "" for rows without a readable date. */
  day: string;
  rows: { row: MappedRow; index: number }[];
}

/** Group rows by date in first-seen order (files are usually date-sorted
 *  already, newest or oldest first). `index` is the row's position in the file,
 *  so callers can match it against preflight errors. */
export function groupRowsByDay(rows: readonly MappedRow[]): ImportDayGroup[] {
  const groups = new Map<string, ImportDayGroup>();
  rows.forEach((row, index) => {
    const day = importDay(row.occurredAt) ? row.occurredAt : "";
    const group = groups.get(day) ?? { day, rows: [] };
    group.rows.push({ row, index });
    groups.set(day, group);
  });
  return [...groups.values()];
}

/** Earliest and latest readable dates, for the "Dec 1 – Dec 9" summary. */
export function importDateRange(rows: readonly MappedRow[]): { from: Date; to: Date } | null {
  const days = rows
    .map((row) => importDay(row.occurredAt))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());
  return days.length ? { from: days[0]!, to: days[days.length - 1]! } : null;
}

/** Preflight reports CSV line numbers (header = line 1); map them to row
 *  indexes so the dialog can mark rows that won't import. */
export function skippedRowIndexes(invalidRows: readonly { row: number; reason: string }[]) {
  return new Map(invalidRows.map((r) => [r.row - 2, r.reason]));
}
