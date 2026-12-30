import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { downloadTextFile } from "@/lib/download";
import type { SpendingRecord } from "@/lib/overview-insights";
import type { Category } from "@/lib/types";
import messages from "@/messages/en-CA.json";
import { TrendsPage } from "./TrendsPage";

vi.mock("@/lib/download", () => ({ downloadTextFile: vi.fn() }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: { locale: string }) => unknown) => select({ locale: "en-CA" }),
}));

const row = (id: string, day: string, amountCents: number, categoryId: string, extra = {}) =>
  ({
    id,
    merchant: `Shop ${id}`,
    emoji: "🍽️",
    categoryId,
    categoryName: categoryId,
    amountCents,
    isIncome: false,
    occurredAt: `${day}T12:00:00Z`,
    ...extra,
  }) as SpendingRecord;
const categories = [
  { id: "dining", name: "Dining out", emoji: "🍽️" },
  { id: "coffee", name: "Coffee", emoji: "☕", parentId: "dining" },
  { id: "rent", name: "Rent", emoji: "🏠" },
] as Category[];
const transactions = [
  row("a", "2026-10-02", -3000, "dining"),
  row("b", "2026-10-20", -1000, "coffee"),
  row("c", "2026-10-01", -90000, "rent"),
  row("d", "2026-10-04", 200000, "", { isIncome: true }),
];

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T15:00:00Z") });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function render(props: Partial<ComponentProps<typeof TrendsPage>> = {}) {
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
        <TrendsPage
          transactions={transactions}
          categories={categories}
          recurring={[]}
          period="month"
          month="2026-10"
          side="both"
          onScopeChange={vi.fn()}
          onSideChange={vi.fn()}
          {...props}
        />
      </NextIntlClientProvider>,
    ),
  );
}
const click = (text: string, within: ParentNode = document) =>
  act(() =>
    [...within.querySelectorAll("button")]
      .find((node) =>
        `${node.getAttribute("aria-label") ?? ""} ${node.textContent}`.includes(text),
      )!
      .click(),
  );
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const choose = (value: string) =>
  act(() => {
    const select = [...dialog().querySelectorAll("select")].find((node) =>
      [...node.options].some((option) => option.value === value),
    )!;
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
const filterBy = (...values: string[]) => {
  click("Filter and export");
  values.forEach(choose);
  click("Apply", dialog());
};
const chips = () =>
  [...host.querySelectorAll("[data-trends-chips] [data-pill]")].map((node) => node.textContent);

it("names the category, splits it into subcategories, and undoes both from its chip", () => {
  render();
  expect(host.querySelector("[data-trends-chips]")).toBeNull();
  filterBy("dining");
  expect(chips()).toEqual(["Dining out"]);
  expect(host.textContent).toContain("Dining out · Spent · October 2026$40");
  // There is no income side to one category.
  expect(host.querySelector('[aria-label="Show"]')).toBeNull();
  expect(host.textContent).toContain("Subcategories");
  expect(host.textContent).toContain("Dining out (general)$30");
  expect(host.querySelectorAll("[data-spending-pie] circle")).toHaveLength(2);
  click("Coffee$10", host);
  expect(dialog().textContent).toContain("Shop b");
  expect(dialog().textContent).not.toContain("Shop a");
  click("Close", dialog());
  click("Remove Dining out filter");
  expect(host.querySelector("[data-trends-chips]")).toBeNull();
  // Back on the side that was open before.
  expect(host.textContent).toContain("Net · October 2026");
});

it("goes straight to places when a category has nothing to split it into", () => {
  render({ side: "income" });
  filterBy("rent");
  expect(host.textContent).toContain("Rent · Spent · October 2026$900");
  expect(host.textContent).not.toContain("Subcategories");
  expect(host.textContent).toContain("Shop c$9001 transaction");
});

it("layers a range's bars by subcategory, in the ring's colours", () => {
  render({ period: "6m" });
  filterBy("dining");
  const layers = [...host.querySelectorAll<HTMLElement>("[data-month-layers]")].at(-1)!;
  const slices = [...host.querySelectorAll<SVGElement>("[data-spending-pie] circle")];
  expect([...layers.querySelectorAll("span")].map((node) => node.style.background)).toEqual(
    slices.map((slice) => slice.style.stroke),
  );
});

it("shows every filter as a chip and clears them together", () => {
  render({
    payers: [{ id: "alex", name: "Alex" }],
    transactions: transactions.map((item) => ({ ...item, payerId: "alex" })),
  });
  filterBy("alex", "lastYear");
  expect(chips()).toEqual(["Paid by Alex", "vs last year"]);
  // Neither filter is about spending alone, so both sides stay.
  expect(host.querySelector('[aria-label="Show"]')).not.toBeNull();
  click("Clear filters", host);
  expect(chips()).toEqual([]);
});

it("exports what the filters show, and in the dialog what is being chosen", () => {
  render();
  click("Filter and export");
  choose("dining");
  click("Export CSV", dialog());
  const [name, csv] = vi.mocked(downloadTextFile).mock.calls[0];
  expect(name).toBe("sprout-spending-2026-05-to-2026-10.csv");
  expect(csv).toContain("October 2026,40.00");
  click("Cancel", dialog());
  click("Export CSV", host);
  expect(vi.mocked(downloadTextFile).mock.calls[1][1]).toContain("October 2026,2000.00,940.00");
});
