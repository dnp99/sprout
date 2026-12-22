import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupSnapshot } from "@/lib/groups/dto";
import {
  categoryLookup,
  useGroupCategoryLookup,
  usePersonalCategoryLookup,
  type CategoryLookup,
} from "./useCategoryLookup";

const spent = (merchant: string, categoryId: string, extra = {}) => ({
  merchant,
  categoryId,
  amountCents: -500,
  occurredAt: "2026-12-01",
  ...extra,
});
const state = {
  categories: [{ id: "food" }, { id: "fun" }],
  transactions: [
    spent("Maple Market", "food"),
    spent("Harbour Store", "food"),
    spent("Harbour Store", "fun"),
  ],
};
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select(state),
}));

let root: Root;
const latest: { lookup?: CategoryLookup } = {};
const lookup: CategoryLookup = (merchant) => latest.lookup!(merchant);
function Personal() {
  const current = usePersonalCategoryLookup();
  useEffect(() => {
    latest.lookup = current;
  });
  return null;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("only offers categories the form can still show", () => {
  const known = categoryLookup(
    [{ id: "food" }, { id: "old", archived: true }],
    [
      { pattern: "MAPLE MARKET", categoryId: "food" },
      { pattern: "OLD SHOP", categoryId: "old" },
      { pattern: "GONE SHOP", categoryId: "deleted" },
    ],
    [],
  );
  expect(known("maple market #12")).toEqual({ categoryId: "food", source: "rule" });
  expect(known("Old Shop")).toBeUndefined();
  expect(known("Gone Shop")).toBeUndefined();
});

describe("Personal", () => {
  it("uses history at once, then rules and older answers when they load", async () => {
    let respond!: (response: Response) => void;
    vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (respond = resolve)));
    act(() => root.render(<Personal />));
    expect(lookup("Maple Market")).toEqual({ categoryId: "food", source: "history" });
    expect(lookup("Harbour Store")).toBeUndefined();
    expect(lookup("Maple Gym")).toBeUndefined();
    await act(async () =>
      respond(
        Response.json({
          rules: [{ pattern: "MAPLE MARKET", categoryId: "fun" }],
          earlier: [{ pattern: "MAPLE GYM", categoryId: "fun" }],
        }),
      ),
    );
    expect(lookup("Maple Market")).toEqual({ categoryId: "fun", source: "rule" });
    expect(lookup("Maple Gym")).toEqual({ categoryId: "fun", source: "history" });
  });

  it("keeps working from history when rules can't be loaded", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    await act(async () => root.render(<Personal />));
    expect(lookup("Maple Market")?.categoryId).toBe("food");
  });
});

it("reads a group's own rules and whole ledger", () => {
  const entry = (merchant: string, categoryId: string) => ({
    merchant,
    categoryId,
    kind: "expense",
    occurredOn: "2026-12-01",
  });
  const data = {
    categories: [{ id: "home", archived: false }],
    merchantRules: [{ pattern: "CITY TRANSIT", categoryId: "home" }],
    entries: [],
    reportEntries: [entry("Corner Cafe", "home")],
  } as unknown as GroupSnapshot;
  function Group() {
    const current = useGroupCategoryLookup(data);
    useEffect(() => {
      latest.lookup = current;
    });
    return null;
  }
  act(() => root.render(<Group />));
  expect(lookup("City Transit")?.source).toBe("rule");
  expect(lookup("Corner Cafe")?.source).toBe("history");
  expect(lookup("Maple Market")).toBeUndefined();
});
