import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Transaction } from "@/lib/types";
import { InlineCategoryPicker } from "./InlineCategoryPicker";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("@/hooks/useCategoryMenu", () => ({ usePersonalCategoryMenu: () => ({}) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      categories: [{ id: "food", name: "Groceries", emoji: "🛒" }],
      incomeSources: [{ id: "pay", name: "Salary", emoji: "💰" }],
    }),
}));

it("names a row's category or income source without an icon", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  for (const [txn, name] of [
    [{ categoryId: "food" }, "Groceries"],
    [{ isIncome: true, incomeSourceId: "pay" }, "Salary"],
  ] as const) {
    act(() => root.render(<InlineCategoryPicker key={name} txn={txn as unknown as Transaction} />));
    const trigger = host.querySelector(".themed-select-trigger")!;
    expect(trigger.textContent).toBe(name);
    expect(trigger.querySelector(".entity-symbol")).toBeNull();
  }
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
