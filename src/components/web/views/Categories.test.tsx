import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import messages from "@/messages/en-CA.json";

vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ monthKey: (key: string) => key, txnDate: (value: string) => value }),
}));
vi.mock("@/components/shared/AddCategoryForm", () => ({
  AddCategoryForm: ({ category }: { category: { name: string } }) => <p>Editing {category.name}</p>,
}));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
const { state } = vi.hoisted(() => {
  const category = (id: string, parentId: string | null = null) => ({
    id,
    name: id,
    parentId,
    emoji: "🍽️",
    color: "",
    budgetGroup: "flexible",
    monthlyBudgetCents: 0,
    spentCents: 0,
  });
  const buy = (merchant: string, categoryId: string, amountCents: number) => ({
    id: merchant,
    merchant,
    categoryId,
    amountCents,
    kind: "expense",
    emoji: "🍽️",
    occurredAt: "2026-12-10T12:00:00.000Z",
  });
  return {
    state: {
      locale: "en-CA",
      categories: [category("Dining"), category("Takeout", "Dining"), category("Travel")],
      recurring: [],
      user: { budgetPoolCents: 100000 },
      incomeSources: [],
      webBudgets: { Dining: 35000 },
      budgetChanges: [],
      transactions: [
        buy("Maple Diner", "Dining", -5000),
        buy("Cedar Noodles", "Takeout", -4000),
        buy("Lake Rail", "Travel", -9000),
      ],
      viewMonthKey: "2026-12",
      groupList: [],
      set: vi.fn(),
      saveBudgetPlan: vi.fn(),
    },
  };
});
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick(state) }));
import { Categories } from "./Categories";

let root: Root;
let host: HTMLElement;
const scrollTo = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // The workspace scrolls inside <main>, not the window.
  host = document.createElement("main");
  host.scrollTo = scrollTo;
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
        <Categories />
      </NextIntlClientProvider>,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
/** A row's name button; its pencil and amounts have labels of their own. */
const name = (text: string) =>
  [...host.querySelectorAll<HTMLElement>("button:not([aria-label])")].find((b) =>
    b.querySelector(`[title="${text}"]`),
  );
const click = (element: Element | null | undefined) => act(() => (element as HTMLElement).click());
const families = () => host.querySelector('[aria-label="Subcategories of Dining"]')!;

it("opens a family's spending from its name, and comes back to the list as it was left", () => {
  click(families());
  host.scrollTop = 640;
  click(name("Dining"));
  expect(host.textContent).toContain("$90of $350");
  expect(host.textContent).toContain("Maple Diner");
  expect(host.textContent).toContain("Cedar Noodles");
  expect(host.textContent).not.toContain("Lake Rail");
  expect(document.body.textContent).not.toContain("Editing");
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });

  click([...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Cedar Noodles")));
  expect(state.set).toHaveBeenCalledWith({ webEditTxnId: "Cedar Noodles" });

  click(host.querySelector('[aria-label="Back to budget"]'));
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 640, behavior: "instant" });
  expect(families().getAttribute("aria-expanded")).toBe("true");
});

it("keeps the pencil for editing", () => {
  click(name("Travel")!.parentElement!.querySelector('[aria-label="Edit category"]'));
  expect(document.body.textContent).toContain("Editing Travel");
  expect(host.querySelector('[aria-label="Back to budget"]')).toBeNull();
});
