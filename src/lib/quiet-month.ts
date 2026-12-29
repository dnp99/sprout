import { localCalendarDate } from "./calendar";

export interface QuietMonth {
  /** Decides the wording: a month to come has not been quiet yet. */
  when: "past" | "current" | "future";
  /** YYYY-MM of the latest month with records, up to today where there is one. */
  recordedMonth: string | null;
  /** Recent transactions still has something to list: it looks back past the month. */
  hasEarlier: boolean;
}

/** What Overview says about a month with nothing recorded, or null when it has records.
 * `dates` are every record's date in the ledger, starting YYYY-MM. */
export function quietMonth(
  dates: string[],
  month: string,
  today = localCalendarDate(),
): QuietMonth | null {
  const months = dates.map((date) => date.slice(0, 7)).sort();
  if (months.includes(month)) return null;
  const current = today.slice(0, 7);
  return {
    when: month === current ? "current" : month < current ? "past" : "future",
    recordedMonth: months.filter((key) => key <= current).at(-1) ?? months.at(-1) ?? null,
    hasEarlier: months.length > 0 && months[0] < month,
  };
}
