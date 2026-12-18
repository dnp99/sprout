import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GroupShareNotices } from "./GroupShareNotices";

const set = vi.fn();
const openTransaction = vi.fn();
let transactions: { id: string; categoryId: string | null; groupLink?: object }[] = [];
const notices = [{ id: "n1", kind: "othersAdded", merchant: "airbnb", groupName: "Maple House" }];

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));
vi.mock("@/state/groups", () => ({
  groupFetch: () => Promise.resolve({ notices }),
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ transactions, user: { id: "u1" }, set, openTransaction }),
}));

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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
  });
  expect(openTransaction).not.toHaveBeenCalled();
});
