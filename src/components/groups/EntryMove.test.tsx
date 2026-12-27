import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EntryForm } from "./EntryForm";
import type { GroupSnapshot } from "@/lib/groups/dto";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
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
  group: { memberId: "a", role: "member", revision: 1 },
  members: [{ id: "a", name: "Alex", status: "active" }],
  categories: [{ id: "food", name: "Food", archived: false }],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplits: [],
} as unknown as GroupSnapshot;

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function render(groupCategoryId: string) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const run = vi.fn().mockResolvedValue({ id: "saved" });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <EntryForm
        data={data}
        existing={null}
        refund={null}
        run={run}
        busy={false}
        onDone={vi.fn()}
        draft={{
          kind: "expense",
          cents: 2000,
          merchant: "Maple Cafe",
          note: "",
          date: "2026-10-25",
          onChange: vi.fn(),
          onAmountKey: vi.fn(),
        }}
        move={{
          id: "purchase",
          picker: null,
          submitLabel: "Move to Maple House",
          groupCategoryId,
          personalCategoryId: null,
          outcome: () => "It leaves Personal.",
          confirm: { title: "Sure?", warning: "No undo.", action: "Move", cancel: "Cancel" },
        }}
      />,
    ),
  );
  return run;
}
const submit = () =>
  act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
const dialog = () => document.querySelector('[role="alertdialog"]');
const press = (label: string) =>
  act(async () =>
    [...dialog()!.querySelectorAll("button")].find((b) => b.textContent === label)!.click(),
  );

it("moves a purchase only after it is confirmed", async () => {
  const run = render("food");
  await submit();
  expect(run).not.toHaveBeenCalled();
  expect(dialog()!.textContent).toContain("It leaves Personal. No undo.");
  await press("Cancel");
  expect(dialog()).toBeNull();
  expect(run).not.toHaveBeenCalled();
  await submit();
  await press("Move");
  expect(run).toHaveBeenCalledOnce();
  expect(run.mock.calls[0][0]).toMatchObject({ type: "entry", movePersonalId: "purchase" });
});
it("doesn't ask while something required is missing", async () => {
  const run = render("");
  await submit();
  expect(dialog()).toBeNull();
  expect(run).not.toHaveBeenCalled();
});
