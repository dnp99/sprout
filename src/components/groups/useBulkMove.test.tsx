import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Transaction } from "@/lib/types";
import { BulkMoveButton } from "./BulkMoveButton";
import { useBulkMove } from "./useBulkMove";

const mocks = vi.hoisted(() => ({
  groups: [] as unknown[],
  move: vi.fn(),
  read: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: object) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: mocks.toast }) }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => false }));
vi.mock("@/state/groups", async (original) => ({
  ...(await original<typeof import("@/state/groups")>()),
  readGroup: mocks.read,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (s: unknown) => unknown) =>
    select({
      locale: "en-CA",
      groupList: mocks.groups,
      moveToGroup: mocks.move,
      saveGroup: vi.fn(),
    }),
}));

const snapshot = {
  group: { id: "maple", memberId: "alex", revision: 3 },
  members: [
    { id: "alex", name: "Alex", status: "active" },
    { id: "taylor", name: "Taylor", status: "active" },
  ],
  categories: [{ id: "food", name: "Food", archived: false, parentId: null, sortOrder: 0 }],
  splitDefaults: { method: "equal", valid: true, participants: [] },
  categorySplits: [],
  categorySplitRules: [],
  entries: [],
  personal: {
    prefs: { showOption: true, lastChecked: true, addFromOthers: true, defaultCategoryId: null },
    linkedEntryIds: [],
    categoryMaps: {},
  },
};
const row = (id: string, over: Partial<Transaction> = {}) =>
  ({
    id,
    merchant: "Maple Cafe",
    amountCents: -2000,
    isIncome: false,
    categoryId: "p",
    categoryName: "Food",
    occurredAt: "2026-10-25T12:00:00Z",
    ...over,
  }) as Transaction;

let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.groups = [{ id: "maple", name: "Maple House", archivedAt: null, revision: 3 }];
  mocks.read.mockResolvedValue(snapshot);
  mocks.move.mockReset().mockResolvedValue({});
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function render(selected: Transaction[], onMoved = vi.fn()) {
  function Page() {
    const move = useBulkMove(selected, onMoved);
    return (
      <>
        <BulkMoveButton move={move} buttonClassName="" />
        {move.dialog}
      </>
    );
  }
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Page />));
  return onMoved;
}
const openButton = () =>
  [...container.querySelectorAll("button")].find((b) => b.textContent === "title");
const submit = () =>
  act(async () => {
    document
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
const confirmation = () => document.querySelector('[role="alertdialog"]');

it("stays, disabled, with the reason when nothing selected can move", () => {
  render([row("share", { groupLink: {} as Transaction["groupLink"] })]);
  expect(openButton()!.disabled).toBe(true);
  const reason = document.getElementById(openButton()!.getAttribute("aria-describedby")!);
  expect(reason!.textContent).toBe("blocked.inGroup");
});

it("is active without a reason when only some of the selection can move", () => {
  render([row("a"), row("share", { groupLink: {} as Transaction["groupLink"] })]);
  expect(openButton()!.disabled).toBe(false);
  expect(container.textContent).not.toContain("blocked");
});

it("is left out without an active group", () => {
  mocks.groups = [{ id: "old", name: "Old", archivedAt: "2026-01-01" }];
  render([row("a")]);
  expect(openButton()).toBeUndefined();
});

it("moves only the purchases, once confirmed, and says what stays", async () => {
  const onMoved = render([row("a"), row("b"), row("pay", { isIncome: true, amountCents: 5000 })]);
  await act(async () => openButton()!.click());
  expect(document.body.textContent).toContain('bulkSkipped {"count":1}');
  expect(document.querySelector("[data-move-outcome]")!.textContent).toContain('$20"');
  await submit();
  expect(mocks.move).not.toHaveBeenCalled();
  await act(async () =>
    [...confirmation()!.querySelectorAll("button")]
      .find((b) => b.textContent === "confirm")!
      .click(),
  );
  expect(mocks.move).toHaveBeenCalledExactlyOnceWith(
    ["a", "b"],
    {
      type: "movePurchases",
      purchases: [
        { id: "a", categoryId: "food" },
        { id: "b", categoryId: "food" },
      ],
      personalShare: { enabled: true },
    },
    snapshot.group,
  );
  expect(onMoved).toHaveBeenCalledOnce();
  expect(document.querySelector("form")).toBeNull();
});

it("asks for a category before confirming when a purchase has no match", async () => {
  render([row("a"), row("b", { categoryName: "Travel" })]);
  await act(async () => openButton()!.click());
  expect(document.querySelector('[role="alert"]')).toBeNull();
  await submit();
  expect(confirmation()).toBeNull();
  expect(document.querySelector('[role="alert"]')!.textContent).toBe("categoryRequired");
});

it("keeps the dialog and selection when the move fails", async () => {
  mocks.move.mockRejectedValue(new Error("Nothing was moved."));
  const onMoved = render([row("a")]);
  await act(async () => openButton()!.click());
  await submit();
  await act(async () =>
    [...confirmation()!.querySelectorAll("button")]
      .find((b) => b.textContent === "confirm")!
      .click(),
  );
  expect(onMoved).not.toHaveBeenCalled();
  expect(document.querySelector('[role="alert"]')!.textContent).toBe("Nothing was moved.");
});
