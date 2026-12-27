import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EntryForm } from "./EntryForm";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { name?: string }) =>
    values?.name ? `${key} ${values.name}` : key,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select({ locale: "en-CA" }),
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
vi.mock("@/components/shared/AmountCalculator", () => ({
  AmountCalculator: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const data = {
  group: { memberId: "b", role: "member", revision: 1 },
  members: [
    { id: "a", name: "Alex", status: "active" },
    { id: "b", name: "Taylor", status: "active" },
  ],
  categories: [{ id: "food", name: "Food", archived: false }],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplits: [],
} as unknown as GroupSnapshot;
const existing = {
  id: "entry",
  version: 2,
  kind: "expense",
  categoryId: "food",
  payerId: "a",
  authorId: "a",
  amountCents: -4000,
  merchant: "Dinner",
  note: "",
  occurredOn: "2026-10-01",
  settlement: true,
  splitMethod: "equal",
  shares: [],
  customSplit: {
    method: "amount",
    values: [
      { memberId: "a", value: 1200 },
      { memberId: "b", value: 2800 },
    ],
  },
} as unknown as GroupEntry;

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function render(entry: GroupEntry | null, snapshot = data) {
  const run = vi.fn().mockResolvedValue({ id: "saved" });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <EntryForm
        data={snapshot}
        existing={entry}
        refund={null}
        run={run}
        busy={false}
        onDone={vi.fn()}
      />,
    ),
  );
  return run;
}
const field = (label: string) =>
  container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
const button = (text: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent === text)!;
const click = (text: string) => act(() => button(text).click());
const keys = (label: string, ...list: string[]) => {
  for (const key of list)
    act(() => field(label).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
};
const choose = (label: string, value: string) =>
  act(() => {
    const input = container.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
const submit = () =>
  act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
const type = (selector: string, value: string) =>
  act(() => {
    const input = container.querySelector<HTMLTextAreaElement>(selector)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const save = () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!;

it("records an expense for another payer with a one-off split", async () => {
  const run = render(null);
  keys("amount", "4", "0", "0", "0");
  choose("category", "food");
  choose("paidBy", "a");
  click("customSplitEdit");
  click("30/70");
  // The signed-in member leads, so 30/70 means "my 30".
  expect(field("customSplitFor Taylor").value).toBe("30");
  expect(field("customSplitFor Alex").value).toBe("70");
  expect(container.querySelector("[data-entry-split]")!.textContent).toContain("$12.00");
  await submit();
  expect(run.mock.calls[0][0].entry).toMatchObject({
    payerId: "a",
    customSplit: {
      method: "percentage",
      values: [
        { memberId: "b", value: 3000 },
        { memberId: "a", value: 7000 },
      ],
    },
  });
});

it("replaces a focused dollar amount and fills the other person's part", () => {
  render(existing);
  click("customSplitEdit");
  act(() => field("customSplitFor Taylor").focus());
  keys("customSplitFor Taylor", "5", "0", "0");
  expect(field("customSplitFor Taylor").value).toBe("$5.00");
  expect(field("customSplitFor Alex").value).toBe("$35.00");
});

it("defaults to the signed-in payer and keeps an existing split collapsed", () => {
  render(null);
  expect(container.querySelector<HTMLSelectElement>('select[aria-label="paidBy"]')!.value).toBe(
    "b",
  );
  act(() => root.unmount());
  container.remove();
  render(existing);
  const section = container.querySelector("[data-entry-split]")!;
  expect(section.querySelector("input")).toBeNull();
  expect(section.textContent).toContain("customSplitTag");
  expect(section.textContent).toContain("$28.00");
  click("customSplitEdit");
  expect(field("customSplitFor Taylor").value).toBe("$28.00");
  click("customSplitDone");
  expect(section.querySelector("input")).toBeNull();
});

it("blocks a changed total until the dollar split is rebalanced", async () => {
  const run = render(existing);
  keys("amount", "Backspace", "Backspace");
  keys("amount", "0", "Backspace", "5");
  expect(container.textContent).toContain("customSplitIssue_amountMismatch");
  await submit();
  expect(run).not.toHaveBeenCalled();
  click("customSplitScale");
  expect(container.textContent).not.toContain("customSplitIssue");
  expect(save().disabled).toBe(false);
  await submit();
  expect(run).toHaveBeenCalledOnce();
});

it("leaves an untouched split out of the save and sends null after Reset", async () => {
  const run = render(existing);
  type("textarea", "Birthday");
  await submit();
  expect(run.mock.calls[0][0].entry).not.toHaveProperty("customSplit");
  click("customSplitEdit");
  click("customSplitReset");
  await submit();
  expect(run.mock.calls[1][0].entry.customSplit).toBeNull();
});

it("hides the split for shared funds and restores it with the payer", () => {
  render(existing);
  choose("paidBy", "");
  expect(container.querySelector("[data-entry-split]")).toBeNull();
  choose("paidBy", "b");
  expect(container.querySelector("[data-entry-split]")!.textContent).toContain("$12.00");
});

it("explains a departed member without blocking unrelated edits", () => {
  render(existing, {
    ...data,
    members: [
      { ...data.members[0], status: "removed" },
      data.members[1],
      { ...data.members[0], id: "c", name: "Sam" },
    ],
  });
  expect(container.textContent).toContain("customSplitIssue_formerMember");
  type("textarea", "Birthday");
  expect(save().disabled).toBe(false);
  expect(field("customSplitFor Sam")).not.toBeNull();
});

it("has nothing to save until something differs from the record", () => {
  render(existing);
  expect(save().disabled).toBe(true);
  type("textarea", "Birthday");
  expect(save().disabled).toBe(false);
  type("textarea", "");
  expect(save().disabled).toBe(true);
  choose("paidBy", "b");
  expect(save().disabled).toBe(false);
  choose("paidBy", "a");
  click("customSplitEdit");
  click("customSplitReset");
  expect(save().disabled).toBe(false);
});
