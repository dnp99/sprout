import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HeaderActionsSlot, PhoneHeaderActions } from "@/components/shared/HeaderActions";
import { downloadTextFile } from "@/lib/download";
import type { SpendingRecord } from "@/lib/overview-insights";
import type { Category } from "@/lib/types";
import messages from "@/messages/en-CA.json";
import { TrendsPage } from "./TrendsPage";

vi.mock("@/lib/download", () => ({ downloadTextFile: vi.fn() }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: { locale: string }) => unknown) => select({ locale: "en-CA" }),
}));

const row = (id: string, day: string, amountCents: number, extra = {}) =>
  ({
    id,
    merchant: "Maple Market",
    emoji: "🛒",
    categoryId: "food",
    categoryName: "Groceries",
    amountCents,
    isIncome: false,
    occurredAt: `${day}T12:00:00Z`,
    ...extra,
  }) as SpendingRecord;
const transactions = [
  row("buy", "2026-10-02", -25000),
  row("credit", "2026-10-03", 5000, { merchant: "Store credit", kind: "reimbursement" }),
  row("pay", "2026-10-04", 80000, { isIncome: true, merchant: "Work", incomeSourceName: "Salary" }),
  row("old", "2026-09-03", -30000, { merchant: "September market" }),
];

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-19T15:00:00Z") });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const onScopeChange = vi.fn();
const onSideChange = vi.fn();
function render(props: Partial<ComponentProps<typeof TrendsPage>> = {}) {
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages} timeZone="UTC">
        <TrendsPage
          transactions={transactions}
          categories={[]}
          recurring={[]}
          period="month"
          month="2026-10"
          side="spending"
          onScopeChange={onScopeChange}
          onSideChange={onSideChange}
          {...props}
        />
      </NextIntlClientProvider>,
    ),
  );
}
const button = (text: string) =>
  [...host.querySelectorAll("button")].find((node) =>
    `${node.getAttribute("aria-label") ?? ""} ${node.textContent}`.includes(text),
  )!;
const click = (text: string) => act(() => button(text).click());
const dialog = () => host.ownerDocument.querySelector('[role="dialog"]');

it("leads with the total and its change, in words", () => {
  render();
  expect(host.textContent).toContain("Spent · October 2026");
  expect(button("Spent · October").textContent).toContain("$200");
  expect(host.querySelector("[data-trends-delta]")!.textContent).toBe(
    "$100 less than in September 2026",
  );
  expect(host.querySelector("[data-trends-figures]")!.textContent).toBe(
    "Income$800Net+$600Saved75%",
  );
});

it("offers to add income instead of showing a loss when none is recorded", () => {
  const onAddIncome = vi.fn();
  render({ month: "2026-09", onAddIncome });
  const figures = host.querySelector("[data-trends-figures]")!;
  expect(figures.textContent).toBe("No income recordedAdd income");
  expect(figures.querySelector(".text-danger")).toBeNull();
  click("Add income");
  expect(onAddIncome).toHaveBeenCalledOnce();
  // Groups keep their own figures.
  render({ month: "2026-09", groupFigures: [{ label: "Your share", value: "$150" }] });
  expect(figures.textContent).toBe("Income$0Your share$150");
});

it("says once that a period has nothing in it", () => {
  render({ month: "2026-03", onAddIncome: vi.fn() });
  expect(host.querySelector("[data-trends-delta]")!.textContent).toBe(
    "No spending in this period.",
  );
  expect(host.querySelectorAll("section")).toHaveLength(1);
  expect(host.querySelector("[data-trends-figures]")).toBeNull();
  render({ month: "2026-03", side: "income" });
  expect(host.querySelector("[data-trends-delta]")!.textContent).toBe("No income in this period.");
});

it("opens the records behind a category and behind the net figure", () => {
  render();
  click("Groceries");
  expect(dialog()!.textContent).toContain("Store credit");
  expect(dialog()!.textContent).toContain("$200");
  expect(dialog()!.textContent).not.toContain("September market");
  expect(dialog()!.querySelectorAll("ul > li")).toHaveLength(2);
  act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  render();
  click("Net");
  expect(dialog()!.textContent).toContain("+$600");
});

it("opens a parent to its subcategories, and each to its own records", () => {
  const category = (id: string, name: string, parentId: string | null = null) =>
    ({ id, name, parentId, emoji: "🛒", color: "" }) as Category;
  render({
    categories: [category("food", "Groceries"), category("snacks", "Groceries / Snacks", "food")],
    transactions: [
      ...transactions,
      row("chips", "2026-10-06", -1500, { categoryId: "snacks", merchant: "Corner Pantry" }),
    ],
  });
  expect(host.textContent).not.toContain("Snacks");
  click("Subcategories of Groceries");
  expect(button("Groceries (general)").textContent).toContain("$200");
  // A group's own label repeats the parent; the list doesn't.
  expect(host.textContent).not.toContain("Groceries / Snacks");
  click("Snacks");
  expect(dialog()!.querySelectorAll("ul > li")).toHaveLength(1);
  expect(dialog()!.textContent).toContain("Corner Pantry");
});

it("puts a category's last six months above its transactions, and nowhere else", () => {
  const history = () => dialog()!.querySelector("[data-category-history]");
  render();
  click("Groceries");
  expect(history()!.textContent).toContain("$100 less than in September");
  expect(history()!.textContent).toContain("Average $250 a month");
  expect(history()!.querySelectorAll("li")).toHaveLength(6);
  render({ period: "ytd" });
  expect(history()!.textContent).toContain("October 2026 · $100 less");
  act(() => root.unmount());
  root = createRoot(host);
  render();
  click("Spent ·");
  expect(history()).toBeNull();
});

it("lists frequent spots for the period, one per place, and leaves them off income", () => {
  const visits = [
    row("a", "2026-10-05", -1000, { merchant: "Harbour Cafe" }),
    row("d", "2026-10-07", -1200, { merchant: "Harbour Cafe" }),
    row("b", "2026-10-09", -1400, { merchant: "HarbourCafe #4" }),
    row("c", "2026-09-09", -900, { merchant: "Harbour Cafe" }),
  ];
  render({ transactions: [...transactions, ...visits] });
  const card = host.querySelector('[aria-label="Frequent spots"]')!;
  expect([...card.querySelectorAll("li")].map((node) => node.textContent)).toEqual([
    expect.stringContaining("HarbourCafe #4$363 visits · about $12 each · last on Oct 9"),
  ]);
  // Only the visit count stands out from the muted line.
  expect([...card.querySelectorAll("li .text-ink")].map((node) => node.textContent)).toEqual([
    "3 visits",
  ]);
  act(() => card.querySelector("button")!.click());
  expect(dialog()!.querySelectorAll("li")).toHaveLength(3);
  act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(card.textContent).toContain("October 2026 · 3+ visits");
  // The same places need more visits before a longer period calls them frequent.
  render({ transactions: [...transactions, ...visits], period: "12m" });
  expect(card.textContent).toContain("6+ visits");
  expect(card.textContent).toContain("on 6 or more different days");
  render({ transactions: [...transactions, ...visits] });
  // The Places list joins the same spellings.
  click("Places");
  expect(button("HarbourCafe #4").textContent).toContain("3 transactions");
  render({ side: "income" });
  expect(host.querySelector('[aria-label="Frequent spots"]')).toBeNull();
});

it("reads both months at a chosen day from one keyboard stop", () => {
  render();
  const slider = host.querySelector<HTMLElement>('[role="slider"]')!;
  expect(slider.getAttribute("aria-valuetext")).toBe("Oct 31: $200, compared with $300");
  const press = (key: string) =>
    act(() => slider.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
  press("Home");
  press("ArrowRight");
  expect(slider.getAttribute("aria-valuetext")).toBe("Oct 2: $250, compared with $0");
  expect(host.querySelector("[data-chart-readout]")!.textContent).toContain("Oct 2");
  // The same day beside the line, until the chart is left.
  const details = () => host.querySelector('[role="tooltip"]')?.textContent;
  expect(details()).toBe("Oct 2Oct$250Sep$0");
  // And on the axis under it, in place of the usual date it would run into.
  const axisDay = () => host.querySelector("[data-axis-day]");
  expect(axisDay()!.textContent).toBe("Oct 2");
  expect(axisDay()!.parentElement!.firstElementChild!.className).toContain("invisible");
  press("Escape");
  expect(details()).toBeUndefined();
  expect(axisDay()).toBeNull();
});

it("describes a month without leaving the page, and steps a range by its own length", () => {
  render({ period: "6m" });
  expect(host.querySelector('[role="slider"]')).toBeNull();
  click("September 2026, $300");
  expect(onScopeChange).not.toHaveBeenCalled();
  click("Previous period");
  expect(onScopeChange).toHaveBeenLastCalledWith({ period: "6m", month: "2026-04" });
});

it("sets income against spending over several months", () => {
  render({ period: "6m", side: "both" });
  expect(button("Net · ").textContent).toContain("+$300");
  expect(host.querySelector("[data-trends-figures]")!.textContent).toBe(
    "Income$800Spending$500Saved38%",
  );
  expect(button("October 2026: income $800, spending $200, net +$600")).toBeDefined();
  click("Income$800");
  expect(dialog()!.textContent).toContain("Work");
});

it("shows what income became, above the monthly bars for a range and the daily line for a month", () => {
  const chart = () => host.querySelector("[data-money-flow]");
  render({ period: "6m", side: "both" });
  const bars = host.querySelector('[aria-label="Income and spending by month"]')!;
  expect(chart()!.compareDocumentPosition(bars) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  render({ period: "month", side: "both" });
  expect(host.textContent).not.toContain("Month by month");
  const line = host.querySelector('[role="slider"]')!;
  expect(chart()!.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(line.getAttribute("aria-valuetext")).toBe("Oct 31: $200, compared with $300");
  expect(button("View “Spending by day” full screen")).toBeTruthy();
  expect(chart()!.textContent).toContain("Left over$600 · 75%");
  const category = [...chart()!.querySelectorAll("button")].find((node) =>
    node.textContent!.includes("Groceries"),
  )!;
  expect(category.textContent).toContain("$200 · 25%");
  act(() => category.click());
  expect(dialog()!.textContent).toContain("Store credit");
});

it("opens a category in the money flow to its subcategories", () => {
  const category = (id: string, name: string, parentId: string | null = null) =>
    ({ id, name, parentId, emoji: "🛒", color: "" }) as Category;
  render({
    side: "both",
    categories: [category("food", "Groceries"), category("snacks", "Groceries / Snacks", "food")],
    transactions: [
      ...transactions,
      row("chips", "2026-10-06", -4000, { categoryId: "snacks", merchant: "Corner Pantry" }),
    ],
  });
  const chart = host.querySelector("[data-money-flow]")!;
  // Without the unseen copy that sizes the label column.
  const shown = () => {
    const copy = chart.cloneNode(true) as Element;
    copy.querySelectorAll(".invisible").forEach((node) => node.remove());
    return copy.textContent;
  };
  const find = (text: string) =>
    [...chart.querySelectorAll("button")].find((node) =>
      `${node.getAttribute("aria-label") ?? ""} ${node.textContent}`.includes(text),
    )!;
  expect(shown()).not.toContain("Snacks");
  // The whole label is one button that opens up, not a second way to the records.
  act(() => find("Groceries$240").click());
  expect(dialog()).toBeNull();
  expect(find("Groceries$240").getAttribute("aria-expanded")).toBe("true");
  expect(shown()).toContain("Groceries$240 · 30%");
  expect(shown()).toContain("Groceries (general)$200 · 25%");
  expect(shown()).not.toContain("Groceries / Snacks");
  act(() => find("Snacks$40 · 5%").click());
  expect(dialog()!.textContent).toContain("Corner Pantry");
  expect(dialog()!.textContent).not.toContain("Store credit");
  act(() => find("Groceries$240").click());
  expect(shown()).not.toContain("Snacks");
});

it("draws spending as a pie whose colours match the list, and only spending", () => {
  const pie = () => host.querySelector("[data-spending-pie]");
  render();
  // One category alone is a full circle, which says nothing.
  expect(pie()).toBeNull();
  const more = [
    ...transactions,
    row("trip", "2026-10-07", -5000, { categoryId: "travel", categoryName: "Travel" }),
  ];
  render({ transactions: more });
  expect(pie()!.textContent).toBe("$250Total");
  const slices = [...pie()!.querySelectorAll("circle")].map((slice) => slice.style.stroke);
  const dots = [...host.querySelectorAll<HTMLElement>("[data-slice-ink]")].map(
    (dot) => dot.style.background,
  );
  expect(slices).toHaveLength(2);
  expect(dots).toEqual(slices);
  act(() =>
    pie()!
      .querySelectorAll("circle")[1]
      .dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(dialog()!.textContent).toContain("Travel");
  render({ transactions: more, side: "income" });
  expect(pie()).toBeNull();
});

it("opens each chart in full screen, with its amounts and its records on top", () => {
  const dialogs = () => host.querySelectorAll('[role="dialog"]');
  const escape = () =>
    act(() =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
  render({ period: "6m", side: "both" });
  click("View “Month by month” full screen");
  expect(dialog()!.querySelector("tfoot")!.textContent).toBe("Total$800$500+$300");
  expect(dialog()!.querySelectorAll("tbody tr")).toHaveLength(6);
  escape();
  click("View “Where income went” full screen");
  const category = [...dialog()!.querySelectorAll("button")].find((node) =>
    node.textContent!.includes("Groceries"),
  )!;
  act(() => category.click());
  expect(dialogs()).toHaveLength(2);
  expect(dialogs()[1].textContent).toContain("September market");
  escape();
  // Closing the records returns to the chart, not to the page.
  expect(dialogs()).toHaveLength(1);
  expect(dialog()!.querySelector("[data-money-flow]")).not.toBeNull();
  escape();
  expect(dialogs()).toHaveLength(0);
  render({ period: "6m", side: "spending" });
  click("View “Spent · May–Oct 2026” full screen");
  expect(dialog()!.querySelector("tfoot")!.textContent).toBe("Total$500");
});

it("gives the ring twice the slices and the whole list in full screen", () => {
  const many = Array.from({ length: 14 }, (_, index) =>
    row(`c${index}`, "2026-10-06", -1000 * (20 - index), {
      categoryId: `c${index}`,
      categoryName: `Category ${index}`,
    }),
  );
  render({ transactions: many });
  expect(host.querySelectorAll("[data-spending-pie] circle")).toHaveLength(7);
  click("View “Where it went” full screen");
  expect(dialog()!.querySelectorAll("[data-spending-pie] circle")).toHaveLength(13);
  expect(dialog()!.querySelectorAll("[data-slice-ink]")).toHaveLength(14);
});

it("splits monthly spending into the ring's colours, with the usual month across it", () => {
  const more = [
    ...transactions,
    row("trip", "2026-10-07", -5000, { categoryId: "travel", categoryName: "Travel" }),
  ];
  render({ period: "6m", transactions: more });
  const inks = [...host.querySelectorAll<HTMLElement>("[data-month-layers]")]
    .at(-1)!
    .querySelectorAll("span");
  const slices = [...host.querySelectorAll("[data-spending-pie] circle")] as SVGElement[];
  expect([...inks].map((layer) => layer.style.background)).toEqual(
    slices.map((slice) => slice.style.stroke),
  );
  const october = button("October 2026,");
  act(() => october.focus());
  expect(host.querySelector('[role="tooltip"]')!.textContent).toContain("October 2026$250");
  expect(host.querySelector('[role="tooltip"]')!.textContent).toContain("Travel$50");
  const faded = [...host.querySelectorAll("[data-month-mark].opacity-30")];
  expect(faded).toHaveLength(5);
  expect(october.querySelector(".opacity-30")).toBeNull();
  act(() => october.blur());
  expect(host.querySelector('[role="tooltip"], .opacity-30')).toBeNull();
  // September and October only: nothing was recorded before them.
  expect(host.textContent).toContain("Average $275 a month");
  render({ period: "6m", transactions: more, side: "income" });
  expect(host.querySelector("[data-month-layers],[data-month-average]")).toBeNull();
});

it("offers Both first, and shows spending when there is no income to compare", () => {
  const sides = () =>
    ["Both", "Spending", "Income"].filter((name) =>
      [...host.querySelectorAll('[aria-label="Show"] *')].some((node) => node.textContent === name),
    );
  render({ side: "both" });
  expect(sides()).toContain("Both");
  expect(host.querySelector('[aria-label="Show"]')!.textContent).toMatch(/^Both/);
  render({ side: "both", month: "2026-09" });
  expect(sides()).not.toContain("Both");
  expect(host.textContent).toContain("Spent · September 2026");
  expect(host.textContent).toContain("No income recorded");
});

it("leaves the chart out when there is nothing to draw", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  for (const period of ["month", "6m"] as const) {
    render({ transactions: [], period });
    expect(host.querySelector(".soft-chart")).toBeNull();
    expect(host.textContent).toContain("No spending in this period.");
  }
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});

it("switches period straight away, keeping the month", () => {
  render();
  click("12 mo");
  expect(onScopeChange).toHaveBeenCalledWith({ period: "12m", month: "2026-10" });
  expect(dialog()).toBeNull();
});

it("shows where income came from, without the spending-only list", () => {
  render({ side: "income" });
  expect(host.textContent).toContain("Where it came from");
  expect(button("Salary").textContent).toContain("$800");
  expect([...host.querySelectorAll("button")].map((node) => node.textContent)).not.toContain(
    "Fixed / Flexible",
  );
});

it("stages filters until Apply, and Cancel leaves the report alone", () => {
  render({
    payers: [
      { id: "alex", name: "Alex" },
      { id: "taylor", name: "Taylor" },
    ],
    groupFigures: [{ label: "Your share", value: "$100" }],
    transactions: transactions.map((item) => ({ ...item, payerId: "alex" })),
  });
  expect(host.querySelector("[data-trends-figures]")!.textContent).toContain("Your share$100");
  const choose = () => {
    click("Filter and export");
    const select = [...dialog()!.querySelectorAll("select")].at(-1)!;
    act(() => {
      select.value = "taylor";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  choose();
  click("Cancel");
  expect(button("Spent · October").textContent).toContain("$200");
  choose();
  click("Apply");
  expect(button("Spent · October").textContent).toContain("$0");
  // Share figures cover every payer, so they step aside for a narrowed report.
  expect(host.querySelector("[data-trends-figures]")).toBeNull();
  expect(button("1 active filter")).toBeDefined();
});

it("exports the six months up to the month on screen", () => {
  render();
  click("Export CSV");
  const [name, csv] = vi.mocked(downloadTextFile).mock.calls[0];
  expect(name).toContain("2026-05-to-2026-10");
  expect(csv.split("\n")).toHaveLength(7);
  expect(csv).toContain("October 2026,800.00,200.00,600.00");
});

it("puts one month control beside the title on desktop, and above the report on phones", () => {
  const wide = vi.fn();
  vi.stubGlobal("matchMedia", () => ({
    matches: wide(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const page = (
    <TrendsPage
      transactions={transactions}
      categories={[]}
      recurring={[]}
      period="month"
      month="2026-10"
      side="spending"
      onScopeChange={onScopeChange}
      onSideChange={onSideChange}
    />
  );
  // Personal keeps both layouts mounted and hides one with CSS.
  const show = (desktop: boolean) => {
    wide.mockReturnValue(desktop);
    act(() =>
      root.render(
        <NextIntlClientProvider
          key={`${desktop}`}
          locale="en-CA"
          messages={messages}
          timeZone="UTC"
        >
          <div data-phone>
            <PhoneHeaderActions>{page}</PhoneHeaderActions>
          </div>
          <header>
            <HeaderActionsSlot />
          </header>
          {page}
        </NextIntlClientProvider>,
      ),
    );
  };
  const months = (within: string) => host.querySelectorAll(`${within} .month-selector`);
  show(true);
  expect(months("header")).toHaveLength(1);
  expect(months("[data-phone] .trends-toolbar")).toHaveLength(1);
  // It still drives the report from up there.
  act(() => host.querySelector<HTMLElement>('header [aria-label="Previous month"]')!.click());
  expect(onScopeChange).toHaveBeenCalledWith({ period: "month", month: "2026-09" });
  show(false);
  expect(months("header")).toHaveLength(0);
});

/** What a finger sends: its own pointer, then the click the browser makes of it. */
const touch = (target: Element) =>
  act(() => {
    const down = new MouseEvent("pointerdown", { bubbles: true });
    Object.defineProperty(down, "pointerType", { value: "touch" });
    target.dispatchEvent(down);
    if (target instanceof HTMLElement) target.focus();
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

it("describes a month on the first tap and closes it on the second", () => {
  render({ period: "6m", side: "both" });
  const tooltip = () => host.querySelector('[role="tooltip"]')?.textContent;
  touch(button("September 2026:"));
  expect(tooltip()).toContain("September 2026");
  touch(button("October 2026:"));
  expect(tooltip()).toContain("October 2026");
  touch(button("October 2026:"));
  expect(tooltip()).toBeUndefined();
  touch(button("September 2026:"));
  touch(host.querySelector("h2")!);
  expect(tooltip()).toBeUndefined();
  expect(onScopeChange).not.toHaveBeenCalled();
});

it("leaves a month with no money alone, by mouse, tap or keyboard", () => {
  for (const side of ["both", "spending"] as const) {
    render({ period: "6m", side });
    const tooltip = () => host.querySelector('[role="tooltip"]');
    const empty = button("July 2026");
    act(() => {
      const over = new MouseEvent("pointerover", { bubbles: true });
      Object.defineProperty(over, "pointerType", { value: "mouse" });
      empty.dispatchEvent(over);
    });
    act(() => empty.focus());
    expect(tooltip()).toBeNull();
    touch(button("September 2026"));
    expect(tooltip()).not.toBeNull();
    touch(empty);
    expect(tooltip()).toBeNull();
    expect(host.querySelector("[data-month-mark].opacity-30")).toBeNull();
  }
});

it("closes one chart's details when another is tapped", () => {
  render({
    period: "6m",
    transactions: [
      ...transactions,
      row("trip", "2026-10-07", -5000, { categoryId: "travel", categoryName: "Travel" }),
    ],
  });
  // Without focus, as on an iPhone, only the tap itself can close it.
  const bar = button("October 2026,");
  bar.focus = () => {};
  touch(bar);
  expect(host.querySelector('[role="tooltip"]')).not.toBeNull();
  touch(host.querySelector("[data-spending-pie] circle")!);
  expect(host.querySelector('[role="tooltip"]')).toBeNull();
});

it("marks a slice's row and a row's slice, but nothing for everything else", () => {
  const many = Array.from({ length: 9 }, (_, index) =>
    row(`c${index}`, "2026-10-06", -1000 * (20 - index), {
      categoryId: `c${index}`,
      categoryName: `Category ${index}`,
    }),
  );
  render({ transactions: many });
  click("View all (9)");
  const pie = host.querySelector("[data-spending-pie]")!;
  const slices = pie.querySelectorAll("circle");
  const rows = host.querySelectorAll(".trends-row-filled");
  const marked = () => [...rows].flatMap((item, at) => (item.matches("[data-picked]") ? at : []));
  const mouse = (type: string, target: Element) =>
    act(() => {
      const event = new MouseEvent(type, { bubbles: true });
      Object.defineProperty(event, "pointerType", { value: "mouse" });
      target.dispatchEvent(event);
    });
  mouse("pointerover", slices[1]);
  expect(marked()).toEqual([1]);
  mouse("pointerout", slices[1]);
  expect(marked()).toEqual([]);
  // The last slice gathers rows 7 to 9; the seventh row must not pass for it.
  mouse("pointerover", slices[6]);
  expect(pie.textContent).toContain("Everything else");
  expect(marked()).toEqual([]);
  mouse("pointerout", slices[6]);
  mouse("pointermove", rows[6]);
  expect(pie.textContent).toContain("Total");
  mouse("pointermove", rows[2]);
  expect(pie.textContent).toBe("$180Category 2");
  mouse("pointerout", rows[2]);
  expect(pie.textContent).toContain("Total");
  touch(slices[0]);
  expect(marked()).toEqual([0]);
  touch(host.querySelector("h2")!);
  expect(marked()).toEqual([]);
});

it("names a slice on the first tap and opens its records on the second", () => {
  render({
    transactions: [
      ...transactions,
      row("trip", "2026-10-07", -5000, { categoryId: "travel", categoryName: "Travel" }),
    ],
  });
  const pie = host.querySelector("[data-spending-pie]")!;
  const travel = pie.querySelectorAll("circle")[1];
  touch(travel);
  expect(pie.textContent).toBe("$50Travel");
  expect(dialog()).toBeNull();
  touch(pie);
  expect(pie.textContent).toBe("$250Total");
  touch(travel);
  touch(travel);
  expect(dialog()!.textContent).toContain("Travel");
});
