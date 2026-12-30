import { localCalendarDate, shiftCalendarDate } from "./calendar";
import { DEFAULT_LOCALE, type AppLocale } from "./locale";

/** Currency + date formatting. Money is always handled as integer cents; the
 *  currency itself stays CAD (plan 013 — only *formatting* localizes). Every
 *  helper takes an explicit `locale` (defaulting to en-CA so untouched call
 *  sites render exactly as before); nothing reads mutable global state. */

interface FormatOptions {
  /** Dense calendar labels abbreviate large values; exact details stay standard. */
  compact?: boolean;
  /** Last-resort precision for narrow compact calendar labels; other callers
   * retain exact cents/default compact precision. */
  compactSignificantDigits?: 1 | 2;
  /** Prefix "+" / "−" and never show a bare leading "-". */
  signed?: boolean;
  /** Always show 2 decimals, even for whole-dollar amounts. */
  forceCents?: boolean;
  /** Display locale — storage is CAD cents regardless. */
  locale?: AppLocale;
}

const MINUS = "−"; // Unicode minus, matches the prototype's &minus;

/**
 * Format signed cents as a display string.
 *
 *   formatMoney(248000)                        -> "$2,480"
 *   formatMoney(-6420, { signed: true })       -> "−$64.20"
 *   formatMoney(495802, { locale: "fr-CA" })   -> "4 958,02 $"
 *
 * Cents are shown only when the amount isn't a whole dollar, unless
 * `forceCents` is set — matching how the design mixes "$520" and "−$64.20".
 */
function moneyParts(cents: number, options: FormatOptions): Intl.NumberFormatPart[] {
  const {
    signed = false,
    forceCents = false,
    compact = false,
    compactSignificantDigits,
    locale = DEFAULT_LOCALE,
  } = options;
  const abbreviate = compact && Math.abs(cents) >= 100000;
  const fractionDigits = forceCents || cents % 100 !== 0 ? 2 : 0;
  const amount = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: abbreviate ? 0 : fractionDigits,
    maximumFractionDigits: abbreviate ? 1 : fractionDigits,
    notation: abbreviate ? "compact" : "standard",
    ...(compact ? { currencyDisplay: "narrowSymbol" as const } : {}),
    ...(compact && compactSignificantDigits
      ? { maximumSignificantDigits: compactSignificantDigits }
      : {}),
  }).formatToParts(Math.abs(cents) / 100);
  const sign = cents < 0 ? MINUS : signed ? "+" : "";
  return sign ? [{ type: cents < 0 ? "minusSign" : "plusSign", value: sign }, ...amount] : amount;
}
/** Format integer cents using the shared locale/currency rules at the view boundary. */
export function formatMoney(cents: number, options: FormatOptions = {}): string {
  return moneyParts(cents, options)
    .map((part) => part.value)
    .join("");
}

/** Locale-aware break opportunities keep a currency label readable without
 * cutting digits. Callers can stack currency/number parts while exact accessible
 * strings continue to use formatMoney. No component converts cents itself. */
export function formatMoneySegments(cents: number, options: FormatOptions = {}) {
  const parts = moneyParts(cents, options);
  const first = parts.findIndex((part) => part.type === "integer");
  let last = first;
  parts.forEach((part, index) => {
    if (["integer", "group", "decimal", "fraction", "compact"].includes(part.type)) last = index;
  });
  const text = parts.map((part) => part.value).join("");
  let before = parts
    .slice(0, first)
    .map((part) => part.value)
    .join("")
    .trim();
  let value = parts
    .slice(first, last + 1)
    .map((part) => part.value)
    .join("")
    .trim();
  const after = parts
    .slice(last + 1)
    .map((part) => part.value)
    .join("")
    .trim();
  // A trailing-currency locale keeps the sign with the number on normal stacks.
  if (before === MINUS || before === "+") {
    value = before + value;
    before = "";
  }
  return {
    text,
    before,
    value,
    after,
    abbreviated: parts.some((part) => part.type === "compact"),
    unit: parts.find((part) => part.type === "compact")?.value ?? "",
  };
}

/** Percent of budget spent, clamped to 0–100 for progress bars. */
export function spentPercent(spentCents: number, budgetCents: number): number {
  if (budgetCents <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((spentCents / budgetCents) * 100)));
}

/**
 * Format cents as an editable budget-input string (grouped, no currency symbol).
 * An unset budget (0 or negative) renders **blank** so the field shows its
 * placeholder rather than "0" — 0 means "never set", not "$0.00". See plans/007.
 */
export function formatBudgetInput(cents: number, locale: AppLocale = DEFAULT_LOCALE): string {
  if (cents <= 0) return "";
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** The decimal + group separators a locale's numbers use, discovered from the
 *  formatter itself so parsing stays symmetric with formatting. */
function numberSeparators(locale: AppLocale): { decimal: string; group: string } {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  return {
    decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    group: parts.find((p) => p.type === "group")?.value ?? ",",
  };
}

/**
 * Parse a user-typed money string to integer cents, honouring the locale's
 * separators ("4,958.02" in en-CA; "4 958,02" in fr-CA — regular, no-break, and
 * narrow no-break spaces all count as grouping). Grouping, when present, must
 * sit on thousands boundaries; ambiguous or malformed input (and negatives —
 * budget amounts are never negative) returns `null`, which the inputs treat as
 * "unset".
 */
export function parseMoneyInput(value: string, locale: AppLocale = DEFAULT_LOCALE): number | null {
  const { decimal } = numberSeparators(locale);
  // Currency clutter is fine; a minus sign is not.
  const cleaned = value.replace(/\$|CAD/gi, "").trim();
  if (!cleaned || /[−-]/.test(cleaned)) return null;

  // Split off the fraction at the locale decimal ("," in fr-CA, "." in en-CA).
  const escapedDecimal = decimal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cleaned.match(new RegExp(`^(.+?)(?:${escapedDecimal}(\\d{1,2}))?$`));
  if (!match) return null;
  const [, wholeRaw, fraction = ""] = match;

  // The whole part is digits with optional thousands grouping — comma or any
  // space-family character (fr-CA's separator is a narrow no-break space, but
  // people type plain spaces).
  const whole = wholeRaw.trim();
  const digitsOnly = whole.replace(/[,\s  ]/g, "");
  if (!/^\d+$/.test(digitsOnly)) return null;
  const grouped = /^\d{1,3}([,\s  ]\d{3})+$/.test(whole);
  if (whole !== digitsOnly && !grouped) return null; // separators off the thousands boundaries

  const cents = Number(digitsOnly) * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!isFinite(cents) || cents <= 0) return null;
  return cents;
}

/** Parse a budget-input string to integer cents; 0 for empty/invalid input.
 *  Locale-aware `parseMoneyInput` with the legacy "0 = unset" contract. */
export function parseBudgetInput(value: string, locale: AppLocale = DEFAULT_LOCALE): number {
  return parseMoneyInput(value, locale) ?? 0;
}

/* ------------------------------------------------------------------ dates
 * The formatDate family replaces the inline `toLocaleDateString("en-US", …)`
 * call sites (plan 013 §B) so month/weekday names follow the app locale. All
 * helpers are UTC-stable where the caller's data is a month key / ISO date. */

/** "2026-07" → "July 2026" — a month key, UTC-stable. */
export function formatMonthKey(key: string, locale: AppLocale = DEFAULT_LOCALE): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return "";
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "July 2026" — month + year, for headers and month pills. */
export function formatMonthYear(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

/** "Jul 2026" — compact month + year, for steppers. */
export function formatShortMonthYear(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Jul" this year, "Jul ’25" otherwise: the month where "Jul 2026" would be cut off.
 * The apostrophe keeps the year from reading as a day. */
export function formatTightMonth(
  date: Date,
  thisYear: number,
  locale: AppLocale = DEFAULT_LOCALE,
): string {
  const year = date.getUTCFullYear();
  if (year === thisYear) return formatShortMonth(date, locale);
  if (locale.startsWith("zh"))
    return date.toLocaleDateString(locale, { month: "short", year: "2-digit", timeZone: "UTC" });
  return `${formatShortMonth(date, locale)} ’${String(year).slice(-2)}`;
}

/** "Jul" — bare short month, for chart axis labels. */
export function formatShortMonth(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, { month: "short", timeZone: "UTC" });
}

/** "Jul 11" — short month + day, for transaction rows and due labels. Transaction
 * dates are stored as UTC calendar dates, so display them in UTC to match the
 * selected-month bucket instead of shifting midnight imports into the prior day. */
export function formatShortDate(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
}

/** "Jul 11, 2026" — unambiguous date for history-wide search results. */
export function formatShortDateYear(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Tuesday, Jul 14" — the mobile header's today line. */
export function formatWeekdayDate(date: Date, locale: AppLocale = DEFAULT_LOCALE): string {
  return date.toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" });
}

/** "Friday" / "Fri" — weekday name (payday banner). */
export function formatWeekday(
  date: Date,
  width: "long" | "short",
  locale: AppLocale = DEFAULT_LOCALE,
): string {
  return date.toLocaleDateString(locale, { weekday: width });
}

/** "Today" | "Yesterday" | "Jun 12" relative to `now`; future days get their date. The two relative words
 *  arrive pre-translated (they're catalog strings; this helper stays pure).
 *  The transaction keeps its stored UTC calendar day, but "today" is the
 *  device's: the UTC day rolls over during evenings west of UTC, which labelled
 *  same-day entries "Yesterday". */
export function relativeShortDate(
  date: Date,
  words: { today: string; yesterday: string },
  locale: AppLocale = DEFAULT_LOCALE,
  now = new Date(),
): string {
  const day = date.toISOString().slice(0, 10);
  const today = localCalendarDate(now);
  if (day === today) return words.today;
  if (day === shiftCalendarDate(today, -1)) return words.yesterday;
  return formatShortDate(date, locale);
}

/** How long ago something happened, as briefly as the language allows: "3d ago". */
export function formatTimeAgo(
  date: Date,
  locale: AppLocale = DEFAULT_LOCALE,
  now = new Date(),
): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000));
  const words = new Intl.RelativeTimeFormat(locale, { style: "narrow", numeric: "auto" });
  // Zero reads as "this minute". From one up, numbers: "yesterday" would mean 24 hours here.
  if (minutes < 1) return words.format(0, "minute");
  const count = new Intl.RelativeTimeFormat(locale, { style: "narrow" });
  if (minutes < 60) return count.format(-minutes, "minute");
  if (minutes < 1440) return count.format(-Math.floor(minutes / 60), "hour");
  return count.format(-Math.floor(minutes / 1440), "day");
}
