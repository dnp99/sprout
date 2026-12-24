import { expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import type { Transaction } from "@/lib/types";
import { initialState } from "./initial";
import { createTransactionRemover, restoreRows } from "./remove-transactions";
import type { AppStore } from "./types";

const row = (id: string) => ({ id }) as Transaction;
function setup() {
  const base = initialState();
  const store = createStore<AppStore>()(
    () =>
      ({
        ...base,
        user: { ...base.user, id: "alex" },
        flowStep: "done",
        transactions: ["a", "b", "c"].map(row),
      }) as AppStore,
  );
  const load = vi.fn(() => new Promise(() => {}));
  const deleted = new Set<string>();
  const remove = createTransactionRemover(store.setState, store.getState, load, deleted);
  const ids = () => store.getState().transactions.map((item) => item.id);
  return { store, load, deleted, remove, ids };
}

it("hides rows before the server answers and never waits for the reload", async () => {
  const { load, deleted, remove, ids } = setup();
  let answer!: (count: number) => void;
  const pending = remove(["b"], () => new Promise<number>((resolve) => (answer = resolve)));
  expect(ids()).toEqual(["a", "c"]);
  expect(load).not.toHaveBeenCalled();
  answer(1);
  // The reload above never settles, so this would hang if it were awaited.
  await expect(pending).resolves.toBe(1);
  expect(load).toHaveBeenCalledOnce();
  expect(deleted.has("b")).toBe(true);
});
it("puts rows back in place and rejects when the delete fails", async () => {
  const { load, deleted, remove, ids } = setup();
  await expect(remove(["b"], () => Promise.reject(new Error("offline")))).rejects.toThrow(
    "offline",
  );
  expect(ids()).toEqual(["a", "b", "c"]);
  expect(deleted.size).toBe(0);
  expect(load).not.toHaveBeenCalled();
});
it("never restores rows into another account", async () => {
  const { store, remove, ids } = setup();
  let fail!: (error: Error) => void;
  const pending = remove(["b"], () => new Promise((_, reject) => (fail = reject)));
  store.setState({ user: { ...store.getState().user, id: "taylor" }, transactions: [] });
  fail(new Error("offline"));
  await expect(pending).rejects.toThrow();
  expect(ids()).toEqual([]);
});
it("keeps rows added, and drops rows removed, while the request was out", () => {
  const before = ["a", "b", "c"].map(row);
  const now = ["new", "a"].map(row);
  expect(restoreRows(before, now, new Set(["b"])).map((item) => item.id)).toEqual([
    "new",
    "a",
    "b",
  ]);
});
