import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key} ${values.count}`,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    money: (cents: number) => `$${cents / 100}`,
    monthKey: (key: string) => key,
  }),
}));
import { TransactionTotals } from "./TransactionTotals";

it("states the matching records, their dates and income less spending", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const row = (id: string, spentCents: number, incomeCents: number) => ({
    id,
    date: "2026-12-01",
    spentCents,
    incomeCents,
  });
  act(() =>
    root.render(
      <TransactionTotals
        rows={[row("a", 1000, 0), row("b", -200, 0), row("c", 0, 300)]}
        dateScope="all"
        month="2026-12"
        monthlyCount={5}
        excludedCount={1}
      />,
    ),
  );
  for (const text of ["matchingCount 3", "allDates", "monthCount 5", "excludedFromTotal 1", "$-5"])
    expect(host.textContent).toContain(text);
  expect(host.textContent).not.toContain("reimbursementsIncluded");
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
