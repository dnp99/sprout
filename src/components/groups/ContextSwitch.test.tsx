import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ContextSwitch } from "./ContextSwitch";

const mocks = vi.hoisted(() => ({
  path: "/transactions",
  query: "",
  list: [
    { id: "maple", name: "Maple House" },
    { id: "cedar", name: "Cedar House" },
  ],
  push: vi.fn(),
  ready: true,
  load: vi.fn(async () => {}),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => mocks.path,
  useSearchParams: () => new URLSearchParams(mocks.query),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("next/link", () => ({
  default: ({
    prefetch: _prefetch,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => <a {...props} />,
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, fields?: { name: string }) =>
    key === "groupContext" ? `Group · ${fields?.name}` : (fields?.name ?? key),
}));
vi.mock("@/state/store", () => ({
  useStore: (selector: (state: unknown) => unknown) =>
    selector({ groupList: mocks.list, groupListReady: mocks.ready, loadGroupList: mocks.load }),
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
const trigger = () => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
const menu = () => document.querySelector('[role="menu"]');
const item = (label: string) =>
  [...document.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')].find(
    (link) => link.textContent === label,
  )!;
const click = (node: HTMLElement) => act(async () => node.click());
const press = (node: Element, key: string) =>
  act(() =>
    node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.load.mockImplementation(async () => {});
  mocks.path = "/transactions";
  mocks.query = "";
  mocks.ready = true;
  mocks.list = [
    { id: "maple", name: "Maple House" },
    { id: "cedar", name: "Cedar House" },
  ];
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("refreshes named groups on open and switches directly to the equivalent section", async () => {
  mocks.path = "/categories";
  act(() => root.render(<ContextSwitch />));
  expect(mocks.load).not.toHaveBeenCalled();
  expect(menu()).toBeNull();
  await click(trigger());
  expect(mocks.load).toHaveBeenCalledOnce();
  expect(menu()?.querySelector('[aria-current="page"]')).toBe(item("personal"));
  expect(item("manageGroups").getAttribute("href")).toBe("/groups?manage=1&section=categories");
  await click(item("Cedar House"));
  expect(mocks.push).toHaveBeenCalledWith("/groups/cedar/budget", { scroll: false });
  expect(menu()).toBeNull();
});

it("names the group on the mobile trigger and keeps the full name accessible", () => {
  mocks.path = "/groups/maple/budget";
  const name = "Maple House with a very long shared ledger name";
  act(() => root.render(<ContextSwitch group groupName={name} />));
  expect(trigger().textContent).toBe(name);
  expect(trigger().getAttribute("aria-label")).toBe(`Group · ${name}`);
});

it("names the current space with its kind in the desktop rail", async () => {
  mocks.path = "/groups/maple/budget";
  act(() => root.render(<ContextSwitch group groupName="Maple House" desktop />));
  expect(trigger().textContent).toBe("groupSpaceMaple House");
  act(() => root.unmount());
  root = createRoot(container);
  mocks.path = "/budget";
  act(() => root.render(<ContextSwitch desktop />));
  expect(trigger().textContent).toBe("personalSpacepersonal");
});

it("shows the current group in a collapsed desktop rail before its list arrives", async () => {
  mocks.path = "/groups/maple/budget";
  mocks.list = [];
  act(() => root.render(<ContextSwitch group groupName="Maple House" desktop collapsed />));
  expect(trigger().getAttribute("aria-label")).toBe("Group · Maple House");
  await click(trigger());
  expect(menu()?.querySelector('[aria-current="page"]')).toBe(item("Maple House"));
  await click(item("personal"));
  expect(mocks.push).toHaveBeenCalledWith("/categories", { scroll: false });
});

it("loads the groups before the menu is opened", () => {
  mocks.ready = false;
  act(() => root.render(<ContextSwitch />));
  expect(mocks.load).toHaveBeenCalledOnce();
  expect(menu()).toBeNull();
});

it("holds a group's place when opened before the list arrives", async () => {
  mocks.ready = false;
  mocks.list = [];
  mocks.load.mockReturnValue(new Promise(() => {}));
  act(() => root.render(<ContextSwitch />));
  await click(trigger());
  expect(menu()?.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe(
    "loadingLedgers",
  );
  expect(item("personal")).toBeDefined();
  expect(item("manageGroups")).toBeDefined();
});

it("says so only when the first load fails, not a refresh", async () => {
  mocks.load.mockRejectedValue(new Error("offline"));
  act(() => root.render(<ContextSwitch />));
  await click(trigger());
  expect(item("Maple House")).toBeDefined();
  expect(menu()?.querySelector('[role="status"]')).toBeNull();
  await click(trigger());
  mocks.ready = false;
  mocks.list = [];
  act(() => root.render(<ContextSwitch key="first" />));
  await click(trigger());
  expect(menu()?.querySelector('[role="status"]')?.textContent).toBe("loadLedgersFailed");
});

it("moves between ledger links with the keyboard and restores focus on Escape", async () => {
  act(() => root.render(<ContextSwitch />));
  await click(trigger());
  expect(document.activeElement).toBe(item("personal"));
  press(item("personal"), "ArrowDown");
  expect(document.activeElement).toBe(item("Maple House"));
  press(item("Maple House"), "End");
  expect(document.activeElement).toBe(item("manageGroups"));
  press(item("manageGroups"), "Escape");
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(trigger());
});

it("preserves native modified links and waits for approval before a same-tab switch", async () => {
  mocks.path = "/groups/maple/settlements";
  let resolve!: (value: boolean) => void;
  const guard = vi.fn(
    () =>
      new Promise<boolean>((done) => {
        resolve = done;
      }),
  );
  act(() => root.render(<ContextSwitch group beforeNavigate={guard} />));
  await click(trigger());
  const group = item("Cedar House");
  const modified = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
  group.href = "#cedar";
  act(() => group.dispatchEvent(modified));
  expect(modified.defaultPrevented).toBe(false);
  expect(guard).not.toHaveBeenCalled();
  await act(async () => {
    group.click();
    group.click();
  });
  expect(guard).toHaveBeenCalledOnce();
  expect(trigger().getAttribute("aria-busy")).toBe("true");
  expect(mocks.push).not.toHaveBeenCalled();
  await act(async () => resolve(false));
  expect(mocks.push).not.toHaveBeenCalled();
  await click(trigger());
  await click(item("personal"));
  await act(async () => resolve(true));
  expect(mocks.push).toHaveBeenCalledWith("/home", { scroll: false });
});

it("keeps a create or join path when the person has no groups", async () => {
  mocks.list = [];
  act(() => root.render(<ContextSwitch />));
  await click(trigger());
  expect(menu()?.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
  expect(item("manageGroups").getAttribute("href")).toBe("/groups?manage=1&section=transactions");
});

it("keeps the menu closed while the ledger is busy", async () => {
  act(() => root.render(<ContextSwitch disabled />));
  await click(trigger());
  expect(menu()).toBeNull();
  expect(mocks.load).not.toHaveBeenCalled();
});

it("selects an Add destination in place without offering management or route navigation", async () => {
  const onSelect = vi.fn();
  act(() =>
    root.render(<ContextSwitch selection={{ id: "maple", name: "Maple House", onSelect }} />),
  );
  await click(trigger());
  expect(menu()?.querySelector('[aria-current="true"]')?.textContent).toBe("Maple House");
  const options = Array.from(menu()?.querySelectorAll("button") ?? []);
  expect(options.map((option) => option.textContent)).toEqual([
    "personal",
    "Maple House",
    "Cedar House",
  ]);
  await click(options[2]);
  expect(onSelect).toHaveBeenCalledWith("cedar", "Cedar House");
  expect(mocks.push).not.toHaveBeenCalled();
  expect(menu()).toBeNull();
});
