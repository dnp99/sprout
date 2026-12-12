/** Display-only helpers for the import Map step and the all-rows dialog. They
 *  never change what gets imported: the raw merchant and ISO date stay on the
 *  row; these only make the preview easier to scan. */

import type { MappedRow, ReviewRow } from "./types";

/** Bank exports often SHOUT ("UBER EATS TORONTO"). Title-case text that is
 *  mostly uppercase, but keep codes intact: short tokens (SP, CA) and tokens
 *  with digits (086, T9DH52XD25, EQ3) stay as written. Mixed-case input is
 *  assumed deliberate and only has its spacing collapsed. */
export function displayMerchant(input: string): string {
  // Bank exports pad fields with runs of spaces ("UBER EATS      TORONTO").
  const raw = input.replace(/\s+/g, " ").trim();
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

/** "Dec 9" for a day from `importDay`. `formatShortDate` formats in UTC (it is
 *  built for UTC-midnight dates), which would show a local-midnight import day
 *  one day early anywhere east of UTC, so import days format in local time. */
export function formatImportDay(day: Date, locale: string): string {
  return day.toLocaleDateString(locale, { month: "short", day: "numeric" });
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

/** Review-step filters. "needs" is an expense with no category yet — income,
 *  transfers and payments are fine without one, so they never nag. */
export type ReviewFilter = "all" | "needs" | "ai" | "duplicate";

export function reviewNeedsCategory(row: ReviewRow): boolean {
  return row.kind === "expense" && !row.suggestedCategoryId;
}

export function matchesReviewFilter(row: ReviewRow, filter: ReviewFilter): boolean {
  if (filter === "needs") return reviewNeedsCategory(row);
  if (filter === "ai") return row.categorySource === "ai";
  if (filter === "duplicate") return row.duplicate;
  return true;
}

/** Counts for the filter chips and the pinned import bar. Summing signed cents
 *  stays here so components only ever format the result. */
export function reviewSummary(rows: ReviewRow[]) {
  let totalCents = 0;
  const counts: Record<ReviewFilter, number> = { all: rows.length, needs: 0, ai: 0, duplicate: 0 };
  for (const row of rows) {
    totalCents += row.amountCents;
    if (reviewNeedsCategory(row)) counts.needs += 1;
    if (row.categorySource === "ai") counts.ai += 1;
    if (row.duplicate) counts.duplicate += 1;
  }
  return { totalCents, counts };
}

/** What the Done step shows above its tiles: the net of what counts toward the
 *  budget (transfers and card payments excluded, as the import excludes them)
 *  and the day range of everything in the file. Works for reviewed rows
 *  (personal) and mapped rows (group, which have no kind). */
export function importedTotals(
  rows: readonly { amountCents: number; occurredAt: string; kind?: string }[],
): { totalCents: number; from: Date | null; to: Date | null } {
  let totalCents = 0;
  let from: Date | null = null;
  let to: Date | null = null;
  for (const row of rows) {
    if (row.kind !== "transfer" && row.kind !== "payment") totalCents += row.amountCents;
    const day = importDay(row.occurredAt);
    if (!day) continue;
    if (!from || day < from) from = day;
    if (!to || day > to) to = day;
  }
  return { totalCents, from, to };
}

/** First and last ISO day in the rows, for opening Transactions filtered to
 *  the import's date range (ISO strings sort chronologically). */
export function importIsoRange(rows: readonly { occurredAt: string }[]) {
  const days = rows
    .map((row) => row.occurredAt)
    .filter((day) => importDay(day) !== null)
    .sort();
  return days.length ? { from: days[0]!, to: days[days.length - 1]! } : null;
}
