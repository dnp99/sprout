import { RowNote } from "./GroupShareMarks";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { TransactionCard } from "./rows";
import type { Transaction } from "@/lib/types";
const state = vi.hoisted(() => ({ groups: [{ id: "maple" }] }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ locale: "en-CA", groupList: state.groups }),
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { group: string; percent: string }) =>
    key === "shareTag" ? `${values!.group} · ${values!.percent}` : key,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ locale: "en-CA", money: () => "$12.34", txnDate: () => "Today" }),
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
it("keeps the row and trailing action as separate buttons", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const open = vi.fn(),
    action = vi.fn(),
    toggle = vi.fn();
  const txn = {
    id: "row",
    merchant: "Maple Market",
    amountCents: -1234,
    categoryName: "Groceries",
    emoji: "🛒",
    occurredAt: "2026-11-03T12:00:00Z",
  } as Transaction;
  act(() =>
    root.render(
      <TransactionCard
        txn={txn}
        onClick={open}
        onToggle={toggle}
        actions={<button onClick={action}>Actions</button>}
      />,
    ),
  );
  const buttons = container.querySelectorAll("button");
  expect(buttons).toHaveLength(2);
  act(() => buttons[1].click());
  expect(action).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
  act(() => buttons[0].click());
  expect(open).toHaveBeenCalledOnce();
  act(() =>
    root.render(
      <TransactionCard
        txn={txn}
        onClick={open}
        onToggle={toggle}
        selectable
        actions={<button>Actions</button>}
      />,
    ),
  );
  expect(container.textContent).not.toContain("Actions");
  act(() => container.querySelector("button")!.click());
  expect(toggle).toHaveBeenCalledOnce();
});

it("shows only the share of a group expense, naming the group when there are several", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const txn = {
    id: "row",
    merchant: "Maple Market",
    amountCents: -1234,
    categoryName: "Groceries",
    emoji: "🛒",
    occurredAt: "2026-11-03T12:00:00Z",
    groupLink: { groupName: "🏠 Maple House", basis: { weight: 6000 } },
  } as Transaction;
  const share = () => container.querySelector("[data-group-share]")!;
  act(() => root.render(<TransactionCard key="one" txn={txn} />));
  expect(share().querySelector("[aria-hidden]")!.textContent).toBe("60%");
  // The badge carries the group's emoji, so the text never repeats it.
  expect(container.querySelector(".origin-badge")!.textContent).toBe("🏠");
  // A row that keeps its date shows it in the merchant's ink.
  const date = [...container.querySelectorAll("span")].find((s) => s.textContent === "Today")!;
  expect(date.className).toContain("text-ink");
  // Screen readers still hear which group it is.
  expect(share().querySelector(".sr-only")!.textContent).toBe("Maple House · 60%");
  state.groups = [{ id: "maple" }, { id: "cedar" }];
  act(() => root.render(<TransactionCard key="two" txn={txn} />));
  expect(share().textContent).toBe("Maple House · 60%");
  expect(share().querySelector(".sr-only")).toBeNull();
});

it("badges what came from the bank, and leaves group shares their own badge", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const txn = {
    id: "row",
    merchant: "Maple Market",
    amountCents: -1234,
    categoryName: "Groceries",
    emoji: "🛒",
    occurredAt: "2026-11-03T12:00:00Z",
  } as Transaction;
  const show = (over: Partial<Transaction>) =>
    act(() => root.render(<TransactionCard txn={{ ...txn, ...over }} />));
  const badge = () => container.querySelector(".origin-badge");
  show({});
  expect(badge()).toBeNull();
  const bankAccount = { id: "a1", name: "Chequing", mask: "1234" };
  show({ bankAccount });
  expect(badge()!.querySelector("svg")).not.toBeNull();
  // The badge is only a picture, so screen readers get words.
  expect(container.querySelector(".sr-only")!.textContent).toBe("fromBank");
  show({
    bankAccount,
    groupLink: { groupName: "🏠 Maple House", basis: { weight: 6000 } },
  } as Partial<Transaction>);
  expect(badge()!.textContent).toBe("🏠");
});

it("ends the line under a desktop merchant with the group's name", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const shared = {
    groupLink: { groupName: "🏠 Maple House", basis: { weight: 6000 } },
  } as Transaction;
  const show = (txn: Transaction, note?: string) =>
    act(() => root.render(<RowNote txn={txn} note={note} className="" />));
  show(shared, "Date night");
  expect(container.textContent).toBe("Date night · Maple House");
  expect(container.querySelector("[data-group-name]")!.getAttribute("title")).toBe(
    "Maple House · 60%",
  );
  show(shared);
  expect(container.textContent).toBe("Maple House");
  show({} as Transaction);
  expect(container.innerHTML).toBe("");
});
