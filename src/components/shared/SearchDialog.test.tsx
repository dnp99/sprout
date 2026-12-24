import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { PhoneLedgerActionsSlot } from "./PhoneLedgerActions";
import { SearchDialog } from "./SearchDialog";
import { SearchDateScope } from "./SearchDateScope";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ locale: "en-CA", monthKey: (value: string) => value }),
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
it("keeps search inline and opens date filters in a separate dialog", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const change = vi.fn();
  act(() =>
    root.render(
      <SearchDialog query="" onQueryChange={vi.fn()}>
        <SearchDateScope month="2026-02" onChange={change} />
      </SearchDialog>,
    ),
  );
  expect(container.querySelector('input[type="search"]')).not.toBeNull();
  expect(container.querySelector("select")).toBeNull();
  act(() => container.querySelector("button")!.click());
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  const select = document.querySelector("select")!;
  expect(select.value).toBe("all");
  act(() => {
    select.value = "selected";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(change).toHaveBeenCalledWith("", "", "month");
  expect(document.querySelector('input[type="month"]')).toBeNull();
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="close"]')!.click());
  expect(container.querySelector("select")).toBeNull();
  expect(container.querySelector('input[type="search"]')).not.toBeNull();
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});

it("focuses the live field with the desktop shortcut while keeping results visible", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const change = vi.fn();
  act(() =>
    root.render(
      <>
        <SearchDialog query="market" shortcut onQueryChange={change}>
          <span>Advanced filters</span>
        </SearchDialog>
        <div role="status">3 matching records</div>
      </>,
    ),
  );
  act(() =>
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }),
    ),
  );
  expect(document.activeElement).toBe(container.querySelector('input[type="search"]'));
  expect(container.querySelector('[role="status"]')?.textContent).toBe("3 matching records");
  expect(container.textContent).not.toContain("Advanced filters");
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  act(() =>
    container.querySelector<HTMLButtonElement>('button[aria-label="clearSearch"]')!.click(),
  );
  expect(change).toHaveBeenCalledWith("");
});

it("lets Group filters follow the header month without generating date bounds", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const change = vi.fn();
  act(() => root.render(<SearchDateScope month="2026-07" monthScope="month" onChange={change} />));
  const select = container.querySelector("select")!;
  expect(select.value).toBe("selected");
  expect(container.querySelector("input")).toBeNull();
  expect(change).not.toHaveBeenCalled();
  const pick = (value: string) =>
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  pick("range");
  expect(change).not.toHaveBeenCalled();
  const click = (label: string) =>
    act(() => container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click());
  click("Tuesday, July 7, 2026");
  expect(change).toHaveBeenLastCalledWith("2026-07-07", "2026-07-07");
  expect(container.textContent).toContain("pickEndDate");
  click("Friday, July 3, 2026");
  expect(change).toHaveBeenLastCalledWith("2026-07-03", "2026-07-07");
  click("Next month");
  expect(container.textContent).toContain("2026-08");
  const august = container.querySelector<HTMLButtonElement>('button[data-date="2026-08-01"]')!;
  act(() => {
    august.focus();
    august.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  });
  expect(document.activeElement?.getAttribute("data-date")).toBe("2026-07-31");
  pick("selected");
  expect(change).toHaveBeenLastCalledWith("", "", "month");
  expect(container.querySelector("input")).toBeNull();
});

it("keeps an applied filter visible and removable while the panel is closed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const clear = vi.fn();
  act(() =>
    root.render(
      <SearchDialog
        query=""
        onQueryChange={vi.fn()}
        activeFilters={[{ id: "payer", label: "Paid by: Alex", onClear: clear }]}
      >
        <span>Member selector</span>
      </SearchDialog>,
    ),
  );
  expect(container.textContent).toContain("Paid by: Alex");
  expect(container.textContent).not.toContain("Member selector");
  expect(container.querySelector('button[aria-label="activeFilters"]')?.textContent).toContain("1");
  act(() =>
    container.querySelector<HTMLButtonElement>('button[aria-label="removeFilter"]')!.click(),
  );
  expect(clear).toHaveBeenCalledOnce();
});

it("folds phone search into an icon, and never hides a live query", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const change = vi.fn();
  const render = (query: string) =>
    act(() =>
      root.render(
        <SearchDialog query={query} onQueryChange={change} compact>
          <span>Advanced filters</span>
        </SearchDialog>,
      ),
    );
  const field = () => container.querySelector<HTMLInputElement>('input[type="search"]');
  const toggle = () =>
    container.querySelector<HTMLButtonElement>('button[aria-label="searchPlaceholder"]')!;
  render("");
  expect(field()).toBeNull();
  act(() => toggle().click());
  expect(document.activeElement).toBe(field());
  expect(toggle().getAttribute("aria-expanded")).toBe("true");
  act(() => toggle().click());
  expect(field()).toBeNull();
  expect(change).not.toHaveBeenCalled();
  // A query restored from elsewhere (for example a saved view) shows its field.
  render("market");
  expect(field()!.value).toBe("market");
  act(() => toggle().click());
  expect(change).toHaveBeenCalledExactlyOnceWith("");
  render("");
  expect(field()).toBeNull();
});

it("puts phone search and filters in the header's month row, opening search below", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <>
        <header>
          <PhoneLedgerActionsSlot />
        </header>
        <SearchDialog query="" onQueryChange={vi.fn()} compact>
          <span>Advanced filters</span>
        </SearchDialog>
      </>,
    ),
  );
  const area = container.querySelector(".ledger-inline-search")!;
  const icons = container.querySelectorAll<HTMLButtonElement>("header button");
  expect([...icons].map((icon) => icon.getAttribute("aria-label"))).toEqual([
    "searchPlaceholder",
    "filters",
  ]);
  // The stylesheet collapses this area only while it is truly empty.
  expect(area.childNodes).toHaveLength(0);
  act(() => icons[0].click());
  expect(area.querySelector('input[type="search"]')).toBe(document.activeElement);
});
