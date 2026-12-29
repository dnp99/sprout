import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key} ${values.count}`,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    locale: "en-CA",
    money: (cents: number) => `$${cents / 100}`,
    monthKey: (key: string) => key,
  }),
}));
import { TransactionSummary } from "./TransactionSummary";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const row = (id: string, spentCents: number, incomeCents = 0) => ({
  id,
  date: "2026-12-01",
  spentCents,
  incomeCents,
});
const categories: Record<string, string> = { a: "food", b: "food", c: "home" };
const onSelect = vi.fn();
const all = [row("a", 1000), row("b", 500), row("c", 700), row("d", 200), row("e", 0, 9000)];
const render = (over: Partial<ComponentProps<typeof TransactionSummary>> = {}) =>
  act(() =>
    root.render(
      <TransactionSummary
        rows={all}
        categoryRows={all}
        categoryOf={(id) => categories[id] ?? null}
        describe={(id) => ({ label: id, icon: null })}
        selectedIds={["home"]}
        onSelect={onSelect}
        dateScope="month"
        month="2026-12"
        monthlyCount={5}
        onClose={() => {}}
        {...over}
      />,
    ),
  );

it("adds up the listed records", () => {
  render();
  expect([...host.querySelectorAll("dd")].map((node) => node.textContent)).toEqual([
    "5",
    "$90",
    "$24",
    "$66",
  ]);
  expect(host.textContent).not.toContain("monthCount");
});

it("lists top categories, each narrowing the list, with uncategorized only stated", () => {
  render();
  expect([...host.querySelectorAll("li")].map((node) => node.textContent)).toEqual([
    "food$15",
    "home$7",
    "uncategorized$2",
  ]);
  const buttons = host.querySelectorAll<HTMLButtonElement>("li button");
  expect([...buttons].map((node) => node.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
  act(() => buttons[0].click());
  expect(onSelect).toHaveBeenCalledWith("food");
});

it("keeps every top category listed once the list is narrowed to one", () => {
  render({ rows: [row("c", 700)] });
  expect(host.querySelectorAll("dd")[2].textContent).toBe("$7");
  expect(host.querySelectorAll("li")).toHaveLength(3);
});

it("says what the totals leave out, and has no categories without spending", () => {
  render({
    rows: [row("e", 0, 9000)],
    categoryRows: [row("e", 0, 9000)],
    excludedCount: 2,
    reimbursementCount: 1,
  });
  expect(host.textContent).toContain("excludedFromTotal 2");
  expect(host.textContent).toContain("reimbursementsIncluded 1");
  expect(host.textContent).toContain("monthCount 5");
  expect(host.querySelector("li")).toBeNull();
});
