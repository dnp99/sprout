import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { month?: string }) =>
    [key, values?.month].filter(Boolean).join(" "),
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ monthKey: (key: string) => key, txnDate: (value: string) => value }),
}));
vi.mock("@/components/shared/AddCategoryForm", () => ({ AddCategoryForm: () => null }));
const { state } = vi.hoisted(() => {
  const category = (id: string, parentId: string | null = null) => ({
    id,
    name: id,
    parentId,
    emoji: "🛍️",
    color: "",
    spentCents: 0,
  });
  const buy = (merchant: string, categoryId: string, amountCents: number, month: string) => ({
    id: merchant,
    merchant,
    categoryId,
    amountCents,
    kind: "expense",
    emoji: "🛍️",
    occurredAt: `${month}-10T12:00:00.000Z`,
  });
  return {
    state: {
      categories: [category("Shopping"), category("Gifts", "Shopping")],
      user: { budgetPoolCents: 0 },
      incomeSources: [],
      webBudgets: { Shopping: 30000 },
      budgetChanges: [
        { subject: "Shopping", month: "0000-00", amountCents: 20000 },
        { subject: "Shopping", month: "2026-12", amountCents: 30000 },
      ],
      transactions: [
        buy("Cedar Tech", "Shopping", -10000, "2026-12"),
        buy("Maple Gifts", "Gifts", -4000, "2026-11"),
      ],
      viewMonthKey: "",
      selectedCategoryId: "Shopping",
      selectedCategoryOwn: false,
      categoryReturnTo: "categories",
      groupList: [],
    },
  };
});
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick(state) }));
import { CategoryDetail } from "./CategoryDetail";

afterEach(() => vi.unstubAllGlobals());

it("shows the spending and transactions of the month being viewed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  const show = (month: string) => {
    state.viewMonthKey = month;
    act(() => root.render(<CategoryDetail key={month} />));
    return host.textContent!;
  };
  const november = show("2026-11");
  expect(november).toContain("2026-11$40of $200");
  expect(november).toContain("Maple Gifts");
  expect(november).not.toContain("Cedar Tech");
  const december = show("2026-12");
  expect(december).toContain("2026-12$100of $300");
  expect(december).not.toContain("Maple Gifts");
  expect(show("2026-10")).toContain("emptyMonth 2026-10");
  act(() => root.unmount());
});
