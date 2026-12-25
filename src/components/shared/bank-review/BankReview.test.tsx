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
