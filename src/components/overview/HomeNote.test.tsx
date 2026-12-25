import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";
import { DailyNote, HomeNote } from "./HomeNote";

const state = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { place?: string; count?: number }) =>
    values ? `${key} ${values.place} ${values.count}` : key,
}));
vi.mock("@/i18n/useFormatters", () => ({ useFormatters: () => ({ money: String }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (value: unknown) => unknown) => select(state.current),
}));

const today = "2026-06-20";
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  state.current = {
    homeNotes: true,
    user: { id: "alex" },
    summary: { budgetCents: 0 },
    transactionsLoading: false,
    categories: [],
    transactions: ["02", "05", "09", "12"].map((day) => ({
      id: day,
      merchant: "Corner Bakery",
      categoryId: "dining",
      categoryName: "Dining",
      amountCents: -600,
      occurredAt: `2026-06-${day}T12:00:00.000Z`,
      isIncome: false,
    })),
  };
});
function render() {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<HomeNote today={today} />));
  return { host, unmount: () => act(() => root.unmount()) };
}

it("shows one note, the same on every visit that day, until dismissed", () => {
  const first = render();
  const text = first.host.querySelector("p")?.textContent;
  expect(text).toMatch(/^lines\.spot\d Corner Bakery 4$/);
  first.unmount();
  const second = render();
  expect(second.host.querySelector("p")?.textContent).toBe(text);
  act(() => second.host.querySelector("button")!.click());
  expect(second.host.textContent).toBe("");
  second.unmount();
  expect(render().host.textContent).toBe("");
});

it("stays away while loading, and when turned off", () => {
  state.current.transactionsLoading = true;
  expect(render().host.textContent).toBe("");
  state.current.transactionsLoading = false;
  state.current.homeNotes = false;
  expect(render().host.textContent).toBe("");
  expect(localStorage.length).toBe(0);
});

it("keeps a group's note apart from Personal's and from other groups'", () => {
  const show = (groupId: string) => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const { transactions, categories } = state.current as never;
    const source = { transactions, categories, budgetCents: 0, loading: false, today };
    act(() => root.render(<DailyNote {...source} groupId={groupId} />));
    return host;
  };
  const maple = show("maple");
  expect(maple.querySelector("p")?.textContent).toMatch(/^groupLines\.spot\d Corner Bakery 4$/);
  act(() => maple.querySelector("button")!.click());
  expect(show("maple").textContent).toBe("");
  expect(show("cedar").textContent).toContain("Corner Bakery");
  expect(render().host.textContent).toContain("lines.spot");
});
