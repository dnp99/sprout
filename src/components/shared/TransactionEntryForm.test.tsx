import type { CategoryLookup } from "@/hooks/useCategoryLookup";
import type { KnownCategory } from "@/lib/rules/history";
import { useState } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TransactionDialog,
  TransactionEntryFields,
  TransactionEntryForm,
} from "./TransactionEntryForm";
import { appendAmountKey } from "@/lib/amount-entry";
import { localCalendarDate } from "@/lib/calendar";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { name?: string }) =>
    key === "savesTo" ? `Saves to ${values?.name}` : key,
}));
vi.mock("@/state/store", () => ({
  useStore: (selector: (state: { locale: string }) => unknown) => selector({ locale: "en-CA" }),
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
function render(node: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(node));
}
/** Every min-width query answers the same way: a phone, or a wide desktop. */
function viewport(desktop: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: desktop,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
it.each(
  [false, true].flatMap((desktop) =>
    ["Personal space", "Group · Maple House"].map((context) => ({ desktop, context })),
  ),
)("uses compact native amount entry in $context (desktop: $desktop)", ({ context, desktop }) => {
  vi.stubGlobal("matchMedia", () => ({
    matches: desktop,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  function Draft() {
    const [cents, setCents] = useState(0);
    return (
      <TransactionEntryForm onSubmit={vi.fn()} disabled busy={false}>
        <TransactionEntryFields
          context={context}
          amountCents={cents}
          income={false}
          onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
          onAmountChange={setCents}
          merchant=""
          onMerchantChange={vi.fn()}
          date="2026-11-02"
          onDateChange={vi.fn()}
          categoryId=""
          onCategoryChange={vi.fn()}
          categories={[{ id: "food", name: "Food" }]}
          note=""
          onNoteChange={vi.fn()}
          mode="expense"
        />
      </TransactionEntryForm>
    );
  }
  render(<Draft />);
  const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
  expect(amount.inputMode).toBe("numeric");
  expect(amount.classList.contains("opacity-0")).toBe(false);
  expect(container.textContent).not.toContain("showKeypad");
  expect(container.textContent).not.toContain("nextMerchant");
  for (const key of ["1", "2", "3", "0", "back", "5"])
    act(() =>
      amount.dispatchEvent(
        new KeyboardEvent("keydown", { key: key === "back" ? "Backspace" : key, bubbles: true }),
      ),
    );
  expect(amount.value).toBe("$12.35");
  expect(container.querySelectorAll('input[aria-label="amount"]')).toHaveLength(1);
  expect(container.querySelector<HTMLDetailsElement>(".transaction-more-details")?.open).toBe(
    false,
  );
});

it.each(
  [false, true].flatMap((desktop) =>
    [undefined, "Maple House"].map((groupName) => ({ desktop, groupName })),
  ),
)(
  "keeps the save destination beside the actual submit control ($groupName, desktop=$desktop)",
  ({ groupName, desktop }) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const submit = vi.fn();
    render(
      <TransactionDialog groupName={groupName} onClose={vi.fn()}>
        <TransactionEntryForm onSubmit={submit} disabled={false} busy={false}>
          <input aria-label="merchant" defaultValue="Market" required />
        </TransactionEntryForm>
      </TransactionDialog>,
    );
    const save = container.querySelector<HTMLButtonElement>(
      '.transaction-entry-actions button[type="submit"]',
    )!;
    const destination = document.getElementById(save.getAttribute("aria-describedby")!);
    expect(destination?.textContent).toBe(`Saves to ${groupName ?? "personal"}`);
    expect(save.previousElementSibling).toBe(destination);
    expect(save.form).toBe(container.querySelector("form"));
    expect(container.querySelector(".transaction-entry-scroll")?.contains(save)).toBe(false);
    act(() => save.click());
    expect(submit).toHaveBeenCalledOnce();
  },
);

it("marks required fields after a submit attempt and clears outlines/messages on correction", () => {
  function Draft() {
    const [cents, setCents] = useState(0);
    const [category, setCategory] = useState("");
    return (
      <TransactionEntryForm onSubmit={vi.fn()} disabled busy={false}>
        <TransactionEntryFields
          context="Personal space"
          amountCents={cents}
          income={false}
          onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
          onAmountChange={setCents}
          merchant=""
          onMerchantChange={vi.fn()}
          date="2026-11-02"
          onDateChange={vi.fn()}
          categoryId={category}
          onCategoryChange={setCategory}
          categories={[{ id: "food", name: "Food" }]}
          note=""
          onNoteChange={vi.fn()}
          mode="expense"
        />
      </TransactionEntryForm>
    );
  }
  render(<Draft />);
  const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
  const category = container.querySelector<HTMLSelectElement>('select[aria-label="category"]')!;
  expect(amount.getAttribute("aria-invalid")).toBeNull();
  expect(category.getAttribute("aria-invalid")).toBeNull();
  expect(container.textContent).not.toContain("hint");
  expect(category.closest("label")?.querySelector("span")?.textContent).toContain("*");
  act(() => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(amount.getAttribute("aria-invalid")).toBe("true");
  expect(category.getAttribute("aria-invalid")).toBe("true");
  expect(amount.closest(".transaction-amount-field")?.getAttribute("data-invalid")).toBe("true");
  expect(document.getElementById(amount.getAttribute("aria-describedby")!)?.textContent).toBe(
    "amountRequired",
  );
  expect(document.getElementById(category.getAttribute("aria-describedby")!)?.textContent).toBe(
    "categoryRequired",
  );
  act(() => {
    container
      .querySelector<HTMLInputElement>('input[aria-label="amount"]')!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    category.value = "food";
    category.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(amount.getAttribute("aria-invalid")).toBeNull();
  expect(category.getAttribute("aria-invalid")).toBeNull();
  expect(container.querySelectorAll('[role="alert"]')).toHaveLength(0);
});

it("shows a category error on blur while leaving an untouched amount neutral", () => {
  viewport(true);
  render(
    <TransactionEntryFields
      context="Group · Maple House"
      amountCents={0}
      income={false}
      onAmountKey={vi.fn()}
      onAmountChange={vi.fn()}
      merchant=""
      onMerchantChange={vi.fn()}
      date="2026-11-02"
      onDateChange={vi.fn()}
      categoryId=""
      onCategoryChange={vi.fn()}
      categories={[{ id: "food", name: "Food" }]}
      note=""
      onNoteChange={vi.fn()}
      mode="expense"
    />,
  );
  const category = container.querySelector<HTMLSelectElement>('select[aria-label="category"]')!;
  act(() => {
    category.dispatchEvent(
      new FocusEvent("focusout", {
        bubbles: true,
        relatedTarget: container.querySelector("textarea"),
      }),
    );
  });
  expect(category.getAttribute("aria-invalid")).toBe("true");
  expect(
    container.querySelector('input[aria-label="amount"]')?.getAttribute("aria-invalid"),
  ).toBeNull();
});

it.each([false, true])(
  "keeps Save below the scrolling fields, never inside them (desktop: %s)",
  (desktop) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(
      <TransactionEntryForm onSubmit={vi.fn()} disabled={false} busy={false}>
        <input aria-label="Merchant" />
        <textarea aria-label="Note" />
      </TransactionEntryForm>,
    );
    const fields = container.querySelector(".transaction-entry-scroll")!;
    const actions = container.querySelector(".transaction-entry-actions")!;
    expect(fields.contains(container.querySelector("input"))).toBe(true);
    expect(fields.contains(container.querySelector("textarea"))).toBe(true);
    expect(actions.parentElement).toBe(fields.parentElement);
    expect(actions.querySelector('button[type="submit"]')).not.toBeNull();
  },
);

it.each(["keyboard", "keypad", "calculator"])(
  "desktop reveals missing required fields as soon as an amount is entered with the %s",
  (method) => {
    viewport(true);
    if (method === "keypad")
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("1024"),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
    function Draft() {
      const [cents, setCents] = useState(0);
      const [merchant, setMerchant] = useState("");
      const [date, setDate] = useState("");
      const [category, setCategory] = useState("");
      return (
        <TransactionEntryForm onSubmit={vi.fn()} disabled busy={false}>
          <TransactionEntryFields
            amountCents={cents}
            income={false}
            onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
            onAmountChange={setCents}
            merchant={merchant}
            merchantRequired
            onMerchantChange={setMerchant}
            date={date}
            onDateChange={setDate}
            categoryId={category}
            onCategoryChange={setCategory}
            categories={[{ id: "food", name: "Food" }]}
            note=""
            onNoteChange={vi.fn()}
            mode="expense"
          />
        </TransactionEntryForm>
      );
    }
    render(<Draft />);
    const click = (text: string) =>
      act(() => {
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === text)!
          .click();
      });
    const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
    // Modal autofocus is not an attempt to fill the draft.
    expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
    if (method === "keyboard") {
      act(() => amount.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true })));
    } else if (method === "keypad") {
      click("showKeypad");
      click("1");
    } else {
      click("title");
      click("1");
      click("= apply");
    }
    const merchant = container.querySelector<HTMLInputElement>('input[maxlength="120"]')!;
    // DatePicker: the trigger carries validity; its hidden input carries the value.
    const date = container.querySelector<HTMLButtonElement>(".date-picker-trigger")!;
    const dateValue = date.nextElementSibling as HTMLInputElement;
    const category = container.querySelector<HTMLSelectElement>('select[aria-label="category"]')!;
    for (const field of [merchant, date, category])
      expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(amount.getAttribute("aria-invalid")).toBeNull();
    const fill = (input: HTMLInputElement, value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
          input,
          value,
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    fill(merchant, "Maple Market");
    fill(dateValue, "2026-11-03");
    act(() => {
      category.value = "food";
      category.dispatchEvent(new Event("change", { bubbles: true }));
    });
    for (const field of [merchant, date, category])
      expect(field.getAttribute("aria-invalid")).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  },
);

function baseFieldProps() {
  return {
    amountCents: 4250,
    income: false,
    onAmountKey: vi.fn(),
    onAmountChange: vi.fn(),
    merchant: "",
    onMerchantChange: vi.fn(),
    date: "2026-11-02",
    onDateChange: vi.fn(),
    categoryId: "",
    onCategoryChange: vi.fn(),
    categories: [{ id: "food", name: "Food" }],
    note: "",
    onNoteChange: vi.fn(),
    mode: "expense",
  };
}

it("renders the type control above the category field so type scopes categories", () => {
  render(
    <TransactionEntryFields
      {...baseFieldProps()}
      modeOptions={[
        { value: "expense", label: "Expense" },
        { value: "income", label: "Income" },
      ]}
      onModeChange={vi.fn()}
    />,
  );
  const mode = container.querySelector(".transaction-mode-control")!;
  const category = container.querySelector('select[aria-label="category"]')!;
  expect(mode.compareDocumentPosition(category) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("offers frequent-category chips that select the category", () => {
  const onCategoryChange = vi.fn();
  render(
    <TransactionEntryFields
      {...baseFieldProps()}
      onCategoryChange={onCategoryChange}
      frequentCategories={[
        { id: "food", name: "Food", emoji: "🍔" },
        { id: "fun", name: "Fun" },
      ]}
    />,
  );
  const chip = [...container.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Fun"),
  )!;
  act(() => chip.click());
  expect(onCategoryChange).toHaveBeenCalledWith("fun");
});

it("offers recent-merchant chips that fill the merchant", () => {
  const onMerchantChange = vi.fn();
  render(
    <TransactionEntryFields
      {...baseFieldProps()}
      onMerchantChange={onMerchantChange}
      recentMerchants={["Costco", "Safeway"]}
    />,
  );
  const chip = [...container.querySelectorAll("button")].find((b) => b.textContent === "Costco")!;
  act(() => chip.click());
  expect(onMerchantChange).toHaveBeenCalledWith("Costco");
});

it("shows desktop Today/Yesterday date shortcuts only without a date companion", () => {
  viewport(true);
  const onDateChange = vi.fn();
  render(<TransactionEntryFields {...baseFieldProps()} onDateChange={onDateChange} />);
  const today = [...container.querySelectorAll("button")].find((b) => b.textContent === "today")!;
  expect(today).toBeTruthy();
  act(() => today.click());
  expect(onDateChange).toHaveBeenCalledWith(localCalendarDate());

  act(() => root.unmount());
  render(<TransactionEntryFields {...baseFieldProps()} dateCompanion={<span>Paid by</span>} />);
  expect([...container.querySelectorAll("button")].some((b) => b.textContent === "today")).toBe(
    false,
  );
});

it("dates Today/Yesterday by the local day during a late evening", () => {
  // 11:30 pm local on Dec 12 is already Dec 13 in UTC for anyone west of UTC
  // (e.g. Toronto); the shortcuts must still say Dec 12 / Dec 11.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 12, 23, 30));
  try {
    const onDateChange = vi.fn();
    render(<TransactionEntryFields {...baseFieldProps()} onDateChange={onDateChange} />);
    const button = (label: string) =>
      [...container.querySelectorAll("button")].find((b) => b.textContent === label)!;
    act(() => button("today").click());
    act(() => button("yesterday").click());
    expect(onDateChange.mock.calls).toEqual([["2026-12-12"], ["2026-12-11"]]);
  } finally {
    vi.useRealTimers();
  }
});

it("uses the rich submit label on phone and desktop", () => {
  for (const desktop of [true, false]) {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(
      <TransactionEntryForm
        onSubmit={vi.fn()}
        disabled={false}
        busy={false}
        submitLabel="Save expense · $42.50"
      >
        <input aria-label="merchant" />
      </TransactionEntryForm>,
    );
    const save = container.querySelector<HTMLButtonElement>(".transaction-entry-save")!;
    expect(save.textContent).toBe("Save expense · $42.50");
    act(() => root.unmount());
  }
});

it("keeps optional merchant and category fields neutral after entering an amount", () => {
  render(
    <TransactionEntryFields
      amountCents={1234}
      income={false}
      onAmountKey={vi.fn()}
      onAmountChange={vi.fn()}
      merchant=""
      onMerchantChange={vi.fn()}
      date="2026-11-03"
      onDateChange={vi.fn()}
      categoryId=""
      onCategoryChange={vi.fn()}
      categories={[]}
      categoryRequired={false}
      note=""
      onNoteChange={vi.fn()}
      mode="expense"
    />,
  );
  expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
});

it.each(
  [false, true].flatMap((desktop) =>
    [false, true].map((missingDate) => ({ desktop, missingDate })),
  ),
)(
  "advances required fields without submitting (desktop: $desktop, missing date: $missingDate)",
  ({ desktop, missingDate }) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const submit = vi.fn();
    function Draft() {
      const [cents, setCents] = useState(0);
      const [merchant, setMerchant] = useState("");
      const [date, setDate] = useState(missingDate ? "" : "2026-11-04");
      return (
        <TransactionEntryForm onSubmit={submit} disabled busy={false}>
          <TransactionEntryFields
            amountCents={cents}
            income={false}
            onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
            onAmountChange={setCents}
            merchant={merchant}
            merchantRequired
            onMerchantChange={setMerchant}
            date={date}
            onDateChange={setDate}
            categoryId=""
            onCategoryChange={vi.fn()}
            categories={[{ id: "food", name: "Food" }]}
            note=""
            onNoteChange={vi.fn()}
            mode="expense"
          />
        </TransactionEntryForm>
      );
    }
    render(<Draft />);
    const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
    const merchant = container.querySelector<HTMLInputElement>('input[maxlength="120"]')!;
    const category = container.querySelector<HTMLButtonElement>('button[role="combobox"]')!;
    const press = (field: HTMLElement, key: string, isComposing = false) => {
      const event = new KeyboardEvent("keydown", {
        key,
        isComposing,
        bubbles: true,
        cancelable: true,
      });
      act(() => field.dispatchEvent(event));
      return event;
    };
    press(amount, "1");
    expect(press(amount, "Enter").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(merchant);
    press(merchant, "Enter");
    expect(document.activeElement).toBe(merchant);
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        merchant,
        "Maple Market",
      );
      merchant.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(press(merchant, "Enter", true).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(merchant);
    const clicked = vi.fn();
    category.addEventListener("click", clicked);
    expect(press(merchant, "Enter").defaultPrevented).toBe(true);
    if (missingDate) {
      const date = container.querySelector<HTMLButtonElement>(".date-picker-trigger")!;
      expect(document.activeElement).toBe(date);
      expect(press(date, "Enter").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(date);
      const dateValue = date.nextElementSibling as HTMLInputElement;
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
          dateValue,
          "2026-11-04",
        );
        dateValue.dispatchEvent(new Event("input", { bubbles: true }));
      });
      press(date, "Enter");
    }
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(clicked).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  },
);

it.each([false, true])(
  "shows saving below the header and locks the draft (desktop: %s)",
  (desktop) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(
      <TransactionDialog onClose={vi.fn()}>
        <TransactionEntryForm onSubmit={vi.fn()} disabled={false} busy>
          <input defaultValue="Draft merchant" />
        </TransactionEntryForm>
      </TransactionDialog>,
    );
    const progress = container.querySelector('.transaction-save-progress-host [role="status"]');
    expect(progress?.textContent).toBe("saving");
    expect(container.querySelector("form")?.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelector(".transaction-entry-scroll")?.hasAttribute("inert")).toBe(true);
    expect(container.querySelector<HTMLInputElement>("input")?.value).toBe("Draft merchant");
    const save = container.querySelector<HTMLButtonElement>(".transaction-entry-save")!;
    expect(save.disabled).toBe(true);
    expect(save.textContent).toBe("saving");
    expect(save.querySelector("svg")).toBeNull();
  },
);

it("asks for the merchant before the category on phones and desktop", () => {
  for (const desktop of [false, true]) {
    viewport(desktop);
    render(<TransactionEntryFields {...baseFieldProps()} />);
    const merchant = container.querySelector('input[maxlength="120"]')!;
    const category = container.querySelector('select[aria-label="category"]')!;
    const merchantFirst = !!(
      merchant.compareDocumentPosition(category) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(merchantFirst).toBe(true);
    act(() => root.unmount());
    container.remove();
  }
});

it("keeps phone date shortcuts beside a companion and moves an optional one to More details", () => {
  viewport(false);
  const companion = <span data-companion="" />;
  render(<TransactionEntryFields {...baseFieldProps()} dateCompanion={companion} />);
  const inDetails = () => !!container.querySelector(".transaction-more-details [data-companion]");
  expect([...container.querySelectorAll("button")].some((b) => b.textContent === "today")).toBe(
    true,
  );
  expect(inDetails()).toBe(false);
  act(() => root.unmount());
  container.remove();
  render(
    <TransactionEntryFields {...baseFieldProps()} dateCompanion={companion} companionInDetails />,
  );
  expect(inDetails()).toBe(true);
  expect(container.querySelectorAll("[data-companion]")).toHaveLength(1);
});

describe.each([false, true])("category from the merchant (desktop: %s)", (desktop) => {
  const known: Record<string, KnownCategory> = {
    "maple market": { categoryId: "food", source: "rule" },
    "city transit": { categoryId: "transport", source: "history" },
  };
  const byHistory: CategoryLookup = (name) => known[name.trim().toLowerCase()];
  const chosen = () =>
    container.querySelector<HTMLSelectElement>('select[aria-label="category"]')!.value;
  const type = (value: string) =>
    act(() => {
      const input = container.querySelector<HTMLInputElement>('input[maxlength="120"]')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const click = (text: string) =>
    act(() =>
      [...container.querySelectorAll("button")].find((b) => b.textContent === text)!.click(),
    );
  function Draft({
    initial = "",
    lookup = byHistory,
  }: {
    initial?: string;
    lookup?: CategoryLookup;
  }) {
    const [merchant, setMerchant] = useState("");
    const [categoryId, setCategoryId] = useState(initial);
    return (
      <TransactionEntryFields
        {...baseFieldProps()}
        merchant={merchant}
        onMerchantChange={setMerchant}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        categories={[
          { id: "food", name: "Food" },
          { id: "transport", name: "Transport" },
          { id: "fun", name: "Fun" },
        ]}
        frequentCategories={[{ id: "fun", name: "Fun" }]}
        recentMerchants={["Maple Market"]}
        categoryForMerchant={lookup}
      />
    );
  }

  it("follows the merchant until the person chooses for themselves", () => {
    viewport(desktop);
    render(<Draft />);
    click("Maple Market");
    expect(chosen()).toBe("food");
    expect(container.textContent).toContain("categoryFromRule");
    type("City Transit");
    expect(chosen()).toBe("transport");
    expect(container.textContent).toContain("categoryFromHistory");
    type("Somewhere new");
    expect(chosen()).toBe("");
    expect(container.textContent).not.toContain("categoryFrom");
    click("Fun");
    click("Maple Market");
    expect(chosen()).toBe("fun");
  });

  it("never replaces a category the form opened with", () => {
    viewport(desktop);
    render(<Draft initial="fun" />);
    click("Maple Market");
    expect(chosen()).toBe("fun");
  });

  it("applies rules that load after the merchant, except over the person's choice", () => {
    viewport(desktop);
    const late: CategoryLookup = () => ({ categoryId: "transport", source: "rule" });
    render(<Draft lookup={() => undefined} />);
    type("Maple Market");
    expect(chosen()).toBe("");
    act(() => root.render(<Draft lookup={late} />));
    expect(chosen()).toBe("transport");
    // A rule also replaces what history filled in, but not a picked category.
    act(() => root.render(<Draft lookup={byHistory} />));
    expect(chosen()).toBe("food");
    act(() => {
      const select = container.querySelector<HTMLSelectElement>('select[aria-label="category"]')!;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(
        select,
        "fun",
      );
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => root.render(<Draft lookup={late} />));
    expect(chosen()).toBe("fun");
  });
});

it("keeps phone Save tappable, then names and focuses the first missing field", () => {
  viewport(false);
  const submit = vi.fn();
  function Draft() {
    const [cents, setCents] = useState(0);
    return (
      <TransactionEntryForm onSubmit={submit} incomplete busy={false}>
        <TransactionEntryFields
          {...baseFieldProps()}
          amountCents={cents}
          onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
          merchantRequired
        />
      </TransactionEntryForm>
    );
  }
  render(<Draft />);
  const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
  const save = container.querySelector<HTMLButtonElement>(".transaction-entry-save")!;
  act(() => amount.dispatchEvent(new KeyboardEvent("keydown", { key: "5", bubbles: true })));
  // Entering an amount is not yet a mistake in the fields below it.
  expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
  expect(save.disabled).toBe(false);
  act(() => save.click());
  expect(submit).not.toHaveBeenCalled();
  expect(container.textContent).toContain("merchantRequired");
  expect(container.textContent).toContain("categoryRequired");
  expect(document.activeElement).toBe(container.querySelector('input[maxlength="120"]'));
});

it("accepts digits from keyboards that send no key events", () => {
  function Draft() {
    const [cents, setCents] = useState(0);
    return (
      <TransactionEntryFields
        {...baseFieldProps()}
        amountCents={cents}
        onAmountKey={(key) => setCents((value) => appendAmountKey(value, key))}
      />
    );
  }
  render(<Draft />);
  const amount = container.querySelector<HTMLInputElement>('input[aria-label="amount"]')!;
  const edit = (value: string, init: InputEventInit) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        amount,
        value,
      );
      amount.dispatchEvent(new InputEvent("input", { bubbles: true, ...init }));
    });
  edit("$0.004", { inputType: "insertText", data: "4" });
  edit("$0.042", { inputType: "insertText", data: "2" });
  edit("$0.425", { inputType: "insertText", data: "5" });
  expect(amount.value).toBe("$4.25");
  edit("$4.2", { inputType: "deleteContentBackward" });
  expect(amount.value).toBe("$0.42");
});

it.each([false, true])(
  "shows a group share's amount and date read-only (desktop: %s)",
  (desktop) => {
    viewport(desktop);
    render(
      <TransactionEntryForm onSubmit={vi.fn()} busy={false}>
        <TransactionEntryFields
          amountCents={4000}
          income={false}
          onAmountKey={vi.fn()}
          onAmountChange={vi.fn()}
          merchant="Costco"
          onMerchantChange={vi.fn()}
          date="2026-11-02"
          onDateChange={vi.fn()}
          categoryId=""
          onCategoryChange={vi.fn()}
          categories={[{ id: "food", name: "Food" }]}
          note=""
          onNoteChange={vi.fn()}
          mode="expense"
          modeOptions={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
          ]}
          onModeChange={vi.fn()}
          lockedValues={<section data-testid="locked">Your share</section>}
        />
      </TransactionEntryForm>,
    );
    expect(container.querySelector('[data-testid="locked"]')).not.toBeNull();
    expect(container.querySelector('input[aria-label="amount"]')).toBeNull();
    expect(container.querySelector('input[type="date"]')).toBeNull();
    expect(container.querySelector(".transaction-mode-control")).toBeNull();
    expect(container.querySelector(".transaction-date-details")).toBeNull();
    // The member's own fields stay editable.
    expect(container.querySelector<HTMLInputElement>("input[maxlength='120']")?.value).toBe(
      "Costco",
    );
  },
);
