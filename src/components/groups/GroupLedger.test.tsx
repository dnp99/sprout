import { act, useState, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { GroupTransactions } from "./GroupLedger";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
const capture = vi.hoisted(() => ({
  selection: [] as { id: string; version: number }[],
  push: vi.fn(),
  desktop: false,
  hidden: 0,
  setCategory: vi.fn(),
  saveGroup: vi.fn(),
}));
vi.mock("@/hooks/useTransactionFieldVisibility", () => ({
  useTransactionFieldVisibility: () => {},
}));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => capture.desktop }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      editedHighlight: true,
      locale: "en-CA",
      setGroupEntryCategory: capture.setCategory,
      saveGroup: capture.saveGroup,
    }),
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    key === "monthCount" ? `monthCount: ${values?.count}` : key,
}));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: capture.push }) }));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    money: () => "$1",
    monthKey: (value: string) => value,
    txnDate: (value: string) => value.slice(0, 10),
    txnSearchDate: (value: string) => value.slice(0, 10),
    locale: "en-CA",
  }),
}));
vi.mock("./GroupCategorizeButton", () => ({ GroupCategorizeButton: () => null }));
vi.mock("./GroupTrends", () => ({ GroupTrends: () => null }));
vi.mock("./GroupBulkActions", () => ({
  GroupBulkActions: ({
    selection,
    hiddenCount = 0,
    onSelectMatches,
  }: {
    selection: typeof capture.selection;
    hiddenCount?: number;
    onSelectMatches?: () => void;
  }) => {
    capture.selection = selection;
    capture.hidden = hiddenCount;
    return (
      <div data-selection={selection.length}>
        {onSelectMatches && <button onClick={onSelectMatches}>bulkSelectMatches</button>}
      </div>
    );
  },
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  if (root) act(() => root.unmount());
  container?.remove();
  capture.selection = [];
  capture.push.mockClear();
  capture.desktop = false;
  capture.hidden = 0;
  localStorage.clear();
  vi.unstubAllGlobals();
});
const rows = (count: number) =>
  Array.from(
    { length: count },
    (_, i) =>
      ({
        id: `row-${i}`,
        version: 0,
        kind: "expense",
        refundOf: null,
        settlement: true,
        splitMethod: "equal",
        merchant: `Market ${i}`,
        note: "",
        occurredOn: "2026-10-01",
        amountCents: -100,
        payerId: null,
        authorId: "member",
        categoryId: null,
        voidedAt: null,
        shares: [],
      }) as GroupEntry,
  );
function fixture(count: number) {
  const entries = rows(count);
  return {
    group: { id: "group", memberId: "member", role: "owner", revision: 0 },
    members: [],
    categories: [],
    entries: entries.slice(0, 50),
    reportEntries: entries,
    totalEntries: count,
    page: 0,
  } as unknown as GroupSnapshot;
}
function start(
  data: GroupSnapshot,
  filters: import("@/lib/groups/search").GroupLedgerFilters = {},
  loading = false,
) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onFiltersChange = vi.fn(),
    onEdit = vi.fn(),
    onAdd = vi.fn(),
    onRefund = vi.fn(),
    run = vi.fn().mockResolvedValue({ id: "row-0" });
  // GroupApp owns which record is open.
  const Ledger = (props: Omit<ComponentProps<typeof GroupTransactions>, "openId" | "onOpen">) => {
    const [openId, onOpen] = useState<string | null>(null);
    return <GroupTransactions {...props} openId={openId} onOpen={onOpen} />;
  };
  const render = (snapshot: GroupSnapshot, nextFilters = filters, nextMonth = "2026-10") =>
    act(() =>
      root.render(
        <Ledger
          data={snapshot}
          month={nextMonth}
          page={snapshot.page}
          setPage={vi.fn()}
          filters={nextFilters}
          onFiltersChange={onFiltersChange}
          loading={loading}
          onEdit={onEdit}
          onRefund={onRefund}
          run={run}
          onAdd={onAdd}
          refresh={vi.fn()}
          onBusyChange={vi.fn()}
        />,
      ),
    );
  render(data);
  return { render, onFiltersChange, onEdit, onAdd, onRefund, run };
}
function click(text: string) {
  // A toolbar button also holds its name as a tooltip.
  const button = [...container.querySelectorAll("button")].find(
    (b) => (b.querySelector("[data-tool-label]") ?? b).textContent === text,
  )!;
  act(() => button.click());
}
it("selects every phone record and retains reviewed versions through refreshes", () => {
  const data = fixture(60),
    { render } = start(data);
  click("select");
  act(() => {
    container
      .querySelectorAll<HTMLInputElement>('article input[type="checkbox"]')
      .forEach((input) => input.click());
  });
  expect(capture.selection).toHaveLength(60);
  render({ ...data, entries: data.entries.map((e) => ({ ...e, version: 1 })) });
  expect(capture.selection.every((e) => e.version === 0)).toBe(true);
  // Each of the 60 ticks redraws the list, which nears the default 5s on a busy machine.
}, 20_000);
it("selects complete matching results up to the cap and retains them on filter changes", () => {
  const data = fixture(210);
  const { onFiltersChange } = start(data);
  click("select");
  click("selectAll");
  expect(capture.selection).toHaveLength(200);
  expect(capture.selection.some((e) => e.id === "row-199")).toBe(true);
  const search = container.querySelector<HTMLButtonElement>('button[aria-label="filters"]')!;
  act(() => search.click());
  const scope = document.querySelector<HTMLSelectElement>('select[aria-label="searchScope"]')!;
  act(() => {
    scope.value = "range";
    scope.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() =>
    document
      .querySelector<HTMLButtonElement>('button[aria-label="Thursday, October 1, 2026"]')!
      .click(),
  );
  expect(onFiltersChange).not.toHaveBeenCalled();
  act(() => document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(onFiltersChange).toHaveBeenCalledWith(
    expect.objectContaining({
      scope: "all",
      dateFrom: "2026-10-01",
      dateTo: "2026-10-01",
    }),
  );
  expect(capture.selection).toHaveLength(200);
});

it("opens mobile record details with explicit edit access", () => {
  const data = fixture(2);
  const { onEdit } = start(data);
  const target = container.querySelector<HTMLButtonElement>(
    'button[aria-label="recordDetails: Market 0"]',
  )!;
  act(() => target.click());
  const dialog = container.querySelector('[role="dialog"]')!;
  expect(dialog).not.toBeNull();
  expect(onEdit).not.toHaveBeenCalled();
  const edit = [...dialog.querySelectorAll("button")].find(
    (button) => button.textContent === "edit",
  )!;
  act(() => edit.click());
  expect(onEdit).toHaveBeenCalledWith(data.entries[0]);
});

it.each([false, true])("opens row shares independently of details (desktop: %s)", (desktop) => {
  capture.desktop = desktop;
  const data = fixture(1);
  data.members = [
    { id: "alex", name: "Alex", status: "active", role: "owner", userId: null },
    { id: "taylor", name: "Taylor", status: "active", role: "member", userId: null },
  ];
  data.splitDefaults = { method: "equal", valid: true, participants: [] };
  data.entries[0].payerId = "alex";
  start(data);

  const trigger = container.querySelector<HTMLButtonElement>(
    'button[aria-label="splitBreakdown"]',
  )!;
  const amount = trigger.closest("article")!.querySelector("strong")!;
  expect(amount.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  act(() => trigger.click());
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(container.textContent).toContain("splitEstimated");
  expect(container.textContent).toContain("Taylor");
  expect(container.querySelector('[role="dialog"]')).toBeNull();

  act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("toggles mobile rows in selection mode instead of opening a record", () => {
  start(fixture(2));
  click("select");
  const row = container.querySelector("article")!;
  act(() => row.querySelector<HTMLButtonElement>('button[aria-label="bulkSelectRecord"]')!.click());
  expect(capture.selection).toHaveLength(1);
  expect(container.querySelector('[role="dialog"]')).toBeNull();
});

it("matches Personal's desktop table hierarchy and selects matches from the header", () => {
  capture.desktop = true;
  const { onAdd, onFiltersChange } = start(fixture(210));
  expect(container.querySelector(".cozy-transaction-rail")).toBeNull();
  expect(container.querySelector(".cozy-transaction-summary")).not.toBeNull();
  expect(container.querySelector(".cozy-transaction-head")).toBeNull();
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(container.querySelector(".desktop-transaction-pagination")).not.toBeNull();
  expect(container.querySelector(".mobile-selection-bar")).toBeNull();
  expect(container.textContent).not.toContain("bulkSelectPage");
  click("addTransaction");
  expect(onAdd).toHaveBeenCalledOnce();
  click("editMultiple");
  const header = container.querySelector('.cozy-transaction-head input[type="checkbox"]')!;
  act(() => (header as HTMLInputElement).click());
  expect(capture.selection).toHaveLength(50);
  click("bulkSelectMatches");
  expect(capture.selection).toHaveLength(200);
  expect(container.querySelector('button[data-filter-kind="refund"]')).toBeNull();
  act(() => container.querySelector<HTMLButtonElement>('button[aria-label="filters"]')!.click());
  act(() => document.querySelector<HTMLInputElement>('[role="switch"]')!.click());
  expect(onFiltersChange).not.toHaveBeenCalled();
  act(() => document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click());
  expect(onFiltersChange).toHaveBeenCalledWith(expect.objectContaining({ quick: "refund" }));
  expect(capture.selection).toHaveLength(200);
});

const openRecord = () => act(() => container.querySelector<HTMLElement>("article.txrow")!.click());
it("opens a desktop row anywhere, with its actions inside", () => {
  capture.desktop = true;
  const data = fixture(1);
  const { onRefund } = start(data);
  expect(container.querySelector('button[aria-label="rowActions"]')).toBeNull();
  openRecord();
  click("refund");
  expect(onRefund).toHaveBeenCalledWith(data.entries[0]);
});

it("ticks a desktop row instead of opening it while editing multiple, until Done", () => {
  capture.desktop = true;
  start(fixture(2));
  click("editMultiple");
  openRecord();
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(capture.selection).toHaveLength(1);
  click("done");
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  expect(container.querySelector("[data-selection]")).toBeNull();
});

const dialogButton = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find(
    (b) => b.textContent === name,
  )!;
it.each([true, false])(
  "confirms a delete before removing the record (desktop: %s)",
  async (desktop) => {
    capture.desktop = desktop;
    const { run } = start(fixture(1));
    const openMenu = () =>
      desktop
        ? openRecord()
        : act(() =>
            container.querySelector<HTMLButtonElement>('button[aria-label="rowActions"]')!.click(),
          );
    openMenu();
    click("delete");
    expect(run).not.toHaveBeenCalled();
    await act(async () => dialogButton("cancel").click());
    expect(run).not.toHaveBeenCalled();
    openMenu();
    click("delete");
    await act(async () => dialogButton("delete").click());
    expect(run).toHaveBeenCalledExactlyOnceWith({
      type: "void",
      id: "row-0",
      version: 0,
      reason: "",
    });
  },
);
it("hides delete in archived groups", () => {
  capture.desktop = true;
  const data = fixture(1);
  data.group.archivedAt = "2026-10-02T00:00:00Z";
  start(data);
  openRecord();
  expect([...container.querySelectorAll("button")].some((b) => b.textContent === "delete")).toBe(
    false,
  );
});

it("counts the selected month separately from all-date matching records", () => {
  capture.desktop = true;
  const data = fixture(60);
  data.reportEntries![0].occurredOn = "2026-09-01";
  start(data, { scope: "all" });
  expect(container.querySelector(".cozy-transaction-summary")?.textContent).toContain(
    "monthCount: 59",
  );
  expect(container.querySelector(".desktop-transaction-pagination nav")?.textContent).toContain(
    "1–50 / 60",
  );
});

it("keeps the total under the list while the summary is closed", () => {
  capture.desktop = true;
  localStorage.setItem("sprout-transaction-panels", "categories");
  start(fixture(60));
  const bar = container.querySelector(".cozy-transaction-total")!;
  expect(container.querySelector(".cozy-transaction-summary")).toBeNull();
  expect(bar.textContent).toContain("visibleTotal");
  expect(bar.querySelector("nav")?.textContent).toContain("1–50 / 60");
});

it("veils only the record viewport and prevents interacting with stale rows", () => {
  capture.desktop = true;
  start(fixture(60), {}, true);
  const veil = container.querySelector("[data-record-loading]")!;
  expect(veil.className).toContain("inset-0");
  expect(veil.className).toContain("record-loading-veil");
  expect(container.querySelector(".record-list")?.hasAttribute("inert")).toBe(true);
  expect(veil.contains(container.querySelector(".cozy-transaction-total"))).toBe(false);
  expect(veil.contains(container.querySelector(".cozy-transaction-head"))).toBe(false);
});

it("fills in one phone list instead of paging, while desktop turns pages of 50", () => {
  start(fixture(130), { scope: "all" });
  const shown = () => container.querySelectorAll("article").length;
  expect(shown()).toBe(60);
  expect(container.querySelector('nav[aria-label="pagination"]')).toBeNull();
  click("loadMore");
  click("loadMore");
  expect(shown()).toBe(130);
  act(() => root.unmount());
  container.remove();
  capture.desktop = true;
  start(fixture(130));
  expect(shown()).toBe(50);
  expect(container.querySelector('nav[aria-label="pagination"]')).not.toBeNull();
});

it("opens a desktop record beside the list and steps through the matches", () => {
  capture.desktop = true;
  const { onEdit } = start(fixture(3));
  const panel = () => container.querySelector("[data-record-panel]");
  const press = (label: string) =>
    act(() => panel()!.querySelector<HTMLElement>(`[aria-label="${label}"]`)!.click());
  const names = [
    ...container.querySelectorAll('article button[aria-label^="recordDetails: "]'),
  ].map((button) => button.getAttribute("aria-label")!.replace("recordDetails: ", ""));
  act(() => container.querySelector<HTMLElement>("article")!.click());
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(panel()!.getAttribute("aria-label")).toBe(names[0]);
  expect(container.querySelectorAll("article[data-open]")).toHaveLength(1);
  press("previous");
  expect(panel()!.getAttribute("aria-label")).toBe(names[0]);
  press("next");
  expect(panel()!.getAttribute("aria-label")).toBe(names[1]);
  press("close");
  expect(panel()).toBeNull();
  expect(onEdit).not.toHaveBeenCalled();
});

it.each([false, true])(
  "preserves selection through searches and adds new matches (desktop=%s)",
  (desktop) => {
    capture.desktop = desktop;
    const data = fixture(3);
    const { render } = start(data);
    click(desktop ? "editMultiple" : "select");
    act(() =>
      container.querySelectorAll<HTMLInputElement>('article input[type="checkbox"]')[0]!.click(),
    );
    const reviewed = [...capture.selection];
    expect(reviewed).toHaveLength(1);
    render(data, { query: "Market 1", scope: "all" });
    expect(capture.selection).toEqual(reviewed);
    expect(capture.hidden).toBe(1);
    if (!desktop) click("selectAll");
    else act(() => container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    expect(capture.selection).toHaveLength(2);
    render(data, { query: "no matches", scope: "all" });
    expect(capture.selection).toHaveLength(2);
    render(data, {});
    expect(capture.selection).toHaveLength(2);
  },
);
it("keeps rail disclosure across months while resetting reviewed bulk entries", () => {
  capture.desktop = true;
  const data = fixture(2);
  data.categories = [
    { id: "housing", name: "Housing", emoji: "", parentId: null, archived: false },
    { id: "decor", name: "Furniture & Decor", emoji: "", parentId: "housing", archived: false },
  ] as GroupSnapshot["categories"];
  localStorage.setItem("sprout-transaction-panels", "categories");
  const { render, onFiltersChange } = start(data, { category: "decor", query: "Market" });
  const branch = () =>
    container.querySelector<HTMLButtonElement>('[data-category-branch][aria-label="Housing"]')!;
  expect(branch().getAttribute("aria-expanded")).toBe("true");
  act(() => branch().click());
  render(data, { query: "Market" });
  click("editMultiple");
  const checkbox = container.querySelector<HTMLInputElement>(
    '.cozy-transaction-head input[type="checkbox"]',
  )!;
  act(() => checkbox.click());
  expect(capture.selection).toHaveLength(2);
  render(data, { query: "Market", category: "decor" }, "2026-11");
  // A different selection clears conflicting collapse; explicitly collapse again.
  act(() => branch().click());
  expect(branch().getAttribute("aria-expanded")).toBe("false");
  render(data, { query: "Market", category: "decor" }, "2026-12");
  expect(branch().getAttribute("aria-expanded")).toBe("false");
  expect(container.querySelector(".cozy-transaction-head")).toBeNull();
  act(() =>
    container.querySelector<HTMLButtonElement>('button[aria-label="allCategories"]')!.click(),
  );
  expect(onFiltersChange).toHaveBeenLastCalledWith({ query: "Market", category: undefined });
});

it("groups rows by day in date order only; a row states its date where no heading does", () => {
  const headings = () =>
    [...container.querySelectorAll(".record-day-heading")].map((h) => h.firstChild!.textContent);
  const { render } = start(fixture(60));
  expect(headings()).toEqual(["2026-10-01"]);
  expect(container.querySelector(".record-row")!.textContent).not.toContain("2026-10-01");
  render(fixture(60), { sort: "amount" });
  expect(headings()).toEqual([]);
  expect(container.querySelector(".record-row")!.textContent).toContain("2026-10-01");
  capture.desktop = true;
  render(fixture(60), {});
  expect(headings()).toEqual(["2026-10-01"]);
  expect(container.querySelector(".record-row")!.textContent).not.toContain("2026-10-01");
  render(fixture(60), { sort: "amount" });
  expect(container.querySelector(".record-row")!.textContent).toContain("2026-10-01");
});

it("collapses future rows under Upcoming until opened, and while selecting shows them", () => {
  const data = fixture(3);
  data.reportEntries![0].occurredOn = "2099-10-02";
  data.reportEntries![1].occurredOn = "2099-10-01";
  start(data, { scope: "all" });
  const records = () => container.querySelectorAll(".record-row").length;
  const toggle = () =>
    container.querySelector<HTMLButtonElement>(".record-day-heading button[aria-expanded]");
  expect(records()).toBe(1);
  expect(toggle()!.textContent).toContain("upcomingCount");
  expect(toggle()!.getAttribute("aria-expanded")).toBe("false");
  act(() => toggle()!.click());
  expect(records()).toBe(3);
  expect(container.querySelector(".record-row")!.textContent).toContain("2099-10-02");
  act(() => toggle()!.click());
  expect(records()).toBe(1);
  // Select all must never pick records that can't be seen.
  click("select");
  expect(records()).toBe(3);
  expect(toggle()).toBeNull();
});

it("keeps Upcoming open when there is nothing else to show", () => {
  const data = fixture(1);
  data.reportEntries![0].occurredOn = "2099-10-02";
  start(data, { scope: "all" });
  expect(container.querySelectorAll(".record-row")).toHaveLength(1);
});

it("opens Upcoming on desktop once it holds a selected record", () => {
  capture.desktop = true;
  const data = fixture(3);
  data.reportEntries![0].occurredOn = "2099-10-02";
  start(data, { scope: "all" });
  click("editMultiple");
  const boxes = () => container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
  expect(container.querySelectorAll(".record-row")).toHaveLength(2);
  act(() => boxes()[2].click());
  expect(capture.selection).toHaveLength(1);
  expect(container.querySelectorAll(".record-row")).toHaveLength(2);
  click("bulkSelectMatches");
  expect(capture.selection).toHaveLength(3);
  expect(container.querySelectorAll(".record-row")).toHaveLength(3);
});

const dayBox = (index = 0) =>
  container.querySelectorAll<HTMLInputElement>('.record-day-heading input[type="checkbox"]')[index];

it("selects a day from its heading, completing a partly selected one first", () => {
  capture.desktop = true;
  const data = fixture(3);
  data.reportEntries![2].occurredOn = "2026-09-30";
  start(data, { scope: "all" });
  click("editMultiple");
  const recordBoxes = () =>
    container.querySelectorAll<HTMLInputElement>('article input[type="checkbox"]');
  act(() => recordBoxes()[0].click());
  expect(dayBox().indeterminate).toBe(true);
  expect(dayBox().checked).toBe(false);
  act(() => dayBox().click());
  expect(capture.selection.map((row) => row.id).sort()).toEqual(["row-0", "row-1"]);
  expect(dayBox().checked).toBe(true);
  expect(dayBox().indeterminate).toBe(false);
  expect(dayBox(1).checked).toBe(false);
  act(() => dayBox(1).click());
  act(() => dayBox().click());
  expect(capture.selection.map((row) => row.id)).toEqual(["row-2"]);
});

it("selects a day across pages up to the limit, then only clears it", () => {
  capture.desktop = true;
  start(fixture(201), { scope: "all" });
  click("editMultiple");
  act(() => dayBox().click());
  expect(capture.selection).toHaveLength(200);
  expect(dayBox().indeterminate).toBe(true);
  act(() => dayBox().click());
  expect(dayBox().indeterminate).toBe(false);
  expect(dayBox().checked).toBe(false);
});

it("offers day selection on phones only while selecting", () => {
  start(fixture(2), { scope: "all" });
  expect(dayBox()).toBeUndefined();
  click("select");
  act(() => dayBox().click());
  expect(capture.selection).toHaveLength(2);
});

it("changes a category from a desktop row without opening the record", async () => {
  capture.desktop = true;
  capture.setCategory.mockReset().mockResolvedValue(undefined);
  capture.saveGroup.mockReset().mockResolvedValue({ id: "new" });
  const data = fixture(1);
  data.categories = [{ id: "food", name: "Food", emoji: "🥕", color: "#c98a5a", archived: false }];
  start(data);
  const open = () =>
    act(() => container.querySelector<HTMLButtonElement>('.txrow [role="combobox"]')!.click());
  const pick = (text: string) =>
    [
      ...document.querySelectorAll<HTMLButtonElement>("[data-transaction-category-picker] button"),
    ].find((button) => button.textContent!.endsWith(text))!;
  open();
  await act(async () => pick("Food").click());
  expect(capture.setCategory).toHaveBeenCalledWith("row-0", "food");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  open();
  act(() => pick("newCategory").click());
  const name = document.querySelector<HTMLInputElement>('input[aria-label="newName"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Garden");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => pick("add").click());
  expect(capture.saveGroup.mock.calls[0][0]).toMatchObject({ type: "category", name: "Garden" });
  expect(capture.setCategory).toHaveBeenLastCalledWith("row-0", "new");
});
