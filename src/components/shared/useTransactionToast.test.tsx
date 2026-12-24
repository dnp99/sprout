import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Transaction } from "@/lib/types";
import { useTransactionToast } from "./useTransactionToast";

const showToast = vi.fn();
const deleteTransaction = vi.fn();
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast }) }));
vi.mock("@/i18n/useFormatters", () => ({ useFormatters: () => ({ money: () => "−$18" }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select({ deleteTransaction }),
}));

const txn = {
  id: "t1",
  merchant: "Maple Market",
  amountCents: -1800,
  kind: "expense",
} as Transaction;
const detail = "Maple Market · −$18";
let root: ReturnType<typeof createRoot>;
let toast: ReturnType<typeof useTransactionToast>;
function Harness() {
  const value = useTransactionToast();
  return <button type="button" ref={() => void (toast = value)} />;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Harness />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
async function undo() {
  toast.added(txn);
  const action = showToast.mock.calls[0][2];
  showToast.mockClear();
  await act(async () => action.onClick());
}

it.each([
  ["expense", "expenseAdded"],
  ["income", "incomeAdded"],
  ["reimbursement", "reimbursementAdded"],
] as const)("names an added %s and offers Undo", (kind, title) => {
  toast.added({ ...txn, kind });
  expect(showToast).toHaveBeenCalledWith(
    { title, detail },
    "success",
    expect.objectContaining({ label: "undo" }),
  );
});
it("deletes only the added record on Undo and confirms it", async () => {
  deleteTransaction.mockResolvedValue(undefined);
  await undo();
  expect(deleteTransaction.mock.calls).toEqual([["t1"]]);
  expect(showToast.mock.calls).toEqual([[{ title: "transactionDeleted", detail }]]);
});
it("says so when Undo fails", async () => {
  deleteTransaction.mockRejectedValue(new Error("offline"));
  await undo();
  expect(showToast.mock.calls).toEqual([["undoAddFailed", "error"]]);
});
