import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const clear = {
  user: { id: "alex" },
  txnBusinessId: "all",
  txnOrigin: "all",
  txnQuickType: "all",
  txnCategory: "all",
  txnCategoryIds: [] as string[],
  txnQuery: "",
  txnAmountMin: "",
  txnAmountMax: "",
  webDateFrom: "",
  webDateTo: "",
};
let store: typeof clear, desktop: boolean;
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick(store) }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => desktop }));
vi.mock("@/lib/calendar", async (original) => ({
  ...(await original<typeof import("@/lib/calendar")>()),
  localCalendarDate: () => "2026-12-25",
}));
import { useBankPending } from "./useBankPending";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const ask = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  store = { ...clear };
  desktop = true;
  ask.mockReset().mockImplementation(async () => Response.json({ items: [{ id: "p" }] }));
  vi.stubGlobal("fetch", ask);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
function List(props: Parameters<typeof useBankPending>[0]) {
  return <>{useBankPending(props).length}</>;
}
const count = async (props: Partial<Parameters<typeof useBankPending>[0]> = {}) => {
  await act(async () => root.render(<List allTypes month={undefined} {...props} />));
  return Number(host.textContent);
};

it("shows them for now, and hides them under any filter or another month", async () => {
  expect(await count()).toBe(1);
  expect(await count({ month: "2026-12" })).toBe(1);
  expect(await count({ month: "2026-11" })).toBe(0);
  expect(await count({ allTypes: false })).toBe(0);
  for (const filter of [{ txnQuery: "fuel" }, { txnCategoryIds: ["c"] }, { txnBusinessId: "b" }]) {
    store = { ...clear, ...filter };
    expect(await count()).toBe(0);
  }
  expect(ask).toHaveBeenCalledTimes(1);
});

it("follows the bank filter, which is the one thing it can be filtered by", async () => {
  ask.mockImplementation(async () =>
    Response.json({
      items: [
        { id: "p1", accountId: "a1" },
        { id: "p2", accountId: "a2" },
        { id: "p3", accountId: null },
      ],
    }),
  );
  for (const [txnOrigin, expected] of [
    ["all", 3],
    ["bank", 3],
    ["account:a1", 1],
    ["manual", 0],
  ] as const) {
    store = { ...clear, txnOrigin };
    expect(await count()).toBe(expected);
  }
});

it("asks again on return to the app, and never for the hidden layout", async () => {
  expect(await count({ mobile: true })).toBe(0);
  expect(ask).not.toHaveBeenCalled();
  expect(await count()).toBe(1);
  ask.mockImplementation(async () => Response.json({ items: [] }));
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(host.textContent).toBe("0");
});
