// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { restoreSidebar, useSidebarCollapsed } from "@/components/shared/useSidebarCollapsed";
import { useTransactionPanels, type TransactionPanel } from "./useTransactionPanels";

let width = 1280;
const listeners = new Set<() => void>();
const resize = (next: number) =>
  act(() => {
    width = next;
    listeners.forEach((notify) => notify());
  });

let root: Root, host: HTMLDivElement;
function Page() {
  const { open, toggle } = useTransactionPanels();
  return (
    <>
      <output>{open.join(" ")}</output>
      {(["categories", "summary"] as TransactionPanel[]).map((panel) => (
        <button key={panel} id={panel} onClick={() => toggle(panel)} />
      ))}
    </>
  );
}
function App({ away }: { away?: boolean }) {
  const { collapsed, toggle } = useSidebarCollapsed();
  return (
    <>
      <button id="sidebar" data-collapsed={collapsed} onClick={toggle} />
      {!away && <Page />}
    </>
  );
}
const show = (away = false) => act(() => root.render(<App away={away} />));
const press = (id: string) => act(() => host.querySelector<HTMLElement>(`#${id}`)!.click());
/** The open panels, then whether the sidebar is down to icons. */
const state = () => [
  host.querySelector("output")!.textContent,
  host.querySelector<HTMLElement>("#sidebar")!.dataset.collapsed === "true",
];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return width >= Number(query.match(/\d+/)![0]);
    },
    addEventListener: (_: string, notify: () => void) => listeners.add(notify),
    removeEventListener: (_: string, notify: () => void) => listeners.delete(notify),
  }));
  localStorage.clear();
  width = 1280;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  restoreSidebar();
  vi.unstubAllGlobals();
});

it("starts with the summary, and allows either panel, both or neither on a large screen", () => {
  width = 1600;
  show();
  expect(state()).toEqual(["summary", false]);
  press("categories");
  expect(state()).toEqual(["categories summary", false]);
  press("summary");
  expect(state()).toEqual(["categories", false]);
  press("categories");
  expect(state()).toEqual(["", false]);
});

it("borrows the sidebar's room on a laptop, until a panel closes or the page is left", () => {
  show();
  press("categories");
  expect(state()).toEqual(["categories summary", true]);
  press("summary");
  expect(state()).toEqual(["categories", false]);
  press("summary");
  expect(state()).toEqual(["categories summary", true]);
  show(true);
  expect(host.querySelector<HTMLElement>("#sidebar")!.dataset.collapsed).toBe("false");
  // Both are remembered, but opening the page alone never moves the sidebar.
  show();
  expect(state()).toEqual(["summary", false]);
  expect(localStorage.getItem("sprout-sidebar-collapsed")).toBeNull();
});

it("closes Categories when the reader takes the sidebar back", () => {
  show();
  press("categories");
  press("sidebar");
  expect(state()).toEqual(["summary", false]);
  resize(1600);
  expect(state()).toEqual(["summary", false]);
});

it("keeps a sidebar the reader had already collapsed", () => {
  localStorage.setItem("sprout-sidebar-collapsed", "1");
  show();
  press("categories");
  press("summary");
  expect(state()).toEqual(["categories", true]);
});

it("shows one panel at a time in a small window", () => {
  width = 1024;
  show();
  press("categories");
  expect(state()).toEqual(["categories", false]);
  press("categories");
  expect(state()).toEqual(["", false]);
});

it("gives the sidebar back when the window grows, and drops to the summary when it shrinks", () => {
  show();
  press("categories");
  resize(1600);
  expect(state()).toEqual(["categories summary", false]);
  resize(1280);
  expect(state()).toEqual(["summary", false]);
});
