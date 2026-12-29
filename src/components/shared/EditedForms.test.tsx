import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { Goal, RecurringItem } from "@/lib/types";
import { EditGoalForm } from "./EditGoalForm";
import { EditRecurringForm } from "./EditRecurringForm";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/useFormatters", () => ({ useFormatters: () => ({ locale: "en-CA" }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select({ locale: "en-CA" }),
}));
vi.mock("@/components/shared/LedgerFeatures", () => ({
  useLedgerFeatures: () => ({ categories: [] }),
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));

const goal = {
  id: "trip",
  name: "Trip",
  emoji: "🎯",
  color: "#7e9b6b",
  targetCents: 50000,
  savedCents: 2000,
  targetDate: null,
} as Goal;
const item = {
  id: "gym",
  name: "Gym",
  emoji: "🧾",
  amountCents: -2000,
  cadence: "monthly",
  dayOfMonth: 5,
} as RecurringItem;

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function render(form: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  act(() => root.render(form));
}
const save = () => container.querySelector<HTMLButtonElement>("button.bg-primary")!;
const type = (from: string, to: string) =>
  act(() => {
    const input = [...container.querySelectorAll("input")].find((i) => i.value === from)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, to);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

it.each([
  ["goal", <EditGoalForm key="g" goal={goal} onDone={vi.fn()} />, "Trip"],
  ["recurring item", <EditRecurringForm key="r" item={item} onDone={vi.fn()} />, "Gym"],
])("keeps Save off for a %s until something differs", (_, form, name) => {
  render(form);
  expect(save().disabled).toBe(true);
  type(name, "Something else");
  expect(save().disabled).toBe(false);
  type("Something else", name);
  expect(save().disabled).toBe(true);
  // The same amount written differently is not a change.
  const amount = [...container.querySelectorAll("input")].find((i) => i.value.startsWith("20"))!;
  type(amount.value, amount.value === "20" ? "20.00" : "20");
  expect(save().disabled).toBe(true);
});

it("picks a goal's emoji from the shared picker, with no colour to choose", () => {
  render(<EditGoalForm goal={goal} onDone={vi.fn()} />);
  expect(container.querySelector('button[aria-haspopup="dialog"]')).not.toBeNull();
  expect(container.textContent).not.toContain("Color");
});

it("leaves Save on for a new one, which says what is missing", () => {
  render(<EditGoalForm onDone={vi.fn()} />);
  expect(save().disabled).toBe(false);
});
