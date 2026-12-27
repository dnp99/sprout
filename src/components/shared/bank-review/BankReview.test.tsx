import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BankReviewItem } from "@/lib/bank-sync/dto";

const refresh = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/state/store", () => ({
  useStore: (pick: (s: unknown) => unknown) =>
    pick({ user: { id: "alex" }, refresh, locale: "en-CA" }),
}));
let desktop = true;
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => desktop }));
import { BankReview } from "./BankReview";

let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
let items: BankReviewItem[];
let answers: unknown[];
let fails: boolean;

const match = (over: Partial<BankReviewItem["matches"][number]> = {}) => ({
  id: "e1",
  type: "entry" as const,
  merchant: "Dinner",
  amountCents: -5000,
  occurredOn: "2026-12-11",
  groupName: null,
  ...over,
});
const item = (over: Partial<BankReviewItem> = {}): BankReviewItem => ({
  id: "b1",
  question: "new",
  accountName: "Visa",
  merchant: "Lakeside Grill",
  amountCents: -5750,
  occurredOn: "2026-12-12",
  matches: [match()],
  clear: false,
  ...over,
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  desktop = true;
  items = [item()];
  answers = [];
  fails = false;
  refresh.mockClear();
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    if (init.method !== "POST") return Response.json({ items });
    answers.push([path.split("/").at(-1), JSON.parse(String(init.body))]);
    if (fails) return Response.json({}, { status: 409 });
    if (path.endsWith("/review")) {
      // The first is saved, and any after it has changed meanwhile.
      const { covered } = JSON.parse(String(init.body));
      items = items.filter((i) => i.id !== covered[0].id);
      return Response.json({ failed: covered.length - 1 });
    }
    items = items.filter((i) => !path.endsWith(i.id));
    return Response.json({ ok: true });
  });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = () => act(async () => root.render(<BankReview />));
const buttons = () => [...document.querySelectorAll("button")];
const click = (text: string) =>
  act(async () =>
    buttons()
      .filter((b) => b.textContent === text)
      .at(-1)!
      .click(),
  );
const open = async () => {
  await render();
  await act(async () => container.querySelector<HTMLButtonElement>(".page-alert")!.click());
};

it("shows nothing without questions, or in the layout that is hidden", async () => {
  desktop = false;
  await render();
  expect(container.textContent).toBe("");
  act(() => root.unmount());
  root = createRoot(container);
  desktop = true;
  items = [];
  await render();
  expect(container.textContent).toBe("");
});

it("answers a possible duplicate, then closes and refreshes Personal", async () => {
  await open();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("amountHint");
  await click("samePurchase");
  expect(answers).toEqual([["b1", { action: "same", transactionId: "e1" }]]);
  expect(refresh).toHaveBeenCalledOnce();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it("lets the person say which of several it is", async () => {
  items = [
    item({ matches: [match(), match({ id: "g1", type: "expense", groupName: "Maple House" })] }),
  ];
  await open();
  await act(async () => document.querySelectorAll<HTMLInputElement>("input")[1].click());
  expect(document.body.textContent).toContain("shareHint");
  await click("groupExpense");
  expect(answers).toEqual([["b1", { action: "leaveOut" }]]);
});

it("offers to add or leave out when there is nothing left to compare", async () => {
  items = [item({ matches: [] }), item({ id: "b2", matches: [] })];
  await open();
  await click("leaveOut");
  await click("add");
  expect(answers).toEqual([
    ["b2", { action: "leaveOut" }],
    ["b1", { action: "keep" }],
  ]);
});

it("confirms before deleting anything from Personal", async () => {
  const expense = match({ type: "expense", groupName: "Maple House" });
  items = [
    item({ question: "group", matches: [expense] }),
    item({ id: "b2", question: "removed", matches: [] }),
  ];
  await open();
  const covered = buttons().find((b) => b.textContent === "groupExpense")!;
  // Red ink is for Delete; on the primary fill it would be unreadable.
  expect(covered.hasAttribute("data-destructive-action")).toBe(false);
  await click("groupExpense");
  expect(answers).toEqual([]);
  await click("delete");
  expect(answers).toEqual([["b1", { action: "leaveOut" }]]);
  await click("delete");
  expect(answers).toHaveLength(1);
  await click("delete");
  expect(answers[1]).toEqual(["b2", { action: "leaveOut" }]);
});

it("says so when an answer was not saved, and keeps the question", async () => {
  fails = true;
  await open();
  await click("keepBoth");
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("error");
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  expect(refresh).not.toHaveBeenCalled();
});

const covered = (id: string, over: Partial<BankReviewItem> = {}) =>
  item({
    id,
    question: "group",
    clear: true,
    matches: [match({ id: `g-${id}`, type: "expense", groupName: "Maple House" })],
    ...over,
  });

it("answers the ticked group expenses together, after confirming", async () => {
  items = [covered("b1"), covered("b2", { question: "new" }), covered("b3"), item({ id: "b4" })];
  await open();
  expect(document.body.textContent).toContain("oneByOne");
  await act(async () => document.querySelectorAll<HTMLInputElement>("input")[2].click());
  await click("covered");
  const dialog = document.querySelector('[role="alertdialog"]')!;
  expect(dialog.textContent).toContain("removeAmount waitingLeftOut groupUnchanged");
  await click("cancel");
  expect(answers).toEqual([]);
  await click("covered");
  await click("remove");
  expect(answers).toEqual([
    [
      "review",
      {
        covered: [
          { id: "b1", matchId: "g-b1" },
          { id: "b2", matchId: "g-b2" },
        ],
      },
    ],
  ]);
  expect(refresh).toHaveBeenCalledOnce();
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("someFailed");
});

it("keeps an unticked one in Personal, and asks about a single one as usual", async () => {
  items = [covered("b1"), covered("b2")];
  await open();
  await act(async () => document.querySelectorAll<HTMLInputElement>("input")[0].click());
  await click("keepBoth");
  expect(answers).toEqual([["b1", { action: "keep" }]]);
  expect(document.body.textContent).not.toContain("likely");
  expect(buttons().some((b) => b.textContent === "groupExpense")).toBe(true);
});
