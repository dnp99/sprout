import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePersonalShareToast } from "./usePersonalShareToast";

const showToast = vi.fn();
const deleteTransaction = vi.fn();
const refreshGroup = vi.fn();
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast }) }));
vi.mock("@/i18n/useFormatters", () => ({ useFormatters: () => ({ money: () => "−$12" }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({ refresh: vi.fn(), deleteTransaction, categories: [] }),
}));

let root: ReturnType<typeof createRoot>;
let notify: ReturnType<typeof usePersonalShareToast>;
function Harness() {
  const toast = usePersonalShareToast(refreshGroup);
  return <button type="button" ref={() => void (notify = toast)} />;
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
/** Save a share, then press the toast's Undo. */
async function undo() {
  notify({ action: "added", transactionId: "t1", amountCents: -1200, categoryId: null });
  const actions = showToast.mock.calls[0][2];
  showToast.mockClear();
  await act(async () => actions[1].onClick());
}

it("says so when Undo fails and the copy is still there", async () => {
  deleteTransaction.mockRejectedValue(new Error("offline"));
  await undo();
  expect(showToast.mock.calls).toEqual([["toastUndoFailed", "error"]]);
  expect(refreshGroup).not.toHaveBeenCalled();
});

it("still confirms the removal when only the group refresh fails", async () => {
  deleteTransaction.mockResolvedValue(undefined);
  refreshGroup.mockRejectedValue(new Error("offline"));
  await undo();
  expect(showToast.mock.calls).toEqual([["toastRemoved"]]);
});
