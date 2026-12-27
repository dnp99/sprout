import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const txn = (id: string, account: string | null, day: string) => ({
  id,
  occurredAt: `${day}T12:00:00.000Z`,
  createdAt: `${day}T12:00:00.000Z`,
  ...(account && { bankAccount: { id: account, name: "Chequing", mask: "1234" } }),
});
const store = {
  user: { id: "alex" },
  transactionsLoading: false,
  transactions: [
    txn("old", "a1", "2026-12-01"),
    txn("typed", null, "2026-12-02"),
    txn("card", "a2", "2026-12-03"),
    txn("new", "a1", "2026-12-04"),
  ],
};
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick(store) }));
import { useAccountPurchases } from "./useAccountPurchases";

afterEach(() => vi.unstubAllGlobals());

it("keeps to one account, newest first, and leaves out pending ones without an account", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const items = [
    { id: "p1", accountId: "a1" },
    { id: "p2", accountId: "a2" },
    { id: "p3", accountId: null },
  ];
  vi.stubGlobal("fetch", async () => Response.json({ items }));
  let seen: ReturnType<typeof useAccountPurchases> | undefined;
  function Probe({ id }: { id?: string }) {
    seen = useAccountPurchases(id, true);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe id="a1" />));
  expect(seen!.rows.map((row) => row.id)).toEqual(["new", "old"]);
  expect(seen!.pending.map((item) => item.id)).toEqual(["p1"]);
  await act(async () => root.render(<Probe />));
  expect([seen!.rows, seen!.pending]).toEqual([[], []]);
  act(() => root.unmount());
});
