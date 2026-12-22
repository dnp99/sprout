import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { GroupRulesPanel } from "./GroupRulesPanel";
import type { GroupSnapshot } from "@/lib/groups/dto";
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(",")}` : key,
}));
vi.mock("@/components/ui/Select", () => ({
  Select: (props: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} />,
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});
const fixture = () =>
  ({
    group: { role: "member", archivedAt: null },
    categories: [
      { id: "food", name: "Groceries", emoji: "🛒", parentId: null, archived: false },
      { id: "travel", name: "Travel", emoji: "✈️", parentId: null, archived: false },
    ],
    entries: [],
    merchantRules: [
      { id: "rule", pattern: "MAPLE MARKET", label: "Maple Market", categoryId: "food" },
    ],
  }) as unknown as GroupSnapshot;
function render(data: GroupSnapshot, run = vi.fn().mockResolvedValue({ id: "rule" })) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<GroupRulesPanel data={data} run={run} busy={false} />));
  return run;
}
function button(text: string) {
  return [...container.querySelectorAll("button")].find(
    (b) => b.textContent === text || b.getAttribute("aria-label") === text,
  )!;
}
const expense = (id: string, merchant: string, categoryId: string | null) => ({
  id,
  kind: "expense",
  merchant,
  categoryId,
  occurredOn: "2026-10-01",
  voidedAt: null,
});
function withEntries(...entries: ReturnType<typeof expense>[]) {
  return { ...fixture(), reportEntries: entries } as unknown as GroupSnapshot;
}
const submit = (form: Element) =>
  act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

it("lets a regular member edit the shared rule in place and preserves its identity", async () => {
  const run = render(fixture());
  act(() => button("editRule:Maple Market").click());
  const form = container.querySelector("li form")!;
  expect(form.querySelector("input")?.value).toBe("Maple Market");
  await submit(form);
  expect(run).toHaveBeenCalledWith({
    type: "merchantRule",
    id: "rule",
    merchant: "Maple Market",
    categoryId: "food",
  });
  expect(container.querySelector("li form")).toBeNull();
});
it("keeps what was typed when a save fails", async () => {
  render(fixture(), vi.fn().mockRejectedValue(new Error("Offline")));
  act(() => button("editRule:Maple Market").click());
  await submit(container.querySelector("li form")!);
  expect(container.querySelector("li form input")).not.toBeNull();
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Offline");
});
it("offers to recategorize only when existing records would change", async () => {
  const run = render(withEntries(expense("a", "Maple Market #2", null)));
  act(() => button("editRule:Maple Market").click());
  const form = container.querySelector("li form")!;
  expect(form.textContent).toContain("applyExistingN:1");
  expect(form.textContent).toContain("applySplits");
  await submit(form);
  expect(run).toHaveBeenCalledWith(expect.objectContaining({ apply: true }));
});
it("lists what was learned, without merchants that have a rule, and turns one into a rule", async () => {
  const run = render(
    withEntries(expense("a", "Harbour Air", "travel"), expense("b", "Maple Market", "food")),
  );
  const learned = [...container.querySelectorAll("details")].at(-1)!;
  expect(learned.open).toBe(false);
  expect(learned.textContent).toContain("learnedTitle:1");
  expect(learned.textContent).not.toContain("Maple Market");
  await act(async () => button("makeRuleFor:Harbour Air").click());
  expect(run).toHaveBeenCalledWith({
    type: "merchantRule",
    merchant: "Harbour Air",
    categoryId: "travel",
  });
});
it("offers the category people moved to when a rule is out of date", async () => {
  const run = render(
    withEntries(...["a", "b", "c"].map((id) => expense(id, "Maple Market", "travel"))),
  );
  expect(container.textContent).toContain("nowUse:Travel");
  await act(async () => button("updateRule:Maple Market,Travel").click());
  expect(run).toHaveBeenCalledWith({
    type: "merchantRule",
    id: "rule",
    merchant: "Maple Market",
    categoryId: "travel",
  });
});
it("shows delete errors without discarding the shared rule", async () => {
  const run = vi.fn().mockRejectedValue(new Error("Offline"));
  render(fixture(), run);
  await act(async () => button("deleteRule:Maple Market").click());
  expect(run).not.toHaveBeenCalled();
  await act(async () =>
    document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')[1].click(),
  );
  expect(run).toHaveBeenCalledWith({ type: "merchantRuleDelete", id: "rule" });
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("Offline");
  expect(container.textContent).toContain("Maple Market");
});
it("keeps archived rules visible but disables mutation controls", () => {
  const data = fixture();
  data.group.archivedAt = "2026-11-01";
  render(data);
  expect(container.querySelector("fieldset")?.disabled).toBe(true);
  expect(button("editRule:Maple Market").disabled).toBe(true);
  expect(button("deleteRule:Maple Market").disabled).toBe(true);
});
