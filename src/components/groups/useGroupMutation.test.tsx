import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGroupMutation } from "./ui";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  hide: vi.fn(),
  show: vi.fn(),
  toast: vi.fn(),
  personal: vi.fn(),
  deleted: vi.fn(),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: mocks.toast }) }));
vi.mock("@/components/shared/useTransactionToast", () => ({
  useTransactionToast: () => ({ deleted: mocks.deleted }),
}));
vi.mock("./usePersonalShareToast", () => ({ usePersonalShareToast: () => mocks.personal }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) =>
    select({
      saveGroup: mocks.save,
      groupData: {
        group: { id: "maple" },
        entries: [{ id: "a", kind: "expense", merchant: "maple Market", amountCents: -1800 }],
      },
      hideGroupEntries: mocks.hide,
      showGroupEntries: mocks.show,
    }),
}));

let root: ReturnType<typeof createRoot>, api: ReturnType<typeof useGroupMutation>;
const refresh = vi.fn();
const remove = (id: string) => api.run({ type: "void", id, version: 0, reason: "" });
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  refresh.mockResolvedValue(undefined);
  root = createRoot(document.createElement("div"));
  function Test() {
    api = useGroupMutation(refresh);
    return null;
  }
  act(() => root.render(<Test />));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("hides first, confirms on the server's answer, then refreshes quietly", async () => {
  let answer!: (value: object) => void;
  mocks.save.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  refresh.mockImplementation(async () =>
    expect(mocks.deleted).toHaveBeenCalledWith({ merchant: "Maple Market", amountCents: -1800 }),
  );
  let pending!: Promise<unknown>;
  await act(async () => void (pending = remove("a")));
  expect(mocks.hide).toHaveBeenCalledWith(["a"]);
  expect(mocks.deleted).not.toHaveBeenCalled();
  expect(api.busy).toBe(false);
  expect(api.deleting).toBe(true);
  await act(async () => {
    answer({});
    await pending;
  });
  expect(refresh).toHaveBeenCalledWith(true);
  expect(api.deleting).toBe(false);
});
it("brings the record back with an error when the delete fails", async () => {
  mocks.save.mockRejectedValue(new Error("offline"));
  await act(async () => void (await remove("a").catch(() => {})));
  expect(mocks.show).toHaveBeenCalledWith(["a"]);
  expect(mocks.toast).toHaveBeenCalledWith("offline", "error");
});
it("sends a second delete only after the first one's refresh", async () => {
  const order: string[] = [];
  mocks.save.mockImplementation(async (operation: { id: string }) => {
    order.push(operation.id);
    return {};
  });
  refresh.mockImplementation(async () => void order.push("refresh"));
  await act(async () => void (await Promise.all([remove("a"), remove("b")])));
  expect(order).toEqual(["a", "refresh", "b", "refresh"]);
});
it("reports a linked Personal copy the delete removed", async () => {
  mocks.save.mockResolvedValue({ personalShare: { action: "removed" } });
  await act(async () => void (await remove("a")));
  expect(mocks.personal).toHaveBeenCalledOnce();
  expect(mocks.deleted).not.toHaveBeenCalled();
});
