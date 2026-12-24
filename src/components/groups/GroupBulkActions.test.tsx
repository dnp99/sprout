import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { GroupSnapshot } from "@/lib/groups/dto";
import { GroupBulkActions } from "./GroupBulkActions";
const run = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) => select({ groupList: [] }),
}));
vi.mock("./useGroupBulk", () => ({ useGroupBulk: () => ({ run, busy: false, error: "" }) }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  run.mockClear();
});
it("keeps desktop selection compact and opens one focused action dialog without running a mutation", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const matches = vi.fn();
  act(() =>
    root.render(
      <GroupBulkActions
        selectAll={{ all: true, onSelect: vi.fn() }}
        onSelectMatches={matches}
        data={{ group: { id: "g" }, categories: [], entries: [] } as unknown as GroupSnapshot}
        selection={[
          { id: "a", version: 0 },
          { id: "b", version: 0 },
        ]}
        refresh={vi.fn()}
        onBusyChange={vi.fn()}
        onClear={vi.fn()}
      />,
    ),
  );
  const click = (label: string) =>
    act(() =>
      [...document.querySelectorAll<HTMLButtonElement>("button")]
        .find((b) => b.textContent?.trim() === label)!
        .click(),
    );
  expect(container.querySelector(".group-bulk-compact")).not.toBeNull();
  expect(container.querySelectorAll("input")).toHaveLength(1);
  expect(container.textContent).not.toContain("bulkExport");
  click("more");
  const actions = [...document.querySelectorAll('[role="dialog"] .modal-body button')];
  expect(actions.map((button) => button.textContent)).toEqual([
    "bulkSelectMatches",
    "setCategory",
    "bulkDate",
    "bulkCopy",
    "bulkExport",
  ]);
  click("bulkSelectMatches");
  expect(matches).toHaveBeenCalledOnce();

  expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  click("bulkDate");
  expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
  expect(document.querySelector(".date-picker-trigger")).not.toBeNull();
  expect(run).not.toHaveBeenCalled();
});

it.each([true, false])("always confirms a small bulk delete (compact: %s)", async (compact) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <GroupBulkActions
        selectAll={compact ? { all: true, onSelect: vi.fn() } : undefined}
        data={{ group: { id: "g" }, categories: [], entries: [] } as unknown as GroupSnapshot}
        selection={[{ id: "a", version: 0 }]}
        refresh={vi.fn()}
        onBusyChange={vi.fn()}
        onClear={vi.fn()}
      />,
    ),
  );
  const press = (find: (b: HTMLButtonElement) => boolean) =>
    act(async () => [...document.querySelectorAll("button")].findLast(find)!.click());
  await press((b) => b.textContent?.trim() === "delete");
  expect(run).not.toHaveBeenCalled();
  await press((b) => b.textContent === "bulkConfirmDelete");
  expect(run).toHaveBeenCalledExactlyOnceWith({ action: "delete", reason: "" }, [
    { id: "a", version: 0 },
  ]);
});
