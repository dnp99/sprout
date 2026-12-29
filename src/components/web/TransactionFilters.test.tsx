import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { StoreApi, UseBoundStore } from "zustand";
import type { AppStore } from "@/state/types";
import { TransactionFilters } from "./TransactionFilters";
import { GroupSearch } from "@/components/groups/GroupSearch";
import type { GroupLedgerFilters } from "@/lib/groups/search";
import type { GroupSnapshot } from "@/lib/groups/dto";

const capture = vi.hoisted(() => ({
  store: undefined as unknown as UseBoundStore<StoreApi<AppStore>>,
}));
vi.mock("@/state/store", async () => {
  const { create } = await import("zustand");
  const { initialState } = await import("@/state/initial");
  capture.store = create<AppStore>((set) => ({ ...initialState(), set }) as AppStore);
  return { useStore: capture.store };
});
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("./SavedViews", () => ({ SavedViews: () => null }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => true }));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
const data = {
  members: [{ id: "alex", name: "Alex" }],
  categories: [],
} as unknown as GroupSnapshot;
const groupChange = vi.fn();
function Harness() {
  const [filters, setFilters] = useState<GroupLedgerFilters>({
    payer: "alex",
    kind: "expense",
    sort: "payer",
    direction: "desc",
  });
  return (
    <>
      <section data-test="personal">
        <TransactionFilters />
      </section>
      <section data-test="group">
        <GroupSearch
          data={data}
          month="2026-10"
          filters={filters}
          disabled={false}
          onChange={(next) => {
            groupChange(next);
            setFilters(next);
          }}
        />
      </section>
    </>
  );
}
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  groupChange.mockClear();
  vi.unstubAllGlobals();
});
/** Categories open in their own list inside the dialog; go in, toggle, come back. */
const toggleHousing = () => {
  const press = (selector: string) =>
    act(() => document.querySelector<HTMLButtonElement>(`[role="dialog"] ${selector}`)!.click());
  press('form [aria-label^="category:"]');
  press('.transaction-filter-picker [title="Housing"]');
  press('[aria-label="backToFilters"]');
};
it("synchronizes Personal category/sort and preserves Group payer and primary kind independently", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  capture.store.setState({
    categories: [
      { id: "housing", name: "Housing", emoji: "house", parentId: null },
    ] as AppStore["categories"],
    txnCategory: "housing",
    txnCategoryIds: ["housing"],
    webSortKey: "merchant",
    webSortDir: "asc",
    webTxnType: "income",
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
  const open = (ledger: string) =>
    act(() =>
      container
        .querySelector<HTMLButtonElement>(`[data-test="${ledger}"] [aria-haspopup="dialog"]`)!
        .click(),
    );
  const dialog = () => document.querySelector('[role="dialog"]')!;
  open("personal");
  expect(dialog().querySelector('form [aria-label="category: Housing"]')).not.toBeNull();
  expect(dialog().querySelector<HTMLSelectElement>('select[aria-label="sortLabel"]')!.value).toBe(
    "merchant:asc",
  );
  expect(dialog().querySelector('select[aria-label="paidBy"]')).toBeNull();
  toggleHousing();
  act(() => dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(capture.store.getState()).toMatchObject({
    txnCategory: "all",
    txnCategoryIds: [],
    webSortKey: "merchant",
    webSortDir: "asc",
    webTxnType: "income",
  });
  expect(groupChange).not.toHaveBeenCalled();
  open("group");
  expect(dialog().querySelector<HTMLSelectElement>('select[aria-label="paidBy"]')!.value).toBe(
    "alex",
  );
  expect(dialog().querySelector<HTMLSelectElement>('select[aria-label="sortLabel"]')!.value).toBe(
    "payer:desc",
  );
  act(() => dialog().querySelector<HTMLInputElement>('[role="switch"]')!.click());
  act(() => dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(groupChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      payer: "alex",
      kind: "expense",
      quick: "refund",
      sort: "payer",
      direction: "desc",
    }),
  );
  expect(capture.store.getState()).toMatchObject({
    txnQuickType: "all",
    webTxnType: "income",
    webSortKey: "merchant",
  });
});

it("saves a phone draft without applying it, recalls it, and drops the name after edits", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  capture.store.setState({
    categories: [
      { id: "housing", name: "Housing", emoji: "house", parentId: null },
    ] as AppStore["categories"],
    txnCategory: "all",
    txnQuery: "market",
    txnCategoryIds: [],
    txnQuickType: "all",
    txnAmountMin: "",
    txnAmountMax: "",
    mobileTxnScope: "all",
    mobileTxnAllDates: false,
    webDateFrom: "",
    webDateTo: "",
  });
  const saved = {
    id: "view-1",
    name: "Market visits",
    filters: { query: "market", categoryIds: ["housing"], dateScope: "month" },
  };
  let views: (typeof saved)[] = [];
  const fetchViews = vi.fn(async (_url: string, options?: RequestInit) => {
    if (options?.method === "POST") {
      views = [saved];
      return { ok: true, json: async () => ({ view: saved }) };
    }
    return { ok: true, json: async () => ({ views }) };
  });
  vi.stubGlobal("fetch", fetchViews);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<TransactionFilters mobile />));

  const findButton = (parent: ParentNode, label: string) =>
    [...parent.querySelectorAll("button")].find((item) => item.textContent === label)!;
  const dialog = () => document.querySelector('[role="dialog"]')!;
  const open = async () => {
    await act(async () =>
      container.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!.click(),
    );
  };
  const type = (input: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  expect(findButton(container, "saved")).toBeUndefined();
  await open();
  expect(dialog().querySelector("h3")?.textContent).toBe("savedViews");
  toggleHousing();
  act(() =>
    type(
      dialog().querySelector<HTMLInputElement>('[aria-label="saveViewPlaceholder"]')!,
      "Market visits",
    ),
  );
  await act(async () => findButton(dialog(), "saveView").click());
  expect(JSON.parse(fetchViews.mock.calls[1][1]!.body as string)).toMatchObject({
    name: "Market visits",
    filters: { categoryIds: ["housing"], query: "market", dateScope: "month" },
  });
  expect(capture.store.getState().txnCategoryIds).toEqual([]);

  act(() => findButton(dialog(), "Market visits").click());
  expect(dialog()).toBeNull();
  expect(capture.store.getState().txnCategoryIds).toEqual(["housing"]);
  expect(findButton(container, "Market visits")).toBeDefined();
  act(() => type(container.querySelector<HTMLInputElement>('input[type="search"]')!, "groceries"));
  expect(findButton(container, "Market visits")).toBeUndefined();
  expect(container.querySelector("[data-pill]")?.textContent).toContain("Housing");

  await open();
  act(() => findButton(dialog(), "Market visits").click());
  act(() => findButton(container, "Market visits").click());
  expect(capture.store.getState()).toMatchObject({
    txnQuery: "",
    txnCategoryIds: [],
    txnCategory: "all",
    mobileTxnScope: "all",
    mobileTxnAllDates: false,
  });
});

it("filters by where records came from, only for someone with a bank", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const account = { mask: null, type: "depository", subtype: null, balanceCents: null };
  const bank = {
    id: "maple",
    institutionName: "Maple Bank",
    accounts: [{ ...account, id: "a1", name: "Everyday" }],
  };
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  act(() => root.render(<TransactionFilters />));
  const open = () =>
    act(() => container.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!.click());
  const field = () =>
    document.querySelector<HTMLSelectElement>('[role="dialog"] select[aria-label="origin"]');
  open();
  expect(field()).toBeNull();
  const known = (connections: object[]) => {
    const { user } = capture.store.getState();
    const bankSync = { userId: user?.id, status: { enabled: true, connections } };
    act(() => capture.store.setState({ bankSync } as never));
  };
  known([bank]);
  expect([...field()!.options].map(({ value, text }) => [value, text])).toEqual([
    ["all", "originAll"],
    ["bank", "originBank"],
    ["manual", "originManual"],
    ["bank:maple", "Maple Bank"],
    ["account:a1", "Everyday"],
  ]);
  act(() => {
    const select = field()!;
    select.value = "bank:maple";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(capture.store.getState().txnOrigin).toBe("all");
  act(() => document.querySelector<HTMLButtonElement>('[role="dialog"] [type="submit"]')!.click());
  expect(capture.store.getState().txnOrigin).toBe("bank:maple");
  expect(container.textContent).toContain("origin: Maple Bank");
  // Disconnected since: the filter stays visible, so it can be cleared.
  known([]);
  expect(container.textContent).toContain("origin: originGone");
});
