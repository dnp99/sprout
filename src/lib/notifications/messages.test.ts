import { expect, it } from "vitest";
import { bankNotificationCopy, notificationCopy } from "./messages";
import { formatMoney } from "@/lib/format";
import type { GroupNotificationDetails } from "./group-details";
const details: GroupNotificationDetails = {
  actor: "Alex",
  group: "Maple House",
  action: "expense",
  amountCents: -2395,
  merchant: "Maple Market",
};
it("includes the recording person, action, group, amount and merchant", () => {
  expect(notificationCopy("en-CA", details)).toEqual({
    title: "Maple House",
    body: "Alex added an expense of $23.95 at Maple Market.",
  });
  expect(
    notificationCopy("en-CA", {
      ...details,
      action: "income",
      amountCents: 250000,
      merchant: "Payroll",
    }).body,
  ).toBe("Alex added income of $2,500.00 · Payroll.");
  expect(notificationCopy("en-CA", { ...details, action: "refund", amountCents: 2395 }).body).toBe(
    "Alex recorded a refund of $23.95 from Maple Market.",
  );
});
it("uses translated actions and recipient money formatting in every supported locale", () => {
  for (const locale of ["en-CA", "fr-CA", "zh-Hans", "zh-Hant"] as const) {
    const result = notificationCopy(locale, details);
    expect(result.title).toBe(details.group);
    expect(result.body).toContain(details.actor);
    expect(result.body).toContain(details.merchant);
    expect(result.body).toContain(formatMoney(2395, { locale, forceCents: true }));
    expect(result.body).not.toContain("{actor}");
  }
  expect(notificationCopy("unknown", details)).toEqual(notificationCopy("en-CA", details));
});
it("summarizes imports and copies with correct singular/plural counts", () => {
  const batch = { actor: "Taylor", group: "Household", action: "imported" as const, count: 1 };
  expect(notificationCopy("en-CA", batch)).toEqual({
    title: "Household",
    body: "Taylor imported 1 transaction.",
  });
  expect(notificationCopy("en-CA", { ...batch, count: 12 }).body).toBe(
    "Taylor imported 12 transactions.",
  );
  expect(notificationCopy("en-CA", { ...batch, action: "added", count: 2 }).body).toBe(
    "Taylor added 2 expenses.",
  );
  expect(notificationCopy("en-CA", { ...batch, action: "copied", count: 2 }).body).toBe(
    "Taylor copied 2 transactions into this group.",
  );
});
it("describes deleted records and batches in every supported locale", () => {
  const body = (extra: object) =>
    notificationCopy("en-CA", { ...details, deleted: true, ...extra } as GroupNotificationDetails)
      .body;
  expect(body({})).toBe("Alex deleted an expense of $23.95 at Maple Market.");
  expect(body({ merchant: "" })).toBe("Alex deleted an expense of $23.95.");
  expect(body({ action: "income", amountCents: 2395 })).toBe(
    "Alex deleted income of $23.95 · Maple Market.",
  );
  expect(body({ action: "refund", amountCents: 2395 })).toBe(
    "Alex deleted a refund of $23.95 from Maple Market.",
  );
  const batch = { actor: "Alex", group: "Maple House", action: "deleted" as const, count: 4 };
  expect(notificationCopy("en-CA", batch).body).toBe("Alex deleted 4 transactions.");
  for (const locale of ["fr-CA", "zh-Hans", "zh-Hant"]) {
    expect(notificationCopy(locale, batch).body).toMatch(/Alex.*4/);
    const single = notificationCopy(locale, { ...details, deleted: true }).body;
    expect(single).toContain("Maple Market");
    expect(single).not.toBe(notificationCopy(locale, details).body);
  }
});
it("handles empty merchants, long names and line breaks without changing weekly reminders", () => {
  expect(notificationCopy("en-CA", { ...details, merchant: "  " }).body).toBe(
    "Alex added an expense of $23.95.",
  );
  const long = notificationCopy("en-CA", {
    ...details,
    merchant: "x".repeat(5000),
    actor: "Alex\nTaylor",
    group: "A\nB",
  });
  expect(long.title).toBe("A B");
  expect(long.body).toContain("Alex Taylor");
  expect(long.body.length).toBeLessThan(250);
  expect(long.body).not.toContain("\n");
  expect(notificationCopy("en-CA")).toEqual({
    title: "Your weekly Sprout check-in",
    body: "Take a moment to add this week’s transactions and keep your budget up to date.",
  });
});
it("counts what the bank brought, without amounts or merchants", () => {
  const body = (added: number, review: number) =>
    bankNotificationCopy("en-CA", { added, review }).body;
  expect(body(1, 0)).toBe("1 transaction was added.");
  expect(body(3, 1)).toBe("3 transactions were added. 1 needs a quick check.");
  expect(body(0, 2)).toBe("2 need a quick check.");
  for (const locale of ["fr-CA", "zh-Hans", "zh-Hant"])
    expect(bankNotificationCopy(locale, { added: 3, review: 2 }).body).toMatch(/3.*2/);
});
