import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FilterConfig } from "./TransactionFilterEditor";
import { TransactionFilterControl } from "./TransactionFilterControl";
import { emptyFilterDraft, type FilterDraft } from "@/lib/transactions/filter-draft";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => true }));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    locale: "en-CA",
    money: (value: number) => String(value),
    monthKey: (value: string) => value,
  }),
}));
const committed = vi.fn();
function Harness() {
  const [personal, setPersonal] = useState<FilterDraft>({
    ...emptyFilterDraft,
    categories: ["housing"],
    sort: "amount:asc",
  });
  const [group, setGroup] = useState<FilterDraft>({ ...emptyFilterDraft, payer: "alex" });
  return (
    <>
      {(["personal", "group"] as const).map((ledger) => (
        <section key={ledger} data-ledger-context={ledger}>
          <TransactionFilterControl
            query="unchanged"
            onQueryChange={vi.fn()}
            applied={ledger === "personal" ? personal : group}
            onApply={(draft) => {
              committed(ledger, draft);
              (ledger === "personal" ? setPersonal : setGroup)(draft);
            }}
            config={{
              month: "2026-10",
              multipleCategories: true,
              categories: [
                { value: "housing", label: "Housing" },
                { value: "food", label: "Food" },
              ],
              payers:
                ledger === "group"
                  ? [
                      { value: "", label: "All members" },
                      { value: "alex", label: "Alex" },
                    ]
                  : undefined,
              sorts: [
                { value: "date:desc", label: "Newest" },
                { value: "amount:asc", label: "Lowest" },
              ],
              quick: [
                { value: "refund", label: "Refunds" },
                { value: "uncategorized", label: "Uncategorized" },
              ],
            }}
          />
        </section>
      ))}
    </>
  );
}
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
    { width: 44 },
  ] as unknown as DOMRectList);
  HTMLElement.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  committed.mockClear();
});
const open = (ledger = "personal") =>
  act(() =>
    container
      .querySelector<HTMLButtonElement>(
        `[data-ledger-context="${ledger}"] button[aria-haspopup="dialog"]`,
      )!
      .click(),
  );
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const apply = () =>
  act(() => dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
const escape = () =>
  act(() =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    ),
  );
/** The category row states the draft; its choices open in a list of their own. */
const categoryRow = () =>
  dialog().querySelector<HTMLButtonElement>('form [aria-label^="category:"]')!;
const pick = (label: string) => {
  act(() => categoryRow().click());
  act(() =>
    dialog()
      .querySelector<HTMLButtonElement>(`.transaction-filter-picker [title="${label}"]`)!
      .click(),
  );
  act(() => dialog().querySelector<HTMLButtonElement>('[aria-label="backToFilters"]')!.click());
};
it("discards edits on Escape, restores focus, and resets only on Apply", () => {
  open();
  expect(dialog().querySelector('[aria-label="paidBy"]')).toBeNull();
  pick("Housing");
  expect(categoryRow().textContent).toBe("allCategories");
  expect(committed).not.toHaveBeenCalled();
  escape();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(container.querySelector('[aria-haspopup="dialog"]'));
  open();
  expect(categoryRow().textContent).toBe("Housing");
  const reset = [...dialog().querySelectorAll("button")].find(
    (b) => b.textContent === "resetFilters",
  )!;
  act(() => reset.click());
  expect(committed).not.toHaveBeenCalled();
  apply();
  expect(committed).toHaveBeenLastCalledWith(
    "personal",
    expect.objectContaining({ categories: [], sort: "date:desc" }),
  );
  expect(container.querySelector('[data-ledger-context="group"]')!.textContent).toContain("Alex");
});
it("commits multiple edits once and removes applied chips immediately", () => {
  open();
  pick("Food");
  expect(categoryRow().textContent).toBe("Housing, Food");
  act(() => dialog().querySelector<HTMLInputElement>('[role="switch"]')!.click());
  expect(committed).not.toHaveBeenCalled();
  apply();
  expect(committed).toHaveBeenCalledOnce();
  expect(committed).toHaveBeenLastCalledWith(
    "personal",
    expect.objectContaining({
      categories: ["housing", "food"],
      quick: "refund",
      sort: "amount:asc",
    }),
  );
  const chips = container.querySelector('[data-ledger-context="personal"]')!;
  act(() =>
    [...chips.querySelectorAll("button")].find((b) => b.textContent?.includes("Refunds"))!.click(),
  );
  expect(committed).toHaveBeenLastCalledWith(
    "personal",
    expect.objectContaining({ quick: "", categories: ["housing", "food"] }),
  );
});
it("keeps nested Select interaction and first Escape inside the filter dialog", () => {
  open("group");
  const payer = dialog().querySelector<HTMLButtonElement>('[aria-label="paidBy"]')!;
  act(() => payer.click());
  expect(dialog().querySelector('[role="listbox"]')).not.toBeNull();
  act(() =>
    payer.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    ),
  );
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  expect(dialog().querySelector('[role="listbox"]')).toBeNull();
  expect(committed).not.toHaveBeenCalled();
  escape();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it("prevents invalid amount bounds from reaching the applied ledger", () => {
  open();
  const setText = (label: string, value: string) =>
    act(() => {
      const input = dialog().querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  setText("min", "20.50");
  setText("max", "10");
  expect(dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  expect(dialog().querySelector('[role="alert"]')).not.toBeNull();
  act(() =>
    dialog()
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(committed).not.toHaveBeenCalled();
  setText("max", "30.75");
  apply();
  expect(committed).toHaveBeenLastCalledWith(
    "personal",
    expect.objectContaining({ min: "20.50", max: "30.75" }),
  );
});

it("traps Tab and discards edits on an outside click", () => {
  open();
  pick("Housing");
  expect(categoryRow().textContent).toBe("allCategories");
  const submit = dialog().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  act(() => submit.focus());
  act(() =>
    submit.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
    ),
  );
  expect(document.activeElement).toBe(dialog().querySelector('[aria-label="close"]'));
  act(() => document.querySelector<HTMLElement>(".transaction-filter-overlay")!.click());
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(committed).not.toHaveBeenCalled();
  open();
  expect(categoryRow().textContent).toBe("Housing");
});

it("opens categories in their own list, where Escape returns to the form first", () => {
  open();
  act(() => categoryRow().click());
  const picker = () => dialog().querySelector<HTMLElement>(".transaction-filter-picker");
  expect(dialog().querySelector("form")!.hidden).toBe(true);
  expect(document.activeElement).toBe(picker()!.querySelector('input[type="search"]'));
  const search = picker()!.querySelector<HTMLInputElement>("input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "foo");
    search.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(picker()!.querySelector('[title="Food"]')).not.toBeNull();
  expect(picker()!.querySelector('[title="Housing"]')).toBeNull();
  escape();
  expect(picker()).toBeNull();
  expect(dialog().querySelector("form")!.hidden).toBe(false);
  expect(document.activeElement).toBe(categoryRow());
  escape();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(committed).not.toHaveBeenCalled();
});

it("puts the shared fields in the same desktop column in both ledgers", () => {
  for (const ledger of ["personal", "group"]) {
    open(ledger);
    const [match, list] = dialog().querySelectorAll(".grid-cols-2.items-start > div");
    expect(match.querySelector('[aria-label^="category:"]')).not.toBeNull();
    expect(match.querySelector('[aria-label="min"]')).not.toBeNull();
    expect(list.querySelector('[aria-label="searchScope"]')).not.toBeNull();
    expect(list.querySelector('[aria-label="sortLabel"]')).not.toBeNull();
    escape();
  }
});

it("chooses the type in the panel where it owns it, with a removable chip", () => {
  const configFor = (kind: FilterDraft["kind"]): FilterConfig => ({
    forKind: configFor,
    month: "2026-10",
    defaultMonth: true,
    categoryLabel: kind === "income" ? "source" : undefined,
    categories:
      kind === "income"
        ? [{ value: "salary", label: "Salary" }]
        : [{ value: "food", label: "Food" }],
    sorts: [{ value: "date:desc", label: "Newest" }],
    quick: [],
  });
  function Phone() {
    const [applied, setApplied] = useState<FilterDraft>({
      ...emptyFilterDraft,
      scope: "month",
      categories: ["food"],
    });
    return (
      <section data-ledger-context="phone">
        <TransactionFilterControl
          compact
          query=""
          onQueryChange={vi.fn()}
          applied={applied}
          onApply={(draft) => {
            committed(draft);
            setApplied(draft);
          }}
          config={configFor(applied.kind)}
        />
      </section>
    );
  }
  act(() => root.render(<Phone />));
  const type = (label: string) =>
    act(() =>
      [...dialog().querySelectorAll<HTMLButtonElement>("form button")]
        .find((button) => button.textContent === label)!
        .click(),
    );
  const chips = () => container.querySelector(".pill-row")?.textContent ?? "";
  open("phone");
  type("chipExpense");
  // Expenses share All's categories, so the choice stays; nothing applies yet.
  expect(categoryRow().textContent).toContain("Food");
  expect(committed).not.toHaveBeenCalled();
  type("chipIncome");
  expect(dialog().querySelector('form [aria-label="source: allIncomeSources"]')).not.toBeNull();
  apply();
  expect(committed.mock.calls[0][0]).toMatchObject({ kind: "income", categories: [] });
  expect(chips()).toBe("chipIncome");
  open("phone");
  type("resetFilters");
  apply();
  expect(committed.mock.calls[1][0]).toMatchObject({ kind: "all" });
  expect(chips()).toBe("");
  open("phone");
  type("chipExpense");
  apply();
  act(() => container.querySelector<HTMLButtonElement>(".pill-row button")!.click());
  expect(committed.mock.lastCall![0]).toMatchObject({ kind: "all" });
});
