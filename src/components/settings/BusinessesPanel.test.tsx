import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { currentMonthKey } from "@/lib/trends";
import { BusinessesPanel } from "./BusinessesPanel";

const saveBusiness = vi.fn();
const removeBusiness = vi.fn();
const set = vi.fn();
const studio = {
  id: "b1",
  name: "Maple Studio",
  emoji: "💼",
  color: "#336699",
  sortOrder: 0,
  transactionCount: 3,
};
const spent = {
  id: "t1",
  businessId: "b1",
  amountCents: -34000,
  occurredAt: `${currentMonthKey()}-10T12:00:00`,
};
const state = {
  locale: "en-CA",
  businesses: [studio] as (typeof studio)[],
  transactions: [spent],
  transactionsLoading: false,
  saveBusiness,
  removeBusiness,
  set,
};
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select(state),
}));
vi.mock("next-intl", () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    values
      ? `${key}:${Object.values(values)
          .filter((value) => typeof value !== "function")
          .join("|")}`
      : key;
  return { useTranslations: () => Object.assign(t, { rich: t }) };
});

let root: Root;
let container: HTMLElement;
const render = () => act(() => root.render(<BusinessesPanel />));
const button = (name: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.getAttribute("aria-label") === name || b.textContent?.trim() === name,
  )!;
const click = (name: string) => act(async () => button(name).click());
const type = (selector: string, value: string) =>
  act(() => {
    const input = container.querySelector<HTMLInputElement>(selector)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  Object.assign(state, {
    businesses: [studio],
    transactions: [spent],
    transactionsLoading: false,
  });
  saveBusiness.mockReset().mockResolvedValue(undefined);
  removeBusiness.mockReset().mockResolvedValue(undefined);
  set.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("shows this month's totals and opens the business's transactions", async () => {
  render();
  expect(container.textContent).toContain("month:$0|$340|");
  const row = [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Maple Studio"),
  )!;
  await act(async () => row.click());
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ txnBusinessId: "b1" }));
});

it("claims no activity only when the ledger is really there", () => {
  state.transactions = [{ ...spent, businessId: "other" }];
  render();
  expect(container.textContent).toContain("monthEmpty");
  state.transactionsLoading = true;
  act(() => root.unmount());
  root = createRoot(container);
  render();
  expect(container.textContent).not.toContain("monthEmpty");
  // Tagged records exist but none loaded, such as after a failed request.
  Object.assign(state, { transactionsLoading: false, transactions: [] });
  act(() => root.unmount());
  root = createRoot(container);
  render();
  expect(container.textContent).not.toContain("monthEmpty");
});

it("edits a business without asking for a color, keeping what was typed when saving fails", async () => {
  render();
  await click("edit:Maple Studio");
  type('input[maxlength="60"]', " Harbour Studio ");
  expect(container.querySelector('input[type="color"]')).toBeNull();
  saveBusiness.mockRejectedValueOnce(new Error("Offline"));
  await click("save");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Offline");
  expect(container.querySelector<HTMLInputElement>('input[maxlength="60"]')!.value).toBe(
    " Harbour Studio ",
  );
  await click("save");
  expect(saveBusiness).toHaveBeenLastCalledWith(
    { name: "Harbour Studio", emoji: "💼", color: "#336699" },
    "b1",
  );
  expect(container.querySelector("form")).toBeNull();
  expect(document.activeElement).toBe(button("edit:Maple Studio"));
});

it("cancels an edit without saving", async () => {
  render();
  await click("edit:Maple Studio");
  type('input[maxlength="60"]', "Something else");
  await click("cancel");
  expect(saveBusiness).not.toHaveBeenCalled();
  expect(container.textContent).toContain("Maple Studio");
});

it("explains the empty page and adds from the same form", async () => {
  state.businesses = [];
  render();
  expect(container.textContent).toContain("empty");
  await click("add");
  expect(button("add").disabled).toBe(true);
  type('input[maxlength="60"]', "Maple Studio");
  await click("add");
  expect(saveBusiness).toHaveBeenCalledWith(
    { name: "Maple Studio", emoji: "💼", color: "#c98a5a" },
    undefined,
  );
});

it("says what deleting does first, and reports a failure", async () => {
  removeBusiness.mockRejectedValueOnce(new Error("Offline"));
  render();
  await click("delete:Maple Studio");
  const dialog = document.querySelector('[role="alertdialog"]')!;
  expect(dialog.textContent).toContain("deleteMessage:3");
  expect(removeBusiness).not.toHaveBeenCalled();
  await click("deleteConfirm");
  expect(removeBusiness).toHaveBeenCalledWith("b1");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("error");
});
