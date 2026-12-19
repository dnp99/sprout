/** Device-local calendar day for UI highlights; UTC serialization can advance
 * the day during local evenings. Ledger date arithmetic remains UTC below. */
export function localCalendarDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Zone assumed for accounts that have never saved one (notification settings). */
export const DEFAULT_TIME_ZONE = "America/Toronto";

/** Calendar day in a named zone, for server code that has no device clock. An
 * unusable stored zone falls back to the default rather than failing a save. */
export function calendarDateIn(timeZone: string, now = new Date()): string {
  const format = (zone: string) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  try {
    return format(timeZone);
  } catch {
    return format(DEFAULT_TIME_ZONE);
  }
}

/** A calendar day as a ledger instant: UTC noon, like stored date-only records. */
export function ledgerDay(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

/** "Now" for ledger reports. They read UTC date fields to match stored records,
 * so this puts the device's local day in those fields; a raw `new Date()` would
 * roll reports into the next day (or month) on evenings west of UTC. */
export function ledgerNow(now = new Date()): Date {
  return ledgerDay(localCalendarDate(now));
}

/** Calendar-only UTC arithmetic matches ledger reporting dates and avoids DST
 * shifts. UI labels use UTC explicitly so imported midnight dates stay put. */
export function shiftCalendarDate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Monday-first grid includes adjacent dates and only the weeks needed. */
export function calendarDays(month: string): string[] {
  const first = `${month}-01`;
  const date = new Date(`${first}T12:00:00Z`);
  const start = shiftCalendarDate(first, -((date.getUTCDay() + 6) % 7));
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12));
  const count = Math.ceil((((date.getUTCDay() + 6) % 7) + last.getUTCDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => shiftCalendarDate(start, i));
}

export interface CalendarRecord {
  id: string;
  date: string;
  createdAt?: string;
  name: string;
  category: string;
  payerLabel?: string;
  note?: string | null;
  emoji: string;
  amountCents: number;
  spendingCents: number;
  incomeCents: number;
}

/** Aggregate the domain's already-classified contributions; refunds may make
 * a day negative. Excluded rows remain in the agenda with zero contributions. */
export function calendarTotals(records: CalendarRecord[]) {
  return records.reduce(
    (total, row) => ({
      spendingCents: total.spendingCents + row.spendingCents,
      incomeCents: total.incomeCents + row.incomeCents,
    }),
    { spendingCents: 0, incomeCents: 0 },
  );
}
