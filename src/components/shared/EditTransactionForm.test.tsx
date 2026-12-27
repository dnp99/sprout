import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EditTransactionForm } from "./EditTransactionForm";
import type { Transaction } from "@/lib/types";
const mocks = vi.hoisted(() => ({
  update: vi.fn().mockResolvedValue(undefined),
  remove: vi.fn(),
  done: vi.fn(),
  set: vi.fn(),
  groups: [] as { archivedAt: string | null }[],
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      locale: "en-CA",
      categories: [{ id: "groceries", name: "Groceries", emoji: "🛒" }],
      businesses: [{ id: "studio", name: "Maple Studio" }],
      incomeSources: [{ id: "payroll", name: "Payroll" }],
      transactions: [],
      updateTransaction: mocks.update,
      deleteTransaction: mocks.remove,
      groupList: mocks.groups,
      set: mocks.set,
    }),
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const type = (selector: string, value: string) =>
  act(() => {
    const input = container.querySelector<HTMLTextAreaElement>(selector)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
it.each(["expense", "income", "reimbursement"] as const)(
  "preserves %s accounting in the shared mobile editor",
  async (kind) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    const txn = {
      id: "record",
      merchant: "Maple Market",
      amountCents: kind === "expense" ? -1234 : 1234,
      isIncome: kind === "income",
      kind,
      categoryId: "groceries",
      businessId: "studio",
      incomeSourceId: kind === "income" ? "payroll" : null,
      note: "Sample note",
      excludeFromBudget: true,
      occurredAt: "2026-11-02T12:00:00Z",
      createdAt: "2026-11-02T12:00:00Z",
    } as Transaction;
    act(() => root.render(<EditTransactionForm txn={txn} onDone={mocks.done} />));
    expect(container.querySelector(".transaction-entry-form")).not.toBeNull();
    expect(
      container.querySelector('.transaction-entry-actions button[type="submit"]'),
    ).not.toBeNull();
    type("textarea", "Weekly shop");
    await act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.update).toHaveBeenCalledWith(
      "record",
      expect.objectContaining({
        amountCents: kind === "expense" ? -1234 : 1234,
        categoryId: kind === "income" ? null : "groceries",
        incomeSourceId: kind === "income" ? "payroll" : null,
        businessId: "studio",
        kind,
        excludeFromBudget: true,
        note: "Weekly shop",
      }),
    );
    expect(mocks.done).toHaveBeenCalledOnce();
  },
);

it("guides required merchant entry in the desktop editor", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const txn = {
    id: "record",
    merchant: "",
    amountCents: -1234,
    isIncome: false,
    kind: "expense",
    categoryId: null,
    occurredAt: "2026-11-02T12:00:00Z",
    createdAt: "2026-11-02T12:00:00Z",
  } as Transaction;
  act(() => root.render(<EditTransactionForm txn={txn} onDone={mocks.done} />));
  const merchant = container.querySelector<HTMLInputElement>(
    'input[required][aria-invalid="true"]',
  )!;
  expect(merchant).not.toBeNull();
  expect(merchant.value).toBe("");
  // Existing records may remain uncategorized; guidance must not invent a new requirement.
  expect(container.querySelector('select[aria-invalid="true"]')).toBeNull();
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      merchant,
      "Maple Market",
    );
    merchant.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(merchant.getAttribute("aria-invalid")).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});

const base = {
  id: "record",
  merchant: "Maple Market",
  amountCents: -1234,
  isIncome: false,
  kind: "expense",
  categoryId: "groceries",
  occurredAt: "2026-11-02T12:00:00Z",
  createdAt: "2026-11-02T12:00:00Z",
} as Transaction;
function renderEdit(txn: Transaction) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<EditTransactionForm txn={txn} onDone={mocks.done} />));
}

it("puts desktop Business beside the date and Delete in the pinned actions", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  mocks.groups = [{ archivedAt: null }];
  renderEdit(base);
  const row = container.querySelector(".transaction-date-details")!;
  expect(row.querySelector('select[aria-label="business"]')).not.toBeNull();
  // Delete first and Save last, at opposite ends.
  expect(
    [...container.querySelectorAll(".transaction-entry-actions button")].map((b) => b.textContent),
  ).toEqual(["delete", "moveToGroup", "saveChanges"]);
});

it("has nothing to save until something differs from the record", () => {
  renderEdit(base);
  const save = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  expect(save.disabled).toBe(true);
  type("textarea", "Weekly shop");
  expect(save.disabled).toBe(false);
  type("textarea", " ");
  expect(save.disabled).toBe(true);
});

it("keeps More details collapsed unless the record has a note or is excluded", () => {
  renderEdit(base);
  expect(container.querySelector("details.transaction-more-details")!.hasAttribute("open")).toBe(
    false,
  );
  act(() => root.unmount());
  container.remove();
  renderEdit({ ...base, note: "Weekly shop" });
  expect(container.querySelector("details.transaction-more-details")!.hasAttribute("open")).toBe(
    true,
  );
  act(() => root.unmount());
  container.remove();
  renderEdit({ ...base, excludeFromBudget: true });
  expect(container.querySelector("details.transaction-more-details")!.hasAttribute("open")).toBe(
    true,
  );
});

it("moves phone Business into More details, opened when one is already set", () => {
  renderEdit({ ...base, businessId: "studio" });
  const details = container.querySelector("details.transaction-more-details")!;
  expect(details.querySelector('select[aria-label="business"]')).not.toBeNull();
  expect(details.hasAttribute("open")).toBe(true);
  expect(container.querySelector(".transaction-entry-scroll")?.textContent).toContain("delete");
});

it("names the bank account above the fields, only for what came from the bank", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const txn = {
    id: "record",
    merchant: "Maple Market",
    amountCents: -1234,
    kind: "expense",
    occurredAt: "2026-11-02T12:00:00Z",
  } as Transaction;
  const line = () => container.querySelector("[data-bank-account]");
  const show = (bankAccount?: Transaction["bankAccount"]) =>
    act(() =>
      root.render(<EditTransactionForm txn={{ ...txn, bankAccount }} onDone={mocks.done} />),
    );
  show();
  expect(line()).toBeNull();
  show({ id: "a1", name: "Chequing", mask: "1234" });
  expect(line()!.textContent).toContain("Chequing 1234");
  // Not tucked away in More details, which starts closed.
  expect(line()!.closest("details")).toBeNull();
  show({ id: "a1", name: "Visa", mask: null });
  expect(line()!.textContent).not.toContain("null");
});

function open(over: Partial<Transaction> = {}) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const txn = {
    id: "record",
    merchant: "Maple Market",
    amountCents: -1234,
    isIncome: false,
    kind: "expense",
    categoryId: "groceries",
    occurredAt: "2026-11-02T12:00:00Z",
    ...over,
  } as Transaction;
  act(() => root.render(<EditTransactionForm txn={txn} onDone={mocks.done} />));
  const move = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "moveToGroup",
  );
  return { txn, move };
}
it("offers Move to group only for an expense, and only with an active group", () => {
  mocks.groups = [{ archivedAt: "2026-11-01T00:00:00Z" }];
  expect(open().move).toBeUndefined();
  act(() => root.unmount());
  container.remove();
  mocks.groups = [{ archivedAt: null }];
  expect(open({ kind: "income", amountCents: 1234, isIncome: true }).move).toBeUndefined();
});
it("opens the move with an untouched purchase, without saving it", async () => {
  mocks.groups = [{ archivedAt: null }];
  const { txn, move } = open();
  await act(async () => move!.click());
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.done).toHaveBeenCalledOnce();
  expect(mocks.set).toHaveBeenCalledWith({ groupMoveTxn: txn });
});
