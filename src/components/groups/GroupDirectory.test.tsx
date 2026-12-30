import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { GroupDirectory } from "./GroupDirectory";
import type { GroupListItem } from "@/lib/groups/dto";

const mocks = vi.hoisted(() => ({
  load: vi.fn().mockResolvedValue(undefined),
  push: vi.fn(),
  replace: vi.fn(),
  fetch: vi.fn(),
  list: [] as GroupListItem[],
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { amount?: string }) =>
    values?.amount ? `${key} ${values.amount}` : key,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({ money: (cents: number) => `$${cents / 100}`, monthKey: String }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) =>
    select({ groupList: mocks.list, loadGroupList: mocks.load }),
}));
vi.mock("@/state/groups", async (original) => ({
  ...(await original<typeof import("@/state/groups")>()),
  groupFetch: mocks.fetch,
}));

let root: ReturnType<typeof createRoot> | undefined;
let container: HTMLDivElement;
afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  history.replaceState(null, "", "/");
  mocks.fetch.mockReset();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mocks.list = [];
});

async function renderDirectory(embedded = false) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(<GroupDirectory embedded={embedded} />));
}
const group = {
  id: "maple-house",
  name: "Maple House",
  revision: 1,
  memberId: "alex",
  role: "owner",
  archivedAt: null,
};
const member = (id: string, name: string) => ({
  id,
  name,
  role: "member",
  status: "active",
  userId: id,
});
it("shows members, spending and the reader's balance, with archived groups last", async () => {
  mocks.list = [
    { ...group, id: "old", name: "Old flat", role: "member", archivedAt: "2026-01-01" },
    { ...group, name: "🏠 Maple House" },
  ];
  mocks.fetch.mockResolvedValue({
    summaries: [
      { id: "old", members: [member("a", "Alex")], spendingCents: 0, balanceCents: 0 },
      {
        id: "maple-house",
        members: [member("a", "Alex"), member("t", "Taylor")],
        spendingCents: 124000,
        balanceCents: -4500,
      },
    ],
  });
  await renderDirectory();
  expect(mocks.fetch.mock.calls[0][0]).toMatch(/^\/api\/groups\/summaries\?month=\d{4}-\d{2}$/);
  const cards = [...container.querySelectorAll("li")].map((card) => card.textContent);
  expect(cards[0]).toContain("Maple House");
  expect(cards[0]).not.toContain("🏠 Maple House");
  expect(cards[0]).toContain("$1240");
  expect(cards[0]).toContain("youOwe $45");
  expect(cards[1]).toContain("Old flat");
  expect(cards[1]).toContain("archived");
  expect(cards[1]).toContain("settled");
});
it("keeps the cards usable when the money can't load", async () => {
  mocks.list = [group];
  mocks.fetch.mockRejectedValue(new Error("offline"));
  await renderDirectory(false);
  const link = container.querySelector("li a")!;
  expect(link.getAttribute("href")).toBe("/groups/maple-house");
  expect(container.textContent).not.toContain("yourBalance");
  expect(container.querySelector(".skeleton-fill")).toBeNull();
});
it("lets someone who already has groups create or join another", async () => {
  mocks.list = [group];
  mocks.fetch.mockResolvedValue({ summaries: [] });
  await renderDirectory();
  const create = [...container.querySelectorAll("button")].find((b) => b.textContent === "create")!;
  expect(container.querySelectorAll("form")).toHaveLength(0);
  act(() => create.click());
  expect(container.querySelectorAll("form")).toHaveLength(1);
  act(() => create.click());
  expect(container.querySelectorAll("form")).toHaveLength(0);
});
it("invites someone without groups to create one, then shows only the form", async () => {
  await renderDirectory();
  const buttons = [...container.querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual(["create", "join"]);
  expect(buttons.every((button) => button.classList.contains("min-h-11"))).toBe(true);
  expect(buttons[0].classList.contains("bg-primary")).toBe(true);
  expect(container.textContent).toContain("emptyTitle");
  act(() => buttons[0].click());
  expect(container.querySelectorAll("form")).toHaveLength(1);
  expect(container.querySelector("form")?.textContent).toContain("create");
  expect(container.textContent).not.toContain("emptyTitle");
  const submit = container.querySelector<HTMLButtonElement>("form button.bg-primary")!;
  const input = container.querySelector("input")!;
  const type = (value: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  expect(submit.disabled).toBe(true);
  type("   ");
  expect(submit.disabled).toBe(true);
  type("Maple House");
  expect(submit.disabled).toBe(false);
});
it("exposes both forms from settings without redirecting to the sole group", async () => {
  mocks.list = [group];
  await renderDirectory(true);
  expect(mocks.replace).not.toHaveBeenCalled();
  const join = [...container.querySelectorAll("button")].find(
    (button) => button.textContent === "join",
  )!;
  act(() => join.click());
  expect(container.querySelectorAll("form")).toHaveLength(1);
  expect(container.querySelector("form")?.textContent).toContain("reviewInvite");
});

it("requires review of the named group before the prominent explicit acceptance", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const token = "a".repeat(48);
  history.replaceState(null, "", `/groups?invite=${token}`);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root!.render(<GroupDirectory />));
  const button = (label: string) =>
    [...container.querySelectorAll<HTMLButtonElement>("button")].find(
      (el) => el.textContent === label,
    )!;
  const review = button("reviewInvite");
  expect(review.classList.contains("bg-primary")).toBe(true);
  expect(review.classList.contains("w-full")).toBe(true);
  expect(document.activeElement).toBe(review);
  expect(mocks.fetch).not.toHaveBeenCalled();
  mocks.fetch.mockResolvedValueOnce({ id: "group-id", name: "Our household" });
  await act(async () => {
    review.closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(mocks.fetch).toHaveBeenLastCalledWith("/api/groups", { type: "preview", token });
  expect(container.textContent).toContain("Our household");
  expect(container.textContent).toContain("historyDisclosure");
  expect(mocks.push).not.toHaveBeenCalled();
  mocks.fetch.mockResolvedValueOnce({ id: "group-id" });
  await act(async () => {
    button("acceptInvite")
      .closest("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  expect(mocks.fetch).toHaveBeenLastCalledWith("/api/groups", { type: "join", token });
  expect(mocks.push).toHaveBeenCalledWith("/groups/group-id");
});
it("sends the chosen starting categories, and a changed choice as a new request", async () => {
  mocks.list = [group];
  mocks.fetch.mockResolvedValue({ summaries: [] });
  await renderDirectory(true);
  const press = (button: Element) => act(async () => (button as HTMLElement).click());
  await press([...container.querySelectorAll("button")].find((b) => b.textContent === "create")!);
  const name = container.querySelector<HTMLInputElement>("form input[required]")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "Cabin");
    name.dispatchEvent(new Event("input", { bubbles: true }));
  });
  mocks.fetch.mockRejectedValue(new Error("offline"));
  const save = () => press(container.querySelector("form button:not([type=button])")!);
  await save();
  await save();
  await press(container.querySelector('input[value="detailed"]')!);
  await save();
  const sent = mocks.fetch.mock.calls.filter(([url]) => url === "/api/groups").map(([, b]) => b);
  expect(sent.map((body) => body.categorySet)).toEqual(["simple", "simple", "detailed"]);
  expect(sent[1].mutationId).toBe(sent[0].mutationId);
  expect(sent[2].mutationId).not.toBe(sent[0].mutationId);
});
