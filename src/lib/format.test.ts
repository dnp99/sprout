import { afterEach, describe, expect, it } from "vitest";
import {
  formatMoney,
  formatMonthYear,
  formatShortDate,
  formatShortDateYear,
  formatTightMonth,
  formatWeekday,
  parseMoneyInput,
  relativeShortDate,
  spentPercent,
} from "./format";

/** fr-CA number output uses no-break spaces (regular or narrow, ICU-version
 *  dependent) for grouping and before "$" — normalize to plain spaces so
 *  assertions stay legible. */
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

describe("formatMoney", () => {
  it("formats whole dollars without cents", () => {
    expect(formatMoney(248000)).toBe("$2,480");
    expect(formatMoney(52000)).toBe("$520");
  });

  it("shows cents when the amount is not a whole dollar", () => {
    expect(formatMoney(-6420, { signed: true })).toBe("−$64.20");
  });

  it("prefixes a + for signed income and omits cents when whole", () => {
    expect(formatMoney(320000, { signed: true })).toBe("+$3,200");
  });

  it("forces cents when asked", () => {
    expect(formatMoney(320000, { signed: true, forceCents: true })).toBe("+$3,200.00");
  });
});

describe("formatMoney · fr-CA", () => {
  it("renders symbol-after with comma decimals, same CAD cents", () => {
    expect(plain(formatMoney(495802, { locale: "fr-CA" }))).toBe("4 958,02 $");
    expect(plain(formatMoney(52000, { locale: "fr-CA" }))).toBe("520 $");
    expect(plain(formatMoney(-6420, { signed: true, locale: "fr-CA" }))).toBe("−64,20 $");
  });
});

describe("parseMoneyInput", () => {
  it("parses en-CA input, with and without grouping", () => {
    expect(parseMoneyInput("4,958.02")).toBe(495802);
    expect(parseMoneyInput("4958.02")).toBe(495802);
    expect(parseMoneyInput("520")).toBe(52000);
    expect(parseMoneyInput("$1,200")).toBe(120000);
    expect(parseMoneyInput("12.5")).toBe(1250); // one decimal digit = tens of cents
  });

  it("parses fr-CA input across the space family", () => {
    expect(parseMoneyInput("4 958,02", "fr-CA")).toBe(495802); // plain space
    expect(parseMoneyInput("4 958,02", "fr-CA")).toBe(495802); // narrow nbsp
    expect(parseMoneyInput("4958,02", "fr-CA")).toBe(495802);
    expect(parseMoneyInput("520", "fr-CA")).toBe(52000);
  });

  it("rejects malformed, ambiguous, negative, and empty input", () => {
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("abc")).toBeNull();
    expect(parseMoneyInput("-50")).toBeNull();
    expect(parseMoneyInput("4,95")).toBeNull(); // comma off the thousands boundary
    expect(parseMoneyInput("4.958,02")).toBeNull(); // European style in en-CA
    expect(parseMoneyInput("12.345")).toBeNull(); // 3 "decimals"
  });
});

describe("date helpers", () => {
  const jul14 = new Date(2026, 6, 14, 12);

  it("format per locale", () => {
    expect(formatMonthYear(jul14)).toBe("July 2026");
    expect(formatMonthYear(jul14, "fr-CA")).toBe("juillet 2026");
    expect(formatShortDate(jul14)).toBe("Jul 14");
    expect(formatShortDateYear(jul14)).toBe("Jul 14, 2026");
    expect(formatShortDateYear(jul14, "fr-CA")).toBe("14 juill. 2026");
    expect(formatWeekday(jul14, "long", "fr-CA")).toBe("mardi");
  });

  it("keeps UTC transaction dates in their selected calendar day", () => {
    const julyFirstAtMidnightUtc = new Date("2026-07-01T00:00:00.000Z");
    expect(formatShortDate(julyFirstAtMidnightUtc)).toBe("Jul 1");
    expect(formatShortDateYear(julyFirstAtMidnightUtc)).toBe("Jul 1, 2026");
  });
});

describe("spentPercent", () => {
  it("computes and clamps to 0–100", () => {
    expect(spentPercent(52000, 60000)).toBe(87);
    expect(spentPercent(31000, 31000)).toBe(100);
    expect(spentPercent(40000, 20000)).toBe(100);
    expect(spentPercent(100, 0)).toBe(0);
  });
});

it.each(["zh-Hans", "zh-Hant"] as const)("round-trips CAD cents in %s", (locale) => {
  expect(formatMoney(1256, { locale })).toContain("12.56");
  expect(parseMoneyInput("1,234.56", locale)).toBe(123456);
  expect(formatMonthYear(new Date(Date.UTC(2026, 9, 1)), locale)).toContain("2026");
});

describe("compact calendar money", () => {
  it("abbreviates large totals without changing the exact formatter", () => {
    expect(formatMoney(138392, { compact: true })).toBe("$1.4K");
    expect(formatMoney(-138392, { compact: true })).toBe("−$1.4K");
    expect(formatMoney(123456789, { compact: true })).toBe("$1.2M");
    expect(formatMoney(6542, { compact: true })).toBe("$65.42");
    expect(formatMoney(0, { compact: true })).toBe("$0");
    expect(formatMoney(138392)).toBe("$1,383.92");
  });
  it("uses localized compact units while preserving cents on small amounts", () => {
    expect(plain(formatMoney(138392, { compact: true, locale: "fr-CA" }))).toMatch(/1,4.*k.*\$/);
    for (const locale of ["zh-Hans", "zh-Hant"] as const)
      expect(formatMoney(6542, { compact: true, locale })).toContain("65.42");
  });
});

describe("relativeShortDate", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });
  const words = { today: "Today", yesterday: "Yesterday" };
  /** Label for a date-only record (stored at UTC noon) seen at `now` in `tz`. */
  const label = (tz: string, day: string, now: string) => {
    process.env.TZ = tz;
    return relativeShortDate(new Date(`${day}T12:00:00Z`), words, "en-CA", new Date(now));
  };

  it("keeps today's entries on Today through a Toronto evening", () => {
    // 11:50 pm on Dec 15 in Toronto is already Dec 16 in UTC.
    const evening = "2026-12-16T04:50:00Z";
    expect(label("America/Toronto", "2026-12-15", evening)).toBe("Today");
    expect(label("America/Toronto", "2026-12-14", evening)).toBe("Yesterday");
    expect(label("America/Toronto", "2026-12-13", evening)).toBe("Dec 13");
  });

  it("rolls over at local midnight, including across a year", () => {
    const midnight = "2027-01-01T05:00:00Z";
    expect(label("America/Toronto", "2026-12-31", "2027-01-01T04:59:00Z")).toBe("Today");
    expect(label("America/Toronto", "2026-12-31", midnight)).toBe("Yesterday");
    expect(label("America/Toronto", "2027-01-01", midnight)).toBe("Today");
  });

  it("gives future days their date instead of Today", () => {
    expect(label("America/Toronto", "2026-12-25", "2026-12-16T15:20:00Z")).toBe("Dec 25");
    expect(label("America/Toronto", "2026-12-17", "2026-12-16T15:20:00Z")).toBe("Dec 17");
  });

  it("uses the local day east of UTC", () => {
    // 8 am on Dec 16 in Auckland is still Dec 15 in UTC.
    const morning = "2026-12-15T19:00:00Z";
    expect(label("Pacific/Auckland", "2026-12-16", morning)).toBe("Today");
    expect(label("Pacific/Auckland", "2026-12-15", morning)).toBe("Yesterday");
  });
});

it("drops this year from a tight month and marks any other", () => {
  const month = (key: string) => new Date(`${key}-01T00:00:00Z`);
  expect(formatTightMonth(month("2026-12"), 2026, "en-CA")).toBe("Dec");
  expect(formatTightMonth(month("2025-12"), 2026, "en-CA")).toBe("Dec ’25");
  expect(formatTightMonth(month("2025-12"), 2026, "fr-CA")).toBe("déc. ’25");
  expect(formatTightMonth(month("2025-12"), 2026, "zh-Hans")).toBe("25年12月");
});
