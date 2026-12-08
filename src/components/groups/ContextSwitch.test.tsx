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
    selector({ groupList: mocks.list, loadGroupList: mocks.load }),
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
  mocks.path = "/transactions";
  mocks.query = "";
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

it("loads named groups on open and switches directly to the equivalent section", async () => {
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

it("keeps the Group trigger label compact and the full name accessible", () => {
  mocks.path = "/groups/maple/budget";
  const name = "Maple House with a very long shared ledger name";
  act(() => root.render(<ContextSwitch group groupName={name} />));
  expect(trigger().textContent).toBe("switchSpace");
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

it("expands the mobile header and picks another named group on the same page", async () => {
  mocks.path = "/groups/maple/trends";
  act(() => root.render(<ContextSwitch group groupName="Maple House" inlineHeader />));
  const compact = () => container.querySelector<HTMLButtonElement>(".ledger-switch-trigger")!;
  expect(compact().textContent).toBe("Maple House");
  await click(compact());
  expect(menu()).toBeNull();
  const segments = [...container.querySelectorAll<HTMLButtonElement>(".ledger-switch-segment")];
  expect(segments.map((segment) => segment.textContent)).toEqual(["personal", "title"]);
  expect(document.activeElement).toBe(segments[1]);

  await click(segments[1]);
  expect(item("personal")).toBeUndefined();
  expect(menu()?.querySelector('[aria-current="page"]')).toBe(item("Maple House"));
  press(item("Maple House"), "Escape");
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(segments[1]);
  press(segments[1], "Escape");
  expect(document.activeElement).toBe(compact());

  await click(compact());
  await click(trigger());
  await click(item("Cedar House"));
  expect(mocks.push).toHaveBeenCalledWith("/groups/cedar/trends", { scroll: false });
  expect(menu()).toBeNull();
  expect(compact()).not.toBeNull();
});

it("switches directly from the expanded mobile header to Personal", async () => {
  mocks.path = "/groups/maple/trends";
  act(() => root.render(<ContextSwitch group inlineHeader />));
  await click(container.querySelector<HTMLButtonElement>(".ledger-switch-trigger")!);
  await click(container.querySelector<HTMLButtonElement>('[aria-pressed="false"]')!);
  expect(mocks.push).toHaveBeenCalledWith("/trends", { scroll: false });
});

it.each([
  { groups: [{ id: "maple", name: "Maple House" }], destination: "/groups/maple/trends" },
  { groups: [], destination: "/groups?manage=1&section=trends" },
])("switches to $destination without a group picker", async ({ groups, destination }) => {
  mocks.path = "/trends";
  mocks.list = groups;
  act(() => root.render(<ContextSwitch inlineHeader />));
  await click(container.querySelector<HTMLButtonElement>(".ledger-switch-trigger")!);
  const groupsButton = [
    ...container.querySelectorAll<HTMLButtonElement>(".ledger-switch-segment"),
  ][1];
  expect(groupsButton.hasAttribute("aria-haspopup")).toBe(false);
  expect(mocks.load).toHaveBeenCalledOnce();
  await click(groupsButton);
  expect(menu()).toBeNull();
  expect(mocks.push).toHaveBeenCalledWith(destination, { scroll: false });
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
