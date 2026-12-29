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
import { useAccountActivity } from "./useAccountActivity";

afterEach(() => vi.unstubAllGlobals());

it("keeps to the accounts asked for, newest first, with pending ones of unknown account only under all", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const items = [
    { id: "p1", accountId: "a1" },
    { id: "p2", accountId: "a2" },
    { id: "p3", accountId: null },
  ];
  const held = [
    { id: "g1", accountId: "a1", occurredOn: "2026-12-02", groupName: "Maple House" },
    { id: "g2", accountId: "gone", occurredOn: "2026-12-02", groupName: "Maple House" },
  ];
  const fetched = vi.fn(async (path: string) =>
    Response.json({ items: path.endsWith("/group-purchases") ? held : items }),
  );
  vi.stubGlobal("fetch", fetched);
  let seen: ReturnType<typeof useAccountActivity> | undefined;
  function Probe({ ids, chosen }: { ids: string[]; chosen?: string }) {
    seen = useAccountActivity(ids.map((id) => ({ id })) as never, true, chosen);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe ids={["a1", "a2"]} chosen="a1" />));
  expect(seen!.rows.map((row) => row.id)).toEqual(["new", "g1", "old"]);
  expect(seen!.pending.map((item) => item.id)).toEqual(["p1"]);
  await act(async () => root.render(<Probe ids={["a1", "a2"]} />));
  expect(seen!.rows.map((row) => row.id)).toEqual(["new", "card", "g1", "old"]);
  expect(seen!.pending.map((item) => item.id)).toEqual(["p1", "p2", "p3"]);
  // Moving one to a group takes it out of Personal, and the group's list is read again.
  const asked = () => fetched.mock.calls.filter(([path]) => path.endsWith("purchases")).length;
  const before = asked();
  const moved = store.transactions.pop()!;
  store.transactions = [...store.transactions];
  held.push({ id: "g3", accountId: "a1", occurredOn: "2026-12-04", groupName: "Maple House" });
  await act(async () => root.render(<Probe ids={["a1", "a2"]} chosen="a1" />));
  expect(asked()).toBe(before + 1);
  expect(seen!.rows.map((row) => row.id)).toEqual(["g3", "g1", "old"]);
  store.transactions = [...store.transactions, moved];
  // Quiet is about every account, so one empty savings account does not count.
  await act(async () => root.render(<Probe ids={["a1", "a3"]} chosen="a3" />));
  expect(seen).toMatchObject({ rows: [], pending: [], quiet: false });
  items.length = 0;
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  await act(async () => root.render(<Probe ids={["a3"]} />));
  expect(seen!.quiet).toBe(true);
  await act(async () => root.render(<Probe ids={[]} />));
  expect(seen).toMatchObject({ rows: [], pending: [], quiet: false });
  act(() => root.unmount());
});
