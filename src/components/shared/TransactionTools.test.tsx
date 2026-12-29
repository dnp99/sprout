import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { TransactionTools } from "./TransactionTools";
const mocks = vi.hoisted(() => ({ push: vi.fn(), set: vi.fn(), goMobile: vi.fn() }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: typeof mocks) => unknown) => select(mocks),
}));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
function render(props: Parameters<typeof TransactionTools>[0]) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<TransactionTools {...props} />));
  return [...container.querySelectorAll("button")];
}
it("keeps Personal's phone import in the same menu as a group's", () => {
  const [more, ...others] = render({ mobile: true });
  expect(others).toHaveLength(0);
  expect(more.getAttribute("aria-label")).toBe("more");
  act(() => more.click());
  const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  expect(items.map((item) => item.textContent)).toEqual(["import"]);
  act(() => items[0].click());
  expect(mocks.goMobile).toHaveBeenCalledWith("import");
  expect(mocks.push).not.toHaveBeenCalled();
  expect(container.querySelector('[aria-expanded="true"]')).toBeNull();
});
it("omits the personal desktop import action now provided by the sidebar", () => {
  const buttons = render({});
  expect(buttons).toHaveLength(0);
});
it("gathers the phone group's actions in one labelled menu", () => {
  const [more, ...others] = render({ groupId: "maple-house", mobile: true });
  expect(others).toHaveLength(0);
  expect(more.getAttribute("aria-label")).toBe("more");
  const items = () => [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  const press = (key: string) =>
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    });
  act(() => more.click());
  expect(items().map((item) => item.textContent)).toEqual(["import", "settlements"]);
  expect(document.activeElement).toBe(items()[0]);
  press("ArrowDown");
  expect(document.activeElement).toBe(items()[1]);
  press("Escape");
  expect(items()).toHaveLength(0);
  expect(document.activeElement).toBe(more);
  for (const index of [0, 1]) {
    act(() => more.click());
    act(() => items()[index].click());
    expect(items()).toHaveLength(0);
  }
  expect(mocks.push.mock.calls).toEqual([
    ["/groups/maple-house/import"],
    ["/groups/maple-house/settlements"],
  ]);
  expect(mocks.goMobile).not.toHaveBeenCalled();
});
it("keeps only settlement in the desktop group toolbar", () => {
  const buttons = render({ groupId: "maple-house" });
  expect(buttons).toHaveLength(1);
  act(() => buttons[0].click());
  expect(mocks.push).toHaveBeenCalledWith("/groups/maple-house/settlements");
});
it.each([false, true])(
  "blocks workspace switching during pending group operations (mobile=%s)",
  (mobile) => {
    const buttons = render({ groupId: "maple-house", mobile, disabled: true });
    act(() => buttons.forEach((button) => button.click()));
    expect(mocks.push).not.toHaveBeenCalled();
  },
);
