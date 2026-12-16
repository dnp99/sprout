import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EditTransactionModal } from "./EditTransactionModal";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
// The form has its own tests; here only the surrounding shell matters.
vi.mock("@/components/shared/EditTransactionForm", () => ({
  EditTransactionForm: () => <div data-testid="edit-form" />,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      transactions: [{ id: "record", merchant: "Maple Market" }],
      webEditTxnId: "record",
      set: vi.fn(),
    }),
}));

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("opens desktop Personal edit in the shared transaction dialog", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<EditTransactionModal />));
  // TransactionDialog marks its Modal with this class; the legacy bare Modal did not.
  expect(document.querySelector(".transaction-dialog")).not.toBeNull();
  expect(document.querySelector('[data-testid="edit-form"]')).not.toBeNull();
});
