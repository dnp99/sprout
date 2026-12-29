import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GroupShareNotices } from "./GroupShareNotices";

const set = vi.fn();
const openTransaction = vi.fn();
let transactions: { id: string; categoryId: string | null; groupLink?: object }[] = [];
const othersAdded = {
  id: "n1",
  kind: "othersAdded",
  merchant: "airbnb",
  groupName: "Maple House",
};
let notices = [othersAdded];
const fetched = vi.fn((_url: string, _body?: object) => Promise.resolve({ notices }));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));
vi.mock("@/state/groups", () => ({
  groupFetch: (url: string, body?: object) => fetched(url, body),
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ transactions, user: { id: "u1" }, set, openTransaction }),
}));

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  notices = [othersAdded];
  set.mockClear();
  openTransaction.mockClear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = async (mobile: boolean) => {
  await act(async () => root.render(<GroupShareNotices mobile={mobile} />));
  return container.querySelector<HTMLButtonElement>("button:not([aria-label])")!;
};
const linked = (id: string) => ({ id, categoryId: null, groupLink: {} });

it("names the group, not the first record, in the others-added notice", async () => {
  transactions = [];
  await render(true);
  expect(container.textContent).toContain('noticeOthersAdded:{"group":"Maple House"}');
  expect(container.textContent).not.toContain("airbnb");
});

it.each([
  ["airbnb", 'noticeVoided:{"merchant":"airbnb","group":"Maple House"}'],
  ["Maple House", 'noticeVoidedUnnamed:{"group":"Maple House"}'],
])("shows one deleted record in full, never the group twice (%s)", async (merchant, text) => {
  transactions = [];
  notices = [{ ...othersAdded, kind: "voided", merchant }];
  await render(true);
  expect(container.textContent).toContain(text);
  expect(container.querySelector("[aria-expanded]")).toBeNull();
});

const voided = (count: number, change: (i: number) => object = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({
    ...othersAdded,
    id: `v${i}`,
    kind: "voided",
    merchant: `Market ${i}`,
    ...change(i),
  }));

it("gathers ten deleted records in one card that opens and clears together", async () => {
  transactions = [];
  notices = voided(10, (i) => (i === 1 ? { merchant: "Maple House" } : {}));
  await render(false);
  expect(container.querySelectorAll(".page-alert")).toHaveLength(1);
  expect(container.textContent).toContain('noticeVoidedMany:{"count":10}');
  expect(container.textContent).toContain('noticeVoidedInGroup:{"group":"Maple House"}');
  expect(container.querySelector("li")).toBeNull();
  const toggle = container.querySelector<HTMLButtonElement>("[aria-expanded]")!;
  act(() => toggle.click());
  const items = [...container.querySelectorAll("li")].map((li) => li.textContent);
  expect(items).toHaveLength(10);
  expect(items.slice(0, 2)).toEqual(["Market 0", "noticeUnnamed"]);
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="dismiss"]')!.click());
  expect(container.textContent).toBe("");
  expect(fetched).toHaveBeenLastCalledWith("/api/group-personal/notices", {
    ids: notices.map((n) => n.id),
  });
});

it("names each record's group only when several are involved, and keeps kinds apart", async () => {
  transactions = [];
  notices = [othersAdded, ...voided(2, (i) => ({ groupName: `Group ${i}` }))];
  await render(false);
  expect(container.querySelectorAll(".page-alert")).toHaveLength(2);
  expect(container.textContent).toContain('noticeVoidedInGroups:{"count":2}');
  act(() => container.querySelector<HTMLButtonElement>("[aria-expanded]")!.click());
  expect(container.querySelector("li")!.textContent).toBe("Market 0Group 0");
});

it("removes a notice when it is dismissed", async () => {
  transactions = [];
  await render(true);
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="dismiss"]')!.click());
  expect(container.textContent).toBe("");
});

it("opens the one uncategorized share in the phone editor", async () => {
  transactions = [linked("t1"), { id: "t2", categoryId: null }];
  const button = await render(true);
  act(() => button.click());
  expect(openTransaction).toHaveBeenCalledWith("t1");
});

it("opens the one uncategorized share in the desktop modal", async () => {
  transactions = [linked("t1")];
  const button = await render(false);
  act(() => button.click());
  expect(set).toHaveBeenCalledWith({ webEditTxnId: "t1" });
});

it("filters to uncategorized when several shares need a category", async () => {
  transactions = [linked("t1"), linked("t2")];
  const button = await render(false);
  act(() => button.click());
  expect(set).toHaveBeenCalledWith({
    webView: "transactions",
    webTxnType: "all",
    txnQuickType: "uncategorized",
    webTxnSelectedMonth: false,
  });
  expect(openTransaction).not.toHaveBeenCalled();
});
