import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { Transaction } from "@/lib/types";
import { DesktopBulkActions } from "./DesktopBulkActions";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
it.each([true, false])("confirms a single delete and cancels safely (excluded: %s)", (excluded) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const remove = vi.fn();
  act(() =>
    root.render(
      <DesktopBulkActions
        selectedTransactions={[
          {
            id: "a",
            amountCents: -100,
            isIncome: false,
            categoryId: null,
            excludeFromBudget: excluded,
          } as Transaction,
        ]}
        categories={[]}
        incomeSources={[]}
        onCategorize={vi.fn()}
        onSetIncomeSource={vi.fn()}
        onExclude={vi.fn()}
        onInclude={vi.fn()}
        onDelete={remove}
        move={{ open: undefined, blocked: undefined }}
        selectAll={{ all: true, onSelect: vi.fn() }}
        onClear={vi.fn()}
      />,
    ),
  );
  const click = (text: string) =>
    act(() =>
      [...document.querySelectorAll<HTMLButtonElement>("button")]
        .findLast((b) => b.textContent?.trim() === text)!
        .click(),
    );
  // More only holds Include in budget, so it is hidden without an excluded row.
  const labels = [...container.querySelectorAll("button")].map((b) => b.textContent?.trim());
  expect(labels.includes("more")).toBe(excluded);
  if (excluded) click("more");
  expect(container.querySelectorAll("[data-destructive-action]")).toHaveLength(1);
  expect(container.querySelector("[data-destructive-action]")?.textContent).toBe("delete");
  click("delete");
  expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
  expect(remove).not.toHaveBeenCalled();
  click("cancel");
  expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  expect(remove).not.toHaveBeenCalled();
});
