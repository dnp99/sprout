import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { DesktopSelectionToolbar } from "./DesktopSelectionToolbar";
import { MobileSelectionBar } from "./MobileSelectionBar";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function render(node: React.ReactNode) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(node));
}

it.each([true, false])("desktop: the box clears a full selection (all: %s)", (all) => {
  const onSelect = vi.fn(),
    onClear = vi.fn();
  render(
    <DesktopSelectionToolbar count={2} selectAll={{ all, onSelect }} onClear={onClear}>
      {null}
    </DesktopSelectionToolbar>,
  );
  const box = container.querySelector("input")!;
  expect([box.checked, box.indeterminate]).toEqual([all, !all]);
  act(() => box.click());
  expect(onClear).toHaveBeenCalledTimes(all ? 1 : 0);
  expect(onSelect).toHaveBeenCalledTimes(all ? 0 : 1);
});

it.each([
  [2, true, "selectNone"],
  [1, false, "selectAll"],
  [0, true, "selectAll"],
])("phone: %s selected, all: %s offers %s", (selectedCount, allSelected, label) => {
  const onSelectAll = vi.fn(),
    onSelectNone = vi.fn();
  render(
    <MobileSelectionBar
      active
      count={2}
      selectedCount={selectedCount}
      allSelected={allSelected}
      onStart={vi.fn()}
      onDone={vi.fn()}
      onSelectAll={onSelectAll}
      onSelectNone={onSelectNone}
    />,
  );
  const button = container.querySelector("button")!;
  expect(button.textContent).toBe(label);
  act(() => button.click());
  expect(label === "selectNone" ? onSelectNone : onSelectAll).toHaveBeenCalledOnce();
});
